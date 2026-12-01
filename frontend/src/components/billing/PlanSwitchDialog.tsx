'use client';

import * as React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { Plan, PlanSwitchMode } from '@/lib/api/api.types';
import { usePlanEstimate } from '@/hooks/use-billing';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { formatDate, formatUsd } from '@/lib/utils/format';

interface PlanSwitchDialogProps {
  plan: Plan | null;
  mode: PlanSwitchMode;
  onModeChange: (mode: PlanSwitchMode) => void;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (plan: Plan, mode?: PlanSwitchMode) => void;
}

export function PlanSwitchDialog({
  plan,
  mode,
  onModeChange,
  submitting,
  onClose,
  onConfirm,
}: PlanSwitchDialogProps) {
  const estimateQuery = usePlanEstimate(plan?.id ?? null, mode);
  const estimate = estimateQuery.data;

  const confirmBlocked =
    submitting ||
    estimateQuery.isLoading ||
    !estimate ||
    (estimate.amountDueCents > 0 && !estimate.hasSufficientBalance) ||
    (estimate.changeType === 'downgrade' &&
      estimate.effectiveMode === 'immediate' &&
      estimate.apiKeysOverLimit > 0);

  const getConfirmLabel = () => {
    if (submitting) return 'Processing...';
    if (!estimate) return 'Loading estimate...';
    if (estimate.amountDueCents > 0 && !estimate.hasSufficientBalance) {
      return 'Insufficient Balance';
    }
    if (
      estimate.changeType === 'downgrade' &&
      estimate.effectiveMode === 'immediate' &&
      estimate.apiKeysOverLimit > 0
    ) {
      return 'Revoke Extra API Keys First';
    }
    if (
      estimate.changeType === 'downgrade' &&
      estimate.effectiveMode === 'end_of_period'
    ) {
      return 'Schedule Downgrade ($0.00 today)';
    }
    if (estimate.changeType === 'downgrade' && estimate.refundCents > 0) {
      return `Switch Now (+${formatUsd(estimate.refundUsd)} refund)`;
    }
    if (estimate.changeType === 'upgrade') {
      return estimate.amountDueCents > 0
        ? `Upgrade Now (${formatUsd(estimate.amountDueUsd)})`
        : `Upgrade to ${estimate.targetPlanName}`;
    }
    return `Switch to ${estimate.targetPlanName}`;
  };

  return (
    <AlertDialog
      open={Boolean(plan)}
      onOpenChange={(open) => {
        if (!open && !submitting) onClose();
      }}
    >
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {plan
              ? estimate?.changeType === 'downgrade'
                ? `Downgrade to ${plan.name} plan?`
                : `Upgrade to ${plan.name} plan?`
              : ''}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {estimate?.changeType === 'downgrade'
              ? 'Choose whether to switch at the end of your current month or switch immediately with a prorated wallet adjustment.'
              : 'Review your prorated monthly estimate and wallet balance before confirming.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {estimateQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Calculating monthly estimate...
          </div>
        ) : estimate ? (
          <div className="space-y-4">
            {estimate.canScheduleEndOfPeriod && (
              <div className="space-y-2">
                <Label className="text-xs uppercase text-muted-foreground">
                  When should this downgrade take effect?
                </Label>
                <RadioGroup
                  value={mode}
                  onValueChange={(val) => onModeChange(val as PlanSwitchMode)}
                >
                  <label
                    htmlFor="mode-eop"
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs ${
                      mode === 'end_of_period'
                        ? 'border-primary bg-accent/50'
                        : 'bg-muted/20'
                    }`}
                  >
                    <RadioGroupItem value="end_of_period" id="mode-eop" className="mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        End of current month (Recommended)
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        Keep <strong>{estimate.currentPlanName}</strong> for your remaining{' '}
                        {estimate.daysRemaining} day
                        {estimate.daysRemaining === 1 ? '' : 's'} ($0.00 today), then switch to{' '}
                        <strong>{estimate.targetPlanName}</strong> on{' '}
                        {formatDate(estimate.effectiveDate)}.
                      </p>
                    </div>
                  </label>

                  <label
                    htmlFor="mode-imm"
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs ${
                      mode === 'immediate'
                        ? 'border-primary bg-accent/50'
                        : 'bg-muted/20'
                    }`}
                  >
                    <RadioGroupItem value="immediate" id="mode-imm" className="mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        Switch immediately (Prorated adjustment)
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        Apply <strong>{estimate.targetPlanName}</strong> limits right now and credit unused days from{' '}
                        <strong>{estimate.currentPlanName}</strong> back to your wallet.
                      </p>
                    </div>
                  </label>
                </RadioGroup>
              </div>
            )}

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Target plan rate</span>
                <span className="font-semibold">
                  {formatUsd(estimate.targetPriceMonthlyUsd)} / mo
                </span>
              </div>

              {estimate.prorationCreditCents > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>
                    Prorated {estimate.currentPlanName} credit ({estimate.daysRemaining}d left)
                  </span>
                  <span className="font-mono font-semibold">
                    -{formatUsd(estimate.prorationCreditUsd)}
                  </span>
                </div>
              )}

              {estimate.refundCents > 0 ? (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Prorated wallet refund today</span>
                  <span className="font-mono font-semibold">
                    +{formatUsd(estimate.refundUsd)}
                  </span>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Due today</span>
                  <span className="font-mono font-semibold">
                    {formatUsd(estimate.amountDueUsd)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-muted-foreground">Effective date</span>
                <span className="font-medium">
                  {estimate.effectiveMode === 'end_of_period'
                    ? formatDate(estimate.effectiveDate)
                    : 'Immediately'}
                </span>
              </div>

              {estimate.nextCycleRenewalDate && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Next monthly renewal</span>
                  <span>
                    {formatDate(estimate.nextCycleRenewalDate)} (
                    {formatUsd(estimate.nextCyclePriceMonthlyUsd)})
                  </span>
                </div>
              )}

              <Separator />

              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated balance after</span>
                <span className="font-mono font-semibold">
                  {formatUsd(Math.max(0, estimate.balanceAfterUsd))}
                </span>
              </div>
            </div>

            {estimate.changeType === 'downgrade' &&
              estimate.effectiveMode === 'immediate' &&
              estimate.apiKeysOverLimit > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="size-4" />
                  <AlertDescription>
                    You have <strong>{estimate.activeApiKeys}</strong> active API keys, but{' '}
                    <strong>{estimate.targetPlanName}</strong> allows up to{' '}
                    <strong>{estimate.targetMaxApiKeys}</strong>. Revoke {estimate.apiKeysOverLimit}{' '}
                    key(s) first, or schedule for the end of the month.
                  </AlertDescription>
                </Alert>
              )}

            {estimate.amountDueCents > 0 && !estimate.hasSufficientBalance && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertDescription>
                  Your wallet balance ({formatUsd(estimate.currentBalanceUsd)}) is insufficient for the{' '}
                  {formatUsd(estimate.amountDueUsd)} due today. Ask an administrator to top up your wallet.
                </AlertDescription>
              </Alert>
            )}
          </div>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={
              estimate?.changeType === 'downgrade' &&
              estimate.effectiveMode === 'immediate'
                ? 'destructive'
                : 'default'
            }
            disabled={confirmBlocked}
            onClick={() => {
              if (plan && estimate && !confirmBlocked) {
                onConfirm(
                  plan,
                  estimate.changeType === 'downgrade' ? mode : undefined,
                );
              }
            }}
          >
            {getConfirmLabel()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
