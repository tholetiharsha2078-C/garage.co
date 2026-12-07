'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, Rocket, Sparkles } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import { slugifyGarageName } from '@/lib/utils';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/components/logout-button';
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

const RESERVED_GARAGE_SLUGS = new Set([
  'login',
  'signup',
  'onboarding',
  'dashboard',
  'mechanic',
  'api',
  'admin',
  'settings',
  'auth',
  'public',
  'static',
  'assets',
  'favicon.ico',
  'manifest.webmanifest',
  'robots.txt',
  'sitemap.xml',
]);

const onboardingSchema = z.object({
  garageName: z
    .string()
    .trim()
    .min(2, 'Garage name must be at least 2 characters.'),
  garageSlug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters.')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Use lowercase letters, numbers, and hyphens only.'
    )
    .refine(
      (slug) => !RESERVED_GARAGE_SLUGS.has(slug.toLowerCase()),
      'That URL slug is reserved by Garage.co. Choose a different showroom slug.'
    ),
  ownerName: z
    .string()
    .trim()
    .min(2, 'Owner name must be at least 2 characters.'),
  phone: z.string().trim().min(8, 'Enter a valid mobile number.'),
  upiId: z.string().trim().optional(),
  gstNumber: z.string().trim().optional(),
});

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

export function OnboardingForm({ userEmail }: { userEmail: string | null }) {
  const router = useRouter();
  const { t } = useI18n();
  const [slugManuallyEdited, setSlugManuallyEdited] = React.useState(false);
  const [slugPreview, setSlugPreview] = React.useState('');
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [successState, setSuccessState] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      garageName: '',
      garageSlug: '',
      ownerName: '',
      phone: '',
      upiId: '',
      gstNumber: '',
    },
  });

  const onSubmit = async (values: OnboardingFormValues) => {
    setServerError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('create_garage_and_owner', {
        p_garage_name: values.garageName,
        p_garage_slug: values.garageSlug,
        p_owner_name: values.ownerName,
        p_phone: values.phone,
        p_upi_id: values.upiId ? values.upiId : null,
        p_gst_number: values.gstNumber ? values.gstNumber : null,
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      setSuccessState(true);
      setTimeout(() => {
        router.replace('/dashboard');
        router.refresh();
      }, 1100);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Failed to create garage.'
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <LogoutButton showLabel={false} size="icon" variant="outline" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-8">
        <Card className="w-full">
          {successState ? (
            <CardContent className="p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h1 className="text-2xl font-extrabold text-foreground">
                {t.onboardingSuccessTitle}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {t.onboardingSuccessDesc}
              </p>
            </CardContent>
          ) : (
            <>
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="rose">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t.onboardingBadge}
                  </Badge>
                  {userEmail && (
                    <span className="text-xs text-muted-foreground">
                      {userEmail}
                    </span>
                  )}
                </div>
                <CardTitle className="text-2xl font-bold">
                  {t.onboardingTitle}
                </CardTitle>
                <CardDescription>{t.onboardingSubtitle}</CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {serverError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{serverError}</span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="garageName">{t.garageNameLabel} *</Label>
                      <Input
                        id="garageName"
                        placeholder={t.garageNamePlaceholder}
                        {...register('garageName', {
                          onChange: (e) => {
                            if (!slugManuallyEdited) {
                              const nextSlug = slugifyGarageName(e.target.value);
                              setSlugPreview(nextSlug);
                              setValue('garageSlug', nextSlug, {
                                shouldValidate: e.target.value.length > 1,
                              });
                            }
                          },
                        })}
                      />
                      {errors.garageName && (
                        <p className="text-xs text-destructive">
                          {errors.garageName.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="garageSlug">{t.garageSlugLabel} *</Label>
                      <Input
                        id="garageSlug"
                        placeholder="sri-sai-motors"
                        {...register('garageSlug', {
                          onChange: (e) => {
                            setSlugManuallyEdited(true);
                            const cleaned = e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, '');
                            setSlugPreview(cleaned);
                            setValue('garageSlug', cleaned, {
                              shouldValidate: true,
                            });
                          },
                        })}
                      />
                      <p className="font-mono text-xs text-muted-foreground">
                        {t.slugPreviewPrefix}
                        <span className="font-semibold text-foreground">
                          {slugPreview || 'your-garage'}
                        </span>
                      </p>
                      {errors.garageSlug && (
                        <p className="text-xs text-destructive">
                          {errors.garageSlug.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ownerName">{t.ownerNameLabel} *</Label>
                      <Input
                        id="ownerName"
                        placeholder={t.ownerNamePlaceholder}
                        {...register('ownerName')}
                      />
                      {errors.ownerName && (
                        <p className="text-xs text-destructive">
                          {errors.ownerName.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="phone">{t.phoneLabel} *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder={t.phonePlaceholder}
                        {...register('phone')}
                      />
                      {errors.phone && (
                        <p className="text-xs text-destructive">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="upiId">
                        {t.upiIdLabel}{' '}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({t.optional})
                        </span>
                      </Label>
                      <Input
                        id="upiId"
                        placeholder={t.upiIdPlaceholder}
                        {...register('upiId')}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="gstNumber">
                        {t.gstNumberLabel}{' '}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({t.optional})
                        </span>
                      </Label>
                      <Input
                        id="gstNumber"
                        placeholder={t.gstNumberPlaceholder}
                        {...register('gstNumber')}
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="mt-2 w-full"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t.settingUpGarage}</span>
                      </>
                    ) : (
                      <>
                        <Rocket className="h-4 w-4" />
                        <span>{t.launchGarageButton}</span>
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
