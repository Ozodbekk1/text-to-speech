import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <Badge variant="outline" className="border-primary/30 text-primary">
        Legal
      </Badge>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        Terms of Service
      </h1>

      <Card className="mt-8 border-border/80 bg-card/90 backdrop-blur-sm">
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
          <section>
            <h2 className="text-base font-semibold text-foreground">
              1. Acceptable Use &amp; Voice Cloning Consent
            </h2>
            <p className="mt-2">
              You may only upload reference audio for Voice Cloning when you own the voice or have explicit, verifiable permission from the speaker. Impersonation, fraud, or unauthorized voice replication is strictly prohibited.
            </p>
          </section>
          <Separator />
          <section>
            <h2 className="text-base font-semibold text-foreground">
              2. Quotas, Rate Limits, and Wallet Billing
            </h2>
            <p className="mt-2">
              Each plan enforces a monthly character quota, maximum characters per request, API key limit, and requests-per-minute rate limit. Paid plans are billed from your administrator-funded wallet balance.
            </p>
          </section>
          <Separator />
          <section>
            <h2 className="text-base font-semibold text-foreground">
              3. Account Suspension
            </h2>
            <p className="mt-2">
              Administrators reserve the right to suspend accounts that violate acceptable use policies or abuse API limits.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
