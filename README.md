# Gate Golf

**Build the smallest circuit that follows a rule. A contract checks it onchain and pays the winner.**

Built for the OKX X Layer x TapeOut Accelerate hackathon.

- **Live site:** https://xcryptoner.github.io/gate-golf/
- **Contract (X Layer testnet, chain 1952):** `0x5babF87F69ea052eb6f237BC15E74CDA3041c9eD`
- **Explorer:** https://web3.okx.com/explorer/x-layer-testnet/address/0x5babF87F69ea052eb6f237BC15E74CDA3041c9eD
- **Source of the contract:** `GateGolf.sol` in this repository

## Judges: start here (2 minutes)

1. Open the live site.
2. Click **Connect wallet** (OKX Wallet or MetaMask, on X Layer testnet, free coins at https://web3.okx.com/xlayer/faucet).
3. Pick **Warm-up: XOR**, click **Show an example**, then **Test circuit**. The page checks all 4 inputs and counts 4 gates.
4. Click **Submit onchain** and approve. The contract verifies the circuit itself and stores the best one.
5. The **Onchain** panel then shows the best gate count and who submitted it. Every submission is also a transaction on the explorer link above.

## The idea

Many TapeOut projects turn a rule (for example "leverage must be at most 20x") into a circuit made of NAND gates. Every gate costs gas each time the circuit runs, so a smaller circuit is cheaper to operate. Today every team hand-builds its own circuit and has no way to compare designs.

Gate Golf is a small marketplace for that work:

1. A team posts a rule as a challenge, optionally with a bounty in OKB and a deadline.
2. Players write circuits in the browser, using only NAND gates. The page tests every possible input and counts the gates.
3. Players submit onchain. The contract verifies the circuit against the rule, so nobody has to be trusted.
4. The smallest correct circuit wins. After the deadline the winner calls `claim` and gets the bounty minus a 3 percent fee. If nobody solved it, the poster calls `refund`.

## How onchain verification works

A rule is stored as a truth table (up to 8 inputs, so at most 256 rows). A circuit is a list of NAND gates, each pointing to two earlier signals.

Instead of testing inputs one by one, the contract stores every signal as one 256-bit number whose bit k is the signal's value for input number k. One NAND on those numbers is one NAND on all inputs at once. A whole circuit is therefore verified in a few hundred gas per gate. In our local tests one submission used about 85,000 gas.

## Contract functions

| Function | What it does |
|---|---|
| `createChallenge(title, inputs, spec, deadline)` | Posts a rule. Send OKB to add a bounty (needs a future deadline). |
| `submit(id, circuit)` | Verifies a circuit onchain. Keeps it if it is correct and smaller than the current best. |
| `claim(id)` | After the deadline, pays the best player (97 percent) and the fee recipient (3 percent). |
| `refund(id)` | After the deadline, returns the bounty to the creator if nobody solved it. |
| `check(n, spec, circuit)` | Pure function that tells you whether a circuit implements a rule. |

Limits: 1 to 8 inputs, at most 120 gates per circuit.

## Status (what is real and what is not)

**Done and verified**
- Contract deployed on X Layer testnet and visible on the explorer.
- A real XOR circuit (4 gates) was submitted from the live site and is stored as the best onchain.
- The site reads the best score back from the contract.
- Local tests (compiled with solc 0.8.26 on a local chain): correct XOR (4 gates), 3-input majority (6 gates) and an 8-input case were accepted. A wrong circuit was rejected. The bounty payout (97 percent winner, 3 percent fee), the refund, double claims and early claims behaved correctly.

**Not done yet (we will update this list)**
- [ ] Tape-out of a winning circuit on TapeOut (mainnet).
- [ ] Publishing the site on X Layer DeWEB.
- [ ] A live bounty paid on mainnet.
- [ ] Late-submission rule tested on a local chain (the check is one line, but our test chain's clock made the test unreliable).
- [ ] The page cannot count players, because the wallet connection does not return old events. Use the explorer's "From" column for now.

**Honest limits**
- Testnet only so far. The contract is unaudited, so use small amounts.
- Rules are limited to 8 inputs. A 16-bit comparator would need a different approach.
- The five starting challenges are practice challenges without bounties. The one called "Spam gate (for Sealed)" comes from our earlier prototype, Sealed, a wallet inbox that flags forged alerts.

## Cost (testnet, measured)

| Action | Cost |
|---|---|
| Deploy the contract | 0.0000447 OKB |
| One circuit submission | about 85,000 gas (local measurement) |

## Run it yourself

The site is plain static files: `index.html`, `app.js` and `ethers.min.js` (a small bundle of ethers v6). Open `index.html` through any static web server. To deploy the contract yourself, paste `GateGolf.sol` into Remix, compile with 0.8.20 or newer, and deploy with your wallet on the network you want.

## Credits

Built with help from Claude (Anthropic). We studied public repositories from other hackathon teams to learn how TapeOut projects are structured. No code was copied from them.

## License

MIT. See `LICENSE`.
