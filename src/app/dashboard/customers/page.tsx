import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { fetchGarageDueReminders } from '@/lib/retention';
import {
  CustomersDirectoryView,
  type CustomerDirectoryItem,
} from '@/components/customers/CustomersDirectoryView';
import type { VehicleType } from '@/types/database';

export default async function CustomersPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const supabase = await createClient();

  const [custRes, jobsRes, dueReminders] = await Promise.all([
    supabase
      .from('customers')
      .select(
        `
        id, name, phone, pending_dues,
        vehicles(id, reg_number, type, brand_model)
      `
      )
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('job_cards')
      .select('created_at, vehicle:vehicles(customer_id)')
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: false })
      .limit(500),
    fetchGarageDueReminders(supabase, garage),
  ]);

  const lastVisitByCustomer = new Map<string, string>();
  for (const jc of jobsRes.data ?? []) {
    const veh = Array.isArray(jc.vehicle) ? jc.vehicle[0] : jc.vehicle;
    if (!veh?.customer_id) continue;
    const istDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(jc.created_at));
    if (!lastVisitByCustomer.has(veh.customer_id)) {
      lastVisitByCustomer.set(veh.customer_id, istDate);
    }
  }

  const customers: CustomerDirectoryItem[] = (custRes.data ?? []).map((c) => {
    const vehList = Array.isArray(c.vehicles) ? c.vehicles : [];
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      pending_dues: Number(c.pending_dues ?? 0),
      last_visit_date: lastVisitByCustomer.get(c.id) ?? null,
      vehicles: vehList.map((v) => ({
        id: v.id,
        reg_number: v.reg_number,
        type: v.type as VehicleType,
        brand_model: v.brand_model,
      })),
    };
  });

  return (
    <CustomersDirectoryView
      garage={garage}
      staffId={staff.id}
      customers={customers}
      dueReminders={dueReminders}
    />
  );
}
