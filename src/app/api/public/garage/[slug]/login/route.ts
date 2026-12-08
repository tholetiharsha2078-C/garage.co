import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  PRESET_3D_MODELS,
  inferPresetModelFromVehicle,
  normalizeVehicleReg,
  setCustomerSessionCookie,
} from '@/lib/customer-session';
import { buildPhoneMatchVariants, normalizePhone10 } from '@/lib/phone';

const loginSchema = z.object({
  mode: z.literal('login').optional(),
  phone: z.string().trim().min(7, 'Enter a valid mobile number').max(20),
  reg_number: z
    .string()
    .trim()
    .min(4, 'Enter your vehicle registration number')
    .max(20),
});

const registerSchema = z.object({
  mode: z.literal('register'),
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  phone: z.string().trim().min(7, 'Enter a valid mobile number').max(20),
  reg_number: z
    .string()
    .trim()
    .min(4, 'Enter your vehicle registration number')
    .max(20),
  brand_model: z.string().trim().min(2, 'Enter vehicle make & model').max(80),
  type: z.enum(['2W', '4W']),
  preset_3d_model: z.enum(PRESET_3D_MODELS).optional(),
  color_hex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

const requestSchema = z.union([registerSchema, loginSchema]);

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

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? 'Please check your entered details.',
      },
      { status: 400 }
    );
  }

  const inputPhone = normalizePhone10(parsed.data.phone);
  const phoneVariants = buildPhoneMatchVariants(parsed.data.phone);
  const inputReg = normalizeVehicleReg(parsed.data.reg_number);

  if (inputPhone.length < 10 || inputReg.length < 4) {
    return NextResponse.json(
      { error: 'Enter a valid 10-digit mobile number and registration number.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: garage, error: garageErr } = await admin
    .from('garages')
    .select('id, name, slug')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (garageErr || !garage) {
    return NextResponse.json({ error: 'Garage not found.' }, { status: 404 });
  }

  // Find matching customer within this garage using phone variants
  const { data: customersList, error: custErr } = await admin
    .from('customers')
    .select('id, name, phone')
    .eq('garage_id', garage.id)
    .in('phone', phoneVariants)
    .limit(1);

  if (custErr) {
    console.error('[public/login] Customer lookup failed:', custErr.message);
    return NextResponse.json(
      { error: 'Unable to verify customer record.' },
      { status: 500 }
    );
  }

  const matchedCustomer = customersList?.[0];

  // Branch A: Existing customer login
  if (parsed.data.mode !== 'register') {
    if (!matchedCustomer) {
      return NextResponse.json(
        {
          error:
            'No customer found with this mobile number at this garage. Use "New Vehicle / Register" to set up your Digital Showroom.',
        },
        { status: 401 }
      );
    }

    const { data: customerVehicles, error: vehErr } = await admin
      .from('vehicles')
      .select('id, reg_number')
      .eq('garage_id', garage.id)
      .eq('customer_id', matchedCustomer.id);

    if (vehErr) {
      console.error('[public/login] Vehicle lookup failed:', vehErr.message);
      return NextResponse.json(
        { error: 'Unable to verify vehicle record.' },
        { status: 500 }
      );
    }

    const matchedVehicle = (customerVehicles ?? []).find(
      (v) => normalizeVehicleReg(v.reg_number) === inputReg
    );

    if (!matchedVehicle) {
      return NextResponse.json(
        {
          error:
            'Registration number does not match this mobile number at this garage.',
        },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      customerId: matchedCustomer.id,
      vehicleId: matchedVehicle.id,
    });
    setCustomerSessionCookie(response, {
      customerId: matchedCustomer.id,
      garageId: garage.id,
    });
    return response;
  }

  // Branch B: Register new customer + vehicle (safe against account takeover)
  const regData = parsed.data;
  const targetPreset =
    regData.preset_3d_model ??
    inferPresetModelFromVehicle(regData.brand_model, regData.type);
  const targetColor = regData.color_hex ?? '#e11d48';

  if (matchedCustomer) {
    const { data: existingVehicles } = await admin
      .from('vehicles')
      .select('id, reg_number')
      .eq('garage_id', garage.id)
      .eq('customer_id', matchedCustomer.id);

    const exactVehicle = (existingVehicles ?? []).find(
      (v) => normalizeVehicleReg(v.reg_number) === inputReg
    );

    // If they already own this vehicle, treat cleanly as verified sign-in
    if (exactVehicle) {
      const response = NextResponse.json({
        ok: true,
        customerId: matchedCustomer.id,
        vehicleId: exactVehicle.id,
      });
      setCustomerSessionCookie(response, {
        customerId: matchedCustomer.id,
        garageId: garage.id,
      });
      return response;
    }

    // Security check: if this phone already has registered vehicles, don't allow
    // unauthenticated callers to attach another vehicle and gain access to old records.
    if ((existingVehicles ?? []).length > 0) {
      return NextResponse.json(
        {
          error:
            'This mobile number already has vehicles registered here. Sign in first using an existing registration number.',
        },
        { status: 409 }
      );
    }

    // Customer exists without vehicles yet: attach this first vehicle
    const { data: insertedVehicle, error: insertVehErr } = await admin
      .from('vehicles')
      .insert({
        garage_id: garage.id,
        customer_id: matchedCustomer.id,
        reg_number: inputReg,
        type: regData.type,
        brand_model: regData.brand_model,
        preset_3d_model: targetPreset,
        color_hex: targetColor,
      })
      .select('id')
      .single();

    if (insertVehErr || !insertedVehicle) {
      return NextResponse.json(
        { error: 'Unable to register vehicle. Please check the registration number.' },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      customerId: matchedCustomer.id,
      vehicleId: insertedVehicle.id,
    });
    setCustomerSessionCookie(response, {
      customerId: matchedCustomer.id,
      garageId: garage.id,
    });
    return response;
  }

  // Prevent duplicate vehicle registration under a different customer in same garage
  const { data: garageVehicles } = await admin
    .from('vehicles')
    .select('id, reg_number')
    .eq('garage_id', garage.id);

  const conflictingVehicle = (garageVehicles ?? []).find(
    (v) => normalizeVehicleReg(v.reg_number) === inputReg
  );
  if (conflictingVehicle) {
    return NextResponse.json(
      {
        error:
          'This vehicle registration is already linked to another mobile number at this garage. Sign in with that mobile number or contact the garage.',
      },
      { status: 409 }
    );
  }

  // Insert brand-new customer + vehicle
  const { data: newCustomer, error: createCustErr } = await admin
    .from('customers')
    .insert({
      garage_id: garage.id,
      name: regData.name,
      phone: inputPhone,
      pending_dues: 0,
    })
    .select('id')
    .single();

  if (createCustErr || !newCustomer) {
    console.error('[public/register] Failed to create customer:', createCustErr?.message);
    return NextResponse.json(
      { error: 'Unable to create customer profile.' },
      { status: 500 }
    );
  }

  const { data: newVehicle, error: createVehErr } = await admin
    .from('vehicles')
    .insert({
      garage_id: garage.id,
      customer_id: newCustomer.id,
      reg_number: inputReg,
      type: regData.type,
      brand_model: regData.brand_model,
      preset_3d_model: targetPreset,
      color_hex: targetColor,
    })
    .select('id')
    .single();

  if (createVehErr || !newVehicle) {
    await admin.from('customers').delete().eq('id', newCustomer.id);
    console.error('[public/register] Failed to create vehicle:', createVehErr?.message);
    return NextResponse.json(
      { error: 'Unable to register vehicle.' },
      { status: 500 }
    );
  }

  const response = NextResponse.json({
    ok: true,
    customerId: newCustomer.id,
    vehicleId: newVehicle.id,
  });
  setCustomerSessionCookie(response, {
    customerId: newCustomer.id,
    garageId: garage.id,
  });
  return response;
}
