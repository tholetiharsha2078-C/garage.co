import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { getIstTodayDateString } from '@/lib/workshop';
import { CommissionsView } from '@/components/tools/CommissionsView';
import type { MechanicCommissionRow } from '@/types/database';

export default async function CommissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; end?: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  // Strictly Owner Only
  if (staff.role !== 'owner') {
    redirect(staff.role === 'mechanic' ? '/mechanic' : '/dashboard');
  }

  if (!garage.enabled_modules.commission) {
    redirect('/dashboard');
  }

  const { start, end } = await searchParams;
  const todayIst = getIstTodayDateString();
  const startDate =
    start && /^\d{4}-\d{2}-\d{2}$/.test(start)
      ? start
      : `${todayIst.slice(0, 8)}01`;
  const endDate =
    end && /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : todayIst;

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_mechanic_commission_report', {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  const rows: MechanicCommissionRow[] = (
    (data ?? []) as {
      mechanic_id: string;
      mechanic_name: string;
      commission_rate: number;
      completed_jobs_count: number;
      total_labor_generated: number;
      commission_earned: number;
      total_paid: number;
    }[]
  ).map((r) => ({
    mechanic_id: r.mechanic_id,
    mechanic_name: r.mechanic_name,
    commission_rate: Number(r.commission_rate ?? 0),
    completed_jobs_count: Number(r.completed_jobs_count ?? 0),
    total_labor_generated: Number(r.total_labor_generated ?? 0),
    commission_earned: Number(r.commission_earned ?? 0),
    total_paid: Number(r.total_paid ?? 0),
  }));

  return (
    <CommissionsView
      garageId={garage.id}
      staffId={staff.id}
      startDate={startDate}
      endDate={endDate}
      rows={rows}
    />
  );
}
