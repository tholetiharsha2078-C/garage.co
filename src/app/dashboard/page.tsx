import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { getIstTodayBoundsIso } from '@/lib/workshop';
import { fetchGarageDueReminders } from '@/lib/retention';
import { HomeActionCenter } from '@/components/dashboard/home-action-center';
import type { AppointmentStatus, AppointmentWithDetails } from '@/types/database';

export default async function DashboardHomePage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const supabase = await createClient();
  const { startIso, endIso } = getIstTodayBoundsIso();

  const [
    floorJobsRes,
    readyJobsRes,
    todaysInvoicesRes,
    todaysKhataRes,
    appointmentsRes,
    mechanicsRes,
    partsRes,
    duesRes,
    allDueReminders,
    ownerProfitRes,
  ] = await Promise.all([
    supabase
      .from('job_cards')
      .select('id', { count: 'exact', head: true })
      .eq('garage_id', garage.id)
      .neq('status', 'delivered'),
    supabase
      .from('job_cards')
      .select('id', { count: 'exact', head: true })
      .eq('garage_id', garage.id)
      .eq('status', 'ready'),
    supabase
      .from('invoices')
      .select('paid_amount')
      .eq('garage_id', garage.id)
      .gte('created_at', startIso)
      .lte('created_at', endIso),
    supabase
      .from('khata_payments')
      .select('amount')
      .eq('garage_id', garage.id)
      .gte('created_at', startIso)
      .lte('created_at', endIso),
    supabase
      .from('appointments')
      .select(
        'id, garage_id, customer_id, vehicle_id, requested_date, time_slot, service_type, notes, status, created_at, customer:customers(id, name, phone), vehicle:vehicles(id, reg_number, brand_model, type, last_odometer)'
      )
      .eq('garage_id', garage.id)
      .in('status', ['pending', 'confirmed'])
      .order('requested_date', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('staff_users')
      .select('id, name')
      .eq('garage_id', garage.id)
      .eq('is_active', true)
      .eq('role', 'mechanic')
      .order('name', { ascending: true }),
    supabase
      .from('inventory_parts')
      .select('id, part_name, stock_qty, low_stock_threshold')
      .eq('garage_id', garage.id)
      .limit(200),
    supabase
      .from('customers')
      .select('id, name, phone, pending_dues')
      .eq('garage_id', garage.id)
      .gt('pending_dues', 0)
      .order('pending_dues', { ascending: false })
      .limit(25),
    fetchGarageDueReminders(supabase, garage),
    staff.role === 'owner'
      ? supabase.rpc('get_owner_today_profit')
      : Promise.resolve({ data: undefined }),
  ]);

  const invoiceCollection = (todaysInvoicesRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.paid_amount ?? 0),
    0
  );
  const khataCollection = (todaysKhataRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.amount ?? 0),
    0
  );
  const todaysCollection = invoiceCollection + khataCollection;

  const lowStockParts = (partsRes.data ?? []).filter(
    (p) => p.stock_qty <= p.low_stock_threshold
  );

  const followUpReminders = allDueReminders.filter(
    (r) => r.reminderType !== 'lost_customer'
  );

  const appointments: AppointmentWithDetails[] = (
    appointmentsRes.data ?? []
  ).map((row) => {
    const cust = Array.isArray(row.customer) ? row.customer[0] : row.customer;
    const veh = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
    return {
      id: row.id,
      garage_id: row.garage_id,
      customer_id: row.customer_id,
      vehicle_id: row.vehicle_id,
      requested_date: row.requested_date,
      time_slot: row.time_slot as 'morning' | 'afternoon',
      service_type: row.service_type,
      notes: row.notes ?? null,
      status: row.status as AppointmentStatus,
      created_at: row.created_at,
      customer: cust
        ? { id: cust.id, name: cust.name, phone: cust.phone }
        : null,
      vehicle: veh
        ? {
            id: veh.id,
            reg_number: veh.reg_number,
            brand_model: veh.brand_model,
            type: veh.type,
            last_odometer: Number(veh.last_odometer ?? 0),
          }
        : null,
    };
  });

  const pendingBookingsCount = appointments.filter(
    (a) => a.status === 'pending'
  ).length;

  // SECURITY: get_owner_today_profit(), inventory_part_costs, and invoice_item_costs
  // are NEVER queried or rendered for billing or mechanic roles.
  const todaysRealProfit =
    staff.role === 'owner' ? Number(ownerProfitRes.data ?? 0) : undefined;

  return (
    <HomeActionCenter
      garage={garage}
      staffId={staff.id}
      role={staff.role}
      staffName={staff.name}
      vehiclesOnFloor={floorJobsRes.count ?? 0}
      readyForPickup={readyJobsRes.count ?? 0}
      todaysCollection={todaysCollection}
      todaysRealProfit={todaysRealProfit}
      pendingBookingsCount={pendingBookingsCount}
      appointments={appointments}
      mechanics={(mechanicsRes.data ?? []).map((m) => ({
        id: m.id,
        name: m.name,
      }))}
      followUpReminders={followUpReminders}
      lowStockParts={lowStockParts}
      pendingDuesCustomers={(duesRes.data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        pending_dues: Number(c.pending_dues ?? 0),
      }))}
    />
  );
}
