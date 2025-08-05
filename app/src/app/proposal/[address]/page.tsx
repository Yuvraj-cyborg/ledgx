// File: src/app/proposal/[address]/page.tsx
'use client';

import { Header } from "@/components/Header";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useDelegation } from "@/hooks/useDelegation";
import { ProposalAccount } from "@/components/ProposalList";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import * as anchor from '@coral-xyz/anchor';

const ProposalDetail = () => {
    const { address } = useParams();
    const { program, wallet, provider } = useWorkspace();
    const { resolveDelegation, getVotingPower, getDelegators } = useDelegation();
    const [proposal, setProposal] = useState<ProposalAccount | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [votingPower, setVotingPower] = useState<number>(1);
    const [delegationInfo, setDelegationInfo] = useState<{
        effectiveVoter: PublicKey;
        delegationChain: PublicKey[];
        voteWeight: number;
    } | null>(null);

    const fetchProposal = useCallback(async () => {
        if (!program || typeof address !== 'string') return;
        setIsLoading(true);
        try {
            const proposalAddress = new PublicKey(address);
            const account = await program.account.proposal.fetch(proposalAddress);
            setProposal(account);
        } catch (err) {
            console.error("Failed to fetch proposal:", err);
            setError("Could not load the proposal.");
        } finally {
            setIsLoading(false);
        }
    }, [program, address]);

    // Load delegation info when wallet connects
    const loadDelegationInfo = useCallback(async () => {
        if (!wallet?.publicKey) return;

        try {
            const delegation = await resolveDelegation(wallet.publicKey);
            setDelegationInfo(delegation);

            const power = await getVotingPower(delegation.effectiveVoter);
            setVotingPower(power);
        } catch (error) {
            console.error('Error loading delegation info:', error);
            setDelegationInfo({
                effectiveVoter: wallet.publicKey,
                delegationChain: [wallet.publicKey],
                voteWeight: 1
            });
            setVotingPower(1);
        }
    }, [wallet?.publicKey, resolveDelegation, getVotingPower]);

    useEffect(() => {
        fetchProposal();
        loadDelegationInfo();
    }, [fetchProposal, loadDelegationInfo]);

    const handleVote = async (vote: boolean) => {
        if (!program || !wallet?.publicKey || !provider || typeof address !== 'string' || !delegationInfo) return;
        setIsLoading(true);
        setError('');

        try {
            const proposalAddress = new PublicKey(address);

            console.log(`Voting as ${wallet.publicKey.toString()}`);
            console.log(`Effective voter: ${delegationInfo.effectiveVoter.toString()}`);
            console.log(`Vote weight: ${delegationInfo.voteWeight}`);
            console.log(`Delegation chain: ${delegationInfo.delegationChain.map(pk => pk.toString()).join(' -> ')}`);

            let ix;

            // Check if delegation is involved
            const isDelegated = !delegationInfo.effectiveVoter.equals(wallet.publicKey);

            if (isDelegated) {
                // Use delegated vote instruction
                const [voterUserPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                    [Buffer.from("user"), wallet.publicKey.toBuffer()],
                    program.programId
                );

                console.log('Using delegated vote instruction');

                try {
                    // Get all delegators to pass as remaining accounts for vote weight calculation
                    const delegators = await getDelegators(delegationInfo.effectiveVoter);
                    const remainingAccounts = [];
                    
                    // Add user accounts for each delegator
                    for (const delegator of delegators) {
                        try {
                            const [delegatorUserPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                                [Buffer.from("user"), delegator.toBuffer()],
                                program.programId
                            );
                            remainingAccounts.push({
                                pubkey: delegatorUserPDA,
                                isWritable: false,
                                isSigner: false,
                            });
                        } catch (e) {
                            console.warn(`Could not create PDA for delegator ${delegator.toString()}`);
                        }
                    }
                    
                    console.log(`Adding ${remainingAccounts.length} delegator accounts for vote weight calculation`);
                    
                    ix = await program.methods
                        .voteDelegated(vote)
                        .accounts({
                            proposal: proposalAddress,
                            originalVoter: wallet.publicKey,
                            effectiveVoter: delegationInfo.effectiveVoter,
                            voterUserAccount: voterUserPDA,
                        })
                        .remainingAccounts(remainingAccounts)
                        .instruction();
                } catch (delegatedVoteError) {
                    console.warn('Delegated vote instruction failed, falling back to regular vote:', delegatedVoteError);
                    // Fallback to regular vote if delegated vote instruction doesn't exist
                    ix = await program.methods
                        .vote(vote)
                        .accounts({
                            proposal: proposalAddress,
                            voter: wallet.publicKey,
                        })
                        .instruction();
                }
            } else {
                // Use regular vote instruction for direct voting
                console.log('Using regular vote instruction');
                
                // Get delegators for vote weight calculation
                const delegators = await getDelegators(wallet.publicKey);
                const remainingAccounts = [];
                
                // Add user accounts for each delegator
                for (const delegator of delegators) {
                    try {
                        const [delegatorUserPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                            [Buffer.from("user"), delegator.toBuffer()],
                            program.programId
                        );
                        remainingAccounts.push({
                            pubkey: delegatorUserPDA,
                            isWritable: false,
                            isSigner: false,
                        });
                    } catch (e) {
                        console.warn(`Could not create PDA for delegator ${delegator.toString()}`);
                    }
                }
                
                console.log(`Adding ${remainingAccounts.length} delegator accounts for vote weight calculation`);
                
                ix = await program.methods
                    .vote(vote)
                    .accounts({
                        proposal: proposalAddress,
                        voter: wallet.publicKey,
                    })
                    .remainingAccounts(remainingAccounts)
                    .instruction();
            }

            const tx = new Transaction().add(ix);
            const signature = await provider.sendAndConfirm(tx);
            console.log("Vote transaction signature", signature);

            if (isDelegated) {
                console.log(`✅ Delegated vote cast: ${wallet.publicKey.toString()} → ${delegationInfo.effectiveVoter.toString()}`);
            }

            await fetchProposal(); // Refresh the proposal data
            await loadDelegationInfo(); // Refresh delegation info
        } catch (err: any) {
            console.error("Failed to vote:", err);
            setError(err.message || "An error occurred while voting.");
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return <div className="bg-gray-950 min-h-screen text-white text-center p-8">Loading proposal...</div>;
    }

    if (error || !proposal) {
        return <div className="bg-gray-950 min-h-screen text-white text-center p-8">{error}</div>;
    }

    const votesFor = proposal.votesFor.toNumber();
    const votesAgainst = proposal.votesAgainst.toNumber();
    const totalVotes = votesFor + votesAgainst;
    const forPercentage = totalVotes > 0 ? (votesFor / totalVotes) * 100 : 0;
    const againstPercentage = totalVotes > 0 ? (votesAgainst / totalVotes) * 100 : 0;

    return (
        <div className="bg-gray-950 min-h-screen text-white">
            <Header />
            <main className="container mx-auto p-8">
                <div className="bg-gray-800 border border-gray-700 rounded-lg p-8">
                    <h1 className="text-4xl font-extrabold mb-4">{proposal.title}</h1>
                    <p className="text-gray-400 mb-6">{proposal.description}</p>

                    {/* Delegation Info */}
                    {delegationInfo && wallet?.publicKey && (
                        <div className="bg-gray-900 border border-gray-600 rounded-lg p-4 mb-6">
                            <h3 className="text-lg font-semibold text-cyan-400 mb-2">Voting Information</h3>
                            <div className="space-y-2 text-sm">
                                <div>
                                    <span className="text-gray-400">Your Address: </span>
                                    <span className="font-mono text-white">{wallet.publicKey.toString().slice(0, 8)}...</span>
                                </div>
                                <div>
                                    <span className="text-gray-400">Effective Voter: </span>
                                    <span className="font-mono text-cyan-300">
                                        {delegationInfo.effectiveVoter.toString().slice(0, 8)}...
                                    </span>
                                    {!delegationInfo.effectiveVoter.equals(wallet.publicKey) && (
                                        <span className="text-yellow-400 ml-2">(Delegated)</span>
                                    )}
                                </div>
                                <div>
                                    <span className="text-gray-400">Voting Power: </span>
                                    <span className="text-green-400 font-semibold">{votingPower}</span>
                                </div>
                                {delegationInfo.delegationChain.length > 1 && (
                                    <div>
                                        <span className="text-gray-400">Delegation Chain: </span>
                                        <div className="text-xs font-mono text-gray-300 mt-1">
                                            {delegationInfo.delegationChain.map((pk, index) => (
                                                <span key={pk.toString()}>
                                                    {pk.toString().slice(0, 8)}...
                                                    {index < delegationInfo.delegationChain.length - 1 && ' → '}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="mb-6">
                        <div className="flex justify-between text-sm font-semibold mb-2">
                            <span className="text-green-400">For: {votesFor}</span>
                            <span className="text-red-400">Against: {votesAgainst}</span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-4">
                            <div
                                className="bg-green-500 h-4 rounded-l-full"
                                style={{ width: `${forPercentage}%` }}
                            ></div>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <button
                            onClick={() => handleVote(true)}
                            disabled={isLoading}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors flex-1"
                        >
                            Vote For
                        </button>
                        <button
                            onClick={() => handleVote(false)}
                            disabled={isLoading}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-lg transition-colors flex-1"
                        >
                            Vote Against
                        </button>
                    </div>
                    {error && <p className="text-red-500 mt-4 text-center">{error}</p>}
                </div>
            </main>
        </div>
    );
};

export default ProposalDetail;