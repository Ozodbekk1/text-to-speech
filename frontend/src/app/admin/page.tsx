'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AudioWaveform, DollarSign, Users, Wallet } from 'lucide-react';
import { useAdminStats } from '@/hooks/use-admin';
import {
  ErrorBanner,
  PageLoadingSkeleton,
  StatMetricCard,
} from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatNumber, formatUsd } from '@/lib/utils/format';

export default function AdminOverviewPage() {
  const statsQuery = useAdminStats();

  if (statsQuery.isLoading) return <PageLoadingSkeleton />;
  if (statsQuery.error) {
    return (
      <ErrorBanner
        message={(statsQuery.error as Error).message}
        onRetry={() => statsQuery.refetch()}
      />
    );
  }

  const stats = statsQuery.data!;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Platform Telemetry
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Platform-wide user accounts, wallet volume, and neural speech usage.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" render={<Link href="/admin/users" />}>
            Manage Users
          </Button>
          <Button
            size="sm"
            className="voiceone-gradient-cta border-0 font-semibold"
            render={<Link href="/admin/plans" />}
          >
            Configure Plans
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatMetricCard
          label="Total Users"
          value={formatNumber(stats.users.total)}
          hint={`${stats.users.active} active · ${stats.users.admins} admins`}
          icon={Users}
          accent
        />
        <StatMetricCard
          label="Plan Revenue"
          value={formatUsd(stats.finance.totalRevenueUsd)}
          hint={`Total top-ups: ${formatUsd(stats.finance.totalTopupUsd)}`}
          icon={DollarSign}
        />
        <StatMetricCard
          label="User Wallet Liability"
          value={formatUsd(stats.finance.totalUserBalanceUsd)}
          hint="Combined user balances"
          icon={Wallet}
        />
        <StatMetricCard
          label="Total Generations"
          value={formatNumber(stats.tts.totalGenerations)}
          hint={`${formatNumber(stats.tts.totalCharsGenerated)} chars synthesized`}
          icon={AudioWaveform}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Users by Plan</CardTitle>
            <CardDescription>Live distribution from SQLite</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.users.byPlan}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="planId"
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--popover)',
                    borderColor: 'var(--border)',
                    borderRadius: '0.75rem',
                    color: 'var(--popover-foreground)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Wallet Transactions</CardTitle>
              <CardDescription>Latest 10 platform ledger entries</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/admin/transactions" />}
            >
              View All
            </Button>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.recentTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    No transactions recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                stats.recentTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-medium text-xs">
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
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(tx.createdAt)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
