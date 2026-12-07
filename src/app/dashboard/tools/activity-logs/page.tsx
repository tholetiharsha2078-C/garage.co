import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { ActivityLogsView } from '@/components/tools/ActivityLogsView';
import type { ActivityLogRecord, StaffRole } from '@/types/database';

export default async function ActivityLogsPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  // Strictly Owner Only
  if (staff.role !== 'owner') {
    redirect(staff.role === 'mechanic' ? '/mechanic' : '/dashboard');
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('activity_logs')
    .select(
      'id, garage_id, staff_id, action, metadata, created_at, staff:staff_users(name, role)'
    )
    .eq('garage_id', garage.id)
    .order('created_at', { ascending: false })
    .limit(200);

  const logs: ActivityLogRecord[] = (data ?? []).map((row) => {
    const st = Array.isArray(row.staff) ? row.staff[0] : row.staff;
    return {
      id: row.id,
      garage_id: row.garage_id,
      staff_id: row.staff_id,
      action: row.action,
      metadata:
        row.metadata && typeof row.metadata === 'object'
          ? (row.metadata as Record<string, unknown>)
          : {},
      created_at: row.created_at,
      staff_name: row.staff_id === null ? 'Customer Portal' : (st?.name ?? 'Staff'),
      staff_role: (st?.role as StaffRole) ?? 'owner',
    };
  });

  return <ActivityLogsView logs={logs} />;
}
