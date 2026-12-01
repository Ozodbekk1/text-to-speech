import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function ForbiddenPage() {
  return (
    <div className="voiceone-ambient-surface flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Card className="w-full max-w-md border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="flex flex-col items-center p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
            <ShieldAlert className="size-6" />
          </div>
          <Badge variant="outline" className="mt-5 border-amber-500/35 text-amber-500">
            403 — Forbidden
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
            Access restricted
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not have the required permissions to view this page. Administrator privileges are verified on the server.
          </p>
          <div className="mt-7">
            <Button
              className="voiceone-gradient-cta border-0 font-semibold"
              render={<Link href="/dashboard" />}
            >
              <ArrowLeft className="size-4" />
              Return to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
