'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Sun,
  Sunset,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export interface ShowroomVehicleItem {
  id: string;
  reg_number: string;
  type: '2W' | '4W';
  brand_model: string;
  last_odometer: number;
}

export interface CreatedAppointment {
  id: string;
  vehicle_id: string;
  requested_date: string;
  time_slot: 'morning' | 'afternoon';
  service_type: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

const SERVICE_OPTIONS = [
  'Periodic Oil Service',
  'Brake & Clutch Check',
  'AC & Electrical Diagnostics',
  'Wheel Alignment & Balancing',
  'Full Spa & Detailing',
  'General Inspection / Noise',
];

function getIstToday(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function BookingModal({
  open,
  onClose,
  slug,
  garageName,
  vehicles,
  defaultVehicleId,
  onBooked,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  garageName: string;
  vehicles: ShowroomVehicleItem[];
  defaultVehicleId: string;
  onBooked: (appointment: CreatedAppointment) => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [vehicleId, setVehicleId] = useState(defaultVehicleId);
  const [serviceType, setServiceType] = useState(SERVICE_OPTIONS[0]);
  const [requestedDate, setRequestedDate] = useState(() => getIstToday());
  const [timeSlot, setTimeSlot] = useState<'morning' | 'afternoon'>('morning');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] =
    useState<CreatedAppointment | null>(null);

  if (!open) return null;

  const activeVehicleId =
    vehicles.some((v) => v.id === vehicleId)
      ? vehicleId
      : (vehicles[0]?.id ?? defaultVehicleId);

  const selectedVehicle = vehicles.find((v) => v.id === activeVehicleId);

  const handleClose = () => {
    setStep(1);
    setError(null);
    setConfirmedAppt(null);
    setNotes('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/public/garage/${encodeURIComponent(slug)}/appointments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vehicleId: activeVehicleId,
            requested_date: requestedDate,
            time_slot: timeSlot,
            service_type: serviceType,
            notes: notes.trim() || undefined,
          }),
        }
      );

      const json = (await res.json()) as {
        error?: string;
        appointment?: CreatedAppointment;
      };

      if (!res.ok || !json.appointment) {
        setError(json.error ?? 'Could not submit booking.');
        setSubmitting(false);
        return;
      }

      setConfirmedAppt(json.appointment);
      onBooked(json.appointment);
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-rose-400">
              {t.bookPitSlot}
            </p>
            <h2 className="text-lg font-bold text-white">{garageName}</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
            aria-label="Close booking modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedAppt ? (
          <div className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">
                {t.bookingConfirmedTitle}
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                {selectedVehicle?.reg_number} — {confirmedAppt.service_type}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
              <p className="font-mono text-zinc-300">
                {confirmedAppt.requested_date} •{' '}
                {confirmedAppt.time_slot === 'morning'
                  ? t.morningSlot
                  : t.afternoonSlot}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-500"
            >
              {t.doneLabel}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 p-5">
            {/* Step Progress Pills */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { num: 1 as const, label: t.stepService },
                { num: 2 as const, label: t.stepSlot },
                { num: 3 as const, label: t.stepConfirm },
              ].map((s) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                    step === s.num
                      ? 'border-rose-500 bg-rose-500/15 text-white'
                      : 'border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="font-mono text-[10px] text-rose-400">
                    0{s.num}
                  </span>
                  <div className="truncate">{s.label}</div>
                </button>
              ))}
            </div>

            {step === 1 && (
              <div className="space-y-4">
                {vehicles.length > 1 && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                      {t.selectVehicle}
                    </label>
                    <select
                      value={activeVehicleId}
                      onChange={(e) => setVehicleId(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                    >
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.reg_number} — {v.brand_model}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                    {t.selectServiceType}
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SERVICE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setServiceType(opt)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                          serviceType === opt
                            ? 'border-rose-500 bg-rose-500/15 text-white'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <Wrench className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-500"
                >
                  {t.nextLabel}
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                    {t.preferredDate}
                  </label>
                  <input
                    type="date"
                    min={getIstToday()}
                    value={requestedDate}
                    onChange={(e) => setRequestedDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    {t.timeSlotLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setTimeSlot('morning')}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                        timeSlot === 'morning'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-white/5 text-zinc-300'
                      }`}
                    >
                      <Sun className="h-4 w-4 text-amber-400" />
                      <span className="text-sm font-semibold">
                        {t.morningSlot}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        9:00 AM – 1:00 PM
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTimeSlot('afternoon')}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                        timeSlot === 'afternoon'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-white/5 text-zinc-300'
                      }`}
                    >
                      <Sunset className="h-4 w-4 text-rose-400" />
                      <span className="text-sm font-semibold">
                        {t.afternoonSlot}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        2:00 PM – 6:30 PM
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="w-1/3 rounded-xl border border-white/15 px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5"
                  >
                    {t.backLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="w-2/3 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-500"
                  >
                    {t.nextLabel}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-sm">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>{selectedVehicle?.reg_number}</span>
                    <span className="font-mono">{requestedDate}</span>
                  </div>
                  <p className="mt-1 font-semibold text-white">{serviceType}</p>
                  <p className="text-xs text-cyan-300">
                    {timeSlot === 'morning' ? t.morningSlot : t.afternoonSlot}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                    {t.notesOptional}
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Brake squeak on front disc, vibrate at 60 km/h..."
                    className="w-full rounded-xl border border-white/15 bg-zinc-900 p-3 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="w-1/3 rounded-xl border border-white/15 px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5"
                  >
                    {t.backLabel}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-2/3 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t.confirmBookingBtn}
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
