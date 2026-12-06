// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title GateGolf
/// @notice Bounties for the smallest NAND circuit that implements a rule.
/// Circuits are verified fully onchain. A challenge's rule is a truth table (up to 8 inputs),
/// and a circuit is checked by evaluating every input at once: each signal is a 256-bit
/// word whose bit k is that signal's value for input number k. One NAND on words is
/// one NAND on all inputs, so verification costs a few hundred gas per gate.
contract GateGolf {
    struct Challenge {
        address creator;
        uint8 inputs;      // 1..8. Input 0 is the top bit of the input number k.
        uint16 bestGates;  // 0 = unsolved
        bool claimed;
        uint64 deadline;   // 0 = open practice challenge (no bounty)
        address bestPlayer;
        uint256 spec;      // truth table: bit k is the required output for input number k
        uint256 bounty;
        string title;
    }

    uint256 public constant MAX_GATES = 120;
    uint256 public constant FEE_PERCENT = 3;
    address public immutable feeRecipient;

    Challenge[] public challenges;
    mapping(uint256 => bytes) public bestCircuit;

    event ChallengeCreated(uint256 indexed id, address indexed creator, uint8 inputs, uint256 spec, uint256 bounty, uint64 deadline, string title);
    event Solved(uint256 indexed id, address indexed player, uint16 gates, bool newBest);
    event Claimed(uint256 indexed id, address indexed winner, uint256 payout);

    constructor() { feeRecipient = msg.sender; }

    function challengeCount() external view returns (uint256) { return challenges.length; }

    function mask(uint8 n) public pure returns (uint256) {
        return n == 8 ? type(uint256).max : (uint256(1) << (uint256(1) << n)) - 1;
    }

    /// Truth table of input i (0 is the top bit of k) for n inputs.
    function inputTable(uint8 i, uint8 n) public pure returns (uint256 t) {
        uint256 p = uint256(n) - 1 - i;           // bit position in k
        uint256 half = uint256(1) << p;           // run length
        uint256 period = half << 1;
        t = ((uint256(1) << half) - 1) << half;   // ones in the upper half of one period
        while (period < 256) { t |= t << period; period <<= 1; }
    }

    /// Create a challenge. For a bounty, send OKB and a future deadline. For practice, send 0 and deadline 0.
    function createChallenge(string calldata title, uint8 inputs, uint256 spec, uint64 deadline) external payable returns (uint256 id) {
        require(inputs >= 1 && inputs <= 8, "inputs 1-8");
        require(spec & ~mask(inputs) == 0, "spec too wide");
        if (msg.value > 0) require(deadline > block.timestamp, "deadline needed");
        id = challenges.length;
        challenges.push(Challenge(msg.sender, inputs, 0, false, deadline, address(0), spec, msg.value, title));
        emit ChallengeCreated(id, msg.sender, inputs, spec, msg.value, deadline, title);
    }

    /// Pure check: does this circuit implement the rule? Circuit bytes are pairs (a, b) of signal indexes.
    /// Signals 0..n-1 are inputs, then gates in order. The last gate is the output.
    function check(uint8 n, uint256 spec, bytes calldata circuit) public pure returns (bool ok, uint256 gates) {
        require(circuit.length >= 2 && circuit.length % 2 == 0, "bad circuit");
        gates = circuit.length / 2;
        require(gates <= MAX_GATES, "too many gates");
        uint256[] memory sig = new uint256[](n + gates);
        for (uint8 i = 0; i < n; i++) sig[i] = inputTable(i, n);
        for (uint256 g = 0; g < gates; g++) {
            uint256 a = uint8(circuit[2 * g]);
            uint256 b = uint8(circuit[2 * g + 1]);
            require(a < n + g && b < n + g, "bad wire");
            sig[n + g] = ~(sig[a] & sig[b]);
        }
        uint256 m = mask(n);
        ok = (sig[n + gates - 1] & m) == (spec & m);
    }

    function submit(uint256 id, bytes calldata circuit) external {
        Challenge storage c = challenges[id];
        require(c.deadline == 0 || block.timestamp <= c.deadline, "closed");
        (bool ok, uint256 gates) = check(c.inputs, c.spec, circuit);
        require(ok, "circuit is wrong");
        bool better = c.bestGates == 0 || gates < c.bestGates;
        if (better) {
            c.bestGates = uint16(gates);
            c.bestPlayer = msg.sender;
            bestCircuit[id] = circuit;
        }
        emit Solved(id, msg.sender, uint16(gates), better);
    }

    function claim(uint256 id) external {
        Challenge storage c = challenges[id];
        require(c.bounty > 0 && !c.claimed, "nothing to claim");
        require(block.timestamp > c.deadline, "still open");
        require(c.bestPlayer != address(0), "unsolved");
        c.claimed = true;
        uint256 fee = (c.bounty * FEE_PERCENT) / 100;
        uint256 payout = c.bounty - fee;
        (bool a,) = c.bestPlayer.call{value: payout}("");
        (bool b,) = feeRecipient.call{value: fee}("");
        require(a && b, "transfer failed");
        emit Claimed(id, c.bestPlayer, payout);
    }

    /// If nobody solved it, the creator gets the bounty back after the deadline.
    function refund(uint256 id) external {
        Challenge storage c = challenges[id];
        require(msg.sender == c.creator && c.bounty > 0 && !c.claimed, "no refund");
        require(block.timestamp > c.deadline && c.bestPlayer == address(0), "not refundable");
        c.claimed = true;
        (bool ok,) = c.creator.call{value: c.bounty}("");
        require(ok, "transfer failed");
    }
}
