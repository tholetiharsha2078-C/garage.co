'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function LogoutButton({
  variant = 'outline',
  size = 'sm',
  showLabel = true,
  className,
}: {
  variant?: 'default' | 'outline' | 'ghost' | 'secondary' | 'destructive';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  showLabel?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = React.useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace('/login');
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={loading}
      onClick={handleLogout}
      className={cn(className)}
      aria-label={t.logout}
    >
      <LogOut className="h-4 w-4 shrink-0" />
      {showLabel && (
        <span>{loading ? t.loggingOut : t.logout}</span>
      )}
    </Button>
  );
}
