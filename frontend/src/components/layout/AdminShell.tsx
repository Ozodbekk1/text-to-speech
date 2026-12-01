'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  AudioWaveform,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Shield,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/transactions', label: 'Transactions', icon: Receipt },
  { href: '/admin/plans', label: 'Plans', icon: CreditCard },
  { href: '/admin/generations', label: 'Generations', icon: AudioWaveform },
  { href: '/admin/system', label: 'System Status', icon: Activity },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { track } = useAudioDock();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const currentItem = ADMIN_NAV.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href),
  );
  const initials = (user?.name || 'AD').slice(0, 2).toUpperCase();

  const renderSidebar = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-14 items-center border-b px-4',
          isCompact ? 'justify-center px-2' : 'justify-between',
        )}
      >
        <div className="flex items-center gap-2">
          <BrandLogo href="/admin" iconOnly={isCompact} />
          {!isCompact && <Badge variant="secondary">Admin</Badge>}
        </div>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 p-2.5">
        {ADMIN_NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
              {!isCompact && <span>{item.label}</span>}
            </Button>
          );
        })}

        <Separator className="my-3" />

        <Button
          variant="ghost"
          size={isCompact ? 'icon' : 'default'}
          className={cn(
            'w-full',
            isCompact ? 'mx-auto flex' : 'justify-start gap-2.5',
          )}
          render={
            <Link
              href="/dashboard"
              title={isCompact ? 'Back to Workspace' : undefined}
              onClick={() => setMobileOpen(false)}
            />
          }
        >
          <ArrowLeft className="size-4 shrink-0" />
          {!isCompact && <span>Back to Workspace</span>}
        </Button>
      </nav>

      <div className="border-t p-3">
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
                <p className="flex items-center gap-1 text-xs font-medium">
                  <Shield className="size-3 shrink-0" />
                  <span className="truncate">{user?.name}</span>
                </p>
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
          'hidden shrink-0 border-r border-sidebar-border bg-sidebar/95 backdrop-blur-xl transition-[width] duration-200 lg:block',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(collapsed)}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Open admin menu"
                  />
                }
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Admin Navigation</SheetTitle>
                </SheetHeader>
                {renderSidebar(false)}
              </SheetContent>
            </Sheet>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
              className="hidden lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>

            <span className="font-display text-base font-semibold">
              Admin · {currentItem?.label ?? 'Console'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="secondary">Administrator</Badge>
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
