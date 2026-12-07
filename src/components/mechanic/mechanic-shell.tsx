'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bike, Camera, Car, CarFront, Clock, Wrench } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  Garage,
  JobStatus,
  StaffUser,
  VehicleType,
} from '@/types/database';
import {
  formatElapsedTime,
  getJobStatusLabel,
  getStatusBadgeVariant,
} from '@/lib/workshop';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/components/logout-button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface MechanicAssignedJob {
  id: string;
  status: JobStatus;
  customer_complaints: string | null;
  intake_media_urls: string[];
  created_at: string;
  vehicle: {
    id: string;
    reg_number: string;
    type: VehicleType;
    brand_model: string;
  } | null;
}

export function MechanicShell({
  garage,
  staff,
  initialJobs,
}: {
  garage: Garage;
  staff: StaffUser;
  initialJobs: MechanicAssignedJob[];
}) {
  const { t } = useI18n();
  const [jobsOverride, setJobsOverride] = React.useState<{
    base: MechanicAssignedJob[];
    value: MechanicAssignedJob[];
  } | null>(null);
  const jobs =
    jobsOverride && jobsOverride.base === initialJobs
      ? jobsOverride.value
      : initialJobs;

  const reloadAssignedJobs = React.useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('job_cards')
      .select(
        `
        id, status, customer_complaints, intake_media_urls, created_at,
        vehicle:vehicles(id, reg_number, type, brand_model)
      `
      )
      .eq('garage_id', garage.id)
      .eq('assigned_mechanic_id', staff.id)
      .neq('status', 'delivered')
      .order('created_at', { ascending: false });

    if (error || !data) return;

    setJobsOverride({
      base: initialJobs,
      value: data.map((row) => {
        const v = Array.isArray(row.vehicle) ? row.vehicle[0] : row.vehicle;
        return {
          id: row.id,
          status: row.status as JobStatus,
          customer_complaints: row.customer_complaints,
          intake_media_urls: row.intake_media_urls ?? [],
          created_at: row.created_at,
          vehicle: v
            ? {
                id: v.id,
                reg_number: v.reg_number,
                type: v.type as VehicleType,
                brand_model: v.brand_model,
              }
            : null,
        };
      }),
    });
  }, [garage.id, initialJobs, staff.id]);

  // Realtime updates for mechanic floor (always cleaned up on unmount)
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`mechanic-floor-${garage.id}-${staff.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'job_cards',
          filter: `garage_id=eq.${garage.id}`,
        },
        () => {
          void reloadAssignedJobs();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [garage.id, reloadAssignedJobs, staff.id]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Ultra-simple mobile-first Mechanic Header with ZERO financial/billing menus */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo compact />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-extrabold text-foreground">
                  {staff.name}
                </p>
                <Badge variant="secondary" className="shrink-0">
                  {t.roleMechanic}
                </Badge>
              </div>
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

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-foreground">
                {t.mechanicFloorTitle}
              </h1>
              <p className="text-xs text-muted-foreground">
                {t.mechanicFloorSubtitle}
              </p>
            </div>
          </div>

          <Badge variant="rose" className="px-3 py-1 text-xs">
            {jobs.length}
          </Badge>
        </div>

        {jobs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center px-6 py-14 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <CarFront className="h-8 w-8" />
              </div>
              <h2 className="text-base font-bold text-foreground sm:text-lg">
                {t.assignedVehiclesTitle}
              </h2>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {t.assignedVehiclesDesc}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const is2W = job.vehicle?.type === '2W';
              const mediaCount = job.intake_media_urls?.length ?? 0;
              return (
                <Link
                  key={job.id}
                  href={`/mechanic/jobs/${job.id}`}
                  className="block group"
                >
                  <Card className="transition-all group-hover:border-primary/50 group-hover:shadow-md">
                    <CardContent className="space-y-3 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-lg font-extrabold tracking-wide text-foreground">
                              {job.vehicle?.reg_number ?? '—'}
                            </span>
                            <Badge variant="outline">
                              {is2W ? (
                                <Bike className="h-3.5 w-3.5" />
                              ) : (
                                <Car className="h-3.5 w-3.5" />
                              )}
                              <span>{job.vehicle?.type ?? '2W'}</span>
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                            {job.vehicle?.brand_model ?? 'Vehicle'}
                          </p>
                        </div>

                        <Badge variant={getStatusBadgeVariant(job.status)}>
                          {getJobStatusLabel(job.status, t)}
                        </Badge>
                      </div>

                      {job.customer_complaints && (
                        <p className="rounded-xl bg-muted/60 p-3 text-sm text-foreground">
                          {job.customer_complaints}
                        </p>
                      )}

                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatElapsedTime(job.created_at)}
                        </span>
                        {mediaCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                            <Camera className="h-3.5 w-3.5 text-primary" />
                            {mediaCount} {t.photosCount}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
