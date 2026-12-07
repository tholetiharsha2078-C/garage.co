'use client';

import * as React from 'react';
import { History, Search } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { ActivityLogRecord } from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function ActivityLogsView({ logs }: { logs: ActivityLogRecord[] }) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = React.useState('');

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.staff_name.toLowerCase().includes(q) ||
        l.staff_role.toLowerCase().includes(q)
    );
  }, [logs, searchQuery]);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.activityLogsTitle}
          </h2>
          <Badge variant="rose">{t.ownerOnlyBadge}</Badge>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Chronological audit trail of workshop actions (IST).
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search action, staff name, or role..."
          className="pl-10"
        />
      </div>

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center p-10 text-center text-sm text-muted-foreground">
              <History className="mb-2 h-6 w-6" />
              <span>No activity logs recorded yet.</span>
            </div>
          ) : (
            filtered.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1.5 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      {log.staff_name}
                    </span>
                    <Badge
                      variant={
                        log.staff_role === 'owner'
                          ? 'rose'
                          : log.staff_role === 'billing'
                            ? 'amber'
                            : 'secondary'
                      }
                      className="uppercase"
                    >
                      {log.staff_role}
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground">{log.action}</p>
                </div>

                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {new Date(log.created_at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
