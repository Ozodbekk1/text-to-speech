'use client';

import * as React from 'react';
import { FileAudio, Mic, Square, UploadCloud, X } from 'lucide-react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatAudioTime } from '@/lib/utils/format';

const MAX_RECORD_SECONDS = 30;
const METER_BARS = 12;

interface ReferenceAudioCardProps {
  file: File | null;
  previewUrl: string | null;
  dragActive: boolean;
  onDragActiveChange: (active: boolean) => void;
  refText: string;
  onRefTextChange: (val: string) => void;
  onAcceptFile: (file: File) => void;
  onClearFile: () => void;
}

function pickSupportedMimeType(): { mimeType?: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') return { ext: 'webm' };
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { ext: 'webm' };
}

export function ReferenceAudioCard({
  file,
  previewUrl,
  dragActive,
  onDragActiveChange,
  refText,
  onRefTextChange,
  onAcceptFile,
  onClearFile,
}: ReferenceAudioCardProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [sourceMode, setSourceMode] = React.useState<'upload' | 'record'>(
    'upload',
  );
  const [isRecording, setIsRecording] = React.useState(false);
  const [recordSec, setRecordSec] = React.useState(0);
  const [micError, setMicError] = React.useState<string | null>(null);
  const [levels, setLevels] = React.useState<number[]>(() =>
    Array(METER_BARS).fill(0.18),
  );

  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const timerRef = React.useRef<number | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);

  const cleanupRecordingResources = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLevels(Array(METER_BARS).fill(0.18));
  }, []);

  React.useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingResources();
    };
  }, [cleanupRecordingResources]);

  const stopRecording = React.useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = async () => {
    setMicError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const { mimeType, ext } = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blobType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        cleanupRecordingResources();
        setIsRecording(false);

        if (blob.size < 1024) {
          setMicError('Recording was too short. Please record at least 3 seconds.');
          return;
        }

        const stamp = new Date()
          .toISOString()
          .replace(/[-:T.]/g, '')
          .slice(0, 14);
        const recordedFile = new File(
          [blob],
          `recorded_voice_${stamp}.${ext}`,
          { type: blobType },
        );
        onAcceptFile(recordedFile);
      };

      // Live audio level meter
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tickMeter = () => {
          analyser.getByteFrequencyData(data);
          const next = Array.from({ length: METER_BARS }, (_, i) => {
            const val = data[i % data.length] / 255;
            return Math.max(0.16, Math.min(1, val * 1.35));
          });
          setLevels(next);
          rafRef.current = window.requestAnimationFrame(tickMeter);
        };
        rafRef.current = window.requestAnimationFrame(tickMeter);
      }

      recorder.start(250);
      setIsRecording(true);
      setRecordSec(0);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecordSec(elapsed);
        if (elapsed >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cleanupRecordingResources();
      setIsRecording(false);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setMicError(
          'Microphone permission denied. Please allow mic access in your browser.',
        );
      } else {
        setMicError('Could not access microphone. Check your audio input device.');
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>1. Reference Voice Sample</CardTitle>
            <CardDescription className="mt-1">
              Upload or record 3–15 seconds of clean speech (max 16 MB).
            </CardDescription>
          </div>
          {!file && (
            <Tabs
              value={sourceMode}
              onValueChange={(val) => {
                if (isRecording) stopRecording();
                setMicError(null);
                setSourceMode(val as 'upload' | 'record');
              }}
            >
              <TabsList className="h-8">
                <TabsTrigger value="upload" className="gap-1.5 text-xs">
                  <UploadCloud className="size-3.5" />
                  Upload
                </TabsTrigger>
                <TabsTrigger value="record" className="gap-1.5 text-xs">
                  <Mic className="size-3.5" />
                  Record
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".wav,.mp3,.ogg,.m4a,.webm,.aac,.flac,audio/*"
          className="hidden"
          onChange={(e) => {
            const incoming = e.target.files?.[0];
            if (incoming) onAcceptFile(incoming);
            e.target.value = '';
          }}
        />

        {!file ? (
          sourceMode === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                onDragActiveChange(true);
              }}
              onDragLeave={() => onDragActiveChange(false)}
              onDrop={(e) => {
                e.preventDefault();
                onDragActiveChange(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) onAcceptFile(dropped);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragActive
                  ? 'border-primary bg-accent/50'
                  : 'border-border hover:bg-muted/40'
              }`}
            >
              <UploadCloud className="mb-2 size-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                Drop reference audio here or click to browse
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                WAV, MP3, M4A, OGG, WEBM · Clean speech without background music works best
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-border/80 bg-muted/25 p-6 text-center">
              {isRecording ? (
                <>
                  <div className="inline-flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive">
                    <span className="size-2 animate-pulse rounded-full bg-destructive" />
                    <span className="font-mono tabular-nums">
                      Recording · {formatAudioTime(recordSec)} /{' '}
                      {formatAudioTime(MAX_RECORD_SECONDS)}
                    </span>
                  </div>

                  {/* Live mic level visualizer */}
                  <div
                    aria-hidden="true"
                    className="flex h-12 items-center justify-center gap-1.5"
                  >
                    {levels.map((lvl, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 rounded-full bg-gradient-to-t from-cyan-500 to-emerald-400 transition-[height] duration-75"
                        style={{ height: `${Math.round(lvl * 100)}%` }}
                      />
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={stopRecording}
                  >
                    <Square className="size-3.5 fill-current" />
                    Stop &amp; Use Recording
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex size-12 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
                    <Mic className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      Record your voice directly
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Speak clearly for 5–15 seconds in a quiet room (max 30s)
                    </p>
                  </div>
                  <Button
                    type="button"
                    className="voiceone-gradient-cta border-0 font-semibold"
                    onClick={startRecording}
                  >
                    <Mic className="size-4" />
                    Start Recording
                  </Button>
                </>
              )}

              {micError && (
                <p className="text-xs font-medium text-destructive">
                  {micError}
                </p>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileAudio className="size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  onClearFile();
                  if (inputRef.current) inputRef.current.value = '';
                }}
                aria-label="Remove reference file"
              >
                <X className="size-4" />
              </Button>
            </div>
            {previewUrl && (
              <audio controls src={previewUrl} className="w-full" />
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="vc-reftext">Reference Transcript (optional)</Label>
          <Input
            id="vc-reftext"
            value={refText}
            onChange={(e) => onRefTextChange(e.target.value)}
            placeholder="Exact words spoken in the sample (improves fidelity & speed)"
          />
          <p className="text-[11px] text-muted-foreground">
            Tip: entering the spoken words skips auto-transcription and makes cloning ~2x faster.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
