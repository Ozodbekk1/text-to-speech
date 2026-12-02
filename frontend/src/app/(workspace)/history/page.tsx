'use client';

import * as React from 'react';
import Link from 'next/link';
import { AudioWaveform, Search } from 'lucide-react';
import { useAudioHistory } from '@/hooks/use-history';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import {
  EmptyCard,
  ErrorBanner,
  PageLoadingSkeleton,
} from '@/components/common/FeedbackBlocks';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  formatDateTime,
  formatEmotionLabel,
  formatNumber,
  maskModelLabels,
} from '@/lib/utils/format';

export default function HistoryPage() {
  const {
    items,
    filtered,
    search,
    setSearch,
    deleteTarget,
    setDeleteTarget,
    deleteMutation,
    isLoading,
    error,
    refetch,
  } = useAudioHistory(50);

  if (isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Your Clips
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Audio History
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Replay any generated voice clip in the bottom player, download WAV, or remove old clips.
          </p>
        </div>
        <Button
          className="voiceone-gradient-cta border-0 font-semibold"
          render={<Link href="/studio" />}
        >
          New Generation
        </Button>
      </div>

      {items.length > 0 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter clips by text, voice, or language..."
            className="pl-9"
            aria-label="Filter history"
          />
        </div>
      )}

      {error && (
        <ErrorBanner
          message={(error as Error).message}
          onRetry={() => refetch()}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyCard
          icon={AudioWaveform}
          title={items.length === 0 ? 'No generations yet' : 'No matching clips'}
          description={
            items.length === 0
              ? 'Synthesized audio from Speech Studio, Voice Design, or Voice Cloning will appear here.'
              : 'Try clearing your search filter.'
          }
          action={
            items.length === 0 ? (
              <Button render={<Link href="/studio" />}>Open Speech Studio</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <AudioClipRow
              key={item.id}
              id={item.id}
              src={item.audioUrl}
              filename={item.filename}
              title={item.textPreview}
              onDelete={() => setDeleteTarget(item)}
              meta={
                <>
                  <Badge variant="secondary">
                    {maskModelLabels(item.voice)}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    {item.language}
                  </Badge>
                  {item.emotion &&
                    item.emotion !== 'neutral' &&
                    item.language !== 'sfx' && (
                      <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/8 text-[10px] text-primary"
                      >
                        {formatEmotionLabel(item.emotion)}
                      </Badge>
                    )}
                  <span>{item.speed}x</span>
                  <span>·</span>
                  <span>{formatNumber(item.charCount)} chars</span>
                  <span>·</span>
                  <span className="font-medium text-foreground">
                    {formatNumber(item.tokensUsed ?? item.charCount)} tokens
                  </span>
                  <span>·</span>
                  <span>{formatDateTime(item.createdAt)}</span>
                </>
              }
            />
          ))}
        </div>
      )}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete audio generation?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the history entry and removes the WAV file from the server.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
