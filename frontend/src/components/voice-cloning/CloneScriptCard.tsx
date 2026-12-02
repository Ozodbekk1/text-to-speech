'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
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

interface CloneScriptCardProps {
  languages: Language[];
  language: string;
  onLanguageChange: (lang: string) => void;
  targetText: string;
  onTargetTextChange: (val: string) => void;
  consent: boolean;
  onConsentChange: (val: boolean) => void;
  hasFile: boolean;
  maxChars: number;
  remainingTokens: number;
  costTokens: number;
  isOverRequestLimit: boolean;
  isOverMonthlyQuota: boolean;
  omniAvailable: boolean;
  generating: boolean;
  error: string | null;
  result: SynthesizeResponse | null;
  onGenerate: () => void;
}

export function CloneScriptCard({
  languages,
  language,
  onLanguageChange,
  targetText,
  onTargetTextChange,
  consent,
  onConsentChange,
  hasFile,
  maxChars,
  remainingTokens,
  costTokens,
  isOverRequestLimit,
  isOverMonthlyQuota,
  omniAvailable,
  generating,
  error,
  result,
  onGenerate,
}: CloneScriptCardProps) {
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>2. Target Speech</CardTitle>
          <CardDescription>
            Enter the script to generate in the cloned voice (3x tokens / char, min 100 tokens).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="vc-lang">Language</Label>
            <Select
              value={language}
              onValueChange={(v) => {
                if (v) onLanguageChange(v);
              }}
            >
              <SelectTrigger id="vc-lang" className="w-full">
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
              textareaId="vc-target"
              text={targetText}
              onTextChange={onTargetTextChange}
              resolvedEmotion={result?.resolvedEmotion}
              appliedTags={result?.appliedTags}
            />
            <Label htmlFor="vc-target">Target Script</Label>
            <Textarea
              id="vc-target"
              value={targetText}
              onChange={(e) => onTargetTextChange(e.target.value)}
              className="min-h-[150px]"
              placeholder="Write what you want the cloned voice to say..."
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className={isOverRequestLimit ? 'font-semibold text-destructive' : ''}>
                {formatNumber(targetText.length)} / {formatNumber(maxChars)} chars
              </span>
              <span className={isOverMonthlyQuota ? 'font-semibold text-destructive' : ''}>
                Est. {formatNumber(costTokens)} tokens · {formatNumber(remainingTokens)} left
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3">
            <Checkbox
              id="vc-consent"
              checked={consent}
              onCheckedChange={(checked) => onConsentChange(Boolean(checked))}
              className="mt-0.5"
            />
            <Label
              htmlFor="vc-consent"
              className="cursor-pointer text-xs font-normal leading-relaxed text-muted-foreground"
            >
              <ShieldCheck className="mr-1 inline size-3.5 text-foreground" />
              I confirm this is my own voice or I have explicit permission from the speaker to clone it.
            </Label>
          </div>

          {(isOverRequestLimit || isOverMonthlyQuota) && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isOverRequestLimit
                    ? `Target script (${formatNumber(targetText.length)} chars) exceeds your ${formatNumber(maxChars)} chars/request limit.`
                    : `Cloning requires ${formatNumber(costTokens)} tokens, but only ${formatNumber(remainingTokens)} tokens remain.`}
                </span>
                <Button variant="outline" size="xs" render={<Link href="/billing" />}>
                  Upgrade Plan
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {error && <ErrorBanner title="Cloning failed" message={error} />}

          <GenerateActionButton
            isGenerating={generating}
            disabled={
              generating ||
              !hasFile ||
              !targetText.trim() ||
              !consent ||
              !omniAvailable ||
              isOverRequestLimit ||
              isOverMonthlyQuota
            }
            label="Generate Cloned Speech"
            generatingLabel="Cloning Voice"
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
          title={targetText.trim().slice(0, 72) || result.filename}
        />
      )}
    </div>
  );
}
