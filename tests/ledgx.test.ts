// File: tests/ledgx.test.ts
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Ledgx } from "../target/types/ledgx";
import { assert } from "chai";

describe("ledgx", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Ledgx as Program<Ledgx>;
  const authority = provider.wallet;

  it("Creates a proposal", async () => {
    const proposal = anchor.web3.Keypair.generate();
    await program.methods
      .createProposal("Test Proposal", "This is a test proposal.")
      .accounts({
        proposal: proposal.publicKey,
        user: authority.publicKey,
      })
      .signers([proposal])
      .rpc();

    const proposalAccount = await program.account.proposal.fetch(proposal.publicKey);
    assert.equal(proposalAccount.title, "Test Proposal");
    assert.ok(proposalAccount.creator.equals(authority.publicKey));
  });

  it("Creates a user PDA and delegates a vote", async () => {
    const delegateTo = anchor.web3.Keypair.generate();

    // Find the PDA for the user's account.
    const [userAccountPDA] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("user"), authority.publicKey.toBuffer()],
      program.programId
    );

    // 1. Create the user account at the PDA.
    await program.methods
      .createUser()
      .accounts({
        userAccount: userAccountPDA,
        user: authority.publicKey,
      } as any) // Use type assertion to bypass a potential client-side type error.
      .rpc();

    // Fetch to confirm creation
    const fetchedUserAccount1 = await program.account.user.fetch(userAccountPDA);
    assert.ok(fetchedUserAccount1.authority.equals(authority.publicKey));
    assert.ok(fetchedUserAccount1.delegate.equals(authority.publicKey));
    
    // 2. Now delegate the vote.
    await program.methods
      .delegateVote(delegateTo.publicKey)
      .accounts({
        userAccount: userAccountPDA,
        authority: authority.publicKey,
      })
      .rpc();

    const fetchedUserAccount2 = await program.account.user.fetch(userAccountPDA);
    assert.ok(fetchedUserAccount2.delegate.equals(delegateTo.publicKey));
  });

  it("Votes on a proposal", async () => {
    const proposal = anchor.web3.Keypair.generate();
    const voter = anchor.web3.Keypair.generate();

    await provider.connection.requestAirdrop(voter.publicKey, 1000000000);
    await new Promise(resolve => setTimeout(resolve, 500));

    await program.methods
      .createProposal("Test Proposal 2", "This is another test proposal.")
      .accounts({
        proposal: proposal.publicKey,
        user: authority.publicKey,
      })
      .signers([proposal])
      .rpc();

    await program.methods
      .vote(true)
      .accounts({
        proposal: proposal.publicKey,
        voter: voter.publicKey,
      })
      .signers([voter])
      .rpc();

    const proposalAccount = await program.account.proposal.fetch(proposal.publicKey);
    assert.equal(proposalAccount.votesFor.toNumber(), 1);
    assert.ok(proposalAccount.voters[0].equals(voter.publicKey));
  });
});
