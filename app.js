
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C=[
{id:'xor',title:'Warm-up: XOR',desc:'Output 1 when exactly one of a and b is 1.',inputs:[['a',1],['b',1]],spec:v=>v.a^v.b,ex:'n1 = NAND(a, b)\nn2 = NAND(a, n1)\nn3 = NAND(b, n1)\nout = NAND(n2, n3)'},
{id:'maj',title:'2-of-3 approval',desc:'Output 1 when at least two of a, b and c are 1. A gate for releases that need multiple signers.',inputs:[['a',1],['b',1],['c',1]],spec:v=>v.a+v.b+v.c>=2},
{id:'cool',title:'Cooldown gate',desc:'t is the seconds since the last action, as 8 bits (t7 is the top bit). Output 1 when t is at least 10.',inputs:[['t',8]],spec:v=>v.t>=10},
{id:'lev',title:'Leverage cap',desc:'x is leverage in tenths, as 8 bits (x7 is the top bit). Output 1 when x is at most 200, which means 20.0x.',inputs:[['x',8]],spec:v=>v.x<=200},
{id:'spam',title:'Spam gate (for Sealed)',desc:'reg is 1 for a registered sender. trust is 0 to 15 (4 bits). recent is alerts sent in the last hour (3 bits). Output 1 only if reg is 1, trust is at least 6 and recent is at most 3.',inputs:[['reg',1],['trust',4],['recent',3]],spec:v=>v.reg&&v.trust>=6&&v.recent<=3}
];
let cur=C[0];
const names=ch=>{const n=[];ch.inputs.forEach(([g,b])=>{if(b===1)n.push(g);else for(let i=b-1;i>=0;i--)n.push(g+i)});return n};
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function parse(src,ch){
  const known=new Set(names(ch)),gates=[],err=[];
  src.split('\n').forEach((raw,i)=>{
    const l=raw.replace(/#.*/,'').trim();if(!l)return;
    const m=l.match(/^([a-z][a-z0-9_]*)\s*=\s*NAND\(\s*([a-z][a-z0-9_]*)\s*,\s*([a-z][a-z0-9_]*)\s*\)$/i);
    if(!m){err.push('Line '+(i+1)+': write it as  name = NAND(x, y)');return}
    const n=m[1],a=m[2],b=m[3];
    if(known.has(n))err.push('Line '+(i+1)+': \u201c'+n+'\u201d is already used');
    else if(!known.has(a)||!known.has(b))err.push('Line '+(i+1)+': \u201c'+(!known.has(a)?a:b)+'\u201d is not defined yet');
    else{known.add(n);gates.push({n,a,b})}
  });
  if(!known.has('out'))err.push('No gate is named out. Call your last gate out.');
  if(gates.length>300)err.push('Too many gates. The limit is 300.');
  return {gates,err};
}
function evalAll(ch,gates){
  const nm=names(ch),N=nm.length;let bad=0,first=null;
  for(let k=0;k<(1<<N);k++){
    const val={};nm.forEach((n,i)=>{val[n]=(k>>(N-1-i))&1});
    for(const g of gates)val[g.n]=1-(val[g.a]&val[g.b]);
    const gv={};ch.inputs.forEach(([g,b])=>{if(b===1)gv[g]=val[g];else{let x=0;for(let i=b-1;i>=0;i--)x=x*2+val[g+i];gv[g]=x}});
    const exp=ch.spec(gv)?1:0,got=val.out;
    if(exp!==got){bad++;if(!first)first={gv,exp,got}}
  }
  return {bad,first,total:1<<N};
}
function board(){
  const l=store.get('gg:'+cur.id,[]);
  $('#lb').innerHTML=l.length?l.map(e=>'<li><b>'+e.gates+' gates</b> · '+esc(e.name)+'</li>').join(''):'<li class="note">No scores yet. Be the first.</li>';
}
function pick(ch){
  cur=ch;
  document.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-selected',t.dataset.id===ch.id));
  $('#ct').textContent=ch.title;$('#cd').textContent=ch.desc;
  $('#ci').textContent=names(ch).join(', ');$('#cn').textContent=(1<<names(ch).length).toLocaleString();
  $('#src').value='';$('#res').innerHTML='';
  $('#ex').style.display=ch.ex?'':'none';
  board();
}
$('#tabs').innerHTML=C.map(c=>'<button class="tab" role="tab" data-id="'+c.id+'">'+esc(c.title)+'</button>').join('');
$('#tabs').addEventListener('click',e=>{const t=e.target.closest('.tab');if(t)pick(C.find(c=>c.id===t.dataset.id))});
$('#ex').onclick=()=>{$('#src').value=cur.ex};
$('#run').onclick=()=>{
  const p=parse($('#src').value,cur),r=$('#res');
  if(p.err.length){r.innerHTML='<div class="err"><b>Fix this first</b><br>'+p.err.map(esc).join('<br>')+'</div>';return}
  const o=evalAll(cur,p.gates);
  if(o.bad){
    const f=o.first;
    r.innerHTML='<div class="err"><b>Not correct yet.</b> '+o.bad.toLocaleString()+' of '+o.total.toLocaleString()+' inputs give the wrong answer.<br>Example: with '+esc(JSON.stringify(f.gv))+' the rule says '+f.exp+' but your circuit says '+f.got+'.</div>';
    return;
  }
  const l=store.get('gg:'+cur.id,[]);
  l.push({name:($('#nm').value.trim()||'Anonymous'),gates:p.gates.length,ts:Date.now()});
  l.sort((a,b)=>a.gates-b.gates||a.ts-b.ts);store.set('gg:'+cur.id,l.slice(0,5));
  r.innerHTML='<div class="ok"><div class="big">Correct with '+p.gates.length+' gates</div>All '+o.total.toLocaleString()+' possible inputs give the right answer. Can you use fewer gates?</div>';
  board();
};
const GG='0x5babF87F69ea052eb6f237BC15E74CDA3041c9eD',FROM=48099784;
const ABI=['function createChallenge(string title,uint8 inputs,uint256 spec,uint64 deadline) payable returns (uint256)','function submit(uint256 id,bytes circuit)','function challengeCount() view returns (uint256)','function challenges(uint256) view returns (address creator,uint8 inputs,uint16 bestGates,bool claimed,uint64 deadline,address bestPlayer,uint256 spec,uint256 bounty,string title)','event Solved(uint256 indexed id,address indexed player,uint16 gates,bool newBest)'];
let acct=null,ids={};
const short=a=>a.slice(0,6)+'…'+a.slice(-4);
document.body.insertAdjacentHTML('beforeend','<div id="toast" role="status"></div>');
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),3200)}
async function onX(){
  const p=window.ethereum;
  if((await p.request({method:'eth_chainId'}))==='0x7a0')return true;
  try{await p.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x7a0'}]});return true}
  catch(e){try{await p.request({method:'wallet_addEthereumChain',params:[{chainId:'0x7a0',chainName:'X Layer testnet',nativeCurrency:{name:'OKB',symbol:'OKB',decimals:18},rpcUrls:['https://testrpc.xlayer.tech/terigon'],blockExplorerUrls:['https://web3.okx.com/explorer/x-layer-testnet']}]});return true}catch(e2){return false}}
}
async function ctr(sign){const p=new ethers.BrowserProvider(window.ethereum);return new ethers.Contract(GG,ABI,sign?await p.getSigner():p)}
function specTable(ch){const nm=names(ch),N=nm.length;let t=0n;for(let k=0;k<(1<<N);k++){const gv={};let j=0;ch.inputs.forEach(([g,b])=>{let x=0;for(let i=0;i<b;i++){x=x*2+((k>>(N-1-j))&1);j++}gv[g]=x});if(ch.spec(gv))t|=(1n<<BigInt(k))}return t}
async function loadIds(){const c=await ctr(false),n=Number(await c.challengeCount());ids={};for(let i=0;i<n;i++){const r=await c.challenges(i);ids[r.title]=i}}
async function connectW(){
  if(!window.ethereum){toast('Install OKX Wallet or MetaMask first.');return false}
  try{const a=await window.ethereum.request({method:'eth_requestAccounts'});acct=a[0];
    if(!(await onX())){toast('Switch your wallet to X Layer testnet (chain 1952).');acct=null;return false}
    $('#wb').textContent=short(acct);try{await loadIds()}catch(e){$('#oc').textContent='Could not read the contract: '+String(e.shortMessage||e.message||'unknown error').slice(0,160);return true}refreshOC();return true}
  catch(e){toast('Connection cancelled or failed.');return false}
}
async function setup(){const c=await ctr(true);for(const ch of C){if(ids[ch.title]!==undefined)continue;toast('Creating: '+ch.title+' (confirm in wallet)');const tx=await c.createChallenge(ch.title,names(ch).length,specTable(ch),0);await tx.wait();await loadIds()}refreshOC();toast('Challenges are ready.')}
async function refreshOC(){
  const box=$('#oc');if(!acct){box.textContent='Connect your wallet to read the contract.';return}
  try{const c=await ctr(false),id=ids[cur.title];
    if(id===undefined){box.innerHTML='This challenge is not on the contract yet. <button class="alt" id="setup">Create the challenges</button>';$('#setup').onclick=()=>setup().catch(e=>toast('Setup failed: '+(e.shortMessage||'cancelled')));return}
    const r=await c.challenges(id);let ev=[],ok=true;try{ev=await c.queryFilter(c.filters.Solved(id),FROM)}catch(e1){try{const hi=await new ethers.BrowserProvider(window.ethereum).getBlockNumber();for(let s=FROM;s<=hi;s+=5000){ev=ev.concat(await c.queryFilter(c.filters.Solved(id),s,Math.min(s+4999,hi)))}}catch(e2){ok=false}}const who=new Set(ev.map(e=>e.args.player));
    box.innerHTML=(Number(r.bestGates)?'Best: <b>'+r.bestGates+' gates</b> by '+short(r.bestPlayer):'No solution yet. Be the first.')+(ok?'<br>Solved by '+who.size+' player(s), '+ev.length+' submission(s).':'<br>Player count is unavailable right now.');
  }catch(e){box.textContent='Could not read the contract ('+String(e.shortMessage||e.message||'unknown error').slice(0,140)+'). Check that your wallet is on X Layer testnet (1952).'}
}
async function submitOC(){
  if(!acct&&!(await connectW()))return;
  const ch=cur,id=ids[ch.title];
  if(id===undefined){toast('This challenge is not on the contract yet. Press Create the challenges.');return}
  const p=parse($('#src').value,ch);
  if(p.err.length||evalAll(ch,p.gates).bad){toast('Press Test circuit first and fix any errors.');return}
  const gates=p.gates.slice(0,p.gates.findIndex(g=>g.n==='out')+1),idx={},nm=names(ch),n=nm.length,bytes=[];
  nm.forEach((x,i)=>idx[x]=i);gates.forEach((g,i)=>idx[g.n]=n+i);gates.forEach(g=>bytes.push(idx[g.a],idx[g.b]));
  try{const c=await ctr(true);toast('Confirm in your wallet…');const tx=await c.submit(id,Uint8Array.from(bytes));await tx.wait();toast('Recorded onchain with '+gates.length+' gates.');refreshOC()}
  catch(e){toast('Not submitted: '+(e.shortMessage||'cancelled'))}
}
const _pick=pick;pick=function(ch){_pick(ch);refreshOC()};
$('#wb').onclick=connectW;$('#sub').onclick=submitOC;
pick(C[0]);
