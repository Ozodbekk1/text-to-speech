'use client';

import * as React from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Zap } from 'lucide-react';
import type { Plan } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  formatDate,
  formatNumber,
  formatUsd,
  maskModelLabels,
  MODEL_LABELS,
} from '@/lib/utils/format';

interface PlanCardProps {
  plan: Plan;
  isCurrent: boolean;
  isPendingTarget: boolean;
  isDowngrade: boolean;
  expiresAt?: string;
  onSelect: (plan: Plan) => void;
}

export function PlanCard({
  plan,
  isCurrent,
  isPendingTarget,
  isDowngrade,
  expiresAt,
  onSelect,
}: PlanCardProps) {
  const kokoroMins = Math.max(1, Math.floor(plan.monthlyCharLimit / (900 * 1)));
  const omniMins = Math.max(1, Math.floor(plan.monthlyCharLimit / (900 * 2)));

  return (
    <Card
      className={
        isCurrent
          ? 'flex flex-col border-primary/50 bg-gradient-to-b from-primary/8 via-card to-card shadow-md ring-1 ring-primary/25'
          : isPendingTarget
            ? 'flex flex-col border-amber-500/60 bg-card/90'
            : 'flex flex-col border-border/80 bg-card/90 transition-all duration-200 hover:border-primary/35'
      }
    >
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{plan.name}</CardTitle>
          {isCurrent ? (
            <Badge>Current Plan</Badge>
          ) : isPendingTarget ? (
            <Badge variant="secondary">Scheduled Next Month</Badge>
          ) : null}
        </div>
        <CardDescription>{plan.description}</CardDescription>
        <p className="mt-2 font-display text-3xl font-bold tabular-nums">
          {formatUsd(plan.priceMonthlyUsd)}
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            / month
          </span>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge
            variant="secondary"
            className="border border-primary/25 bg-primary/10 text-[11px] text-primary"
          >
            <Zap className="size-3" />
            {plan.speedLabel}
          </Badge>
          <span className="text-[11px] text-muted-foreground">
            · {plan.queuePriority}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Est. ~{formatNumber(omniMins)} min {MODEL_LABELS.omnivoice} or ~{formatNumber(kokoroMins)} min {MODEL_LABELS.kokoro} / mo
        </p>
      </CardHeader>

      <CardContent className="flex-1">
        <ul className="space-y-2 text-xs text-muted-foreground">
          {plan.features.map((feat) => (
            <li key={feat} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{maskModelLabels(feat)}</span>
            </li>
          ))}
        </ul>
      </CardContent>

      <CardFooter>
        <Button
          variant={
            isCurrent || isPendingTarget || isDowngrade ? 'outline' : 'default'
          }
          className={
            !isCurrent && !isPendingTarget && !isDowngrade
              ? 'voiceone-gradient-cta w-full border-0 font-semibold'
              : 'w-full'
          }
          disabled={isCurrent || isPendingTarget}
          onClick={() => onSelect(plan)}
        >
          {isCurrent ? (
            'Active Plan'
          ) : isPendingTarget ? (
            `Scheduled for ${formatDate(expiresAt)}`
          ) : isDowngrade ? (
            <>
              <ArrowDownRight className="size-4" />
              Downgrade to {plan.name}
            </>
          ) : (
            <>
              <ArrowUpRight className="size-4" />
              Upgrade to {plan.name}
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
