'use client';

import * as React from 'react';
import { Info, Sliders } from 'lucide-react';
import { useVoiceDesign } from '@/hooks/use-voice-design';
import { VoiceDesignControls } from '@/components/voice-design/VoiceDesignControls';
import { VoiceDesignScriptCard } from '@/components/voice-design/VoiceDesignScriptCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { MODEL_LABELS } from '@/lib/utils/format';

export default function VoiceDesignPage() {
  const vd = useVoiceDesign();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Custom Voices
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Voice Design
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Design a brand-new voice using structured attributes or a free-form prompt.
          </p>
        </div>
        <Badge variant={vd.omniAvailable ? 'default' : 'secondary'}>
          <Sliders className="size-3.5" />
          {vd.omniAvailable
            ? `${MODEL_LABELS.omnivoice} Ready`
            : `${MODEL_LABELS.omnivoice} Unavailable`}
        </Badge>
      </div>

      <Alert className="border-primary/20 bg-primary/5">
        <Info className="size-4 text-primary" />
        <AlertDescription>
          Voice Design uses the <strong>{MODEL_LABELS.omnivoice}</strong> engine (2 tokens per character, min 50 tokens) to synthesize custom vocal identities without reference audio.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <VoiceDesignControls
            mode={vd.mode}
            onModeChange={vd.setMode}
            gender={vd.gender}
            onGenderChange={vd.setGender}
            age={vd.age}
            onAgeChange={vd.setAge}
            pitch={vd.pitch}
            onPitchChange={vd.setPitch}
            accent={vd.accent}
            onAccentChange={vd.setAccent}
            whisper={vd.whisper}
            onWhisperChange={vd.setWhisper}
            instruct={vd.instruct}
            onInstructChange={vd.setInstruct}
            speed={vd.speed}
            onSpeedChange={vd.setSpeed}
            composedPreview={vd.composedPreview}
          />
        </div>
        <div className="lg:col-span-7">
          <VoiceDesignScriptCard
            languages={vd.languages}
            language={vd.language}
            onLanguageChange={vd.setLanguage}
            text={vd.text}
            onTextChange={vd.setText}
            maxChars={vd.maxChars}
            remainingTokens={vd.remainingTokens}
            costTokens={vd.costEstimate.tokens}
            isOverRequestLimit={vd.isOverRequestLimit}
            isOverMonthlyQuota={vd.isOverMonthlyQuota}
            omniAvailable={vd.omniAvailable}
            generating={vd.generating}
            error={vd.error}
            result={vd.result}
            composedPreview={vd.composedPreview}
            onGenerate={vd.generate}
          />
        </div>
      </div>
    </div>
  );
}
