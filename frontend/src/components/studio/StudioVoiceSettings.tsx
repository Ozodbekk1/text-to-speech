'use client';

import * as React from 'react';
import { ChevronDown, Lock, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  AGE_OPTIONS,
  OMNI_PRESETS,
  PITCH_OPTIONS,
  type OmniPreset,
} from '@/hooks/use-tts-studio';
import type {
  Language,
  OmniVoiceAge,
  OmniVoicePitch,
  SpeedMode,
  TtsEmotion,
  TtsEngine,
  Voice,
} from '@/lib/api/api.types';
import { EMOTION_OPTIONS } from '@/lib/utils/emotion-preview';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { MODEL_LABELS } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

interface StudioVoiceSettingsProps {
  engine: TtsEngine;
  onEngineChange: (engine: TtsEngine) => void;
  availableEngines: string[];
  language: string;
  onLanguageChange: (lang: string) => void;
  languages: Language[];
  voice: string;
  onVoiceChange: (voice: string) => void;
  voices: Voice[];
  voiceFilter: string;
  onVoiceFilterChange: (q: string) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  speedMode: SpeedMode;
  onSpeedModeChange: (mode: SpeedMode) => void;
  maxAllowedSpeedMode: SpeedMode;
  emotion: TtsEmotion;
  onEmotionChange: (emo: TtsEmotion) => void;
  autoEmotion: boolean;
  onAutoEmotionChange: (auto: boolean) => void;
  emotionIntensity: number;
  onEmotionIntensityChange: (val: number) => void;
  gender: 'female' | 'male';
  onGenderChange: (g: 'female' | 'male') => void;
  age: OmniVoiceAge;
  onAgeChange: (a: OmniVoiceAge) => void;
  pitch: OmniVoicePitch;
  onPitchChange: (p: OmniVoicePitch) => void;
  accent: string;
  onAccentChange: (acc: string) => void;
  whisper: boolean;
  onWhisperChange: (w: boolean) => void;
  instruct: string;
  onInstructChange: (i: string) => void;
  onApplyPreset: (preset: OmniPreset) => void;
}

export function StudioVoiceSettings({
  engine,
  onEngineChange,
  availableEngines,
  language,
  onLanguageChange,
  languages,
  voice,
  onVoiceChange,
  voices,
  speed,
  onSpeedChange,
  speedMode,
  onSpeedModeChange,
  maxAllowedSpeedMode,
  emotion,
  onEmotionChange,
  autoEmotion,
  onAutoEmotionChange,
  emotionIntensity,
  onEmotionIntensityChange,
  gender,
  onGenderChange,
  age,
  onAgeChange,
  pitch,
  onPitchChange,
  accent,
  onAccentChange,
  whisper,
  onWhisperChange,
  instruct,
  onInstructChange,
  onApplyPreset,
}: StudioVoiceSettingsProps) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  const activePresetLabel = React.useMemo(() => {
    if (instruct.trim()) return null;
    const match = OMNI_PRESETS.find(
      (p) =>
        p.gender === gender &&
        p.age === age &&
        p.pitch === pitch &&
        p.whisper === whisper,
    );
    return match?.label ?? null;
  }, [gender, age, pitch, whisper, instruct]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Voice Settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 1. Model */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Model</Label>
          <Tabs
            value={engine}
            onValueChange={(val) => onEngineChange(val as TtsEngine)}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger
                value="omnivoice"
                disabled={
                  availableEngines.length > 0 &&
                  !availableEngines.includes('omnivoice')
                }
              >
                {MODEL_LABELS.omnivoice}
              </TabsTrigger>
              <TabsTrigger
                value="kokoro"
                disabled={
                  availableEngines.length > 0 &&
                  !availableEngines.includes('kokoro')
                }
              >
                {MODEL_LABELS.kokoro}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* 2. Language */}
        <div className="space-y-1.5">
          <Label htmlFor="studio-lang" className="text-xs text-muted-foreground">
            Language
          </Label>
          <Select
            value={language}
            onValueChange={(val) => {
              if (val) onLanguageChange(val);
            }}
          >
            <SelectTrigger id="studio-lang" className="w-full">
              <SelectValue placeholder="Auto-detect" />
            </SelectTrigger>
            <SelectContent>
              {languages.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 3. Voice */}
        {engine === 'kokoro' ? (
          <div className="space-y-1.5">
            <Label htmlFor="studio-voice" className="text-xs text-muted-foreground">
              Voice
            </Label>
            <Select
              value={voice}
              onValueChange={(val) => {
                if (val) onVoiceChange(val);
              }}
            >
              <SelectTrigger id="studio-voice" className="w-full">
                <SelectValue placeholder="Choose a voice" />
              </SelectTrigger>
              <SelectContent>
                {voices.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} · {v.accent}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Voice Style</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {OMNI_PRESETS.map((p) => {
                const isSelected = activePresetLabel === p.label;
                return (
                  <Button
                    key={p.label}
                    type="button"
                    variant={isSelected ? 'secondary' : 'outline'}
                    size="sm"
                    className={cn(
                      'justify-start text-xs',
                      isSelected &&
                        'border-primary/40 bg-primary/12 text-primary hover:bg-primary/18',
                    )}
                    onClick={() => onApplyPreset(p)}
                  >
                    {p.label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Auto-Emotion toggle */}
        <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
          <Label
            htmlFor="studio-auto-emotion"
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium"
          >
            <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
            Auto-Emotion Speech
          </Label>
          <Switch
            id="studio-auto-emotion"
            checked={autoEmotion}
            onCheckedChange={(checked) => {
              onAutoEmotionChange(checked);
              if (checked) onEmotionChange('auto');
            }}
          />
        </div>

        {/* 5. Speaking Speed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <Label className="text-muted-foreground">Speed</Label>
            <span className="font-mono font-medium tabular-nums">
              {speed.toFixed(2)}x
            </span>
          </div>
          <Slider
            min={0.5}
            max={2.0}
            step={0.05}
            value={[speed]}
            onValueChange={(val) => {
              const next = Array.isArray(val) ? val[0] : val;
              if (typeof next === 'number') onSpeedChange(next);
            }}
            aria-label="Speaking speed"
          />
        </div>

        {/* Collapsible Advanced Controls */}
        <div className="border-t pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className="flex w-full items-center justify-between rounded-md py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="size-3.5" />
              Advanced Controls
            </span>
            <ChevronDown
              className={cn(
                'size-3.5 transition-transform duration-150',
                showAdvanced && 'rotate-180',
              )}
            />
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-3.5 border-t pt-3">
              {/* Manual Emotion Override */}
              <div className="space-y-1.5">
                <Label htmlFor="studio-emotion" className="text-xs">
                  Emotion Override
                </Label>
                <Select
                  value={emotion}
                  onValueChange={(val) => {
                    if (val) onEmotionChange(val as TtsEmotion);
                  }}
                >
                  <SelectTrigger id="studio-emotion" className="w-full">
                    <SelectValue placeholder="Auto-Detect" />
                  </SelectTrigger>
                  <SelectContent>
                    {EMOTION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Expressive Intensity */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Label>Emotion Intensity</Label>
                  <span className="font-mono tabular-nums">
                    {Math.round(emotionIntensity * 100)}%
                  </span>
                </div>
                <Slider
                  min={0}
                  max={1}
                  step={0.05}
                  value={[emotionIntensity]}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? val[0] : val;
                    if (typeof next === 'number') onEmotionIntensityChange(next);
                  }}
                  aria-label="Emotion intensity"
                />
              </div>

              {/* OmniVoice fine-tuning */}
              {engine === 'omnivoice' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="omni-gender" className="text-xs">
                        Gender
                      </Label>
                      <Select
                        value={gender}
                        onValueChange={(val) => {
                          if (val === 'female' || val === 'male')
                            onGenderChange(val);
                        }}
                      >
                        <SelectTrigger id="omni-gender" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="male">Male</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="omni-age" className="text-xs">
                        Age
                      </Label>
                      <Select
                        value={age}
                        onValueChange={(val) => {
                          if (val) onAgeChange(val as OmniVoiceAge);
                        }}
                      >
                        <SelectTrigger id="omni-age" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AGE_OPTIONS.map((opt) => (
                            <SelectItem
                              key={opt}
                              value={opt}
                              className="capitalize"
                            >
                              {opt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="omni-pitch" className="text-xs">
                      Pitch
                    </Label>
                    <Select
                      value={pitch}
                      onValueChange={(val) => {
                        if (val) onPitchChange(val as OmniVoicePitch);
                      }}
                    >
                      <SelectTrigger id="omni-pitch" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PITCH_OPTIONS.map((opt) => (
                          <SelectItem
                            key={opt}
                            value={opt}
                            className="capitalize"
                          >
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="omni-accent" className="text-xs">
                      Accent
                    </Label>
                    <Input
                      id="omni-accent"
                      value={accent}
                      onChange={(e) => onAccentChange(e.target.value)}
                      placeholder="e.g. british accent"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <Label htmlFor="omni-whisper" className="cursor-pointer text-xs">
                      Whisper delivery
                    </Label>
                    <Switch
                      id="omni-whisper"
                      checked={whisper}
                      onCheckedChange={onWhisperChange}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="omni-instruct" className="text-xs">
                      Custom Prompt
                    </Label>
                    <Textarea
                      id="omni-instruct"
                      value={instruct}
                      onChange={(e) => onInstructChange(e.target.value)}
                      placeholder="Optional vocal direction..."
                      className="min-h-[64px] text-xs"
                    />
                  </div>
                </>
              )}

              {/* Generation Speed Tier */}
              <div className="space-y-1.5">
                <Label className="text-xs">Generation Queue</Label>
                <Tabs
                  value={speedMode}
                  onValueChange={(val) => onSpeedModeChange(val as SpeedMode)}
                >
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="standard" className="text-xs">
                      Standard
                    </TabsTrigger>
                    <TabsTrigger
                      value="fast"
                      disabled={maxAllowedSpeedMode === 'standard'}
                      className="gap-1 text-xs"
                    >
                      {maxAllowedSpeedMode === 'standard' && (
                        <Lock className="size-3 opacity-70" />
                      )}
                      Fast
                    </TabsTrigger>
                    <TabsTrigger
                      value="turbo"
                      disabled={maxAllowedSpeedMode !== 'turbo'}
                      className="gap-1 text-xs"
                    >
                      {maxAllowedSpeedMode !== 'turbo' && (
                        <Lock className="size-3 opacity-70" />
                      )}
                      Turbo
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
