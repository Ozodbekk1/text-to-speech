'use client';

import * as React from 'react';
import Link from 'next/link';
import type { TtsHistoryItem } from '@/lib/api/api.types';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  formatDateTime,
  formatNumber,
  maskModelLabels,
} from '@/lib/utils/format';

export function StudioRecentClips({ items }: { items: TtsHistoryItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Recent Studio Clips</h2>
        <Button variant="outline" size="sm" render={<Link href="/history" />}>
          All History
        </Button>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <AudioClipRow
            key={item.id}
            id={item.id}
            src={item.audioUrl}
            filename={item.filename}
            title={item.textPreview}
            meta={
              <>
                <Badge variant="secondary">
                  {maskModelLabels(item.voice)}
                </Badge>
                <span className="font-mono uppercase">{item.language}</span>
                <span>·</span>
                <span>{formatNumber(item.tokensUsed ?? item.charCount)} tokens</span>
                <span>·</span>
                <span>{formatDateTime(item.createdAt)}</span>
              </>
            }
          />
        ))}
      </div>
    </div>
  );
}
