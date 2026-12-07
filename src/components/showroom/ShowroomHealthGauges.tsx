'use client';

import React from 'react';
import { CalendarClock, ShieldCheck, Wind } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface GaugeProps {
  label: string;
  valueText: string;
  subText: string;
  percent: number;
  tone: 'emerald' | 'amber' | 'rose' | 'zinc';
  icon: React.ReactNode;
}

const TONE_MAP = {
  emerald: {
    stroke: '#10b981',
    glow: 'drop-shadow(0 0 8px rgba(16,185,129,0.45))',
    text: 'text-emerald-400',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  },
  amber: {
    stroke: '#f59e0b',
    glow: 'drop-shadow(0 0 8px rgba(245,158,11,0.45))',
    text: 'text-amber-400',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  },
  rose: {
    stroke: '#e11d48',
    glow: 'drop-shadow(0 0 8px rgba(225,29,72,0.45))',
    text: 'text-rose-400',
    badge: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  },
  zinc: {
    stroke: '#52525b',
    glow: 'none',
    text: 'text-zinc-400',
    badge: 'bg-zinc-800/70 text-zinc-400 border-zinc-700',
  },
};

function RadialGauge({
  label,
  valueText,
  subText,
  percent,
  tone,
  icon,
}: GaugeProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const style = TONE_MAP[tone];

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-zinc-950/80 p-4 backdrop-blur-md">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="7"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={style.stroke}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ filter: style.glow, transition: 'stroke-dashoffset 600ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className={style.text}>{icon}</div>
          <span className="mt-0.5 font-mono text-xs font-bold tabular-nums text-white">
            {Math.round(clamped)}%
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
          {label}
        </p>
        <p className="mt-1 truncate text-base font-bold text-white tabular-nums">
          {valueText}
        </p>
        <span
          className={`mt-1.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.badge}`}
        >
          {subText}
        </span>
      </div>
    </div>
  );
}

function getDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return null;
  const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
  const todayUtc = Date.UTC(
    nowIst.getUTCFullYear(),
    nowIst.getUTCMonth(),
    nowIst.getUTCDate()
  );
  return Math.round((target - todayUtc) / 86400000);
}

function getDaysSince(isoStr: string | null): number | null {
  if (!isoStr) return null;
  const past = new Date(isoStr).getTime();
  if (Number.isNaN(past)) return null;
  return Math.max(0, Math.floor((Date.now() - past) / 86400000));
}

export function ShowroomHealthGauges({
  lastServiceAt,
  insuranceExpiry,
  pucExpiry,
}: {
  lastServiceAt: string | null;
  insuranceExpiry: string | null;
  pucExpiry: string | null;
}) {
  const { t } = useI18n();

  // 1. Service Health Gauge (180-day cycle)
  const daysSince = getDaysSince(lastServiceAt);
  let servicePercent = 92;
  let serviceTone: GaugeProps['tone'] = 'emerald';
  let serviceValue = t.serviceStatusOptimal;
  let serviceSub = t.noPriorVisit;

  if (daysSince !== null) {
    const remaining = Math.max(0, 180 - daysSince);
    servicePercent = Math.max(8, Math.min(100, Math.round((remaining / 180) * 100)));
    if (daysSince >= 180) {
      serviceTone = 'rose';
      serviceValue = `${daysSince}d ago`;
      serviceSub = t.serviceDueNow;
    } else if (daysSince >= 150) {
      serviceTone = 'amber';
      serviceValue = `In ${remaining}d`;
      serviceSub = t.serviceDueSoon;
    } else {
      serviceTone = 'emerald';
      serviceValue = `In ${remaining}d`;
      serviceSub = t.serviceStatusOptimal;
    }
  }

  // 2. Insurance Validity Gauge (365-day scale)
  const insDays = getDaysUntil(insuranceExpiry);
  let insPercent = 0;
  let insTone: GaugeProps['tone'] = 'zinc';
  let insValue = t.notRecorded;
  let insSub = t.updateAtCounter;

  if (insDays !== null) {
    if (insDays < 0) {
      insPercent = 6;
      insTone = 'rose';
      insValue = `${Math.abs(insDays)}d ${t.expiredLabel}`;
      insSub = t.renewImmediately;
    } else if (insDays <= 30) {
      insPercent = Math.max(12, Math.round((insDays / 365) * 100));
      insTone = 'amber';
      insValue = `${insDays}d left`;
      insSub = t.expiringSoon;
    } else {
      insPercent = Math.min(100, Math.max(20, Math.round((insDays / 365) * 100)));
      insTone = 'emerald';
      insValue = `${insDays}d left`;
      insSub = t.activeValid;
    }
  }

  // 3. PUC Validity Gauge (180-day scale)
  const pucDays = getDaysUntil(pucExpiry);
  let pucPercent = 0;
  let pucTone: GaugeProps['tone'] = 'zinc';
  let pucValue = t.notRecorded;
  let pucSub = t.updateAtCounter;

  if (pucDays !== null) {
    if (pucDays < 0) {
      pucPercent = 6;
      pucTone = 'rose';
      pucValue = `${Math.abs(pucDays)}d ${t.expiredLabel}`;
      pucSub = t.renewImmediately;
    } else if (pucDays <= 20) {
      pucPercent = Math.max(12, Math.round((pucDays / 180) * 100));
      pucTone = 'amber';
      pucValue = `${pucDays}d left`;
      pucSub = t.expiringSoon;
    } else {
      pucPercent = Math.min(100, Math.max(20, Math.round((pucDays / 180) * 100)));
      pucTone = 'emerald';
      pucValue = `${pucDays}d left`;
      pucSub = t.activeValid;
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <RadialGauge
        label={t.serviceInterval}
        valueText={serviceValue}
        subText={serviceSub}
        percent={servicePercent}
        tone={serviceTone}
        icon={<CalendarClock className="h-4 w-4" />}
      />
      <RadialGauge
        label={t.insuranceHealth}
        valueText={insValue}
        subText={insSub}
        percent={insPercent}
        tone={insTone}
        icon={<ShieldCheck className="h-4 w-4" />}
      />
      <RadialGauge
        label={t.pucEmission}
        valueText={pucValue}
        subText={pucSub}
        percent={pucPercent}
        tone={pucTone}
        icon={<Wind className="h-4 w-4" />}
      />
    </div>
  );
}
