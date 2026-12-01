'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import {
  Download,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { resolveAudioProxyUrl } from '@/lib/api/client';
import { formatAudioTime } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

export interface WaveformPlayerProps {
  src: string;
  filename?: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  autoPlayTrigger?: number;
  className?: string;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function WaveformPlayer({
  src,
  filename = 'voiceone-speech.wav',
  title,
  subtitle,
  compact = false,
  autoPlayTrigger,
  className,
}: WaveformPlayerProps) {
  const { resolvedTheme } = useTheme();
  const resolvedSrc = React.useMemo(() => resolveAudioProxyUrl(src), [src]);
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [volume, setVolume] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [playbackRate, setPlaybackRate] = React.useState(1);
  const [peaksState, setPeaksState] = React.useState<{
    src: string;
    peaks: number[];
  }>({ src: '', peaks: [] });
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const peaks = React.useMemo(
    () => (peaksState.src === resolvedSrc ? peaksState.peaks : []),
    [peaksState, resolvedSrc],
  );

  React.useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setLoadError(null);
  }, [resolvedSrc]);

  React.useEffect(() => {
    if (!autoPlayTrigger) return;
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    const timer = window.setTimeout(() => {
      el.play().catch(() => {});
    }, 60);
    return () => window.clearTimeout(timer);
  }, [autoPlayTrigger, resolvedSrc]);

  React.useEffect(() => {
    let cancelled = false;
    if (!resolvedSrc) return;

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(resolvedSrc, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuf = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        await ctx.close();

        const channelData = decoded.getChannelData(0);
        const barCount = compact ? 52 : 84;
        const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
        const computed: number[] = [];
        let maxPeak = 0.01;

        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          const start = i * blockSize;
          const end = Math.min(channelData.length, start + blockSize);
          for (let j = start; j < end; j++) {
            const abs = Math.abs(channelData[j]);
            if (abs > sum) sum = abs;
          }
          computed.push(sum);
          if (sum > maxPeak) maxPeak = sum;
        }

        if (!cancelled) {
          setPeaksState({
            src: resolvedSrc,
            peaks: computed.map((p) => Math.max(0.08, p / maxPeak)),
          });
          if (decoded.duration > 0) {
            setDuration(decoded.duration);
          }
        }
      } catch (err) {
        if (
          !cancelled &&
          !(err instanceof DOMException && err.name === 'AbortError')
        ) {
          setPeaksState({
            src: resolvedSrc,
            peaks: Array.from({ length: compact ? 52 : 84 }, (_, idx) =>
              0.2 + 0.55 * Math.abs(Math.sin(idx * 0.45)),
            ),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [resolvedSrc, compact]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barGap = 2.5;
    const barWidth = Math.max(2, (width - barGap * (peaks.length - 1)) / peaks.length);
    const isDark =
      resolvedTheme === 'dark' ||
      document.documentElement.classList.contains('dark');

    const playedGrad = ctx.createLinearGradient(0, 0, width, 0);
    if (isDark) {
      playedGrad.addColorStop(0, '#22d3ee');
      playedGrad.addColorStop(1, '#34d399');
    } else {
      playedGrad.addColorStop(0, '#0284c7');
      playedGrad.addColorStop(1, '#10b981');
    }

    peaks.forEach((amp, idx) => {
      const x = idx * (barWidth + barGap);
      const barHeight = Math.max(4, amp * (height - 6));
      const y = (height - barHeight) / 2;
      const ratio = idx / peaks.length;

      ctx.fillStyle =
        ratio <= progress
          ? playedGrad
          : isDark
            ? 'rgba(148, 163, 184, 0.26)'
            : 'rgba(100, 116, 139, 0.25)';

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 999);
      ctx.fill();
    });
  }, [peaks, currentTime, duration, resolvedTheme]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    setLoadError(null);
    if (el.paused) {
      try {
        await el.play();
      } catch {
        setLoadError('Unable to play audio.');
      }
    } else {
      el.pause();
    }
  };

  const skipBy = (delta: number) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const next = Math.min(duration, Math.max(0, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const el = audioRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    setMuted(val === 0);
    if (audioRef.current) {
      audioRef.current.volume = val;
      audioRef.current.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) {
      audioRef.current.muted = next;
    }
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  return (
    <Card
      className={cn(
        'border-primary/20 bg-card/90 backdrop-blur-sm shadow-sm transition-colors hover:border-primary/35',
        className,
      )}
    >
      <CardContent className={cn('space-y-3', compact ? 'p-3.5' : 'p-4')}>
        <audio
          ref={audioRef}
          src={resolvedSrc}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onError={() => setLoadError('Audio file could not be loaded.')}
        />

        {(title || subtitle) && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {title && (
                <p className="truncate text-sm font-semibold text-foreground">
                  {title}
                </p>
              )}
              {subtitle && (
                <p className="truncate text-xs text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 border-primary/25 hover:border-primary/50"
              render={<a href={resolvedSrc} download={filename} />}
            >
              <Download className="size-3.5 text-primary" />
              WAV
            </Button>
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-1">
            {!compact && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => skipBy(-5)}
                aria-label="Rewind 5 seconds"
                title="Back 5s"
                className="hidden rounded-full sm:inline-flex"
              >
                <RotateCcw className="size-3.5" />
              </Button>
            )}
            <Button
              type="button"
              size="icon-lg"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className="voiceone-gradient-cta size-11 shrink-0 rounded-full border-0 transition-transform hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="size-4" />
              ) : (
                <Play className="size-4 translate-x-0.5" />
              )}
            </Button>
            {!compact && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => skipBy(5)}
                aria-label="Forward 5 seconds"
                title="Forward 5s"
                className="hidden rounded-full sm:inline-flex"
              >
                <RotateCw className="size-3.5" />
              </Button>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <canvas
              ref={canvasRef}
              onClick={handleSeek}
              role="slider"
              aria-label="Audio playback timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') skipBy(5);
                else if (e.key === 'ArrowLeft') skipBy(-5);
              }}
              className={cn(
                'w-full cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                compact ? 'h-9' : 'h-12',
              )}
            />
            <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
              <span>{formatAudioTime(currentTime)}</span>
              <span>{formatAudioTime(duration)}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={cycleSpeed}
              title="Playback speed"
              className="min-w-[2.5rem] font-mono"
            >
              {playbackRate}x
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="hidden sm:inline-flex"
            >
              {muted || volume === 0 ? (
                <VolumeX className="size-4" />
              ) : (
                <Volume2 className="size-4" />
              )}
            </Button>

            <div className="hidden w-16 sm:block">
              <Slider
                aria-label="Volume"
                min={0}
                max={1}
                step={0.05}
                value={[muted ? 0 : volume]}
                onValueChange={(val) => {
                  const next = Array.isArray(val) ? val[0] : val;
                  if (typeof next === 'number') handleVolumeChange(next);
                }}
              />
            </div>

            {!title && !subtitle && (
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Download WAV"
                className="border-primary/25 text-primary hover:border-primary/50"
                render={<a href={resolvedSrc} download={filename} />}
              >
                <Download className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {loadError && (
          <Alert variant="destructive" className="py-2">
            <AlertDescription className="text-xs">{loadError}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
