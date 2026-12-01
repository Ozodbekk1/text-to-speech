'use client';

import * as React from 'react';
import {
  DESIGN_ACCENT_PRESETS,
  DESIGN_AGES,
  DESIGN_PITCHES,
} from '@/hooks/use-voice-design';
import type { OmniVoiceAge, OmniVoicePitch } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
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
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

interface VoiceDesignControlsProps {
  mode: 'structured' | 'prompt';
  onModeChange: (m: 'structured' | 'prompt') => void;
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
  speed: number;
  onSpeedChange: (s: number) => void;
  composedPreview: string;
}

export function VoiceDesignControls({
  mode,
  onModeChange,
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
  speed,
  onSpeedChange,
  composedPreview,
}: VoiceDesignControlsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Speaker Identity</CardTitle>
        <CardDescription>
          Choose structured voice sliders or write a free-form natural prompt.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs
          value={mode}
          onValueChange={(val) => onModeChange(val as 'structured' | 'prompt')}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="structured">Structured</TabsTrigger>
            <TabsTrigger value="prompt">Prompt Mode</TabsTrigger>
          </TabsList>

          <TabsContent value="structured" className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="vd-gender">Gender</Label>
                <Select
                  value={gender}
                  onValueChange={(v) => {
                    if (v === 'female' || v === 'male') onGenderChange(v);
                  }}
                >
                  <SelectTrigger id="vd-gender" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vd-age">Age</Label>
                <Select
                  value={age}
                  onValueChange={(v) => {
                    if (v) onAgeChange(v as OmniVoiceAge);
                  }}
                >
                  <SelectTrigger id="vd-age" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGN_AGES.map((opt) => (
                      <SelectItem key={opt} value={opt} className="capitalize">
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="vd-pitch">Pitch</Label>
                <Select
                  value={pitch}
                  onValueChange={(v) => {
                    if (v) onPitchChange(v as OmniVoicePitch);
                  }}
                >
                  <SelectTrigger id="vd-pitch" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGN_PITCHES.map((opt) => (
                      <SelectItem key={opt} value={opt} className="capitalize">
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vd-accent">Accent</Label>
                <Select
                  value={accent}
                  onValueChange={(v) => {
                    if (v) onAccentChange(v);
                  }}
                >
                  <SelectTrigger id="vd-accent" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGN_ACCENT_PRESETS.map((opt) => (
                      <SelectItem key={opt} value={opt} className="capitalize">
                        {opt === 'none' ? 'Neutral / Auto' : opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="vd-whisper" className="cursor-pointer">
                  Whisper style
                </Label>
                <p className="text-xs text-muted-foreground">
                  Soft, intimate breathy delivery
                </p>
              </div>
              <Switch
                id="vd-whisper"
                checked={whisper}
                onCheckedChange={onWhisperChange}
              />
            </div>
          </TabsContent>

          <TabsContent value="prompt" className="mt-4 space-y-2">
            <Label htmlFor="vd-instruct">Voice Description Prompt</Label>
            <Textarea
              id="vd-instruct"
              value={instruct}
              onChange={(e) => onInstructChange(e.target.value)}
              placeholder="e.g. female, young adult, warm moderate pitch, british accent"
              className="min-h-[110px]"
            />
          </TabsContent>
        </Tabs>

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

        <div className="rounded-lg border bg-muted/40 p-3 text-xs">
          <p className="text-muted-foreground">Active Voice Profile</p>
          <Badge variant="secondary" className="mt-1.5 font-normal">
            {composedPreview}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
