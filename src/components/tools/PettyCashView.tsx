'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Banknote,
  CreditCard,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  CashboxSummary,
  PettyExpenseRecord,
  StaffRole,
} from '@/types/database';
import { formatINR } from '@/lib/utils';
import { QuickExpenseModal } from '@/components/tools/QuickExpenseModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function PettyCashView({
  garageId,
  staffId,
  role,
  selectedDate,
  expenses,
  cashboxSummary,
}: {
  garageId: string;
  staffId: string;
  role: StaffRole;
  selectedDate: string;
  expenses: PettyExpenseRecord[];
  cashboxSummary?: CashboxSummary;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const isOwner = role === 'owner';

  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleDateChange = (nextDate: string) => {
    router.push(`/dashboard/tools/petty-cash?date=${nextDate}`);
  };

  const handleDeleteExpense = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('petty_expenses')
        .delete()
        .eq('id', id)
        .eq('garage_id', garageId);

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const totalCashIn = cashboxSummary
    ? cashboxSummary.cash_invoices + cashboxSummary.cash_khata
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.pettyCashboxTitle}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {isOwner
              ? 'Live IST cash drawer reconciliation & workshop expenses.'
              : 'Log daily petty expenses.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="h-10 w-40 text-xs"
          />
          <Button type="button" onClick={() => setExpenseModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{t.actionAddExpense}</span>
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Owner-Only Cashbox Summary Cards */}
      {isOwner && cashboxSummary && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>Cash In (Bills + Khata)</span>
                <Banknote className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-foreground">
                {formatINR(totalCashIn)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>UPI / Card In</span>
                <CreditCard className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-foreground">
                {formatINR(cashboxSummary.upi_card_collection)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>Petty Expenses</span>
                <Wallet className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-foreground">
                {formatINR(cashboxSummary.petty_expenses_total)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span>Actual Cash in Drawer</span>
                <Badge variant="rose">Owner</Badge>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-primary">
                {formatINR(cashboxSummary.actual_cash_in_drawer)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Expenses List */}
      <Card>
        <CardContent className="divide-y divide-border p-0">
          {expenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No petty expenses logged on {selectedDate}.
            </div>
          ) : (
            expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {exp.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(exp.created_at).toLocaleTimeString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {exp.staff_name ? ` • ${exp.staff_name}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-foreground">
                    {formatINR(exp.amount)}
                  </span>
                  {(isOwner || exp.logged_by === staffId) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteExpense(exp.id)}
                      aria-label="Delete expense"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <QuickExpenseModal
        open={expenseModalOpen}
        onOpenChange={setExpenseModalOpen}
        garageId={garageId}
        staffId={staffId}
      />
    </div>
  );
}
