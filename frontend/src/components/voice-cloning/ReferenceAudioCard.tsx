'use client';

import * as React from 'react';
import { FileAudio, UploadCloud, X } from 'lucide-react';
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>1. Reference Voice Sample</CardTitle>
        <CardDescription>
          Upload 3–15 seconds of clean speech (WAV, MP3, OGG, M4A, WEBM · max 16 MB).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".wav,.mp3,.ogg,.m4a,.webm,audio/*"
          className="hidden"
          onChange={(e) => {
            const incoming = e.target.files?.[0];
            if (incoming) onAcceptFile(incoming);
          }}
        />

        {!file ? (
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
              Clean single-speaker audio without background music works best
            </p>
          </div>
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
            placeholder="Exact words spoken in the uploaded sample (improves fidelity)"
          />
        </div>
      </CardContent>
    </Card>
  );
}
