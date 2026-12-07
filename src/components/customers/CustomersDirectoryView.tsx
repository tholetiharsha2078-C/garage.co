'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  BellRing,
  Bike,
  Car,
  CalendarClock,
  Phone,
  Search,
  Users,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { DueReminderItem, Garage, VehicleType } from '@/types/database';
import { cn, formatINR } from '@/lib/utils';
import { RetentionList } from '@/components/customers/RetentionList';
import { QrStandeeCard } from '@/components/dashboard/QrStandeeCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface CustomerDirectoryItem {
  id: string;
  name: string;
  phone: string;
  pending_dues: number;
  last_visit_date: string | null;
  vehicles: {
    id: string;
    reg_number: string;
    type: VehicleType;
    brand_model: string;
  }[];
}

type CrmMainTab = 'directory' | 'retention';
type RetentionTab = 'service' | 'docs' | 'warranty' | 'lost';

export function CustomersDirectoryView({
  garage,
  staffId,
  customers,
  dueReminders,
}: {
  garage: Garage;
  staffId: string;
  customers: CustomerDirectoryItem[];
  dueReminders: DueReminderItem[];
}) {
  const { t } = useI18n();
  const [mainTab, setMainTab] = React.useState<CrmMainTab>('directory');
  const [retentionTab, setRetentionTab] =
    React.useState<RetentionTab>('service');
  const [searchQuery, setSearchQuery] = React.useState('');

  const filteredCustomers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      if (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      ) {
        return true;
      }
      return c.vehicles.some(
        (v) =>
          v.reg_number.toLowerCase().includes(q) ||
          v.brand_model.toLowerCase().includes(q)
      );
    });
  }, [customers, searchQuery]);

  const serviceDue = React.useMemo(
    () => dueReminders.filter((r) => r.reminderType === 'service_due'),
    [dueReminders]
  );
  const docsDue = React.useMemo(
    () =>
      dueReminders.filter(
        (r) =>
          r.reminderType === 'insurance_expiry' ||
          r.reminderType === 'puc_expiry'
      ),
    [dueReminders]
  );
  const warrantyDue = React.useMemo(
    () => dueReminders.filter((r) => r.reminderType === 'warranty_expiry'),
    [dueReminders]
  );
  const lostCustomers = React.useMemo(
    () => dueReminders.filter((r) => r.reminderType === 'lost_customer'),
    [dueReminders]
  );

  const activeRetentionItems =
    retentionTab === 'service'
      ? serviceDue
      : retentionTab === 'docs'
        ? docsDue
        : retentionTab === 'warranty'
          ? warrantyDue
          : lostCustomers;

  const retentionTabs: {
    key: RetentionTab;
    label: string;
    count: number;
  }[] = [
    {
      key: 'service',
      label: t.retentionServiceDue,
      count: serviceDue.length,
    },
    ...(garage.enabled_modules.doc_reminders
      ? [
          {
            key: 'docs' as const,
            label: t.retentionPucInsurance,
            count: docsDue.length,
          },
        ]
      : []),
    {
      key: 'warranty',
      label: t.retentionWarrantyExpiring,
      count: warrantyDue.length,
    },
    {
      key: 'lost',
      label: t.retentionLostCustomers,
      count: lostCustomers.length,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.navCustomers}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {customers.length} customers &bull; {dueReminders.length} due
            reminders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QrStandeeCard
            garageName={garage.name}
            garageSlug={garage.slug}
            garagePhone={garage.phone}
            garageAddress={garage.address}
            compact
          />
          <Badge variant={garage.plan_tier === 'pro' ? 'emerald' : 'secondary'}>
            {garage.plan_tier === 'pro' ? t.planProLabel : t.planBasicLabel}
          </Badge>
        </div>
      </div>

      {/* Main 2 Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMainTab('directory')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            mainTab === 'directory'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <Users className="h-4 w-4" />
          <span>{t.crmTabDirectory}</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('retention')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            mainTab === 'retention'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <BellRing className="h-4 w-4" />
          <span>
            {t.crmTabRetention} ({dueReminders.length})
          </span>
        </button>
      </div>

      {/* TAB 1: CUSTOMER DIRECTORY */}
      {mainTab === 'directory' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer name, phone, or reg number..."
              className="pl-10"
            />
          </div>

          {filteredCustomers.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center p-10 text-center">
                <Users className="mb-3 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-bold text-foreground">
                  No customers found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Customers and their 2W/4W vehicles appear here automatically
                  when you check in a Job Card or generate a Bill.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCustomers.map((customer) => (
                <Link
                  key={customer.id}
                  href={`/dashboard/customers/${customer.id}`}
                  className="block group"
                >
                  <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-md">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-foreground">
                            {customer.name}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {customer.phone}
                          </p>
                        </div>
                        {customer.pending_dues > 0 ? (
                          <Badge variant="rose">
                            Due {formatINR(customer.pending_dues)}
                          </Badge>
                        ) : (
                          <Badge variant="emerald">Clear</Badge>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{customer.vehicles.length} vehicles</span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" />
                          {customer.last_visit_date ?? 'No visits'}
                        </span>
                      </div>

                      {customer.vehicles.length > 0 && (
                        <div className="space-y-1.5 border-t border-border pt-2.5">
                          {customer.vehicles.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {v.type === '2W' ? (
                                  <Bike className="h-3.5 w-3.5 shrink-0 text-primary" />
                                ) : (
                                  <Car className="h-3.5 w-3.5 shrink-0 text-primary" />
                                )}
                                <span className="font-mono font-bold text-foreground">
                                  {v.reg_number}
                                </span>
                              </div>
                              <span className="truncate text-muted-foreground">
                                {v.brand_model}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RETENTION & REMINDERS CENTER */}
      {mainTab === 'retention' && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {retentionTabs.map((tab) => {
              const active = retentionTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRetentionTab(tab.key)}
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
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-muted text-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <RetentionList
            garageId={garage.id}
            garageName={garage.name}
            garagePhone={garage.phone}
            staffId={staffId}
            planTier={garage.plan_tier}
            items={activeRetentionItems}
            emptyTitle="All caught up in this queue"
            emptyDesc="No pending reminders in this category right now."
          />
        </div>
      )}
    </div>
  );
}
