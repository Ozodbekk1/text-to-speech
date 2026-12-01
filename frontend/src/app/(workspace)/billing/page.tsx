'use client';

import * as React from 'react';
import { CreditCard, Info, TrendingUp, Wallet } from 'lucide-react';
import type { Plan, PlanSwitchMode } from '@/lib/api/api.types';
import {
  useBillingActions,
  useBillingTransactions,
  useBillingUsage,
  usePlans,
} from '@/hooks/use-billing';
import { BillingCycleForecast } from '@/components/billing/BillingCycleForecast';
import { MonthlyPlanEstimator } from '@/components/billing/MonthlyPlanEstimator';
import { PlanCard } from '@/components/billing/PlanCard';
import { PlanSwitchDialog } from '@/components/billing/PlanSwitchDialog';
import { ScheduledDowngradeBanner } from '@/components/billing/ScheduledDowngradeBanner';
import { SpeedTierComparison } from '@/components/billing/SpeedTierComparison';
import { TransactionsTable } from '@/components/billing/TransactionsTable';
import {
  ErrorBanner,
  PageLoadingSkeleton,
  StatMetricCard,
} from '@/components/common/FeedbackBlocks';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatDate, formatNumber, formatUsd } from '@/lib/utils/format';

export default function BillingPage() {
  const [selectedPlan, setSelectedPlan] = React.useState<Plan | null>(null);
  const [downgradeMode, setDowngradeMode] =
    React.useState<PlanSwitchMode>('end_of_period');

  const plansQuery = usePlans();
  const usageQuery = useBillingUsage();
  const txQuery = useBillingTransactions(50);
  const { subscribeMutation, cancelPendingMutation } = useBillingActions();

  if (usageQuery.isLoading || plansQuery.isLoading) {
    return <PageLoadingSkeleton />;
  }

  const usage = usageQuery.data;
  const plans = plansQuery.data ?? [];
  const transactions = txQuery.data ?? [];
  const currentPlan = plans.find((p) => p.id === usage?.planId);

  const openPlanModal = (plan: Plan) => {
    setDowngradeMode('end_of_period');
    setSelectedPlan(plan);
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Plan &amp; Wallet
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Billing &amp; Wallet
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track your monthly billing cycle, unlock faster synthesis tiers, upgrade immediately with proration, or schedule downgrades to smaller plans.
        </p>
      </div>

      {(usageQuery.error || plansQuery.error) && (
        <ErrorBanner
          message={((usageQuery.error || plansQuery.error) as Error).message}
          onRetry={() => {
            usageQuery.refetch();
            plansQuery.refetch();
          }}
        />
      )}

      {usage && (
        <ScheduledDowngradeBanner
          usage={usage}
          cancelling={cancelPendingMutation.isPending}
          onCancel={() => cancelPendingMutation.mutate()}
        />
      )}

      {usage && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatMetricCard
            label="Wallet Balance"
            value={formatUsd(usage.balanceUsd)}
            hint={
              usage.nextBillingAmountCents > 0
                ? usage.willAutoRenew
                  ? `Covers next renewal (${formatUsd(usage.nextBillingAmountUsd)})`
                  : `Need ${formatUsd(Math.max(0, (usage.nextBillingAmountCents - usage.balanceCents) / 100))} more`
                : 'Admin-funded prepaid balance'
            }
            icon={Wallet}
            accent
          />
          <StatMetricCard
            label="Active Plan"
            value={usage.planName}
            hint={
              usage.isPaidCycle
                ? `${usage.daysRemaining}d left · Renews ${formatDate(usage.planExpiresAt)}`
                : `Resets ${formatDate(usage.planExpiresAt)}`
            }
            icon={CreditCard}
          />
          <StatMetricCard
            label="Monthly Tokens"
            value={`${usage.percentUsed}%`}
            hint={`${formatNumber(usage.charsUsed)} / ${formatNumber(usage.monthlyCharLimit)}`}
          />
          <StatMetricCard
            label="Monthly Projection"
            value={formatNumber(usage.projectedMonthlyTokens)}
            hint={
              usage.dailyAverageTokens > 0
                ? `~${formatNumber(usage.dailyAverageTokens)} / day`
                : `Max ${formatNumber(usage.maxCharsPerRequest)} chars / req`
            }
            icon={TrendingUp}
          />
        </div>
      )}

      {usage && <BillingCycleForecast usage={usage} />}

      <SpeedTierComparison activePlanId={usage?.planId} />

      <Alert className="border-primary/20 bg-primary/5">
        <Info className="size-4" />
        <AlertDescription>
          <strong>How plan changes work:</strong> Upgrading to a higher plan applies immediately with prorated credit for unused days on your current paid plan. Downgrading from a higher plan to a smaller plan can be scheduled for the end of your current month ($0 today) or applied immediately with a prorated wallet refund.
        </AlertDescription>
      </Alert>

      <MonthlyPlanEstimator
        plans={plans}
        currentPlanId={usage?.planId}
        onSelectPlan={openPlanModal}
      />

      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Available Plans</h2>
        <div className="grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = usage?.planId === plan.id;
            const isPendingTarget = usage?.pendingPlanId === plan.id;
            const isDowngrade =
              Boolean(currentPlan) &&
              !isCurrent &&
              (plan.priceMonthlyCents < currentPlan!.priceMonthlyCents ||
                (plan.priceMonthlyCents === currentPlan!.priceMonthlyCents &&
                  plan.monthlyCharLimit < currentPlan!.monthlyCharLimit));
            return (
              <PlanCard
                key={plan.id}
                plan={plan}
                isCurrent={isCurrent}
                isPendingTarget={isPendingTarget}
                isDowngrade={isDowngrade}
                expiresAt={usage?.planExpiresAt}
                onSelect={openPlanModal}
              />
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Wallet Transactions</h2>
        <TransactionsTable transactions={transactions} />
      </div>

      <PlanSwitchDialog
        plan={selectedPlan}
        mode={downgradeMode}
        onModeChange={setDowngradeMode}
        submitting={subscribeMutation.isPending}
        onClose={() => setSelectedPlan(null)}
        onConfirm={(plan, mode) => {
          subscribeMutation.mutate(
            { plan, mode },
            {
              onSuccess: () => {
                setSelectedPlan(null);
                setDowngradeMode('end_of_period');
              },
            },
          );
        }}
      />
    </div>
  );
}
