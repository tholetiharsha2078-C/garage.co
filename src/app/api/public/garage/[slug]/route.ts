import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { readCustomerSessionFromRequest } from '@/lib/customer-session';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();

  if (!cleanSlug) {
    return NextResponse.json({ error: 'Invalid garage slug.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: garage, error } = await admin
    .from('garages')
    .select('id, name, slug, phone, address, gst_number')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (error) {
    console.error('[public/garage GET] Error fetching garage:', error.message);
    return NextResponse.json(
      { error: 'Unable to load garage showroom.' },
      { status: 500 }
    );
  }

  if (!garage) {
    return NextResponse.json({ error: 'Garage not found.' }, { status: 404 });
  }

  const session = readCustomerSessionFromRequest(request, garage.id);

  return NextResponse.json(
    {
      garage,
      authenticated: Boolean(session),
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
