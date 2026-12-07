import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import {
  MechanicShell,
  type MechanicAssignedJob,
} from '@/components/mechanic/mechanic-shell';
import type { JobStatus, VehicleType } from '@/types/database';

export default async function MechanicPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role !== 'mechanic') {
    redirect('/dashboard');
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('job_cards')
    .select(
      `
      id, status, customer_complaints, intake_media_urls, created_at,
      vehicle:vehicles(id, reg_number, type, brand_model)
    `
    )
    .eq('garage_id', garage.id)
    .eq('assigned_mechanic_id', staff.id)
    .neq('status', 'delivered')
    .order('created_at', { ascending: false });

  const initialJobs: MechanicAssignedJob[] = (data ?? []).map((row) => {
    const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
    return {
      id: row.id,
      status: row.status as JobStatus,
      customer_complaints: row.customer_complaints,
      intake_media_urls: row.intake_media_urls ?? [],
      created_at: row.created_at,
      vehicle: v
        ? {
            id: v.id,
            reg_number: v.reg_number,
            type: v.type as VehicleType,
            brand_model: v.brand_model,
          }
        : null,
    };
  });

  return (
    <MechanicShell garage={garage} staff={staff} initialJobs={initialJobs} />
  );
}
