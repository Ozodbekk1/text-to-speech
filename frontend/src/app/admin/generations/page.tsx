'use client';

import * as React from 'react';
import Link from 'next/link';
import { AudioWaveform, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAdminGenerations } from '@/hooks/use-admin';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import {
  EmptyCard,
  ErrorBanner,
  PageLoadingSkeleton,
} from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  formatDateTime,
  formatNumber,
  maskModelLabels,
} from '@/lib/utils/format';

export default function AdminGenerationsPage() {
  const { query, userFilter, setUserFilter, offset, setOffset, pageSize } =
    useAdminGenerations(20);

  const data = query.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Audio Audit
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          Platform Generations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Inspect and play recent TTS generations across all user accounts in the global audio dock.
        </p>
      </div>

      <div className="max-w-sm">
        <Input
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          placeholder="Filter by user email or ID..."
          aria-label="Filter generations by user email or ID"
        />
      </div>

      {query.error && (
        <ErrorBanner
          message={(query.error as Error).message}
          onRetry={() => query.refetch()}
        />
      )}

      {query.isLoading ? (
        <PageLoadingSkeleton />
      ) : !data || data.generations.length === 0 ? (
        <EmptyCard
          icon={AudioWaveform}
          title="No generations found"
          description="Synthesized audio clips will appear here."
        />
      ) : (
        <>
          <div className="space-y-2.5">
            {data.generations.map((g) => (
              <AudioClipRow
                key={g.id}
                id={g.id}
                src={g.audioUrl}
                filename={g.filename}
                title={g.textPreview}
                meta={
                  <>
                    <Link
                      href={`/admin/users/${g.userId}`}
                      className="font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      {g.userEmail}
                    </Link>
                    <Badge variant="secondary">
                      {maskModelLabels(g.voice)}
                    </Badge>
                    <span className="font-mono uppercase">{g.language}</span>
                    <span>·</span>
                    <span>{formatNumber(g.charCount)} chars</span>
                    <span>·</span>
                    <span>{g.speed}x</span>
                    <span>·</span>
                    <span>{formatDateTime(g.createdAt)}</span>
                  </>
                }
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–{Math.min(offset + pageSize, data.total)} of{' '}
              {data.total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - pageSize))}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + pageSize >= data.total}
                onClick={() => setOffset(offset + pageSize)}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
