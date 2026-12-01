import Link from 'next/link';
import { ArrowRight, Mail, MessageSquare, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <Badge variant="outline" className="border-primary/30 text-primary">
        Contact &amp; Support
      </Badge>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        How can we <span className="voiceone-gradient-text">help?</span>
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
        Need a wallet top-up, a plan change, or help with your account? Here is the quickest way to get sorted.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-3">
        <Card className="border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
              <Shield className="size-5" />
            </div>
            <CardTitle className="text-base">Wallet Top-Ups</CardTitle>
            <CardDescription className="leading-relaxed">
              Share your Voiceone email address with your administrator to add funds to your wallet balance.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="flex flex-col border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md">
          <CardHeader className="flex-1">
            <div className="mb-2 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
              <MessageSquare className="size-5" />
            </div>
            <CardTitle className="text-base">API &amp; Docs</CardTitle>
            <CardDescription className="leading-relaxed">
              Find ready-to-copy cURL, TypeScript, and REST examples plus Swagger endpoints in our developer guide.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Button
              variant="secondary"
              size="sm"
              render={<Link href="/developers" />}
            >
              Open Developer Docs
              <ArrowRight className="size-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/90 backdrop-blur-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
              <Mail className="size-5" />
            </div>
            <CardTitle className="text-base">Account Access</CardTitle>
            <CardDescription className="leading-relaxed">
              If your account is paused or needs a role update, an admin can update your permissions immediately.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
