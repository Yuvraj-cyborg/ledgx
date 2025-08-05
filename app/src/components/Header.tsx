// File: src/components/Header.tsx
'use client';

import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import React from 'react';

export const Header = () => {
    return (
        <header className="bg-gray-900 p-4 shadow-md">
            <div className="container mx-auto flex justify-between items-center">
                <h1 className="text-2xl font-bold text-white">Ledgx</h1>
                <WalletMultiButton />
            </div>
        </header>
    );
};