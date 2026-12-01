'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from 'lucide-react';
import type { GenStage } from '@/hooks/use-tts-studio';
import type { SynthesizeResponse, TtsEngine } from '@/lib/api/api.types';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { formatEngineLabel, formatNumber } from '@/lib/utils/format';

const STAGE_LABEL: Record<GenStage, string> = {
  idle: 'Ready',
  preparing: 'Preparing request...',
  generating: 'Generating neural audio...',
  processing: 'Processing WAV output...',
  ready: 'Ready to play',
  failed: 'Generation failed',
};

interface StudioEditorCardProps {
  text: string;
  onTextChange: (val: string) => void;
  engine: TtsEngine;
  maxChars: number;
  remainingChars: number;
  usageRatio: number;
  costTokens: number;
  costMultiplier: number;
  estimatedSeconds: number;
  isOverRequestLimit: boolean;
  isOverMonthlyQuota: boolean;
  isEngineAvailable: boolean;
  isBusy: boolean;
  elapsedMs: number;
  stage: GenStage;
  error: string | null;
  result: SynthesizeResponse | null;
  onImportFile: (file: File) => void;
  onPaste: () => void;
  onLoadSample: () => void;
  onGenerate: () => void;
}

export function StudioEditorCard({
  text,
  onTextChange,
  engine,
  maxChars,
  remainingChars,
  usageRatio,
  costTokens,
  costMultiplier,
  estimatedSeconds,
  isOverRequestLimit,
  isOverMonthlyQuota,
  isEngineAvailable,
  isBusy,
  elapsedMs,
  stage,
  error,
  result,
  onImportFile,
  onPaste,
  onLoadSample,
  onGenerate,
}: StudioEditorCardProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b bg-muted/30 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportFile(file);
                e.target.value = '';
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp className="size-3.5" />
              Import .txt
            </Button>
            <Button variant="outline" size="sm" onClick={onPaste}>
              <ClipboardPaste className="size-3.5" />
              Paste
            </Button>
            <Button variant="secondary" size="sm" onClick={onLoadSample}>
              <Wand2 className="size-3.5" />
              Sample Text
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onTextChange('')}
            disabled={!text}
          >
            <Trash2 className="size-3.5" />
            Clear
          </Button>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <Textarea
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                onGenerate();
              }
            }}
            placeholder="Type or paste the text you want to synthesize into natural speech..."
            className="min-h-[220px] resize-y text-sm leading-relaxed"
            aria-label="Speech script"
          />

          <div className="space-y-2">
            <Progress value={usageRatio} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-center gap-3">
                <span className={isOverRequestLimit ? 'font-semibold text-destructive' : ''}>
                  {formatNumber(text.length)} / {formatNumber(maxChars)} chars
                </span>
                <span className={isOverMonthlyQuota ? 'font-semibold text-destructive' : ''}>
                  Est. {formatNumber(costTokens)} tokens ({costMultiplier}x)
                </span>
                {estimatedSeconds > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" />~{estimatedSeconds}s audio
                  </span>
                )}
              </div>
              <span>{formatNumber(remainingChars)} tokens left</span>
            </div>
          </div>

          {(isOverRequestLimit || isOverMonthlyQuota) && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isOverRequestLimit
                    ? `Script length (${formatNumber(text.length)} chars) exceeds your plan's ${formatNumber(maxChars)} chars/request limit.`
                    : `This script requires ${formatNumber(costTokens)} tokens, but you have ${formatNumber(remainingChars)} tokens left this month.`}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  render={<Link href="/billing" />}
                >
                  Upgrade Plan
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {error && <ErrorBanner title="Synthesis failed" message={error} />}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {stage === 'ready' && (
                <CheckCircle2 className="size-4 text-emerald-500" />
              )}
              {isBusy && <Loader2 className="size-4 animate-spin text-primary" />}
              <span className="tabular-nums">
                {isBusy
                  ? `${STAGE_LABEL[stage]} (${(elapsedMs / 1000).toFixed(1)}s)`
                  : STAGE_LABEL[stage]}
              </span>
              <Badge variant="outline">
                {formatEngineLabel(engine)}
              </Badge>
              {result?.generationMs && !isBusy && (
                <Badge
                  variant="secondary"
                  className="border border-primary/25 bg-primary/10 font-mono text-[11px] tabular-nums text-primary"
                >
                  <Zap className="size-3" />
                  {(result.generationMs / 1000).toFixed(1)}s
                  {result.speedLabel ? ` · ${result.speedLabel}` : ''}
                </Badge>
              )}
            </div>

            <Button
              size="lg"
              className="voiceone-gradient-cta border-0 font-semibold"
              disabled={
                isBusy ||
                !text.trim() ||
                isOverRequestLimit ||
                isOverMonthlyQuota ||
                !isEngineAvailable
              }
              onClick={onGenerate}
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Synthesizing...
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Generate Speech
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <WaveformPlayer
          src={result.audioUrl}
          filename={result.filename}
          subtitle={`${result.sampleRate.toLocaleString()} Hz WAV${
            result.generationMs
              ? ` · Rendered in ${(result.generationMs / 1000).toFixed(1)}s`
              : ''
          }${result.speedLabel ? ` · ${result.speedLabel}` : ''}`}
          title={text.trim().slice(0, 72) || result.filename}
        />
      )}
    </div>
  );
}
