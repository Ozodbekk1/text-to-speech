'use client';

import * as React from 'react';
import { Edit3, Zap } from 'lucide-react';
import { useAdminPlans } from '@/hooks/use-admin';
import {
  AdminPlanEditDialog,
  planToDraft,
  type PlanDraft,
} from '@/components/admin/AdminPlanEditDialog';
import { ErrorBanner, PageLoadingSkeleton } from '@/components/common/FeedbackBlocks';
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
import { formatNumber, formatUsd } from '@/lib/utils/format';

export default function AdminPlansPage() {
  const { plansQuery, updatePlanMutation } = useAdminPlans();
  const [draft, setDraft] = React.useState<PlanDraft | null>(null);

  if (plansQuery.isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Pricing &amp; Quotas
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Plan Configuration
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Edit live subscription pricing, monthly quotas, speed tiers, rate limits, and feature descriptions.
        </p>
      </div>

      {plansQuery.error && (
        <ErrorBanner
          message={(plansQuery.error as Error).message}
          onRetry={() => plansQuery.refetch()}
        />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {(plansQuery.data ?? []).map((plan) => (
          <Card
            key={plan.id}
            className="flex flex-col justify-between border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md"
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{plan.name}</CardTitle>
                <Badge variant="outline" className="font-mono text-xs">
                  {plan.id}
                </Badge>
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
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border bg-muted/30 p-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Monthly Limit</p>
                  <p className="font-semibold">
                    {formatNumber(plan.monthlyCharLimit)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Per Request</p>
                  <p className="font-semibold">
                    {formatNumber(plan.maxCharsPerRequest)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">RPM Limit</p>
                  <p className="font-semibold">{plan.rpmLimit} / min</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Max API Keys</p>
                  <p className="font-semibold">{plan.maxApiKeys}</p>
                </div>
              </div>
            </CardContent>

            <CardFooter>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setDraft(planToDraft(plan))}
              >
                <Edit3 className="size-4" />
                Edit Plan
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <AdminPlanEditDialog
        draft={draft}
        saving={updatePlanMutation.isPending}
        onDraftChange={setDraft}
        onClose={() => setDraft(null)}
        onSave={(payload) => {
          updatePlanMutation.mutate(payload, {
            onSuccess: () => setDraft(null),
          });
        }}
      />
    </div>
  );
}
