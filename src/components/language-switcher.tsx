'use client';

import { useI18n } from '@/lib/i18n';
import type { LanguageCode } from '@/types/database';
import { cn } from '@/lib/utils';

const LANGUAGES: { code: LanguageCode; label: string; ariaLabel: string }[] = [
  { code: 'en', label: 'EN', ariaLabel: 'English' },
  { code: 'hi', label: 'हिं', ariaLabel: 'Hindi' },
  { code: 'kn', label: 'ಕ', ariaLabel: 'Kannada' },
];

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, isSyncing } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={cn(
        'inline-flex items-center rounded-xl border border-border bg-muted p-0.5',
        className
      )}
    >
      {LANGUAGES.map((lang) => {
        const active = locale === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            disabled={isSyncing}
            onClick={() => void setLocale(lang.code)}
            aria-label={lang.ariaLabel}
            aria-pressed={active}
            className={cn(
              'rounded-lg px-2 py-1 text-xs font-bold transition-all cursor-pointer disabled:opacity-60',
              active
                ? 'bg-card text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {lang.label}
          </button>
        );
      })}
    </div>
  );
}
