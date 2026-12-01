'use client';

import * as React from 'react';
import { useTtsStudio } from '@/hooks/use-tts-studio';
import { StudioEditorCard } from '@/components/studio/StudioEditorCard';
import { StudioVoiceSettings } from '@/components/studio/StudioVoiceSettings';
import { StudioRecentClips } from '@/components/studio/StudioRecentClips';
import { PageLoadingSkeleton } from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { formatEngineList } from '@/lib/utils/format';

function StudioContent() {
  const studio = useTtsStudio();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Neural Synthesis
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Speech Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Type or paste your script, pick a voice, and press{' '}
            <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
              Ctrl+Enter
            </kbd>{' '}
            to generate audio right away.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={studio.health?.ready ? 'default' : 'secondary'}>
            {studio.health?.ready
              ? `Ready · ${formatEngineList(studio.health.engines, ' + ')}`
              : 'Engine Warming Up'}
          </Badge>
          {studio.rateLimit?.remaining !== null &&
            studio.rateLimit?.limit !== null &&
            studio.rateLimit && (
              <Badge variant="outline">
                RPM: {studio.rateLimit.remaining}/{studio.rateLimit.limit} left
              </Badge>
            )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <StudioEditorCard
            text={studio.text}
            onTextChange={studio.setText}
            engine={studio.engine}
            maxChars={studio.maxChars}
            remainingChars={studio.remainingChars}
            usageRatio={studio.usageRatio}
            costTokens={studio.costEstimate.tokens}
            costMultiplier={studio.costEstimate.multiplier}
            estimatedSeconds={studio.estimatedSeconds}
            isOverRequestLimit={studio.isOverRequestLimit}
            isOverMonthlyQuota={studio.isOverMonthlyQuota}
            isEngineAvailable={studio.isEngineAvailable}
            isBusy={studio.isBusy}
            elapsedMs={studio.elapsedMs}
            stage={studio.stage}
            error={studio.error}
            result={studio.result}
            onImportFile={studio.importTxtFile}
            onPaste={studio.pasteFromClipboard}
            onLoadSample={studio.loadSample}
            onGenerate={studio.generate}
          />
        </div>
        <div className="lg:col-span-4">
          <StudioVoiceSettings
            engine={studio.engine}
            onEngineChange={studio.setEngine}
            availableEngines={studio.availableEngines}
            language={studio.language}
            onLanguageChange={studio.setLanguage}
            languages={studio.languages}
            voice={studio.voice}
            onVoiceChange={studio.setVoice}
            voices={studio.kokoroVoicesForLang}
            voiceFilter={studio.voiceFilter}
            onVoiceFilterChange={studio.setVoiceFilter}
            speed={studio.speed}
            onSpeedChange={studio.setSpeed}
            speedMode={studio.speedMode}
            onSpeedModeChange={studio.setSpeedMode}
            maxAllowedSpeedMode={studio.maxAllowedSpeedMode}
            gender={studio.gender}
            onGenderChange={studio.setGender}
            age={studio.age}
            onAgeChange={studio.setAge}
            pitch={studio.pitch}
            onPitchChange={studio.setPitch}
            accent={studio.accent}
            onAccentChange={studio.setAccent}
            whisper={studio.whisper}
            onWhisperChange={studio.setWhisper}
            instruct={studio.instruct}
            onInstructChange={studio.setInstruct}
            onApplyPreset={studio.applyPreset}
          />
        </div>
      </div>

      <StudioRecentClips items={studio.history} />
    </div>
  );
}

export default function StudioPage() {
  return (
    <React.Suspense fallback={<PageLoadingSkeleton />}>
      <StudioContent />
    </React.Suspense>
  );
}
