import Link from 'next/link';
import {
  ArrowRight,
  AudioWaveform,
  KeyRound,
  Mic,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const CAPABILITIES = [
  {
    icon: AudioWaveform,
    title: 'Speech Studio',
    description:
      'A clean, focused script editor with .txt import, Ctrl+Enter shortcuts, live token cost preview, speed control (0.5x–2.0x), and instant bottom-bar playback.',
  },
  {
    icon: Sliders,
    title: 'Voice Design',
    description:
      'Create custom voices by choosing gender, age, pitch, accent, and whisper tone — or simply describe the voice you want in plain words.',
  },
  {
    icon: Mic,
    title: 'Voice Cloning',
    description:
      'Upload a short 3–15 second audio clip (WAV, MP3, OGG, M4A, or WebM) with an optional transcript and consent check to speak in that voice.',
  },
  {
    icon: Zap,
    title: 'Voiceone Flash Voices',
    description:
      'Generate crisp speech across 54 curated multi-accent voices in seconds — ideal for quick drafts, narration, and daily workflows.',
  },
  {
    icon: KeyRound,
    title: 'Developer API Keys',
    description:
      'Create, track, and revoke API keys anytime with secure server-side hashing and clear per-plan rate limits.',
  },
  {
    icon: ShieldCheck,
    title: 'Wallet & Token Control',
    description:
      'See exact token costs before you generate, track your monthly usage live, and review every wallet transaction in one place.',
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <Badge variant="outline" className="border-primary/30 text-primary">
          Features
        </Badge>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Everything you need to turn text into{' '}
          <span className="voiceone-gradient-text">lifelike speech</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Voiceone brings fast preset voices, custom voice design, voice cloning, and a clean developer API together in one modern studio.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {CAPABILITIES.map((cap) => (
          <Card
            key={cap.title}
            className="border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md"
          >
            <CardHeader>
              <div className="mb-2 flex size-11 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
                <cap.icon className="size-5" />
              </div>
              <CardTitle className="font-display text-xl">{cap.title}</CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                {cap.description}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="mt-14 flex flex-wrap gap-3">
        <Button
          size="lg"
          className="voiceone-gradient-cta border-0 font-semibold"
          render={<Link href="/register" />}
        >
          Start Creating
          <ArrowRight className="size-4" />
        </Button>
        <Button variant="outline" size="lg" render={<Link href="/developers" />}>
          Explore Developer API
        </Button>
      </div>
    </div>
  );
}
