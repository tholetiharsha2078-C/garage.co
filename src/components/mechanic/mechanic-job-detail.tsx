'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Car,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  PackagePlus,
  Play,
  Save,
  Search,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  Garage,
  JobItemType,
  JobStatus,
  MechanicJobItemRecord,
  MechanicPartOption,
  StaffUser,
  VehicleType,
} from '@/types/database';
import {
  getJobStatusLabel,
  getStatusBadgeVariant,
  uploadAndAttachJobMedia,
} from '@/lib/workshop';
import { useSpeechDictation } from '@/components/workshop/use-speech-dictation';
import { MediaGallery } from '@/components/workshop/MediaGallery';
import { JobEtaTimerBar } from '@/components/workshop/JobEtaTimerBar';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/components/logout-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface MechanicJobDetailData {
  id: string;
  status: JobStatus;
  odometer_reading: number | null;
  customer_complaints: string | null;
  intake_media_urls: string[];
  mechanic_notes: string | null;
  created_at: string;
  service_preset?: string | null;
  estimated_duration_mins?: number | null;
  work_started_at?: string | null;
  estimated_completion_at?: string | null;
  is_delayed?: boolean;
  vehicle: {
    id: string;
    reg_number: string;
    type: VehicleType;
    brand_model: string;
  } | null;
}

interface MechanicJobDetailProps {
  garage: Garage;
  staff: StaffUser;
  initialJob: MechanicJobDetailData;
  initialItems: MechanicJobItemRecord[];
  partsList: MechanicPartOption[];
}

export function MechanicJobDetail({
  garage,
  staff,
  initialJob,
  initialItems,
  partsList,
}: MechanicJobDetailProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [jobOverride, setJobOverride] = React.useState<{
    base: MechanicJobDetailData;
    value: MechanicJobDetailData;
  } | null>(null);
  const [itemsOverride, setItemsOverride] = React.useState<{
    base: MechanicJobItemRecord[];
    value: MechanicJobItemRecord[];
  } | null>(null);
  const [notesOverride, setNotesOverride] = React.useState<{
    base: string | null;
    value: string;
  } | null>(null);

  const job =
    jobOverride && jobOverride.base === initialJob
      ? jobOverride.value
      : initialJob;
  const items =
    itemsOverride && itemsOverride.base === initialItems
      ? itemsOverride.value
      : initialItems;
  const notes =
    notesOverride && notesOverride.base === initialJob.mechanic_notes
      ? notesOverride.value
      : (initialJob.mechanic_notes ?? '');

  const setNotes = React.useCallback(
    (updater: string | ((prev: string) => string)) => {
      setNotesOverride((prevState) => {
        const current =
          prevState && prevState.base === initialJob.mechanic_notes
            ? prevState.value
            : (initialJob.mechanic_notes ?? '');
        const nextVal =
          typeof updater === 'function' ? updater(current) : updater;
        return { base: initialJob.mechanic_notes, value: nextVal };
      });
    },
    [initialJob.mechanic_notes]
  );

  const [partSearch, setPartSearch] = React.useState('');
  const [selectedPartId, setSelectedPartId] = React.useState('');
  const [requestQty, setRequestQty] = React.useState('1');

  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const { supported: speechSupported, listening, toggleListening } =
    useSpeechDictation({
      language: locale,
      onTranscript: (spoken) => {
        setNotes((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
      },
    });

  const reloadJob = React.useCallback(async () => {
    const supabase = createClient();
    const [jobRes, itemsRes] = await Promise.all([
      supabase
        .from('job_cards')
        .select(
          `
          id, status, odometer_reading, customer_complaints, intake_media_urls, mechanic_notes, created_at,
          service_preset, estimated_duration_mins, work_started_at, estimated_completion_at, is_delayed,
          vehicle:vehicles(id, reg_number, type, brand_model)
        `
        )
        .eq('id', job.id)
        .maybeSingle(),
      supabase
        .from('job_items')
        .select(
          'id, job_card_id, item_type, part_id, description, qty, is_customer_provided, approval_status, created_at'
        )
        .eq('job_card_id', job.id)
        .order('created_at', { ascending: true }),
    ]);

    if (jobRes.data) {
      const row = jobRes.data;
      const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
      setJobOverride({
        base: initialJob,
        value: {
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
        },
      });
    }

    if (itemsRes.data) {
      setItemsOverride({
        base: initialItems,
        value: itemsRes.data.map((it) => ({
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
        })),
      });
    }
  }, [initialItems, initialJob, job.id]);

  // Realtime updates for this job card (always cleaned up on unmount)
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`mechanic-job-${job.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'job_cards',
          filter: `id=eq.${job.id}`,
        },
        () => {
          void reloadJob();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [job.id, reloadJob]);

  const handleMechanicStatus = async (nextStatus: 'in_progress' | 'ready') => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('mechanic_update_job_status', {
        p_job_card_id: job.id,
        p_status: nextStatus,
        p_mechanic_notes: notes.trim() || null,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSuccessMsg(t.saved);
      await reloadJob();
      void fetch('/api/notifications/job-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobCardId: job.id, event: nextStatus }),
      }).catch(() => {});
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    const targetStatus: 'in_progress' | 'ready' =
      job.status === 'ready' ? 'ready' : 'in_progress';
    await handleMechanicStatus(targetStatus);
  };

  const handleUploadProof = async (files: File[]) => {
    const supabase = createClient();
    await uploadAndAttachJobMedia({
      supabase,
      garageId: garage.id,
      jobCardId: job.id,
      files,
    });
    await reloadJob();
    router.refresh();
  };

  const filteredParts = React.useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    const list = q
      ? partsList.filter((p) => p.part_name.toLowerCase().includes(q))
      : partsList;
    return list.slice(0, 25);
  }, [partSearch, partsList]);

  const handleRequestPart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedPartId) {
      setErrorMsg('Please select a part first.');
      return;
    }

    const qtyNum = Number.parseFloat(requestQty);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setErrorMsg('Quantity must be greater than 0.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('mechanic_request_part', {
        p_job_card_id: job.id,
        p_part_id: selectedPartId,
        p_qty: qtyNum,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSelectedPartId('');
      setPartSearch('');
      setRequestQty('1');
      setSuccessMsg(t.saved);
      await reloadJob();
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const canStartWork =
    job.status === 'checked_in' ||
    job.status === 'estimate_sent' ||
    job.status === 'approved';
  const canMarkDone = job.status === 'in_progress';

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Mechanic Header — zero billing/financial menus */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/mechanic">
              <BrandLogo compact />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-foreground">
                {staff.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {garage.name}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <LanguageSwitcher />
            <ThemeToggle />
            <LogoutButton showLabel={false} size="icon" variant="outline" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-5 pb-12">
        <Link
          href="/mechanic"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.mechanicFloorTitle}</span>
        </Link>

        {/* Vehicle Summary Card */}
        <Card>
          <CardContent className="space-y-3 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-mono text-2xl font-extrabold tracking-wide text-foreground">
                    {job.vehicle?.reg_number ?? '—'}
                  </h1>
                  <Badge variant="outline">
                    {job.vehicle?.type === '2W' ? (
                      <Bike className="h-3.5 w-3.5" />
                    ) : (
                      <Car className="h-3.5 w-3.5" />
                    )}
                    <span>{job.vehicle?.type ?? '2W'}</span>
                  </Badge>
                </div>
                <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                  {job.vehicle?.brand_model}
                  {job.odometer_reading !== null &&
                    ` • ${job.odometer_reading.toLocaleString('en-IN')} km`}
                </p>
              </div>
              <Badge variant={getStatusBadgeVariant(job.status)}>
                {getJobStatusLabel(job.status, t)}
              </Badge>
            </div>

            {job.customer_complaints && (
              <div className="rounded-xl bg-muted/60 p-3.5">
                <p className="text-[11px] font-bold uppercase text-muted-foreground">
                  {t.complaintsLabel}
                </p>
                <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">
                  {job.customer_complaints}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Live Countdown & Delay ETA Bar (Zero prices) */}
        <JobEtaTimerBar
          jobId={job.id}
          status={job.status}
          servicePreset={job.service_preset}
          estimatedDurationMins={job.estimated_duration_mins}
          estimatedCompletionAt={job.estimated_completion_at}
          isDelayed={job.is_delayed}
          onEtaExtended={() => void reloadJob()}
        />

        {/* Big Thumb-Friendly Action Buttons */}
        {canStartWork && (
          <Button
            type="button"
            size="lg"
            disabled={busy}
            onClick={() => void handleMechanicStatus('in_progress')}
            className="h-14 w-full text-base font-extrabold"
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Play className="h-5 w-5" />
            )}
            <span>{t.startWorkButton}</span>
          </Button>
        )}

        {canMarkDone && (
          <Button
            type="button"
            size="lg"
            disabled={busy}
            onClick={() => void handleMechanicStatus('ready')}
            className="h-14 w-full bg-emerald-600 text-base font-extrabold text-white hover:bg-emerald-700"
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
            <span>{t.markWorkDoneButton}</span>
          </Button>
        )}

        {/* Mechanic Notes with Voice-to-Text */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{t.mechanicNotesLabel}</CardTitle>
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    listening
                      ? 'border-primary bg-primary text-primary-foreground animate-pulse'
                      : 'border-border bg-muted text-foreground hover:bg-muted/80'
                  )}
                >
                  {listening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      <span>{t.listening}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5 text-primary" />
                      <span>{t.voiceInput}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.mechanicNotesPlaceholder}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void handleSaveNotes()}
              className="w-full sm:w-auto"
            >
              <Save className="h-4 w-4" />
              <span>{t.saveNotesButton}</span>
            </Button>
          </CardContent>
        </Card>

        {/* Intake & Broken Part / Proof Media */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.mediaGallery}</CardTitle>
          </CardHeader>
          <CardContent>
            <MediaGallery
              urls={job.intake_media_urls}
              emptyText={t.noMediaYet}
              addButtonText={t.uploadProofButton}
              onUploadFiles={handleUploadProof}
            />
          </CardContent>
        </Card>

        {/* Request Parts Needed (NO prices anywhere) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.requestPartTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleRequestPart} className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  placeholder="Search part name..."
                  className="pl-9"
                />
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
                        'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs transition-colors cursor-pointer',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-muted text-foreground'
                      )}
                    >
                      <span className="truncate font-semibold">
                        {part.part_name}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 text-[11px]',
                          active
                            ? 'text-primary-foreground/85'
                            : 'text-muted-foreground'
                        )}
                      >
                        {part.stock_qty} {t.inStockLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-end gap-2">
                <div className="w-28 space-y-1">
                  <Label htmlFor="mech-part-qty">Qty</Label>
                  <Input
                    id="mech-part-qty"
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={requestQty}
                    onChange={(e) => setRequestQty(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={busy} className="flex-1">
                  <PackagePlus className="h-4 w-4" />
                  <span>{t.requestPartButton}</span>
                </Button>
              </div>
            </form>

            {items.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-bold text-muted-foreground">
                  {t.requestedPartsTitle}
                </p>
                {items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">
                        {it.description}
                      </p>
                      <p className="text-muted-foreground">
                        Qty: {it.qty}
                      </p>
                    </div>
                    <Badge
                      variant={
                        it.approval_status === 'pending_customer'
                          ? 'amber'
                          : 'emerald'
                      }
                    >
                      {it.approval_status === 'pending_customer'
                        ? t.pendingApprovalBadge
                        : t.statusApproved}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
