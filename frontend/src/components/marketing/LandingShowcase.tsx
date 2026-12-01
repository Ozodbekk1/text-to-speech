'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  Code2,
  Mic,
  Sliders,
  Sparkles,
  Terminal,
  Video,
  Zap,
} from 'lucide-react';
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
  formatNumber,
  formatUsd,
  getSwaggerUrl,
  maskModelLabels,
} from '@/lib/utils/format';

const USE_CASES = [
  {
    icon: Video,
    title: 'Creators & Media',
    description:
      'Turn scripts into studio-quality narration for YouTube, podcasts, and audiobooks exported as 24 kHz WAV.',
  },
  {
    icon: Building2,
    title: 'Business & Products',
    description:
      'Build voiceovers for product demos, onboarding tours, support greetings, and localized updates.',
  },
  {
    icon: BookOpen,
    title: 'Learning & Reading',
    description:
      'Convert lessons, articles, and study notes into clear spoken audio with adjustable reading speed.',
  },
  {
    icon: Code2,
    title: 'Apps & Developers',
    description:
      'Add voice generation to your app with a single REST endpoint, scoped API keys, and rate-limit headers.',
  },
];

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: 'Dual Neural Engines',
    description:
      'Switch seamlessly between ultra-fast Voiceone Flash preset voices and expressive multilingual Voiceone 2.3.',
  },
  {
    icon: Sliders,
    title: 'Voice Design Studio',
    description:
      'Sculpt new voices by age, gender, pitch, accent, whisper delivery, or natural language direction.',
  },
  {
    icon: Mic,
    title: 'Zero-Shot Voice Cloning',
    description:
      'Upload a short permitted voice sample and generate new speech matching that speaker identity.',
  },
];

export function LandingShowcase({ plans }: { plans: Plan[] }) {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="border-primary/30 text-primary">
            Capabilities
          </Badge>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Everything needed for{' '}
            <span className="voiceone-gradient-text">modern neural audio</span>
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Built for creators, educators, and engineering teams who want crisp voice synthesis without third-party lock-in.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {CAPABILITIES.map((cap) => (
            <Card
              key={cap.title}
              className="border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md"
            >
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
                  <cap.icon className="size-4" />
                </div>
                <CardTitle className="text-base">{cap.title}</CardTitle>
                <CardDescription className="leading-relaxed">
                  {cap.description}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((uc) => (
            <Card
              key={uc.title}
              className="border-border/75 bg-card/85 transition-all duration-200 hover:border-primary/30"
            >
              <CardHeader className="pb-2">
                <uc.icon className="mb-2 size-4 text-primary" />
                <CardTitle className="text-sm">{uc.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {uc.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {plans.length > 0 && (
        <section className="border-y border-border/70 bg-muted/25">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <Badge variant="outline" className="border-primary/30 text-primary">
                  Pricing
                </Badge>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
                  Simple monthly wallet plans
                </h2>
              </div>
              <Button variant="outline" render={<Link href="/pricing" />}>
                Open Monthly Estimator
                <ArrowRight className="size-4" />
              </Button>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {plans.map((plan) => (
                <Card
                  key={plan.id}
                  className={
                    plan.id === 'pro'
                      ? 'flex flex-col border-primary/50 bg-gradient-to-b from-primary/8 via-card to-card shadow-lg ring-1 ring-primary/25'
                      : 'flex flex-col border-border/80 bg-card/90 transition-all duration-200 hover:border-primary/35'
                  }
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{plan.name}</CardTitle>
                      {plan.id === 'pro' && (
                        <Badge className="voiceone-gradient-cta border-0 font-semibold">
                          Recommended
                        </Badge>
                      )}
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
                  <CardContent className="flex-1 space-y-2 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {formatNumber(plan.monthlyCharLimit)} tokens / month · {plan.rpmLimit} RPM
                    </p>
                    <ul className="space-y-1.5 pt-1">
                      {plan.features.slice(0, 4).map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <span>{maskModelLabels(f)}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter>
                    <Button
                      variant={plan.id === 'pro' ? 'default' : 'outline'}
                      className={
                        plan.id === 'pro'
                          ? 'voiceone-gradient-cta w-full border-0 font-semibold'
                          : 'w-full'
                      }
                      render={<Link href="/register" />}
                    >
                      Get Started with {plan.name}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/5">
          <CardContent className="grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <Badge variant="outline" className="border-primary/30 text-primary">
                <Terminal className="size-3" />
                REST API · /v1/tts
              </Badge>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Ship neural voice with one HTTP call
              </h2>
              <p className="text-sm text-muted-foreground">
                Create scoped developer keys, enforce per-plan rate limits, and stream 24 kHz WAV directly from your backend.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="voiceone-gradient-cta border-0 font-semibold"
                  render={<Link href="/developers" />}
                >
                  API Guide
                </Button>
                <Button
                  variant="outline"
                  render={<a href={getSwaggerUrl()} target="_blank" rel="noreferrer" />}
                >
                  Open Swagger
                </Button>
              </div>
            </div>
            <div className="lg:col-span-7">
              <pre className="overflow-x-auto rounded-xl border border-primary/20 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-cyan-100">
{`curl -X POST http://localhost:3010/v1/tts \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: tts_live_your_api_key" \\
  -d '{
    "text": "Welcome to Voiceone neural speech.",
    "voice": "af_heart",
    "language": "en-us",
    "speed": 1.0
  }'`}
              </pre>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
