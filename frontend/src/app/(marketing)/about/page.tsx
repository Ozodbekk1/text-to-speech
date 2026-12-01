import Link from 'next/link';
import { ArrowRight, AudioWaveform, Cpu, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const PILLARS = [
  {
    icon: AudioWaveform,
    title: 'Crisp Studio Audio',
    description:
      'Clean 24 kHz WAV exports with live interactive waveform playback and one-click downloads.',
  },
  {
    icon: Cpu,
    title: 'Private & Fast',
    description:
      'Your scripts stay on your own server without sending voice data to third-party speech APIs.',
  },
  {
    icon: Shield,
    title: 'Ready for Teams',
    description:
      'Built-in accounts, developer API keys, monthly token tracking, rate limits, and wallet management.',
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <Badge variant="outline" className="border-primary/30 text-primary">
        About Voiceone
      </Badge>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Fast, private{' '}
        <span className="voiceone-gradient-text">AI voice generation</span>
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
        Voiceone is an all-in-one AI Text-to-Speech platform running directly on dedicated neural speech models — pairing ultra-fast Voiceone Flash voices with expressive Voiceone 2.3 design and zero-shot voice cloning.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-3">
        {PILLARS.map((item) => (
          <Card
            key={item.title}
            className="border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md"
          >
            <CardHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
                <item.icon className="size-5" />
              </div>
              <CardTitle className="text-base">{item.title}</CardTitle>
              <CardDescription className="leading-relaxed">
                {item.description}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Button
          size="lg"
          className="voiceone-gradient-cta border-0 font-semibold"
          render={<Link href="/register" />}
        >
          Create your account
          <ArrowRight className="size-4" />
        </Button>
        <Button variant="outline" size="lg" render={<Link href="/features" />}>
          Explore Features
        </Button>
      </div>
    </div>
  );
}
