'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Eye,
  IndianRupee,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  Garage,
  InvoiceRecord,
  KhataCustomerRecord,
  StaffRole,
} from '@/types/database';
import { cleanIndianPhoneForWhatsApp } from '@/lib/workshop';
import { cn, formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type BillingTab = 'history' | 'khata';

interface BillingDashboardViewProps {
  garage: Garage;
  role: StaffRole;
  initialInvoices: InvoiceRecord[];
  khataCustomers: KhataCustomerRecord[];
}

export function BillingDashboardView({
  garage,
  role,
  initialInvoices,
  khataCustomers,
}: BillingDashboardViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const isOwner = role === 'owner';

  const [activeTab, setActiveTab] = React.useState<BillingTab>('history');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Owner-only delete confirmation state
  const [deleteTarget, setDeleteTarget] =
    React.useState<InvoiceRecord | null>(null);

  // Khata payment modal state
  const [paymentCustomer, setPaymentCustomer] =
    React.useState<KhataCustomerRecord | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [payMode, setPayMode] = React.useState<'cash' | 'upi' | 'card'>('cash');
  const [payNotes, setPayNotes] = React.useState('');

  const filteredInvoices = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialInvoices;
    return initialInvoices.filter((inv) => {
      const num = inv.invoice_number.toLowerCase();
      const reg = inv.vehicle?.reg_number.toLowerCase() ?? '';
      const custName = inv.customer?.name.toLowerCase() ?? '';
      const custPhone = inv.customer?.phone.toLowerCase() ?? '';
      return (
        num.includes(q) ||
        reg.includes(q) ||
        custName.includes(q) ||
        custPhone.includes(q)
      );
    });
  }, [initialInvoices, searchQuery]);

  const filteredKhata = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return khataCustomers;
    return khataCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [khataCustomers, searchQuery]);

  const handleConfirmDeleteInvoice = async () => {
    if (!isOwner || !deleteTarget) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('delete_invoice_and_restore', {
        p_invoice_id: deleteTarget.id,
      });
      if (error) throw new Error(error.message);

      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete invoice.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRecordKhataPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentCustomer) return;
    setErrorMsg(null);

    const amt = Number.parseFloat(payAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setErrorMsg('Enter an amount greater than 0.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('record_khata_payment', {
        p_customer_id: paymentCustomer.id,
        p_amount: amt,
        p_payment_mode: payMode,
        p_notes: payNotes.trim() || null,
      });

      if (error) throw new Error(error.message);

      setPaymentCustomer(null);
      setPayAmount('');
      setPayNotes('');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to record payment.'
      );
    } finally {
      setBusy(false);
    }
  };

  const buildInvoiceWhatsAppUrl = (inv: InvoiceRecord) => {
    const phone = inv.customer?.phone;
    if (!phone) return null;
    const due = Math.max(inv.grand_total - inv.paid_amount, 0);
    const lines = [
      `Hello ${inv.customer?.name ?? ''},`,
      `Bill *${inv.invoice_number}* from *${garage.name}*${inv.vehicle ? ` (${inv.vehicle.reg_number})` : ''}:`,
      `Total: ₹${inv.grand_total}`,
      `Paid: ₹${inv.paid_amount}`,
      due > 0 ? `*Balance Due: ₹${due}*` : 'Status: Paid in Full',
      due > 0 && garage.upi_id ? `UPI ID: ${garage.upi_id}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/${cleanIndianPhoneForWhatsApp(phone)}?text=${encodeURIComponent(lines)}`;
  };

  const buildKhataReminderUrl = (customer: KhataCustomerRecord) => {
    const lines = [
      `Hello ${customer.name},`,
      `Friendly reminder from *${garage.name}* regarding your pending Khata balance of *₹${customer.pending_dues}*.`,
      garage.upi_id ? `You can pay via UPI: *${garage.upi_id}*` : '',
      'Thank you!',
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/${cleanIndianPhoneForWhatsApp(customer.phone)}?text=${encodeURIComponent(lines)}`;
  };

  const totalKhataDues = khataCustomers.reduce(
    (sum, c) => sum + c.pending_dues,
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.navBilling}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {initialInvoices.length} bills &bull; Khata Dues:{' '}
            {formatINR(totalKhataDues)}
          </p>
        </div>

        <Link href="/dashboard/billing/new">
          <Button type="button">
            <Plus className="h-4 w-4" />
            <span>{t.newQuickBillButton}</span>
          </Button>
        </Link>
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

      {/* 2-Tab Switcher */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'history'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <Receipt className="h-4 w-4" />
          <span>{t.billingTabHistory}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('khata')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'khata'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <Users className="h-4 w-4" />
          <span>
            {t.billingTabKhata} ({khataCustomers.length})
          </span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search invoice #, reg number, customer, phone..."
          className="pl-10"
        />
      </div>

      {/* TAB 1: INVOICES HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {filteredInvoices.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No invoices generated yet. Tap New Quick Bill or Generate Bill
                from a Job Card.
              </CardContent>
            </Card>
          ) : (
            filteredInvoices.map((inv) => {
              const due = Math.max(inv.grand_total - inv.paid_amount, 0);
              const waUrl = buildInvoiceWhatsAppUrl(inv);
              return (
                <Card key={inv.id}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-foreground">
                          {inv.invoice_number}
                        </span>
                        <Badge variant="secondary" className="uppercase">
                          {inv.payment_mode}
                        </Badge>
                        {inv.is_gst_bill && (
                          <Badge variant="outline">GST</Badge>
                        )}
                        {due > 0 ? (
                          <Badge variant="rose">Due {formatINR(due)}</Badge>
                        ) : (
                          <Badge variant="emerald">Paid</Badge>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        {new Date(inv.created_at).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        &bull;{' '}
                        {inv.vehicle
                          ? `${inv.vehicle.reg_number} (${inv.vehicle.brand_model})`
                          : 'Counter Bill'}{' '}
                        &bull; {inv.customer?.name ?? 'Walk-in Customer'}
                      </p>

                      <p className="text-sm font-bold text-foreground">
                        Paid {formatINR(inv.paid_amount)} /{' '}
                        {formatINR(inv.grand_total)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/dashboard/billing/${inv.id}`}>
                        <Button type="button" variant="outline" size="sm">
                          <Eye className="h-3.5 w-3.5" />
                          <span>View / PDF</span>
                        </Button>
                      </Link>

                      <Link href={`/dashboard/billing/${inv.id}?print=thermal`}>
                        <Button type="button" variant="outline" size="sm">
                          <Printer className="h-3.5 w-3.5" />
                          <span>{t.thermalPrintButton}</span>
                        </Button>
                      </Link>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button
                            type="button"
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp</span>
                          </Button>
                        </a>
                      )}

                      {isOwner && (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setDeleteTarget(inv)}
                          aria-label="Delete invoice"
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: CUSTOMER KHATA */}
      {activeTab === 'khata' && (
        <div className="space-y-3">
          {filteredKhata.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No pending customer Khata dues right now.
              </CardContent>
            </Card>
          ) : (
            filteredKhata.map((c) => (
              <Card key={c.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-base font-bold text-foreground">
                      {c.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{c.phone}</p>
                    <p className="mt-1 text-sm font-extrabold text-primary">
                      Pending Due: {formatINR(c.pending_dues)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setErrorMsg(null);
                        setPaymentCustomer(c);
                        setPayAmount(String(c.pending_dues));
                        setPayMode('cash');
                        setPayNotes('');
                      }}
                    >
                      <IndianRupee className="h-3.5 w-3.5" />
                      <span>{t.recordPaymentButton}</span>
                    </Button>

                    <a
                      href={buildKhataReminderUrl(c)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button
                        type="button"
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{t.whatsappReminderButton}</span>
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Owner-only Delete Invoice Confirmation */}
      {isOwner && (
        <SheetModal
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete Invoice & Restore Stock"
          subtitle={deleteTarget?.invoice_number}
          position="center"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This will permanently delete{' '}
              <span className="font-bold text-foreground">
                {deleteTarget?.invoice_number}
              </span>
              , restore deducted part stock quantities, and reverse any unpaid
              Khata balance.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
              >
                {t.cancel}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => void handleConfirmDeleteInvoice()}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Delete Invoice</span>
              </Button>
            </div>
          </div>
        </SheetModal>
      )}

      {/* Record Khata Payment Modal */}
      <SheetModal
        open={Boolean(paymentCustomer)}
        onOpenChange={(open) => {
          if (!open) setPaymentCustomer(null);
        }}
        title={t.recordPaymentButton}
        subtitle={
          paymentCustomer
            ? `${paymentCustomer.name} • Due ${formatINR(paymentCustomer.pending_dues)}`
            : undefined
        }
        position="center"
      >
        <form onSubmit={handleRecordKhataPayment} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="khata-amt">Amount Received (₹) *</Label>
            <Input
              id="khata-amt"
              type="number"
              min={1}
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="khata-mode">{t.paymentModeLabel}</Label>
            <select
              id="khata-mode"
              value={payMode}
              onChange={(e) =>
                setPayMode(e.target.value as 'cash' | 'upi' | 'card')
              }
              className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="khata-notes">Notes ({t.optional})</Label>
            <Input
              id="khata-notes"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="e.g. GPay ref #4219"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentCustomer(null)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.save}</span>
            </Button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
