'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Clock, Loader2, Plus } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import {
  formatCountdownRemaining,
  formatIstTime,
} from '@/lib/service-presets';
import { useI18n } from '@/lib/i18n';
import type { JobStatus } from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function JobEtaTimerBar({
  jobId,
  status,
  servicePreset,
  estimatedDurationMins,
  estimatedCompletionAt,
  isDelayed,
  onEtaExtended,
}: {
  jobId: string;
  status: JobStatus;
  servicePreset?: string | null;
  estimatedDurationMins?: number | null;
  estimatedCompletionAt?: string | null;
  isDelayed?: boolean;
  onEtaExtended?: (newEtaIso: string) => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [extending, setExtending] = React.useState(false);

  React.useEffect(() => {
    if (status !== 'in_progress' || !estimatedCompletionAt) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, estimatedCompletionAt]);

  const handleExtendEta = async () => {
    if (extending) return;
    setExtending(true);
    try {
      const supabase = createClient();
      const { data: newEta, error } = await supabase.rpc('extend_job_eta', {
        p_job_card_id: jobId,
        p_extra_mins: 30,
        p_mark_delayed: true,
      });
      if (!error && typeof newEta === 'string') {
        onEtaExtended?.(newEta);
        void fetch('/api/notifications/job-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobCardId: jobId, event: 'delayed' }),
        }).catch(() => {});
        router.refresh();
      }
    } finally {
      setExtending(false);
    }
  };

  if (status === 'ready') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{t.workCompletedBanner}</span>
        </div>
        {servicePreset && (
          <Badge variant="outline">{servicePreset}</Badge>
        )}
      </div>
    );
  }

  if (status !== 'in_progress') {
    if (!servicePreset && !estimatedDurationMins) return null;
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5 text-primary" />
        {servicePreset && (
          <span className="font-semibold text-foreground">{servicePreset}</span>
        )}
        {estimatedDurationMins && (
          <span>• Est. {estimatedDurationMins} mins once work starts</span>
        )}
      </div>
    );
  }

  const countdown = formatCountdownRemaining(estimatedCompletionAt, nowMs);
  const behindSchedule = Boolean(isDelayed) || countdown.overdue;

  return (
    <div
      className={
        behindSchedule
          ? 'flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between'
          : 'flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3.5 sm:flex-row sm:items-center sm:justify-between'
      }
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {behindSchedule ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : (
            <Clock className="h-4 w-4 text-primary" />
          )}
          <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
            {behindSchedule ? t.runningBehindLabel : t.liveWorkTimerLabel}
          </span>
          {servicePreset && <Badge variant="secondary">{servicePreset}</Badge>}
        </div>

        <p className="font-mono text-sm font-bold text-foreground tabular-nums">
          {estimatedCompletionAt ? (
            behindSchedule ? (
              <span>
                {t.delayedEtaTarget} ~{formatIstTime(estimatedCompletionAt)} IST
              </span>
            ) : (
              <span>
                {t.estReadyIn} {countdown.label} • ~
                {formatIstTime(estimatedCompletionAt)} IST
              </span>
            )
          ) : (
            <span>
              In Progress{estimatedDurationMins ? ` (${estimatedDurationMins}m est.)` : ''}
            </span>
          )}
        </p>
      </div>

      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={extending}
        onClick={() => void handleExtendEta()}
      >
        {extending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Plus className="h-3.5 w-3.5 text-amber-500" />
        )}
        <span>{t.extendEta30Btn}</span>
      </Button>
    </div>
  );
}
