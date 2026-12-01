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
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { resolveAudioProxyUrl } from '@/lib/api/client';
import { formatAudioTime } from '@/lib/utils/format';

export interface DockTrack {
  id: string;
  src: string;
  filename: string;
  title: string;
  subtitle?: string;
}

interface AudioDockContextValue {
  track: DockTrack | null;
  isPlaying: boolean;
  playTrack: (track: DockTrack) => void;
  togglePlayPause: () => void;
  closeDock: () => void;
}

const AudioDockContext = React.createContext<AudioDockContextValue | null>(null);

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function AudioDockProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [track, setTrack] = React.useState<DockTrack | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [volume, setVolume] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [rate, setRate] = React.useState(1);
  const [peaksState, setPeaksState] = React.useState<{
    src: string;
    peaks: number[];
  }>({ src: '', peaks: [] });

  const audioRef = React.useRef<HTMLAudioElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const resolvedSrc = React.useMemo(
    () => (track ? resolveAudioProxyUrl(track.src) : ''),
    [track],
  );
  const peaks = React.useMemo(
    () => (peaksState.src === resolvedSrc ? peaksState.peaks : []),
    [peaksState, resolvedSrc],
  );

  React.useEffect(() => {
    let cancelled = false;
    if (!resolvedSrc) return;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(resolvedSrc, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        await ctx.close();

        const data = decoded.getChannelData(0);
        const count = 72;
        const block = Math.max(1, Math.floor(data.length / count));
        const raw: number[] = [];
        let max = 0.01;
        for (let i = 0; i < count; i++) {
          let peak = 0;
          const start = i * block;
          const end = Math.min(data.length, start + block);
          for (let j = start; j < end; j++) {
            const v = Math.abs(data[j]);
            if (v > peak) peak = v;
          }
          raw.push(peak);
          if (peak > max) max = peak;
        }
        if (!cancelled) {
          setPeaksState({
            src: resolvedSrc,
            peaks: raw.map((p) => Math.max(0.1, p / max)),
          });
          if (decoded.duration > 0) setDuration(decoded.duration);
        }
      } catch (err) {
        if (
          !cancelled &&
          !(err instanceof DOMException && err.name === 'AbortError')
        ) {
          setPeaksState({
            src: resolvedSrc,
            peaks: Array.from({ length: 72 }, (_, idx) =>
              0.2 + 0.55 * Math.abs(Math.sin(idx * 0.4)),
            ),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [resolvedSrc]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const gap = 2;
    const barW = Math.max(2, (width - gap * (peaks.length - 1)) / peaks.length);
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

    peaks.forEach((amp, i) => {
      const x = i * (barW + gap);
      const h = Math.max(3, amp * (height - 4));
      const y = (height - h) / 2;
      ctx.fillStyle =
        i / peaks.length <= progress
          ? playedGrad
          : isDark
            ? 'rgba(148, 163, 184, 0.26)'
            : 'rgba(100, 116, 139, 0.25)';
      ctx.beginPath();
      ctx.roundRect(x, y, barW, h, 999);
      ctx.fill();
    });
  }, [peaks, currentTime, duration, resolvedTheme]);

  const playTrack = React.useCallback((next: DockTrack) => {
    setTrack(next);
    setCurrentTime(0);
    setTimeout(() => {
      const el = audioRef.current;
      if (el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
    }, 30);
  }, []);

  const togglePlayPause = React.useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const closeDock = React.useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setTrack(null);
  }, []);

  const skip = (delta: number) => {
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

  const cycleRate = () => {
    const next = SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length];
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const value = React.useMemo(
    () => ({ track, isPlaying, playTrack, togglePlayPause, closeDock }),
    [track, isPlaying, playTrack, togglePlayPause, closeDock],
  );

  return (
    <AudioDockContext.Provider value={value}>
      {children}

      {track && (
        <div
          role="region"
          aria-label="Global audio player"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-primary/25 bg-card/95 px-4 py-2.5 shadow-2xl backdrop-blur-xl"
        >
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
          />

          <div className="mx-auto flex max-w-7xl items-center gap-3 sm:gap-5">
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => skip(-5)}
                aria-label="Rewind 5 seconds"
                className="hidden rounded-full sm:inline-flex"
              >
                <RotateCcw className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="voiceone-gradient-cta size-10 rounded-full border-0 transition-transform hover:scale-105 active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="size-4" />
                ) : (
                  <Play className="size-4 translate-x-0.5" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => skip(5)}
                aria-label="Forward 5 seconds"
                className="hidden rounded-full sm:inline-flex"
              >
                <RotateCw className="size-3.5" />
              </Button>
            </div>

            <div className="hidden w-48 shrink-0 md:block">
              <p className="truncate text-xs font-semibold text-foreground">
                {track.title}
              </p>
              {track.subtitle && (
                <p className="truncate text-[11px] text-muted-foreground">
                  {track.subtitle}
                </p>
              )}
            </div>

            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="font-mono text-[11px] text-muted-foreground">
                {formatAudioTime(currentTime)}
              </span>
              <canvas
                ref={canvasRef}
                onClick={handleSeek}
                role="slider"
                aria-label="Global audio scrubber"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') skip(5);
                  else if (e.key === 'ArrowLeft') skip(-5);
                }}
                className="h-8 flex-1 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="font-mono text-[11px] text-muted-foreground">
                {formatAudioTime(duration)}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={cycleRate}
                className="min-w-[2.5rem] font-mono"
              >
                {rate}x
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (audioRef.current) audioRef.current.muted = next;
                }}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="hidden sm:inline-flex"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="size-4" />
                ) : (
                  <Volume2 className="size-4" />
                )}
              </Button>
              <div className="hidden w-16 lg:block">
                <Slider
                  aria-label="Dock volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={[muted ? 0 : volume]}
                  onValueChange={(val) => {
                    const v = Array.isArray(val) ? val[0] : val;
                    if (typeof v !== 'number') return;
                    setVolume(v);
                    setMuted(v === 0);
                    if (audioRef.current) {
                      audioRef.current.volume = v;
                      audioRef.current.muted = v === 0;
                    }
                  }}
                />
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Download WAV"
                className="border-primary/25 text-primary hover:border-primary/50"
                render={<a href={resolvedSrc} download={track.filename} />}
              >
                <Download className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={closeDock}
                aria-label="Close audio player"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </AudioDockContext.Provider>
  );
}

export function useAudioDock() {
  const ctx = React.useContext(AudioDockContext);
  if (!ctx) throw new Error('useAudioDock must be used inside AudioDockProvider');
  return ctx;
}
