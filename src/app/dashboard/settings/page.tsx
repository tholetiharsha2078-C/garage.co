import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import type { StaffUser } from '@/types/database';
import { SettingsView } from '@/components/dashboard/settings-view';

export default async function SettingsPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  // Strictly Owner Only
  if (staff.role !== 'owner') {
    redirect('/dashboard');
  }

  const supabase = await createClient();
  const { data: staffRows } = await supabase
    .from('staff_users')
    .select(
      'id, garage_id, auth_user_id, name, phone, role, preferred_language, commission_rate, is_active, created_at'
    )
    .eq('garage_id', garage.id)
    .order('created_at', { ascending: true });

  const staffList: StaffUser[] = (staffRows ?? []).map((row) => ({
    id: row.id,
    garage_id: row.garage_id,
    auth_user_id: row.auth_user_id,
    name: row.name,
    phone: row.phone,
    role: row.role as StaffUser['role'],
    preferred_language:
      (row.preferred_language as StaffUser['preferred_language']) ?? 'en',
    commission_rate: Number(row.commission_rate ?? 0),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
  }));

  return (
    <SettingsView
      garage={garage}
      staffList={staffList}
      currentStaffId={staff.id}
    />
  );
}
