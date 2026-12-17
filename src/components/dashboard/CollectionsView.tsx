'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Download,
  IndianRupee,
  Receipt,
  Search,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn, formatINR } from '@/lib/utils';
import type { CollectionsReport } from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export type DateRangePreset = 'today' | 'week' | 'month' | 'custom';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export function CollectionsView({
  garageName,
  report,
  activePreset,
  startDate,
  endDate,
}: {
  garageName: string;
  report: CollectionsReport;
  activePreset: DateRangePreset;
  startDate: string;
  endDate: string;
}) {
  const router = useRouter();
  const { t } = useI18n();

  const [customStart, setCustomStart] = React.useState(startDate);
  const [customEnd, setCustomEnd] = React.useState(endDate);
  const [directionFilter, setDirectionFilter] = React.useState<
    'all' | 'in' | 'out'
  >('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const handleSelectPreset = (preset: Exclude<DateRangePreset, 'custom'>) => {
    router.push(`/dashboard/collections?range=${preset}`);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStart || !customEnd) return;
    router.push(
      `/dashboard/collections?range=custom&start=${encodeURIComponent(
        customStart
      )}&end=${encodeURIComponent(customEnd)}`
    );
  };

  const filteredLedger = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.ledger.filter((entry) => {
      if (directionFilter !== 'all' && entry.direction !== directionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.description.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.payment_mode.toLowerCase().includes(q) ||
        entry.date_ist.includes(q)
      );
    });
  }, [report.ledger, directionFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = [
      'Date (IST)',
      'Direction',
      'Category',
      'Description',
      'Payment Mode',
      'Amount (INR)',
    ];
    const rows = filteredLedger.map((row) => [
      escapeCsvCell(row.date_ist),
      escapeCsvCell(row.direction === 'in' ? 'Money In' : 'Money Out'),
      escapeCsvCell(row.category),
      escapeCsvCell(row.description),
      escapeCsvCell(row.payment_mode.toUpperCase()),
      escapeCsvCell(Number(row.amount || 0).toFixed(2)),
    ]);

    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${garageName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-collections-${startDate}-to-${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const netProfitPositive = report.net_real_profit >= 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Pills */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
              {t.collectionsTitle}
            </h2>
            <Badge variant="rose">{t.ownerOnlyBadge}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.collectionsSubtitle} &bull;{' '}
            <span className="font-mono text-xs font-semibold text-foreground">
              {startDate === endDate ? startDate : `${startDate} → ${endDate}`}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'today', label: t.filterToday },
              { key: 'week', label: t.filterThisWeek },
              { key: 'month', label: t.filterThisMonth },
            ] as const
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => handleSelectPreset(p.key)}
              className={cn(
                'rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer',
                activePreset === p.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range Bar */}
      <form
        onSubmit={handleApplyCustom}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-3.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Calendar className="h-4 w-4 text-primary" />
          <span>{t.filterCustomRange}:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="h-9 w-auto text-xs"
            required
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="h-9 w-auto text-xs"
            required
          />
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </div>
      </form>

      {/* 6 Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* 1. Total Collection */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.totalCollectionLabel}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-foreground">
              {formatINR(report.total_collection)}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Cash {formatINR(report.cash_collection)}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                UPI {formatINR(report.upi_collection)}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Card {formatINR(report.card_collection)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 2. Total Expenses */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.totalExpensesLabel}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-foreground">
              {formatINR(report.total_expenses)}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Parts {formatINR(report.parts_buying_cost)}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Petty {formatINR(report.petty_expenses_total)}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Sublet {formatINR(report.sublet_vendor_cost)}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                Payouts {formatINR(report.mechanic_payouts_total)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 3. Net Real Profit */}
        <Card
          className={
            netProfitPositive
              ? 'border-emerald-500/35 bg-emerald-500/5'
              : 'border-rose-500/35 bg-rose-500/5'
          }
        >
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.netRealProfitLabel}
              </span>
              <div
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg',
                  netProfitPositive
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                )}
              >
                {netProfitPositive ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
              </div>
            </div>
            <p
              className={cn(
                'mt-2 text-2xl font-extrabold tabular-nums',
                netProfitPositive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {formatINR(report.net_real_profit)}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              Revenue Excl. GST minus all direct &amp; overhead expenses
            </p>
          </CardContent>
        </Card>

        {/* 4. Pending Customer Khata */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.pendingCustomerKhataLabel}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-foreground">
              {formatINR(report.pending_receivables)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Current total receivable across all garage customers
            </p>
          </CardContent>
        </Card>

        {/* 5. Pending Vendor Khata */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.pendingVendorKhataLabel}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-foreground">
              {formatINR(report.pending_payables)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Current payable balance owed to spare parts &amp; sublet vendors
            </p>
          </CardContent>
        </Card>

        {/* 6. Revenue (Excl. GST) */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t.revenueExclGstLabel}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-foreground">
              {formatINR(report.revenue_excl_gst)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Total billed value excluding GST in selected range
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Unified Money Ledger */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t.unifiedLedgerTitle}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {filteredLedger.length} entries shown
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: t.ledgerAll },
                { key: 'in', label: t.ledgerMoneyIn },
                { key: 'out', label: t.ledgerMoneyOut },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setDirectionFilter(f.key)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  directionFilter === f.key
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                {f.label}
              </button>
            ))}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
              disabled={filteredLedger.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsvBtn}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice, expense, vendor, mode..."
              className="pl-9"
            />
          </div>

          {filteredLedger.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              No cashflow entries found for this period.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date (IST)</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold">Mode</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLedger.map((entry) => {
                    const isIn = entry.direction === 'in';
                    return (
                      <tr
                        key={entry.id}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                          {entry.date_ist}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant={isIn ? 'emerald' : 'rose'}>
                            {isIn ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )}
                            <span>{entry.category}</span>
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-foreground sm:text-sm">
                          {entry.description}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs uppercase text-muted-foreground">
                          {entry.payment_mode}
                        </td>
                        <td
                          className={cn(
                            'whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums',
                            isIn
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {isIn ? '+' : '-'} {formatINR(entry.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
