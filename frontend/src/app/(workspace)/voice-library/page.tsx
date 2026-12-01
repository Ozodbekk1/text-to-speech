'use client';

import * as React from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import {
  getVoicePreviewTrackId,
  useVoiceLibrary,
} from '@/hooks/use-voice-library';
import { VoiceFilterBar } from '@/components/voice-library/VoiceFilterBar';
import { VoiceCard } from '@/components/voice-library/VoiceCard';
import { EmptyCard, ErrorBanner } from '@/components/common/FeedbackBlocks';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

export default function VoiceLibraryPage() {
  const lib = useVoiceLibrary();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Voice Catalog
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Voice Library
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Filter by language or gender, listen to instant studio previews, and send your favorite voice straight to Speech Studio.
        </p>
      </div>

      <Alert className="border-primary/25 bg-primary/5">
        <Sparkles className="size-4 text-primary" />
        <AlertDescription>
          Every voice includes a pre-rendered <strong>24 kHz WAV studio preview</strong> — click <strong>Preview</strong> to listen immediately at <strong>0 tokens</strong> without generating new audio.
        </AlertDescription>
      </Alert>

      <VoiceFilterBar
        search={lib.search}
        onSearchChange={lib.setSearch}
        gender={lib.gender}
        onGenderChange={lib.setGender}
        language={lib.language}
        onLanguageChange={lib.setLanguage}
        uniqueLanguages={lib.uniqueLanguages}
        totalCount={lib.voices.length}
        shownCount={lib.filtered.length}
      />

      {lib.error && (
        <ErrorBanner
          message={(lib.error as Error).message}
          onRetry={() => lib.refetch()}
        />
      )}

      {lib.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : lib.filtered.length === 0 ? (
        <EmptyCard
          icon={Volume2}
          title="No matching voices"
          description="Try clearing your search term or selecting a different language or gender filter."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lib.filtered.map((voice) => {
            const isActivePlaying =
              lib.activeTrackId === getVoicePreviewTrackId(voice.id) &&
              lib.isPlaying;
            return (
              <VoiceCard
                key={voice.id}
                voice={voice}
                isActivePlaying={isActivePlaying}
                onPreview={lib.previewVoice}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
