import { useWorkspace } from '@/hooks/useWorkspace';
import { Keypair, Transaction } from '@solana/web3.js';
import * as anchor from '@coral-xyz/anchor';
import React, { useState } from 'react';

interface ProposalModalProps {
    isOpen: boolean;
    onClose: () => void;
    onProposalCreated: () => void; // Callback to refresh the list
}

export const ProposalModal: React.FC<ProposalModalProps> = ({ isOpen, onClose, onProposalCreated }) => {
    const { program, wallet, provider } = useWorkspace();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleCreateProposal = async () => {
        if (!program || !wallet?.publicKey) {
            setError('Wallet not connected or program not loaded.');
            return;
        }
        if (!title || !description) {
            setError('Title and description are required.');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const newProposal = Keypair.generate();

            // Build instruction manually for better control
            const ix = await program.methods
                .createProposal(title, description)
                .accounts({
                    proposal: newProposal.publicKey,
                    user: wallet.publicKey,
                })
                .instruction();

            const tx = new Transaction().add(ix);
            const signature = await provider.sendAndConfirm(tx, [newProposal]);
            console.log("Create proposal transaction signature", signature);
            
            onProposalCreated(); // Trigger the refresh
            onClose(); // Close the modal
        } catch (err: any) {
            console.error("Failed to create proposal:", err);
            setError(err.message || 'An unknown error occurred.');
        } finally {
            setIsLoading(false);
            // Reset form
            setTitle('');
            setDescription('');
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50">
            <div className="bg-gray-800 p-8 rounded-lg shadow-2xl w-full max-w-md border border-gray-700">
                <h2 className="text-2xl font-bold text-white mb-4">Create a New Proposal</h2>
                <div className="space-y-4">
                    <input
                        type="text"
                        placeholder="Proposal Title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-gray-900 text-white p-3 rounded-lg border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                    <textarea
                        placeholder="Proposal Description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={4}
                        className="w-full bg-gray-900 text-white p-3 rounded-lg border border-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                </div>
                {error && <p className="text-red-500 mt-4">{error}</p>}
                <div className="flex justify-end gap-4 mt-6">
                    <button
                        onClick={onClose}
                        disabled={isLoading}
                        className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCreateProposal}
                        disabled={isLoading}
                        className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
                    >
                        {isLoading ? 'Creating...' : 'Create'}
                    </button>
                </div>
            </div>
        </div>
    );
};
