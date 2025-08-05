// File: src/hooks/useDelegation.ts
'use client';

import { useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useWorkspace } from './useWorkspace';
import * as anchor from '@coral-xyz/anchor';

export const useDelegation = () => {
    const { program } = useWorkspace();

    /**
     * Resolves the delegation chain to find the final effective voter
     * Handles circular delegation by limiting chain depth
     */
    const resolveDelegation = useCallback(async (
        originalVoter: PublicKey,
        maxDepth: number = 10
    ): Promise<{ effectiveVoter: PublicKey; delegationChain: PublicKey[]; voteWeight: number }> => {
        if (!program) {
            throw new Error('Program not initialized');
        }

        const visited = new Set<string>();
        const delegationChain: PublicKey[] = [originalVoter];
        let currentVoter = originalVoter;
        let depth = 0;

        try {
            while (depth < maxDepth) {
                const currentVoterStr = currentVoter.toString();

                // Check for circular delegation
                if (visited.has(currentVoterStr)) {
                    console.warn('Circular delegation detected, using original voter');
                    return {
                        effectiveVoter: originalVoter,
                        delegationChain: [originalVoter],
                        voteWeight: 1
                    };
                }

                visited.add(currentVoterStr);

                // Get user account for current voter
                const [userPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                    [Buffer.from("user"), currentVoter.toBuffer()],
                    program.programId
                );

                try {
                    const userAccount = await program.account.user.fetch(userPDA);

                    // If delegate is the same as authority, this is the final voter
                    if (userAccount.delegate.equals(userAccount.authority)) {
                        return {
                            effectiveVoter: currentVoter,
                            delegationChain,
                            voteWeight: delegationChain.length // Simple weight = chain length
                        };
                    }

                    // Continue following the delegation chain
                    currentVoter = userAccount.delegate;
                    delegationChain.push(currentVoter);
                    depth++;

                } catch (accountError) {
                    // If user account doesn't exist, they vote for themselves
                    console.log(`User account not found for ${currentVoterStr}, using as final voter`);
                    return {
                        effectiveVoter: currentVoter,
                        delegationChain,
                        voteWeight: delegationChain.length
                    };
                }
            }

            // Max depth reached, use current voter
            console.warn(`Max delegation depth (${maxDepth}) reached, using current voter`);
            return {
                effectiveVoter: currentVoter,
                delegationChain,
                voteWeight: delegationChain.length
            };

        } catch (error) {
            console.error('Error resolving delegation:', error);
            // Fallback to original voter
            return {
                effectiveVoter: originalVoter,
                delegationChain: [originalVoter],
                voteWeight: 1
            };
        }
    }, [program]);

    /**
     * Gets all users who have delegated to a specific address
     */
    const getDelegators = useCallback(async (delegate: PublicKey): Promise<PublicKey[]> => {
        if (!program) return [];

        try {
            // Find all user accounts that delegate to this address
            const allUsers = await program.account.user.all();
            const delegators = allUsers
                .filter(({ account }) => account.delegate.equals(delegate))
                .map(({ account }) => account.authority);

            return delegators;
        } catch (error) {
            console.error('Error getting delegators:', error);
            return [];
        }
    }, [program]);

    /**
     * Calculates the total voting power for an address (including delegated votes)
     */
    const getVotingPower = useCallback(async (voter: PublicKey): Promise<number> => {
        if (!program) return 1;

        try {
            const delegators = await getDelegators(voter);
            // Voting power = 1 (self) + number of delegators
            return 1 + delegators.length;
        } catch (error) {
            console.error('Error calculating voting power:', error);
            return 1;
        }
    }, [program, getDelegators]);

    return {
        resolveDelegation,
        getDelegators,
        getVotingPower
    };
};