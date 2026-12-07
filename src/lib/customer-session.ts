import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import type { Preset3dModel } from '@/types/database';

export const CUSTOMER_COOKIE_NAME = 'garage_customer_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface CustomerSessionPayload {
  customerId: string;
  garageId: string;
  exp: number;
}

export const PRESET_3D_MODELS: readonly Preset3dModel[] = [
  'cruiser_bike',
  'sports_bike',
  'scooter',
  'hatchback',
  'sedan',
  'suv',
] as const;

function getSessionSecret(): string {
  const dedicated = process.env.CUSTOMER_SESSION_SECRET?.trim();
  if (dedicated && dedicated.length >= 16) {
    return dedicated;
  }

  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceRole) {
    return createHmac('sha256', serviceRole)
      .update('garage.co:customer_session_v1')
      .digest('hex');
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'CUSTOMER_SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY must be set in production.'
    );
  }

  return 'garage-co-local-dev-customer-session-secret';
}

function computeSignature(encodedPayload: string): string {
  return createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function signCustomerSessionToken(params: {
  customerId: string;
  garageId: string;
}): string {
  const payload: CustomerSessionPayload = {
    customerId: params.customerId,
    garageId: params.garageId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = computeSignature(encodedPayload);
  return `${encodedPayload}.${sig}`;
}

export function verifyCustomerSessionToken(
  token: string | undefined | null
): CustomerSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = computeSignature(encodedPayload);
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<CustomerSessionPayload>;

    if (
      typeof decoded.customerId !== 'string' ||
      typeof decoded.garageId !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }

    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      customerId: decoded.customerId,
      garageId: decoded.garageId,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

export function setCustomerSessionCookie(
  response: NextResponse,
  params: { customerId: string; garageId: string }
): void {
  const token = signCustomerSessionToken(params);
  response.cookies.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearCustomerSessionCookie(response: NextResponse): void {
  response.cookies.set(CUSTOMER_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function readCustomerSessionFromRequest(
  request: NextRequest,
  expectedGarageId?: string
): CustomerSessionPayload | null {
  const raw = request.cookies.get(CUSTOMER_COOKIE_NAME)?.value;
  const session = verifyCustomerSessionToken(raw);
  if (!session) return null;
  if (expectedGarageId && session.garageId !== expectedGarageId) {
    return null;
  }
  return session;
}

export async function readCustomerSessionFromCookies(
  expectedGarageId?: string
): Promise<CustomerSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  const session = verifyCustomerSessionToken(raw);
  if (!session) return null;
  if (expectedGarageId && session.garageId !== expectedGarageId) {
    return null;
  }
  return session;
}

export function normalizeIndianPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function normalizeVehicleReg(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function inferPresetModelFromVehicle(
  brandModel: string | null | undefined,
  type: '2W' | '4W'
): Preset3dModel {
  const text = (brandModel ?? '').toLowerCase();
  if (type === '2W') {
    if (
      text.includes('activa') ||
      text.includes('jupiter') ||
      text.includes('access') ||
      text.includes('ntorq') ||
      text.includes('chetak') ||
      text.includes('ather') ||
      text.includes('ola') ||
      text.includes('scoot') ||
      text.includes('burgman') ||
      text.includes('vespa')
    ) {
      return 'scooter';
    }
    if (
      text.includes('r15') ||
      text.includes('duke') ||
      text.includes('rc') ||
      text.includes('ninja') ||
      text.includes('apache') ||
      text.includes('pulsar') ||
      text.includes('cbr') ||
      text.includes('mt') ||
      text.includes('rr')
    ) {
      return 'sports_bike';
    }
    return 'cruiser_bike';
  }

  if (
    text.includes('creta') ||
    text.includes('seltos') ||
    text.includes('nexon') ||
    text.includes('brezza') ||
    text.includes('thar') ||
    text.includes('scorpio') ||
    text.includes('fortuner') ||
    text.includes('innova') ||
    text.includes('xuv') ||
    text.includes('safari') ||
    text.includes('harrier') ||
    text.includes('bolero') ||
    text.includes('ertiga') ||
    text.includes('venue') ||
    text.includes('sonet') ||
    text.includes('punch') ||
    text.includes('suv')
  ) {
    return 'suv';
  }
  if (
    text.includes('city') ||
    text.includes('verna') ||
    text.includes('ciaz') ||
    text.includes('dzire') ||
    text.includes('amaze') ||
    text.includes('civic') ||
    text.includes('virtus') ||
    text.includes('slavia') ||
    text.includes('aura') ||
    text.includes('tigor') ||
    text.includes('camry') ||
    text.includes('sedan')
  ) {
    return 'sedan';
  }
  return 'hatchback';
}
