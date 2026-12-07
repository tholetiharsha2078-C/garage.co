import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import {
  SubletWorkView,
  type ActiveJobCardOption,
} from '@/components/tools/SubletWorkView';
import type {
  SubletJobOwnerRecord,
  SubletJobRecord,
  SubletStatus,
  VendorRecord,
} from '@/types/database';

export default async function SubletToolsPage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  if (!garage.enabled_modules.sublet) {
    redirect('/dashboard');
  }

  const supabase = await createClient();

  const [subletsRes, jobsRes] = await Promise.all([
    supabase
      .from('sublet_jobs')
      .select(
        `
        id, garage_id, job_card_id, partner_name, partner_phone, description,
        customer_price, status, sent_at, received_at, created_at,
        job_card:job_cards(id, vehicle:vehicles(reg_number, brand_model))
      `
      )
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('job_cards')
      .select('id, vehicle:vehicles(reg_number, brand_model)')
      .eq('garage_id', garage.id)
      .neq('status', 'delivered')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const activeJobCards: ActiveJobCardOption[] = (jobsRes.data ?? []).map(
    (jc) => {
      const v = Array.isArray(jc.vehicle) ? jc.vehicle[0] : jc.vehicle;
      return {
        id: jc.id,
        reg_number: v?.reg_number ?? '—',
        brand_model: v?.brand_model ?? 'Vehicle',
      };
    }
  );

  const baseSublets: SubletJobRecord[] = (subletsRes.data ?? []).map((row) => {
    const jc = Array.isArray(row.job_card) ? row.job_card[0] : row.job_card;
    const veh = jc
      ? Array.isArray(jc.vehicle)
        ? jc.vehicle[0]
        : jc.vehicle
      : null;

    return {
      id: row.id,
      garage_id: row.garage_id,
      job_card_id: row.job_card_id,
      partner_name: row.partner_name,
      partner_phone: row.partner_phone,
      description: row.description,
      customer_price: Number(row.customer_price ?? 0),
      status: row.status as SubletStatus,
      sent_at: row.sent_at,
      received_at: row.received_at,
      created_at: row.created_at,
      job_card: jc
        ? {
            id: jc.id,
            vehicle: veh
              ? {
                  reg_number: veh.reg_number,
                  brand_model: veh.brand_model,
                }
              : null,
          }
        : null,
    };
  });

  // SECURITY: sublet_job_costs and vendors are queried ONLY for owner
  if (staff.role === 'owner') {
    const [costsRes, vendorsRes] = await Promise.all([
      supabase
        .from('sublet_job_costs')
        .select('sublet_job_id, vendor_id, vendor_cost, is_paid_to_vendor')
        .eq('garage_id', garage.id),
      supabase
        .from('vendors')
        .select('id, garage_id, name, phone, type, pending_payable, created_at')
        .eq('garage_id', garage.id)
        .order('name', { ascending: true }),
    ]);

    const vendors: VendorRecord[] = (vendorsRes.data ?? []).map((v) => ({
      id: v.id,
      garage_id: v.garage_id,
      name: v.name,
      phone: v.phone,
      type: v.type as VendorRecord['type'],
      pending_payable: Number(v.pending_payable ?? 0),
      created_at: v.created_at,
    }));

    const vendorById = new Map(vendors.map((v) => [v.id, v.name]));
    const costBySubletId = new Map(
      (costsRes.data ?? []).map((c) => [c.sublet_job_id, c])
    );

    const ownerSublets: SubletJobOwnerRecord[] = baseSublets.map((s) => {
      const c = costBySubletId.get(s.id);
      const vid = c?.vendor_id ?? null;
      return {
        ...s,
        vendor_id: vid,
        vendor_name: vid ? (vendorById.get(vid) ?? null) : null,
        vendor_cost: Number(c?.vendor_cost ?? 0),
        is_paid_to_vendor: Boolean(c?.is_paid_to_vendor),
      };
    });

    return (
      <SubletWorkView
        garageId={garage.id}
        role={staff.role}
        initialSublets={ownerSublets}
        activeJobCards={activeJobCards}
        vendors={vendors}
      />
    );
  }

  return (
    <SubletWorkView
      garageId={garage.id}
      role={staff.role}
      initialSublets={baseSublets}
      activeJobCards={activeJobCards}
    />
  );
}
