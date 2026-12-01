'use client';

import * as React from 'react';
import { Download, Pause, Play, Trash2 } from 'lucide-react';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { resolveAudioProxyUrl } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface AudioClipRowProps {
  id: string;
  src: string;
  filename: string;
  title: string;
  meta: React.ReactNode;
  onDelete?: () => void;
  className?: string;
}

export function AudioClipRow({
  id,
  src,
  filename,
  title,
  meta,
  onDelete,
  className,
}: AudioClipRowProps) {
  const { track, isPlaying, playTrack, togglePlayPause } = useAudioDock();
  const isCurrent = track?.id === id;
  const activePlaying = isCurrent && isPlaying;
  const resolved = resolveAudioProxyUrl(src);

  const handleToggle = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack({
        id,
        src,
        filename,
        title,
        subtitle: filename,
      });
    }
  };

  return (
    <Card
      className={cn(
        'flex flex-row items-center gap-3.5 border-border/80 bg-card/90 p-3.5 transition-all duration-200 hover:border-primary/35',
        isCurrent && 'border-primary/50 bg-primary/8 shadow-sm',
        className,
      )}
    >
      <Button
        type="button"
        variant={isCurrent ? 'default' : 'secondary'}
        size="icon"
        className={cn(
          'size-10 shrink-0 rounded-full transition-transform hover:scale-105 active:scale-95',
          isCurrent && 'voiceone-gradient-cta border-0',
        )}
        onClick={handleToggle}
        aria-label={activePlaying ? `Pause ${title}` : `Play ${title}`}
      >
        {activePlaying ? (
          <Pause className="size-4" />
        ) : (
          <Play className="size-4 translate-x-0.5" />
        )}
      </Button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {meta}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          render={
            <a
              href={resolved}
              download={filename}
              aria-label={`Download ${filename}`}
            />
          }
        >
          <Download className="size-3.5" />
          <span className="hidden sm:inline">WAV</span>
        </Button>
        {onDelete && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onDelete}
            aria-label="Delete clip"
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </Button>
        )}
      </div>
    </Card>
  );
}
