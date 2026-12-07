'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ClipboardList,
  Package,
  Receipt,
  Users,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type PlaceholderKind = 'jobs' | 'billing' | 'warehouse' | 'customers';

export function PhasePlaceholder({ kind }: { kind: PlaceholderKind }) {
  const { t } = useI18n();

  const config = {
    jobs: {
      title: t.jobsPageTitle,
      desc: t.jobsPageDesc,
      icon: ClipboardList,
      phase: 'Phase 2',
    },
    billing: {
      title: t.billingPageTitle,
      desc: t.billingPageDesc,
      icon: Receipt,
      phase: 'Phase 3',
    },
    warehouse: {
      title: t.warehousePageTitle,
      desc: t.warehousePageDesc,
      icon: Package,
      phase: 'Phase 3',
    },
    customers: {
      title: t.customersPageTitle,
      desc: t.customersPageDesc,
      icon: Users,
      phase: 'Phase 2',
    },
  }[kind];

  const Icon = config.icon;

  return (
    <Card className="mx-auto max-w-2xl">
      <CardContent className="flex flex-col items-center px-6 py-12 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-7 w-7" />
        </div>
        <Badge variant="secondary" className="mb-3">
          {config.phase}
        </Badge>
        <h2 className="text-xl font-extrabold text-foreground">
          {config.title}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {config.desc}
        </p>
        <Link href="/dashboard" className="mt-6">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backToHome}</span>
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
