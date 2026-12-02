'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ttsApi } from '@/lib/api/tts.api';
import { billingApi } from '@/lib/api/billing.api';
import {
  AudioWaveform,
  CreditCard,
  History,
  KeyRound,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Mic,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useBillingUsage } from '@/hooks/use-billing';
import { useTtsHealth } from '@/hooks/use-tts-catalog';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { formatEngineList, formatNumber, formatUsd } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

const NAV_GROUPS = [
  {
    label: 'Create',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/studio', label: 'Speech Studio', icon: AudioWaveform },
      { href: '/sound-effects', label: 'Sound FX & Music', icon: Music },
      { href: '/voice-design', label: 'Voice Design', icon: Sliders },
      { href: '/voice-cloning', label: 'Voice Cloning', icon: Mic },
    ],
  },
  {
    label: 'Library',
    items: [
      { href: '/voice-library', label: 'Voice Library', icon: Library },
      { href: '/history', label: 'Audio History', icon: History },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/billing', label: 'Billing & Wallet', icon: CreditCard },
      { href: '/api-keys', label: 'API Keys', icon: KeyRound },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, plan, isAdmin, logout } = useAuth();
  const { track } = useAudioDock();

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  const { data: usage } = useBillingUsage();
  const { data: health } = useTtsHealth(30_000);

  // Warm shared catalogs once so switching to Studio / Voice Library / Billing is instant
  React.useEffect(() => {
    void queryClient.prefetchQuery({
      queryKey: ['tts', 'voices'],
      queryFn: ttsApi.getVoices,
      staleTime: 300_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ['tts', 'languages'],
      queryFn: ttsApi.getLanguages,
      staleTime: 300_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ['pricing', 'plans'],
      queryFn: billingApi.getPlans,
      staleTime: 300_000,
    });
  }, [queryClient]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const pct = usage ? Math.min(100, Math.max(0, usage.percentUsed)) : 0;
  const currentItem = ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  const initials = (user?.name || user?.email || 'VF')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-14 items-center border-b px-4',
          isCompact && 'justify-center px-2',
        )}
      >
        <BrandLogo href="/dashboard" iconOnly={isCompact} />
      </div>

      <ScrollArea className="flex-1 px-2.5 py-3">
        <nav aria-label="Workspace navigation" className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!isCompact && (
                <p className="mb-1.5 px-2.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Button
                      key={item.href}
                      variant={active ? 'secondary' : 'ghost'}
                      size={isCompact ? 'icon' : 'default'}
                      className={cn(
                        'w-full transition-colors',
                        isCompact ? 'mx-auto flex' : 'justify-start gap-2.5',
                        active &&
                          'border border-primary/20 bg-primary/12 text-primary hover:bg-primary/18',
                      )}
                      render={
                        <Link
                          href={item.href}
                          title={isCompact ? item.label : undefined}
                          onClick={() => setMobileOpen(false)}
                        />
                      }
                    >
                      <item.icon className="size-4 shrink-0" />
                      {!isCompact && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}

          {isAdmin && (
            <>
              <Separator />
              <Button
                variant="outline"
                size={isCompact ? 'icon' : 'default'}
                className={cn(
                  'w-full',
                  isCompact ? 'mx-auto flex' : 'justify-start gap-2.5',
                )}
                render={
                  <Link
                    href="/admin"
                    title={isCompact ? 'Admin Console' : undefined}
                    onClick={() => setMobileOpen(false)}
                  />
                }
              >
                <Shield className="size-4 shrink-0" />
                {!isCompact && <span>Admin Console</span>}
              </Button>
            </>
          )}
        </nav>
      </ScrollArea>

      <div className="border-t p-3">
        {!isCompact && usage && (
          <div className="mb-3 space-y-2 rounded-xl border border-primary/20 bg-gradient-to-br from-primary/8 via-card to-emerald-500/8 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                {usage.planName} Plan
              </span>
              <span className="font-mono font-medium text-primary">
                {formatUsd(usage.balanceUsd)}
              </span>
            </div>
            <Progress value={pct} />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{formatNumber(usage.remainingChars)} left</span>
              <span>{usage.percentUsed}%</span>
            </div>
          </div>
        )}

        <div
          className={cn(
            'flex items-center gap-2',
            isCompact ? 'flex-col justify-center' : 'justify-between',
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="size-8">
              {user?.avatarUrl && (
                <AvatarImage src={user.avatarUrl} alt={user.name} />
              )}
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{user?.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {user?.email}
                </p>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleLogout}
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="voiceone-ambient-surface flex min-h-screen bg-background">
      <aside
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:block',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarContent(collapsed)}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Open navigation menu"
                  />
                }
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Workspace Navigation</SheetTitle>
                </SheetHeader>
                {renderSidebarContent(false)}
              </SheetContent>
            </Sheet>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>

            <span className="font-display text-base font-semibold">
              {currentItem?.label ?? 'Workspace'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {health && (
              <Badge
                variant={health.ready ? 'secondary' : 'outline'}
                className="hidden sm:inline-flex"
              >
                <Sparkles className="size-3" />
                {health.ready ? formatEngineList(health.engines) : 'Warming up'}
              </Badge>
            )}
            {usage && (
              <Button
                variant="outline"
                size="sm"
                className="hidden md:inline-flex"
                render={<Link href="/billing" />}
              >
                <Wallet className="size-3.5" />
                {formatUsd(usage.balanceUsd)} · {plan?.name ?? usage.planName}
              </Button>
            )}
            <ThemeToggle />
          </div>
        </header>

        <main
          className={cn(
            'mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8',
            track ? 'pb-28' : 'pb-12',
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
