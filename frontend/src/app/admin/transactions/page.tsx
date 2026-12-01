'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { useAdminTransactions } from '@/hooks/use-admin';
import {
  EmptyCard,
  ErrorBanner,
  PageLoadingSkeleton,
} from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatUsd } from '@/lib/utils/format';

export default function AdminTransactionsPage() {
  const {
    query,
    type,
    setType,
    userFilter,
    setUserFilter,
    offset,
    setOffset,
    pageSize,
  } = useAdminTransactions(25);

  const data = query.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Finance Ledger
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          Platform Transactions
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Audit all wallet top-ups, debits, refunds, and subscription purchases across users.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          placeholder="Filter by user email or ID..."
          aria-label="Filter by user email or ID"
        />
        <Select
          value={type}
          onValueChange={(v) => {
            if (v) setType(v);
          }}
        >
          <SelectTrigger className="w-full" aria-label="Filter by transaction type">
            <SelectValue placeholder="All transaction types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All transaction types</SelectItem>
            <SelectItem value="topup">Top-up</SelectItem>
            <SelectItem value="debit">Debit</SelectItem>
            <SelectItem value="plan_purchase">Plan Purchase</SelectItem>
            <SelectItem value="refund">Refund</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.error && (
        <ErrorBanner
          message={(query.error as Error).message}
          onRetry={() => query.refetch()}
        />
      )}

      {query.isLoading ? (
        <PageLoadingSkeleton />
      ) : !data || data.transactions.length === 0 ? (
        <EmptyCard
          icon={Receipt}
          title="No transactions found"
          description="No ledger entries match the selected filters."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Balance After</TableHead>
                  <TableHead>Admin / Note</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-xs font-medium">
                      {tx.userId ? (
                        <Link
                          href={`/admin/users/${tx.userId}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {tx.userEmail || tx.userId}
                        </Link>
                      ) : (
                        tx.userEmail || '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tx.type === 'topup' || tx.type === 'refund'
                            ? 'default'
                            : 'secondary'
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
                      <p>{tx.note || '—'}</p>
                      {tx.adminEmail && (
                        <p className="text-[11px] opacity-80">
                          By {tx.adminEmail}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(tx.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–{Math.min(offset + pageSize, data.total)} of{' '}
              {data.total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - pageSize))}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + pageSize >= data.total}
                onClick={() => setOffset(offset + pageSize)}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
