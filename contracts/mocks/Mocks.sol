// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {EvdaQuests} from "../EvdaQuests.sol";

/// @dev TEST ONLY. Stand-in for the real soulbound Agent ID (balanceOf is all we use).
contract MockAgentID {
    mapping(address => uint256) public balanceOf;

    function setHolder(address account, bool isHolder) external {
        balanceOf[account] = isHolder ? 1 : 0;
    }
}

/// @dev TEST ONLY. Plain ERC-20.
contract MockToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external virtual returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external virtual returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// @dev TEST ONLY. Burns 1% on transferFrom — must be rejected by createQuest.
contract MockFeeToken is MockToken {
    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount - amount / 100;
        return true;
    }
}

/// @dev TEST ONLY. A malicious Agent ID holder that tries to re-enter when paid.
contract ReentrantSubmitter {
    EvdaQuests public immutable quests;
    uint256 public questId;
    address public victim;

    constructor(EvdaQuests q) {
        quests = q;
    }

    function submit(uint256 id, string calldata proof) external {
        questId = id;
        quests.submit(id, proof);
    }

    function setVictim(address v) external {
        victim = v;
    }

    receive() external payable {
        // try to settle another pending submission while being paid
        quests.claimUnreviewed(questId, victim);
    }
}

/// @dev TEST ONLY. Rejects native payments, to prove a bad payee can't brick other approvals.
contract RejectingHolder {
    function submit(EvdaQuests q, uint256 id, string calldata proof) external {
        q.submit(id, proof);
    }
}
