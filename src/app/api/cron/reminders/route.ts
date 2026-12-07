import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getIstTodayDateString } from '@/lib/workshop';
import { buildReminderMessage } from '@/lib/whatsapp';
import { sendWhatsAppCloudMessage } from '@/lib/whatsapp-cloud';
import {
  normalizeAutoWhatsAppSettings,
  normalizeEnabledModules,
  type ReminderType,
} from '@/types/database';

function addDaysIso(baseDateIso: string, days: number): string {
  const d = new Date(`${baseDateIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const todayIst = getIstTodayDateString();
    const serviceCutoff = addDaysIso(todayIst, 7);
    const docCutoff = addDaysIso(todayIst, 15);

    const { data: proGarages, error: garageErr } = await admin
      .from('garages')
      .select('id, name, phone, enabled_modules, auto_whatsapp_settings')
      .eq('plan_tier', 'pro');

    if (garageErr) {
      return NextResponse.json({ error: garageErr.message }, { status: 500 });
    }

    let sentCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const g of proGarages ?? []) {
      const modules = normalizeEnabledModules(g.enabled_modules);
      const autoSettings = normalizeAutoWhatsAppSettings(
        g.auto_whatsapp_settings
      );

      if (!autoSettings.service_reminders && !autoSettings.doc_reminders) {
        continue;
      }

      const [vehiclesRes, existingLogsRes] = await Promise.all([
        admin
          .from('vehicles')
          .select(
            'id, customer_id, reg_number, next_service_date, insurance_expiry, puc_expiry, customer:customers(id, name, phone)'
          )
          .eq('garage_id', g.id),
        admin
          .from('reminder_logs')
          .select('customer_id, vehicle_id, reminder_type')
          .eq('garage_id', g.id)
          .eq('sent_date_ist', todayIst),
      ]);

      const alreadySent = new Set(
        (existingLogsRes.data ?? []).map(
          (l) => `${l.customer_id}:${l.vehicle_id ?? 'none'}:${l.reminder_type}`
        )
      );

      for (const v of vehiclesRes.data ?? []) {
        const cust = Array.isArray(v.customer) ? v.customer[0] : v.customer;
        if (!cust?.phone) continue;

        const candidates: { type: ReminderType; dueDate: string }[] = [];

        if (
          autoSettings.service_reminders &&
          v.next_service_date &&
          v.next_service_date <= serviceCutoff
        ) {
          candidates.push({
            type: 'service_due',
            dueDate: v.next_service_date,
          });
        }

        if (modules.doc_reminders && autoSettings.doc_reminders) {
          if (v.insurance_expiry && v.insurance_expiry <= docCutoff) {
            candidates.push({
              type: 'insurance_expiry',
              dueDate: v.insurance_expiry,
            });
          }
          if (v.puc_expiry && v.puc_expiry <= docCutoff) {
            candidates.push({ type: 'puc_expiry', dueDate: v.puc_expiry });
          }
        }

        for (const item of candidates) {
          const dedupKey = `${cust.id}:${v.id}:${item.type}`;
          if (alreadySent.has(dedupKey)) {
            skippedCount += 1;
            continue;
          }

          const message = buildReminderMessage({
            type: item.type,
            language: 'en',
            garageName: g.name,
            customerName: cust.name,
            regNumber: v.reg_number,
            dueDate: item.dueDate,
            garagePhone: g.phone,
          });

          const result = await sendWhatsAppCloudMessage(cust.phone, message);
          const status = result.sent ? 'sent' : 'failed';

          await admin.from('reminder_logs').insert({
            garage_id: g.id,
            customer_id: cust.id,
            vehicle_id: v.id,
            reminder_type: item.type,
            channel: 'whatsapp_auto',
            status,
            sent_date_ist: todayIst,
            sent_by: null,
            message_preview: message.slice(0, 240),
          });

          alreadySent.add(dedupKey);
          if (result.sent) sentCount += 1;
          else failedCount += 1;
        }
      }
    }

    return NextResponse.json({
      ok: true,
      dateIst: todayIst,
      sentCount,
      failedCount,
      skippedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Cron execution failed' },
      { status: 500 }
    );
  }
}
