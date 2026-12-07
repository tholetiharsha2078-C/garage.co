import type { SupabaseClient } from '@supabase/supabase-js';
import type { DueReminderItem, Garage } from '@/types/database';
import { getIstTodayDateString } from '@/lib/workshop';

function addDaysIso(baseDateIso: string, days: number): string {
  const d = new Date(`${baseDateIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffDays(targetIso: string, todayIso: string): number {
  const tMs = new Date(`${targetIso}T00:00:00Z`).getTime();
  const cMs = new Date(`${todayIso}T00:00:00Z`).getTime();
  return Math.round((tMs - cMs) / (1000 * 60 * 60 * 24));
}

export async function fetchGarageDueReminders(
  supabase: SupabaseClient,
  garage: Garage
): Promise<DueReminderItem[]> {
  const todayIst = getIstTodayDateString();
  const serviceCutoff = addDaysIso(todayIst, 7);
  const docCutoff = addDaysIso(todayIst, 15);
  const warrantyCutoff = addDaysIso(todayIst, 30);
  const lostCutoff = addDaysIso(todayIst, -180);

  const [vehiclesRes, warrantiesRes, jobsRes, invoicesRes, logsRes] =
    await Promise.all([
      supabase
        .from('vehicles')
        .select(
          'id, customer_id, reg_number, brand_model, next_service_date, insurance_expiry, puc_expiry, customer:customers(id, name, phone)'
        )
        .eq('garage_id', garage.id),
      supabase
        .from('warranties')
        .select(
          'id, customer_id, vehicle_id, part_name, expiry_date, customer:customers(id, name, phone), vehicle:vehicles(id, reg_number, brand_model)'
        )
        .eq('garage_id', garage.id)
        .gte('expiry_date', todayIst)
        .lte('expiry_date', warrantyCutoff),
      supabase
        .from('job_cards')
        .select('vehicle_id, created_at, vehicle:vehicles(customer_id)')
        .eq('garage_id', garage.id),
      supabase
        .from('invoices')
        .select('customer_id, created_at')
        .eq('garage_id', garage.id),
      supabase
        .from('reminder_logs')
        .select('customer_id, vehicle_id, reminder_type')
        .eq('garage_id', garage.id)
        .eq('sent_date_ist', todayIst),
    ]);

  const sentSet = new Set(
    (logsRes.data ?? []).map(
      (l) => `${l.customer_id}:${l.vehicle_id ?? 'none'}:${l.reminder_type}`
    )
  );

  const reminders: DueReminderItem[] = [];
  const primaryVehicleByCustomer = new Map<
    string,
    { id: string; reg_number: string; brand_model: string; name: string; phone: string }
  >();

  for (const v of vehiclesRes.data ?? []) {
    const cust = Array.isArray(v.customer) ? v.customer[0] : v.customer;
    if (!cust) continue;

    if (!primaryVehicleByCustomer.has(cust.id)) {
      primaryVehicleByCustomer.set(cust.id, {
        id: v.id,
        reg_number: v.reg_number,
        brand_model: v.brand_model,
        name: cust.name,
        phone: cust.phone,
      });
    }

    if (v.next_service_date && v.next_service_date <= serviceCutoff) {
      const sentToday = sentSet.has(`${cust.id}:${v.id}:service_due`);
      reminders.push({
        key: `service_due:${cust.id}:${v.id}`,
        reminderType: 'service_due',
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        vehicleId: v.id,
        regNumber: v.reg_number,
        brandModel: v.brand_model,
        dueDate: v.next_service_date,
        daysDelta: diffDays(v.next_service_date, todayIst),
        sentToday,
      });
    }

    if (garage.enabled_modules.doc_reminders) {
      if (v.insurance_expiry && v.insurance_expiry <= docCutoff) {
        reminders.push({
          key: `insurance_expiry:${cust.id}:${v.id}`,
          reminderType: 'insurance_expiry',
          customerId: cust.id,
          customerName: cust.name,
          customerPhone: cust.phone,
          vehicleId: v.id,
          regNumber: v.reg_number,
          brandModel: v.brand_model,
          dueDate: v.insurance_expiry,
          daysDelta: diffDays(v.insurance_expiry, todayIst),
          sentToday: sentSet.has(`${cust.id}:${v.id}:insurance_expiry`),
        });
      }

      if (v.puc_expiry && v.puc_expiry <= docCutoff) {
        reminders.push({
          key: `puc_expiry:${cust.id}:${v.id}`,
          reminderType: 'puc_expiry',
          customerId: cust.id,
          customerName: cust.name,
          customerPhone: cust.phone,
          vehicleId: v.id,
          regNumber: v.reg_number,
          brandModel: v.brand_model,
          dueDate: v.puc_expiry,
          daysDelta: diffDays(v.puc_expiry, todayIst),
          sentToday: sentSet.has(`${cust.id}:${v.id}:puc_expiry`),
        });
      }
    }
  }

  for (const w of warrantiesRes.data ?? []) {
    const cust = Array.isArray(w.customer) ? w.customer[0] : w.customer;
    const veh = Array.isArray(w.vehicle) ? w.vehicle[0] : w.vehicle;
    if (!cust || !w.expiry_date) continue;

    reminders.push({
      key: `warranty_expiry:${cust.id}:${w.id}`,
      reminderType: 'warranty_expiry',
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      vehicleId: w.vehicle_id,
      regNumber: veh?.reg_number ?? null,
      brandModel: veh?.brand_model ?? null,
      partName: w.part_name,
      dueDate: w.expiry_date,
      daysDelta: diffDays(w.expiry_date, todayIst),
      sentToday: sentSet.has(
        `${cust.id}:${w.vehicle_id ?? 'none'}:warranty_expiry`
      ),
    });
  }

  // Lost customers (> 180 days since last job card or invoice)
  const lastVisitByCustomer = new Map<string, string>();
  const recordVisit = (customerId: string | null | undefined, ts: string) => {
    if (!customerId || !ts) return;
    const datePart = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(ts));
    const prev = lastVisitByCustomer.get(customerId);
    if (!prev || datePart > prev) {
      lastVisitByCustomer.set(customerId, datePart);
    }
  };

  for (const jc of jobsRes.data ?? []) {
    const veh = Array.isArray(jc.vehicle) ? jc.vehicle[0] : jc.vehicle;
    recordVisit(veh?.customer_id, jc.created_at);
  }
  for (const inv of invoicesRes.data ?? []) {
    recordVisit(inv.customer_id, inv.created_at);
  }

  for (const [customerId, lastVisitDate] of lastVisitByCustomer.entries()) {
    if (lastVisitDate < lostCutoff) {
      const info = primaryVehicleByCustomer.get(customerId);
      if (!info) continue;
      reminders.push({
        key: `lost_customer:${customerId}:${info.id}`,
        reminderType: 'lost_customer',
        customerId,
        customerName: info.name,
        customerPhone: info.phone,
        vehicleId: info.id,
        regNumber: info.reg_number,
        brandModel: info.brand_model,
        dueDate: lastVisitDate,
        daysDelta: diffDays(lastVisitDate, todayIst),
        sentToday: sentSet.has(`${customerId}:${info.id}:lost_customer`),
      });
    }
  }

  return reminders.sort((a, b) => a.daysDelta - b.daysDelta);
}
