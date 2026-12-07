'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/utils/supabase/server';
import { getIstTodayDateString } from '@/lib/workshop';
import {
  buildReminderMessage,
  buildWhatsAppDeepLink,
} from '@/lib/whatsapp';
import { sendWhatsAppCloudMessage } from '@/lib/whatsapp-cloud';
import type { LanguageCode, ReminderType } from '@/types/database';

export async function sendProWhatsAppReminder(input: {
  customerId: string;
  vehicleId: string | null;
  reminderType: ReminderType;
  regNumber: string | null;
  dueDate: string | null;
  partName?: string | null;
  language?: LanguageCode;
}): Promise<
  | {
      ok: true;
      configured: true;
      sent: boolean;
      error?: string;
    }
  | {
      ok: true;
      configured: false;
      fallbackUrl: string;
      message: string;
    }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const { data: staff } = await supabase
    .from('staff_users')
    .select('id, garage_id, role, is_active')
    .eq('auth_user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (!staff || !['owner', 'billing'].includes(staff.role)) {
    return { ok: false, error: 'Insufficient permissions.' };
  }

  const [garageRes, custRes] = await Promise.all([
    supabase
      .from('garages')
      .select('id, name, phone, plan_tier')
      .eq('id', staff.garage_id)
      .single(),
    supabase
      .from('customers')
      .select('id, name, phone')
      .eq('id', input.customerId)
      .eq('garage_id', staff.garage_id)
      .maybeSingle(),
  ]);

  if (!garageRes.data || !custRes.data) {
    return { ok: false, error: 'Customer or garage not found.' };
  }

  const message = buildReminderMessage({
    type: input.reminderType,
    language: input.language ?? 'en',
    garageName: garageRes.data.name,
    customerName: custRes.data.name,
    regNumber: input.regNumber,
    dueDate: input.dueDate,
    partName: input.partName,
    garagePhone: garageRes.data.phone,
  });

  const result = await sendWhatsAppCloudMessage(custRes.data.phone, message);
  const todayIst = getIstTodayDateString();

  if (!result.configured) {
    return {
      ok: true,
      configured: false,
      fallbackUrl: buildWhatsAppDeepLink(custRes.data.phone, message),
      message,
    };
  }

  const { error: logErr } = await supabase.from('reminder_logs').insert({
    garage_id: staff.garage_id,
    customer_id: custRes.data.id,
    vehicle_id: input.vehicleId,
    reminder_type: input.reminderType,
    channel: 'whatsapp_auto',
    status: result.sent ? 'sent' : 'failed',
    sent_date_ist: todayIst,
    sent_by: staff.id,
    message_preview: message.slice(0, 240),
  });

  if (logErr && logErr.code !== '23505') {
    console.warn('[customers/actions] Failed to log reminder:', logErr.message);
  }

  revalidatePath('/dashboard/customers');
  revalidatePath('/dashboard');

  if (!result.sent) {
    return {
      ok: true,
      configured: true,
      sent: false,
      error: result.error,
    };
  }

  return { ok: true, configured: true, sent: true };
}
