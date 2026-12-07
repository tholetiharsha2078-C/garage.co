import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  PRESET_3D_MODELS,
  readCustomerSessionFromRequest,
} from '@/lib/customer-session';

const updateVehicleSchema = z
  .object({
    vehicleId: z.string().uuid('Invalid vehicle ID'),
    preset_3d_model: z.enum(PRESET_3D_MODELS).optional(),
    color_hex: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color hex')
      .optional(),
  })
  .refine(
    (v) => v.preset_3d_model !== undefined || v.color_hex !== undefined,
    'At least one visual property must be provided'
  );

export async function PATCH(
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

  const parsed = updateVehicleSchema.safeParse(rawBody);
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

  const { data: existingVehicle } = await admin
    .from('vehicles')
    .select('id')
    .eq('id', parsed.data.vehicleId)
    .eq('garage_id', garage.id)
    .eq('customer_id', session.customerId)
    .maybeSingle();

  if (!existingVehicle) {
    return NextResponse.json(
      { error: 'Vehicle does not belong to your account at this garage.' },
      { status: 404 }
    );
  }

  const updateFields: { preset_3d_model?: string; color_hex?: string } = {};
  if (parsed.data.preset_3d_model) {
    updateFields.preset_3d_model = parsed.data.preset_3d_model;
  }
  if (parsed.data.color_hex) {
    updateFields.color_hex = parsed.data.color_hex.toLowerCase();
  }

  const { data: updated, error: updateErr } = await admin
    .from('vehicles')
    .update(updateFields)
    .eq('id', existingVehicle.id)
    .eq('garage_id', garage.id)
    .select(
      'id, reg_number, type, brand_model, last_odometer, insurance_expiry, puc_expiry, preset_3d_model, color_hex, created_at'
    )
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: 'Unable to save showroom paint/model preference.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ vehicle: updated });
}
