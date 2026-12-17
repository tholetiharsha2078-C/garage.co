'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, ArrowLeft, Loader2, Mail, MailCheck } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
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

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

type ForgotValues = z.infer<typeof forgotSchema>;

const emptySubscribe = () => () => {};

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const isExpiredLink = React.useSyncExternalStore(
    emptySubscribe,
    () => new URLSearchParams(window.location.search).get('error') === 'expired',
    () => false
  );
  const [sentEmail, setSentEmail] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const displayedError =
    serverError ??
    (isExpiredLink ? t.resetLinkExpiredDesc : null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotValues) => {
    setServerError(null);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(
        values.email,
        { redirectTo }
      );
      if (error) {
        setServerError(error.message);
        return;
      }
      setSentEmail(values.email);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link href="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl font-bold">
              {t.forgotPasswordTitle}
            </CardTitle>
            <CardDescription>{t.forgotPasswordSubtitle}</CardDescription>
          </CardHeader>

          <CardContent>
            {sentEmail ? (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <MailCheck className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-foreground">
                    {t.resetEmailSentTitle}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t.resetEmailSentDesc}{' '}
                    <span className="font-semibold text-foreground">
                      {sentEmail}
                    </span>
                  </p>
                </div>
                <Link href="/login" className="block pt-2">
                  <Button variant="outline" className="w-full">
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t.backToLogin}</span>
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {displayedError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{displayedError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">{t.emailLabel}</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder={t.emailPlaceholder}
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t.sendingResetLink}</span>
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" />
                      <span>{t.sendResetLinkBtn}</span>
                    </>
                  )}
                </Button>

                <div className="text-center pt-1">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.backToLogin}</span>
                  </Link>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
