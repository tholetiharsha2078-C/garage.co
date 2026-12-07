'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Phone,
  Plus,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  StaffRole,
  SubletJobOwnerRecord,
  SubletJobRecord,
  SubletStatus,
  VendorRecord,
} from '@/types/database';
import { cn, formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface ActiveJobCardOption {
  id: string;
  reg_number: string;
  brand_model: string;
}

export function SubletWorkView({
  garageId,
  role,
  initialSublets,
  activeJobCards,
  vendors,
}: {
  garageId: string;
  role: StaffRole;
  initialSublets: SubletJobRecord[] | SubletJobOwnerRecord[];
  activeJobCards: ActiveJobCardOption[];
  vendors?: VendorRecord[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const isOwner = role === 'owner';

  const [modalOpen, setModalOpen] = React.useState(false);
  const [jobCardId, setJobCardId] = React.useState('');
  const [partnerName, setPartnerName] = React.useState('');
  const [partnerPhone, setPartnerPhone] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [customerPrice, setCustomerPrice] = React.useState('');
  const [vendorId, setVendorId] = React.useState('');
  const [vendorCost, setVendorCost] = React.useState('0');

  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleCreateSublet = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const priceNum = Number.parseFloat(customerPrice || '0');
    const costNum = Number.parseFloat(vendorCost || '0');

    if (partnerName.trim().length < 2 || description.trim().length < 2) {
      setErrorMsg('Enter partner name and work description.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setErrorMsg('Enter a valid customer price.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('create_sublet_job', {
        p_job_card_id: jobCardId || null,
        p_partner_name: partnerName.trim(),
        p_partner_phone: partnerPhone.trim() || null,
        p_description: description.trim(),
        p_customer_price: priceNum,
        p_vendor_id: isOwner && vendorId ? vendorId : null,
        p_vendor_cost: isOwner && !Number.isNaN(costNum) ? costNum : 0,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setModalOpen(false);
      setJobCardId('');
      setPartnerName('');
      setPartnerPhone('');
      setDescription('');
      setCustomerPrice('');
      setVendorId('');
      setVendorCost('0');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: SubletStatus) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const payload: { status: SubletStatus; received_at?: string } = {
        status: nextStatus,
      };
      if (nextStatus === 'received') {
        payload.received_at = new Date().toISOString();
      }
      const { error } = await supabase
        .from('sublet_jobs')
        .update(payload)
        .eq('id', id)
        .eq('garage_id', garageId);

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleAddToJobCard = async (sublet: SubletJobRecord) => {
    if (!sublet.job_card_id) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error: itemErr } = await supabase.from('job_items').insert({
        garage_id: garageId,
        job_card_id: sublet.job_card_id,
        item_type: 'sublet',
        part_id: null,
        description: `${sublet.description} (${sublet.partner_name})`,
        qty: 1,
        unit_price: sublet.customer_price,
        is_customer_provided: false,
        approval_status: 'approved',
      });

      if (itemErr) {
        setErrorMsg(itemErr.message);
        return;
      }

      await supabase
        .from('sublet_jobs')
        .update({ status: 'billed' })
        .eq('id', sublet.id)
        .eq('garage_id', garageId);

      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.subletTrackerTitle}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Track lathe, painting, AC gas & alignment jobs sent outside.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Sublet Job</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {initialSublets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <Wrench className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-bold text-foreground">
              No outsourced sublet jobs yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Log outside lathe, denting/painting, or alignment jobs here and
              add them directly to the customer&apos;s Job Card.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {initialSublets.map((sub) => {
            const ownerSub =
              isOwner && 'vendor_cost' in sub
                ? (sub as SubletJobOwnerRecord)
                : null;
            return (
              <Card key={sub.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {sub.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {sub.partner_name}
                        {sub.partner_phone && (
                          <span className="ml-2 inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {sub.partner_phone}
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge
                      variant={
                        sub.status === 'billed'
                          ? 'emerald'
                          : sub.status === 'received'
                            ? 'amber'
                            : 'secondary'
                      }
                      className="uppercase"
                    >
                      {sub.status}
                    </Badge>
                  </div>

                  {sub.job_card?.vehicle && (
                    <p className="font-mono text-xs font-semibold text-primary">
                      {sub.job_card.vehicle.reg_number} &bull;{' '}
                      {sub.job_card.vehicle.brand_model}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="font-bold text-foreground">
                      Customer Price: {formatINR(sub.customer_price)}
                    </span>
                    {ownerSub && (
                      <span className="text-muted-foreground">
                        Vendor Cost: {formatINR(ownerSub.vendor_cost)}
                      </span>
                    )}
                  </div>

                  {/* Status Pipeline Pills + Add to Job Card */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    <div className="inline-flex rounded-xl border border-border bg-muted p-0.5">
                      {(['sent', 'received', 'billed'] as SubletStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusChange(sub.id, st)}
                            className={cn(
                              'rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer',
                              sub.status === st
                                ? 'bg-card text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>

                    {sub.job_card_id && sub.status !== 'billed' && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleAddToJobCard(sub)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Add to Job Card</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Sublet Modal */}
      <SheetModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="New Sublet Work"
        position="center"
      >
        <form onSubmit={handleCreateSublet} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="sublet-job">Link to Active Job Card</Label>
            <select
              id="sublet-job"
              value={jobCardId}
              onChange={(e) => setJobCardId(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            >
              <option value="">Standalone / No Job Card</option>
              {activeJobCards.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.reg_number} — {j.brand_model}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sublet-partner">Partner Name *</Label>
              <Input
                id="sublet-partner"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Anand Lathe Works"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sublet-phone">Partner Phone</Label>
              <Input
                id="sublet-phone"
                type="tel"
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sublet-desc">Work Description *</Label>
            <Input
              id="sublet-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Cylinder Boring / Front Bumper Painting"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sublet-cust-price">Customer Price (₹) *</Label>
            <Input
              id="sublet-cust-price"
              type="number"
              min={0}
              step="1"
              value={customerPrice}
              onChange={(e) => setCustomerPrice(e.target.value)}
              required
            />
          </div>

          {isOwner && (
            <div className="grid gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="sublet-vendor">Sublet Vendor (Owner)</Label>
                <select
                  id="sublet-vendor"
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-border bg-background px-2.5 text-xs"
                >
                  <option value="">None</option>
                  {(vendors ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="sublet-vcost">Vendor Cost (₹)</Label>
                <Input
                  id="sublet-vcost"
                  type="number"
                  min={0}
                  step="1"
                  value={vendorCost}
                  onChange={(e) => setVendorCost(e.target.value)}
                  className="h-10 text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.save}</span>
            </Button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
