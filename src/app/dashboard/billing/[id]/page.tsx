import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { InvoiceOutputView } from '@/components/billing/InvoiceOutputView';
import type {
  InvoiceItemRecord,
  InvoiceRecord,
  JobItemType,
  PaymentMode,
  VehicleType,
  WarrantyRecord,
} from '@/types/database';

export default async function InvoiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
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
  const { print } = await searchParams;
  const supabase = await createClient();

  const [invRes, itemsRes, warrantiesRes] = await Promise.all([
    supabase
      .from('invoices')
      .select(
        `
        id, garage_id, job_card_id, customer_id, vehicle_id, invoice_number,
        is_gst_bill, parts_total, labor_total, tax_amount, discount_amount,
        grand_total, paid_amount, payment_mode, pdf_url, created_at,
        customer:customers(id, name, phone),
        vehicle:vehicles(id, reg_number, type, brand_model)
      `
      )
      .eq('id', id)
      .eq('garage_id', garage.id)
      .maybeSingle(),
    supabase
      .from('invoice_items')
      .select(
        'id, garage_id, invoice_id, item_type, part_id, description, qty, unit_price, is_customer_provided, gst_rate, created_at'
      )
      .eq('invoice_id', id)
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('warranties')
      .select(
        'id, garage_id, vehicle_id, customer_id, invoice_id, part_name, serial_number, warranty_card_photo_url, start_date, expiry_date, vendor_name, created_at'
      )
      .eq('invoice_id', id)
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: true }),
  ]);

  if (!invRes.data) {
    notFound();
  }

  const row = invRes.data;
  const cust = Array.isArray(row.customer) ? row.customer[0] : row.customer;
  const veh = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;

  const invoice: InvoiceRecord = {
    id: row.id,
    garage_id: row.garage_id,
    job_card_id: row.job_card_id,
    customer_id: row.customer_id,
    vehicle_id: row.vehicle_id,
    invoice_number: row.invoice_number,
    is_gst_bill: Boolean(row.is_gst_bill),
    parts_total: Number(row.parts_total ?? 0),
    labor_total: Number(row.labor_total ?? 0),
    tax_amount: Number(row.tax_amount ?? 0),
    discount_amount: Number(row.discount_amount ?? 0),
    grand_total: Number(row.grand_total ?? 0),
    paid_amount: Number(row.paid_amount ?? 0),
    payment_mode: row.payment_mode as PaymentMode,
    pdf_url: row.pdf_url,
    created_at: row.created_at,
    customer: cust
      ? { id: cust.id, name: cust.name, phone: cust.phone }
      : null,
    vehicle: veh
      ? {
          id: veh.id,
          reg_number: veh.reg_number,
          type: veh.type as VehicleType,
          brand_model: veh.brand_model,
        }
      : null,
  };

  const items: InvoiceItemRecord[] = (itemsRes.data ?? []).map((it) => ({
    id: it.id,
    garage_id: it.garage_id,
    invoice_id: it.invoice_id,
    item_type: it.item_type as JobItemType,
    part_id: it.part_id,
    description: it.description,
    qty: Number(it.qty ?? 1),
    unit_price: Number(it.unit_price ?? 0),
    is_customer_provided: Boolean(it.is_customer_provided),
    gst_rate: Number(it.gst_rate ?? 0),
    created_at: it.created_at,
  }));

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

  return (
    <InvoiceOutputView
      garage={garage}
      invoice={invoice}
      items={items}
      warranties={warranties}
      autoPrintThermal={print === 'thermal'}
    />
  );
}
