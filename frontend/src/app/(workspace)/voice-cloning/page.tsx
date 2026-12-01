'use client';

import * as React from 'react';
import { Mic } from 'lucide-react';
import { useVoiceCloning } from '@/hooks/use-voice-cloning';
import { ReferenceAudioCard } from '@/components/voice-cloning/ReferenceAudioCard';
import { CloneScriptCard } from '@/components/voice-cloning/CloneScriptCard';
import { Badge } from '@/components/ui/badge';
import { MODEL_LABELS } from '@/lib/utils/format';

export default function VoiceCloningPage() {
  const vc = useVoiceCloning();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Reference Audio
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Voice Cloning
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a short recording of a permitted voice and synthesize new speech in that tone.
          </p>
        </div>
        <Badge variant={vc.omniAvailable ? 'default' : 'secondary'}>
          <Mic className="size-3.5" />
          {vc.omniAvailable
            ? `${MODEL_LABELS.omnivoice} Ready`
            : `${MODEL_LABELS.omnivoice} Unavailable`}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ReferenceAudioCard
            file={vc.file}
            previewUrl={vc.previewUrl}
            dragActive={vc.dragActive}
            onDragActiveChange={vc.setDragActive}
            refText={vc.refText}
            onRefTextChange={vc.setRefText}
            onAcceptFile={vc.acceptFile}
            onClearFile={vc.clearFile}
          />
        </div>
        <div className="lg:col-span-7">
          <CloneScriptCard
            languages={vc.languages}
            language={vc.language}
            onLanguageChange={vc.setLanguage}
            targetText={vc.targetText}
            onTargetTextChange={vc.setTargetText}
            consent={vc.consent}
            onConsentChange={vc.setConsent}
            hasFile={Boolean(vc.file)}
            maxChars={vc.maxChars}
            remainingTokens={vc.remainingTokens}
            costTokens={vc.costEstimate.tokens}
            isOverRequestLimit={vc.isOverRequestLimit}
            isOverMonthlyQuota={vc.isOverMonthlyQuota}
            omniAvailable={vc.omniAvailable}
            generating={vc.generating}
            error={vc.error}
            result={vc.result}
            onGenerate={vc.generate}
          />
        </div>
      </div>
    </div>
  );
}
