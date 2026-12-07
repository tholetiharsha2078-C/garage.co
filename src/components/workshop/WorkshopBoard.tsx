'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bike,
  Camera,
  Car,
  Clock,
  Phone,
  Plus,
  Search,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type { JobCardWithDetails, JobStatus, VehicleType } from '@/types/database';
import {
  formatElapsedTime,
  getJobStatusLabel,
  getStatusBadgeVariant,
} from '@/lib/workshop';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type BoardStatusFilter =
  | 'all_active'
  | 'checked_in'
  | 'estimate_sent'
  | 'in_progress'
  | 'quality_check'
  | 'ready'
  | 'delivered';

interface WorkshopBoardProps {
  garageId: string;
  initialJobs: JobCardWithDetails[];
  initialStatusFilter?: string;
}

function normalizeInitialFilter(raw?: string): BoardStatusFilter {
  const valid: BoardStatusFilter[] = [
    'all_active',
    'checked_in',
    'estimate_sent',
    'in_progress',
    'quality_check',
    'ready',
    'delivered',
  ];
  if (raw && valid.includes(raw as BoardStatusFilter)) {
    return raw as BoardStatusFilter;
  }
  return 'all_active';
}

export function WorkshopBoard({
  garageId,
  initialJobs,
  initialStatusFilter,
}: WorkshopBoardProps) {
  const { t } = useI18n();
  const [jobsOverride, setJobsOverride] = React.useState<{
    base: JobCardWithDetails[];
    value: JobCardWithDetails[];
  } | null>(null);
  const jobs =
    jobsOverride && jobsOverride.base === initialJobs
      ? jobsOverride.value
      : initialJobs;
  const [statusFilter, setStatusFilter] = React.useState<BoardStatusFilter>(
    () => normalizeInitialFilter(initialStatusFilter)
  );
  const [typeFilter, setTypeFilter] = React.useState<'ALL' | VehicleType>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = React.useState('');

  const fetchLatestJobs = React.useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('job_cards')
      .select(
        `
        id, garage_id, vehicle_id, assigned_mechanic_id, status, odometer_reading,
        customer_complaints, intake_media_urls, mechanic_notes, completed_at, created_at,
        vehicle:vehicles(
          id, reg_number, type, brand_model,
          customer:customers(id, name, phone)
        ),
        mechanic:staff_users!job_cards_assigned_mechanic_id_fkey(id, name, phone)
      `
      )
      .eq('garage_id', garageId)
      .order('created_at', { ascending: false });

    if (error || !data) return;

    const mapped: JobCardWithDetails[] = data.map((row) => {
      const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
      const cust = v
        ? Array.isArray(v.customer)
          ? v.customer[0]
          : v.customer
        : null;
      const mech = Array.isArray(row.mechanic) ? row.mechanic[0] : row.mechanic;

      return {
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
        vehicle: v
          ? {
              id: v.id,
              reg_number: v.reg_number,
              type: v.type as VehicleType,
              brand_model: v.brand_model,
              customer: cust
                ? {
                    id: cust.id,
                    name: cust.name,
                    phone: cust.phone,
                  }
                : null,
            }
          : null,
        mechanic: mech
          ? {
              id: mech.id,
              name: mech.name,
              phone: mech.phone,
            }
          : null,
      };
    });

    setJobsOverride({ base: initialJobs, value: mapped });
  }, [garageId, initialJobs]);

  // Supabase Realtime subscription on job_cards (always cleaned up on unmount)
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`workshop-board-${garageId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'job_cards',
          filter: `garage_id=eq.${garageId}`,
        },
        () => {
          void fetchLatestJobs();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchLatestJobs, garageId]);

  const counts = React.useMemo(() => {
    const map: Record<BoardStatusFilter, number> = {
      all_active: 0,
      checked_in: 0,
      estimate_sent: 0,
      in_progress: 0,
      quality_check: 0,
      ready: 0,
      delivered: 0,
    };

    for (const job of jobs) {
      if (job.status !== 'delivered') {
        map.all_active += 1;
      }
      if (job.status in map) {
        map[job.status as BoardStatusFilter] += 1;
      }
    }
    return map;
  }, [jobs]);

  const filteredJobs = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter === 'all_active') {
        if (job.status === 'delivered') return false;
      } else if (job.status !== statusFilter) {
        return false;
      }

      if (typeFilter !== 'ALL' && job.vehicle?.type !== typeFilter) {
        return false;
      }

      if (!q) return true;
      const reg = job.vehicle?.reg_number.toLowerCase() ?? '';
      const brand = job.vehicle?.brand_model.toLowerCase() ?? '';
      const custName = job.vehicle?.customer?.name.toLowerCase() ?? '';
      const custPhone = job.vehicle?.customer?.phone.toLowerCase() ?? '';
      return (
        reg.includes(q) ||
        brand.includes(q) ||
        custName.includes(q) ||
        custPhone.includes(q)
      );
    });
  }, [jobs, searchQuery, statusFilter, typeFilter]);

  const filterTabs: { key: BoardStatusFilter; label: string }[] = [
    { key: 'all_active', label: t.filterAllActive },
    { key: 'checked_in', label: t.statusCheckedIn },
    { key: 'estimate_sent', label: t.statusEstimateSent },
    { key: 'in_progress', label: t.statusInProgress },
    { key: 'quality_check', label: t.statusQualityCheck },
    { key: 'ready', label: t.statusReady },
    { key: 'delivered', label: t.statusDelivered },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.jobsPageTitle}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {counts.all_active} active &bull; {counts.ready} {t.statusReady}
          </p>
        </div>
        <Button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent('garage:open-new-job-card'))
          }
        >
          <Plus className="h-4 w-4" />
          <span>{t.actionNewJobCard}</span>
        </Button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px]',
                  active ? 'bg-white/20 text-white' : 'bg-muted text-foreground'
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + 2W/4W Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchJobsPlaceholder}
            className="pl-10"
          />
        </div>
        <div className="inline-flex shrink-0 items-center rounded-xl border border-border bg-muted p-1">
          {(['ALL', '2W', '4W'] as const).map((typeKey) => {
            const active = typeFilter === typeKey;
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => setTypeFilter(typeKey)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                  active
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {typeKey === 'ALL' ? t.filterAll : typeKey}
              </button>
            );
          })}
        </div>
      </div>

      {/* Job Cards Grid */}
      {filteredJobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Wrench className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-foreground">{t.noJobsFound}</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {t.noJobsFoundDesc}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredJobs.map((job) => {
            const mediaCount = job.intake_media_urls?.length ?? 0;
            const is2W = job.vehicle?.type === '2W';
            return (
              <Link
                key={job.id}
                href={`/dashboard/jobs/${job.id}`}
                className="block group"
              >
                <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-md">
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-base font-extrabold tracking-wide text-foreground">
                              {job.vehicle?.reg_number ?? '—'}
                            </span>
                            <Badge variant="outline" className="px-1.5 py-0">
                              {is2W ? (
                                <Bike className="h-3 w-3" />
                              ) : (
                                <Car className="h-3 w-3" />
                              )}
                              <span>{job.vehicle?.type ?? '2W'}</span>
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                            {job.vehicle?.brand_model ?? 'Vehicle'}
                          </p>
                        </div>

                        <Badge variant={getStatusBadgeVariant(job.status)}>
                          {getJobStatusLabel(job.status, t)}
                        </Badge>
                      </div>

                      {job.customer_complaints && (
                        <p className="line-clamp-2 rounded-xl bg-muted/50 px-2.5 py-2 text-xs text-foreground">
                          {job.customer_complaints}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 border-t border-border pt-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-foreground">
                          {job.vehicle?.customer?.name ?? 'Customer'}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {job.vehicle?.customer?.phone ?? '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Wrench className="h-3 w-3 text-primary" />
                          {job.mechanic?.name ?? t.unassignedOption}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          {mediaCount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              <Camera className="h-3 w-3 text-primary" />
                              {mediaCount}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatElapsedTime(job.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
