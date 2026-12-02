'use client';

import * as React from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const BARS = ['0s', '0.16s', '0.32s'];

interface GenerateActionButtonProps {
  isGenerating: boolean;
  disabled: boolean;
  label: string;
  generatingLabel?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
}

export function GenerateActionButton({
  isGenerating,
  disabled,
  label,
  generatingLabel = 'Generating...',
  onClick,
  type = 'button',
  className,
}: GenerateActionButtonProps) {
  return (
    <Button
      type={type}
      size="lg"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'voiceone-gradient-cta border-0 px-6 font-semibold transition-opacity',
        isGenerating && 'disabled:opacity-95 cursor-wait',
        className,
      )}
    >
      {isGenerating ? (
        <>
          <span
            aria-hidden="true"
            className="flex h-3.5 items-center gap-[3px]"
          >
            {BARS.map((delay, i) => (
              <span
                key={i}
                className="vf-mini-bar h-full w-[2.5px] rounded-full bg-[#02101a]"
                style={{ animationDelay: delay }}
              />
            ))}
          </span>
          <span>{generatingLabel}</span>
        </>
      ) : (
        <>
          <Sparkles aria-hidden="true" className="size-4" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}

interface GeneratingStatusInlineProps {
  elapsedMs: number;
}

export function GeneratingStatusInline({
  elapsedMs,
}: GeneratingStatusInlineProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-xs text-muted-foreground tabular-nums"
    >
      <span className="size-1.5 animate-pulse rounded-full bg-primary" />
      <span>Generating · {(elapsedMs / 1000).toFixed(1)}s</span>
    </span>
  );
}
