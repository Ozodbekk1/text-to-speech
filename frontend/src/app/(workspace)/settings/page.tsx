'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Info, LogOut, Monitor, Moon, Sun, User } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/providers/app-providers';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/format';

const THEME_OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const;

export default function SettingsPage() {
  const router = useRouter();
  const { user, plan, logout } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Preferences
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View your verified account profile and customize interface appearance.
        </p>
      </div>

      <Card className="border-border/80 bg-card/90 backdrop-blur-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="size-4 text-muted-foreground" />
            <CardTitle>Profile Information</CardTitle>
          </div>
          <CardDescription>
            Loaded from your authenticated session (<code>GET /auth/me</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Full Name</p>
              <p className="mt-1 text-sm font-medium">{user?.name}</p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Email Address</p>
              <p className="mt-1 text-sm font-medium">{user?.email}</p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Role &amp; Plan</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge className="capitalize">{user?.role}</Badge>
                <Badge variant="outline">{plan?.name ?? user?.planId}</Badge>
              </div>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Member Since</p>
              <p className="mt-1 text-sm font-medium">
                {formatDateTime(user?.createdAt)}
              </p>
            </div>
          </div>

          <Alert>
            <Info className="size-4" />
            <AlertDescription>
              Self-service profile editing and password rotation are managed by your platform administrator.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/90 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Choose how Voiceone looks on this device. Active theme:{' '}
            <strong className="capitalize">{resolvedTheme ?? 'system'}</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid max-w-md grid-cols-3 gap-2.5">
            {THEME_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                variant={theme === opt.value ? 'default' : 'outline'}
                className={
                  theme === opt.value
                    ? 'voiceone-gradient-cta h-auto flex-col gap-1.5 border-0 py-3 font-semibold'
                    : 'h-auto flex-col gap-1.5 py-3'
                }
                onClick={() => setTheme(opt.value)}
              >
                <opt.icon className="size-4" />
                <span className="text-xs">{opt.label}</span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
          <CardDescription>
            Sign out of your current authenticated session on this browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleLogout}>
            <LogOut className="size-4" />
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
