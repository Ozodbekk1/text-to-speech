import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <Badge variant="outline" className="border-primary/30 text-primary">
        Legal
      </Badge>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        Privacy Policy
      </h1>

      <Card className="mt-8 border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
          <section>
            <h2 className="text-base font-semibold text-foreground">
              1. Data Stored by Voiceone
            </h2>
            <p className="mt-2">
              Voiceone stores your account name, email address, hashed password, subscription plan, wallet transaction ledger, hashed developer API keys, and synthesis history metadata (text preview, character count, voice, language, speed, and generated audio filename) in the platform SQLite database.
            </p>
          </section>
          <Separator />
          <section>
            <h2 className="text-base font-semibold text-foreground">
              2. Local Speech Inference &amp; Reference Audio
            </h2>
            <p className="mt-2">
              Speech synthesis runs locally on the configured backend worker. Reference audio uploaded for Voice Cloning is written to a temporary file solely for synthesis and deleted immediately afterward; it is never stored in browser local storage.
            </p>
          </section>
          <Separator />
          <section>
            <h2 className="text-base font-semibold text-foreground">
              3. Deletion &amp; Retention
            </h2>
            <p className="mt-2">
              You can delete individual audio generations and their corresponding WAV files at any time from your History page.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
