'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileCheck2,
  Gauge,
  Hand,
  Loader2,
  LogOut,
  MapPin,
  Palette,
  Phone,
  RotateCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { downloadInvoicePdf } from '@/lib/pdf-invoice';
import {
  formatCountdownRemaining,
  formatIstTime,
} from '@/lib/service-presets';
import type {
  Garage,
  InvoiceItemRecord,
  InvoiceRecord,
  JobStatus,
  LanguageCode,
  Preset3dModel,
  WarrantyRecord,
} from '@/types/database';
import { DEFAULT_AUTO_WHATSAPP_SETTINGS, DEFAULT_ENABLED_MODULES } from '@/types/database';
import { ShowroomStage } from './ShowroomStage';
import type { ModelSourceMode } from './RealVehicleModel';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  SHOWROOM_COLORS,
  SHOWROOM_PRESETS,
} from './VehicleModels';
import { ShowroomHealthGauges } from './ShowroomHealthGauges';
import { BookingModal, type CreatedAppointment } from './BookingModal';

export interface PublicGarageSummary {
  id: string;
  name: string;
  slug: string;
  phone: string;
  address: string | null;
  gst_number: string | null;
}

interface PortalVehicle {
  id: string;
  reg_number: string;
  type: '2W' | '4W';
  brand_model: string;
  last_odometer: number;
  insurance_expiry: string | null;
  puc_expiry: string | null;
  preset_3d_model: Preset3dModel;
  color_hex: string;
  created_at: string;
}

interface PortalJobCard {
  id: string;
  vehicle_id: string;
  status: JobStatus;
  odometer_reading: number | null;
  customer_complaints: string | null;
  intake_media_urls: string[];
  mechanic_notes: string | null;
  completed_at: string | null;
  created_at: string;
  service_preset?: string | null;
  estimated_duration_mins?: number | null;
  work_started_at?: string | null;
  estimated_completion_at?: string | null;
  is_delayed?: boolean;
  mechanic_name: string | null;
}

interface PortalJobItem {
  id: string;
  job_card_id: string;
  item_type: 'part' | 'labor' | 'sublet';
  description: string;
  qty: number;
  unit_price: number;
  is_customer_provided: boolean;
  approval_status: 'approved' | 'pending_customer';
  created_at: string;
}

interface PortalPayload {
  garage: PublicGarageSummary;
  customer: {
    id: string;
    name: string;
    phone: string;
    created_at: string;
  };
  vehicles: PortalVehicle[];
  jobCards: PortalJobCard[];
  jobItems: PortalJobItem[];
  invoices: InvoiceRecord[];
  invoiceItems: InvoiceItemRecord[];
  warranties: WarrantyRecord[];
  appointments: CreatedAppointment[];
}

function guessClientPreset(
  brandModel: string | null | undefined,
  type: '2W' | '4W'
): Preset3dModel {
  const text = (brandModel ?? '').toLowerCase();
  if (type === '2W') {
    if (
      text.includes('activa') ||
      text.includes('jupiter') ||
      text.includes('access') ||
      text.includes('ntorq') ||
      text.includes('ather') ||
      text.includes('ola') ||
      text.includes('scoot')
    ) {
      return 'scooter';
    }
    if (
      text.includes('r15') ||
      text.includes('duke') ||
      text.includes('ninja') ||
      text.includes('apache') ||
      text.includes('pulsar') ||
      text.includes('mt')
    ) {
      return 'sports_bike';
    }
    return 'cruiser_bike';
  }
  if (
    text.includes('creta') ||
    text.includes('seltos') ||
    text.includes('nexon') ||
    text.includes('brezza') ||
    text.includes('thar') ||
    text.includes('scorpio') ||
    text.includes('fortuner') ||
    text.includes('xuv') ||
    text.includes('suv')
  ) {
    return 'suv';
  }
  if (
    text.includes('city') ||
    text.includes('verna') ||
    text.includes('dzire') ||
    text.includes('amaze') ||
    text.includes('virtus') ||
    text.includes('slavia') ||
    text.includes('sedan')
  ) {
    return 'sedan';
  }
  return 'hatchback';
}

function isVideoUrl(url: string): boolean {
  const clean = url.split('?')[0]?.toLowerCase() ?? '';
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.m4v')
  );
}

const PIT_STOP_STAGES: {
  key: string;
  label: string;
  statuses: JobStatus[];
}[] = [
  { key: 'checked_in', label: 'Checked In', statuses: ['checked_in'] },
  { key: 'estimate_sent', label: 'Estimate', statuses: ['estimate_sent'] },
  {
    key: 'in_progress',
    label: 'On Pit Bay',
    statuses: ['approved', 'in_progress'],
  },
  { key: 'quality_check', label: 'QC Check', statuses: ['quality_check'] },
  { key: 'ready', label: 'Ready', statuses: ['ready', 'delivered'] },
];

function getStageIndex(status: JobStatus): number {
  const idx = PIT_STOP_STAGES.findIndex((s) => s.statuses.includes(status));
  return idx >= 0 ? idx : 0;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';

function formatInr(val: number): string {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function CustomerShowroomClient({
  initialGarage,
  initialAuthenticated,
}: {
  initialGarage: PublicGarageSummary;
  initialAuthenticated: boolean;
}) {
  const { locale, setLocale, t } = useI18n();

  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [portal, setPortal] = useState<PortalPayload | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(initialAuthenticated);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login / Register state
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [regInput, setRegInput] = useState('');
  const [brandModelInput, setBrandModelInput] = useState('');
  const [vehicleTypeInput, setVehicleTypeInput] = useState<'2W' | '4W'>('4W');
  const [registerPreset, setRegisterPreset] =
    useState<Preset3dModel>('hatchback');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Showcase / 3D stage controls
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [previewPreset, setPreviewPreset] =
    useState<Preset3dModel>('sports_bike');
  const [previewColor, setPreviewColor] = useState<string>('#e11d48');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [interactiveOrbit, setInteractiveOrbit] = useState<boolean>(true);
  const [modelSource, setModelSource] =
    useState<ModelSourceMode>('procedural');
  const [savingCustom, setSavingCustom] = useState<boolean>(false);

  // Dashboard tabs & interactive modals
  const [activeTab, setActiveTab] = useState<'tracker' | 'book' | 'warranty'>(
    'tracker'
  );
  const [bookingOpen, setBookingOpen] = useState(false);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(
    null
  );
  const [approvingItemId, setApprovingItemId] = useState<string | null>(null);
  const [lightboxMediaUrl, setLightboxMediaUrl] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [todayIst] = useState(() =>
    new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10)
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [subscribingPush, setSubscribingPush] = useState(false);
  const lastJobStatesRef = useRef<
    Map<string, { status: JobStatus; isDelayed: boolean }>
  >(new Map());

  const canUsePush = useSyncExternalStore(
    () => () => {},
    () =>
      Boolean(VAPID_PUBLIC_KEY) &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window,
    () => false
  );

  const loadPortal = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/portal`,
        { cache: 'no-store' }
      );
      if (res.status === 401) {
        setAuthenticated(false);
        setPortal(null);
        setLoadingPortal(false);
        return;
      }
      if (!res.ok) {
        setLoadingPortal(false);
        return;
      }
      const data = (await res.json()) as PortalPayload;

      // Detect status/delay transitions during silent polling without extra useEffect setState
      if (lastJobStatesRef.current.size > 0) {
        for (const job of data.jobCards) {
          const prev = lastJobStatesRef.current.get(job.id);
          const currDelayed = Boolean(job.is_delayed);
          if (prev) {
            if (prev.status !== job.status) {
              if (job.status === 'in_progress') {
                setToastMsg('Live Update: Technician started work on your vehicle!');
              } else if (job.status === 'ready') {
                setToastMsg('Live Update: Work completed — Ready for Pickup!');
              } else if (job.status === 'quality_check') {
                setToastMsg('Live Update: Your vehicle is now in Quality Check.');
              }
            } else if (!prev.isDelayed && currDelayed) {
              setToastMsg(
                'Schedule Update: Your workshop has updated the estimated ready time.'
              );
            }
          }
        }
      }
      const nextMap = new Map<string, { status: JobStatus; isDelayed: boolean }>();
      for (const job of data.jobCards) {
        nextMap.set(job.id, {
          status: job.status,
          isDelayed: Boolean(job.is_delayed),
        });
      }
      lastJobStatesRef.current = nextMap;

      setPortal(data);
      setAuthenticated(true);
      setSelectedVehicleId((prev) => {
        if (prev && data.vehicles.some((v) => v.id === prev)) return prev;
        return data.vehicles[0]?.id ?? '';
      });
    } finally {
      setLoadingPortal(false);
    }
  }, [initialGarage.slug]);

  useEffect(() => {
    if (!authenticated) return;
    void loadPortal();
  }, [authenticated, loadPortal]);

  // Silent 15-second telemetry polling (while visible) + refresh on focus/visibility
  useEffect(() => {
    if (!authenticated) return;

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadPortal();
      }
    };

    const timer = window.setInterval(refreshIfVisible, 15000);
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [authenticated, loadPortal]);

  useEffect(() => {
    if (!toastMsg) return;
    const tId = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(tId);
  }, [toastMsg]);

  const activeVehicle = useMemo(() => {
    if (!portal || portal.vehicles.length === 0) return null;
    return (
      portal.vehicles.find((v) => v.id === selectedVehicleId) ??
      portal.vehicles[0]
    );
  }, [portal, selectedVehicleId]);

  const resolved3dPreset: Preset3dModel = useMemo(() => {
    if (!authenticated || !activeVehicle) {
      return authMode === 'register' ? registerPreset : previewPreset;
    }
    if (
      activeVehicle.type === '2W' &&
      activeVehicle.preset_3d_model === 'hatchback'
    ) {
      return guessClientPreset(activeVehicle.brand_model, '2W');
    }
    return activeVehicle.preset_3d_model || 'hatchback';
  }, [activeVehicle, authMode, authenticated, previewPreset, registerPreset]);

  const resolvedColorHex = useMemo(() => {
    if (!authenticated || !activeVehicle) return previewColor;
    return activeVehicle.color_hex || '#e11d48';
  }, [activeVehicle, authenticated, previewColor]);

  const vehicleJobs = useMemo(() => {
    if (!portal || !activeVehicle) return [];
    return portal.jobCards.filter((j) => j.vehicle_id === activeVehicle.id);
  }, [portal, activeVehicle]);

  const activeJob = useMemo(
    () => vehicleJobs.find((j) => j.status !== 'delivered') ?? null,
    [vehicleJobs]
  );

  // 1-second live countdown tick while work is in progress
  useEffect(() => {
    if (!authenticated || activeJob?.status !== 'in_progress') return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [authenticated, activeJob?.status]);

  const handleEnableLiveAlerts = async () => {
    if (!canUsePush || subscribingPush || !VAPID_PUBLIC_KEY) return;
    setSubscribingPush(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setToastMsg('Notifications blocked in browser settings.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
      }
      const subJson = sub.toJSON();
      const res = await fetch(
        `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/push-subscribe`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: sub.endpoint,
            keys: {
              p256dh: subJson.keys?.p256dh ?? '',
              auth: subJson.keys?.auth ?? '',
            },
          }),
        }
      );
      if (res.ok) {
        setPushSubscribed(true);
        setToastMsg('Live Push Alerts enabled for your vehicle updates!');
      }
    } catch {
      setToastMsg('Could not enable browser push alerts.');
    } finally {
      setSubscribingPush(false);
    }
  };

  const lastCompletedJob = useMemo(
    () => vehicleJobs.find((j) => j.status === 'delivered') ?? null,
    [vehicleJobs]
  );

  const activeJobItems = useMemo(() => {
    if (!portal || !activeJob) return [];
    return portal.jobItems.filter((item) => item.job_card_id === activeJob.id);
  }, [portal, activeJob]);

  const vehicleInvoices = useMemo(() => {
    if (!portal || !activeVehicle) return [];
    return portal.invoices.filter(
      (inv) => inv.vehicle_id === activeVehicle.id || !inv.vehicle_id
    );
  }, [portal, activeVehicle]);

  const vehicleWarranties = useMemo(() => {
    if (!portal || !activeVehicle) return [];
    return portal.warranties.filter(
      (w) => w.vehicle_id === activeVehicle.id || !w.vehicle_id
    );
  }, [portal, activeVehicle]);

  const vehicleAppointments = useMemo(() => {
    if (!portal || !activeVehicle) return [];
    return portal.appointments.filter((a) => a.vehicle_id === activeVehicle.id);
  }, [portal, activeVehicle]);

  const lastServiceDateIso = useMemo(() => {
    if (lastCompletedJob?.completed_at) return lastCompletedJob.completed_at;
    if (lastCompletedJob?.created_at) return lastCompletedJob.created_at;
    if (vehicleInvoices[0]?.created_at) return vehicleInvoices[0].created_at;
    return null;
  }, [lastCompletedJob, vehicleInvoices]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthSubmitting(true);
    setAuthError(null);

    try {
      const payload =
        authMode === 'login'
          ? {
              mode: 'login',
              phone: phoneInput.trim(),
              reg_number: regInput.trim(),
            }
          : {
              mode: 'register',
              name: nameInput.trim(),
              phone: phoneInput.trim(),
              reg_number: regInput.trim(),
              brand_model: brandModelInput.trim(),
              type: vehicleTypeInput,
              preset_3d_model: registerPreset,
              color_hex: previewColor,
            };

      const res = await fetch(
        `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/login`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        vehicleId?: string;
      };

      if (!res.ok || !json.ok) {
        setAuthError(json.error ?? 'Authentication failed.');
        return;
      }

      if (json.vehicleId) {
        setSelectedVehicleId(json.vehicleId);
      }
      setLoadingPortal(true);
      setAuthenticated(true);
      await loadPortal();
    } catch {
      setAuthError('Network error. Please retry.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch(
      `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/logout`,
      { method: 'POST' }
    );
    setAuthenticated(false);
    setPortal(null);
    setSelectedVehicleId('');
  };

  const handleCustomizeVehicle = async (updates: {
    preset_3d_model?: Preset3dModel;
    color_hex?: string;
  }) => {
    if (!authenticated || !activeVehicle) {
      if (updates.preset_3d_model) {
        setPreviewPreset(updates.preset_3d_model);
        setRegisterPreset(updates.preset_3d_model);
      }
      if (updates.color_hex) {
        setPreviewColor(updates.color_hex);
      }
      return;
    }

    // Optimistic local state update
    setPortal((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === activeVehicle.id ? { ...v, ...updates } : v
        ),
      };
    });

    setSavingCustom(true);
    try {
      await fetch(
        `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/vehicle`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vehicleId: activeVehicle.id,
            ...updates,
          }),
        }
      );
    } finally {
      setSavingCustom(false);
    }
  };

  const handleApproveEstimateItem = async (itemId: string) => {
    if (approvingItemId) return;
    setApprovingItemId(itemId);
    try {
      const res = await fetch(
        `/api/public/garage/${encodeURIComponent(initialGarage.slug)}/approve-item`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobItemId: itemId }),
        }
      );
      if (res.ok) {
        setToastMsg('Estimate item approved! Garage has been notified.');
        await loadPortal();
      } else {
        const json = (await res.json()) as { error?: string };
        setToastMsg(json.error ?? 'Could not approve item.');
      }
    } finally {
      setApprovingItemId(null);
    }
  };

  const handleDownloadInvoice = (invoice: InvoiceRecord) => {
    if (!portal || !activeVehicle) return;
    const items = portal.invoiceItems.filter(
      (it) => it.invoice_id === invoice.id
    );
    const attachedWarranties = portal.warranties.filter(
      (w) => w.invoice_id === invoice.id
    );

    const garageForPdf: Garage = {
      id: initialGarage.id,
      name: initialGarage.name,
      slug: initialGarage.slug,
      phone: initialGarage.phone,
      address: initialGarage.address,
      gst_number: initialGarage.gst_number,
      upi_id: null,
      plan_tier: 'basic',
      enabled_modules: DEFAULT_ENABLED_MODULES,
      auto_whatsapp_settings: DEFAULT_AUTO_WHATSAPP_SETTINGS,
      created_at: new Date().toISOString(),
    };

    const enrichedInvoice: InvoiceRecord = {
      ...invoice,
      customer: {
        id: portal.customer.id,
        name: portal.customer.name,
        phone: portal.customer.phone,
      },
      vehicle: {
        id: activeVehicle.id,
        reg_number: activeVehicle.reg_number,
        type: activeVehicle.type,
        brand_model: activeVehicle.brand_model,
      },
    };

    downloadInvoicePdf({
      garage: garageForPdf,
      invoice: enrichedInvoice,
      items,
      warranties: attachedWarranties,
      upiQrDataUrl: null,
    });
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 selection:bg-rose-600 selection:text-white">
      {/* Floating Glassmorphism Asphalt HUD Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 -skew-x-12 items-center justify-center rounded-lg border border-[#ff1e56]/60 bg-gradient-to-br from-[#ff1e56] to-rose-700 shadow-[0_0_20px_rgba(255,30,86,0.45)]">
              <Sparkles className="h-5 w-5 skew-x-12 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-black uppercase italic tracking-tight text-white sm:text-lg">
                  GARAGE<span className="text-[#ff1e56]">.CO</span>
                </span>
                <span className="hidden -skew-x-12 border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#00e5ff] sm:inline-block">
                  <span className="inline-block skew-x-12">3D PIT-STOP</span>
                </span>
              </div>
              <p className="truncate text-xs text-zinc-400">
                {t.servicePartnerLabel}:{' '}
                <span className="font-semibold text-zinc-100">
                  {initialGarage.name}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Pill */}
            <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5 text-[11px]">
              {(['en', 'hi', 'kn'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void setLocale(code)}
                  className={`rounded-md px-2 py-1 font-semibold uppercase transition ${
                    locale === code
                      ? 'bg-rose-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <a
              href={`tel:${initialGarage.phone}`}
              className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-cyan-400" />
              {initialGarage.phone}
            </a>

            {authenticated && portal && (
              <>
                {canUsePush && (
                  <button
                    type="button"
                    disabled={subscribingPush || pushSubscribed}
                    onClick={() => void handleEnableLiveAlerts()}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      pushSubscribed
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff] hover:bg-[#00e5ff]/20'
                    }`}
                  >
                    {subscribingPush ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : pushSubscribed ? (
                      <BellRing className="h-3.5 w-3.5" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {pushSubscribed ? t.alertsEnabledLabel : t.enableLiveAlertsBtn}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-lg shadow-rose-900/40 transition hover:bg-rose-500"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>{t.bookPitSlot}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-zinc-300 hover:bg-white/10"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed right-4 top-20 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-zinc-950/95 px-4 py-3 text-sm text-emerald-300 shadow-2xl backdrop-blur-xl"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HERO 3D SHOWROOM STAGE */}
      <section className="relative border-b border-white/10">
        <div
          className={`relative w-full transition-all duration-500 ${
            authenticated
              ? 'h-[360px] sm:h-[460px] lg:h-[64vh]'
              : 'min-h-[680px] lg:min-h-[78vh]'
          }`}
        >
          <div className="absolute inset-0">
            <ShowroomStage
              preset={resolved3dPreset}
              colorHex={resolvedColorHex}
              cameraPreset={cameraPreset}
              autoRotate={autoRotate}
              interactive={authenticated ? interactiveOrbit : false}
              onModelSourceChange={setModelSource}
            />
          </div>

          {/* Subtle gradient vignette */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050507] via-transparent to-black/30" />

          {/* UNAUTHENTICATED LOGIN / REGISTER OVERLAY (normal flow prevents mobile clipping) */}
          {!authenticated && (
            <div className="relative z-20 flex min-h-[680px] items-center justify-center px-4 py-8 lg:min-h-[78vh]">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-950/80 p-5 shadow-2xl backdrop-blur-2xl sm:p-6"
              >
                <div className="mb-4 flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-rose-400">
                      Digital Pit-Stop Pass
                    </span>
                    <h1 className="mt-1 text-xl font-black tracking-tight text-white">
                      {initialGarage.name}
                    </h1>
                    {initialGarage.address && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
                        <MapPin className="h-3 w-3 shrink-0 text-cyan-400" />
                        <span className="truncate">{initialGarage.address}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Mode Switcher */}
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/50 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError(null);
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                      authMode === 'login'
                        ? 'bg-rose-600 text-white shadow'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {t.showroomSignInTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError(null);
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                      authMode === 'register'
                        ? 'bg-rose-600 text-white shadow'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {t.showroomRegisterTab}
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  {authMode === 'register' && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Owner Name
                      </label>
                      <input
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="e.g. Karthik Sharma"
                        className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="9876543210"
                        className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Vehicle Reg No.
                      </label>
                      <input
                        type="text"
                        required
                        value={regInput}
                        onChange={(e) =>
                          setRegInput(e.target.value.toUpperCase())
                        }
                        placeholder="KA01AB1234"
                        className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {authMode === 'register' && (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Make & Model
                          </label>
                          <input
                            type="text"
                            required
                            value={brandModelInput}
                            onChange={(e) => setBrandModelInput(e.target.value)}
                            placeholder="Hyundai Creta / Classic 350"
                            className="w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Type
                          </label>
                          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-black/60 p-1">
                            {(['2W', '4W'] as const).map((vt) => (
                              <button
                                key={vt}
                                type="button"
                                onClick={() => {
                                  setVehicleTypeInput(vt);
                                  setRegisterPreset(
                                    vt === '2W' ? 'cruiser_bike' : 'hatchback'
                                  );
                                }}
                                className={`rounded-lg py-1.5 text-xs font-bold ${
                                  vehicleTypeInput === vt
                                    ? 'bg-cyan-500 text-black'
                                    : 'text-zinc-400'
                                }`}
                              >
                                {vt}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          3D Chassis Style
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {SHOWROOM_PRESETS.filter(
                            (p) => p.category === vehicleTypeInput
                          ).map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setRegisterPreset(preset.id)}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                                registerPreset === preset.id
                                  ? 'border-rose-500 bg-rose-500/20 text-white'
                                  : 'border-white/10 bg-white/5 text-zinc-400'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {authError && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-rose-900/50 transition hover:bg-rose-500 disabled:opacity-60"
                  >
                    {authSubmitting && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {authMode === 'login'
                      ? t.showroomEnterBtn
                      : t.showroomRegisterBtn}
                  </button>
                </form>

                {/* Preview Showcase Paint Strip */}
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                    Showroom Preview
                  </span>
                  <div className="flex items-center gap-1.5">
                    {SHOWROOM_COLORS.slice(0, 6).map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        aria-label={c.name}
                        onClick={() => setPreviewColor(c.hex)}
                        className={`h-4 w-4 rounded-full border transition ${
                          previewColor === c.hex
                            ? 'scale-125 border-white'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {/* AUTHENTICATED HUD OVERLAYS */}
          {authenticated && portal && activeVehicle && (
            <>
              {/* Top-left Asphalt Motorsport HUD Telemetry Card */}
              <div className="pointer-events-none absolute left-4 top-4 z-20 flex max-w-[calc(100%-2rem)] flex-col gap-2 sm:left-6 sm:top-6">
                <div className="pointer-events-auto relative inline-flex flex-wrap items-center gap-2.5 overflow-hidden rounded-xl border border-white/15 bg-slate-950/70 px-4 py-2.5 backdrop-blur-xl shadow-2xl">
                  <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#ff1e56] to-[#00e5ff]" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-400">
                        {portal.customer.name}
                      </p>
                      {process.env.NODE_ENV === 'development' && (
                        <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-300">
                          {modelSource === 'glb' ? 'GLB' : 'Procedural'}
                        </span>
                      )}
                    </div>
                    <h1 className="text-base font-black uppercase italic tracking-tight text-white sm:text-xl">
                      {activeVehicle.brand_model}
                    </h1>
                  </div>
                  <div className="-skew-x-12 border border-[#ff1e56]/50 bg-[#ff1e56]/15 px-2.5 py-1 font-mono text-xs font-black tracking-wider text-[#ff7096] shadow-[0_0_12px_rgba(255,30,86,0.2)]">
                    <span className="inline-block skew-x-12">
                      {activeVehicle.reg_number}
                    </span>
                  </div>
                  <div className="hidden items-center gap-1 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[#00e5ff] sm:inline-flex">
                    <Gauge className="h-3.5 w-3.5" />
                    {Number(activeVehicle.last_odometer || 0).toLocaleString(
                      'en-IN'
                    )}{' '}
                    km
                  </div>
                </div>

                {/* Multi-Vehicle Switcher */}
                {portal.vehicles.length > 1 && (
                  <div className="pointer-events-auto flex flex-wrap gap-1.5">
                    {portal.vehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVehicleId(v.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                          v.id === activeVehicle.id
                            ? 'border-rose-500 bg-rose-600/90 text-white shadow'
                            : 'border-white/15 bg-zinc-950/70 text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        {v.reg_number} · {v.brand_model}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Desktop Bottom Controls Dock (Paint Swatches, Body Style & Camera Angles) */}
              <div className="pointer-events-none absolute inset-x-4 bottom-3 z-20 flex flex-col gap-2 lg:inset-x-6 lg:bottom-4 lg:flex-row lg:items-end lg:justify-between">
                {/* Paint + Chassis Customizer (shown inside canvas only on lg+ to prevent mobile overlap) */}
                <div className="pointer-events-auto hidden flex-wrap items-center gap-2.5 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 backdrop-blur-xl shadow-2xl lg:flex">
                  <div className="flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-zinc-400" />
                    <div className="flex items-center gap-1.5">
                      {SHOWROOM_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.name}
                          aria-label={c.name}
                          onClick={() =>
                            void handleCustomizeVehicle({ color_hex: c.hex })
                          }
                          className={`h-5 w-5 rounded-full border-2 transition ${
                            resolvedColorHex.toLowerCase() ===
                            c.hex.toLowerCase()
                              ? 'scale-115 border-white shadow-[0_0_10px_rgba(255,255,255,0.6)]'
                              : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="h-4 w-px bg-white/15 hidden sm:block" />

                  <div className="flex flex-wrap items-center gap-1">
                    {SHOWROOM_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          void handleCustomizeVehicle({ preset_3d_model: p.id })
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          resolved3dPreset === p.id
                            ? 'bg-rose-600 text-white'
                            : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {savingCustom && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                  )}
                </div>

                {/* Camera Angle Presets, Orbit Lock & Turntable */}
                <div className="pointer-events-auto flex flex-wrap items-center gap-1 self-start rounded-xl border border-white/15 bg-slate-950/70 p-1.5 backdrop-blur-xl shadow-2xl lg:self-auto">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map(
                    (presetId) => (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => setCameraPreset(presetId)}
                        className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition sm:px-2.5 sm:text-[11px] ${
                          cameraPreset === presetId
                            ? 'bg-[#00e5ff] text-slate-950 shadow-[0_0_12px_rgba(0,229,255,0.45)]'
                            : 'text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {CAMERA_PRESETS[presetId].label}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setInteractiveOrbit((v) => !v)}
                    title={
                      interactiveOrbit
                        ? 'Pause 3D touch orbit for smooth scrolling'
                        : 'Enable 3D touch orbit'
                    }
                    className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 font-mono text-[10px] font-semibold transition sm:text-[11px] ${
                      interactiveOrbit
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    <Hand className="h-3 w-3" />
                    <span className="sm:hidden">
                      {interactiveOrbit ? '3D' : 'Scroll'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((r) => !r)}
                    title="Toggle turntable auto-spin"
                    className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 font-mono text-[11px] font-semibold transition ${
                      autoRotate
                        ? 'bg-white/15 text-white'
                        : 'text-zinc-400 hover:bg-white/10'
                    }`}
                  >
                    <RotateCw
                      className={`h-3 w-3 ${autoRotate ? 'animate-spin' : ''}`}
                      style={{ animationDuration: '6s' }}
                    />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Mobile Paint & Chassis Dock (<lg): keeps 3D canvas unobstructed on 375px viewports */}
        {authenticated && portal && activeVehicle && (
          <div className="border-t border-white/10 bg-zinc-950/95 px-4 py-3 lg:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-zinc-400" />
                  <div className="flex flex-wrap items-center gap-2">
                    {SHOWROOM_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={c.name}
                        onClick={() =>
                          void handleCustomizeVehicle({ color_hex: c.hex })
                        }
                        className={`h-5 w-5 rounded-full border-2 transition ${
                          resolvedColorHex.toLowerCase() === c.hex.toLowerCase()
                            ? 'scale-115 border-white shadow-[0_0_10px_rgba(255,255,255,0.6)]'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
                {savingCustom && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {SHOWROOM_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      void handleCustomizeVehicle({ preset_3d_model: p.id })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      resolved3dPreset === p.id
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-white/10 bg-white/5 text-zinc-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* AUTHENTICATED SERVICE TELEMETRY, TRACKER, SERVICE BOOK & WARRANTY VAULT */}
      {authenticated && (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
          {loadingPortal && !portal ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-zinc-950/80 py-16">
              <Loader2 className="h-6 w-6 animate-spin text-rose-500" />
              <span className="ml-3 text-sm text-zinc-400">{t.loading}</span>
            </div>
          ) : portal && activeVehicle ? (
            <>
              {/* Telemetry Health Rings */}
              <ShowroomHealthGauges
                lastServiceAt={lastServiceDateIso}
                insuranceExpiry={activeVehicle.insurance_expiry}
                pucExpiry={activeVehicle.puc_expiry}
              />

              {/* Primary Section Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      id: 'tracker' as const,
                      label: t.showroomTabTracker,
                      badge: activeJob ? 'LIVE' : undefined,
                    },
                    {
                      id: 'book' as const,
                      label: t.showroomTabServiceBook,
                      badge:
                        vehicleInvoices.length > 0
                          ? String(vehicleInvoices.length)
                          : undefined,
                    },
                    {
                      id: 'warranty' as const,
                      label: t.showroomTabWarrantyVault,
                      badge:
                        vehicleWarranties.length > 0
                          ? String(vehicleWarranties.length)
                          : undefined,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                        activeTab === tab.id
                          ? 'border-rose-500 bg-rose-600 text-white shadow-lg shadow-rose-900/30'
                          : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.badge && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                            tab.badge === 'LIVE'
                              ? 'bg-emerald-400/20 text-emerald-300'
                              : 'bg-black/30 text-white'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* TAB 1: LIVE PIT-STOP TRACKER */}
              {activeTab === 'tracker' && (
                <div className="space-y-6">
                  {activeJob ? (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-6 rounded-3xl border border-white/15 bg-zinc-950/90 p-5 sm:p-6"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="relative flex h-3 w-3">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                          </span>
                          <div>
                            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-400">
                              Live Pit-Stop Telemetry
                            </p>
                            <h2 className="text-lg font-bold text-white">
                              Active Workshop Bay
                            </h2>
                          </div>
                        </div>

                        {activeJob.mechanic_name && (
                          <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300">
                            <UserCheck className="h-4 w-4" />
                            <span>Technician: {activeJob.mechanic_name}</span>
                          </div>
                        )}
                      </div>

                      {/* Animated Glowing Telemetry Progress Bar */}
                      <div className="space-y-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{
                              width: `${Math.round(
                                ((getStageIndex(activeJob.status) + 1) /
                                  PIT_STOP_STAGES.length) *
                                  100
                              )}%`,
                            }}
                            transition={{ duration: 0.6, ease: 'easeOut' }}
                            className="h-full rounded-full bg-gradient-to-r from-[#ff1e56] via-rose-500 to-[#00e5ff] shadow-[0_0_14px_rgba(0,229,255,0.65)]"
                          />
                        </div>

                        {/* 5-Stage Pit-Stop Stepper */}
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {PIT_STOP_STAGES.map((stage, idx) => {
                            const currentIdx = getStageIndex(activeJob.status);
                            const isCompleted = idx < currentIdx;
                            const isCurrent = idx === currentIdx;
                            return (
                              <div
                                key={stage.key}
                                className={`relative overflow-hidden rounded-xl border px-3 py-2.5 transition ${
                                  isCurrent
                                    ? 'border-[#ff1e56] bg-[#ff1e56]/15 text-white shadow-[0_0_22px_rgba(255,30,86,0.3)]'
                                    : isCompleted
                                      ? 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#7ff2ff]'
                                      : 'border-white/10 bg-white/5 text-zinc-500'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono text-[10px]">
                                  <span>0{idx + 1}</span>
                                  {isCompleted && (
                                    <Check className="h-3.5 w-3.5 text-[#00e5ff]" />
                                  )}
                                </div>
                                <p className="mt-1 text-xs font-bold uppercase tracking-wide">
                                  {stage.label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Live Work Countdown / Delay Notice / Ready Banner */}
                      {activeJob.status === 'ready' ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-3.5 shadow-[0_0_25px_rgba(16,185,129,0.2)]">
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                            <div>
                              <p className="text-sm font-black uppercase tracking-wide text-emerald-300">
                                {t.workCompletedBanner}
                              </p>
                              {activeJob.service_preset && (
                                <p className="text-xs text-emerald-200/80">
                                  {activeJob.service_preset}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : activeJob.status === 'in_progress' ? (
                        (() => {
                          const countdown = formatCountdownRemaining(
                            activeJob.estimated_completion_at,
                            nowMs
                          );
                          const isOverdueOrDelayed =
                            Boolean(activeJob.is_delayed) || countdown.overdue;

                          if (isOverdueOrDelayed) {
                            return (
                              <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-4">
                                <div className="flex items-start gap-3">
                                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-bold text-amber-300">
                                        {t.runningBehindLabel}
                                      </p>
                                      {activeJob.service_preset && (
                                        <span className="rounded border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                                          {activeJob.service_preset}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs leading-relaxed text-amber-100/85">
                                      {t.customerDelayMessage}
                                    </p>
                                    {activeJob.estimated_completion_at &&
                                      !countdown.overdue && (
                                        <p className="pt-1 font-mono text-xs font-bold text-amber-300">
                                          {t.delayedEtaTarget} ~
                                          {formatIstTime(
                                            activeJob.estimated_completion_at
                                          )}{' '}
                                          IST
                                        </p>
                                      )}
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <Clock className="h-5 w-5 shrink-0 text-[#00e5ff]" />
                                <div>
                                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00e5ff]">
                                    {activeJob.service_preset ||
                                      t.liveWorkTimerLabel}
                                  </p>
                                  <p className="font-mono text-base font-black tabular-nums text-white sm:text-lg">
                                    {activeJob.estimated_completion_at
                                      ? `${t.estReadyIn} ${countdown.label} • ~${formatIstTime(
                                          activeJob.estimated_completion_at
                                        )} IST`
                                      : 'Technician actively working on your vehicle'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      ) : null}

                      {/* Complaints & Mechanic Notes */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                            Reported Issues / Intake Brief
                          </p>
                          <p className="mt-1.5 whitespace-pre-line text-sm text-zinc-200">
                            {activeJob.customer_complaints ||
                              'Routine workshop inspection'}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                            Technician Inspection Notes
                          </p>
                          <p className="mt-1.5 whitespace-pre-line text-sm text-zinc-200">
                            {activeJob.mechanic_notes ||
                              'Inspection in progress on workshop bay.'}
                          </p>
                        </div>
                      </div>

                      {/* Intake Media Gallery */}
                      {activeJob.intake_media_urls.length > 0 && (
                        <div>
                          <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                            <Camera className="h-3.5 w-3.5 text-rose-400" />
                            Workshop Inspection Photos / Videos
                          </p>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {activeJob.intake_media_urls.map((url, idx) => (
                              <button
                                key={`${url}-${idx}`}
                                type="button"
                                onClick={() => setLightboxMediaUrl(url)}
                                className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black"
                              >
                                {isVideoUrl(url) ? (
                                  <video
                                    src={url}
                                    className="h-full w-full object-cover opacity-85 group-hover:opacity-100"
                                    muted
                                  />
                                ) : (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={url}
                                    alt={`Inspection media ${idx + 1}`}
                                    className="h-full w-full object-cover opacity-90 transition group-hover:scale-105 group-hover:opacity-100"
                                  />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Pending Customer Approvals + Work Estimate */}
                      {activeJobItems.length > 0 && (
                        <div className="space-y-3">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                            Estimate & Approved Work Items
                          </p>
                          <div className="space-y-2">
                            {activeJobItems.map((item) => {
                              const lineTotal =
                                Number(item.qty) * Number(item.unit_price);
                              const isPending =
                                item.approval_status === 'pending_customer';
                              return (
                                <div
                                  key={item.id}
                                  className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                                    isPending
                                      ? 'border-rose-500/60 bg-rose-500/10'
                                      : 'border-white/10 bg-white/5'
                                  }`}
                                >
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                                        {item.item_type}
                                      </span>
                                      <span className="text-sm font-semibold text-white">
                                        {item.description}
                                      </span>
                                      {isPending ? (
                                        <span className="rounded-full border border-rose-500/40 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                                          {t.pendingCustomerApprovalBadge}
                                        </span>
                                      ) : (
                                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                          Approved ✓
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1 font-mono text-xs text-zinc-400">
                                      Qty: {item.qty} ×{' '}
                                      {item.is_customer_provided
                                        ? 'Customer Supplied'
                                        : formatInr(item.unit_price)}
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                                    <span className="font-mono text-sm font-bold tabular-nums text-white">
                                      {item.is_customer_provided
                                        ? '₹0'
                                        : formatInr(lineTotal)}
                                    </span>
                                    {isPending && (
                                      <button
                                        type="button"
                                        disabled={approvingItemId === item.id}
                                        onClick={() =>
                                          void handleApproveEstimateItem(item.id)
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
                                      >
                                        {approvingItemId === item.id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <Check className="h-3.5 w-3.5" />
                                        )}
                                        {t.approveEstimateBtn}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-white/10 bg-zinc-950/80 p-6 text-center sm:flex-row sm:text-left">
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                          <Wrench className="h-6 w-6" />
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-white">
                            No Active Job on Workshop Floor
                          </h2>
                          <p className="text-sm text-zinc-400">
                            Your {activeVehicle.brand_model} is out on the road.
                            Ready for periodic care?
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-500"
                      >
                        <CalendarPlus className="h-4 w-4" />
                        {t.bookPitSlot}
                      </button>
                    </div>
                  )}

                  {/* Customer's Upcoming & Recent Appointments */}
                  {vehicleAppointments.length > 0 && (
                    <div className="rounded-3xl border border-white/10 bg-zinc-950/80 p-5">
                      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-400">
                        Scheduled Pit-Stop Bookings
                      </p>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {vehicleAppointments.map((appt) => (
                          <div
                            key={appt.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5"
                          >
                            <div>
                              <p className="text-sm font-bold text-white">
                                {appt.service_type || 'Workshop Service'}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-zinc-400">
                                <Clock className="h-3.5 w-3.5 text-cyan-400" />
                                {appt.requested_date} •{' '}
                                {appt.time_slot === 'morning'
                                  ? t.morningSlot
                                  : t.afternoonSlot}
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                appt.status === 'confirmed'
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : appt.status === 'converted_to_job'
                                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                                    : appt.status === 'cancelled'
                                      ? 'border-zinc-700 bg-zinc-800 text-zinc-400'
                                      : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {appt.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: DIGITAL SERVICE BOOK */}
              {activeTab === 'book' && (
                <div className="space-y-3">
                  {vehicleInvoices.length === 0 ? (
                    <div className="rounded-3xl border border-white/10 bg-zinc-950/80 p-8 text-center text-sm text-zinc-400">
                      No service bills recorded yet for {activeVehicle.reg_number}
                      . Completed bills from {initialGarage.name} will appear
                      here permanently.
                    </div>
                  ) : (
                    vehicleInvoices.map((inv) => {
                      const items = portal.invoiceItems.filter(
                        (it) => it.invoice_id === inv.id
                      );
                      const isExpanded = expandedInvoiceId === inv.id;
                      const due = Math.max(
                        Number(inv.grand_total) - Number(inv.paid_amount),
                        0
                      );

                      return (
                        <div
                          key={inv.id}
                          className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/90"
                        >
                          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-white">
                                  {inv.invoice_number}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                    due <= 0
                                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                      : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {due <= 0
                                    ? 'PAID IN FULL'
                                    : `Balance ${formatInr(due)}`}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-zinc-400">
                                {new Date(inv.created_at).toLocaleDateString(
                                  'en-IN',
                                  {
                                    timeZone: 'Asia/Kolkata',
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  }
                                )}{' '}
                                • {items.length} line item
                                {items.length === 1 ? '' : 's'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono text-base font-black tabular-nums text-white">
                                {formatInr(inv.grand_total)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDownloadInvoice(inv)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
                              >
                                <Download className="h-3.5 w-3.5" />
                                {t.downloadBillPdf}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedInvoiceId(
                                    isExpanded ? null : inv.id
                                  )
                                }
                                className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/10"
                                aria-label="Toggle invoice details"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-white/10 bg-black/40 px-4 py-3">
                              <div className="space-y-1.5">
                                {items.map((it) => (
                                  <div
                                    key={it.id}
                                    className="flex items-center justify-between text-xs"
                                  >
                                    <div className="text-zinc-300">
                                      <span className="mr-2 font-mono text-[10px] uppercase text-zinc-500">
                                        {it.item_type}
                                      </span>
                                      {it.description} × {it.qty}
                                    </div>
                                    <span className="font-mono tabular-nums text-zinc-200">
                                      {it.is_customer_provided
                                        ? '₹0'
                                        : formatInr(
                                            Number(it.qty) *
                                              Number(it.unit_price)
                                          )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 3: PARTS WARRANTY VAULT */}
              {activeTab === 'warranty' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {vehicleWarranties.length === 0 ? (
                    <div className="col-span-full rounded-3xl border border-white/10 bg-zinc-950/80 p-8 text-center text-sm text-zinc-400">
                      No spare-part warranty records linked to{' '}
                      {activeVehicle.reg_number} yet. Battery, tyre, and OEM
                      spare warranties issued during billing appear here
                      automatically.
                    </div>
                  ) : (
                    vehicleWarranties.map((w) => {
                      const isExpired =
                        Boolean(w.expiry_date) &&
                        String(w.expiry_date).slice(0, 10) < todayIst;
                      return (
                        <div
                          key={w.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-950/90 p-5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                                <ShieldCheck className="h-5 w-5" />
                              </div>
                              <div>
                                <h3 className="text-base font-bold text-white">
                                  {w.part_name}
                                </h3>
                                {w.serial_number && (
                                  <p className="font-mono text-xs text-zinc-400">
                                    S/N: {w.serial_number}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                isExpired
                                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {isExpired ? t.expiredLabel : t.activeValid}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-zinc-400">
                            <span>
                              Start:{' '}
                              <strong className="font-mono text-zinc-200">
                                {w.start_date || '—'}
                              </strong>
                            </span>
                            <span>
                              Expires:{' '}
                              <strong className="font-mono text-zinc-200">
                                {w.expiry_date || '—'}
                              </strong>
                            </span>
                          </div>

                          {w.warranty_card_photo_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxMediaUrl(w.warranty_card_photo_url)
                              }
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                            >
                              <FileCheck2 className="h-3.5 w-3.5 text-cyan-400" />
                              View Digital Warranty Card
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Booking Modal */}
              <BookingModal
                open={bookingOpen}
                onClose={() => setBookingOpen(false)}
                slug={initialGarage.slug}
                garageName={initialGarage.name}
                vehicles={portal.vehicles}
                defaultVehicleId={activeVehicle.id}
                onBooked={(appt) => {
                  setPortal((prev) =>
                    prev
                      ? { ...prev, appointments: [appt, ...prev.appointments] }
                      : prev
                  );
                }}
              />
            </>
          ) : null}
        </main>
      )}

      {/* Media / Warranty Card Lightbox */}
      {lightboxMediaUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setLightboxMediaUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxMediaUrl(null)}
            className="absolute right-4 top-4 rounded-full border border-white/20 bg-zinc-900 p-2.5 text-white hover:bg-zinc-800"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            {isVideoUrl(lightboxMediaUrl) ? (
              <video
                src={lightboxMediaUrl}
                controls
                autoPlay
                className="max-h-[85vh] w-auto"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={lightboxMediaUrl}
                alt="Inspection attachment"
                className="max-h-[85vh] w-auto object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
