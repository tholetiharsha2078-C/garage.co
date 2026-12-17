import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  clearCustomerSessionCookie,
  readCustomerSessionFromRequest,
} from '@/lib/customer-session';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();

  const admin = createAdminClient();
  const { data: garage, error: garageErr } = await admin
    .from('garages')
    .select('id, name, slug, phone, address, gst_number')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (garageErr || !garage) {
    return NextResponse.json({ error: 'Garage not found.' }, { status: 404 });
  }

  const session = readCustomerSessionFromRequest(request, garage.id);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { data: customer, error: custErr } = await admin
    .from('customers')
    .select('id, name, phone, created_at')
    .eq('id', session.customerId)
    .eq('garage_id', garage.id)
    .maybeSingle();

  if (custErr || !customer) {
    const res = NextResponse.json(
      { error: 'Customer session expired.' },
      { status: 401 }
    );
    clearCustomerSessionCookie(res);
    return res;
  }

  const { data: vehicles, error: vehErr } = await admin
    .from('vehicles')
    .select(
      'id, reg_number, type, brand_model, last_odometer, insurance_expiry, puc_expiry, preset_3d_model, color_hex, created_at'
    )
    .eq('garage_id', garage.id)
    .eq('customer_id', customer.id)
    .order('created_at', { ascending: true });

  if (vehErr) {
    console.error('[public/portal] Vehicle fetch failed:', vehErr.message);
    return NextResponse.json(
      { error: 'Failed to load garage vehicles.' },
      { status: 500 }
    );
  }

  const vehicleList = vehicles ?? [];
  const vehicleIds = vehicleList.map((v) => v.id);

  if (vehicleIds.length === 0) {
    return NextResponse.json({
      garage,
      customer,
      vehicles: [],
      jobCards: [],
      jobItems: [],
      invoices: [],
      invoiceItems: [],
      warranties: [],
      appointments: [],
    });
  }

  const [jobsRes, invoicesRes, warrantiesRes, appointmentsRes] = await Promise.all([
    admin
      .from('job_cards')
      .select(
        'id, vehicle_id, status, odometer_reading, customer_complaints, intake_media_urls, mechanic_notes, completed_at, created_at, service_preset, estimated_duration_mins, work_started_at, estimated_completion_at, is_delayed, mechanic:staff_users(name)'
      )
      .eq('garage_id', garage.id)
      .in('vehicle_id', vehicleIds)
      .order('created_at', { ascending: false }),
    admin
      .from('invoices')
      .select(
        'id, garage_id, job_card_id, customer_id, vehicle_id, invoice_number, is_gst_bill, parts_total, labor_total, tax_amount, discount_amount, grand_total, paid_amount, payment_mode, pdf_url, created_at'
      )
      .eq('garage_id', garage.id)
      .eq('customer_id', customer.id)
      .order('created_at', { ascending: false }),
    admin
      .from('warranties')
      .select(
        'id, garage_id, vehicle_id, customer_id, invoice_id, part_name, serial_number, warranty_card_photo_url, start_date, expiry_date, created_at'
      )
      .eq('garage_id', garage.id)
      .in('vehicle_id', vehicleIds)
      .order('expiry_date', { ascending: true }),
    admin
      .from('appointments')
      .select(
        'id, vehicle_id, requested_date, time_slot, service_type, notes, status, created_at'
      )
      .eq('garage_id', garage.id)
      .eq('customer_id', customer.id)
      .order('requested_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  const jobCardsRaw = jobsRes.data ?? [];
  const jobCardIds = jobCardsRaw.map((j) => j.id);

  const invoicesRaw = invoicesRes.data ?? [];
  const invoiceIds = invoicesRaw.map((inv) => inv.id);

  const [jobItemsRes, invoiceItemsRes] = await Promise.all([
    jobCardIds.length > 0
      ? admin
          .from('job_items')
          .select(
            'id, job_card_id, item_type, description, qty, unit_price, is_customer_provided, approval_status, created_at'
          )
          .eq('garage_id', garage.id)
          .in('job_card_id', jobCardIds)
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    invoiceIds.length > 0
      ? admin
          .from('invoice_items')
          .select(
            'id, garage_id, invoice_id, item_type, part_id, description, qty, unit_price, is_customer_provided, gst_rate, created_at'
          )
          .eq('garage_id', garage.id)
          .in('invoice_id', invoiceIds)
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const jobCards = jobCardsRaw.map((j) => {
    const mech = Array.isArray(j.mechanic) ? j.mechanic[0] : j.mechanic;
    return {
      id: j.id,
      vehicle_id: j.vehicle_id,
      status: j.status,
      odometer_reading: j.odometer_reading,
      customer_complaints: j.customer_complaints,
      intake_media_urls: Array.isArray(j.intake_media_urls)
        ? j.intake_media_urls
        : [],
      mechanic_notes: j.mechanic_notes,
      completed_at: j.completed_at,
      created_at: j.created_at,
      service_preset: j.service_preset ?? null,
      estimated_duration_mins: j.estimated_duration_mins ?? null,
      work_started_at: j.work_started_at ?? null,
      estimated_completion_at: j.estimated_completion_at ?? null,
      is_delayed: Boolean(j.is_delayed),
      mechanic_name: mech?.name ?? null,
    };
  });

  // Mask vendor_name in customer projection so supplier relationships remain private
  const warranties = (warrantiesRes.data ?? []).map((w) => ({
    ...w,
    vendor_name: null,
  }));

  return NextResponse.json(
    {
      garage,
      customer,
      vehicles: vehicleList,
      jobCards,
      jobItems: jobItemsRes.data ?? [],
      invoices: invoicesRaw,
      invoiceItems: invoiceItemsRes.data ?? [],
      warranties,
      appointments: appointmentsRes.data ?? [],
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
