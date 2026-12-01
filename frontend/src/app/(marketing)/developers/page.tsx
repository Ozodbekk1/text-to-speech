import Link from 'next/link';
import { ExternalLink, KeyRound, ShieldCheck, Terminal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getSwaggerUrl } from '@/lib/utils/format';

export default function DevelopersPage() {
  const swaggerUrl = getSwaggerUrl();
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <Badge variant="outline" className="border-primary/30 text-primary">
          REST API · v1
        </Badge>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Build with the{' '}
          <span className="voiceone-gradient-text">Voiceone Speech API</span>
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Synthesize expressive audio from any backend or workflow using your developer API key and standard HTTP JSON requests.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            className="voiceone-gradient-cta border-0 font-semibold"
            render={<Link href="/api-keys" />}
          >
            <KeyRound className="size-4" />
            Manage API Keys
          </Button>
          <Button
            variant="outline"
            render={<a href={swaggerUrl} target="_blank" rel="noreferrer" />}
          >
            Open Swagger Docs
            <ExternalLink className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <Card className="border-border/80 bg-card/90 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Terminal className="size-4 text-primary" />
              cURL Example (POST /v1/tts)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-xl border border-primary/20 bg-slate-950 p-4 font-mono text-xs leading-6 text-cyan-100">
{`curl -X POST http://localhost:3010/v1/tts \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: tts_live_YOUR_API_KEY" \\
  -d '{
    "text": "Hello from the Voiceone API.",
    "language": "en-us",
    "voice": "af_heart",
    "speed": 1.0
  }'`}
            </pre>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/90 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Terminal className="size-4 text-primary" />
              TypeScript / Fetch Example
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-xl border border-primary/20 bg-slate-950 p-4 font-mono text-xs leading-6 text-cyan-100">
{`const res = await fetch('http://localhost:3010/v1/tts', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.VOICEONE_API_KEY!,
  },
  body: JSON.stringify({
    text: 'Salom! Voiceone API orqali yaratildi.',
    language: 'uz',
    gender: 'female',
    age: 'young adult',
    pitch: 'moderate pitch',
  }),
});
const data = await res.json();
// data.audioUrl -> "/tts/audio/tts_....wav"`}
            </pre>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-8 border-border/80 bg-card/90 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 text-primary" />
            Authentication, Rate Limits &amp; Status Codes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-foreground">Headers</h3>
              <ul className="mt-2.5 space-y-2 text-xs text-muted-foreground">
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                    x-api-key: tts_live_...
                  </code>{' '}
                  — Developer API key authentication
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                    X-RateLimit-Limit
                  </code>{' '}
                  — Requests per minute allowed by plan
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                    X-RateLimit-Remaining
                  </code>{' '}
                  — Remaining requests in current window
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                    X-RateLimit-Reset
                  </code>{' '}
                  / <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">Retry-After</code> — Window reset timing
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">HTTP Responses</h3>
              <ul className="mt-2.5 space-y-2 text-xs text-muted-foreground">
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-primary">201</code> — Synthesis succeeded, returns{' '}
                  <code>audioUrl</code> &amp; <code>remainingChars</code>
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">400</code> — Validation error or text exceeds per-request limit
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">401 / 403</code> — Invalid/revoked key or suspended account
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">402</code> — Monthly character quota exceeded
                </li>
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">429</code> — Plan RPM rate limit exceeded
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
