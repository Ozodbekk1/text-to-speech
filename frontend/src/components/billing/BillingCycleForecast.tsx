'use client';

import * as React from 'react';
import { CalendarClock } from 'lucide-react';
import type { BillingUsage } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatDate, formatNumber, formatUsd } from '@/lib/utils/format';

export function BillingCycleForecast({ usage }: { usage: BillingUsage }) {
  const isProjectedOverLimit =
    usage.projectedMonthlyTokens > usage.monthlyCharLimit;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">
              Current Monthly Cycle &amp; Forecast
            </CardTitle>
          </div>
          <Badge variant={isProjectedOverLimit ? 'destructive' : 'secondary'}>
            {isProjectedOverLimit
              ? 'Projected to exceed quota'
              : 'Within monthly quota'}
          </Badge>
        </div>
        <CardDescription>
          Cycle window: {formatDate(usage.planStartedAt)} –{' '}
          {formatDate(usage.planExpiresAt)} (Day {usage.daysElapsed} of{' '}
          {usage.totalDaysInCycle} · {usage.daysRemaining} day
          {usage.daysRemaining === 1 ? '' : 's'} remaining)
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Billing month elapsed</span>
            <span className="font-mono font-semibold">
              {usage.cyclePercentElapsed}%
            </span>
          </div>
          <Progress value={usage.cyclePercentElapsed} />
          <p className="text-[11px] text-muted-foreground">
            {usage.isPaidCycle
              ? usage.pendingPlanId
                ? `Switches to ${usage.pendingPlanName} on ${formatDate(usage.planExpiresAt)}.`
                : `Next monthly billing: ${formatUsd(usage.nextBillingAmountUsd)} on ${formatDate(usage.planExpiresAt)}.`
              : `Free quota resets automatically on ${formatDate(usage.planExpiresAt)}.`}
          </p>
        </div>

        <div className="space-y-2 rounded-lg border bg-muted/30 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Token consumption vs. quota</span>
            <span className="font-mono font-semibold">
              {formatNumber(usage.remainingChars)} left
            </span>
          </div>
          <Progress value={Math.min(100, usage.percentUsed)} />
          <p className="text-[11px] text-muted-foreground">
            Current pace: ~{formatNumber(usage.dailyAverageTokens)} tokens/day ·
            Projected month: {formatNumber(usage.projectedMonthlyTokens)} /{' '}
            {formatNumber(usage.monthlyCharLimit)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
