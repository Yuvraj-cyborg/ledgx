// File: src/components/DelegationManager.tsx
'use client';

import { useWorkspace } from '@/hooks/useWorkspace';
import { useDelegation } from '@/hooks/useDelegation';
import { PublicKey, Transaction } from '@solana/web3.js';
import { useEffect, useState, useCallback } from 'react';
import * as anchor from '@coral-xyz/anchor'; // Import the entire anchor library

export const DelegationManager = () => {
    const { wallet, program, provider } = useWorkspace();
    const { getDelegators, getVotingPower } = useDelegation();
    const [userAccount, setUserAccount] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [delegateAddress, setDelegateAddress] = useState('');
    const [error, setError] = useState('');
    const [delegators, setDelegators] = useState<PublicKey[]>([]);
    const [votingPower, setVotingPower] = useState<number>(1);

    const fetchUserAccount = useCallback(async () => {
        if (!program || !wallet?.publicKey) return;

        try {
            const [userPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                [Buffer.from("user"), wallet.publicKey.toBuffer()],
                program.programId
            );
            const account = await program.account.user.fetch(userPDA);
            setUserAccount(account);
            
            // Load delegation info
            const delegatorsList = await getDelegators(wallet.publicKey);
            setDelegators(delegatorsList);
            
            const power = await getVotingPower(wallet.publicKey);
            setVotingPower(power);
        } catch (err) {
            // It's normal for the account not to be found initially
            setUserAccount(null);
            setDelegators([]);
            setVotingPower(1);
        } finally {
            setIsLoading(false);
        }
    }, [program, wallet?.publicKey]);

    useEffect(() => {
        fetchUserAccount();
    }, [fetchUserAccount]);

    const handleCreateUser = async () => {
        if (!program || !wallet?.publicKey || !provider) return;
        setIsLoading(true);
        setError('');
        try {
            const [userPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                [Buffer.from("user"), wallet.publicKey.toBuffer()],
                program.programId
            );

            // THE FIX: Manually build the instruction and then the transaction.
            // This is a more robust pattern that ensures the wallet signs correctly.
            const ix = await program.methods
                .createUser()
                .accounts({
                    userAccount: userPDA,
                    user: wallet.publicKey,
                })
                .instruction();

            const tx = new Transaction().add(ix);
            const signature = await provider.sendAndConfirm(tx);
            console.log("Create user transaction signature", signature);

            await fetchUserAccount(); // Refresh account state
        } catch (err: any) {
            console.error("Failed to create user account:", err);
            setError(err.message || "An unknown error occurred during account creation.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelegateVote = async () => {
        if (!program || !wallet?.publicKey || !provider || !delegateAddress) return;
        setIsLoading(true);
        setError('');
        try {
            const delegatePubKey = new PublicKey(delegateAddress);
            const [userPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                [Buffer.from("user"), wallet.publicKey.toBuffer()],
                program.programId
            );

            // THE FIX: Manually build the instruction and then the transaction.
            const ix = await program.methods
                .delegateVote(delegatePubKey)
                .accounts({
                    userAccount: userPDA,
                })
                .instruction();

            const tx = new Transaction().add(ix);
            const signature = await provider.sendAndConfirm(tx);
            console.log("Delegate vote transaction signature", signature);

            await fetchUserAccount(); // Refresh account state
            setDelegateAddress(''); // Clear input
        } catch (err: any) {
            console.error("Failed to delegate vote:", err);
            setError("Invalid address or failed to delegate.");
        } finally {
            setIsLoading(false);
        }
    };

    if (!wallet?.publicKey) {
        return (
            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 text-center">
                <p className="text-gray-400">Connect your wallet to manage delegation.</p>
            </div>
        );
    }

    if (isLoading) {
        return <p className="text-center text-gray-400">Loading delegation status...</p>;
    }

    if (!userAccount) {
        return (
            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 text-center">
                <p className="text-white mb-4">You need a user account to participate in governance.</p>
                <button
                    onClick={handleCreateUser}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                >
                    Create My User Account
                </button>
                {error && <p className="text-red-500 mt-4">{error}</p>}
            </div>
        );
    }

    return (
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h2 className="text-2xl font-bold text-white mb-4">Manage Your Vote Delegation</h2>
            
            {/* Current Delegation Status */}
            <div className="mb-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div className="bg-gray-900 p-4 rounded-lg">
                        <h3 className="text-sm font-semibold text-gray-400 mb-1">Your Voting Power</h3>
                        <p className="text-2xl font-bold text-green-400">{votingPower}</p>
                    </div>
                    <div className="bg-gray-900 p-4 rounded-lg">
                        <h3 className="text-sm font-semibold text-gray-400 mb-1">Delegators</h3>
                        <p className="text-2xl font-bold text-blue-400">{delegators.length}</p>
                    </div>
                    <div className="bg-gray-900 p-4 rounded-lg">
                        <h3 className="text-sm font-semibold text-gray-400 mb-1">Status</h3>
                        <p className="text-sm font-semibold text-cyan-400">
                            {userAccount.delegate.equals(userAccount.authority) ? 'Self-Delegated' : 'Delegated'}
                        </p>
                    </div>
                </div>
                
                <div className="mb-4">
                    <p className="text-gray-400 mb-2">Your vote is currently delegated to:</p>
                    <p className="text-cyan-400 font-mono bg-gray-900 p-2 rounded-md break-all">
                        {userAccount.delegate.toBase58()}
                        {userAccount.delegate.equals(userAccount.authority) && (
                            <span className="text-green-400 ml-2">(Yourself)</span>
                        )}
                    </p>
                </div>
                
                {/* Show delegators if any */}
                {delegators.length > 0 && (
                    <div className="mb-4">
                        <p className="text-gray-400 mb-2">Users who delegated to you:</p>
                        <div className="bg-gray-900 p-3 rounded-md max-h-32 overflow-y-auto">
                            {delegators.map((delegator, index) => (
                                <div key={delegator.toString()} className="text-sm font-mono text-blue-300 mb-1">
                                    {index + 1}. {delegator.toString().slice(0, 8)}...{delegator.toString().slice(-8)}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            
            {/* Delegation Change Form */}
            <div className="space-y-2">
                <input
                    type="text"
                    placeholder="Enter new delegate's wallet address"
                    value={delegateAddress}
                    onChange={(e) => setDelegateAddress(e.target.value)}
                    className="w-full bg-gray-900 text-white p-3 rounded-lg border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <button
                    onClick={handleDelegateVote}
                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-3 px-4 rounded-lg transition-colors"
                >
                    Update Delegation
                </button>
            </div>
            {error && <p className="text-red-500 mt-4">{error}</p>}
        </div>
    );
};