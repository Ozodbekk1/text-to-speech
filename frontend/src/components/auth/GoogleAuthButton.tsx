'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getSafeRedirectPath } from '@/lib/utils/format';

export function getOAuthErrorMessage(code: string | null): string | null {
  switch (code) {
    case 'google_not_configured':
      return 'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env and restart the backend.';
    case 'google_cancelled':
      return 'Google sign-in was cancelled. You can try again or sign in with your email and password.';
    case 'google_state_mismatch':
      return 'Your Google sign-in session expired or could not be verified. Please try again.';
    case 'account_suspended':
      return 'Your account has been suspended by an administrator. Please contact support.';
    case 'google_auth_failed':
      return 'Unable to complete Google sign-in right now. Please try again.';
    default:
      return null;
  }
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  redirectTo?: string | null;
  disabled?: boolean;
}

export function GoogleAuthButton({
  mode,
  redirectTo,
  disabled = false,
}: GoogleAuthButtonProps) {
  const [navigating, setNavigating] = React.useState(false);

  const handleClick = () => {
    if (disabled || navigating) return;
    setNavigating(true);
    const safeRedirect = getSafeRedirectPath(redirectTo, '/dashboard');
    const params = new URLSearchParams({
      source: mode,
      redirect: safeRedirect,
    });
    window.location.assign(`/api/auth/google?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        onClick={handleClick}
        disabled={disabled || navigating}
      >
        {navigating ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Redirecting to Google...
          </>
        ) : (
          <>
            <GoogleMark />
            {mode === 'register' ? 'Sign up with Google' : 'Continue with Google'}
          </>
        )}
      </Button>

      <div className="relative flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or continue with email</span>
        <Separator className="flex-1" />
      </div>
    </div>
  );
}
