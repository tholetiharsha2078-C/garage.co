'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Send,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { sendProWhatsAppReminder } from '@/app/dashboard/customers/actions';
import { useI18n } from '@/lib/i18n';
import type { DueReminderItem } from '@/types/database';
import { getIstTodayDateString } from '@/lib/workshop';
import { buildReminderMessage, buildWhatsAppDeepLink } from '@/lib/whatsapp';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface RetentionListProps {
  garageId: string;
  garageName: string;
  garagePhone: string;
  staffId: string;
  planTier: 'basic' | 'pro';
  items: DueReminderItem[];
  emptyTitle: string;
  emptyDesc: string;
}

export function RetentionList({
  garageId,
  garageName,
  garagePhone,
  staffId,
  planTier,
  items,
  emptyTitle,
  emptyDesc,
}: RetentionListProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [sendingKey, setSendingKey] = React.useState<string | null>(null);
  const [sentKeys, setSentKeys] = React.useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const logManualSend = async (item: DueReminderItem, message: string) => {
    const supabase = createClient();
    const todayIst = getIstTodayDateString();
    await supabase.from('reminder_logs').insert({
      garage_id: garageId,
      customer_id: item.customerId,
      vehicle_id: item.vehicleId,
      reminder_type: item.reminderType,
      channel: 'whatsapp_manual',
      status: 'sent',
      sent_date_ist: todayIst,
      sent_by: staffId,
      message_preview: message.slice(0, 240),
    });
    setSentKeys((prev) => ({ ...prev, [item.key]: true }));
    router.refresh();
  };

  const handleOneClickWhatsApp = async (item: DueReminderItem) => {
    setErrorMsg(null);
    const message = buildReminderMessage({
      type: item.reminderType,
      language: locale,
      garageName,
      customerName: item.customerName,
      regNumber: item.regNumber,
      dueDate: item.dueDate,
      partName: item.partName,
      garagePhone,
    });
    const url = buildWhatsAppDeepLink(item.customerPhone, message);
    window.open(url, '_blank', 'noopener,noreferrer');

    try {
      await logManualSend(item, message);
    } catch {
      // Ignore duplicate same-day constraint errors
    }
  };

  const handleAutoSend = async (item: DueReminderItem) => {
    setErrorMsg(null);
    setSendingKey(item.key);
    try {
      const res = await sendProWhatsAppReminder({
        customerId: item.customerId,
        vehicleId: item.vehicleId,
        reminderType: item.reminderType,
        regNumber: item.regNumber,
        dueDate: item.dueDate,
        partName: item.partName,
        language: locale,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      if (!res.configured) {
        window.open(res.fallbackUrl, '_blank', 'noopener,noreferrer');
        try {
          await logManualSend(item, res.message);
        } catch {
          // Ignore duplicate constraint
        }
        return;
      }

      if (!res.sent) {
        setErrorMsg(res.error ?? 'Failed to send WhatsApp message.');
        return;
      }

      setSentKeys((prev) => ({ ...prev, [item.key]: true }));
      router.refresh();
    } finally {
      setSendingKey(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 py-10 text-center">
        <CheckCircle2 className="mb-3 h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        <p className="text-sm font-bold text-foreground">{emptyTitle}</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          {emptyDesc}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {items.map((item) => {
        const isSent = item.sentToday || Boolean(sentKeys[item.key]);
        const isOverdue = item.daysDelta < 0;
        const typeLabel =
          item.reminderType === 'service_due'
            ? t.retentionServiceDue
            : item.reminderType === 'insurance_expiry'
              ? 'Insurance'
              : item.reminderType === 'puc_expiry'
                ? 'PUC'
                : item.reminderType === 'warranty_expiry'
                  ? t.retentionWarrantyExpiring
                  : t.retentionLostCustomers;

        return (
          <div
            key={item.key}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-foreground">
                  {item.customerName}
                </p>
                {item.regNumber && (
                  <span className="font-mono text-xs font-bold text-primary">
                    {item.regNumber}
                  </span>
                )}
                <Badge variant="secondary">{typeLabel}</Badge>
                <Badge variant={isOverdue ? 'rose' : 'amber'}>
                  {item.reminderType === 'lost_customer'
                    ? `${Math.abs(item.daysDelta)}d ago`
                    : item.daysDelta === 0
                      ? 'Due Today'
                      : item.daysDelta < 0
                        ? `${Math.abs(item.daysDelta)}d overdue`
                        : `In ${item.daysDelta}d`}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {item.customerPhone}
                {item.partName ? ` • ${item.partName}` : ''}
                {item.brandModel ? ` • ${item.brandModel}` : ''}
                {` • ${item.dueDate}`}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isSent ? (
                <Badge variant="emerald" className="px-3 py-1.5">
                  {t.sentTodayBadge}
                </Badge>
              ) : planTier === 'pro' ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={sendingKey === item.key}
                  onClick={() => void handleAutoSend(item)}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {sendingKey === item.key ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{t.autoSendWhatsApp}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleOneClickWhatsApp(item)}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{t.oneClickWhatsApp}</span>
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
