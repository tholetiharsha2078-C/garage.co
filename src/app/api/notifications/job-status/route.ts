import { NextRequest, NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { sendWhatsAppCloudMessage } from '@/lib/whatsapp-cloud';
import { formatIstTime } from '@/lib/service-presets';

export const runtime = 'nodejs';

const payloadSchema = z.object({
  jobCardId: z.string().uuid('Invalid job card ID'),
  event: z.enum(['in_progress', 'delayed', 'ready']),
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request payload.' },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { data: staff, error: staffError } = await supabase
    .from('staff_users')
    .select('id, garage_id, role, is_active')
    .eq('auth_user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (
    staffError ||
    !staff ||
    !['owner', 'billing', 'mechanic'].includes(staff.role)
  ) {
    return NextResponse.json(
      { error: 'Active garage membership required.' },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const { data: jobRow, error: jobErr } = await admin
    .from('job_cards')
    .select(
      `
      id, garage_id, assigned_mechanic_id, estimated_completion_at, service_preset,
      garage:garages(id, name, slug, plan_tier),
      vehicle:vehicles(id, reg_number, brand_model, customer:customers(id, name, phone))
    `
    )
    .eq('id', parsed.data.jobCardId)
    .eq('garage_id', staff.garage_id)
    .maybeSingle();

  if (jobErr || !jobRow) {
    return NextResponse.json(
      { error: 'Job card not found in your garage.' },
      { status: 404 }
    );
  }

  if (
    staff.role === 'mechanic' &&
    jobRow.assigned_mechanic_id !== staff.id
  ) {
    return NextResponse.json(
      { error: 'Mechanics can only notify on assigned job cards.' },
      { status: 403 }
    );
  }

  const garageObj = Array.isArray(jobRow.garage)
    ? jobRow.garage[0]
    : jobRow.garage;
  const vehicleObj = Array.isArray(jobRow.vehicle)
    ? jobRow.vehicle[0]
    : jobRow.vehicle;
  const customerObj = vehicleObj
    ? Array.isArray(vehicleObj.customer)
      ? vehicleObj.customer[0]
      : vehicleObj.customer
    : null;

  if (!garageObj || !customerObj) {
    return NextResponse.json({ ok: true, pushSent: 0, whatsappSent: false });
  }

  const reg = vehicleObj?.reg_number ?? 'your vehicle';
  const model = vehicleObj?.brand_model ?? '';
  const etaStr = jobRow.estimated_completion_at
    ? `~${formatIstTime(jobRow.estimated_completion_at)} IST`
    : 'shortly';

  let title = `${garageObj.name} • Live Update`;
  let body = `Update for ${reg}`;
  if (parsed.data.event === 'in_progress') {
    title = `${reg} — Work Started!`;
    body = `Technician started work on your ${model}. Estimated ready by ${etaStr}.`;
  } else if (parsed.data.event === 'delayed') {
    title = `${reg} — Schedule Update`;
    body = `Running slightly behind schedule at ${garageObj.name}. Updated ETA: ${etaStr}.`;
  } else if (parsed.data.event === 'ready') {
    title = `${reg} — Ready for Pickup!`;
    body = `Great news! Work on your ${model} is completed at ${garageObj.name}.`;
  }

  let pushSent = 0;
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY?.trim();

  if (vapidPublic && vapidPrivate) {
    try {
      webpush.setVapidDetails(
        'mailto:alerts@garage.co',
        vapidPublic,
        vapidPrivate
      );
      const { data: subs } = await admin
        .from('customer_push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('garage_id', garageObj.id)
        .eq('customer_id', customerObj.id);

      const pushPayload = JSON.stringify({
        title,
        body,
        url: `/${garageObj.slug}`,
      });

      const expiredIds: string[] = [];
      await Promise.all(
        (subs ?? []).map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              pushPayload
            );
            pushSent += 1;
          } catch (err) {
            const statusCode =
              err && typeof err === 'object' && 'statusCode' in err
                ? Number((err as { statusCode?: number }).statusCode)
                : 0;
            if (statusCode === 410 || statusCode === 404) {
              expiredIds.push(sub.id);
            }
          }
        })
      );

      if (expiredIds.length > 0) {
        await admin
          .from('customer_push_subscriptions')
          .delete()
          .in('id', expiredIds);
      }
    } catch (pushErr) {
      console.warn('[notifications/job-status] Web Push warning:', pushErr);
    }
  }

  let whatsappSent = false;
  if (garageObj.plan_tier === 'pro' && customerObj.phone) {
    try {
      const waMsg = `Hi ${customerObj.name}, ${body} View live showroom: ${request.nextUrl.origin}/${garageObj.slug}`;
      const waRes = await sendWhatsAppCloudMessage(customerObj.phone, waMsg);
      whatsappSent = waRes.sent;
    } catch {
      whatsappSent = false;
    }
  }

  return NextResponse.json({
    ok: true,
    pushSent,
    whatsappSent,
  });
}
