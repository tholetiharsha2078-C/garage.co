'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import type { StaffUser } from '@/types/database';

const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  phone: z.string().trim().min(8, 'Enter a valid mobile number.'),
  role: z.enum(['billing', 'mechanic']),
  preferred_language: z.enum(['en', 'hi', 'kn']),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

async function requireOwnerContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Authentication required.');
  }

  const { data: caller, error: callerError } = await supabase
    .from('staff_users')
    .select('id, garage_id, role, is_active')
    .eq('auth_user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (callerError || !caller || caller.role !== 'owner') {
    throw new Error('Only active garage owners can manage staff accounts.');
  }

  return { supabase, caller };
}

export async function createStaffMember(
  input: CreateStaffInput
): Promise<{ ok: true; staff: StaffUser } | { ok: false; error: string }> {
  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid staff details.',
    };
  }

  try {
    const { supabase, caller } = await requireOwnerContext();
    const admin = createAdminClient();

    const { data: authData, error: createAuthError } =
      await admin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: {
          name: parsed.data.name,
        },
      });

    if (createAuthError || !authData.user) {
      return {
        ok: false,
        error: createAuthError?.message ?? 'Failed to create auth user.',
      };
    }

    const createdAuthUserId = authData.user.id;

    try {
      const { data: insertedStaff, error: insertError } = await admin
        .from('staff_users')
        .insert({
          garage_id: caller.garage_id,
          auth_user_id: createdAuthUserId,
          name: parsed.data.name,
          phone: parsed.data.phone,
          role: parsed.data.role,
          preferred_language: parsed.data.preferred_language,
          is_active: true,
        })
        .select(
          'id, garage_id, auth_user_id, name, phone, role, preferred_language, commission_rate, is_active, created_at'
        )
        .single();

      if (insertError || !insertedStaff) {
        throw new Error(
          insertError?.message ?? 'Failed to save staff profile.'
        );
      }

      await supabase.from('activity_logs').insert({
        garage_id: caller.garage_id,
        staff_id: caller.id,
        action: 'staff_created',
        metadata: {
          created_staff_id: insertedStaff.id,
          role: parsed.data.role,
          name: parsed.data.name,
        },
      });

      revalidatePath('/dashboard/settings');

      return {
        ok: true,
        staff: {
          id: insertedStaff.id,
          garage_id: insertedStaff.garage_id,
          auth_user_id: insertedStaff.auth_user_id,
          name: insertedStaff.name,
          phone: insertedStaff.phone,
          role: insertedStaff.role as StaffUser['role'],
          preferred_language:
            (insertedStaff.preferred_language as StaffUser['preferred_language']) ??
            'en',
          commission_rate: Number(insertedStaff.commission_rate ?? 0),
          is_active: Boolean(insertedStaff.is_active),
          created_at: insertedStaff.created_at,
        },
      };
    } catch (innerErr) {
      // Roll back the auth user so no orphaned account remains
      await admin.auth.admin.deleteUser(createdAuthUserId);
      return {
        ok: false,
        error:
          innerErr instanceof Error
            ? innerErr.message
            : 'Failed to create staff record.',
      };
    }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to create staff account.',
    };
  }
}

export async function toggleStaffActive(
  staffId: string,
  isActive: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, caller } = await requireOwnerContext();

    if (staffId === caller.id && !isActive) {
      return {
        ok: false,
        error: 'You cannot deactivate your own owner account.',
      };
    }

    const { error: updateError } = await supabase
      .from('staff_users')
      .update({ is_active: isActive })
      .eq('id', staffId)
      .eq('garage_id', caller.garage_id);

    if (updateError) {
      return { ok: false, error: updateError.message };
    }

    await supabase.from('activity_logs').insert({
      garage_id: caller.garage_id,
      staff_id: caller.id,
      action: isActive ? 'staff_activated' : 'staff_deactivated',
      metadata: { target_staff_id: staffId, is_active: isActive },
    });

    revalidatePath('/dashboard/settings');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to update staff status.',
    };
  }
}
