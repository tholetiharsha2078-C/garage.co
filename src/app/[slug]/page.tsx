import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/utils/supabase/admin';
import { readCustomerSessionFromCookies } from '@/lib/customer-session';
import {
  CustomerShowroomClient,
  type PublicGarageSummary,
} from '@/components/showroom/CustomerShowroomClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();

  const admin = createAdminClient();
  const { data: garage } = await admin
    .from('garages')
    .select('name')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (!garage) {
    return { title: 'Garage Not Found | Garage.co' };
  }

  return {
    title: `Garage.co | ${garage.name} Digital Showroom`,
    description: `Live pit-stop tracker, 3D vehicle showcase, digital service book, and appointment booking with ${garage.name} powered by Garage.co.`,
  };
}

export default async function PublicGarageShowroomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(slug).trim().toLowerCase();

  const admin = createAdminClient();
  const { data: garage, error } = await admin
    .from('garages')
    .select('id, name, slug, phone, address, gst_number')
    .eq('slug', cleanSlug)
    .maybeSingle();

  if (error || !garage) {
    notFound();
  }

  const session = await readCustomerSessionFromCookies(garage.id);
  const safeGarage: PublicGarageSummary = {
    id: garage.id,
    name: garage.name,
    slug: garage.slug,
    phone: garage.phone,
    address: garage.address,
    gst_number: garage.gst_number,
  };

  return (
    <CustomerShowroomClient
      initialGarage={safeGarage}
      initialAuthenticated={Boolean(session)}
    />
  );
}
