// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @dev Minimal view of the Binance "SPACE ID Agent ID" ERC-721 (soulbound, one per user).
///      BNB Chain mainnet: 0x60b9262456de011f7d15a54cdd8c48baaa8b022f
interface IAgentID {
    function balanceOf(address owner) external view returns (uint256);
}

/// @title EvdaQuests
/// @notice Login-less quests for Binance Agent ID holders.
///
///  A project posts a quest and escrows its rewards. An Agent ID holder's agent submits
///  proof of the work (e.g. a link to an X post) with an ordinary transaction from its own
///  Agentic Wallet. There is no QR login, no pairing code, and no session stored anywhere:
///  the transaction itself proves which Agent ID holder acted.
///
///  Agent ID is load-bearing in three places:
///   1. Only Agent ID holders can submit            (one human = one ID = one submission)
///   2. Rewards only ever pay out to Agent ID holders (a hijacked agent can't redirect them)
///   3. Every approval adds a "stamp" to the holder's on-chain record
///
///  OWNER PERMISSIONS: none. There is no owner, admin, pauser, upgrade path, fee, or
///  privileged withdrawal. Escrowed funds can only move to (a) an approved Agent ID holder
///  or (b) back to the quest creator for slots that no submission can still claim.
///  The Agent ID contract address is immutable.
contract EvdaQuests {
    // ───────────────────────────── types ─────────────────────────────

    enum Status {
        None,
        Pending,
        Approved,
        Rejected
    }

    struct Quest {
        address creator;
        address token; // address(0) = native BNB
        uint256 reward; // paid per approved submission (may be 0 for proof-only quests)
        uint32 maxWinners; // how many submissions can ever be approved
        uint32 slotsLeft; // approvals still payable; escrow always == slotsLeft * reward
        uint32 pending; // submissions awaiting review
        uint64 submitDeadline;
        string metadataURI; // title / description / rules (https:// or ipfs://)
    }

    struct Submission {
        Status status;
        string proofURI;
    }

    // ───────────────────────────── storage ─────────────────────────────

    IAgentID public immutable agentId;

    /// @notice After submitDeadline + REVIEW_WINDOW, anyone can settle a still-pending
    ///         submission in the submitter's favour, so a creator cannot ghost winners.
    uint64 public constant REVIEW_WINDOW = 7 days;
    uint256 public constant MAX_URI_LENGTH = 256; // proof links
    uint256 public constant MAX_METADATA_LENGTH = 1024; // quest description (may be an inline data: URI)
    uint32 public constant MAX_WINNERS_LIMIT = 10_000;

    uint256 public questCount;
    /// @notice Number of approved quests per address — the portable "stamps" record.
    mapping(address => uint256) public stamps;

    mapping(uint256 => Quest) private _quests;
    mapping(uint256 => mapping(address => Submission)) private _submissions;
    /// @dev Every address that ever submitted to a quest, in order (lets UIs list submissions without an indexer).
    mapping(uint256 => address[]) private _submitters;
    /// @dev Quest ids a holder has been approved for (one entry per stamp).
    mapping(address => uint256[]) private _stampedQuestIds;

    uint256 private _lock = 1;

    // ───────────────────────────── events ─────────────────────────────

    event QuestCreated(
        uint256 indexed questId,
        address indexed creator,
        address token,
        uint256 reward,
        uint32 maxWinners,
        uint64 submitDeadline,
        string metadataURI
    );
    event Submitted(uint256 indexed questId, address indexed submitter, string proofURI);
    event Approved(uint256 indexed questId, address indexed submitter, uint256 reward, bool settledAfterWindow);
    event Rejected(uint256 indexed questId, address indexed submitter);
    event Refunded(uint256 indexed questId, address indexed creator, uint32 slots, uint256 amount);

    // ───────────────────────────── errors ─────────────────────────────

    error NotAgentIdHolder(address account);
    error QuestNotFound();
    error NotCreator();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error ReviewWindowOpen();
    error CreatorCannotSubmit();
    error AlreadySubmitted();
    error NotPending();
    error NoSlotsLeft();
    error BadParams();
    error BadFunding();
    error TransferFailed();
    error NothingToRefund();
    error Reentrancy();

    // ───────────────────────────── modifiers ─────────────────────────────

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    modifier onlyCreator(uint256 questId) {
        if (_quests[questId].creator == address(0)) revert QuestNotFound();
        if (msg.sender != _quests[questId].creator) revert NotCreator();
        _;
    }

    constructor(address agentIdContract) {
        if (agentIdContract == address(0) || agentIdContract.code.length == 0) revert BadParams();
        agentId = IAgentID(agentIdContract);
    }

    // ───────────────────────────── creating quests ─────────────────────────────

    /// @notice Post a quest and escrow `reward * maxWinners`.
    /// @param token address(0) for native BNB, otherwise a plain ERC-20 (no fee-on-transfer).
    ///        Must be address(0) when `reward` is 0 (proof-only quest, no escrow).
    /// @param reward amount paid to each approved submission.
    /// @param maxWinners how many submissions can be approved (1..10,000).
    /// @param submitDeadline unix time after which no new submissions are accepted.
    /// @param metadataURI where the quest description lives (max 256 bytes).
    function createQuest(
        address token,
        uint256 reward,
        uint32 maxWinners,
        uint64 submitDeadline,
        string calldata metadataURI
    ) external payable nonReentrant returns (uint256 questId) {
        if (
            maxWinners == 0 || maxWinners > MAX_WINNERS_LIMIT || submitDeadline <= block.timestamp
                || bytes(metadataURI).length == 0 || bytes(metadataURI).length > MAX_METADATA_LENGTH
        ) revert BadParams();

        uint256 total = reward * maxWinners; // checked arithmetic: reverts on overflow

        if (reward == 0) {
            if (token != address(0) || msg.value != 0) revert BadFunding();
        } else if (token == address(0)) {
            if (msg.value != total) revert BadFunding();
        } else {
            if (msg.value != 0 || token.code.length == 0) revert BadFunding();
            uint256 beforeBal = _balanceOf(token, address(this));
            _safeTransferFrom(token, msg.sender, address(this), total);
            if (_balanceOf(token, address(this)) - beforeBal != total) revert BadFunding(); // rejects fee-on-transfer
        }

        questId = ++questCount;
        _quests[questId] = Quest({
            creator: msg.sender,
            token: token,
            reward: reward,
            maxWinners: maxWinners,
            slotsLeft: maxWinners,
            pending: 0,
            submitDeadline: submitDeadline,
            metadataURI: metadataURI
        });

        emit QuestCreated(questId, msg.sender, token, reward, maxWinners, submitDeadline, metadataURI);
    }

    // ───────────────────────────── submitting ─────────────────────────────

    /// @notice Submit proof for a quest. The caller must hold an Agent ID.
    ///         One submission per address per quest; a rejected submission may be resubmitted
    ///         until the deadline.
    function submit(uint256 questId, string calldata proofURI) external {
        Quest storage q = _quests[questId];
        if (q.creator == address(0)) revert QuestNotFound();
        if (block.timestamp > q.submitDeadline) revert DeadlinePassed();
        if (msg.sender == q.creator) revert CreatorCannotSubmit();
        if (!_isHolder(msg.sender)) revert NotAgentIdHolder(msg.sender);
        if (bytes(proofURI).length == 0 || bytes(proofURI).length > MAX_URI_LENGTH) revert BadParams();

        Submission storage s = _submissions[questId][msg.sender];
        if (s.status != Status.None && s.status != Status.Rejected) revert AlreadySubmitted();

        if (s.status == Status.None) _submitters[questId].push(msg.sender);
        s.status = Status.Pending;
        s.proofURI = proofURI;
        q.pending += 1;

        emit Submitted(questId, msg.sender, proofURI);
    }

    // ───────────────────────────── reviewing ─────────────────────────────

    /// @notice Approve a pending submission and pay its reward. Creator only.
    ///         Reverts if the submitter no longer holds an Agent ID.
    function approve(uint256 questId, address submitter) external onlyCreator(questId) nonReentrant {
        _approve(questId, submitter, false);
    }

    /// @notice Approve several pending submissions in one transaction. Creator only.
    function approveMany(uint256 questId, address[] calldata submitters) external onlyCreator(questId) nonReentrant {
        for (uint256 i = 0; i < submitters.length; i++) {
            _approve(questId, submitters[i], false);
        }
    }

    /// @notice Reject a pending submission. Creator only. The submitter may resubmit
    ///         before the deadline.
    function reject(uint256 questId, address submitter) external onlyCreator(questId) {
        Submission storage s = _submissions[questId][submitter];
        if (s.status != Status.Pending) revert NotPending();
        s.status = Status.Rejected;
        _quests[questId].pending -= 1;
        emit Rejected(questId, submitter);
    }

    /// @notice Anti-ghosting: once the review window has passed with no decision, anyone
    ///         can settle a pending submission in the submitter's favour (while slots remain).
    function claimUnreviewed(uint256 questId, address submitter) external nonReentrant {
        Quest storage q = _quests[questId];
        if (q.creator == address(0)) revert QuestNotFound();
        if (block.timestamp <= uint256(q.submitDeadline) + REVIEW_WINDOW) revert ReviewWindowOpen();
        _approve(questId, submitter, true);
    }

    /// @notice After the deadline, the creator can take back escrow for slots that no
    ///         pending submission could still claim.
    function refundUnused(uint256 questId) external onlyCreator(questId) nonReentrant {
        Quest storage q = _quests[questId];
        if (block.timestamp <= q.submitDeadline) revert DeadlineNotPassed();

        uint32 reserved = q.pending < q.slotsLeft ? q.pending : q.slotsLeft;
        uint32 freeSlots = q.slotsLeft - reserved;
        uint256 amount = uint256(freeSlots) * q.reward;
        if (amount == 0) revert NothingToRefund();

        q.slotsLeft = reserved;
        _pay(q.token, q.creator, amount);
        emit Refunded(questId, q.creator, freeSlots, amount);
    }

    // ───────────────────────────── views ─────────────────────────────

    function isAgentIdHolder(address account) external view returns (bool) {
        return _isHolder(account);
    }

    function getQuest(uint256 questId) external view returns (Quest memory) {
        if (_quests[questId].creator == address(0)) revert QuestNotFound();
        return _quests[questId];
    }

    function getSubmission(uint256 questId, address submitter) external view returns (Status status, string memory proofURI) {
        Submission storage s = _submissions[questId][submitter];
        return (s.status, s.proofURI);
    }

    function submitterCount(uint256 questId) external view returns (uint256) {
        return _submitters[questId].length;
    }

    /// @notice Page through the addresses that submitted to a quest (oldest first).
    function getSubmitters(uint256 questId, uint256 start, uint256 limit) external view returns (address[] memory out) {
        address[] storage all = _submitters[questId];
        if (start >= all.length) return new address[](0);
        uint256 end = start + limit;
        if (end > all.length) end = all.length;
        out = new address[](end - start);
        for (uint256 i = start; i < end; i++) {
            out[i - start] = all[i];
        }
    }

    /// @notice Quest ids this address has been approved for — one per stamp.
    function stampedQuestIds(address holder) external view returns (uint256[] memory) {
        return _stampedQuestIds[holder];
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _approve(uint256 questId, address submitter, bool afterWindow) private {
        Quest storage q = _quests[questId];
        Submission storage s = _submissions[questId][submitter];

        if (s.status != Status.Pending) revert NotPending();
        if (q.slotsLeft == 0) revert NoSlotsLeft();
        // Payee check: rewards only ever reach a current Agent ID holder.
        if (!_isHolder(submitter)) revert NotAgentIdHolder(submitter);

        // effects
        s.status = Status.Approved;
        q.pending -= 1;
        q.slotsLeft -= 1;
        stamps[submitter] += 1;
        _stampedQuestIds[submitter].push(questId);

        // interaction
        if (q.reward > 0) _pay(q.token, submitter, q.reward);

        emit Approved(questId, submitter, q.reward, afterWindow);
    }

    function _isHolder(address account) private view returns (bool) {
        return agentId.balanceOf(account) > 0;
    }

    function _pay(address token, address to, uint256 amount) private {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            _safeTransfer(token, to, amount);
        }
    }

    function _balanceOf(address token, address account) private view returns (uint256) {
        (bool ok, bytes memory data) = token.staticcall(abi.encodeWithSelector(0x70a08231, account));
        if (!ok || data.length < 32) revert TransferFailed();
        return abi.decode(data, (uint256));
    }

    function _safeTransfer(address token, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }
}
