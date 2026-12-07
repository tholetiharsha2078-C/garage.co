'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarClock,
  CarFront,
  Check,
  CheckCircle2,
  IndianRupee,
  Loader2,
  Lock,
  MessageCircle,
  PackageCheck,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp';
import { useI18n } from '@/lib/i18n';
import type {
  AppointmentStatus,
  AppointmentWithDetails,
  DueReminderItem,
  Garage,
  StaffRole,
} from '@/types/database';
import { Button } from '@/components/ui/button';
import { formatINR } from '@/lib/utils';
import { RetentionList } from '@/components/customers/RetentionList';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface HomeActionCenterProps {
  garage: Garage;
  staffId: string;
  role: StaffRole;
  staffName: string;
  vehiclesOnFloor: number;
  readyForPickup: number;
  todaysCollection: number;
  todaysRealProfit?: number;
  pendingBookingsCount: number;
  appointments: AppointmentWithDetails[];
  mechanics: { id: string; name: string }[];
  followUpReminders: DueReminderItem[];
  lowStockParts: {
    id: string;
    part_name: string;
    stock_qty: number;
    low_stock_threshold: number;
  }[];
  pendingDuesCustomers: {
    id: string;
    name: string;
    phone: string;
    pending_dues: number;
  }[];
}

export function HomeActionCenter({
  garage,
  staffId,
  role,
  staffName,
  vehiclesOnFloor,
  readyForPickup,
  todaysCollection,
  todaysRealProfit,
  pendingBookingsCount,
  appointments,
  mechanics,
  followUpReminders,
  lowStockParts,
  pendingDuesCustomers,
}: HomeActionCenterProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState('bookings');
  const [statusOverrides, setStatusOverrides] = React.useState<
    Record<string, AppointmentStatus>
  >({});
  const [mechByAppt, setMechByAppt] = React.useState<Record<string, string>>(
    {}
  );
  const [busyApptId, setBusyApptId] = React.useState<string | null>(null);
  const [bookingError, setBookingError] = React.useState<string | null>(null);

  const bookingRows = React.useMemo(
    () =>
      appointments
        .map((a) => ({
          ...a,
          status: statusOverrides[a.id] ?? a.status,
        }))
        .filter((a) => a.status === 'pending' || a.status === 'confirmed'),
    [appointments, statusOverrides]
  );

  const activeBookingsCount = bookingRows.length;
  const displayBookingsBadgeCount =
    activeBookingsCount > 0 ? activeBookingsCount : pendingBookingsCount;

  const handleUpdateBookingStatus = async (
    apptId: string,
    nextStatus: 'confirmed' | 'cancelled'
  ) => {
    if (busyApptId) return;
    setBusyApptId(apptId);
    setBookingError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('appointments')
        .update({ status: nextStatus })
        .eq('id', apptId)
        .eq('garage_id', garage.id);

      if (error) {
        setBookingError(error.message);
        return;
      }

      setStatusOverrides((prev) => ({ ...prev, [apptId]: nextStatus }));
      router.refresh();
    } finally {
      setBusyApptId(null);
    }
  };

  const handleConvertToJobCard = async (appt: AppointmentWithDetails) => {
    if (busyApptId) return;
    setBusyApptId(appt.id);
    setBookingError(null);
    try {
      const supabase = createClient();
      const selectedMech = mechByAppt[appt.id] || null;
      const { data: newJobId, error } = await supabase.rpc(
        'convert_appointment_to_job_card',
        {
          p_appointment_id: appt.id,
          p_assigned_mechanic_id: selectedMech,
          p_odometer_reading: appt.vehicle?.last_odometer ?? 0,
        }
      );

      if (error || !newJobId) {
        setBookingError(
          error?.message ?? 'Could not convert appointment to job card.'
        );
        return;
      }

      setStatusOverrides((prev) => ({
        ...prev,
        [appt.id]: 'converted_to_job',
      }));
      router.push(`/dashboard/jobs/${newJobId}`);
    } finally {
      setBusyApptId(null);
    }
  };

  const isOwner = role === 'owner';
  const lowStockAndDuesCount =
    lowStockParts.length + pendingDuesCustomers.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
          {t.welcomeBack}, {staffName.split(' ')[0]}
        </h2>
        <p className="text-sm text-muted-foreground">{t.homeSubtitle}</p>
      </div>

      {/* Top KPI Cards */}
      <div
        className={
          isOwner
            ? 'grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4'
            : 'grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4'
        }
      >
        <Link href="/dashboard/jobs" className="block group">
          <Card className="transition-all group-hover:border-primary/50 group-hover:shadow-md">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t.vehiclesOnFloor}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-primary">
                  <CarFront className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-foreground sm:text-3xl">
                {vehiclesOnFloor}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/jobs?status=ready" className="block group">
          <Card className="transition-all group-hover:border-emerald-500/50 group-hover:shadow-md">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t.readyForPickup}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-foreground sm:text-3xl">
                {readyForPickup}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.todaysCollection}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-foreground sm:text-3xl">
              {formatINR(todaysCollection)}
            </p>
          </CardContent>
        </Card>

        {/* Strictly rendered ONLY for owner */}
        {isOwner && typeof todaysRealProfit === 'number' && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-xs font-semibold text-foreground">
                  <Lock className="h-3.5 w-3.5 text-primary" />
                  <span>{t.todaysRealProfit}</span>
                </span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold text-foreground sm:text-3xl">
                  {formatINR(todaysRealProfit)}
                </p>
                <Badge variant="rose" className="text-[10px]">
                  {t.ownerOnlyBadge}
                </Badge>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main Action Center with 3 Tabs */}
      <Card>
        <CardHeader>
          <CardTitle>{t.actionCenterTitle}</CardTitle>
          <CardDescription>{t.actionCenterSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="bookings">
                {t.tabNewBookings} ({displayBookingsBadgeCount})
              </TabsTrigger>
              <TabsTrigger value="followups">
                {t.tabFollowUpsToday} ({followUpReminders.length})
              </TabsTrigger>
              <TabsTrigger value="alerts">
                {t.tabLowStockDues} ({lowStockAndDuesCount})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bookings">
              {bookingError && (
                <div className="mb-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {bookingError}
                </div>
              )}

              {bookingRows.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <CalendarClock className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-foreground">
                    {t.emptyBookingsTitle}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    {t.emptyBookingsDesc}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {bookingRows.map((appt) => {
                    const isBusy = busyApptId === appt.id;
                    const customerPhone = appt.customer?.phone ?? '';
                    const waLink = customerPhone
                      ? buildWhatsAppDeepLink(
                          customerPhone,
                          `Hi ${appt.customer?.name ?? 'Customer'}, your service slot at ${garage.name} for ${appt.vehicle?.reg_number ?? 'your vehicle'} on ${appt.requested_date} (${appt.time_slot}) is CONFIRMED!`
                        )
                      : null;

                    return (
                      <div
                        key={appt.id}
                        className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                              {appt.vehicle?.reg_number ?? 'Vehicle'}
                            </span>
                            <span className="text-sm font-bold text-foreground">
                              {appt.vehicle?.brand_model ?? 'Customer Vehicle'}
                            </span>
                            <Badge
                              variant={
                                appt.status === 'confirmed'
                                  ? 'emerald'
                                  : 'amber'
                              }
                            >
                              {appt.status.toUpperCase()}
                            </Badge>
                          </div>

                          <p className="text-xs text-muted-foreground">
                            {appt.customer?.name ?? 'Customer'} &bull;{' '}
                            {customerPhone || '—'} &bull;{' '}
                            <span className="font-semibold text-foreground">
                              {appt.service_type || 'Workshop Service'}
                            </span>
                          </p>

                          <p className="font-mono text-xs text-muted-foreground">
                            Slot: {appt.requested_date} (
                            {appt.time_slot === 'morning'
                              ? t.morningSlot
                              : t.afternoonSlot}
                            )
                          </p>

                          {appt.notes && (
                            <p className="rounded-lg bg-muted/70 px-2.5 py-1.5 text-xs text-muted-foreground">
                              Notes: {appt.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {appt.status === 'pending' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() =>
                                void handleUpdateBookingStatus(
                                  appt.id,
                                  'confirmed'
                                )
                              }
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              )}
                              <span>{t.confirmBookingOwnerBtn}</span>
                            </Button>
                          )}

                          {waLink && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button type="button" size="sm" variant="outline">
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-500" />
                                <span>WhatsApp</span>
                              </Button>
                            </a>
                          )}

                          {mechanics.length > 0 && (
                            <select
                              value={mechByAppt[appt.id] ?? ''}
                              onChange={(e) =>
                                setMechByAppt((prev) => ({
                                  ...prev,
                                  [appt.id]: e.target.value,
                                }))
                              }
                              aria-label="Assign mechanic"
                              className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none"
                            >
                              <option value="">Assign later</option>
                              {mechanics.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          )}

                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleConvertToJobCard(appt)}
                            className="bg-rose-600 text-white hover:bg-rose-500"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Wrench className="h-3.5 w-3.5" />
                            )}
                            <span>{t.convertToJobCardBtn}</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() =>
                              void handleUpdateBookingStatus(
                                appt.id,
                                'cancelled'
                              )
                            }
                            aria-label="Cancel appointment"
                          >
                            <X className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="followups">
              <RetentionList
                garageId={garage.id}
                garageName={garage.name}
                garagePhone={garage.phone}
                staffId={staffId}
                planTier={garage.plan_tier}
                items={followUpReminders}
                emptyTitle={t.emptyFollowUpsTitle}
                emptyDesc={t.emptyFollowUpsDesc}
              />
            </TabsContent>

            <TabsContent value="alerts">
              {lowStockAndDuesCount === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <PackageCheck className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-foreground">
                    {t.emptyLowStockTitle}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    {t.emptyLowStockDesc}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {lowStockParts.map((part) => (
                    <Link
                      key={part.id}
                      href="/dashboard/warehouse"
                      className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5 transition-colors hover:bg-muted"
                    >
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        <span className="text-sm font-semibold text-foreground">
                          {part.part_name}
                        </span>
                      </div>
                      <Badge variant="amber">
                        {part.stock_qty} / {part.low_stock_threshold}
                      </Badge>
                    </Link>
                  ))}
                  {pendingDuesCustomers.map((customer) => (
                    <Link
                      key={customer.id}
                      href="/dashboard/billing"
                      className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5 transition-colors hover:bg-muted"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {customer.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {customer.phone}
                        </p>
                      </div>
                      <Badge variant="rose">
                        {formatINR(customer.pending_dues)}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
