import Link from 'next/link';
import { BrandLogo } from './BrandLogo';
import { Separator } from '@/components/ui/separator';
import { getSwaggerUrl } from '@/lib/utils/format';

export function MarketingFooter() {
  const swaggerUrl = getSwaggerUrl();
  return (
    <footer className="relative border-t border-border/70 bg-card/60 backdrop-blur-sm">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <BrandLogo showTagline />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Warm, expressive neural speech synthesis powered by Voiceone 2.3 and Voiceone Flash engines — crafted for storytellers, teams, and developers.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
              Product
            </p>
            <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
              <li><Link href="/features" className="transition-colors hover:text-primary">Features</Link></li>
              <li><Link href="/voices" className="transition-colors hover:text-primary">Voice Library</Link></li>
              <li><Link href="/pricing" className="transition-colors hover:text-primary">Pricing</Link></li>
              <li><Link href="/studio" className="transition-colors hover:text-primary">Speech Studio</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
              Developers
            </p>
            <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
              <li><Link href="/developers" className="transition-colors hover:text-primary">API Overview</Link></li>
              <li>
                <a
                  href={swaggerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-primary"
                >
                  Swagger Reference
                </a>
              </li>
              <li><Link href="/api-keys" className="transition-colors hover:text-primary">API Keys</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
              Company
            </p>
            <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
              <li><Link href="/about" className="transition-colors hover:text-primary">About</Link></li>
              <li><Link href="/contact" className="transition-colors hover:text-primary">Contact</Link></li>
              <li><Link href="/privacy" className="transition-colors hover:text-primary">Privacy Policy</Link></li>
              <li><Link href="/terms" className="transition-colors hover:text-primary">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-center justify-between gap-4 text-xs text-muted-foreground sm:flex-row">
          <p>© 2026 Voiceone. All rights reserved.</p>
          <p>AI Voice Studio · Voiceone 2.3 &amp; Voiceone Flash</p>
        </div>
      </div>
    </footer>
  );
}
