import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { WorkshopBoard } from '@/components/workshop/WorkshopBoard';
import type { JobCardWithDetails, JobStatus, VehicleType } from '@/types/database';

export default async function JobsBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const params = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from('job_cards')
    .select(
      `
      id, garage_id, vehicle_id, assigned_mechanic_id, status, odometer_reading,
      customer_complaints, intake_media_urls, mechanic_notes, completed_at, created_at,
      vehicle:vehicles(
        id, reg_number, type, brand_model,
        customer:customers(id, name, phone)
      ),
      mechanic:staff_users!job_cards_assigned_mechanic_id_fkey(id, name, phone)
    `
    )
    .eq('garage_id', garage.id)
    .order('created_at', { ascending: false });

  const initialJobs: JobCardWithDetails[] = (data ?? []).map((row) => {
    const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
    const cust = v
      ? Array.isArray(v.customer)
        ? v.customer[0]
        : v.customer
      : null;
    const mech = Array.isArray(row.mechanic) ? row.mechanic[0] : row.mechanic;

    return {
      id: row.id,
      garage_id: row.garage_id,
      vehicle_id: row.vehicle_id,
      assigned_mechanic_id: row.assigned_mechanic_id,
      status: row.status as JobStatus,
      odometer_reading: row.odometer_reading,
      customer_complaints: row.customer_complaints,
      intake_media_urls: row.intake_media_urls ?? [],
      mechanic_notes: row.mechanic_notes,
      completed_at: row.completed_at,
      created_at: row.created_at,
      vehicle: v
        ? {
            id: v.id,
            reg_number: v.reg_number,
            type: v.type as VehicleType,
            brand_model: v.brand_model,
            customer: cust
              ? {
                  id: cust.id,
                  name: cust.name,
                  phone: cust.phone,
                }
              : null,
          }
        : null,
      mechanic: mech
        ? {
            id: mech.id,
            name: mech.name,
            phone: mech.phone,
          }
        : null,
    };
  });

  return (
    <WorkshopBoard
      garageId={garage.id}
      initialJobs={initialJobs}
      initialStatusFilter={params.status}
    />
  );
}
