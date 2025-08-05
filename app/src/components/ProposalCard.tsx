// File: src/components/ProposalCard.tsx
'use client';

import React from 'react';
import { ProposalAccount } from './ProposalList';
import { PublicKey } from '@solana/web3.js';
import Link from 'next/link';

interface ProposalCardProps {
    publicKey: PublicKey;
    proposal: ProposalAccount;
}

export const ProposalCard: React.FC<ProposalCardProps> = ({ publicKey, proposal }) => {
    return (
        <Link href={`/proposal/${publicKey.toBase58()}`} passHref>
            <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 shadow-lg hover:shadow-cyan-500/20 transition-all duration-300 hover:border-cyan-500 cursor-pointer">
                <h2 className="text-2xl font-bold text-white mb-2 truncate">{proposal.title}</h2>
                <p className="text-gray-400 mb-4 h-12 overflow-hidden text-ellipsis">{proposal.description}</p>
                <div className="flex justify-between items-center mt-4">
                    <span className="text-green-400 font-semibold">For: {proposal.votesFor.toNumber()}</span>
                    <span className="text-red-400 font-semibold">Against: {proposal.votesAgainst.toNumber()}</span>
                </div>
            </div>
        </Link>
    );
};
