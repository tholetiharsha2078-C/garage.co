'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Languages,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function LandingPage() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="rose" className="mb-4 px-3 py-1 text-xs">
              <Wrench className="h-3.5 w-3.5" />
              {t.landingBadge}
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              {t.landingTitle}
            </h1>
            <p className="mt-4 text-base text-muted-foreground sm:text-lg">
              {t.landingSubtitle}
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link href="/signup" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  <span>{t.registerGarage}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  {t.garageLogin}
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            <Card className="border-border/80">
              <CardContent className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/10 text-primary">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t.feature1Title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t.feature1Desc}
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/80">
              <CardContent className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t.feature2Title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t.feature2Desc}
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/80">
              <CardContent className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Languages className="h-6 w-6" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t.feature3Title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t.feature3Desc}
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        {t.appName} &bull; {t.builtForIndia}
      </footer>
    </div>
  );
}
