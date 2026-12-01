'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Pause, Play } from 'lucide-react';
import type { Voice } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface VoiceCardProps {
  voice: Voice;
  isActivePlaying: boolean;
  onPreview: (voice: Voice) => void;
}

export function VoiceCard({
  voice,
  isActivePlaying,
  onPreview,
}: VoiceCardProps) {
  const displayName = voice.name
    ? voice.name.charAt(0).toUpperCase() + voice.name.slice(1)
    : voice.id;

  return (
    <Card
      className={cn(
        'flex flex-col justify-between border-border/80 bg-card/90 transition-all duration-200 hover:border-primary/40 hover:shadow-md',
        isActivePlaying &&
          'border-primary/60 bg-primary/8 shadow-md ring-1 ring-primary/25',
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{displayName}</CardTitle>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              {voice.id}
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-[10px] uppercase">
            {voice.languageCode}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-1.5 pb-3">
        <Badge variant="secondary" className="capitalize">
          {voice.gender}
        </Badge>
        <Badge variant="outline">{voice.accent}</Badge>
      </CardContent>
      <CardFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant={isActivePlaying ? 'default' : 'outline'}
          size="sm"
          className={cn(
            'flex-1',
            isActivePlaying && 'voiceone-gradient-cta border-0 font-semibold',
          )}
          onClick={() => onPreview(voice)}
        >
          {isActivePlaying ? (
            <>
              <Pause className="size-3.5" />
              Pause
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              Preview
            </>
          )}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          render={
            <Link
              href={`/studio?engine=kokoro&voice=${encodeURIComponent(voice.id)}&language=${encodeURIComponent(voice.languageCode)}`}
            />
          }
        >
          Use
          <ArrowRight className="size-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
}
