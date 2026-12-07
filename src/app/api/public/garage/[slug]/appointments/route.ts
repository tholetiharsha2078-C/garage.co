import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/utils/supabase/admin';
import { readCustomerSessionFromRequest } from '@/lib/customer-session';

const createAppointmentSchema = z.object({
  vehicleId: z.string().uuid('Invalid vehicle ID'),
  requested_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date (YYYY-MM-DD)'),
  time_slot: z.enum(['morning', 'afternoon']),
  service_type: z
    .string()
    .trim()
    .min(2, 'Select a service type')
    .max(120, 'Service type is too long'),
  notes: z.string().trim().max(500).optional(),
});

function getIstTodayYmd(): string {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return nowIst.toISOString().slice(0, 10);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = createAppointmentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid booking details.' },
      { status: 400 }
    );
  }

  const todayIst = getIstTodayYmd();
  if (parsed.data.requested_date < todayIst) {
    return NextResponse.json(
      { error: 'Please select today or a future date.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: garage } = await admin
    .from('garages')
    .select('id')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (!garage) {
    return NextResponse.json({ error: 'Garage not found.' }, { status: 404 });
  }

  const session = readCustomerSessionFromRequest(request, garage.id);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { data: ownerVehicle } = await admin
    .from('vehicles')
    .select('id')
    .eq('id', parsed.data.vehicleId)
    .eq('garage_id', garage.id)
    .eq('customer_id', session.customerId)
    .maybeSingle();

  if (!ownerVehicle) {
    return NextResponse.json(
      { error: 'Vehicle not found in your account.' },
      { status: 404 }
    );
  }

  const { data: appointment, error: insertErr } = await admin
    .from('appointments')
    .insert({
      garage_id: garage.id,
      customer_id: session.customerId,
      vehicle_id: ownerVehicle.id,
      requested_date: parsed.data.requested_date,
      time_slot: parsed.data.time_slot,
      service_type: parsed.data.service_type,
      notes: parsed.data.notes ? parsed.data.notes : null,
      status: 'pending',
    })
    .select(
      'id, vehicle_id, requested_date, time_slot, service_type, notes, status, created_at'
    )
    .single();

  if (insertErr || !appointment) {
    console.error('[public/appointments POST]', insertErr?.message);
    return NextResponse.json(
      { error: 'Unable to book service appointment.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ appointment }, { status: 201 });
}
