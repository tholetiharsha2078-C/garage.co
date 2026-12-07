import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import {
  BillGeneratorView,
  type BillCustomerOption,
  type BillLineDraft,
  type BillVehicleOption,
} from '@/components/billing/BillGeneratorView';
import type {
  InventoryPartOption,
  JobItemType,
  VehicleType,
} from '@/types/database';

export default async function NewBillPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const { jobId } = await searchParams;
  const supabase = await createClient();

  // Prevent double-billing in UI: if jobId already has an invoice, jump straight to it
  if (jobId) {
    const { data: existingInvoice } = await supabase
      .from('invoices')
      .select('id')
      .eq('garage_id', garage.id)
      .eq('job_card_id', jobId)
      .maybeSingle();

    if (existingInvoice) {
      redirect(`/dashboard/billing/${existingInvoice.id}`);
    }
  }

  const [partsRes, customersRes, vehiclesRes] = await Promise.all([
    supabase
      .from('inventory_parts')
      .select('id, part_name, category, selling_price, stock_qty')
      .eq('garage_id', garage.id)
      .order('part_name', { ascending: true }),
    supabase
      .from('customers')
      .select('id, name, phone')
      .eq('garage_id', garage.id)
      .order('name', { ascending: true })
      .limit(200),
    supabase
      .from('vehicles')
      .select('id, customer_id, reg_number, type, brand_model')
      .eq('garage_id', garage.id)
      .order('reg_number', { ascending: true })
      .limit(200),
  ]);

  const initialParts: InventoryPartOption[] = (partsRes.data ?? []).map((p) => ({
    id: p.id,
    part_name: p.part_name,
    category: p.category as InventoryPartOption['category'],
    selling_price: Number(p.selling_price ?? 0),
    stock_qty: Number(p.stock_qty ?? 0),
  }));

  const customers: BillCustomerOption[] = (customersRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
  }));

  const vehicles: BillVehicleOption[] = (vehiclesRes.data ?? []).map((v) => ({
    id: v.id,
    customer_id: v.customer_id,
    reg_number: v.reg_number,
    type: v.type as VehicleType,
    brand_model: v.brand_model,
  }));

  let jobContext: {
    jobCardId: string;
    customer: BillCustomerOption | null;
    vehicle: BillVehicleOption | null;
  } | null = null;
  let initialLines: BillLineDraft[] = [];

  if (jobId) {
    const [jobRes, jobItemsRes] = await Promise.all([
      supabase
        .from('job_cards')
        .select(
          `
          id,
          vehicle:vehicles(
            id, customer_id, reg_number, type, brand_model,
            customer:customers(id, name, phone)
          )
        `
        )
        .eq('id', jobId)
        .eq('garage_id', garage.id)
        .maybeSingle(),
      supabase
        .from('job_items')
        .select(
          'id, item_type, part_id, description, qty, unit_price, is_customer_provided, approval_status'
        )
        .eq('job_card_id', jobId)
        .eq('garage_id', garage.id)
        .eq('approval_status', 'approved')
        .order('created_at', { ascending: true }),
    ]);

    if (jobRes.data) {
      const v = Array.isArray(jobRes.data.vehicle)
        ? jobRes.data.vehicle[0]
        : jobRes.data.vehicle;
      const c = v
        ? Array.isArray(v.customer)
          ? v.customer[0]
          : v.customer
        : null;

      jobContext = {
        jobCardId: jobRes.data.id,
        customer: c ? { id: c.id, name: c.name, phone: c.phone } : null,
        vehicle: v
          ? {
              id: v.id,
              customer_id: v.customer_id,
              reg_number: v.reg_number,
              type: v.type as VehicleType,
              brand_model: v.brand_model,
            }
          : null,
      };

      initialLines = (jobItemsRes.data ?? []).map((it) => ({
        draftId: it.id,
        item_type: it.item_type as JobItemType,
        part_id: it.part_id,
        description: it.description,
        qty: Number(it.qty ?? 1),
        unit_price: Number(it.unit_price ?? 0),
        is_customer_provided: Boolean(it.is_customer_provided),
        gst_rate: 18,
      }));
    }
  }

  return (
    <BillGeneratorView
      garage={garage}
      role={staff.role}
      jobContext={jobContext}
      initialLines={initialLines}
      initialParts={initialParts}
      customers={customers}
      vehicles={vehicles}
    />
  );
}
