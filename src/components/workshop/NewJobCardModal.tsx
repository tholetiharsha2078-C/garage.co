'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bike,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  X,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type { StaffOption, VehicleType } from '@/types/database';
import {
  normalizeRegNumber,
  uploadAndAttachJobMedia,
  validateMediaFile,
} from '@/lib/workshop';
import { useSpeechDictation } from '@/components/workshop/use-speech-dictation';
import { getServicePresetsForType } from '@/lib/service-presets';
import { buildPhoneMatchVariants, normalizePhone10 } from '@/lib/phone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface NewJobCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  garageId: string;
  mechanics: StaffOption[];
  onCreated?: (jobCardId: string) => void;
}

interface LocalPreview {
  id: string;
  file: File;
  url: string;
  isVideo: boolean;
}

export function NewJobCardModal({
  open,
  onOpenChange,
  garageId,
  mechanics,
  onCreated,
}: NewJobCardModalProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [regNumber, setRegNumber] = React.useState('');
  const [customerName, setCustomerName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [vehicleType, setVehicleType] = React.useState<VehicleType>('2W');
  const [brandModel, setBrandModel] = React.useState('');
  const [odometer, setOdometer] = React.useState('');
  const [servicePreset, setServicePreset] = React.useState('');
  const [estimatedMins, setEstimatedMins] = React.useState('60');
  const [complaints, setComplaints] = React.useState('');
  const [assignedMechanicId, setAssignedMechanicId] = React.useState('');
  const [docsOpen, setDocsOpen] = React.useState(false);
  const [insuranceExpiry, setInsuranceExpiry] = React.useState('');
  const [pucExpiry, setPucExpiry] = React.useState('');

  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [returningInfo, setReturningInfo] = React.useState<{
    pastVisits: number;
  } | null>(null);

  const [previews, setPreviews] = React.useState<LocalPreview[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const galleryInputRef = React.useRef<HTMLInputElement | null>(null);
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);

  const { supported: speechSupported, listening, toggleListening, stopListening } =
    useSpeechDictation({
      language: locale,
      onTranscript: (spoken) => {
        setComplaints((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
      },
    });

  // Clean up object URLs on unmount or reset
  const clearAllPreviews = React.useCallback(() => {
    setPreviews((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.url));
      return [];
    });
  }, []);

  const resetForm = React.useCallback(() => {
    stopListening();
    setRegNumber('');
    setCustomerName('');
    setPhone('');
    setVehicleType('2W');
    setBrandModel('');
    setOdometer('');
    setServicePreset('');
    setEstimatedMins('60');
    setComplaints('');
    setAssignedMechanicId('');
    setDocsOpen(false);
    setInsuranceExpiry('');
    setPucExpiry('');
    setReturningInfo(null);
    setErrorMsg(null);
    clearAllPreviews();
  }, [clearAllPreviews, stopListening]);

  React.useEffect(() => {
    if (!open) {
      stopListening();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        stopListening();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, submitting, stopListening, onOpenChange]);

  const handleClose = () => {
    if (submitting) return;
    stopListening();
    onOpenChange(false);
  };

  // Debounced (300ms) registration number lookup
  React.useEffect(() => {
    const normalized = normalizeRegNumber(regNumber);
    if (!open || normalized.length < 4) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLookupLoading(true);
      try {
        const supabase = createClient();
        const { data: vehicle } = await supabase
          .from('vehicles')
          .select(
            'id, reg_number, type, brand_model, last_odometer, insurance_expiry, puc_expiry, customer:customers(id, name, phone)'
          )
          .eq('garage_id', garageId)
          .eq('reg_number', normalized)
          .maybeSingle();

        if (cancelled) return;

        if (!vehicle) {
          setReturningInfo(null);
          return;
        }

        const cust = Array.isArray(vehicle.customer)
          ? vehicle.customer[0]
          : vehicle.customer;

        if (cust) {
          setCustomerName(cust.name ?? '');
          setPhone(cust.phone ?? '');
        }
        setVehicleType((vehicle.type as VehicleType) ?? '2W');
        setBrandModel(vehicle.brand_model ?? '');
        if (vehicle.insurance_expiry) {
          setInsuranceExpiry(vehicle.insurance_expiry);
        }
        if (vehicle.puc_expiry) {
          setPucExpiry(vehicle.puc_expiry);
        }

        const { count } = await supabase
          .from('job_cards')
          .select('id', { count: 'exact', head: true })
          .eq('garage_id', garageId)
          .eq('vehicle_id', vehicle.id);

        if (!cancelled) {
          setReturningInfo({ pastVisits: count ?? 0 });
        }
      } finally {
        if (!cancelled) {
          setLookupLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [garageId, open, regNumber]);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const added: LocalPreview[] = [];
    for (const file of Array.from(fileList)) {
      const err = validateMediaFile(file);
      if (err) {
        setErrorMsg(err);
        continue;
      }
      added.push({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
        isVideo: file.type.startsWith('video/'),
      });
    }

    if (added.length > 0) {
      setPreviews((prev) => [...prev, ...added]);
    }
  };

  const removePreview = (id: string) => {
    setPreviews((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanReg = normalizeRegNumber(regNumber);
    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const cleanBrand = brandModel.trim();

    if (cleanReg.length < 4) {
      setErrorMsg('Please enter a valid registration number (e.g. KA01AB1234).');
      return;
    }
    if (cleanName.length < 2) {
      setErrorMsg('Please enter the customer name.');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('Please enter a valid customer mobile number.');
      return;
    }
    if (cleanBrand.length < 2) {
      setErrorMsg('Please enter the vehicle brand & model.');
      return;
    }

    const parsedOdo = odometer.trim() ? Number.parseInt(odometer, 10) : null;
    if (odometer.trim() && (Number.isNaN(parsedOdo) || (parsedOdo ?? 0) < 0)) {
      setErrorMsg('Odometer reading must be a positive number.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      // 1. Match existing customer by normalized phone variants before inserting
      const normalizedPhone = normalizePhone10(cleanPhone);
      const phoneVariants = buildPhoneMatchVariants(cleanPhone);

      const { data: existingCustomer, error: customerLookupError } =
        await supabase
          .from('customers')
          .select('id')
          .eq('garage_id', garageId)
          .in('phone', phoneVariants)
          .limit(1)
          .maybeSingle();

      if (customerLookupError) {
        throw new Error(customerLookupError.message);
      }

      let customerId = existingCustomer?.id;
      if (customerId) {
        await supabase
          .from('customers')
          .update({ name: cleanName })
          .eq('id', customerId)
          .eq('garage_id', garageId);
      } else {
        const { data: insertedCustomer, error: customerError } = await supabase
          .from('customers')
          .insert({
            garage_id: garageId,
            name: cleanName,
            phone: normalizedPhone,
          })
          .select('id')
          .single();

        if (customerError || !insertedCustomer) {
          throw new Error(
            customerError?.message ?? 'Failed to save customer.'
          );
        }
        customerId = insertedCustomer.id;
      }

      // 2. Upsert vehicle by (garage_id, reg_number)
      const { data: vehicleRow, error: vehicleError } = await supabase
        .from('vehicles')
        .upsert(
          {
            garage_id: garageId,
            customer_id: customerId,
            reg_number: cleanReg,
            type: vehicleType,
            brand_model: cleanBrand,
            last_odometer: parsedOdo ?? 0,
            insurance_expiry: insuranceExpiry || null,
            puc_expiry: pucExpiry || null,
          },
          { onConflict: 'garage_id,reg_number' }
        )
        .select('id')
        .single();

      if (vehicleError || !vehicleRow) {
        throw new Error(vehicleError?.message ?? 'Failed to save vehicle.');
      }

      // 3. Insert job_card
      const parsedMins = estimatedMins.trim()
        ? Number.parseInt(estimatedMins, 10)
        : 60;
      const safeEstMins =
        !Number.isNaN(parsedMins) && parsedMins > 0 ? parsedMins : 60;

      const { data: jobCardRow, error: jobError } = await supabase
        .from('job_cards')
        .insert({
          garage_id: garageId,
          vehicle_id: vehicleRow.id,
          assigned_mechanic_id: assignedMechanicId || null,
          status: 'checked_in',
          odometer_reading: parsedOdo,
          service_preset: servicePreset.trim() || null,
          estimated_duration_mins: safeEstMins,
          customer_complaints: complaints.trim() || null,
          intake_media_urls: [],
        })
        .select('id')
        .single();

      if (jobError || !jobCardRow) {
        throw new Error(jobError?.message ?? 'Failed to create job card.');
      }

      // 4. Upload intake media & attach via append_job_media RPC (non-blocking after card creation)
      if (previews.length > 0) {
        try {
          await uploadAndAttachJobMedia({
            supabase,
            garageId,
            jobCardId: jobCardRow.id,
            files: previews.map((p) => p.file),
          });
        } catch (mediaErr) {
          console.error('[NewJobCardModal] Media upload failed after card creation:', mediaErr);
        }
      }

      const createdId = jobCardRow.id;
      resetForm();
      onOpenChange(false);
      onCreated?.(createdId);
      router.push(`/dashboard/jobs/${createdId}`);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create job card.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-job-modal-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Non-scrolling Header */}
        <div className="shrink-0 border-b border-border px-5 py-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="new-job-modal-title"
              className="text-lg font-bold tracking-tight text-foreground"
            >
              {t.newJobCardTitle}
            </h2>
            {t.newJobCardSubtitle && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t.newJobCardSubtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-xl p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Flex Form with Scrollable Body + Pinned Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
            {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Registration Number + Returning Customer Badge */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="job-reg-number">{t.regNumberLabel} *</Label>
            {lookupLoading && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
              </span>
            )}
            {returningInfo && (
              <Badge variant="emerald" className="text-[11px]">
                <CheckCircle2 className="h-3 w-3" />
                {t.returningCustomerBadge} &bull; {returningInfo.pastVisits}{' '}
                {t.pastVisits}
              </Badge>
            )}
          </div>
          <Input
            id="job-reg-number"
            value={regNumber}
            onChange={(e) => {
              const nextVal = e.target.value.toUpperCase();
              setRegNumber(nextVal);
              if (normalizeRegNumber(nextVal).length < 4) {
                setReturningInfo(null);
              }
            }}
            placeholder={t.regNumberPlaceholder}
            className="font-mono text-base font-bold uppercase tracking-wider"
            autoCapitalize="characters"
            required
          />
        </div>

        {/* Customer Name & Phone */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="job-cust-name">{t.customerNameLabel} *</Label>
            <Input
              id="job-cust-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ramesh Sharma"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-cust-phone">{t.phoneLabel} *</Label>
            <Input
              id="job-cust-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              required
            />
          </div>
        </div>

        {/* Vehicle Type 2W/4W Toggle Pills + Brand/Model */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t.vehicleTypeLabel} *</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['2W', '4W'] as VehicleType[]).map((type) => {
                const active = vehicleType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setVehicleType(type)}
                    className={cn(
                      'flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-all cursor-pointer',
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {type === '2W' ? (
                      <Bike className="h-4 w-4" />
                    ) : (
                      <Car className="h-4 w-4" />
                    )}
                    <span>{type}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-brand-model">{t.brandModelLabel} *</Label>
            <Input
              id="job-brand-model"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder={t.brandModelPlaceholder}
              required
            />
          </div>
        </div>

        {/* Odometer & Assign Mechanic */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="job-odometer">
              {t.odometerLabel}{' '}
              <span className="text-xs font-normal text-muted-foreground">
                ({t.optional})
              </span>
            </Label>
            <Input
              id="job-odometer"
              type="number"
              min={0}
              inputMode="numeric"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              placeholder="24500"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-mechanic">{t.assignMechanicLabel}</Label>
            <select
              id="job-mechanic"
              value={assignedMechanicId}
              onChange={(e) => setAssignedMechanicId(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t.unassignedOption}</option>
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Service Preset & Est. Time */}
        <div className="space-y-2 rounded-2xl border border-border bg-muted/30 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-bold">{t.servicePresetLabel}</Label>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">
                {t.estDurationMinsLabel}:
              </span>
              <Input
                type="number"
                min={10}
                max={1440}
                value={estimatedMins}
                onChange={(e) => setEstimatedMins(e.target.value)}
                className="h-8 w-20 text-center font-mono text-xs"
              />
              <span className="text-[11px] text-muted-foreground">min</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {getServicePresetsForType(vehicleType).map((preset) => {
              const selected = servicePreset === preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setServicePreset(selected ? '' : preset.label);
                    if (!selected) {
                      setEstimatedMins(String(preset.mins));
                    }
                  }}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {preset.label} ({preset.mins}m)
                </button>
              );
            })}
          </div>
        </div>

        {/* Complaints + Voice-to-Text */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="job-complaints">{t.complaintsLabel}</Label>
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
          <textarea
            id="job-complaints"
            rows={3}
            value={complaints}
            onChange={(e) => setComplaints(e.target.value)}
            placeholder={t.complaintsPlaceholder}
            className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {/* Intake Photos / Videos Uploader */}
        <div className="space-y-2">
          <Label>{t.intakeMediaLabel}</Label>
          <div className="flex flex-wrap gap-2">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*,video/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera className="h-4 w-4 text-primary" />
              <span>Camera</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => galleryInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4 text-primary" />
              <span>{t.takePhotoVideo}</span>
            </Button>
          </div>

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-4">
              {previews.map((item) => (
                <div
                  key={item.id}
                  className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                >
                  {item.isVideo ? (
                    <video
                      src={item.url}
                      className="h-full w-full object-cover"
                      muted
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt="Intake preview"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removePreview(item.id)}
                    aria-label="Remove media"
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collapsible Vehicle Documents Section */}
        <div className="rounded-xl border border-border bg-muted/30">
          <button
            type="button"
            onClick={() => setDocsOpen((v) => !v)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-foreground cursor-pointer"
          >
            <span>{t.vehicleDocsSection}</span>
            {docsOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {docsOpen && (
            <div className="grid gap-3 border-t border-border p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="job-ins-exp">{t.insuranceExpiryLabel}</Label>
                <Input
                  id="job-ins-exp"
                  type="date"
                  value={insuranceExpiry}
                  onChange={(e) => setInsuranceExpiry(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="job-puc-exp">{t.pucExpiryLabel}</Label>
                <Input
                  id="job-puc-exp"
                  type="date"
                  value={pucExpiry}
                  onChange={(e) => setPucExpiry(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

          </div>

          {/* Non-scrolling Pinned Footer */}
          <div className="shrink-0 border-t border-border bg-card px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.creatingJobCard}</span>
                </>
              ) : (
                <span>{t.createJobCardButton}</span>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
