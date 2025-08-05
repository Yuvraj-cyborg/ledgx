// File: src/app/page.tsx
'use client';

import dynamic from 'next/dynamic';
import { useState, useCallback } from 'react';
import { ProposalModal } from '@/components/ProposalModal';

// Dynamically import components that use wallet hooks
const Header = dynamic(() => import('@/components/Header').then(mod => mod.Header), { ssr: false });
const ProposalList = dynamic(() => import('@/components/ProposalList').then(mod => mod.ProposalList), { 
    ssr: false,
    loading: () => <p className="text-center text-gray-400">Loading Proposals...</p>,
});
const DelegationManager = dynamic(() => import('@/components/DelegationManager').then(mod => mod.DelegationManager), {
    ssr: false,
    loading: () => <p className="text-center text-gray-400">Loading Delegation Info...</p>,
});

export default function HomePage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [proposalListKey, setProposalListKey] = useState(0);

  const refreshProposals = useCallback(() => {
    setProposalListKey(prevKey => prevKey + 1);
  }, []);

  return (
    <div className="bg-gray-950 min-h-screen text-white">
      <Header />
      <main className="container mx-auto p-8">
        
        <div className="mb-12">
            <DelegationManager />
        </div>

        <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-extrabold">Proposals</h1>
            <button 
                onClick={() => setIsModalOpen(true)}
                className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
            >
                Create Proposal
            </button>
        </div>

        <ProposalList key={proposalListKey} />
      </main>

      <ProposalModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onProposalCreated={refreshProposals}
      />
    </div>
  );
}