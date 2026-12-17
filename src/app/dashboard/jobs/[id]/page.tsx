import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { JobCardDetailView } from '@/components/workshop/JobCardDetailView';
import type {
  InventoryPartOption,
  JobCardWithDetails,
  JobItemRecord,
  JobItemType,
  JobStatus,
  StaffOption,
  VehicleType,
} from '@/types/database';

export default async function JobDetailPage({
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

  const [jobRes, itemsRes, mechanicsRes, partsRes, existingInvoiceRes] =
    await Promise.all([
      supabase
        .from('job_cards')
        .select(
          `
          id, garage_id, vehicle_id, assigned_mechanic_id, status, odometer_reading,
          customer_complaints, intake_media_urls, mechanic_notes, completed_at, created_at,
          service_preset, estimated_duration_mins, work_started_at, estimated_completion_at, is_delayed, delay_notified_at,
          vehicle:vehicles(
            id, reg_number, type, brand_model, insurance_expiry, puc_expiry,
            customer:customers(id, name, phone)
          ),
          mechanic:staff_users!job_cards_assigned_mechanic_id_fkey(id, name, phone)
        `
        )
        .eq('id', id)
        .eq('garage_id', garage.id)
        .maybeSingle(),
      supabase
        .from('job_items')
        .select(
          'id, garage_id, job_card_id, item_type, part_id, description, qty, unit_price, is_customer_provided, approval_status, created_at'
        )
        .eq('job_card_id', id)
        .eq('garage_id', garage.id)
        .order('created_at', { ascending: true }),
      supabase
        .from('staff_users')
        .select('id, name, phone, role, is_active')
        .eq('garage_id', garage.id)
        .eq('role', 'mechanic')
        .eq('is_active', true)
        .order('name', { ascending: true }),
      supabase
        .from('inventory_parts')
        .select('id, part_name, category, selling_price, stock_qty')
        .eq('garage_id', garage.id)
        .order('part_name', { ascending: true }),
      supabase
        .from('invoices')
        .select('id')
        .eq('garage_id', garage.id)
        .eq('job_card_id', id)
        .maybeSingle(),
    ]);

  if (!jobRes.data) {
    notFound();
  }

  const row = jobRes.data;
  const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
  const cust = v
    ? Array.isArray(v.customer)
      ? v.customer[0]
      : v.customer
    : null;
  const mech = Array.isArray(row.mechanic) ? row.mechanic[0] : row.mechanic;

  const initialJob: JobCardWithDetails = {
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
    service_preset: row.service_preset,
    estimated_duration_mins: row.estimated_duration_mins,
    work_started_at: row.work_started_at,
    estimated_completion_at: row.estimated_completion_at,
    is_delayed: Boolean(row.is_delayed),
    delay_notified_at: row.delay_notified_at,
    vehicle: v
      ? {
          id: v.id,
          reg_number: v.reg_number,
          type: v.type as VehicleType,
          brand_model: v.brand_model,
          insurance_expiry: v.insurance_expiry,
          puc_expiry: v.puc_expiry,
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

  const initialItems: JobItemRecord[] = (itemsRes.data ?? []).map((it) => ({
    id: it.id,
    garage_id: it.garage_id,
    job_card_id: it.job_card_id,
    item_type: it.item_type as JobItemType,
    part_id: it.part_id,
    description: it.description,
    qty: Number(it.qty ?? 1),
    unit_price: Number(it.unit_price ?? 0),
    is_customer_provided: Boolean(it.is_customer_provided),
    approval_status: it.approval_status as JobItemRecord['approval_status'],
    created_at: it.created_at,
  }));

  const mechanics: StaffOption[] = (mechanicsRes.data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    phone: m.phone,
    role: m.role as StaffOption['role'],
    is_active: Boolean(m.is_active),
  }));

  const parts: InventoryPartOption[] = (partsRes.data ?? []).map((p) => ({
    id: p.id,
    part_name: p.part_name,
    category: p.category as InventoryPartOption['category'],
    selling_price: Number(p.selling_price ?? 0),
    stock_qty: Number(p.stock_qty ?? 0),
  }));

  return (
    <JobCardDetailView
      garage={garage}
      initialJob={initialJob}
      initialItems={initialItems}
      mechanics={mechanics}
      parts={parts}
      existingInvoiceId={existingInvoiceRes.data?.id ?? null}
    />
  );
}
