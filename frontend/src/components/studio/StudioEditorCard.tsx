'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  FileUp,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { GenStage } from '@/hooks/use-tts-studio';
import type {
  SynthesizeResponse,
  TtsEmotion,
  TtsEngine,
} from '@/lib/api/api.types';
import type { ExpressiveSample } from '@/lib/utils/emotion-preview';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import {
  GenerateActionButton,
  GeneratingStatusInline,
} from '@/components/audio/GenerateSpeechButton';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import { ExpressiveBehaviorToolbar } from './ExpressiveBehaviorToolbar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/utils/format';

interface StudioEditorCardProps {
  text: string;
  onTextChange: (val: string) => void;
  engine: TtsEngine;
  emotion: TtsEmotion;
  autoEmotion: boolean;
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
  onLoadExpressiveSample: (sample: ExpressiveSample) => void;
  onGenerate: () => void;
}

export function StudioEditorCard({
  text,
  onTextChange,
  emotion,
  autoEmotion,
  maxChars,
  remainingChars,
  usageRatio,
  costTokens,
  isOverRequestLimit,
  isOverMonthlyQuota,
  isEngineAvailable,
  isBusy,
  elapsedMs,
  error,
  result,
  onImportFile,
  onLoadSample,
  onLoadExpressiveSample,
  onGenerate,
}: StudioEditorCardProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b bg-muted/25 py-2.5">
          <div className="flex items-center gap-1.5">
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
              variant="ghost"
              size="sm"
              onClick={onLoadSample}
            >
              <Wand2 className="size-3.5" />
              Try Sample
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp className="size-3.5" />
              Import .txt
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onTextChange('')}
            disabled={!text}
            className="text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="size-3.5" />
            Clear
          </Button>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <ExpressiveBehaviorToolbar
            textareaId="studio-script-textarea"
            textareaRef={textareaRef}
            text={text}
            onTextChange={onTextChange}
            emotion={emotion}
            autoEmotion={autoEmotion}
            resolvedEmotion={result?.resolvedEmotion}
            appliedTags={result?.appliedTags}
            onLoadExpressiveSample={onLoadExpressiveSample}
          />

          <Textarea
            id="studio-script-textarea"
            ref={textareaRef}
            aria-label="Speech script"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (
                !e.nativeEvent.isComposing &&
                (e.ctrlKey || e.metaKey) &&
                e.key === 'Enter'
              ) {
                e.preventDefault();
                onGenerate();
              }
            }}
            placeholder="Write anything... Emotion, pacing, and vocal tone are detected automatically from your words."
            className="min-h-[240px] resize-y text-base leading-relaxed"
          />

          <div className="space-y-1.5">
            {isBusy ? (
              <div
                aria-hidden="true"
                className="h-1.5 w-full overflow-hidden rounded-full bg-primary/15"
              >
                <div className="vf-gen-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400" />
              </div>
            ) : (
              <Progress value={usageRatio} className="h-1.5" />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className={isOverRequestLimit ? 'font-semibold text-destructive' : ''}>
                {formatNumber(text.length)} / {formatNumber(maxChars)} chars
              </span>
              <span className={isOverMonthlyQuota ? 'font-semibold text-destructive' : ''}>
                ~{formatNumber(costTokens)} tokens · {formatNumber(remainingChars)} left
              </span>
            </div>
          </div>

          {(isOverRequestLimit || isOverMonthlyQuota) && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isOverRequestLimit
                    ? `Script exceeds your ${formatNumber(maxChars)} character limit.`
                    : `Requires ${formatNumber(costTokens)} tokens, but only ${formatNumber(remainingChars)} left.`}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  render={<Link href="/billing" />}
                >
                  Upgrade
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {error && <ErrorBanner title="Synthesis failed" message={error} />}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {isBusy ? (
              <GeneratingStatusInline elapsedMs={elapsedMs} />
            ) : (
              <span className="text-xs text-muted-foreground">
                Ctrl + Enter to generate
              </span>
            )}

            <GenerateActionButton
              isGenerating={isBusy}
              disabled={
                isBusy ||
                !text.trim() ||
                isOverRequestLimit ||
                isOverMonthlyQuota ||
                !isEngineAvailable
              }
              label="Generate Speech"
              generatingLabel="Generating..."
              onClick={onGenerate}
            />
          </div>
        </CardContent>
      </Card>

      {result && (
        <WaveformPlayer
          src={result.audioUrl}
          filename={result.filename}
          subtitle={`${result.sampleRate.toLocaleString()} Hz WAV${
            result.generationMs
              ? ` · ${(result.generationMs / 1000).toFixed(1)}s`
              : ''
          }`}
          title={text.trim().slice(0, 72) || result.filename}
        />
      )}
    </div>
  );
}
