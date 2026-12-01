import Link from 'next/link';
import { ArrowLeft, AudioWaveform } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function NotFound() {
  return (
    <div className="voiceone-ambient-surface flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Card className="w-full max-w-md border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="flex flex-col items-center p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
            <AudioWaveform className="size-6" />
          </div>
          <Badge variant="outline" className="mt-5 border-primary/30 text-primary">
            404 — Not Found
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
            We couldn&apos;t find that page
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The page you requested may have moved or no longer exists.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              className="voiceone-gradient-cta border-0 font-semibold"
              render={<Link href="/" />}
            >
              <ArrowLeft className="size-4" />
              Back to Home
            </Button>
            <Button variant="outline" render={<Link href="/dashboard" />}>
              Open Workspace
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
