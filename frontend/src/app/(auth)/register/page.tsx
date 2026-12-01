'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react';
import { toast } from 'sonner';
import {
  registerSchema,
  type RegisterFormValues,
} from '@/lib/validation/schemas';
import { useAuth } from '@/providers/app-providers';
import { ApiError } from '@/lib/api/api.errors';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register: registerUser } = useAuth();

  const [showPassword, setShowPassword] = React.useState(false);
  const oauthError = getOAuthErrorMessage(searchParams.get('error'));
  const [serverError, setServerError] = React.useState<string | null>(oauthError);

  React.useEffect(() => {
    if (oauthError) setServerError(oauthError);
  }, [oauthError]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser(values.name, values.email, values.password);
      toast.success('Account created', {
        description: 'You have been started on the Free plan.',
      });
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.isConflict) {
          setServerError(
            'An account with this email already exists. Try signing in instead.',
          );
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Unable to create account. Please try again.');
      }
    }
  };

  return (
    <Card className="border-primary/20 bg-card/95 shadow-xl backdrop-blur-xl">
      <CardHeader>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Get Started
        </p>
        <CardTitle className="font-display text-2xl">Create your account</CardTitle>
        <CardDescription>
          Start free with 10,000 monthly tokens and instant access to Speech Studio.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {serverError && (
          <ErrorBanner title="Registration failed" message={serverError} />
        )}

        <GoogleAuthButton
          mode="register"
          redirectTo={searchParams.get('redirect')}
          disabled={isSubmitting}
        />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reg-name">Full name</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="Alex Morgan"
                className="pl-9"
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
            </div>
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-email"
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
            <Label htmlFor="reg-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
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

          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm">Confirm password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                className="pl-9"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-start gap-2.5">
              <Controller
                control={control}
                name="acceptTerms"
                render={({ field }) => (
                  <Checkbox
                    id="reg-terms"
                    checked={Boolean(field.value)}
                    onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                    className="mt-0.5"
                  />
                )}
              />
              <Label
                htmlFor="reg-terms"
                className="text-xs font-normal leading-relaxed text-muted-foreground"
              >
                I agree to the{' '}
                <Link href="/terms" className="font-medium text-foreground hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-medium text-foreground hover:underline">
                  Privacy Policy
                </Link>
                .
              </Label>
            </div>
            {errors.acceptTerms && (
              <p className="text-xs text-destructive">
                {errors.acceptTerms.message}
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
                Creating account...
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <Separator />

      <CardFooter className="justify-center pt-4 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          href="/login"
          className="ml-1 font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <RequireGuest>
      <React.Suspense fallback={<Skeleton className="h-[520px] rounded-xl" />}>
        <RegisterFormContent />
      </React.Suspense>
    </RequireGuest>
  );
}
