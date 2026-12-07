'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Percent,
  Shield,
  UserPlus,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import {
  createStaffMember,
  toggleStaffActive,
} from '@/app/dashboard/settings/actions';
import { useI18n } from '@/lib/i18n';
import type {
  AutoWhatsAppSettings,
  EnabledModules,
  Garage,
  StaffUser,
} from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { QrStandeeCard } from '@/components/dashboard/QrStandeeCard';

interface SettingsViewProps {
  garage: Garage;
  staffList: StaffUser[];
  currentStaffId: string;
}

const addStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  phone: z.string().trim().min(8, 'Enter a valid mobile number.'),
  role: z.enum(['billing', 'mechanic']),
  preferred_language: z.enum(['en', 'hi', 'kn']),
});

type AddStaffFormValues = z.infer<typeof addStaffSchema>;

export function SettingsView({
  garage,
  staffList,
  currentStaffId,
}: SettingsViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [optimisticState, setOptimisticState] = React.useState<{
    base: EnabledModules;
    value: EnabledModules;
  } | null>(null);
  const [savingKey, setSavingKey] = React.useState<keyof EnabledModules | null>(
    null
  );
  const [savingPlan, setSavingPlan] = React.useState(false);
  const [togglingStaffId, setTogglingStaffId] = React.useState<string | null>(
    null
  );
  const [savedFlag, setSavedFlag] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [addStaffOpen, setAddStaffOpen] = React.useState(false);
  const [staffFormError, setStaffFormError] = React.useState<string | null>(
    null
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddStaffFormValues>({
    resolver: zodResolver(addStaffSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      phone: '',
      role: 'mechanic',
      preferred_language: 'en',
    },
  });

  const modules =
    optimisticState && optimisticState.base === garage.enabled_modules
      ? optimisticState.value
      : garage.enabled_modules;

  const handleToggle = async (
    key: keyof EnabledModules,
    nextValue: boolean
  ) => {
    const previous = modules;
    const updated: EnabledModules = { ...modules, [key]: nextValue };

    setOptimisticState({ base: garage.enabled_modules, value: updated });
    setSavingKey(key);
    setSavedFlag(false);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('garages')
        .update({ enabled_modules: updated })
        .eq('id', garage.id);

      if (error) {
        setOptimisticState({ base: garage.enabled_modules, value: previous });
        setErrorMsg(error.message);
        return;
      }

      setSavedFlag(true);
      router.refresh();
    } catch (err) {
      setOptimisticState({ base: garage.enabled_modules, value: previous });
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update settings.'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handlePlanTierChange = async (nextTier: 'basic' | 'pro') => {
    setSavingPlan(true);
    setSavedFlag(false);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('garages')
        .update({ plan_tier: nextTier })
        .eq('id', garage.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSavedFlag(true);
      router.refresh();
    } finally {
      setSavingPlan(false);
    }
  };

  const handleAutoSettingToggle = async (
    key: keyof AutoWhatsAppSettings,
    checked: boolean
  ) => {
    setSavingPlan(true);
    setSavedFlag(false);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const updated: AutoWhatsAppSettings = {
        ...garage.auto_whatsapp_settings,
        [key]: checked,
      };
      const { error } = await supabase
        .from('garages')
        .update({ auto_whatsapp_settings: updated })
        .eq('id', garage.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSavedFlag(true);
      router.refresh();
    } finally {
      setSavingPlan(false);
    }
  };

  const handleStaffActiveToggle = async (
    memberId: string,
    nextActive: boolean
  ) => {
    setTogglingStaffId(memberId);
    setErrorMsg(null);
    setSavedFlag(false);
    try {
      const res = await toggleStaffActive(memberId, nextActive);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSavedFlag(true);
      router.refresh();
    } finally {
      setTogglingStaffId(null);
    }
  };

  const onCreateStaff = async (values: AddStaffFormValues) => {
    setStaffFormError(null);
    setSavedFlag(false);
    const res = await createStaffMember(values);
    if (!res.ok) {
      setStaffFormError(res.error);
      return;
    }

    reset();
    setAddStaffOpen(false);
    setSavedFlag(true);
    router.refresh();
  };

  const moduleItems: {
    key: keyof EnabledModules;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      key: 'sublet',
      title: t.moduleSubletTitle,
      desc: t.moduleSubletDesc,
      icon: Wrench,
    },
    {
      key: 'petty_cash',
      title: t.modulePettyCashTitle,
      desc: t.modulePettyCashDesc,
      icon: Wallet,
    },
    {
      key: 'commission',
      title: t.moduleCommissionTitle,
      desc: t.moduleCommissionDesc,
      icon: Percent,
    },
    {
      key: 'doc_reminders',
      title: t.moduleDocRemindersTitle,
      desc: t.moduleDocRemindersDesc,
      icon: BellRing,
    },
  ];

  const getRoleLabel = (role: StaffUser['role']) => {
    if (role === 'owner') return t.roleOwner;
    if (role === 'billing') return t.roleBilling;
    return t.roleMechanic;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
              {t.settingsTitle}
            </h2>
            <Badge variant="rose">
              <Shield className="h-3 w-3" />
              {t.ownerOnlyBadge}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.settingsSubtitle}
          </p>
        </div>

        {savedFlag && (
          <Badge variant="emerald" className="px-3 py-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.saved}
          </Badge>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Garage Identity */}
      <Card>
        <CardHeader>
          <CardTitle>{t.garageProfileTitle}</CardTitle>
          <CardDescription>{t.garageProfileDesc}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">{t.garageNameLabel}</p>
            <p className="mt-1 text-sm font-bold text-foreground">
              {garage.name}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">{t.garageSlugLabel}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              garage.co/{garage.slug}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">{t.upiIdLabel}</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {garage.upi_id || '—'}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">{t.gstNumberLabel}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              {garage.gst_number || '—'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Customer 3D Showroom & Printable QR Standee */}
      <QrStandeeCard
        garageName={garage.name}
        garageSlug={garage.slug}
        garagePhone={garage.phone}
        garageAddress={garage.address}
      />

      {/* Module Toggles */}
      <Card>
        <CardHeader>
          <CardTitle>{t.moduleTogglesTitle}</CardTitle>
          <CardDescription>{t.moduleTogglesDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {moduleItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <label
                      htmlFor={`toggle-${item.key}`}
                      className="text-sm font-bold text-foreground cursor-pointer"
                    >
                      {item.title}
                    </label>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.desc}
                    </p>
                  </div>
                </div>
                <Switch
                  id={`toggle-${item.key}`}
                  checked={modules[item.key]}
                  disabled={savingKey === item.key}
                  onCheckedChange={(checked) => handleToggle(item.key, checked)}
                  aria-label={item.title}
                />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* WhatsApp Plan & Automation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.whatsappPlanTitle}</span>
          </CardTitle>
          <CardDescription>{t.whatsappPlanDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                { key: 'basic', label: t.planBasicLabel },
                { key: 'pro', label: t.planProLabel },
              ] as const
            ).map((opt) => {
              const active = garage.plan_tier === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={savingPlan}
                  onClick={() => void handlePlanTierChange(opt.key)}
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left text-sm font-bold transition-colors cursor-pointer ${
                    active
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{opt.label}</span>
                  {active && <Badge variant="emerald">Active</Badge>}
                </button>
              );
            })}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  key: 'service_reminders',
                  label: 'Service Due Reminders',
                },
                {
                  key: 'doc_reminders',
                  label: 'PUC & Insurance Alerts',
                },
                {
                  key: 'post_service_feedback',
                  label: 'Post-Service Feedback',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-semibold text-foreground cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={garage.auto_whatsapp_settings[item.key]}
                  disabled={savingPlan}
                  onChange={(e) =>
                    void handleAutoSettingToggle(item.key, e.target.checked)
                  }
                  className="h-4 w-4 accent-primary"
                />
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Staff List & Account Creation */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <span>{t.staffListTitle}</span>
            </CardTitle>
            <CardDescription className="mt-1">
              {t.staffListDesc}
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setStaffFormError(null);
              setAddStaffOpen(true);
            }}
          >
            <UserPlus className="h-4 w-4" />
            <span>{t.addStaffButton}</span>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-2.5">
            {staffList.map((member) => {
              const isSelf = member.id === currentStaffId;
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-foreground">
                        {member.name}
                      </p>
                      <Badge
                        variant={
                          member.role === 'owner'
                            ? 'rose'
                            : member.role === 'billing'
                              ? 'amber'
                              : 'secondary'
                        }
                      >
                        {getRoleLabel(member.role)}
                      </Badge>
                      {isSelf && (
                        <Badge variant="outline">{t.youBadge}</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {member.phone} &bull;{' '}
                      <span className="uppercase">
                        {member.preferred_language}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={member.is_active ? 'emerald' : 'secondary'}>
                      {member.is_active ? t.statusActive : t.statusInactive}
                    </Badge>
                    <Switch
                      checked={member.is_active}
                      disabled={isSelf || togglingStaffId === member.id}
                      onCheckedChange={(checked) =>
                        handleStaffActiveToggle(member.id, checked)
                      }
                      aria-label={`${member.name} active status`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Add Staff Modal */}
      <SheetModal
        open={addStaffOpen}
        onOpenChange={setAddStaffOpen}
        title={t.addStaffTitle}
        subtitle={t.addStaffSubtitle}
        position="center"
      >
        <form onSubmit={handleSubmit(onCreateStaff)} className="space-y-4">
          {staffFormError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{staffFormError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="staff-name">{t.staffNameLabel} *</Label>
            <Input
              id="staff-name"
              placeholder="e.g. Suresh Mechanic"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">{t.emailLabel} *</Label>
              <Input
                id="staff-email"
                type="email"
                placeholder="staff@garage.in"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-phone">{t.phoneLabel} *</Label>
              <Input
                id="staff-phone"
                type="tel"
                placeholder="+91 98765 43210"
                {...register('phone')}
              />
              {errors.phone && (
                <p className="text-xs text-destructive">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-password">{t.passwordLabel} *</Label>
            <Input
              id="staff-password"
              type="password"
              placeholder="Min 6 characters"
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="staff-role">{t.staffRoleLabel} *</Label>
              <select
                id="staff-role"
                {...register('role')}
                className="flex h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="mechanic">{t.roleMechanic}</option>
                <option value="billing">{t.roleBilling}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-lang">{t.preferredLanguageLabel}</Label>
              <select
                id="staff-lang"
                {...register('preferred_language')}
                className="flex h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="en">English (EN)</option>
                <option value="hi">हिन्दी (HI)</option>
                <option value="kn">ಕನ್ನಡ (KN)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddStaffOpen(false)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.creatingStaff}</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>{t.createStaffButton}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
