import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/utils/supabase/admin';
import { readCustomerSessionFromRequest } from '@/lib/customer-session';

const approveItemSchema = z.object({
  jobItemId: z.string().uuid('Invalid job item ID'),
});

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

  const parsed = approveItemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload.' },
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

  const { data: item, error: itemErr } = await admin
    .from('job_items')
    .select(
      'id, garage_id, job_card_id, description, qty, unit_price, approval_status'
    )
    .eq('id', parsed.data.jobItemId)
    .eq('garage_id', garage.id)
    .maybeSingle();

  if (itemErr || !item) {
    return NextResponse.json(
      { error: 'Estimate item not found.' },
      { status: 404 }
    );
  }

  const { data: jobCard } = await admin
    .from('job_cards')
    .select('id, garage_id, vehicle_id, status')
    .eq('id', item.job_card_id)
    .eq('garage_id', garage.id)
    .maybeSingle();

  if (!jobCard) {
    return NextResponse.json(
      { error: 'Associated job card not found.' },
      { status: 404 }
    );
  }

  const { data: ownerVehicle } = await admin
    .from('vehicles')
    .select('id, reg_number')
    .eq('id', jobCard.vehicle_id)
    .eq('garage_id', garage.id)
    .eq('customer_id', session.customerId)
    .maybeSingle();

  if (!ownerVehicle) {
    return NextResponse.json(
      { error: 'You are not authorized to approve items for this vehicle.' },
      { status: 403 }
    );
  }

  if (item.approval_status === 'approved') {
    return NextResponse.json({ ok: true, alreadyApproved: true });
  }

  const { data: approvedRow, error: updateItemErr } = await admin
    .from('job_items')
    .update({ approval_status: 'approved' })
    .eq('id', item.id)
    .eq('garage_id', garage.id)
    .eq('approval_status', 'pending_customer')
    .select('id')
    .maybeSingle();

  if (updateItemErr) {
    return NextResponse.json(
      { error: 'Failed to approve estimate item.' },
      { status: 500 }
    );
  }

  if (!approvedRow) {
    return NextResponse.json({ ok: true, alreadyApproved: true });
  }

  if (jobCard.status === 'estimate_sent') {
    await admin
      .from('job_cards')
      .update({ status: 'approved' })
      .eq('id', jobCard.id)
      .eq('garage_id', garage.id);
  }

  // Record customer audit trail (006 migration drops NOT NULL on staff_id)
  const { error: logErr } = await admin.from('activity_logs').insert({
    garage_id: garage.id,
    staff_id: null,
    action: `Customer approved estimate: ${item.description}`,
    metadata: {
      job_card_id: jobCard.id,
      job_item_id: item.id,
      vehicle_id: ownerVehicle.id,
      reg_number: ownerVehicle.reg_number,
      customer_id: session.customerId,
      qty: Number(item.qty),
      unit_price: Number(item.unit_price),
    },
  });

  if (logErr) {
    console.warn('[public/approve-item] Activity log warning:', logErr.message);
  }

  return NextResponse.json({ ok: true, jobItemId: item.id });
}
