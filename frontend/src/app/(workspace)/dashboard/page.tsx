'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  AudioWaveform,
  Cpu,
  Gauge,
  KeyRound,
  Mic,
  Music,
  Sliders,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/providers/app-providers';
import { useBillingUsage } from '@/hooks/use-billing';
import { useTtsHealth, useTtsHistory } from '@/hooks/use-tts-catalog';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import {
  EmptyCard,
  ErrorBanner,
  PageLoadingSkeleton,
  StatMetricCard,
} from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  formatDateTime,
  formatEngineLabel,
  formatNumber,
  formatUsd,
  maskModelLabels,
} from '@/lib/utils/format';

const QUICK_ACTIONS = [
  { href: '/sound-effects', label: 'Sound FX & Music', sub: 'Voiceone FX & Music', icon: Music },
  { href: '/voice-design', label: 'Voice Design', sub: 'Sculpt custom timbre', icon: Sliders },
  { href: '/voice-cloning', label: 'Voice Cloning', sub: 'Clone permitted audio', icon: Mic },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const usageQuery = useBillingUsage();
  const historyQuery = useTtsHistory(5);
  const healthQuery = useTtsHealth(30_000);

  if (usageQuery.isLoading) return <PageLoadingSkeleton />;

  const usage = usageQuery.data;
  const history = historyQuery.data ?? [];
  const health = healthQuery.data;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Overview
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Welcome back, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your remaining tokens, wallet balance, and replay recent audio clips.
          </p>
        </div>
        <Button
          size="lg"
          className="voiceone-gradient-cta border-0 font-semibold"
          render={<Link href="/studio" />}
        >
          <AudioWaveform className="size-4" />
          Open Speech Studio
        </Button>
      </div>

      {usageQuery.error && (
        <ErrorBanner
          message={(usageQuery.error as Error).message}
          onRetry={() => usageQuery.refetch()}
        />
      )}

      {usage && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatMetricCard
            label="Current Plan"
            value={usage.planName}
            hint={`${usage.speedLabel ?? 'Standard Speed'} · ${formatNumber(usage.maxCharsPerRequest)} chars/req`}
            icon={Activity}
            accent
          />
          <StatMetricCard
            label="Wallet Balance"
            value={formatUsd(usage.balanceUsd)}
            hint="Used for plan upgrades"
            icon={Wallet}
          />
          <StatMetricCard
            label="Tokens Left"
            value={formatNumber(usage.remainingChars)}
            hint={`${formatNumber(usage.charsUsed)} / ${formatNumber(usage.monthlyCharLimit)} (${usage.percentUsed}%)`}
            icon={AudioWaveform}
          />
          <StatMetricCard
            label="Requests Used"
            value={formatNumber(usage.requestsUsed)}
            hint={`Rate limit: ${usage.rpmLimit} RPM`}
            icon={Gauge}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Monthly Token Quota</CardTitle>
              <CardDescription>
                Cycle started {usage ? formatDateTime(usage.planStartedAt) : '—'} · Weighted by engine
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" render={<Link href="/billing" />}>
              Manage Plan
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            {usage && (
              <div className="space-y-2">
                <Progress value={Math.min(100, usage.percentUsed)} />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Used: <strong className="text-foreground">{formatNumber(usage.charsUsed)}</strong>
                  </span>
                  <span>
                    Remaining: <strong className="text-foreground">{formatNumber(usage.remainingChars)}</strong>
                  </span>
                  <span>
                    Limit: <strong className="text-foreground">{formatNumber(usage.monthlyCharLimit)}</strong>
                  </span>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              {QUICK_ACTIONS.map((qa) => (
                <Link
                  key={qa.href}
                  href={qa.href}
                  className="group flex items-center justify-between rounded-xl border border-border/80 bg-muted/30 p-3.5 transition-all duration-200 hover:border-primary/35 hover:bg-primary/8"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
                      <qa.icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">{qa.label}</p>
                      <p className="text-[11px] text-muted-foreground">{qa.sub}</p>
                    </div>
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>TTS Engine Status</CardTitle>
              <CardDescription>Live local synthesis worker</CardDescription>
            </div>
            <Cpu className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {healthQuery.isLoading ? (
              <p className="text-xs text-muted-foreground">Checking engine health...</p>
            ) : health ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={health.ready ? 'default' : 'secondary'}>
                    {health.ready ? 'Ready' : 'Initializing'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Device</span>
                  <span className="font-mono text-xs uppercase">{health.device}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Engines</span>
                  <div className="flex gap-1.5">
                    {health.engines.map((eng) => (
                      <Badge key={eng} variant="outline">
                        {formatEngineLabel(eng)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Preset Voices</span>
                  <span className="font-semibold">{health.voicesCount}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-destructive">Unable to reach TTS worker.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Recent Audio</h2>
            <p className="text-xs text-muted-foreground">
              Your generated audio clips (Voice Library previews are excluded)
            </p>
          </div>
          <Button variant="outline" size="sm" render={<Link href="/history" />}>
            View All History
          </Button>
        </div>

        {history.length === 0 ? (
          <EmptyCard
            icon={AudioWaveform}
            title="No audio generated yet"
            description="Open Speech Studio to generate your first neural speech clip."
            action={<Button render={<Link href="/studio" />}>Open Speech Studio</Button>}
          />
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <AudioClipRow
                key={item.id}
                id={item.id}
                src={item.audioUrl}
                filename={item.filename}
                title={item.textPreview}
                meta={
                  <>
                    <Badge variant="secondary">
                      {maskModelLabels(item.voice)}
                    </Badge>
                    <span className="font-mono uppercase">{item.language}</span>
                    <span>·</span>
                    <span>{item.speed}x</span>
                    <span>·</span>
                    <span>{formatNumber(item.tokensUsed ?? item.charCount)} tokens</span>
                    <span>·</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </>
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
