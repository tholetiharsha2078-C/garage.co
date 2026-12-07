import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { LanguageProvider } from '@/lib/i18n';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import type { StaffOption } from '@/types/database';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const supabase = await createClient();
  const { data: mechanicRows } = await supabase
    .from('staff_users')
    .select('id, name, phone, role, is_active')
    .eq('garage_id', garage.id)
    .eq('role', 'mechanic')
    .eq('is_active', true)
    .order('name', { ascending: true });

  const mechanics: StaffOption[] = (mechanicRows ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    phone: m.phone,
    role: m.role as StaffOption['role'],
    is_active: Boolean(m.is_active),
  }));

  return (
    <LanguageProvider
      initialLocale={staff.preferred_language}
      syncWithDatabase={true}
    >
      <DashboardShell garage={garage} staff={staff} mechanics={mechanics}>
        {children}
      </DashboardShell>
    </LanguageProvider>
  );
}
