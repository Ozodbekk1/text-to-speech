'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Mic,
  Music,
  Sliders,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import type { Plan } from '@/lib/api/api.types';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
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
  MODEL_LABELS,
  formatNumber,
  formatUsd,
  getSwaggerUrl,
  maskModelLabels,
} from '@/lib/utils/format';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

const CURL_SNIPPET = `curl -X POST ${API_BASE}/v1/tts \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: tts_live_your_api_key" \\
  -d '{
    "text": "Welcome to Voiceone neural speech!",
    "engine": "omnivoice",
    "language": "auto",
    "emotion": "auto"
  }'`;

export function LandingShowcase({ plans }: { plans: Plan[] }) {
  const { isCopied, copy } = useCopyToClipboard();
  const copied = isCopied('curl');

  return (
    <>
      {/* Asymmetric Bento Capabilities Grid */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Complete Audio Suite
          </p>
          <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            One studio for{' '}
            <span className="voiceone-gradient-text">every sound you create</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            From expressive multilingual narration to cinematic sound effects and developer APIs — engineered for clarity and speed.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-12">
          {/* Hero Bento Card 1 */}
          <Card className="group relative overflow-hidden border-primary/25 bg-gradient-to-br from-primary/8 via-card to-card md:col-span-7">
            <CardHeader className="space-y-3 p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary/12 text-primary">
                  <Sparkles className="size-5" />
                </span>
                <Badge
                  variant="secondary"
                  className="border border-primary/20 bg-primary/10 text-xs text-primary"
                >
                  {MODEL_LABELS.omnivoice} &amp; {MODEL_LABELS.kokoro}
                </Badge>
              </div>
              <CardTitle className="font-display text-xl sm:text-2xl">
                Auto-Emotion Neural Speech
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Write naturally — Voiceone automatically infers joy, excitement, warmth, or subtle pauses from your text and delivers studio-ready 24 kHz WAV narration across 12+ languages.
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Bento Card 2 */}
          <Card className="border-border/80 bg-card/90 transition-colors hover:border-primary/35 md:col-span-5">
            <CardHeader className="space-y-3 p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
                  <Music className="size-5" />
                </span>
                <Badge variant="outline" className="text-xs">
                  {MODEL_LABELS.audioldm}
                </Badge>
              </div>
              <CardTitle className="font-display text-xl">
                Sound FX Studio
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Generate realistic foley, weather, footsteps, and cinematic ambient soundscapes from a single text prompt.
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Bento Card 3 */}
          <Card className="border-border/80 bg-card/90 transition-colors hover:border-primary/35 md:col-span-5">
            <CardHeader className="space-y-3 p-6 sm:p-7">
              <span className="flex size-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <Sliders className="size-5" />
              </span>
              <CardTitle className="font-display text-xl">
                Voice Design Studio
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Sculpt original vocal identities by age, gender, pitch, accent, whisper style, or free-form direction — no reference recording required.
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Bento Card 4 */}
          <Card className="border-border/80 bg-card/90 transition-colors hover:border-primary/35 md:col-span-7">
            <CardHeader className="space-y-3 p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-500">
                  <Mic className="size-5" />
                </span>
                <Badge variant="outline" className="text-xs">
                  Zero-Shot
                </Badge>
              </div>
              <CardTitle className="font-display text-xl sm:text-2xl">
                Instant Voice Cloning
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Upload a short permitted voice sample and synthesize new multilingual speech preserving tone, cadence, and speaker character in seconds.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Pricing Section */}
      {plans.length > 0 && (
        <section className="border-y border-border/70 bg-muted/20">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  Transparent Pricing
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Simple plans that scale with you
                </h2>
              </div>
              <Button variant="outline" render={<Link href="/pricing" />}>
                Monthly Estimator
                <ArrowRight className="size-4" />
              </Button>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {plans.map((plan) => {
                const isFeatured = plan.id === 'pro';
                return (
                  <Card
                    key={plan.id}
                    className={
                      isFeatured
                        ? 'relative flex flex-col border-primary/55 bg-gradient-to-b from-primary/10 via-card to-card shadow-xl ring-1 ring-primary/25'
                        : 'flex flex-col border-border/80 bg-card/90 transition-colors hover:border-primary/35'
                    }
                  >
                    <CardHeader className="space-y-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="font-display text-xl">
                          {plan.name}
                        </CardTitle>
                        {isFeatured && (
                          <Badge className="voiceone-gradient-cta border-0 font-semibold">
                            Most Popular
                          </Badge>
                        )}
                      </div>
                      <CardDescription>{plan.description}</CardDescription>
                      <p className="pt-2 font-display text-4xl font-bold tabular-nums">
                        {formatUsd(plan.priceMonthlyUsd)}
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          / month
                        </span>
                      </p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <Badge
                          variant="secondary"
                          className="border border-primary/20 bg-primary/10 text-[11px] text-primary"
                        >
                          <Zap className="size-3" />
                          {plan.speedLabel}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          · {plan.rpmLimit} RPM
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 space-y-2.5 text-xs text-muted-foreground">
                      <p className="font-semibold text-foreground">
                        {formatNumber(plan.monthlyCharLimit)} tokens / month
                      </p>
                      <ul className="space-y-2 pt-1">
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
                        variant={isFeatured ? 'default' : 'outline'}
                        className={
                          isFeatured
                            ? 'voiceone-gradient-cta w-full border-0 font-semibold'
                            : 'w-full'
                        }
                        render={<Link href="/register" />}
                      >
                        Get Started
                        <ArrowRight className="size-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Developer API Section */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/6">
          <CardContent className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <Terminal className="size-3.5" />
                Developer API
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Ship neural audio with one HTTP request
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Scoped API keys, per-plan rate limits, and clean REST endpoints for speech, auto-emotion, and sound effects.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button
                  className="voiceone-gradient-cta border-0 font-semibold"
                  render={<Link href="/developers" />}
                >
                  API Documentation
                </Button>
                <Button
                  variant="outline"
                  render={
                    <a
                      href={getSwaggerUrl()}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  Open Swagger
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#070d19] shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-rose-500/75" />
                    <span className="size-2.5 rounded-full bg-amber-400/75" />
                    <span className="size-2.5 rounded-full bg-emerald-400/75" />
                    <span className="ml-2 font-mono text-[11px] text-slate-400">
                      POST /v1/tts
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(CURL_SNIPPET, 'cURL snippet', 'curl')}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    {copied ? (
                      <>
                        <Check className="size-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-cyan-100">
                  {CURL_SNIPPET}
                </pre>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Final High-Impact CTA Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-[#040c1a] px-6 py-14 text-center text-white shadow-2xl sm:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_0%,rgba(34,211,238,0.22),transparent_70%)]"
          />
          <div className="relative mx-auto max-w-2xl space-y-5">
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to give your words a{' '}
              <span className="bg-gradient-to-r from-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                Voiceone
              </span>{' '}
              sound?
            </h2>
            <p className="text-sm text-zinc-300 sm:text-base">
              Start free in seconds — create expressive auto-emotion speech, sound effects, and custom voices right in your browser.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                className="voiceone-gradient-cta h-12 rounded-xl border-0 px-8 text-sm font-semibold"
                render={<Link href="/register" />}
              >
                Open Free Studio
                <ArrowRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12 rounded-xl border-white/20 bg-white/8 px-7 text-sm text-white hover:bg-white/15 hover:text-white"
                render={<Link href="/voices" />}
              >
                Explore Voice Library
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
