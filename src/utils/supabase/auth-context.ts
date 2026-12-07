import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import {
  normalizeAutoWhatsAppSettings,
  normalizeEnabledModules,
  type Garage,
  type GarageStaffContext,
  type StaffUser,
} from '@/types/database';

function logSupabaseQueryError(
  context: string,
  userId: string,
  err: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  }
) {
  console.error(`${context} for user "${userId}":`, {
    code: err.code ?? null,
    message: err.message ?? null,
    details: err.details ?? null,
    hint: err.hint ?? null,
    raw: String(err),
  });
}

export async function getGarageStaffContext(): Promise<GarageStaffContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: staffRow, error: staffError } = await supabase
    .from('staff_users')
    .select(
      'id, garage_id, auth_user_id, name, phone, role, preferred_language, commission_rate, is_active, created_at'
    )
    .eq('auth_user_id', user.id)
    .maybeSingle();

  if (staffError) {
    logSupabaseQueryError(
      '[auth-context] Failed to query staff_users',
      user.id,
      staffError
    );
    throw new Error(
      `Failed to load staff profile (${staffError.code ?? 'UNKNOWN'}): ${staffError.message}`
    );
  }

  if (!staffRow) {
    return null;
  }

  if (!staffRow.is_active) {
    redirect('/login');
  }

  const { data: garageRow, error: garageError } = await supabase
    .from('garages')
    .select(
      'id, name, slug, phone, address, gst_number, upi_id, plan_tier, enabled_modules, auto_whatsapp_settings, created_at'
    )
    .eq('id', staffRow.garage_id)
    .maybeSingle();

  if (garageError) {
    logSupabaseQueryError(
      '[auth-context] Failed to query garages',
      user.id,
      garageError
    );
    throw new Error(
      `Failed to load garage (${garageError.code ?? 'UNKNOWN'}): ${garageError.message}`
    );
  }

  if (!garageRow) {
    return null;
  }

  const staff: StaffUser = {
    id: staffRow.id,
    garage_id: staffRow.garage_id,
    auth_user_id: staffRow.auth_user_id,
    name: staffRow.name,
    phone: staffRow.phone,
    role: staffRow.role as StaffUser['role'],
    preferred_language:
      (staffRow.preferred_language as StaffUser['preferred_language']) ?? 'en',
    commission_rate: Number(staffRow.commission_rate ?? 0),
    is_active: Boolean(staffRow.is_active),
    created_at: staffRow.created_at,
  };

  const garage: Garage = {
    id: garageRow.id,
    name: garageRow.name,
    slug: garageRow.slug,
    phone: garageRow.phone,
    address: garageRow.address,
    gst_number: garageRow.gst_number,
    upi_id: garageRow.upi_id,
    plan_tier: (garageRow.plan_tier as Garage['plan_tier']) ?? 'basic',
    enabled_modules: normalizeEnabledModules(garageRow.enabled_modules),
    auto_whatsapp_settings: normalizeAutoWhatsAppSettings(
      garageRow.auto_whatsapp_settings
    ),
    created_at: garageRow.created_at,
  };

  return {
    userId: user.id,
    email: user.email ?? null,
    staff,
    garage,
  };
}
