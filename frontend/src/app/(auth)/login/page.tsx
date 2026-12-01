'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { loginSchema, type LoginFormValues } from '@/lib/validation/schemas';
import { useAuth } from '@/providers/app-providers';
import { ApiError } from '@/lib/api/api.errors';
import { getSafeRedirectPath } from '@/lib/utils/format';
import { RequireGuest } from '@/components/auth/AuthGuards';
import {
  GoogleAuthButton,
  getOAuthErrorMessage,
} from '@/components/auth/GoogleAuthButton';
import { ErrorBanner } from '@/components/common/FeedbackBlocks';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [showPassword, setShowPassword] = React.useState(false);
  const oauthError = getOAuthErrorMessage(searchParams.get('error'));
  const [serverError, setServerError] = React.useState<string | null>(oauthError);

  React.useEffect(() => {
    if (oauthError) setServerError(oauthError);
  }, [oauthError]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await login(values.email, values.password);
      toast.success(`Welcome back, ${session.user.name}`);
      const redirectTo = getSafeRedirectPath(
        searchParams.get('redirect'),
        '/dashboard',
      );
      router.replace(redirectTo);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.isForbidden) {
          setServerError(
            'Your account has been suspended by an administrator. Please contact support.',
          );
        } else if (err.isUnauthorized) {
          setServerError(err.message || 'Invalid email address or password.');
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <Card className="border-primary/20 bg-card/95 shadow-xl backdrop-blur-xl">
      <CardHeader>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Sign In
        </p>
        <CardTitle className="font-display text-2xl">Welcome back</CardTitle>
        <CardDescription>
          Sign in to open Speech Studio, manage your clips, and track your tokens.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {serverError && (
          <ErrorBanner title="Sign-in failed" message={serverError} />
        )}

        <GoogleAuthButton
          mode="login"
          redirectTo={searchParams.get('redirect')}
          disabled={isSubmitting}
        />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                className="pl-9"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </div>
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pl-9 pr-10"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                {showPassword ? (
                  <EyeOff className="size-3.5" />
                ) : (
                  <Eye className="size-3.5" />
                )}
              </Button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="voiceone-gradient-cta w-full border-0 font-semibold"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                Sign in to Studio
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <Separator />

      <CardFooter className="justify-center pt-4 text-sm text-muted-foreground">
        New to Voiceone?{' '}
        <Link
          href="/register"
          className="ml-1 font-medium text-foreground underline-offset-4 hover:underline"
        >
          Create a free account
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <RequireGuest>
      <React.Suspense fallback={<Skeleton className="h-[440px] rounded-xl" />}>
        <LoginFormContent />
      </React.Suspense>
    </RequireGuest>
  );
}
