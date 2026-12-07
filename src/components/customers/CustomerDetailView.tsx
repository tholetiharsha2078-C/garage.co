'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  Bike,
  Car,
  Edit3,
  Loader2,
  Phone,
  Receipt,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  JobStatus,
  PaymentMode,
  ReminderLogRecord,
  VehicleType,
  WarrantyRecord,
} from '@/types/database';
import { getJobStatusLabel, getStatusBadgeVariant } from '@/lib/workshop';
import { formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface CustomerVehicleDetail {
  id: string;
  reg_number: string;
  type: VehicleType;
  brand_model: string;
  last_odometer: number;
  next_service_date: string | null;
  insurance_expiry: string | null;
  puc_expiry: string | null;
}

export interface CustomerJobSummary {
  id: string;
  status: JobStatus;
  customer_complaints: string | null;
  created_at: string;
  reg_number: string;
}

export interface CustomerInvoiceSummary {
  id: string;
  invoice_number: string;
  grand_total: number;
  paid_amount: number;
  payment_mode: PaymentMode;
  created_at: string;
}

export function CustomerDetailView({
  garageId,
  customer,
  vehicles,
  jobs,
  invoices,
  warranties,
  reminderLogs,
}: {
  garageId: string;
  customer: { id: string; name: string; phone: string; pending_dues: number };
  vehicles: CustomerVehicleDetail[];
  jobs: CustomerJobSummary[];
  invoices: CustomerInvoiceSummary[];
  warranties: WarrantyRecord[];
  reminderLogs: ReminderLogRecord[];
}) {
  const router = useRouter();
  const { t } = useI18n();

  const [editingVehicle, setEditingVehicle] =
    React.useState<CustomerVehicleDetail | null>(null);
  const [nextServiceDate, setNextServiceDate] = React.useState('');
  const [insuranceExpiry, setInsuranceExpiry] = React.useState('');
  const [pucExpiry, setPucExpiry] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const openEditDates = (v: CustomerVehicleDetail) => {
    setErrorMsg(null);
    setEditingVehicle(v);
    setNextServiceDate(v.next_service_date ?? '');
    setInsuranceExpiry(v.insurance_expiry ?? '');
    setPucExpiry(v.puc_expiry ?? '');
  };

  const handleSaveDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('vehicles')
        .update({
          next_service_date: nextServiceDate || null,
          insurance_expiry: insuranceExpiry || null,
          puc_expiry: pucExpiry || null,
        })
        .eq('id', editingVehicle.id)
        .eq('garage_id', garageId);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setEditingVehicle(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t.navCustomers}</span>
          </Link>
          <h2 className="mt-1 text-2xl font-extrabold text-foreground">
            {customer.name}
          </h2>
          <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Phone className="h-3.5 w-3.5" />
            <span>{customer.phone}</span>
          </p>
        </div>

        {customer.pending_dues > 0 ? (
          <Link href="/dashboard/billing">
            <Badge variant="rose" className="px-3 py-1.5 text-sm">
              Khata Due: {formatINR(customer.pending_dues)}
            </Badge>
          </Link>
        ) : (
          <Badge variant="emerald" className="px-3 py-1.5 text-sm">
            No Pending Dues
          </Badge>
        )}
      </div>

      {/* Vehicles + Inline Edit Dates */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Registered Vehicles ({vehicles.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {v.type === '2W' ? (
                    <Bike className="h-4 w-4 text-primary" />
                  ) : (
                    <Car className="h-4 w-4 text-primary" />
                  )}
                  <span className="font-mono text-base font-extrabold text-foreground">
                    {v.reg_number}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {v.brand_model}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>Next Service: {v.next_service_date ?? 'Not set'}</span>
                  <span>Insurance: {v.insurance_expiry ?? 'Not set'}</span>
                  <span>PUC: {v.puc_expiry ?? 'Not set'}</span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openEditDates(v)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Service & Document Dates</span>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Past Job Cards */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="h-4 w-4 text-primary" />
              <span>Job History ({jobs.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {jobs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No job cards yet.</p>
            ) : (
              jobs.map((j) => (
                <Link
                  key={j.id}
                  href={`/dashboard/jobs/${j.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-foreground">
                      {j.reg_number}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {j.customer_complaints || 'Periodic checkup'}
                    </p>
                  </div>
                  <Badge variant={getStatusBadgeVariant(j.status)}>
                    {getJobStatusLabel(j.status, t)}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Past Invoices */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-primary" />
              <span>Invoices ({invoices.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {invoices.length === 0 ? (
              <p className="text-xs text-muted-foreground">No invoices yet.</p>
            ) : (
              invoices.map((inv) => (
                <Link
                  key={inv.id}
                  href={`/dashboard/billing/${inv.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 hover:bg-muted"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-foreground">
                      {inv.invoice_number}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(inv.created_at).toLocaleDateString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      &bull; {inv.payment_mode.toUpperCase()}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-foreground">
                    {formatINR(inv.grand_total)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Active Warranties */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Warranties ({warranties.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {warranties.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No warranties recorded.
              </p>
            ) : (
              warranties.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-foreground">{w.part_name}</p>
                    {w.serial_number && (
                      <p className="text-muted-foreground">
                        S/N: {w.serial_number}
                      </p>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    Exp: {w.expiry_date ?? '—'}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Reminder History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-primary" />
              <span>Reminder History ({reminderLogs.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {reminderLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No reminders sent yet.
              </p>
            ) : (
              reminderLogs.map((log) => (
                <div
                  key={log.id}
                  className="space-y-1 rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{log.reminder_type}</Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {log.sent_date_ist} &bull; {log.channel}
                    </span>
                  </div>
                  {log.message_preview && (
                    <p className="line-clamp-2 text-muted-foreground">
                      {log.message_preview}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Service & Document Dates Modal */}
      <SheetModal
        open={Boolean(editingVehicle)}
        onOpenChange={(open) => {
          if (!open) setEditingVehicle(null);
        }}
        title="Edit Service & Document Dates"
        subtitle={
          editingVehicle
            ? `${editingVehicle.reg_number} — ${editingVehicle.brand_model}`
            : undefined
        }
        position="center"
      >
        <form onSubmit={handleSaveDates} className="space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="edit-next-service">Next Service Due Date</Label>
            <Input
              id="edit-next-service"
              type="date"
              value={nextServiceDate}
              onChange={(e) => setNextServiceDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-ins-expiry">{t.insuranceExpiryLabel}</Label>
            <Input
              id="edit-ins-expiry"
              type="date"
              value={insuranceExpiry}
              onChange={(e) => setInsuranceExpiry(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-puc-expiry">{t.pucExpiryLabel}</Label>
            <Input
              id="edit-puc-expiry"
              type="date"
              value={pucExpiry}
              onChange={(e) => setPucExpiry(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingVehicle(null)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.save}</span>
            </Button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
