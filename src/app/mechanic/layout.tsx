import { redirect } from 'next/navigation';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { LanguageProvider } from '@/lib/i18n';

export default async function MechanicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { staff } = ctx;

  if (staff.role !== 'mechanic') {
    redirect('/dashboard');
  }

  return (
    <LanguageProvider
      initialLocale={staff.preferred_language}
      syncWithDatabase={true}
    >
      {children}
    </LanguageProvider>
  );
}
