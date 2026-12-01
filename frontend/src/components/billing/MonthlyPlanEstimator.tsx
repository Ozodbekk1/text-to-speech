'use client';

import * as React from 'react';
import { Calculator, CheckCircle2, Sparkles } from 'lucide-react';
import type { Plan, PlanId } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatNumber, formatUsd, MODEL_LABELS } from '@/lib/utils/format';

type EstimatorEngine = 'kokoro' | 'omnivoice' | 'cloning';

const ENGINE_MULTIPLIER: Record<EstimatorEngine, number> = {
  kokoro: 1,
  omnivoice: 2,
  cloning: 3,
};

const CHARS_PER_SPOKEN_MINUTE = 900;

interface MonthlyPlanEstimatorProps {
  plans: Plan[];
  currentPlanId?: PlanId;
  onSelectPlan?: (plan: Plan) => void;
}

export function MonthlyPlanEstimator({
  plans,
  currentPlanId,
  onSelectPlan,
}: MonthlyPlanEstimatorProps) {
  const [monthlyMinutes, setMonthlyMinutes] = React.useState(45);
  const [engine, setEngine] = React.useState<EstimatorEngine>('omnivoice');

  const estimatedChars = monthlyMinutes * CHARS_PER_SPOKEN_MINUTE;
  const estimatedTokens = estimatedChars * ENGINE_MULTIPLIER[engine];

  const sortedPlans = React.useMemo(
    () => [...plans].sort((a, b) => a.monthlyCharLimit - b.monthlyCharLimit),
    [plans],
  );

  const recommendedPlan = React.useMemo(() => {
    if (sortedPlans.length === 0) return null;
    return (
      sortedPlans.find((p) => p.monthlyCharLimit >= estimatedTokens) ??
      sortedPlans[sortedPlans.length - 1]
    );
  }, [sortedPlans, estimatedTokens]);

  const exceedsHighest =
    recommendedPlan !== null &&
    estimatedTokens > recommendedPlan.monthlyCharLimit;

  const currentPlan = sortedPlans.find((p) => p.id === currentPlanId);

  const getSwitchLabel = (target: Plan) => {
    if (currentPlanId === target.id) return 'Current Active Plan';
    if (!currentPlan) return `Choose ${target.name}`;
    return target.priceMonthlyCents < currentPlan.priceMonthlyCents
      ? `Downgrade to ${target.name}`
      : `Upgrade to ${target.name}`;
  };

  if (sortedPlans.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">Monthly Plan Estimator</CardTitle>
          </div>
          {recommendedPlan && (
            <Badge variant={exceedsHighest ? 'destructive' : 'default'}>
              <Sparkles className="size-3" />
              {exceedsHighest
                ? `High Volume (${recommendedPlan.name}+)`
                : `Recommended: ${recommendedPlan.name}`}
            </Badge>
          )}
        </div>
        <CardDescription>
          Estimate your monthly token consumption (~900 spoken characters per minute) to pick the right tier before upgrading or downsizing.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>Estimated audio per month</Label>
                <span className="font-mono text-sm font-semibold">
                  {formatNumber(monthlyMinutes)} min / mo
                </span>
              </div>
              <Slider
                min={1}
                max={600}
                step={1}
                value={[monthlyMinutes]}
                onValueChange={(val) => {
                  const next = Array.isArray(val) ? val[0] : val;
                  if (typeof next === 'number') setMonthlyMinutes(next);
                }}
                aria-label="Estimated audio minutes per month"
              />
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>1 min</span>
                <span>150 min</span>
                <span>300 min</span>
                <span>600 min</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Primary synthesis engine</Label>
              <Tabs
                value={engine}
                onValueChange={(val) => setEngine(val as EstimatorEngine)}
              >
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="kokoro">{MODEL_LABELS.kokoro} (1x)</TabsTrigger>
                  <TabsTrigger value="omnivoice">{MODEL_LABELS.omnivoice} (2x)</TabsTrigger>
                  <TabsTrigger value="cloning">Cloning (3x)</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border bg-muted/30 p-4 lg:col-span-5">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Monthly text volume</span>
                <span className="font-mono font-semibold">
                  ~{formatNumber(estimatedChars)} chars
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Estimated tokens</span>
                <span className="font-mono text-sm font-semibold">
                  {formatNumber(estimatedTokens)} tokens
                </span>
              </div>
              {recommendedPlan && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Best-fit rate</span>
                    <span className="font-mono text-base font-semibold">
                      {formatUsd(recommendedPlan.priceMonthlyUsd)}
                      <span className="text-[11px] font-normal text-muted-foreground">
                        /mo
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>

            {recommendedPlan && onSelectPlan && (
              <Button
                className="mt-4 w-full"
                size="sm"
                variant={
                  currentPlanId === recommendedPlan.id ? 'outline' : 'default'
                }
                disabled={currentPlanId === recommendedPlan.id}
                onClick={() => onSelectPlan(recommendedPlan)}
              >
                {getSwitchLabel(recommendedPlan)}
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {sortedPlans.map((plan) => {
            const utilization = Math.min(
              100,
              Math.round(
                (estimatedTokens / Math.max(1, plan.monthlyCharLimit)) * 100,
              ),
            );
            const fits = estimatedTokens <= plan.monthlyCharLimit;
            const isBestFit = recommendedPlan?.id === plan.id && fits;

            return (
              <div
                key={plan.id}
                className={`space-y-2 rounded-lg border p-3 text-xs ${
                  isBestFit ? 'border-primary bg-accent/40' : 'bg-card'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {plan.name} · {formatUsd(plan.priceMonthlyUsd)}/mo
                  </span>
                  {fits ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" />
                      {utilization}%
                    </span>
                  ) : (
                    <span className="font-medium text-destructive">Over limit</span>
                  )}
                </div>
                <Progress value={utilization} />
                <p className="text-[11px] text-muted-foreground">
                  Quota: {formatNumber(plan.monthlyCharLimit)} tokens / month
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
