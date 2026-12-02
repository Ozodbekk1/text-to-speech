'use client';

import * as React from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { TtsEmotion } from '@/lib/api/api.types';
import {
  BEHAVIOR_CHIPS,
  previewDetectedEmotion,
  type BehaviorChip,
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

  const wrapSelectionWithTag = (chip: BehaviorChip) => {
    const el = textareaRef?.current ?? document.getElementById(textareaId);
    if (el instanceof HTMLTextAreaElement) {
      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const before = text.slice(0, start);
      const selected = text.slice(start, end);
      const after = text.slice(end);

      const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
      const needsSpaceAfter = after.length > 0 && !/^\s/.test(after);
      const prefix = needsSpaceBefore ? ' ' : '';
      const suffix = needsSpaceAfter ? ' ' : '';

      const wrapped = `${prefix}${chip.openTag}${selected}${chip.closeTag}${suffix}`;
      onTextChange(`${before}${wrapped}${after}`);

      requestAnimationFrame(() => {
        el.focus();
        if (selected.length > 0) {
          // Place cursor right after closing tag when wrapping selected text
          const cursorAfter =
            before.length +
            prefix.length +
            chip.openTag.length +
            selected.length +
            chip.closeTag.length;
          el.setSelectionRange(cursorAfter, cursorAfter);
        } else {
          // Place cursor right inside [tag]|[/tag] so user can type immediately
          const cursorInside =
            before.length + prefix.length + chip.openTag.length;
          el.setSelectionRange(cursorInside, cursorInside);
        }
      });
      return;
    }

    const sep = text && !/\s$/.test(text) ? ' ' : '';
    onTextChange(`${text}${sep}${chip.openTag}${chip.closeTag}`);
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
            Select words &amp; wrap with an emotion, or let Auto-Emotion handle it
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowReactions((v) => !v)}
          aria-expanded={showReactions}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <span>+ Emotions</span>
          <ChevronDown
            className={cn(
              'size-3.5 transition-transform duration-150',
              showReactions && 'rotate-180',
            )}
          />
        </button>
      </div>

      {showReactions && (
        <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/25 p-2.5">
          <p className="text-[11px] text-muted-foreground">
            Highlight any words and click a style to wrap them (e.g.{' '}
            <code className="rounded bg-background px-1 py-0.5 font-mono text-[10px]">
              [laugh]that was hilarious![/laugh]
            </code>
            ):
          </p>
          <div
            role="toolbar"
            aria-label="Wrap text with emotion tags"
            aria-controls={textareaId}
            className="flex flex-wrap items-center gap-1.5"
          >
            {BEHAVIOR_CHIPS.map((chip) => (
              <button
                key={chip.tag}
                type="button"
                title={chip.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => wrapSelectionWithTag(chip)}
                className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-primary/10"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
