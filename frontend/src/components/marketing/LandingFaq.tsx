'use client';

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQS = [
  {
    id: 'engines',
    q: 'Which voice engines are included in Voiceone?',
    a: 'You get two neural speech engines in one studio: Voiceone Flash for ultra-fast preset voices, and Voiceone 2.3 for expressive multilingual speech, custom voice design, and reference voice cloning.',
  },
  {
    id: 'billing',
    q: 'How do monthly plans, upgrades, and downgrades work?',
    a: 'Every new account starts on Free with 10,000 monthly tokens (1x Voiceone Flash, 2x Voiceone 2.3, 3x Voice Cloning). Upgrades apply immediately with prorated credit for unused days, and higher plans unlock 2x Priority Fast and 3x Ultra Turbo queues. Downgrading can be scheduled for the end of your current month ($0 today) or applied immediately with a prorated wallet refund.',
  },
  {
    id: 'api',
    q: 'Can I connect Voiceone to my own app or backend?',
    a: 'Yes. Create an API key in your workspace and call POST /v1/tts with your x-api-key header. Interactive Swagger docs are ready out of the box.',
  },
  {
    id: 'audio',
    q: 'What audio format do I get?',
    a: 'Every generated voice clip is delivered as clean, uncompressed 24 kHz WAV audio that plays right in the browser and downloads in one click.',
  },
];

export function LandingFaq() {
  return (
    <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <Badge variant="outline" className="border-primary/30 text-primary">
          FAQ
        </Badge>
        <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">
          Frequently asked questions
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Quick answers about local inference, monthly billing, and API usage.
        </p>
      </div>

      <Card className="border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="px-6 py-2">
          <Accordion className="w-full">
            {FAQS.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger className="text-left text-sm font-medium hover:text-primary">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </section>
  );
}
