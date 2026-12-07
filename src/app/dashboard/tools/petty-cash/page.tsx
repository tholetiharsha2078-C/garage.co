import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { getIstTodayDateString } from '@/lib/workshop';
import { PettyCashView } from '@/components/tools/PettyCashView';
import type { CashboxSummary, PettyExpenseRecord } from '@/types/database';

export default async function PettyCashPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  if (!garage.enabled_modules.petty_cash) {
    redirect('/dashboard');
  }

  const { date } = await searchParams;
  const selectedDate =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getIstTodayDateString();
  const startIso = new Date(`${selectedDate}T00:00:00+05:30`).toISOString();
  const endIso = new Date(`${selectedDate}T23:59:59.999+05:30`).toISOString();

  const supabase = await createClient();

  let expensesQuery = supabase
    .from('petty_expenses')
    .select(
      'id, garage_id, title, amount, logged_by, created_at, staff:staff_users(name)'
    )
    .eq('garage_id', garage.id)
    .gte('created_at', startIso)
    .lte('created_at', endIso)
    .order('created_at', { ascending: false });

  // Billing staff see ONLY expenses they logged themselves
  if (staff.role === 'billing') {
    expensesQuery = expensesQuery.eq('logged_by', staff.id);
  }

  const expensesRes = await expensesQuery;

  const expenses: PettyExpenseRecord[] = (expensesRes.data ?? []).map((e) => {
    const st = Array.isArray(e.staff) ? e.staff[0] : e.staff;
    return {
      id: e.id,
      garage_id: e.garage_id,
      title: e.title,
      amount: Number(e.amount ?? 0),
      logged_by: e.logged_by,
      created_at: e.created_at,
      staff_name: st?.name,
    };
  });

  // SECURITY: get_owner_cashbox_summary() is ONLY called for owner
  let cashboxSummary: CashboxSummary | undefined;
  if (staff.role === 'owner') {
    const { data: summaryData } = await supabase.rpc(
      'get_owner_cashbox_summary',
      { p_date_ist: selectedDate }
    );
    if (summaryData && typeof summaryData === 'object') {
      const s = summaryData as Record<string, unknown>;
      cashboxSummary = {
        cash_invoices: Number(s.cash_invoices ?? 0),
        cash_khata: Number(s.cash_khata ?? 0),
        upi_card_collection: Number(s.upi_card_collection ?? 0),
        petty_expenses_total: Number(s.petty_expenses_total ?? 0),
        actual_cash_in_drawer: Number(s.actual_cash_in_drawer ?? 0),
      };
    }
  }

  return (
    <PettyCashView
      garageId={garage.id}
      staffId={staff.id}
      role={staff.role}
      selectedDate={selectedDate}
      expenses={expenses}
      cashboxSummary={cashboxSummary}
    />
  );
}
