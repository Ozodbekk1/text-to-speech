'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Search, Users } from 'lucide-react';
import { useAdminUsers } from '@/hooks/use-admin';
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
import { formatDate, formatNumber, formatUsd } from '@/lib/utils/format';

export default function AdminUsersPage() {
  const {
    query,
    search,
    setSearch,
    planId,
    setPlanId,
    offset,
    setOffset,
    pageSize,
  } = useAdminUsers(20);

  const data = query.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Directory
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          User Management
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search accounts, inspect quotas, top up wallets, and manage roles or suspensions.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-9"
            aria-label="Search users"
          />
        </div>
        <Select
          value={planId}
          onValueChange={(v) => {
            if (v) setPlanId(v);
          }}
        >
          <SelectTrigger className="w-full" aria-label="Filter by plan">
            <SelectValue placeholder="All plans" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All plans</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
            <SelectItem value="business">Business</SelectItem>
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
      ) : !data || data.users.length === 0 ? (
        <EmptyCard
          icon={Users}
          title="No users found"
          description="Try broadening your search or plan filter."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role &amp; Status</TableHead>
                  <TableHead>Plan &amp; Usage</TableHead>
                  <TableHead>Wallet</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <p className="font-medium">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          variant={u.role === 'admin' ? 'default' : 'outline'}
                          className="capitalize"
                        >
                          {u.role}
                        </Badge>
                        <Badge variant={u.isActive ? 'secondary' : 'destructive'}>
                          {u.isActive ? 'Active' : 'Suspended'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{u.planName}</p>
                      <p className="text-muted-foreground">
                        {formatNumber(u.charsUsed)} / {formatNumber(u.monthlyCharLimit)} tokens
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold">
                      {formatUsd(u.balanceUsd)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(u.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`/admin/users/${u.id}`} />}
                      >
                        Details
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–{Math.min(offset + pageSize, data.total)} of{' '}
              {data.total} users
            </span>
            <div className="flex items-center gap-2">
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
