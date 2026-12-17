import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/utils/supabase/admin';
import { readCustomerSessionFromRequest } from '@/lib/customer-session';

const pushSubSchema = z.object({
  endpoint: z.string().url('Invalid push endpoint'),
  keys: z.object({
    p256dh: z.string().min(10, 'Invalid p256dh key'),
    auth: z.string().min(6, 'Invalid auth key'),
  }),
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

  const parsed = pushSubSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid subscription payload.' },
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

  const { error } = await admin.from('customer_push_subscriptions').upsert(
    {
      garage_id: garage.id,
      customer_id: session.customerId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
    { onConflict: 'garage_id,customer_id,endpoint' }
  );

  if (error) {
    console.error('[push-subscribe] Failed to save subscription:', error.message);
    return NextResponse.json(
      { error: 'Unable to save alert subscription.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
