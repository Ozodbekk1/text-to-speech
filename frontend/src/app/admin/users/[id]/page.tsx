'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { PlanId } from '@/lib/api/api.types';
import {
  useAdminUserDetail,
  type PendingAdminAction,
  type PendingWalletAction,
} from '@/hooks/use-admin';
import { useAuth } from '@/providers/app-providers';
import { AdminUserAccountCard } from '@/components/admin/AdminUserAccountCard';
import { AdminUserWalletCard } from '@/components/admin/AdminUserWalletCard';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import {
  ErrorBanner,
  PageLoadingSkeleton,
  StatMetricCard,
} from '@/components/common/FeedbackBlocks';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatDateTime,
  formatNumber,
  formatUsd,
  maskModelLabels,
} from '@/lib/utils/format';

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const userId = params.id;
  const { user: currentAdmin } = useAuth();
  const { detailQuery, plansQuery, walletMutation, updateMutation } =
    useAdminUserDetail(userId);

  const [pendingWallet, setPendingWallet] =
    React.useState<PendingWalletAction | null>(null);
  const [pendingAction, setPendingAction] =
    React.useState<PendingAdminAction | null>(null);
  const [selectedPlanOverride, setSelectedPlan] =
    React.useState<PlanId | null>(null);

  React.useEffect(() => {
    setSelectedPlan(null);
  }, [userId]);

  if (detailQuery.isLoading) return <PageLoadingSkeleton />;
  if (detailQuery.error || !detailQuery.data) {
    return (
      <ErrorBanner
        message={
          detailQuery.error
            ? (detailQuery.error as Error).message
            : 'User not found.'
        }
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { user, apiKeys, transactions, generations } = detailQuery.data;
  const selectedPlan: PlanId = selectedPlanOverride ?? user.planId ?? 'free';
  const isSelf = currentAdmin?.id === user.id;

  const estimatedAfterWallet = pendingWallet
    ? pendingWallet.kind === 'topup'
      ? user.balanceUsd + pendingWallet.amountUsd
      : user.balanceUsd - pendingWallet.amountUsd
    : user.balanceUsd;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" render={<Link href="/admin/users" />}>
          <ArrowLeft className="size-3.5" />
          Back to Users
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {user.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {user.email} · Joined {formatDateTime(user.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={user.role === 'admin' ? 'default' : 'outline'}
              className="capitalize"
            >
              {user.role}
            </Badge>
            <Badge variant={user.isActive ? 'secondary' : 'destructive'}>
              {user.isActive ? 'Active' : 'Suspended'}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatMetricCard
          label="Wallet Balance"
          value={formatUsd(user.balanceUsd)}
          accent
        />
        <StatMetricCard label="Plan" value={user.planName} />
        <StatMetricCard
          label="Monthly Tokens"
          value={formatNumber(user.charsUsed)}
          hint={`Limit: ${formatNumber(user.monthlyCharLimit)}`}
        />
        <StatMetricCard
          label="Monthly Requests"
          value={formatNumber(user.requestsUsed)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminUserWalletCard onRequestWalletAction={setPendingWallet} />
        <AdminUserAccountCard
          user={user}
          plans={plansQuery.data ?? []}
          isSelf={isSelf}
          selectedPlan={selectedPlan}
          disabled={updateMutation.isPending}
          onSelectPlan={setSelectedPlan}
          onRequestAction={setPendingAction}
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Developer API Keys ({apiKeys.length})</CardTitle>
          <CardDescription>Raw secrets are never stored or displayed.</CardDescription>
        </CardHeader>
        {apiKeys.length === 0 ? (
          <CardContent>
            <p className="text-xs text-muted-foreground">No API keys created.</p>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Prefix</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Used</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apiKeys.map((k) => (
                <TableRow key={k.id}>
                  <TableCell className="font-medium">{k.name}</TableCell>
                  <TableCell className="font-mono text-xs">{k.keyPrefix}••••</TableCell>
                  <TableCell>
                    <Badge variant={k.active ? 'default' : 'destructive'}>
                      {k.active ? 'Active' : 'Revoked'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDateTime(k.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Wallet Transactions ({transactions.length})</CardTitle>
        </CardHeader>
        {transactions.length === 0 ? (
          <CardContent>
            <p className="text-xs text-muted-foreground">No transactions.</p>
          </CardContent>
        ) : (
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
                  <TableCell className="capitalize">
                    {tx.type.replace('_', ' ')}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">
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
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Generations ({generations.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {generations.length === 0 ? (
            <p className="text-xs text-muted-foreground">No generations recorded.</p>
          ) : (
            generations.map((g) => (
              <AudioClipRow
                key={g.id}
                id={g.id}
                src={g.audioUrl}
                filename={g.filename}
                title={g.textPreview}
                meta={
                  <>
                    <Badge variant="secondary">
                      {maskModelLabels(g.voice)}
                    </Badge>
                    <span className="font-mono uppercase">{g.language}</span>
                    <span>·</span>
                    <span>{g.charCount} chars</span>
                    <span>·</span>
                    <span>{formatDateTime(g.createdAt)}</span>
                  </>
                }
              />
            ))
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(pendingWallet)}
        onOpenChange={(open) => {
          if (!open && !walletMutation.isPending) setPendingWallet(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingWallet?.kind === 'topup'
                ? `Confirm wallet top-up for ${user.name}`
                : `Confirm wallet debit for ${user.name}`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Verify the amount and estimated resulting wallet balance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pendingWallet && (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">User</span>
                <span className="font-medium">{user.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-mono font-semibold">
                  {pendingWallet.kind === 'topup' ? '+' : '-'}
                  {formatUsd(pendingWallet.amountUsd)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated balance after</span>
                <span className="font-mono font-semibold">
                  {formatUsd(estimatedAfterWallet)}
                </span>
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={walletMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant={pendingWallet?.kind === 'debit' ? 'destructive' : 'default'}
              disabled={walletMutation.isPending}
              onClick={() => {
                if (pendingWallet) {
                  walletMutation.mutate(pendingWallet, {
                    onSuccess: () => setPendingWallet(null),
                  });
                }
              }}
            >
              {walletMutation.isPending
                ? 'Processing...'
                : pendingWallet?.kind === 'topup'
                  ? 'Confirm Top-Up'
                  : 'Confirm Debit'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open && !updateMutation.isPending) setPendingAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm administrative action</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.kind === 'plan'
                ? `Change ${user.email}'s subscription plan to "${pendingAction.planId}"?`
                : pendingAction?.kind === 'role'
                  ? `Change ${user.email}'s role to "${pendingAction.role}"?`
                  : pendingAction?.kind === 'status'
                    ? pendingAction.isActive
                      ? `Reactivate ${user.email}'s account?`
                      : `Suspend ${user.email}'s account? They will immediately lose API and workspace access.`
                    : `Reset ${user.email}'s monthly usage counters to 0?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant={
                pendingAction?.kind === 'status' && !pendingAction.isActive
                  ? 'destructive'
                  : 'default'
              }
              disabled={updateMutation.isPending}
              onClick={() => {
                if (pendingAction) {
                  updateMutation.mutate(pendingAction, {
                    onSuccess: () => {
                      setPendingAction(null);
                      setSelectedPlan(null);
                    },
                  });
                }
              }}
            >
              {updateMutation.isPending ? 'Updating...' : 'Confirm Action'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
