import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { BillingDashboardView } from '@/components/billing/BillingDashboardView';
import type {
  InvoiceRecord,
  KhataCustomerRecord,
  PaymentMode,
  VehicleType,
} from '@/types/database';

export default async function BillingPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const supabase = await createClient();

  const [invoicesRes, khataRes] = await Promise.all([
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
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('customers')
      .select('id, name, phone, pending_dues')
      .eq('garage_id', garage.id)
      .gt('pending_dues', 0)
      .order('pending_dues', { ascending: false }),
  ]);

  const initialInvoices: InvoiceRecord[] = (invoicesRes.data ?? []).map(
    (inv) => {
      const cust = Array.isArray(inv.customer)
        ? inv.customer[0]
        : inv.customer;
      const veh = Array.isArray(inv.vehicle) ? inv.vehicle[0] : inv.vehicle;
      return {
        id: inv.id,
        garage_id: inv.garage_id,
        job_card_id: inv.job_card_id,
        customer_id: inv.customer_id,
        vehicle_id: inv.vehicle_id,
        invoice_number: inv.invoice_number,
        is_gst_bill: Boolean(inv.is_gst_bill),
        parts_total: Number(inv.parts_total ?? 0),
        labor_total: Number(inv.labor_total ?? 0),
        tax_amount: Number(inv.tax_amount ?? 0),
        discount_amount: Number(inv.discount_amount ?? 0),
        grand_total: Number(inv.grand_total ?? 0),
        paid_amount: Number(inv.paid_amount ?? 0),
        payment_mode: inv.payment_mode as PaymentMode,
        pdf_url: inv.pdf_url,
        created_at: inv.created_at,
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
    }
  );

  const khataCustomers: KhataCustomerRecord[] = (khataRes.data ?? []).map(
    (c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      pending_dues: Number(c.pending_dues ?? 0),
    })
  );

  return (
    <BillingDashboardView
      garage={garage}
      role={staff.role}
      initialInvoices={initialInvoices}
      khataCustomers={khataCustomers}
    />
  );
}
