'use client';

import { AnchorProvider, Program } from '@coral-xyz/anchor';
import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react';
import { useMemo } from 'react';
import idlJson from '@/idl/ledgx.json';
import { Ledgx } from '@/idl/ledgx';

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
            const customIdl = {
                ...idlJson,
                address: idlJson.address
            };

            return new Program<Ledgx>(customIdl as any, provider);
        } catch (error) {
            return null;
        }
    }, [provider]);

    return { wallet, connection, provider, program };
};