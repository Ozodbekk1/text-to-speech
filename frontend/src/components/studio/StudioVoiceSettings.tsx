'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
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
  TtsEngine,
  Voice,
} from '@/lib/api/api.types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
  voiceFilter,
  onVoiceFilterChange,
  speed,
  onSpeedChange,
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
  return (
    <Card>
      <CardHeader>
        <CardTitle>Voice &amp; Engine Settings</CardTitle>
        <CardDescription>
          Choose an engine, language, and vocal delivery style.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Synthesis Engine</Label>
          <Tabs
            value={engine}
            onValueChange={(val) => onEngineChange(val as TtsEngine)}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger
                value="kokoro"
                disabled={
                  availableEngines.length > 0 &&
                  !availableEngines.includes('kokoro')
                }
              >
                {MODEL_LABELS.kokoro} (3x)
              </TabsTrigger>
              <TabsTrigger
                value="omnivoice"
                disabled={
                  availableEngines.length > 0 &&
                  !availableEngines.includes('omnivoice')
                }
              >
                {MODEL_LABELS.omnivoice} (5x)
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="studio-lang">Language</Label>
          <Select
            value={language}
            onValueChange={(val) => {
              if (val) onLanguageChange(val);
            }}
          >
            <SelectTrigger id="studio-lang" className="w-full">
              <SelectValue placeholder="Select language" />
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

        {engine === 'kokoro' ? (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="studio-voice-search">Filter Voices</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="studio-voice-search"
                  value={voiceFilter}
                  onChange={(e) => onVoiceFilterChange(e.target.value)}
                  placeholder="Search voice or accent..."
                  className="pl-8"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="studio-voice">Voice Preset</Label>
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
                      {v.name} · {v.accent} ({v.gender})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Quick Presets</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {OMNI_PRESETS.map((p) => (
                  <Button
                    key={p.label}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onApplyPreset(p)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="omni-gender">Gender</Label>
                <Select
                  value={gender}
                  onValueChange={(val) => {
                    if (val === 'female' || val === 'male') onGenderChange(val);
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
              <div className="space-y-1.5">
                <Label htmlFor="omni-age">Age</Label>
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
                      <SelectItem key={opt} value={opt} className="capitalize">
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="omni-pitch">Pitch</Label>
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
                    <SelectItem key={opt} value={opt} className="capitalize">
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="omni-accent">Accent (optional)</Label>
              <Input
                id="omni-accent"
                value={accent}
                onChange={(e) => onAccentChange(e.target.value)}
                placeholder="e.g. british accent"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-2.5">
              <Label htmlFor="omni-whisper" className="cursor-pointer">
                Whisper delivery
              </Label>
              <Switch
                id="omni-whisper"
                checked={whisper}
                onCheckedChange={onWhisperChange}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="omni-instruct">Custom Prompt (overrides above)</Label>
              <Textarea
                id="omni-instruct"
                value={instruct}
                onChange={(e) => onInstructChange(e.target.value)}
                placeholder="Optional free-form vocal direction..."
                className="min-h-[72px]"
              />
            </div>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <Label>Speaking Speed</Label>
            <span className="font-mono font-medium">{speed.toFixed(2)}x</span>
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
      </CardContent>
    </Card>
  );
}
