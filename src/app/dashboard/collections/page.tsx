import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { getIstTodayDateString } from '@/lib/workshop';
import {
  CollectionsView,
  type DateRangePreset,
} from '@/components/dashboard/CollectionsView';
import type { CollectionsReport } from '@/types/database';

function shiftIstDays(baseYmd: string, deltaDays: number): string {
  const dt = new Date(`${baseYmd}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function getMondayOfIstWeek(todayYmd: string): string {
  const dt = new Date(`${todayYmd}T00:00:00Z`);
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return shiftIstDays(todayYmd, diffToMonday);
}

const EMPTY_REPORT: CollectionsReport = {
  total_collection: 0,
  cash_collection: 0,
  upi_collection: 0,
  card_collection: 0,
  revenue_excl_gst: 0,
  parts_buying_cost: 0,
  petty_expenses_total: 0,
  sublet_vendor_cost: 0,
  mechanic_payouts_total: 0,
  total_expenses: 0,
  net_real_profit: 0,
  pending_receivables: 0,
  pending_payables: 0,
  ledger: [],
};

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; start?: string; end?: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  // Strictly Owner Only
  if (staff.role !== 'owner') {
    redirect(staff.role === 'mechanic' ? '/mechanic' : '/dashboard');
  }

  const { range, start, end } = await searchParams;
  const todayIst = getIstTodayDateString();
  const isValidDate = (v?: string) =>
    Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

  let activePreset: DateRangePreset = 'today';
  let startDate = todayIst;
  let endDate = todayIst;

  if (range === 'week') {
    activePreset = 'week';
    startDate = getMondayOfIstWeek(todayIst);
    endDate = todayIst;
  } else if (range === 'month') {
    activePreset = 'month';
    startDate = `${todayIst.slice(0, 7)}-01`;
    endDate = todayIst;
  } else if (range === 'custom' && isValidDate(start) && isValidDate(end)) {
    activePreset = 'custom';
    startDate = start! <= end! ? start! : end!;
    endDate = start! <= end! ? end! : start!;
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_owner_collections_report', {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  const raw = (data && typeof data === 'object' ? data : null) as Partial<
    Record<keyof CollectionsReport, unknown>
  > | null;

  const report: CollectionsReport = raw
    ? {
        total_collection: Number(raw.total_collection ?? 0),
        cash_collection: Number(raw.cash_collection ?? 0),
        upi_collection: Number(raw.upi_collection ?? 0),
        card_collection: Number(raw.card_collection ?? 0),
        revenue_excl_gst: Number(raw.revenue_excl_gst ?? 0),
        parts_buying_cost: Number(raw.parts_buying_cost ?? 0),
        petty_expenses_total: Number(raw.petty_expenses_total ?? 0),
        sublet_vendor_cost: Number(raw.sublet_vendor_cost ?? 0),
        mechanic_payouts_total: Number(raw.mechanic_payouts_total ?? 0),
        total_expenses: Number(raw.total_expenses ?? 0),
        net_real_profit: Number(raw.net_real_profit ?? 0),
        pending_receivables: Number(raw.pending_receivables ?? 0),
        pending_payables: Number(raw.pending_payables ?? 0),
        ledger: Array.isArray(raw.ledger) ? raw.ledger : [],
      }
    : EMPTY_REPORT;

  return (
    <CollectionsView
      garageName={garage.name}
      report={report}
      activePreset={activePreset}
      startDate={startDate}
      endDate={endDate}
    />
  );
}
