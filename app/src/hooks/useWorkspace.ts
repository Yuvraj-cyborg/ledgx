// File: src/hooks/useWorkspace.ts
import { AnchorProvider, Program, Idl } from '@coral-xyz/anchor';
import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react';
import { useMemo } from 'react';
import idlJson from '@/idl/ledgx.json';
import { Ledgx } from '@/idl/ledgx'; // Import the type from the new .ts file
import { PublicKey } from '@solana/web3.js';

// Define your program ID here
const PROGRAM_ID = new PublicKey("6N6U1EatqTDFvqLiU3EVNkfEPsbrunZEamvf9pujBxXF");

export const useWorkspace = () => {
    const wallet = useAnchorWallet();
    const { connection } = useConnection();

    const provider = useMemo(() => {
        if (!wallet) return null;
        return new AnchorProvider(connection, wallet, { commitment: 'confirmed' });
    }, [connection, wallet]);

    const program = useMemo(() => {
        if (!provider) return null;

        try {
            // Override the program ID in the IDL with our custom one
            const customIdl = {
                ...idlJson,
                address: "6N6U1EatqTDFvqLiU3EVNkfEPsbrunZEamvf9pujBxXF"
            };

            return new Program<Ledgx>(customIdl as any, provider);
        } catch (error) {
            console.error('Error creating program:', error);
            return null;
        }
    }, [provider]);

    return { wallet, connection, provider, program };
};
