'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { useAuth } from '@/providers/app-providers';
import { authApi } from '@/lib/api/auth.api';
import { ApiError } from '@/lib/api/api.errors';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { formatDate } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

const THEME_OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const;

const STUDIO_PREFS_KEY = 'vf_studio_prefs';

interface StudioPrefs {
  autoEmotion: boolean;
  autoPlay: boolean;
  defaultSpeed: number;
}

const DEFAULT_STUDIO_PREFS: StudioPrefs = {
  autoEmotion: true,
  autoPlay: true,
  defaultSpeed: 1.0,
};

function loadStudioPrefs(): StudioPrefs {
  if (typeof window === 'undefined') return DEFAULT_STUDIO_PREFS;
  try {
    const raw = window.localStorage.getItem(STUDIO_PREFS_KEY);
    if (!raw) return DEFAULT_STUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioPrefs>;
    return {
      autoEmotion:
        typeof parsed.autoEmotion === 'boolean' ? parsed.autoEmotion : true,
      autoPlay: typeof parsed.autoPlay === 'boolean' ? parsed.autoPlay : true,
      defaultSpeed:
        typeof parsed.defaultSpeed === 'number' &&
        parsed.defaultSpeed >= 0.5 &&
        parsed.defaultSpeed <= 2.0
          ? parsed.defaultSpeed
          : 1.0,
    };
  } catch {
    return DEFAULT_STUDIO_PREFS;
  }
}

function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is not supported in this browser.'));
          return;
        }
        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        // Prefer WebP for crisp small size, fallback to JPEG
        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        }
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!pw) return { score: 0, label: '', color: 'bg-muted' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-destructive' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-cyan-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, plan, logout, refreshSession } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();

  // Hydration guard for theme & localStorage prefs
  const [mounted, setMounted] = React.useState(false);
  const [prefs, setPrefs] = React.useState<StudioPrefs>(DEFAULT_STUDIO_PREFS);

  React.useEffect(() => {
    setMounted(true);
    setPrefs(loadStudioPrefs());
  }, []);

  const updatePref = <K extends keyof StudioPrefs>(
    key: K,
    value: StudioPrefs[K],
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        window.localStorage.setItem(STUDIO_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  // Profile form state
  const avatarInputRef = React.useRef<HTMLInputElement>(null);
  const [name, setName] = React.useState(user?.name ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(user?.avatarUrl ?? '');
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  React.useEffect(() => {
    setName(user?.name ?? '');
    setAvatarUrl(user?.avatarUrl ?? '');
  }, [user?.name, user?.avatarUrl]);

  const handleAvatarFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, WebP, or GIF).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be smaller than 10 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      setAvatarUrl(dataUrl);
      toast.info('Photo ready — click Save Profile to apply.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to process image.',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const isDataAvatar = avatarUrl.startsWith('data:image/');

  const profileDirty =
    name.trim() !== (user?.name ?? '') ||
    avatarUrl.trim() !== (user?.avatarUrl ?? '');

  const profileMutation = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        name: name.trim(),
        avatarUrl: avatarUrl.trim(),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['auth', 'me'], updated);
      toast.success('Profile updated');
    },
    onError: (err) => {
      toast.error('Failed to update profile', {
        description:
          err instanceof ApiError ? err.message : 'Please check your input.',
      });
    },
  });

  // Password form state
  const hasPassword = user?.hasPassword ?? user?.authProvider !== 'google';
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);

  const strength = getPasswordStrength(newPassword);
  const passwordsMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canSubmitPassword =
    newPassword.length >= 8 &&
    newPassword === confirmPassword &&
    (!hasPassword || currentPassword.length > 0);

  const passwordMutation = useMutation({
    mutationFn: () =>
      authApi.changePassword({
        currentPassword: hasPassword ? currentPassword : undefined,
        newPassword,
      }),
    onSuccess: async (res) => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshSession();
      toast.success(res.message);
    },
    onError: (err) => {
      toast.error('Password update failed', {
        description:
          err instanceof ApiError ? err.message : 'Unable to update password.',
      });
    },
  });

  // Delete account state
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleteConfirm, setDeleteConfirm] = React.useState('');
  const [deletePassword, setDeletePassword] = React.useState('');

  const deleteMutation = useMutation({
    mutationFn: () =>
      authApi.deleteAccount({
        confirmation: deleteConfirm.trim(),
        password: hasPassword ? deletePassword : undefined,
      }),
    onSuccess: () => {
      setDeleteOpen(false);
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.clear();
      toast.success('Account deleted permanently');
      router.replace('/login');
    },
    onError: (err) => {
      toast.error('Account deletion failed', {
        description:
          err instanceof ApiError ? err.message : 'Unable to delete account.',
      });
    },
  });

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const initials = (name || user?.email || 'VO').slice(0, 2).toUpperCase();
  const previewAvatar = avatarUrl.trim() || undefined;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, security, appearance, and studio preferences.
        </p>
      </div>

      {/* 1. Profile */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserIcon className="size-4 text-primary" />
            <CardTitle className="text-base">Profile</CardTitle>
          </div>
          <CardDescription>
            Update how your name and avatar appear across Voiceone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (profileDirty && name.trim().length >= 2) {
                profileMutation.mutate();
              }
            }}
            className="space-y-4"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="flex items-center gap-3 sm:flex-col sm:items-center">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleAvatarFileSelect}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="group relative rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  aria-label="Upload profile photo"
                >
                  <Avatar className="size-20 border-2 border-border transition-colors group-hover:border-primary/60">
                    {previewAvatar && (
                      <AvatarImage src={previewAvatar} alt={name || 'Avatar'} />
                    )}
                    <AvatarFallback className="text-lg font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    {uploadingAvatar ? (
                      <Loader2 className="size-5 animate-spin text-white" />
                    ) : (
                      <Camera className="size-5 text-white" />
                    )}
                  </span>
                </button>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <Upload className="size-3" />
                    Upload
                  </Button>
                  {previewAvatar && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setAvatarUrl('')}
                      aria-label="Remove avatar"
                    >
                      <X className="size-3" />
                      Remove
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-name" className="text-xs">
                    Full Name
                  </Label>
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    maxLength={80}
                    required
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-avatar" className="text-xs">
                    Or Image URL (optional)
                  </Label>
                  <Input
                    id="settings-avatar"
                    type="url"
                    value={isDataAvatar ? '' : avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder={
                      isDataAvatar
                        ? 'Uploaded photo selected (paste URL to replace)'
                        : 'https://...'
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              {profileDirty && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setName(user?.name ?? '');
                    setAvatarUrl(user?.avatarUrl ?? '');
                  }}
                >
                  Reset
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                className="voiceone-gradient-cta border-0 font-semibold"
                disabled={
                  !profileDirty ||
                  name.trim().length < 2 ||
                  profileMutation.isPending
                }
              >
                {profileMutation.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="size-3.5" />
                    Save Profile
                  </>
                )}
              </Button>
            </div>
          </form>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Email</p>
              <p className="mt-0.5 truncate text-sm font-medium">
                {user?.email}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Plan &amp; Role</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary">{plan?.name ?? user?.planId}</Badge>
                  {user?.role === 'admin' && (
                    <Badge variant="outline" className="capitalize">
                      Admin
                    </Badge>
                  )}
                </div>
                <Link
                  href="/billing"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <CreditCard className="size-3" />
                  Manage
                </Link>
              </div>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <p className="text-[11px] text-muted-foreground">Account</p>
              <p className="mt-0.5 text-sm font-medium">
                {user?.authProvider === 'google' ? 'Google' : 'Email'} · Joined{' '}
                {formatDate(user?.createdAt)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Security & Password */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" />
            <CardTitle className="text-base">
              {hasPassword ? 'Change Password' : 'Set Account Password'}
            </CardTitle>
          </div>
          <CardDescription>
            {hasPassword
              ? 'Use a strong password with at least 8 characters.'
              : 'You signed in with Google. Set a password if you also want to sign in with email.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (canSubmitPassword) passwordMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {hasPassword && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="settings-current-pw" className="text-xs">
                    Current Password
                  </Label>
                  <div className="relative max-w-md">
                    <Input
                      id="settings-current-pw"
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Enter current password"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={
                        showCurrentPw ? 'Hide current password' : 'Show current password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="settings-new-pw" className="text-xs">
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="settings-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    placeholder="At least 8 characters"
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={
                      showNewPw ? 'Hide new password' : 'Show new password'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNewPw ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={cn(
                            'h-1 rounded-full transition-colors',
                            step <= strength.score ? strength.color : 'bg-muted',
                          )}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Strength: <span className="font-medium text-foreground">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-confirm-pw" className="text-xs">
                  Confirm New Password
                </Label>
                <Input
                  id="settings-confirm-pw"
                  type={showNewPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                />
                {passwordsMismatch && (
                  <p className="text-[11px] text-destructive">
                    Passwords do not match.
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={!canSubmitPassword || passwordMutation.isPending}
              >
                {passwordMutation.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Shield className="size-3.5" />
                    {hasPassword ? 'Update Password' : 'Set Password'}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 3. Appearance & Studio Defaults */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sliders className="size-4 text-primary" />
            <CardTitle className="text-base">
              Appearance &amp; Studio Defaults
            </CardTitle>
          </div>
          <CardDescription>
            Customize your theme and default playback behavior on this device.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <Label>Theme</Label>
              <span className="capitalize text-muted-foreground">
                {mounted ? (resolvedTheme ?? 'system') : '—'}
              </span>
            </div>
            <div className="grid max-w-sm grid-cols-3 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = mounted && theme === opt.value;
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    variant={active ? 'default' : 'outline'}
                    className={
                      active
                        ? 'voiceone-gradient-cta h-auto flex-col gap-1.5 border-0 py-2.5 font-semibold'
                        : 'h-auto flex-col gap-1.5 py-2.5'
                    }
                    onClick={() => setTheme(opt.value)}
                  >
                    <opt.icon className="size-4" />
                    <span className="text-xs">{opt.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label
                  htmlFor="pref-auto-emotion"
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium"
                >
                  <Sparkles className="size-3.5 text-primary" />
                  Auto-Emotion Speech by default
                </Label>
                <p className="text-xs text-muted-foreground">
                  Automatically detect tone and vocal emotion from your scripts.
                </p>
              </div>
              <Switch
                id="pref-auto-emotion"
                checked={prefs.autoEmotion}
                onCheckedChange={(v) => updatePref('autoEmotion', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <Label
                  htmlFor="pref-auto-play"
                  className="cursor-pointer text-sm font-medium"
                >
                  Auto-play generated audio
                </Label>
                <p className="text-xs text-muted-foreground">
                  Start playing newly generated clips automatically in the player.
                </p>
              </div>
              <Switch
                id="pref-auto-play"
                checked={prefs.autoPlay}
                onCheckedChange={(v) => updatePref('autoPlay', v)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Session & Danger Zone */}
      <Card className="border-destructive/25">
        <CardHeader>
          <CardTitle className="text-base">Session &amp; Account</CardTitle>
          <CardDescription>
            Sign out of this browser or permanently delete your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="size-4" />
            Sign Out
          </Button>

          <AlertDialog
            open={deleteOpen}
            onOpenChange={(open) => {
              setDeleteOpen(open);
              if (!open) {
                setDeleteConfirm('');
                setDeletePassword('');
              }
            }}
          >
            <AlertDialogTrigger
              render={
                <Button variant="destructive">
                  <Trash2 className="size-4" />
                  Delete Account
                </Button>
              }
            />
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-4" />
                  Delete Account Permanently
                </AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently remove your account, API keys, wallet
                  history, and generated audio records. This action cannot be
                  undone.
                </AlertDialogDescription>
              </AlertDialogHeader>

              <div className="space-y-3 py-2">
                {hasPassword && (
                  <div className="space-y-1.5">
                    <Label htmlFor="delete-account-pw" className="text-xs">
                      Current Password
                    </Label>
                    <Input
                      id="delete-account-pw"
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Enter your password"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="delete-account-confirm" className="text-xs">
                    Type <code className="font-mono font-bold">DELETE</code> to
                    confirm
                  </Label>
                  <Input
                    id="delete-account-confirm"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="DELETE"
                    autoComplete="off"
                  />
                </div>
              </div>

              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={
                    deleteConfirm.trim() !== 'DELETE' ||
                    (hasPassword && !deletePassword) ||
                    deleteMutation.isPending
                  }
                  onClick={() => deleteMutation.mutate()}
                >
                  {deleteMutation.isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Permanently'
                  )}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
