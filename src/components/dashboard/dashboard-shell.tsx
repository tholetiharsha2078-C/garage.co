'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Banknote,
  BellRing,
  CarFront,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Grid,
  History,
  Home,
  IndianRupee,
  Package,
  Percent,
  Plus,
  Receipt,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { Garage, StaffOption, StaffUser } from '@/types/database';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/components/logout-button';
import { Badge } from '@/components/ui/badge';
import { SheetModal } from '@/components/ui/dialog';
import { NewJobCardModal } from '@/components/workshop/NewJobCardModal';
import { QuickExpenseModal } from '@/components/tools/QuickExpenseModal';

interface DashboardShellProps {
  garage: Garage;
  staff: StaffUser;
  mechanics: StaffOption[];
  children: React.ReactNode;
}

export function DashboardShell({
  garage,
  staff,
  mechanics,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = React.useState(false);
  const [quickActionOpen, setQuickActionOpen] = React.useState(false);
  const [newJobModalOpen, setNewJobModalOpen] = React.useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [selectedNotice, setSelectedNotice] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    const handleOpenNewJob = () => {
      setQuickActionOpen(false);
      setNewJobModalOpen(true);
    };
    window.addEventListener('garage:open-new-job-card', handleOpenNewJob);
    return () => {
      window.removeEventListener('garage:open-new-job-card', handleOpenNewJob);
    };
  }, []);

  const isOwner = staff.role === 'owner';

  const navItems = [
    { href: '/dashboard', label: t.navHome, icon: Home, exact: true },
    { href: '/dashboard/jobs', label: t.navJobs, icon: ClipboardList },
    { href: '/dashboard/billing', label: t.navBilling, icon: Receipt },
    { href: '/dashboard/warehouse', label: t.navWarehouse, icon: Package },
    { href: '/dashboard/customers', label: t.navCustomers, icon: Users },
    ...(isOwner
      ? [
          {
            href: '/dashboard/collections',
            label: t.navCollections,
            icon: IndianRupee,
          },
        ]
      : []),
  ];

  const isActivePath = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const enabledToolItems = [
    garage.enabled_modules.sublet && {
      key: 'sublet',
      href: '/dashboard/tools/sublet',
      label: t.toolSubletWork,
      desc: t.toolSubletWorkDesc,
      icon: Wrench,
    },
    garage.enabled_modules.petty_cash && {
      key: 'petty_cash',
      href: '/dashboard/tools/petty-cash',
      label: t.toolPettyCash,
      desc: t.toolPettyCashDesc,
      icon: Wallet,
    },
    isOwner &&
      garage.enabled_modules.commission && {
        key: 'commission',
        href: '/dashboard/tools/commissions',
        label: t.toolCommission,
        desc: t.toolCommissionDesc,
        icon: Percent,
      },
    garage.enabled_modules.doc_reminders && {
      key: 'doc_reminders',
      href: '/dashboard/customers',
      label: t.toolDocReminders,
      desc: t.toolDocRemindersDesc,
      icon: BellRing,
    },
    isOwner && {
      key: 'activity_logs',
      href: '/dashboard/tools/activity-logs',
      label: t.activityLogsTitle,
      desc: 'Chronological workshop audit trail',
      icon: History,
    },
  ].filter(Boolean) as {
    key: string;
    href: string;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Left Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen border-r border-border bg-card transition-all duration-200 print:hidden',
          sidebarCollapsed ? 'md:w-20' : 'md:w-64'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link href="/dashboard" className="overflow-hidden">
            <BrandLogo compact={sidebarCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={
              sidebarCollapsed ? t.expandSidebar : t.collapseSidebar
            }
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  sidebarCollapsed && 'justify-center px-2'
                )}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          <div className="my-3 border-t border-border" />

          <button
            type="button"
            onClick={() => {
              setSelectedNotice(null);
              setMoreToolsOpen(true);
            }}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer',
              sidebarCollapsed && 'justify-center px-2'
            )}
            title={sidebarCollapsed ? t.navMoreTools : undefined}
          >
            <Grid className="h-5 w-5 shrink-0" />
            {!sidebarCollapsed && <span>{t.navMoreTools}</span>}
          </button>

          {isOwner && (
            <Link
              href="/dashboard/settings"
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActivePath('/dashboard/settings')
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                sidebarCollapsed && 'justify-center px-2'
              )}
              title={sidebarCollapsed ? t.navSettings : undefined}
            >
              <Settings className="h-5 w-5 shrink-0" />
              {!sidebarCollapsed && <span>{t.navSettings}</span>}
            </Link>
          )}
        </nav>

        <div className="border-t border-border p-3">
          <div
            className={cn(
              'mb-2 flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2',
              sidebarCollapsed && 'justify-center px-1'
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-bold text-primary">
              {staff.name.slice(0, 2).toUpperCase()}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">
                  {staff.name}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {isOwner ? t.roleOwner : t.roleBilling}
                </p>
              </div>
            )}
          </div>
          <LogoutButton
            variant="ghost"
            size="sm"
            showLabel={!sidebarCollapsed}
            className={cn(
              'w-full justify-start text-muted-foreground hover:text-destructive',
              sidebarCollapsed && 'justify-center px-0'
            )}
          />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md print:hidden">
          <div className="flex h-16 items-center justify-between gap-2 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href="/dashboard" className="md:hidden">
                <BrandLogo compact />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-extrabold text-foreground sm:text-base">
                    {garage.name}
                  </h1>
                  <Badge
                    variant={isOwner ? 'rose' : 'secondary'}
                    className="shrink-0"
                  >
                    {isOwner ? t.roleOwner : t.roleBilling}
                  </Badge>
                </div>
                <p className="hidden truncate font-mono text-[11px] text-muted-foreground sm:block">
                  garage.co/{garage.slug}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              <button
                type="button"
                onClick={() => {
                  setSelectedNotice(null);
                  setMoreToolsOpen(true);
                }}
                aria-label={t.navMoreTools}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
              >
                <Grid className="h-4 w-4 text-primary" />
                <span className="hidden sm:inline">{t.navMoreTools}</span>
              </button>
              <div className="md:hidden">
                <LogoutButton showLabel={false} size="icon" variant="outline" />
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-md md:hidden print:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div
          className={cn(
            'grid h-16 items-center',
            isOwner ? 'grid-cols-6' : 'grid-cols-5'
          )}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-1 px-0.5 text-[10px] sm:text-[11px] font-semibold transition-colors',
                  active
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className={cn('h-4 w-4 sm:h-5 sm:w-5', active && 'stroke-[2.5]')} />
                <span className="truncate max-w-[58px] sm:max-w-[64px]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Floating + Quick Action Button */}
      <button
        type="button"
        onClick={() => {
          setSelectedNotice(null);
          setQuickActionOpen(true);
        }}
        aria-label={t.quickActionTitle}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95 md:bottom-6 md:right-6 cursor-pointer print:hidden"
      >
        <Plus className="h-7 w-7" />
      </button>

      {/* Quick Action Sheet / Modal */}
      <SheetModal
        open={quickActionOpen}
        onOpenChange={setQuickActionOpen}
        title={t.quickActionTitle}
        subtitle={t.quickActionSubtitle}
        position="bottom"
      >
        <div className="space-y-3">
          {[
            {
              key: 'job_card',
              title: t.actionNewJobCard,
              desc: t.newJobCardSubtitle,
              icon: CarFront,
              accent: 'bg-rose-500/10 text-primary',
            },
            {
              key: 'quick_bill',
              title: t.actionQuickBill,
              desc: t.newQuickBillButton,
              icon: Receipt,
              accent: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
            },
            ...(garage.enabled_modules.petty_cash
              ? [
                  {
                    key: 'add_expense',
                    title: t.actionAddExpense,
                    desc: t.toolPettyCashDesc,
                    icon: Banknote,
                    accent:
                      'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                  },
                ]
              : []),
          ].map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.key}
                type="button"
                onClick={() => {
                  if (action.key === 'job_card') {
                    setQuickActionOpen(false);
                    setNewJobModalOpen(true);
                    return;
                  }
                  if (action.key === 'quick_bill') {
                    setQuickActionOpen(false);
                    router.push('/dashboard/billing/new');
                    return;
                  }
                  if (action.key === 'add_expense') {
                    setQuickActionOpen(false);
                    setExpenseModalOpen(true);
                    return;
                  }
                  setSelectedNotice(action.desc);
                }}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-border bg-background p-4 text-left transition-colors hover:bg-muted cursor-pointer"
              >
                <div
                  className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                    action.accent
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">
                    {action.title}
                  </p>
                  <p className="text-xs text-muted-foreground">{action.desc}</p>
                </div>
              </button>
            );
          })}

          {selectedNotice && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs font-medium text-foreground">
              {selectedNotice}
            </div>
          )}
        </div>
      </SheetModal>

      {/* More Tools Drawer */}
      <SheetModal
        open={moreToolsOpen}
        onOpenChange={setMoreToolsOpen}
        title={t.moreToolsTitle}
        subtitle={t.moreToolsSubtitle}
        position="right"
      >
        <div className="space-y-3">
          {enabledToolItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
              {t.noExtraToolsEnabled}
            </div>
          ) : (
            enabledToolItems.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.key}
                  href={tool.href}
                  onClick={() => setMoreToolsOpen(false)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border bg-background p-3.5 text-left transition-colors hover:bg-muted"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-foreground">
                        {tool.label}
                      </p>
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {tool.desc}
                    </p>
                  </div>
                </Link>
              );
            })
          )}

          {isOwner && (
            <>
              <div className="my-2 border-t border-border" />
              <Link
                href="/dashboard/settings"
                onClick={() => setMoreToolsOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3.5 transition-colors hover:bg-primary/10"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Settings className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">
                    {t.toolSettings}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.toolSettingsDesc}
                  </p>
                </div>
                <ExternalLink className="h-4 w-4 text-primary" />
              </Link>
            </>
          )}

          {selectedNotice && (
            <div className="rounded-xl border border-border bg-muted/60 p-3 text-xs text-muted-foreground">
              {selectedNotice}
            </div>
          )}
        </div>
      </SheetModal>

      {/* 30-Second New Job Card Modal */}
      <NewJobCardModal
        open={newJobModalOpen}
        onOpenChange={setNewJobModalOpen}
        garageId={garage.id}
        mechanics={mechanics}
      />

      {/* Quick Petty Expense Modal */}
      <QuickExpenseModal
        open={expenseModalOpen}
        onOpenChange={setExpenseModalOpen}
        garageId={garage.id}
        staffId={staff.id}
      />
    </div>
  );
}
