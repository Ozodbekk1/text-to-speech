'use client';

import * as React from 'react';
import { MinusCircle, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { PendingWalletAction } from '@/hooks/use-admin';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function AdminUserWalletCard({
  onRequestWalletAction,
}: {
  onRequestWalletAction: (action: PendingWalletAction) => void;
}) {
  const [walletAmount, setWalletAmount] = React.useState('25');
  const [walletNote, setWalletNote] = React.useState('');

  const trigger = (kind: 'topup' | 'debit') => {
    const parsed = Number(walletAmount);
    if (!Number.isFinite(parsed) || parsed < 0.01) {
      toast.error('Enter a valid USD amount (>= $0.01).');
      return;
    }
    onRequestWalletAction({ kind, amountUsd: parsed, note: walletNote.trim() });
    setWalletNote('');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Wallet Top-Up &amp; Debit</CardTitle>
        <CardDescription>
          Credit or debit this user&apos;s wallet balance with an audit note.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="wallet-usd">Amount (USD)</Label>
            <Input
              id="wallet-usd"
              type="number"
              min={0.01}
              step={0.01}
              value={walletAmount}
              onChange={(e) => setWalletAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wallet-note">Note (optional)</Label>
            <Input
              id="wallet-note"
              value={walletNote}
              onChange={(e) => setWalletNote(e.target.value)}
              placeholder="Manual bank transfer"
              maxLength={200}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={() => trigger('topup')}>
            <PlusCircle className="size-4" />
            Top Up Balance
          </Button>
          <Button variant="outline" onClick={() => trigger('debit')}>
            <MinusCircle className="size-4 text-destructive" />
            Debit Balance
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
