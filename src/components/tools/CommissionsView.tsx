'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  IndianRupee,
  Loader2,
  Percent,
  Save,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type { MechanicCommissionRow } from '@/types/database';
import { getIstTodayDateString } from '@/lib/workshop';
import { formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function addDays(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function CommissionsView({
  garageId,
  staffId,
  startDate,
  endDate,
  rows,
}: {
  garageId: string;
  staffId: string;
  startDate: string;
  endDate: string;
  rows: MechanicCommissionRow[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const todayIst = React.useMemo(() => getIstTodayDateString(), []);

  const [customStart, setCustomStart] = React.useState(startDate);
  const [customEnd, setCustomEnd] = React.useState(endDate);
  const [rateEdits, setRateEdits] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [payoutTarget, setPayoutTarget] =
    React.useState<MechanicCommissionRow | null>(null);
  const [payoutAmt, setPayoutAmt] = React.useState('');
  const [payoutMode, setPayoutMode] = React.useState<'cash' | 'upi' | 'bank'>(
    'cash'
  );
  const [payoutNotes, setPayoutNotes] = React.useState('');

  const applyRange = (s: string, e: string) => {
    setCustomStart(s);
    setCustomEnd(e);
    router.push(`/dashboard/tools/commissions?start=${s}&end=${e}`);
  };

  const handleSaveRate = async (mechanicId: string) => {
    const raw = rateEdits[mechanicId];
    if (raw === undefined) return;
    const rate = Number.parseFloat(raw);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      setErrorMsg('Commission rate must be between 0% and 100%.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('staff_users')
        .update({ commission_rate: rate })
        .eq('id', mechanicId)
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

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutTarget) return;
    setErrorMsg(null);

    const amt = Number.parseFloat(payoutAmt);
    if (Number.isNaN(amt) || amt <= 0) {
      setErrorMsg('Payout amount must be greater than 0.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('mechanic_payouts').insert({
        garage_id: garageId,
        mechanic_id: payoutTarget.mechanic_id,
        amount: amt,
        payment_mode: payoutMode,
        notes: payoutNotes.trim() || null,
        paid_by: staffId,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      await supabase.from('activity_logs').insert({
        garage_id: garageId,
        staff_id: staffId,
        action: `Recorded ₹${amt} commission payout to ${payoutTarget.mechanic_name}`,
        metadata: {
          mechanic_id: payoutTarget.mechanic_id,
          amount: amt,
          mode: payoutMode,
        },
      });

      setPayoutTarget(null);
      setPayoutAmt('');
      setPayoutNotes('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
              {t.commissionsTitle}
            </h2>
            <Badge variant="rose">{t.ownerOnlyBadge}</Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Labor generated, commission rates, and mechanic payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => applyRange(addDays(todayIst, -6), todayIst)}
          >
            This Week
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              applyRange(`${todayIst.slice(0, 8)}01`, todayIst)
            }
          >
            This Month
          </Button>
          <Input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="h-9 w-36 text-xs"
          />
          <Input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="h-9 w-36 text-xs"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => applyRange(customStart, customEnd)}
          >
            Apply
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

      {rows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            No active mechanics found. Add mechanics in Settings &rarr; Staff.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-bold">Mechanic</th>
                  <th className="px-4 py-3 font-bold text-right">Jobs</th>
                  <th className="px-4 py-3 font-bold text-right">Labor Gen</th>
                  <th className="px-4 py-3 font-bold">Rate %</th>
                  <th className="px-4 py-3 font-bold text-right">Earned</th>
                  <th className="px-4 py-3 font-bold text-right">Paid</th>
                  <th className="px-4 py-3 font-bold text-right">Balance</th>
                  <th className="px-4 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const balance = Math.max(r.commission_earned - r.total_paid, 0);
                  const editValue =
                    rateEdits[r.mechanic_id] ?? String(r.commission_rate);
                  return (
                    <tr key={r.mechanic_id}>
                      <td className="px-4 py-3 font-bold text-foreground">
                        {r.mechanic_name}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.completed_jobs_count}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatINR(r.total_labor_generated)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={editValue}
                            onChange={(e) =>
                              setRateEdits((prev) => ({
                                ...prev,
                                [r.mechanic_id]: e.target.value,
                              }))
                            }
                            className="h-8 w-20 text-xs"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void handleSaveRate(r.mechanic_id)}
                            aria-label="Save commission rate"
                            className="h-8 w-8"
                          >
                            <Save className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {formatINR(r.commission_earned)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatINR(r.total_paid)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-primary">
                        {formatINR(balance)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setErrorMsg(null);
                            setPayoutTarget(r);
                            setPayoutAmt(balance > 0 ? String(balance) : '');
                            setPayoutMode('cash');
                            setPayoutNotes('');
                          }}
                        >
                          <IndianRupee className="h-3.5 w-3.5 text-primary" />
                          <span>Record Payout</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Record Payout Modal */}
      <SheetModal
        open={Boolean(payoutTarget)}
        onOpenChange={(open) => {
          if (!open) setPayoutTarget(null);
        }}
        title="Record Mechanic Payout"
        subtitle={payoutTarget?.mechanic_name}
        position="center"
      >
        <form onSubmit={handleRecordPayout} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="payout-amt">Amount (₹) *</Label>
            <Input
              id="payout-amt"
              type="number"
              min={1}
              step="0.01"
              value={payoutAmt}
              onChange={(e) => setPayoutAmt(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payout-mode">{t.paymentModeLabel}</Label>
            <select
              id="payout-mode"
              value={payoutMode}
              onChange={(e) =>
                setPayoutMode(e.target.value as 'cash' | 'upi' | 'bank')
              }
              className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank">Bank Transfer</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payout-notes">Notes ({t.optional})</Label>
            <Input
              id="payout-notes"
              value={payoutNotes}
              onChange={(e) => setPayoutNotes(e.target.value)}
              placeholder="e.g. Weekly incentive settlement"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayoutTarget(null)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Percent className="h-4 w-4" />
              )}
              <span>{t.save}</span>
            </Button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
