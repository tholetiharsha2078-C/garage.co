import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import {
  MechanicJobDetail,
  type MechanicJobDetailData,
} from '@/components/mechanic/mechanic-job-detail';
import type {
  JobItemType,
  JobStatus,
  MechanicJobItemRecord,
  MechanicPartOption,
  VehicleType,
} from '@/types/database';

export default async function MechanicJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role !== 'mechanic') {
    redirect('/dashboard');
  }

  const { id } = await params;
  const supabase = await createClient();

  // SECURITY: Never query selling_price, buying_price, unit_price, or pending_dues
  const [jobRes, itemsRes, partsRpcRes] = await Promise.all([
    supabase
      .from('job_cards')
      .select(
        `
        id, status, odometer_reading, customer_complaints, intake_media_urls, mechanic_notes, created_at,
        service_preset, estimated_duration_mins, work_started_at, estimated_completion_at, is_delayed,
        vehicle:vehicles(id, reg_number, type, brand_model)
      `
      )
      .eq('id', id)
      .eq('garage_id', garage.id)
      .eq('assigned_mechanic_id', staff.id)
      .maybeSingle(),
    supabase
      .from('job_items')
      .select(
        'id, job_card_id, item_type, part_id, description, qty, is_customer_provided, approval_status, created_at'
      )
      .eq('job_card_id', id)
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: true }),
    supabase.rpc('mechanic_list_parts'),
  ]);

  if (!jobRes.data) {
    notFound();
  }

  const row = jobRes.data;
  const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;

  const initialJob: MechanicJobDetailData = {
    id: row.id,
    status: row.status as JobStatus,
    odometer_reading: row.odometer_reading,
    customer_complaints: row.customer_complaints,
    intake_media_urls: row.intake_media_urls ?? [],
    mechanic_notes: row.mechanic_notes,
    created_at: row.created_at,
    service_preset: row.service_preset,
    estimated_duration_mins: row.estimated_duration_mins,
    work_started_at: row.work_started_at,
    estimated_completion_at: row.estimated_completion_at,
    is_delayed: Boolean(row.is_delayed),
    vehicle: v
      ? {
          id: v.id,
          reg_number: v.reg_number,
          type: v.type as VehicleType,
          brand_model: v.brand_model,
        }
      : null,
  };

  const initialItems: MechanicJobItemRecord[] = (itemsRes.data ?? []).map(
    (it) => ({
      id: it.id,
      job_card_id: it.job_card_id,
      item_type: it.item_type as JobItemType,
      part_id: it.part_id,
      description: it.description,
      qty: Number(it.qty ?? 1),
      is_customer_provided: Boolean(it.is_customer_provided),
      approval_status:
        it.approval_status as MechanicJobItemRecord['approval_status'],
      created_at: it.created_at,
    })
  );

  const partsList: MechanicPartOption[] = (
    (partsRpcRes.data ?? []) as {
      id: string;
      part_name: string;
      category: string;
      stock_qty: number;
    }[]
  ).map((p) => ({
    id: p.id,
    part_name: p.part_name,
    category: p.category as MechanicPartOption['category'],
    stock_qty: Number(p.stock_qty ?? 0),
  }));

  return (
    <MechanicJobDetail
      garage={garage}
      staff={staff}
      initialJob={initialJob}
      initialItems={initialItems}
      partsList={partsList}
    />
  );
}
