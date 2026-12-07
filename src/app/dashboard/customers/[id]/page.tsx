import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import {
  CustomerDetailView,
  type CustomerInvoiceSummary,
  type CustomerJobSummary,
  type CustomerVehicleDetail,
} from '@/components/customers/CustomerDetailView';
import type {
  JobStatus,
  PaymentMode,
  ReminderLogRecord,
  ReminderType,
  VehicleType,
  WarrantyRecord,
} from '@/types/database';

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const { id } = await params;
  const supabase = await createClient();

  const [custRes, vehiclesRes, invoicesRes, warrantiesRes, logsRes] =
    await Promise.all([
      supabase
        .from('customers')
        .select('id, name, phone, pending_dues')
        .eq('id', id)
        .eq('garage_id', garage.id)
        .maybeSingle(),
      supabase
        .from('vehicles')
        .select(
          'id, reg_number, type, brand_model, last_odometer, next_service_date, insurance_expiry, puc_expiry'
        )
        .eq('customer_id', id)
        .eq('garage_id', garage.id)
        .order('reg_number', { ascending: true }),
      supabase
        .from('invoices')
        .select(
          'id, invoice_number, grand_total, paid_amount, payment_mode, created_at'
        )
        .eq('customer_id', id)
        .eq('garage_id', garage.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('warranties')
        .select(
          'id, garage_id, vehicle_id, customer_id, invoice_id, part_name, serial_number, warranty_card_photo_url, start_date, expiry_date, vendor_name, created_at'
        )
        .eq('customer_id', id)
        .eq('garage_id', garage.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('reminder_logs')
        .select(
          'id, garage_id, customer_id, vehicle_id, reminder_type, channel, status, sent_date_ist, sent_by, message_preview, created_at'
        )
        .eq('customer_id', id)
        .eq('garage_id', garage.id)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

  if (!custRes.data) {
    notFound();
  }

  const vehicleIds = (vehiclesRes.data ?? []).map((v) => v.id);
  const regByVehicleId = new Map(
    (vehiclesRes.data ?? []).map((v) => [v.id, v.reg_number])
  );

  let jobs: CustomerJobSummary[] = [];
  if (vehicleIds.length > 0) {
    const { data: jobRows } = await supabase
      .from('job_cards')
      .select('id, vehicle_id, status, customer_complaints, created_at')
      .eq('garage_id', garage.id)
      .in('vehicle_id', vehicleIds)
      .order('created_at', { ascending: false });

    jobs = (jobRows ?? []).map((j) => ({
      id: j.id,
      status: j.status as JobStatus,
      customer_complaints: j.customer_complaints,
      created_at: j.created_at,
      reg_number: regByVehicleId.get(j.vehicle_id) ?? '—',
    }));
  }

  const vehicles: CustomerVehicleDetail[] = (vehiclesRes.data ?? []).map(
    (v) => ({
      id: v.id,
      reg_number: v.reg_number,
      type: v.type as VehicleType,
      brand_model: v.brand_model,
      last_odometer: Number(v.last_odometer ?? 0),
      next_service_date: v.next_service_date,
      insurance_expiry: v.insurance_expiry,
      puc_expiry: v.puc_expiry,
    })
  );

  const invoices: CustomerInvoiceSummary[] = (invoicesRes.data ?? []).map(
    (inv) => ({
      id: inv.id,
      invoice_number: inv.invoice_number,
      grand_total: Number(inv.grand_total ?? 0),
      paid_amount: Number(inv.paid_amount ?? 0),
      payment_mode: inv.payment_mode as PaymentMode,
      created_at: inv.created_at,
    })
  );

  const warranties: WarrantyRecord[] = (warrantiesRes.data ?? []).map((w) => ({
    id: w.id,
    garage_id: w.garage_id,
    vehicle_id: w.vehicle_id,
    customer_id: w.customer_id,
    invoice_id: w.invoice_id,
    part_name: w.part_name,
    serial_number: w.serial_number,
    warranty_card_photo_url: w.warranty_card_photo_url,
    start_date: w.start_date,
    expiry_date: w.expiry_date,
    vendor_name: w.vendor_name,
    created_at: w.created_at,
  }));

  const reminderLogs: ReminderLogRecord[] = (logsRes.data ?? []).map((l) => ({
    id: l.id,
    garage_id: l.garage_id,
    customer_id: l.customer_id,
    vehicle_id: l.vehicle_id,
    reminder_type: l.reminder_type as ReminderType,
    channel: l.channel as ReminderLogRecord['channel'],
    status: l.status as ReminderLogRecord['status'],
    sent_date_ist: l.sent_date_ist,
    sent_by: l.sent_by,
    message_preview: l.message_preview,
    created_at: l.created_at,
  }));

  return (
    <CustomerDetailView
      garageId={garage.id}
      customer={{
        id: custRes.data.id,
        name: custRes.data.name,
        phone: custRes.data.phone,
        pending_dues: Number(custRes.data.pending_dues ?? 0),
      }}
      vehicles={vehicles}
      jobs={jobs}
      invoices={invoices}
      warranties={warranties}
      reminderLogs={reminderLogs}
    />
  );
}
