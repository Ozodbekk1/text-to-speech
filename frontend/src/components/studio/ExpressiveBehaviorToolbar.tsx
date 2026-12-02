'use client';

import * as React from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { TtsEmotion } from '@/lib/api/api.types';
import {
  BEHAVIOR_CHIPS,
  previewDetectedEmotion,
  type ExpressiveSample,
} from '@/lib/utils/emotion-preview';
import { formatEmotionLabel } from '@/lib/utils/format';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ExpressiveBehaviorToolbarProps {
  textareaId: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  text: string;
  onTextChange: (next: string) => void;
  emotion?: TtsEmotion;
  autoEmotion?: boolean;
  resolvedEmotion?: string;
  appliedTags?: string[];
  onLoadExpressiveSample?: (sample: ExpressiveSample) => void;
}

export function ExpressiveBehaviorToolbar({
  textareaId,
  textareaRef,
  text,
  onTextChange,
  emotion = 'auto',
  autoEmotion = true,
  resolvedEmotion,
}: ExpressiveBehaviorToolbarProps) {
  const [showReactions, setShowReactions] = React.useState(false);

  const insertTag = (tag: string) => {
    const el = textareaRef?.current ?? document.getElementById(textareaId);
    if (el instanceof HTMLTextAreaElement) {
      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const before = text.slice(0, start);
      const after = text.slice(end);
      const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
      const needsSpaceAfter = after.length > 0 && !/^\s/.test(after);
      const inserted = `${needsSpaceBefore ? ' ' : ''}${tag}${needsSpaceAfter ? ' ' : ''}`;
      onTextChange(`${before}${inserted}${after}`);
      requestAnimationFrame(() => {
        el.focus();
        const cursor = before.length + inserted.length;
        el.setSelectionRange(cursor, cursor);
      });
      return;
    }

    const sep = text && !/\s$/.test(text) ? ' ' : '';
    onTextChange(`${text}${sep}${tag} `);
  };

  const livePreview = React.useMemo(
    () => previewDetectedEmotion(text, emotion, autoEmotion),
    [text, emotion, autoEmotion],
  );

  const displayedEmotion = resolvedEmotion || livePreview.emotion;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="border border-primary/25 bg-primary/10 text-xs text-primary"
          >
            <Sparkles aria-hidden="true" className="size-3" />
            {emotion === 'auto' && autoEmotion
              ? `Auto-Emotion: ${formatEmotionLabel(displayedEmotion)}`
              : `Emotion: ${formatEmotionLabel(displayedEmotion)}`}
          </Badge>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Tone &amp; emotion adapt automatically to your text
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowReactions((v) => !v)}
          aria-expanded={showReactions}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <span>+ Reactions</span>
          <ChevronDown
            className={cn(
              'size-3.5 transition-transform duration-150',
              showReactions && 'rotate-180',
            )}
          />
        </button>
      </div>

      {showReactions && (
        <div
          role="toolbar"
          aria-label="Insert vocal reaction tags"
          aria-controls={textareaId}
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-muted/25 p-2"
        >
          {BEHAVIOR_CHIPS.map((chip) => (
            <button
              key={chip.tag}
              type="button"
              title={chip.title}
              onClick={() => insertTag(chip.tag)}
              className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-primary/10"
            >
              + {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
