// File: src/components/ProposalList.tsx
'use client';

import { useEffect, useState } from 'react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { ProposalCard } from './ProposalCard';
import { IdlAccounts } from '@coral-xyz/anchor';
import { Ledgx } from '@/idl/ledgx'; // Import the type from the new .ts file

// This defines the type for a single proposal account, based on the IDL's type definition.
export type ProposalAccount = IdlAccounts<Ledgx>['proposal'];

export const ProposalList = () => {
    const { program } = useWorkspace();
    const [proposals, setProposals] = useState<{ publicKey: any; account: ProposalAccount }[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchProposals = async () => {
            if (!program) return;
            try {
                setLoading(true);
                const fetchedProposals = await program.account.proposal.all();
                setProposals(fetchedProposals);
            } catch (error) {
                console.error("Failed to fetch proposals:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchProposals();
    }, [program]);

    if (loading) {
        return <p className="text-center text-gray-400">Loading proposals...</p>;
    }

    if (proposals.length === 0) {
        return <p className="text-center text-gray-400">No proposals found.</p>;
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {proposals.map(({ publicKey, account }) => (
                <ProposalCard key={publicKey.toString()} publicKey={publicKey} proposal={account} />
            ))}
        </div>
    );
};

