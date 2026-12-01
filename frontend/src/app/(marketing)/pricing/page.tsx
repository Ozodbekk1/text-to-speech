'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Info, Zap } from 'lucide-react';
import { usePlans } from '@/hooks/use-billing';
import { useAuth } from '@/providers/app-providers';
import { MonthlyPlanEstimator } from '@/components/billing/MonthlyPlanEstimator';
import { SpeedTierComparison } from '@/components/billing/SpeedTierComparison';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber, formatUsd, maskModelLabels } from '@/lib/utils/format';

export default function PublicPricingPage() {
  const { isAuthenticated, user } = useAuth();
  const { data: plans = [], isLoading, error, refetch } = usePlans();

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="outline" className="border-primary/30 text-primary">
          Pricing &amp; Speed Tiers
        </Badge>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Plans that scale your{' '}
          <span className="voiceone-gradient-text">speed &amp; audio output</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          All prices, monthly token quotas, and synthesis speed tiers are loaded live. Higher plans unlock priority queues and up to 3x faster neural rendering.
        </p>
      </div>

      {error && (
        <ErrorBanner
          className="mt-8"
          message={(error as Error).message}
          onRetry={() => refetch()}
        />
      )}

      {isLoading ? (
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : (
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = isAuthenticated && user?.planId === plan.id;
            const featured = plan.id === 'pro';
            return (
              <Card
                key={plan.id}
                className={
                  featured
                    ? 'flex flex-col border-primary/50 bg-gradient-to-b from-primary/8 via-card to-card shadow-lg ring-1 ring-primary/25'
                    : 'flex flex-col border-border/80 bg-card/90 transition-all duration-200 hover:border-primary/35 hover:shadow-md'
                }
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-display text-2xl">
                      {plan.name}
                    </CardTitle>
                    {isCurrent ? (
                      <Badge>Current Plan</Badge>
                    ) : featured ? (
                      <Badge className="voiceone-gradient-cta border-0 font-semibold">
                        Recommended
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold tabular-nums">
                      {formatUsd(plan.priceMonthlyUsd)}
                    </span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                  </div>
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
                </CardHeader>

                <CardContent className="flex-1 space-y-6">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3.5 text-xs">
                    <div>
                      <p className="text-muted-foreground">Monthly quota</p>
                      <p className="mt-0.5 font-semibold">
                        {formatNumber(plan.monthlyCharLimit)} tokens
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Per request</p>
                      <p className="mt-0.5 font-semibold">
                        {formatNumber(plan.maxCharsPerRequest)} chars
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Rate limit</p>
                      <p className="mt-0.5 font-semibold">{plan.rpmLimit} RPM</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">API keys</p>
                      <p className="mt-0.5 font-semibold">
                        Up to {plan.maxApiKeys}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{maskModelLabels(feat)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>

                <CardFooter>
                  <Button
                    variant={featured ? 'default' : 'outline'}
                    className={
                      featured
                        ? 'voiceone-gradient-cta w-full border-0 font-semibold'
                        : 'w-full'
                    }
                    render={<Link href={isAuthenticated ? '/billing' : '/register'} />}
                  >
                    {isCurrent
                      ? 'Manage in Billing'
                      : isAuthenticated
                        ? `Switch to ${plan.name}`
                        : 'Get Started'}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-10">
        <SpeedTierComparison
          activePlanId={isAuthenticated ? user?.planId : undefined}
        />
      </div>

      {plans.length > 0 && (
        <div className="mt-10">
          <MonthlyPlanEstimator
            plans={plans}
            currentPlanId={isAuthenticated ? user?.planId : undefined}
          />
        </div>
      )}

      <Alert className="mt-8">
        <Info className="size-4" />
        <AlertDescription>
          Voiceone uses a prepaid wallet model funded by your platform administrator. Upgrading applies immediately with prorated credit, while downgrading from a higher plan to a smaller plan can be scheduled for the end of your current billing month or applied immediately with a prorated refund.
        </AlertDescription>
      </Alert>
    </div>
  );
}
