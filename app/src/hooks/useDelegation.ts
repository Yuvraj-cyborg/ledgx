'use client';

import { useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useWorkspace } from './useWorkspace';
import * as anchor from '@coral-xyz/anchor';

export const useDelegation = () => {
    const { program } = useWorkspace();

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
                
                if (visited.has(currentVoterStr)) {
                    return {
                        effectiveVoter: originalVoter,
                        delegationChain: [originalVoter],
                        voteWeight: 1
                    };
                }
                
                visited.add(currentVoterStr);

                const [userPDA] = anchor.web3.PublicKey.findProgramAddressSync(
                    [Buffer.from("user"), currentVoter.toBuffer()],
                    program.programId
                );

                try {
                    const userAccount = await program.account.user.fetch(userPDA);
                    
                    if (userAccount.delegate.equals(userAccount.authority)) {
                        return {
                            effectiveVoter: currentVoter,
                            delegationChain,
                            voteWeight: delegationChain.length
                        };
                    }

                    currentVoter = userAccount.delegate;
                    delegationChain.push(currentVoter);
                    depth++;
                    
                } catch (accountError) {
                    return {
                        effectiveVoter: currentVoter,
                        delegationChain,
                        voteWeight: delegationChain.length
                    };
                }
            }

            return {
                effectiveVoter: currentVoter,
                delegationChain,
                voteWeight: delegationChain.length
            };

        } catch (error) {
            return {
                effectiveVoter: originalVoter,
                delegationChain: [originalVoter],
                voteWeight: 1
            };
        }
    }, [program]);

    const getDelegators = useCallback(async (delegate: PublicKey): Promise<PublicKey[]> => {
        if (!program) return [];

        try {
            const allUsers = await program.account.user.all();
            const delegators = allUsers
                .filter(({ account }) => account.delegate.equals(delegate))
                .map(({ account }) => account.authority);
            
            return delegators;
        } catch (error) {
            return [];
        }
    }, [program]);

    const getVotingPower = useCallback(async (voter: PublicKey): Promise<number> => {
        if (!program) return 1;

        try {
            const delegators = await getDelegators(voter);
            return 1 + delegators.length;
        } catch (error) {
            return 1;
        }
    }, [program, getDelegators]);

    return {
        resolveDelegation,
        getDelegators,
        getVotingPower
    };
};