'use client';

import * as React from 'react';
import { Receipt } from 'lucide-react';
import type { WalletTransaction } from '@/lib/api/api.types';
import { EmptyCard } from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatUsd } from '@/lib/utils/format';

export function TransactionsTable({
  transactions,
}: {
  transactions: WalletTransaction[];
}) {
  if (transactions.length === 0) {
    return (
      <EmptyCard
        icon={Receipt}
        title="No wallet transactions yet"
        description="Admin top-ups, prorated refunds, and plan purchases will appear here."
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Balance After</TableHead>
            <TableHead>Note</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((tx) => (
            <TableRow key={tx.id}>
              <TableCell>
                <Badge
                  variant={
                    tx.type === 'topup' || tx.type === 'refund'
                      ? 'default'
                      : tx.type === 'plan_purchase'
                        ? 'secondary'
                        : 'outline'
                  }
                  className="capitalize"
                >
                  {tx.type.replace('_', ' ')}
                </Badge>
              </TableCell>
              <TableCell
                className={`font-mono text-xs font-semibold ${
                  tx.amountCents >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-destructive'
                }`}
              >
                {tx.amountCents >= 0 ? '+' : ''}
                {formatUsd(tx.amountUsd)}
              </TableCell>
              <TableCell className="font-mono text-xs">
                {formatUsd(tx.balanceAfterUsd)}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {tx.note || '—'}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {formatDateTime(tx.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
