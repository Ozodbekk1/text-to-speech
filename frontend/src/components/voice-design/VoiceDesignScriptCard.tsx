'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import type { Language, SynthesizeResponse } from '@/lib/api/api.types';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import { GenerateActionButton } from '@/components/audio/GenerateSpeechButton';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import { ExpressiveBehaviorToolbar } from '@/components/studio/ExpressiveBehaviorToolbar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/utils/format';

interface VoiceDesignScriptCardProps {
  languages: Language[];
  language: string;
  onLanguageChange: (lang: string) => void;
  text: string;
  onTextChange: (text: string) => void;
  maxChars: number;
  remainingTokens: number;
  costTokens: number;
  isOverRequestLimit: boolean;
  isOverMonthlyQuota: boolean;
  omniAvailable: boolean;
  generating: boolean;
  error: string | null;
  result: SynthesizeResponse | null;
  composedPreview: string;
  onGenerate: () => void;
}

export function VoiceDesignScriptCard({
  languages,
  language,
  onLanguageChange,
  text,
  onTextChange,
  maxChars,
  remainingTokens,
  costTokens,
  isOverRequestLimit,
  isOverMonthlyQuota,
  omniAvailable,
  generating,
  error,
  result,
  composedPreview,
  onGenerate,
}: VoiceDesignScriptCardProps) {
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Script &amp; Synthesis</CardTitle>
          <CardDescription>
            Enter the script to audition with your designed voice (2x tokens / char, min 50 tokens).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="vd-lang">Target Language</Label>
            <Select
              value={language}
              onValueChange={(v) => {
                if (v) onLanguageChange(v);
              }}
            >
              <SelectTrigger id="vd-lang" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {languages.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    {l.name} ({l.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <ExpressiveBehaviorToolbar
              textareaId="vd-text"
              text={text}
              onTextChange={onTextChange}
              resolvedEmotion={result?.resolvedEmotion}
              appliedTags={result?.appliedTags}
            />
            <Label htmlFor="vd-text">Script</Label>
            <Textarea
              id="vd-text"
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              className="min-h-[160px]"
              placeholder="Write the text your designed voice should speak..."
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className={isOverRequestLimit ? 'font-semibold text-destructive' : ''}>
                {formatNumber(text.length)} / {formatNumber(maxChars)} chars
              </span>
              <span className={isOverMonthlyQuota ? 'font-semibold text-destructive' : ''}>
                Est. {formatNumber(costTokens)} tokens · {formatNumber(remainingTokens)} left
              </span>
            </div>
          </div>

          {(isOverRequestLimit || isOverMonthlyQuota) && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isOverRequestLimit
                    ? `Script (${formatNumber(text.length)} chars) exceeds your ${formatNumber(maxChars)} chars/request limit.`
                    : `Requires ${formatNumber(costTokens)} tokens, but only ${formatNumber(remainingTokens)} tokens remain.`}
                </span>
                <Button variant="outline" size="xs" render={<Link href="/billing" />}>
                  Upgrade Plan
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {error && <ErrorBanner title="Synthesis failed" message={error} />}

          <GenerateActionButton
            isGenerating={generating}
            disabled={
              generating ||
              !text.trim() ||
              !omniAvailable ||
              isOverRequestLimit ||
              isOverMonthlyQuota
            }
            label="Generate Designed Voice"
            generatingLabel="Designing Voice"
            onClick={onGenerate}
            className="w-full"
          />
        </CardContent>
      </Card>

      {result && (
        <WaveformPlayer
          src={result.audioUrl}
          filename={result.filename}
          subtitle={`${result.sampleRate.toLocaleString()} Hz WAV`}
          title={`Voice Design · ${composedPreview}`}
        />
      )}
    </div>
  );
}
