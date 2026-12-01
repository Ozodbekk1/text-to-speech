'use client';

import * as React from 'react';
import { Gauge, Rocket, Zap } from 'lucide-react';
import type { PlanId } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

const TIERS = [
  {
    id: 'free' as PlanId,
    icon: Gauge,
    plan: 'Free',
    badge: '1x Standard',
    queue: 'Standard Queue',
    detail:
      'Baseline neural rendering with standard queue priority and full 24 kHz WAV clarity.',
  },
  {
    id: 'pro' as PlanId,
    icon: Zap,
    plan: 'Pro',
    badge: '2x Priority Fast',
    queue: 'Priority Queue',
    detail:
      'Jumps ahead of Free traffic with accelerated inference steps and 60 RPM throughput.',
  },
  {
    id: 'business' as PlanId,
    icon: Rocket,
    plan: 'Business',
    badge: '3x Ultra Turbo',
    queue: 'Dedicated Turbo Queue',
    detail:
      'Top-priority dispatch with Ultra Turbo synthesis acceleration and up to 300 RPM.',
  },
];

export function SpeedTierComparison({
  activePlanId,
}: {
  activePlanId?: PlanId;
}) {
  return (
    <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/6 via-card to-emerald-500/6 backdrop-blur-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Zap className="size-4 text-primary" />
              Plan-Based Synthesis Speed &amp; Priority
            </CardTitle>
            <CardDescription className="mt-0.5">
              Higher plans unlock priority queue dispatch and accelerated neural synthesis steps for noticeably faster audio turnaround.
            </CardDescription>
          </div>
          <Badge
            variant="secondary"
            className="border border-primary/25 bg-primary/10 text-primary"
          >
            Pre-warmed Engine
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-3">
        {TIERS.map((tier) => {
          const isActive = activePlanId === tier.id;
          return (
            <div
              key={tier.id}
              className={cn(
                'rounded-xl border border-border/80 bg-background/70 p-4 transition-all duration-200 hover:border-primary/40',
                isActive &&
                  'border-primary/60 bg-primary/10 ring-1 ring-primary/25',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
                  <tier.icon className="size-4" />
                </span>
                <Badge
                  variant={tier.id === 'free' ? 'outline' : 'secondary'}
                  className={
                    tier.id === 'business'
                      ? 'voiceone-gradient-cta border-0 font-semibold'
                      : tier.id === 'pro'
                        ? 'border border-primary/25 bg-primary/10 text-primary'
                        : undefined
                  }
                >
                  {tier.badge}
                </Badge>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <p className="font-display text-base font-bold">{tier.plan}</p>
                <span className="text-[11px] font-medium text-primary">
                  {tier.queue}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {tier.detail}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
