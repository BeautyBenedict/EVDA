const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const DAY = 24 * 60 * 60;
const REVIEW_WINDOW = 7 * DAY;
const ZERO = ethers.ZeroAddress;
const Status = { None: 0n, Pending: 1n, Approved: 2n, Rejected: 3n };
const URI = "ipfs://quest-metadata";
const PROOF = "https://x.com/alice/status/1";

async function deploy() {
  const [creator, alice, bob, carol, outsider, other] = await ethers.getSigners();
  const agentId = await (await ethers.getContractFactory("MockAgentID")).deploy();
  const quests = await (await ethers.getContractFactory("EvdaQuests")).deploy(await agentId.getAddress());
  for (const s of [alice, bob, carol]) await agentId.setHolder(s.address, true);
  const token = await (await ethers.getContractFactory("MockToken")).deploy();
  const deadline = BigInt(await time.latest()) + BigInt(3 * DAY);
  return { agentId, quests, token, creator, alice, bob, carol, outsider, other, deadline };
}

async function withNativeQuest(reward = ethers.parseEther("0.1"), winners = 2) {
  const f = await deploy();
  const total = reward * BigInt(winners);
  await f.quests.createQuest(ZERO, reward, winners, f.deadline, URI, { value: total });
  return { ...f, reward, winners, questId: 1n };
}

describe("EvdaQuests", () => {
  describe("constructor", () => {
    it("stores the Agent ID contract and rejects bad addresses", async () => {
      const { quests, agentId, creator } = await loadFixture(deploy);
      expect(await quests.agentId()).to.equal(await agentId.getAddress());
      const F = await ethers.getContractFactory("EvdaQuests");
      await expect(F.deploy(ZERO)).to.be.revertedWithCustomError(quests, "BadParams");
      await expect(F.deploy(creator.address)).to.be.revertedWithCustomError(quests, "BadParams"); // EOA, no code
    });

    it("has no owner and cannot receive stray BNB", async () => {
      const { quests, creator } = await loadFixture(deploy);
      expect(quests.owner).to.equal(undefined);
      await expect(creator.sendTransaction({ to: await quests.getAddress(), value: 1n })).to.be.reverted;
    });
  });

  describe("createQuest", () => {
    it("escrows native BNB and records the quest", async () => {
      const { quests, creator, deadline } = await loadFixture(deploy);
      const reward = ethers.parseEther("0.1");
      await expect(quests.createQuest(ZERO, reward, 3, deadline, URI, { value: reward * 3n }))
        .to.emit(quests, "QuestCreated")
        .withArgs(1n, creator.address, ZERO, reward, 3n, deadline, URI);
      expect(await ethers.provider.getBalance(await quests.getAddress())).to.equal(reward * 3n);
      const q = await quests.getQuest(1n);
      expect(q.creator).to.equal(creator.address);
      expect(q.slotsLeft).to.equal(3n);
      expect(q.pending).to.equal(0n);
      expect(await quests.questCount()).to.equal(1n);
    });

    it("rejects wrong funding and bad params", async () => {
      const { quests, deadline } = await loadFixture(deploy);
      const r = ethers.parseEther("0.1");
      await expect(quests.createQuest(ZERO, r, 2, deadline, URI, { value: r })).to.be.revertedWithCustomError(quests, "BadFunding");
      await expect(quests.createQuest(ZERO, r, 0, deadline, URI, { value: 0 })).to.be.revertedWithCustomError(quests, "BadParams");
      await expect(quests.createQuest(ZERO, r, 1, 1n, URI, { value: r })).to.be.revertedWithCustomError(quests, "BadParams");
      await expect(quests.createQuest(ZERO, r, 1, deadline, "", { value: r })).to.be.revertedWithCustomError(quests, "BadParams");
      await expect(quests.createQuest(ZERO, r, 1, deadline, "x".repeat(1025), { value: r })).to.be.revertedWithCustomError(quests, "BadParams");
      await expect(quests.createQuest(ZERO, r, 10001, deadline, URI, { value: r * 10001n })).to.be.revertedWithCustomError(quests, "BadParams");
    });

    it("escrows ERC-20 rewards", async () => {
      const { quests, token, creator, deadline } = await loadFixture(deploy);
      await token.mint(creator.address, 1000n);
      await token.approve(await quests.getAddress(), 1000n);
      await quests.createQuest(await token.getAddress(), 100n, 5, deadline, URI);
      expect(await token.balanceOf(await quests.getAddress())).to.equal(500n);
    });

    it("rejects fee-on-transfer tokens, EOA tokens, and ERC-20 sent with BNB", async () => {
      const { quests, creator, deadline, other } = await loadFixture(deploy);
      const fee = await (await ethers.getContractFactory("MockFeeToken")).deploy();
      await fee.mint(creator.address, 1000n);
      await fee.approve(await quests.getAddress(), 1000n);
      await expect(quests.createQuest(await fee.getAddress(), 100n, 5, deadline, URI)).to.be.revertedWithCustomError(quests, "BadFunding");
      await expect(quests.createQuest(other.address, 100n, 1, deadline, URI)).to.be.revertedWithCustomError(quests, "BadFunding");
      const t = await (await ethers.getContractFactory("MockToken")).deploy();
      await expect(quests.createQuest(await t.getAddress(), 100n, 1, deadline, URI, { value: 1n })).to.be.revertedWithCustomError(quests, "BadFunding");
    });

    it("proof-only quests (reward 0) need no funds and no token", async () => {
      const { quests, token, deadline } = await loadFixture(deploy);
      await quests.createQuest(ZERO, 0, 10, deadline, URI);
      await expect(quests.createQuest(await token.getAddress(), 0, 10, deadline, URI)).to.be.revertedWithCustomError(quests, "BadFunding");
      await expect(quests.createQuest(ZERO, 0, 10, deadline, URI, { value: 1n })).to.be.revertedWithCustomError(quests, "BadFunding");
    });
  });

  describe("submit (Agent ID gate)", () => {
    it("only Agent ID holders can submit", async () => {
      const { quests, outsider, alice, questId } = await withNativeQuest();
      await expect(quests.connect(outsider).submit(questId, PROOF))
        .to.be.revertedWithCustomError(quests, "NotAgentIdHolder")
        .withArgs(outsider.address);
      await expect(quests.connect(alice).submit(questId, PROOF)).to.emit(quests, "Submitted").withArgs(questId, alice.address, PROOF);
      const [status, proof] = await quests.getSubmission(questId, alice.address);
      expect(status).to.equal(Status.Pending);
      expect(proof).to.equal(PROOF);
      expect((await quests.getQuest(questId)).pending).to.equal(1n);
    });

    it("one submission per holder; creator can't submit; deadline enforced; unknown quest", async () => {
      const { quests, alice, creator, agentId, questId, deadline } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await expect(quests.connect(alice).submit(questId, PROOF)).to.be.revertedWithCustomError(quests, "AlreadySubmitted");
      await agentId.setHolder(creator.address, true);
      await expect(quests.submit(questId, PROOF)).to.be.revertedWithCustomError(quests, "CreatorCannotSubmit");
      await expect(quests.connect(alice).submit(99n, PROOF)).to.be.revertedWithCustomError(quests, "QuestNotFound");
      await expect(quests.connect(alice).submit(questId, "")).to.be.revertedWithCustomError(quests, "BadParams");
      await time.increaseTo(deadline + 1n);
      const [, , bobSigner] = await ethers.getSigners();
      await expect(quests.connect(bobSigner).submit(questId, PROOF)).to.be.revertedWithCustomError(quests, "DeadlinePassed");
    });
  });

  describe("approve / reject", () => {
    it("pays the reward, adds a stamp, and frees a pending slot", async () => {
      const { quests, alice, reward, questId } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await expect(quests.approve(questId, alice.address)).to.changeEtherBalance(alice, reward);
      expect(await quests.stamps(alice.address)).to.equal(1n);
      const q = await quests.getQuest(questId);
      expect(q.pending).to.equal(0n);
      expect(q.slotsLeft).to.equal(1n);
      expect((await quests.getSubmission(questId, alice.address))[0]).to.equal(Status.Approved);
    });

    it("only the creator can approve or reject", async () => {
      const { quests, alice, outsider, questId } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await expect(quests.connect(outsider).approve(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotCreator");
      await expect(quests.connect(outsider).reject(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotCreator");
      await expect(quests.approve(99n, alice.address)).to.be.revertedWithCustomError(quests, "QuestNotFound");
    });

    it("cannot approve a non-pending submission or approve twice", async () => {
      const { quests, alice, bob, questId } = await withNativeQuest();
      await expect(quests.approve(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotPending");
      await quests.connect(alice).submit(questId, PROOF);
      await quests.approve(questId, alice.address);
      await expect(quests.approve(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotPending");
      await expect(quests.approve(questId, bob.address)).to.be.revertedWithCustomError(quests, "NotPending");
    });

    it("enforces maxWinners", async () => {
      const { quests, alice, bob, carol, questId } = await withNativeQuest(ethers.parseEther("0.1"), 2);
      for (const s of [alice, bob, carol]) await quests.connect(s).submit(questId, PROOF);
      await quests.approve(questId, alice.address);
      await quests.approve(questId, bob.address);
      await expect(quests.approve(questId, carol.address)).to.be.revertedWithCustomError(quests, "NoSlotsLeft");
    });

    it("never pays someone who no longer holds an Agent ID", async () => {
      const { quests, agentId, alice, questId } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await agentId.setHolder(alice.address, false);
      await expect(quests.approve(questId, alice.address))
        .to.be.revertedWithCustomError(quests, "NotAgentIdHolder")
        .withArgs(alice.address);
    });

    it("reject lets the submitter resubmit before the deadline", async () => {
      const { quests, alice, questId } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await expect(quests.reject(questId, alice.address)).to.emit(quests, "Rejected").withArgs(questId, alice.address);
      expect((await quests.getQuest(questId)).pending).to.equal(0n);
      await expect(quests.reject(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotPending");
      await quests.connect(alice).submit(questId, "https://x.com/alice/status/2");
      expect((await quests.getSubmission(questId, alice.address))[1]).to.equal("https://x.com/alice/status/2");
      await quests.approve(questId, alice.address);
    });

    it("approveMany pays several at once", async () => {
      const { quests, alice, bob, reward, questId } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await quests.connect(bob).submit(questId, PROOF);
      await expect(quests.approveMany(questId, [alice.address, bob.address])).to.changeEtherBalances([alice, bob], [reward, reward]);
      expect(await quests.stamps(bob.address)).to.equal(1n);
    });

    it("pays ERC-20 rewards", async () => {
      const { quests, token, creator, alice, deadline } = await loadFixture(deploy);
      await token.mint(creator.address, 1000n);
      await token.approve(await quests.getAddress(), 1000n);
      await quests.createQuest(await token.getAddress(), 100n, 2, deadline, URI);
      await quests.connect(alice).submit(1n, PROOF);
      await quests.approve(1n, alice.address);
      expect(await token.balanceOf(alice.address)).to.equal(100n);
    });

    it("proof-only quests still stamp the holder", async () => {
      const { quests, alice, deadline } = await loadFixture(deploy);
      await quests.createQuest(ZERO, 0, 5, deadline, URI);
      await quests.connect(alice).submit(1n, PROOF);
      await quests.approve(1n, alice.address);
      expect(await quests.stamps(alice.address)).to.equal(1n);
    });
  });

  describe("enumeration for UIs", () => {
    it("lists submitters in order, once each, with paging", async () => {
      const { quests, alice, bob, carol, questId } = await withNativeQuest(ethers.parseEther("0.1"), 3);
      await quests.connect(alice).submit(questId, PROOF);
      await quests.connect(bob).submit(questId, PROOF);
      await quests.reject(questId, alice.address);
      await quests.connect(alice).submit(questId, "https://x.com/alice/status/2"); // resubmit: not listed twice
      await quests.connect(carol).submit(questId, PROOF);
      expect(await quests.submitterCount(questId)).to.equal(3n);
      expect(await quests.getSubmitters(questId, 0, 10)).to.deep.equal([alice.address, bob.address, carol.address]);
      expect(await quests.getSubmitters(questId, 1, 1)).to.deep.equal([bob.address]);
      expect(await quests.getSubmitters(questId, 5, 10)).to.deep.equal([]);
    });

    it("records one stamped quest id per approval", async () => {
      const { quests, alice, deadline } = await loadFixture(deploy);
      await quests.createQuest(ZERO, 0, 5, deadline, URI);
      await quests.createQuest(ZERO, 0, 5, deadline, URI);
      await quests.connect(alice).submit(1n, PROOF);
      await quests.connect(alice).submit(2n, PROOF);
      await quests.approve(2n, alice.address);
      await quests.approve(1n, alice.address);
      expect(await quests.stampedQuestIds(alice.address)).to.deep.equal([2n, 1n]);
    });
  });

  describe("claimUnreviewed (creator can't ghost)", () => {
    it("is locked during the review window, open after", async () => {
      const { quests, alice, outsider, reward, questId, deadline } = await withNativeQuest();
      await quests.connect(alice).submit(questId, PROOF);
      await time.increaseTo(deadline + BigInt(REVIEW_WINDOW) - 5n);
      await expect(quests.claimUnreviewed(questId, alice.address)).to.be.revertedWithCustomError(quests, "ReviewWindowOpen");
      await time.increaseTo(deadline + BigInt(REVIEW_WINDOW) + 1n);
      // anyone can trigger it; the reward still goes to the submitter
      await expect(quests.connect(outsider).claimUnreviewed(questId, alice.address)).to.changeEtherBalance(alice, reward);
      await expect(quests.claimUnreviewed(questId, alice.address)).to.be.revertedWithCustomError(quests, "NotPending");
    });

    it("still respects maxWinners and the payee check", async () => {
      const { quests, agentId, alice, bob, carol, questId, deadline } = await withNativeQuest(ethers.parseEther("0.1"), 1);
      await quests.connect(alice).submit(questId, PROOF);
      await quests.connect(bob).submit(questId, PROOF);
      await quests.connect(carol).submit(questId, PROOF);
      await agentId.setHolder(carol.address, false);
      await time.increaseTo(deadline + BigInt(REVIEW_WINDOW) + 1n);
      await expect(quests.claimUnreviewed(questId, carol.address)).to.be.revertedWithCustomError(quests, "NotAgentIdHolder");
      await quests.claimUnreviewed(questId, alice.address);
      await expect(quests.claimUnreviewed(questId, bob.address)).to.be.revertedWithCustomError(quests, "NoSlotsLeft");
    });
  });

  describe("refundUnused", () => {
    it("only after the deadline, and only for slots nobody can still claim", async () => {
      const { quests, creator, alice, bob, reward, questId, deadline } = await withNativeQuest(ethers.parseEther("0.1"), 5);
      await quests.connect(alice).submit(questId, PROOF);
      await quests.connect(bob).submit(questId, PROOF);
      await expect(quests.refundUnused(questId)).to.be.revertedWithCustomError(quests, "DeadlineNotPassed");
      await time.increaseTo(deadline + 1n);
      // 5 slots, 2 pending -> 3 refundable, 2 stay reserved
      await expect(quests.refundUnused(questId)).to.changeEtherBalance(creator, reward * 3n);
      expect((await quests.getQuest(questId)).slotsLeft).to.equal(2n);
      await expect(quests.refundUnused(questId)).to.be.revertedWithCustomError(quests, "NothingToRefund");
      // pending submitters are still fully payable afterwards
      await expect(quests.approve(questId, alice.address)).to.changeEtherBalance(alice, reward);
      await expect(quests.approve(questId, bob.address)).to.changeEtherBalance(bob, reward);
      expect(await ethers.provider.getBalance(await quests.getAddress())).to.equal(0n);
    });

    it("rejecting a submission frees its slot for refund", async () => {
      const { quests, creator, alice, reward, questId, deadline } = await withNativeQuest(ethers.parseEther("0.1"), 2);
      await quests.connect(alice).submit(questId, PROOF);
      await time.increaseTo(deadline + 1n);
      await quests.reject(questId, alice.address);
      await expect(quests.refundUnused(questId)).to.changeEtherBalance(creator, reward * 2n);
    });

    it("only the creator can refund; ERC-20 refunds work", async () => {
      const { quests, token, creator, outsider, deadline } = await loadFixture(deploy);
      await token.mint(creator.address, 1000n);
      await token.approve(await quests.getAddress(), 1000n);
      await quests.createQuest(await token.getAddress(), 100n, 4, deadline, URI);
      await time.increaseTo(deadline + 1n);
      await expect(quests.connect(outsider).refundUnused(1n)).to.be.revertedWithCustomError(quests, "NotCreator");
      await quests.refundUnused(1n);
      expect(await token.balanceOf(creator.address)).to.equal(1000n);
      expect(await token.balanceOf(await quests.getAddress())).to.equal(0n);
    });
  });

  describe("attack resistance", () => {
    it("a re-entering payee cannot drain or double-settle", async () => {
      const { quests, agentId, alice, questId, deadline } = await withNativeQuest(ethers.parseEther("0.1"), 2);
      const attacker = await (await ethers.getContractFactory("ReentrantSubmitter")).deploy(await quests.getAddress());
      await agentId.setHolder(await attacker.getAddress(), true);
      await attacker.setVictim(alice.address);
      await attacker.submit(questId, PROOF);
      await quests.connect(alice).submit(questId, PROOF);
      await time.increaseTo(deadline + BigInt(REVIEW_WINDOW) + 1n);
      // paying the attacker triggers its receive(), which tries to re-enter -> whole call reverts
      await expect(quests.claimUnreviewed(questId, await attacker.getAddress())).to.be.revertedWithCustomError(quests, "TransferFailed");
      expect((await quests.getQuest(questId)).slotsLeft).to.equal(2n); // nothing changed
      // honest submitter is unaffected
      await quests.claimUnreviewed(questId, alice.address);
    });

    it("a payee that rejects BNB can't block anyone else", async () => {
      const { quests, agentId, alice, reward, questId } = await withNativeQuest();
      const bad = await (await ethers.getContractFactory("RejectingHolder")).deploy();
      await agentId.setHolder(await bad.getAddress(), true);
      await bad.submit(await quests.getAddress(), questId, PROOF);
      await quests.connect(alice).submit(questId, PROOF);
      await expect(quests.approve(questId, await bad.getAddress())).to.be.revertedWithCustomError(quests, "TransferFailed");
      await quests.reject(questId, await bad.getAddress());
      await expect(quests.approve(questId, alice.address)).to.changeEtherBalance(alice, reward);
    });

    it("escrow always equals slotsLeft * reward", async () => {
      const { quests, alice, bob, reward, questId, deadline } = await withNativeQuest(ethers.parseEther("0.1"), 4);
      const check = async () => {
        const q = await quests.getQuest(questId);
        expect(await ethers.provider.getBalance(await quests.getAddress())).to.equal(BigInt(q.slotsLeft) * reward);
      };
      await check();
      await quests.connect(alice).submit(questId, PROOF);
      await quests.connect(bob).submit(questId, PROOF);
      await quests.approve(questId, alice.address);
      await check();
      await time.increaseTo(deadline + 1n);
      await quests.refundUnused(questId);
      await check();
      await quests.approve(questId, bob.address);
      await check();
    });
  });
});
