'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Shield } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/providers/app-providers';

const NAV_LINKS = [
  { href: '/features', label: 'Product' },
  { href: '/voices', label: 'Voices' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/developers', label: 'Developers' },
  { href: '/about', label: 'Resources' },
];

export function MarketingNavbar() {
  const pathname = usePathname();
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo />

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Button
                key={item.href}
                variant={active ? 'secondary' : 'ghost'}
                size="sm"
                className={
                  active
                    ? 'border border-primary/20 bg-primary/12 text-primary hover:bg-primary/18'
                    : undefined
                }
                render={<Link href={item.href} />}
              >
                {item.label}
              </Button>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <ThemeToggle />
          {loading ? (
            <Skeleton className="h-8 w-28" />
          ) : isAuthenticated ? (
            <>
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  render={<Link href="/admin" />}
                >
                  <Shield className="size-3.5" />
                  Admin
                </Button>
              )}
              <Button
                size="sm"
                className="voiceone-gradient-cta border-0 font-semibold"
                render={<Link href="/dashboard" />}
              >
                Open Studio
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" render={<Link href="/login" />}>
                Login
              </Button>
              <Button
                size="sm"
                className="voiceone-gradient-cta border-0 font-semibold"
                render={<Link href="/register" />}
              >
                Get Started
              </Button>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <ThemeToggle />
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Open navigation menu"
                />
              }
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Voiceone</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1 px-4">
                {NAV_LINKS.map((item) => (
                  <Button
                    key={item.href}
                    variant={pathname === item.href ? 'secondary' : 'ghost'}
                    className="justify-start"
                    render={
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                      />
                    }
                  >
                    {item.label}
                  </Button>
                ))}
              </nav>
              <Separator className="my-2" />
              <div className="flex flex-col gap-2 px-4">
                {isAuthenticated ? (
                  <>
                    <Button
                      render={
                        <Link
                          href="/dashboard"
                          onClick={() => setDrawerOpen(false)}
                        />
                      }
                    >
                      Open Studio
                    </Button>
                    {isAdmin && (
                      <Button
                        variant="outline"
                        render={
                          <Link
                            href="/admin"
                            onClick={() => setDrawerOpen(false)}
                          />
                        }
                      >
                        Admin Console
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      render={
                        <Link
                          href="/login"
                          onClick={() => setDrawerOpen(false)}
                        />
                      }
                    >
                      Login
                    </Button>
                    <Button
                      render={
                        <Link
                          href="/register"
                          onClick={() => setDrawerOpen(false)}
                        />
                      }
                    >
                      Get Started
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
