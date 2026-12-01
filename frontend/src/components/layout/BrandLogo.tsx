import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export function BrandLogo({
  href = '/',
  className,
  showTagline = false,
  iconOnly = false,
}: {
  href?: string;
  className?: string;
  showTagline?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="Voiceone Home"
      className={cn(
        'group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-semibold tracking-tight text-foreground',
        className,
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-cyan-500/30 bg-[#011A1F] shadow-sm transition-transform duration-200 group-hover:scale-105">
        <Image
          src="/voiceone-icon.png"
          alt="Voiceone logo"
          width={36}
          height={36}
          className="size-full object-cover"
          priority
        />
      </span>
      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span className="inline-flex items-baseline text-[18px] font-bold tracking-tight">
            <span>Voice</span>
            <span className="bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent">
              one
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="ml-0.5 size-2.5 -translate-y-2 text-cyan-400"
              fill="currentColor"
            >
              <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z" />
            </svg>
          </span>
          {showTagline && (
            <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              AI Voice Studio
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
