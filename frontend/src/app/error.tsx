'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="voiceone-ambient-surface flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Card className="w-full max-w-md border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="flex flex-col items-center p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" />
          </div>
          <Badge variant="destructive" className="mt-5">
            Application Error
          </Badge>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">
            Something unexpected happened
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {error?.message || 'An unexpected error occurred while rendering this page.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              onClick={reset}
              className="voiceone-gradient-cta border-0 font-semibold"
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
            <Button variant="outline" render={<Link href="/" />}>
              Go home
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
