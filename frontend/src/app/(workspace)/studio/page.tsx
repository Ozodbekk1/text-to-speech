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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Speech Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Natural auto-emotion speech from any text.
          </p>
        </div>
        <Badge variant={studio.health?.ready ? 'secondary' : 'outline'}>
          {studio.health?.ready
            ? formatEngineList(studio.health.engines, ' + ')
            : 'Warming up...'}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <StudioEditorCard
            text={studio.text}
            onTextChange={studio.setText}
            engine={studio.engine}
            emotion={studio.emotion}
            autoEmotion={studio.autoEmotion}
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
            onLoadExpressiveSample={studio.loadExpressiveSample}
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
            emotion={studio.emotion}
            onEmotionChange={studio.setEmotion}
            autoEmotion={studio.autoEmotion}
            onAutoEmotionChange={studio.setAutoEmotion}
            emotionIntensity={studio.emotionIntensity}
            onEmotionIntensityChange={studio.setEmotionIntensity}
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
