'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Banknote, Loader2 } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface QuickExpenseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  garageId: string;
  staffId: string;
}

export function QuickExpenseModal({
  open,
  onOpenChange,
  garageId,
  staffId,
}: QuickExpenseModalProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [title, setTitle] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim();
    const numAmt = Number.parseFloat(amount || '0');
    if (cleanTitle.length < 2) {
      setErrorMsg('Enter an expense description (e.g. Tea & Snacks).');
      return;
    }
    if (Number.isNaN(numAmt) || numAmt <= 0) {
      setErrorMsg('Amount must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('petty_expenses').insert({
        garage_id: garageId,
        title: cleanTitle,
        amount: numAmt,
        logged_by: staffId,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setTitle('');
      setAmount('');
      onOpenChange(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SheetModal
      open={open}
      onOpenChange={onOpenChange}
      title={t.actionAddExpense}
      subtitle="Log tea, courier, bolts, or small workshop cash spend."
      position="center"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="petty-title">Expense Title *</Label>
          <Input
            id="petty-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Tea & Snacks / 10mm Bolts"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="petty-amount">Amount (₹) *</Label>
          <Input
            id="petty-amount"
            type="number"
            min={1}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="120"
            required
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t.cancel}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Banknote className="h-4 w-4" />
            )}
            <span>{t.save}</span>
          </Button>
        </div>
      </form>
    </SheetModal>
  );
}
