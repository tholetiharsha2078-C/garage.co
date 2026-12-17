'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Car,
  Check,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import { formatIstTime } from '@/lib/service-presets';
import type {
  Garage,
  InventoryPartOption,
  JobCardWithDetails,
  JobItemRecord,
  JobItemType,
  JobStatus,
  StaffOption,
} from '@/types/database';
import {
  JOB_STATUS_ORDER,
  cleanIndianPhoneForWhatsApp,
  formatElapsedTime,
  getJobStatusLabel,
  getStatusBadgeVariant,
  uploadAndAttachJobMedia,
} from '@/lib/workshop';
import { cn, formatINR } from '@/lib/utils';
import { MediaGallery } from '@/components/workshop/MediaGallery';
import { JobEtaTimerBar } from '@/components/workshop/JobEtaTimerBar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface JobCardDetailViewProps {
  garage: Garage;
  initialJob: JobCardWithDetails;
  initialItems: JobItemRecord[];
  mechanics: StaffOption[];
  parts: InventoryPartOption[];
  existingInvoiceId?: string | null;
}

export function JobCardDetailView({
  garage,
  initialJob,
  initialItems,
  mechanics,
  parts,
  existingInvoiceId = null,
}: JobCardDetailViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const siteOrigin = React.useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ''
  );

  const [jobOverride, setJobOverride] = React.useState<{
    base: JobCardWithDetails;
    value: JobCardWithDetails;
  } | null>(null);
  const [itemsOverride, setItemsOverride] = React.useState<{
    base: JobItemRecord[];
    value: JobItemRecord[];
  } | null>(null);
  const job =
    jobOverride && jobOverride.base === initialJob
      ? jobOverride.value
      : initialJob;
  const items =
    itemsOverride && itemsOverride.base === initialItems
      ? itemsOverride.value
      : initialItems;
  const [busyAction, setBusyAction] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Add item builder state
  const [addMode, setAddMode] = React.useState<JobItemType>('part');
  const [partSearch, setPartSearch] = React.useState('');
  const [selectedPartId, setSelectedPartId] = React.useState('');
  const [customerProvided, setCustomerProvided] = React.useState(false);
  const [itemDesc, setItemDesc] = React.useState('');
  const [itemQty, setItemQty] = React.useState('1');
  const [itemPrice, setItemPrice] = React.useState('');

  const reloadDetail = React.useCallback(async () => {
    const supabase = createClient();
    const [jobRes, itemsRes] = await Promise.all([
      supabase
        .from('job_cards')
        .select(
          `
          id, garage_id, vehicle_id, assigned_mechanic_id, status, odometer_reading,
          customer_complaints, intake_media_urls, mechanic_notes, completed_at, created_at,
          service_preset, estimated_duration_mins, work_started_at, estimated_completion_at, is_delayed, delay_notified_at,
          vehicle:vehicles(
            id, reg_number, type, brand_model, insurance_expiry, puc_expiry,
            customer:customers(id, name, phone)
          ),
          mechanic:staff_users!job_cards_assigned_mechanic_id_fkey(id, name, phone)
        `
        )
        .eq('id', job.id)
        .single(),
      supabase
        .from('job_items')
        .select(
          'id, garage_id, job_card_id, item_type, part_id, description, qty, unit_price, is_customer_provided, approval_status, created_at'
        )
        .eq('job_card_id', job.id)
        .order('created_at', { ascending: true }),
    ]);

    if (jobRes.data) {
      const row = jobRes.data;
      const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
      const cust = v
        ? Array.isArray(v.customer)
          ? v.customer[0]
          : v.customer
        : null;
      const mech = Array.isArray(row.mechanic) ? row.mechanic[0] : row.mechanic;

      setJobOverride({
        base: initialJob,
        value: {
          id: row.id,
          garage_id: row.garage_id,
          vehicle_id: row.vehicle_id,
          assigned_mechanic_id: row.assigned_mechanic_id,
          status: row.status as JobStatus,
          odometer_reading: row.odometer_reading,
          customer_complaints: row.customer_complaints,
          intake_media_urls: row.intake_media_urls ?? [],
          mechanic_notes: row.mechanic_notes,
          completed_at: row.completed_at,
          created_at: row.created_at,
          service_preset: row.service_preset,
          estimated_duration_mins: row.estimated_duration_mins,
          work_started_at: row.work_started_at,
          estimated_completion_at: row.estimated_completion_at,
          is_delayed: Boolean(row.is_delayed),
          delay_notified_at: row.delay_notified_at,
          vehicle: v
            ? {
                id: v.id,
                reg_number: v.reg_number,
                type: v.type as '2W' | '4W',
                brand_model: v.brand_model,
                insurance_expiry: v.insurance_expiry,
                puc_expiry: v.puc_expiry,
                customer: cust
                  ? { id: cust.id, name: cust.name, phone: cust.phone }
                  : null,
              }
            : null,
          mechanic: mech
            ? { id: mech.id, name: mech.name, phone: mech.phone }
            : null,
        },
      });
    }

    if (itemsRes.data) {
      setItemsOverride({
        base: initialItems,
        value: itemsRes.data.map((it) => ({
          id: it.id,
          garage_id: it.garage_id,
          job_card_id: it.job_card_id,
          item_type: it.item_type as JobItemType,
          part_id: it.part_id,
          description: it.description,
          qty: Number(it.qty ?? 1),
          unit_price: Number(it.unit_price ?? 0),
          is_customer_provided: Boolean(it.is_customer_provided),
          approval_status: it.approval_status as JobItemRecord['approval_status'],
          created_at: it.created_at,
        })),
      });
    }
  }, [initialItems, initialJob, job.id]);

  // Subscribe to Realtime updates for this job card (always cleaned up)
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`job-detail-${job.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'job_cards',
          filter: `id=eq.${job.id}`,
        },
        () => {
          void reloadDetail();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [job.id, reloadDetail]);

  const handleStatusChange = async (nextStatus: JobStatus) => {
    if (nextStatus === job.status) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const payload: { status: JobStatus; completed_at?: string } = {
        status: nextStatus,
      };
      if (nextStatus === 'ready') {
        payload.completed_at = new Date().toISOString();
      }
      const { error } = await supabase
        .from('job_cards')
        .update(payload)
        .eq('id', job.id)
        .eq('garage_id', garage.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      await reloadDetail();
      if (nextStatus === 'in_progress' || nextStatus === 'ready') {
        void fetch('/api/notifications/job-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobCardId: job.id, event: nextStatus }),
        }).catch(() => {});
      }
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleMechanicChange = async (nextMechanicId: string) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('job_cards')
        .update({ assigned_mechanic_id: nextMechanicId || null })
        .eq('id', job.id)
        .eq('garage_id', garage.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await reloadDetail();
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleUploadMoreMedia = async (files: File[]) => {
    const supabase = createClient();
    await uploadAndAttachJobMedia({
      supabase,
      garageId: garage.id,
      jobCardId: job.id,
      files,
    });
    await reloadDetail();
    router.refresh();
  };

  const filteredParts = React.useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    const list = q
      ? parts.filter((p) => p.part_name.toLowerCase().includes(q))
      : parts;
    return list.slice(0, 25);
  }, [partSearch, parts]);

  const selectedPart = parts.find((p) => p.id === selectedPartId) ?? null;

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedQty = Number.parseFloat(itemQty);
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      setErrorMsg('Quantity must be greater than 0.');
      return;
    }

    let description = itemDesc.trim();
    let partId: string | null = null;
    let unitPrice = 0;

    if (addMode === 'part') {
      if (!selectedPart) {
        setErrorMsg('Please select a spare part from the list.');
        return;
      }
      partId = selectedPart.id;
      description = selectedPart.part_name;
      unitPrice = customerProvided ? 0 : selectedPart.selling_price;
    } else {
      if (description.length < 2) {
        setErrorMsg('Please enter a description.');
        return;
      }
      const parsedPrice = Number.parseFloat(itemPrice || '0');
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        setErrorMsg('Enter a valid price.');
        return;
      }
      unitPrice = parsedPrice;
    }

    setBusyAction(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('job_items').insert({
        garage_id: garage.id,
        job_card_id: job.id,
        item_type: addMode,
        part_id: partId,
        description,
        qty: parsedQty,
        unit_price: unitPrice,
        is_customer_provided: addMode === 'part' ? customerProvided : false,
        approval_status: 'approved',
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSelectedPartId('');
      setPartSearch('');
      setCustomerProvided(false);
      setItemDesc('');
      setItemQty('1');
      setItemPrice('');
      await reloadDetail();
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleApproveItem = async (itemId: string) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('job_items')
        .update({ approval_status: 'approved' })
        .eq('id', itemId)
        .eq('garage_id', garage.id);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await reloadDetail();
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateQty = async (item: JobItemRecord, nextQty: number) => {
    if (nextQty <= 0) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('job_items')
        .update({ qty: nextQty })
        .eq('id', item.id)
        .eq('garage_id', garage.id);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await reloadDetail();
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('job_items')
        .delete()
        .eq('id', itemId)
        .eq('garage_id', garage.id);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await reloadDetail();
    } finally {
      setBusyAction(false);
    }
  };

  const totals = React.useMemo(() => {
    let partsTotal = 0;
    let laborTotal = 0;
    let subletTotal = 0;

    for (const item of items) {
      const lineTotal = item.is_customer_provided
        ? 0
        : Number(item.qty) * Number(item.unit_price);
      if (item.item_type === 'part') partsTotal += lineTotal;
      else if (item.item_type === 'labor') laborTotal += lineTotal;
      else subletTotal += lineTotal;
    }

    return {
      partsTotal,
      laborTotal,
      subletTotal,
      grandTotal: partsTotal + laborTotal + subletTotal,
    };
  }, [items]);

  const whatsappUrl = React.useMemo(() => {
    const phone = job.vehicle?.customer?.phone;
    if (!phone) return null;

    const cleanPhone = cleanIndianPhoneForWhatsApp(phone);
    const lines = items.map((item, idx) => {
      const lineAmt = item.is_customer_provided
        ? 0
        : Number(item.qty) * Number(item.unit_price);
      return `${idx + 1}. ${item.description} x${item.qty} - ₹${lineAmt}`;
    });

    const message = [
      `Hello ${job.vehicle?.customer?.name ?? ''},`,
      `Estimate from *${garage.name}* for *${job.vehicle?.reg_number ?? ''}* (${job.vehicle?.brand_model ?? ''}):`,
      '',
      ...(lines.length > 0 ? lines : ['Inspection & basic checkup']),
      '',
      `*Estimated Total: ₹${totals.grandTotal}*`,
      'Please reply YES to approve.',
    ].join('\n');

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }, [garage.name, items, job.vehicle, totals.grandTotal]);

  const itemModes: { key: JobItemType; label: string }[] = [
    { key: 'part', label: t.addPartTab },
    { key: 'labor', label: t.addLaborTab },
    ...(garage.enabled_modules.sublet
      ? [{ key: 'sublet' as const, label: t.addSubletTab }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb + Vehicle Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/dashboard/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t.backToJobs}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-2xl font-extrabold tracking-wide text-foreground">
              {job.vehicle?.reg_number ?? '—'}
            </h2>
            <Badge variant="outline">
              {job.vehicle?.type === '2W' ? (
                <Bike className="h-3.5 w-3.5" />
              ) : (
                <Car className="h-3.5 w-3.5" />
              )}
              <span>{job.vehicle?.type}</span>
            </Badge>
            <Badge variant={getStatusBadgeVariant(job.status)}>
              {getJobStatusLabel(job.status, t)}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {job.vehicle?.brand_model} &bull; {job.vehicle?.customer?.name}{' '}
            {job.vehicle?.customer?.phone && (
              <span className="inline-flex items-center gap-1">
                (<Phone className="h-3 w-3" /> {job.vehicle.customer.phone})
              </span>
            )}
            {job.odometer_reading !== null && (
              <> &bull; {job.odometer_reading.toLocaleString('en-IN')} km</>
            )}
            <> &bull; {formatElapsedTime(job.created_at)}</>
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3 w-full sm:w-auto">
          <div className="flex-1 sm:w-52">
            <Label htmlFor="detail-mechanic" className="mb-1.5 block text-xs">
              {t.assignMechanicLabel}
            </Label>
            <select
              id="detail-mechanic"
              value={job.assigned_mechanic_id ?? ''}
              disabled={busyAction}
              onChange={(e) => void handleMechanicChange(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t.unassignedOption}</option>
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

            {existingInvoiceId ? (
            <Link href={`/dashboard/billing/${existingInvoiceId}`}>
              <Button type="button" variant="outline" className="h-10">
                <Receipt className="h-4 w-4 text-emerald-600" />
                <span>{t.viewInvoiceButton}</span>
              </Button>
            </Link>
          ) : (
            <Link href={`/dashboard/billing/new?jobId=${job.id}`}>
              <Button type="button" className="h-10">
                <Receipt className="h-4 w-4" />
                <span>{t.generateBillButton}</span>
              </Button>
            </Link>
          )}

          {job.vehicle?.customer?.phone &&
            (job.status === 'in_progress' || job.status === 'ready') && (
              <a
                href={`https://wa.me/${cleanIndianPhoneForWhatsApp(
                  job.vehicle.customer.phone
                )}?text=${encodeURIComponent(
                  job.status === 'ready'
                    ? `Hi ${job.vehicle.customer.name}, great news! Your ${job.vehicle.brand_model} (${job.vehicle.reg_number}) service at ${garage.name} is COMPLETED and READY FOR PICKUP. Track status: ${siteOrigin}/${garage.slug}`
                    : `Hi ${job.vehicle.customer.name}, work has started on your ${job.vehicle.brand_model} (${job.vehicle.reg_number}) at ${garage.name}.${
                        job.estimated_completion_at
                          ? ` Estimated ready by ~${formatIstTime(
                              job.estimated_completion_at
                            )} IST.`
                          : ''
                      } Live tracker: ${siteOrigin}/${garage.slug}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button type="button" variant="outline" className="h-10">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>{t.notifyCustomerWaBtn}</span>
                </Button>
              </a>
            )}
        </div>
      </div>

      <JobEtaTimerBar
        jobId={job.id}
        status={job.status}
        servicePreset={job.service_preset}
        estimatedDurationMins={job.estimated_duration_mins}
        estimatedCompletionAt={job.estimated_completion_at}
        isDelayed={job.is_delayed}
        onEtaExtended={() => void reloadDetail()}
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1-Click Status Progression Bar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold">
            {t.statusProgression}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {JOB_STATUS_ORDER.map((statusKey, idx) => {
              const currentIdx = JOB_STATUS_ORDER.indexOf(job.status);
              const isCurrent = statusKey === job.status;
              const isDone = idx < currentIdx;
              return (
                <button
                  key={statusKey}
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleStatusChange(statusKey)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer disabled:opacity-60',
                    isCurrent
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : isDone
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isDone && <Check className="h-3.5 w-3.5" />}
                  <span>{getJobStatusLabel(statusKey, t)}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Complaints & Mechanic Notes */}
      {(job.customer_complaints || job.mechanic_notes) && (
        <div className="grid gap-4 md:grid-cols-2">
          {job.customer_complaints && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{t.complaintsLabel}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {job.customer_complaints}
                </p>
              </CardContent>
            </Card>
          )}
          {job.mechanic_notes && (
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>{t.mechanicNotesLabel}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {job.mechanic_notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Media Gallery */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.mediaGallery}</CardTitle>
        </CardHeader>
        <CardContent>
          <MediaGallery
            urls={job.intake_media_urls}
            emptyText={t.noMediaYet}
            addButtonText={t.addMediaButton}
            onUploadFiles={handleUploadMoreMedia}
          />
        </CardContent>
      </Card>

      {/* Estimate & Job Items Builder */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">{t.estimateItemsTitle}</CardTitle>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.sendWhatsAppEstimate}</span>
                </Button>
              </a>
            )}
          </CardHeader>

          <CardContent className="space-y-3">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                No parts or labor items added yet. Use the builder to create an
                estimate.
              </div>
            ) : (
              items.map((item) => {
                const isPending = item.approval_status === 'pending_customer';
                const lineTotal = item.is_customer_provided
                  ? 0
                  : item.qty * item.unit_price;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between',
                      isPending
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-border bg-background'
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="uppercase">
                          {item.item_type}
                        </Badge>
                        {item.is_customer_provided && (
                          <Badge variant="outline">Customer Provided</Badge>
                        )}
                        {isPending && (
                          <Badge variant="amber">
                            {t.pendingApprovalBadge}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-bold text-foreground">
                        {item.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatINR(item.unit_price)} &times; {item.qty} ={' '}
                        <span className="font-bold text-foreground">
                          {formatINR(lineTotal)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isPending && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyAction}
                          onClick={() => void handleApproveItem(item.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t.approveButton}</span>
                        </Button>
                      )}

                      <div className="inline-flex items-center rounded-lg border border-border bg-card">
                        <button
                          type="button"
                          disabled={busyAction || item.qty <= 1}
                          onClick={() =>
                            void handleUpdateQty(item, Math.max(1, item.qty - 1))
                          }
                          aria-label="Decrease quantity"
                          className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-xs font-bold">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleUpdateQty(item, item.qty + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleDeleteItem(item.id)}
                        aria-label="Delete item"
                        className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* Totals Breakdown */}
            <div className="space-y-1.5 rounded-2xl border border-border bg-muted/40 p-4 text-sm">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t.partsSubtotal}</span>
                <span>{formatINR(totals.partsTotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t.laborSubtotal}</span>
                <span>{formatINR(totals.laborTotal)}</span>
              </div>
              {garage.enabled_modules.sublet && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t.subletSubtotal}</span>
                  <span>{formatINR(totals.subletTotal)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-extrabold text-foreground">
                <span>{t.estimatedTotal}</span>
                <span>{formatINR(totals.grandTotal)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Add Item Panel */}
        <Card className="lg:col-span-2 h-fit">
          <CardHeader>
            <div className="flex gap-1 rounded-xl bg-muted p-1">
              {itemModes.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setAddMode(m.key)}
                  className={cn(
                    'flex-1 rounded-lg px-2 py-2 text-xs font-bold transition-all cursor-pointer',
                    addMode === m.key
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleAddItem} className="space-y-3.5">
              {addMode === 'part' ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="part-search">Search Warehouse Parts</Label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="part-search"
                        value={partSearch}
                        onChange={(e) => setPartSearch(e.target.value)}
                        placeholder="Search oil, brake pad, filter..."
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border p-1.5">
                    {filteredParts.map((part) => {
                      const active = selectedPartId === part.id;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => setSelectedPartId(part.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                            active
                              ? 'bg-primary text-primary-foreground'
                              : 'hover:bg-muted text-foreground'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {part.part_name}
                            </p>
                            <p
                              className={cn(
                                'text-[11px]',
                                active
                                  ? 'text-primary-foreground/80'
                                  : 'text-muted-foreground'
                              )}
                            >
                              {part.category} &bull; {part.stock_qty}{' '}
                              {t.inStockLabel}
                            </p>
                          </div>
                          <span className="shrink-0 font-bold">
                            {formatINR(part.selling_price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customerProvided}
                      onChange={(e) => setCustomerProvided(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-primary"
                    />
                    <span>{t.customerProvidedPart}</span>
                  </label>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="item-desc">Description</Label>
                    <Input
                      id="item-desc"
                      value={itemDesc}
                      onChange={(e) => setItemDesc(e.target.value)}
                      placeholder={
                        addMode === 'labor'
                          ? 'e.g. General Service & Wash'
                          : 'e.g. Lathe Cylinder Boring'
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="item-price">Unit Price (₹)</Label>
                    <Input
                      id="item-price"
                      type="number"
                      min={0}
                      step="1"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="450"
                      required
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="item-qty">Qty</Label>
                <Input
                  id="item-qty"
                  type="number"
                  min={0.5}
                  step="0.5"
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={busyAction}
              >
                {busyAction ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>
                  {addMode === 'part'
                    ? t.addPartTab
                    : addMode === 'labor'
                      ? t.addLaborTab
                      : t.addSubletTab}
                </span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
