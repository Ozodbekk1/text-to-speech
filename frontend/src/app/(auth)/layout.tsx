import Link from 'next/link';
import { ArrowLeft, AudioWaveform, Cpu, KeyRound, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const SHOWCASE_WAVE = [
  18, 36, 62, 48, 84, 70, 96, 58, 78, 92, 66, 42, 74, 88, 54, 68, 40, 80, 62,
  34, 52, 76, 44, 26,
];

const HIGHLIGHTS = [
  { icon: Cpu, label: 'Voiceone 2.3 & Voiceone Flash neural inference' },
  { icon: AudioWaveform, label: '24 kHz uncompressed WAV synthesis' },
  { icon: KeyRound, label: 'Scoped developer REST API keys' },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r bg-[#020814] p-10 text-zinc-50 lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
        <video
          autoPlay
          loop
          muted
          playsInline
          poster="/voiceone-logo.jpg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full object-cover opacity-40"
        >
          <source src="/voiceone-intro.mp4" type="video/mp4" />
        </video>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#020814]/85 via-[#031224]/70 to-[#020814]/90"
        />

        <div className="relative flex items-center justify-between">
          <BrandLogo className="text-zinc-50 [&_span]:text-zinc-50" showTagline />
          <Badge variant="secondary" className="border border-cyan-400/30 bg-cyan-500/15 text-cyan-200">
            AI Voice Studio
          </Badge>
        </div>

        <div className="relative my-10 max-w-lg space-y-8">
          <div>
            <h2 className="font-display text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
              Give your words a voice.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">
              Craft natural narration, sculpt custom vocal identities, clone permitted voices, and power your applications with local neural speech.
            </p>
          </div>

          <Card className="border-zinc-800 bg-zinc-900/80 text-zinc-50">
            <CardContent className="space-y-4 pt-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-zinc-800">
                    <AudioWaveform className="size-3.5" />
                  </span>
                  <div>
                    <p className="font-medium">Studio Preview</p>
                    <p className="text-[11px] text-zinc-400">
                      Voiceone 2.3 · Warm Narrator · 24 kHz
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="border-zinc-700 text-zinc-300 font-mono text-[10px]">
                  WAV
                </Badge>
              </div>
              <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-sm italic text-zinc-200">
                &ldquo;Welcome back to Voiceone. Every sentence rendered with warmth, clarity, and precision.&rdquo;
              </p>
              <div aria-hidden="true" className="flex h-10 items-center justify-between gap-1 px-1">
                {SHOWCASE_WAVE.map((h, i) => (
                  <span
                    key={i}
                    className="vf-wave-bar w-1.5 rounded-full bg-zinc-400"
                    style={{
                      height: `${h}%`,
                      animationDelay: `${(i % 8) * 140}ms`,
                    }}
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-2.5">
            {HIGHLIGHTS.map((item) => (
              <div key={item.label} className="flex items-center gap-3 text-xs text-zinc-300">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-zinc-800">
                  <item.icon className="size-3.5" />
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between text-xs text-zinc-400">
          <span>© 2026 Voiceone</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            HttpOnly Session · CSRF Protected
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between bg-background px-5 py-6 sm:px-10 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" render={<Link href="/" />}>
            <ArrowLeft className="size-3.5" />
            Back to home
          </Button>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-8 w-full max-w-[420px]">
          <div className="mb-7 lg:hidden">
            <BrandLogo showTagline />
          </div>
          {children}
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <span>·</span>
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <span>·</span>
          <Link href="/developers" className="hover:text-foreground">
            API Docs
          </Link>
        </div>
      </div>
    </div>
  );
}
