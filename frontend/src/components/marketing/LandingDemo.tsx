'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ttsApi } from '@/lib/api/tts.api';
import { ApiError } from '@/lib/api/api.errors';
import type { SynthesizeResponse, TtsEngine } from '@/lib/api/api.types';
import {
  useTtsHealth,
  useTtsLanguages,
  useTtsVoices,
} from '@/hooks/use-tts-catalog';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  estimateTokenCost,
  formatEngineLabel,
  formatEngineList,
  formatNumber,
  MODEL_LABELS,
} from '@/lib/utils/format';

const KOKORO_LANGS = new Set([
  'en-us',
  'en-gb',
  'es',
  'fr-fr',
  'it',
  'pt-br',
  'hi',
  'ja',
  'cmn',
]);

export function LandingDemo() {
  const { isAuthenticated, refreshSession } = useAuth();
  const { playTrack } = useAudioDock();

  const { data: health } = useTtsHealth(30_000);
  const { data: languages = [] } = useTtsLanguages();
  const { data: voices = [] } = useTtsVoices();

  const [selectedEngine, setEngine] = React.useState<TtsEngine>('kokoro');
  const [language, setLanguage] = React.useState('en-us');
  const [voice, setVoice] = React.useState('af_heart');
  const [text, setText] = React.useState(
    'Hello! Welcome to Voiceone. Type any sentence and hear it spoken aloud in seconds.',
  );
  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastResult, setLastResult] = React.useState<SynthesizeResponse | null>(
    null,
  );

  const availableEngines = React.useMemo(
    () => health?.engines ?? [],
    [health?.engines],
  );
  const engine: TtsEngine =
    availableEngines.length > 0 && !availableEngines.includes(selectedEngine)
      ? availableEngines[0]
      : selectedEngine;
  const canUseEngine = availableEngines.includes(engine);

  const costEstimate = React.useMemo(
    () =>
      estimateTokenCost({
        charCount: text.trim().length,
        engine,
        isPreview: engine === 'kokoro',
      }),
    [text, engine],
  );

  const handleLanguageChange = (code: string) => {
    setLanguage(code);
    const found = languages.find((l) => l.code === code);
    if (found?.sampleText) setText(found.sampleText);
    if (engine === 'kokoro' && code !== 'auto' && !KOKORO_LANGS.has(code)) {
      if (availableEngines.includes('omnivoice')) setEngine('omnivoice');
    }
  };

  const handleGenerate = async () => {
    if (!isAuthenticated || generating || !text.trim()) return;
    setError(null);
    setGenerating(true);
    try {
      const { result: synth } = await ttsApi.synthesize({
        text: text.trim(),
        engine,
        language,
        voice: engine === 'kokoro' ? voice : undefined,
        speed: 1.0,
        gender: engine === 'omnivoice' ? 'female' : undefined,
        age: engine === 'omnivoice' ? 'young adult' : undefined,
        pitch: engine === 'omnivoice' ? 'moderate pitch' : undefined,
        isPreview: true,
        source: 'preview',
      });
      setLastResult(synth);
      playTrack({
        id: synth.id,
        src: synth.audioUrl,
        filename: synth.filename,
        title: text.trim().slice(0, 60),
        subtitle: `${formatEngineLabel(engine)} · ${language} · ${synth.sampleRate.toLocaleString()} Hz`,
      });
      await refreshSession();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to synthesize audio. Please try again.',
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card className="border-cyan-500/25 bg-card/90 text-card-foreground shadow-2xl backdrop-blur-xl">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl border border-primary/25 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
            <Volume2 className="size-4" />
          </span>
          <div>
            <CardTitle className="text-sm">Try It Live</CardTitle>
            <CardDescription className="text-xs">
              Pick a voice, enter text, and listen right away
            </CardDescription>
          </div>
        </div>
        {health ? (
          <Badge
            variant={health.ready ? 'secondary' : 'outline'}
            className={
              health.ready
                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : undefined
            }
          >
            {health.ready
              ? formatEngineList(health.engines, ' + ')
              : 'Warming up'}
          </Badge>
        ) : (
          <Badge variant="outline">Connecting...</Badge>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <Tabs
          value={engine}
          onValueChange={(v) => setEngine(v as TtsEngine)}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger
              value="kokoro"
              disabled={
                availableEngines.length > 0 &&
                !availableEngines.includes('kokoro')
              }
            >
              {MODEL_LABELS.kokoro} ({voices.length} Voices)
            </TabsTrigger>
            <TabsTrigger
              value="omnivoice"
              disabled={
                availableEngines.length > 0 &&
                !availableEngines.includes('omnivoice')
              }
            >
              {MODEL_LABELS.omnivoice} (Multilingual)
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Select
            value={language}
            onValueChange={(v) => {
              if (v) handleLanguageChange(v);
            }}
          >
            <SelectTrigger className="w-full" aria-label="Demo language">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              {languages.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {engine === 'kokoro' && (
            <Select
              value={voice}
              onValueChange={(v) => {
                if (v) setVoice(v);
              }}
            >
              <SelectTrigger className="w-full" aria-label="Demo voice">
                <SelectValue placeholder="Voice" />
              </SelectTrigger>
              <SelectContent>
                {voices.slice(0, 24).map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} · {v.accent}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="min-h-[110px]"
          aria-label="Demo speech text"
        />

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{formatNumber(text.length)} chars</span>
          <span>Est. {formatNumber(costEstimate.tokens)} tokens</span>
        </div>

        {error && <ErrorBanner title="Synthesis failed" message={error} />}

        {lastResult && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Playing in audio dock · {lastResult.sampleRate} Hz WAV</span>
          </div>
        )}

        {isAuthenticated ? (
          <Button
            size="lg"
            className="voiceone-gradient-cta w-full border-0 font-semibold"
            disabled={generating || !text.trim() || !canUseEngine}
            onClick={handleGenerate}
          >
            {generating ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Synthesize Preview
              </>
            )}
          </Button>
        ) : (
          <Button
            size="lg"
            className="voiceone-gradient-cta w-full border-0 font-semibold"
            render={<Link href="/register" />}
          >
            <Lock className="size-4" />
            Create Free Account to Generate
            <ArrowRight className="size-4" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
