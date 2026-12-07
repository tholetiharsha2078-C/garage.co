'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Edit3,
  IndianRupee,
  Loader2,
  Package,
  PackagePlus,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  StaffRole,
  VendorRecord,
  WarehousePartBilling,
  WarehousePartOwner,
  WarrantyRecord,
} from '@/types/database';
import { getIstTodayDateString } from '@/lib/workshop';
import { cn, formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SheetModal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type WarehouseTab = 'stock' | 'warranties' | 'vendors';
type StockFilter = 'ALL' | '2W' | '4W' | 'LOW';

interface WarehouseViewProps {
  garageId: string;
  role: StaffRole;
  initialParts: WarehousePartBilling[] | WarehousePartOwner[];
  initialWarranties: WarrantyRecord[];
  initialVendors?: VendorRecord[];
}

export function WarehouseView({
  garageId,
  role,
  initialParts,
  initialWarranties,
  initialVendors,
}: WarehouseViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const isOwner = role === 'owner';

  const [activeTab, setActiveTab] = React.useState<WarehouseTab>('stock');
  const [stockSearch, setStockSearch] = React.useState('');
  const [stockFilter, setStockFilter] = React.useState<StockFilter>('ALL');
  const [warrantySearch, setWarrantySearch] = React.useState('');
  const [lightboxPhoto, setLightboxPhoto] = React.useState<string | null>(null);

  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Add / Edit Part Modal State
  const [partModalOpen, setPartModalOpen] = React.useState(false);
  const [editingPartId, setEditingPartId] = React.useState<string | null>(null);
  const [partName, setPartName] = React.useState('');
  const [partCategory, setPartCategory] = React.useState<'2W' | '4W' | 'both'>(
    '2W'
  );
  const [sellingPrice, setSellingPrice] = React.useState('');
  const [buyingPrice, setBuyingPrice] = React.useState('');
  const [stockQty, setStockQty] = React.useState('1');
  const [lowThreshold, setLowThreshold] = React.useState('5');
  const [vendorId, setVendorId] = React.useState('');

  // Quick Restock Modal State
  const [restockTarget, setRestockTarget] =
    React.useState<WarehousePartBilling | null>(null);
  const [restockAddQty, setRestockAddQty] = React.useState('5');

  // Vendor Add/Edit + Payment Modal State (Owner only)
  const [vendorModalOpen, setVendorModalOpen] = React.useState(false);
  const [editingVendorId, setEditingVendorId] = React.useState<string | null>(
    null
  );
  const [vendorName, setVendorName] = React.useState('');
  const [vendorPhone, setVendorPhone] = React.useState('');
  const [vendorType, setVendorType] = React.useState<
    'parts_supplier' | 'sublet_partner'
  >('parts_supplier');
  const [vendorPayable, setVendorPayable] = React.useState('0');

  const [payVendorTarget, setPayVendorTarget] =
    React.useState<VendorRecord | null>(null);
  const [vendorPayAmount, setVendorPayAmount] = React.useState('');

  const vendorsList = initialVendors ?? [];

  const filteredParts = React.useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return initialParts.filter((part) => {
      if (stockFilter === '2W' && part.category !== '2W') return false;
      if (stockFilter === '4W' && part.category !== '4W') return false;
      if (
        stockFilter === 'LOW' &&
        part.stock_qty > part.low_stock_threshold
      ) {
        return false;
      }
      if (!q) return true;
      return part.part_name.toLowerCase().includes(q);
    });
  }, [initialParts, stockFilter, stockSearch]);

  const filteredWarranties = React.useMemo(() => {
    const q = warrantySearch.trim().toLowerCase();
    if (!q) return initialWarranties;
    return initialWarranties.filter((w) => {
      const reg = w.vehicle?.reg_number.toLowerCase() ?? '';
      const custPhone = w.customer?.phone.toLowerCase() ?? '';
      const custName = w.customer?.name.toLowerCase() ?? '';
      const part = w.part_name.toLowerCase();
      const serial = (w.serial_number ?? '').toLowerCase();
      return (
        reg.includes(q) ||
        custPhone.includes(q) ||
        custName.includes(q) ||
        part.includes(q) ||
        serial.includes(q)
      );
    });
  }, [initialWarranties, warrantySearch]);

  const istToday = React.useMemo(() => getIstTodayDateString(), []);

  const getWarrantyStatus = (expiryDate: string | null) => {
    if (!expiryDate) return 'active' as const;
    if (expiryDate < istToday) return 'expired' as const;
    const todayMs = new Date(`${istToday}T00:00:00Z`).getTime();
    const expMs = new Date(`${expiryDate}T00:00:00Z`).getTime();
    const diffDays = Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
    if (diffDays <= 30) return 'expiring' as const;
    return 'active' as const;
  };

  const openAddPartModal = () => {
    setErrorMsg(null);
    setEditingPartId(null);
    setPartName('');
    setPartCategory('2W');
    setSellingPrice('');
    setBuyingPrice('');
    setStockQty('1');
    setLowThreshold('5');
    setVendorId('');
    setPartModalOpen(true);
  };

  const openEditPartModal = (part: WarehousePartBilling | WarehousePartOwner) => {
    setErrorMsg(null);
    setEditingPartId(part.id);
    setPartName(part.part_name);
    setPartCategory(part.category);
    setSellingPrice(String(part.selling_price));
    setStockQty(String(part.stock_qty));
    setLowThreshold(String(part.low_stock_threshold));
    if (isOwner && 'buying_price' in part) {
      setBuyingPrice(String(part.buying_price));
      setVendorId(part.vendor_id ?? '');
    }
    setPartModalOpen(true);
  };

  const handleSavePart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = partName.trim();
    const sellNum = Number.parseFloat(sellingPrice || '0');
    const qtyNum = Number.parseInt(stockQty || '0', 10);
    const threshNum = Number.parseInt(lowThreshold || '5', 10);
    const buyNum = Number.parseFloat(buyingPrice || '0');

    if (cleanName.length < 2) {
      setErrorMsg('Part name must be at least 2 characters.');
      return;
    }
    if (Number.isNaN(sellNum) || sellNum < 0) {
      setErrorMsg('Enter a valid selling price.');
      return;
    }
    if (Number.isNaN(qtyNum) || qtyNum < 0) {
      setErrorMsg('Enter a valid stock quantity.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();

      if (!editingPartId) {
        const { error } = await supabase.rpc('add_part_on_the_fly', {
          p_part_name: cleanName,
          p_category: partCategory,
          p_selling_price: sellNum,
          p_stock_qty: qtyNum,
          p_low_stock_threshold: Number.isNaN(threshNum) ? 5 : threshNum,
          p_buying_price: isOwner ? (Number.isNaN(buyNum) ? 0 : buyNum) : null,
          p_vendor_id: isOwner && vendorId ? vendorId : null,
        });
        if (error) throw new Error(error.message);
      } else {
        const { error: updateErr } = await supabase
          .from('inventory_parts')
          .update({
            part_name: cleanName,
            category: partCategory,
            selling_price: sellNum,
            stock_qty: qtyNum,
            low_stock_threshold: Number.isNaN(threshNum) ? 5 : threshNum,
          })
          .eq('id', editingPartId)
          .eq('garage_id', garageId);

        if (updateErr) throw new Error(updateErr.message);

        if (isOwner) {
          const { error: costErr } = await supabase
            .from('inventory_part_costs')
            .upsert(
              {
                part_id: editingPartId,
                garage_id: garageId,
                buying_price: Number.isNaN(buyNum) ? 0 : Math.max(0, buyNum),
                vendor_id: vendorId || null,
              },
              { onConflict: 'part_id' }
            );
          if (costErr) throw new Error(costErr.message);
        }
      }

      setPartModalOpen(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save part.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    setErrorMsg(null);

    const addNum = Number.parseInt(restockAddQty, 10);
    if (Number.isNaN(addNum) || addNum <= 0) {
      setErrorMsg('Enter a positive quantity to add.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('inventory_parts')
        .update({ stock_qty: restockTarget.stock_qty + addNum })
        .eq('id', restockTarget.id)
        .eq('garage_id', garageId);

      if (error) throw new Error(error.message);

      setRestockTarget(null);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to restock.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePart = async (part: WarehousePartBilling) => {
    if (!isOwner) return;
    if (!window.confirm(`Delete "${part.part_name}" from warehouse?`)) return;

    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('inventory_parts')
        .delete()
        .eq('id', part.id)
        .eq('garage_id', garageId);

      if (error) throw new Error(error.message);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete part.');
    } finally {
      setBusy(false);
    }
  };

  const openAddVendorModal = () => {
    setErrorMsg(null);
    setEditingVendorId(null);
    setVendorName('');
    setVendorPhone('');
    setVendorType('parts_supplier');
    setVendorPayable('0');
    setVendorModalOpen(true);
  };

  const openEditVendorModal = (v: VendorRecord) => {
    setErrorMsg(null);
    setEditingVendorId(v.id);
    setVendorName(v.name);
    setVendorPhone(v.phone ?? '');
    setVendorType(v.type);
    setVendorPayable(String(v.pending_payable));
    setVendorModalOpen(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setErrorMsg(null);

    const cleanName = vendorName.trim();
    const payableNum = Number.parseFloat(vendorPayable || '0');
    if (cleanName.length < 2) {
      setErrorMsg('Vendor name must be at least 2 characters.');
      return;
    }
    if (Number.isNaN(payableNum) || payableNum < 0) {
      setErrorMsg('Pending payable must be 0 or greater.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      if (!editingVendorId) {
        const { error } = await supabase.from('vendors').insert({
          garage_id: garageId,
          name: cleanName,
          phone: vendorPhone.trim() || null,
          type: vendorType,
          pending_payable: payableNum,
        });
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from('vendors')
          .update({
            name: cleanName,
            phone: vendorPhone.trim() || null,
            type: vendorType,
            pending_payable: payableNum,
          })
          .eq('id', editingVendorId)
          .eq('garage_id', garageId);
        if (error) throw new Error(error.message);
      }
      setVendorModalOpen(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save vendor.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordVendorPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !payVendorTarget) return;
    setErrorMsg(null);

    const amt = Number.parseFloat(vendorPayAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setErrorMsg('Enter a payment amount greater than 0.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const nextPayable = Math.max(0, payVendorTarget.pending_payable - amt);
      const { error } = await supabase
        .from('vendors')
        .update({ pending_payable: nextPayable })
        .eq('id', payVendorTarget.id)
        .eq('garage_id', garageId);

      if (error) throw new Error(error.message);

      setPayVendorTarget(null);
      setVendorPayAmount('');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to record vendor payment.'
      );
    } finally {
      setBusy(false);
    }
  };

  const lowStockCount = initialParts.filter(
    (p) => p.stock_qty <= p.low_stock_threshold
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t.navWarehouse}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {initialParts.length} parts &bull; {lowStockCount} {t.lowStockBadge}{' '}
            &bull; {initialWarranties.length} warranties
          </p>
        </div>

        {activeTab === 'stock' && (
          <Button type="button" onClick={openAddPartModal}>
            <Plus className="h-4 w-4" />
            <span>{t.addPartButton}</span>
          </Button>
        )}

        {activeTab === 'vendors' && isOwner && (
          <Button type="button" onClick={openAddVendorModal}>
            <Plus className="h-4 w-4" />
            <span>{t.addVendorButton}</span>
          </Button>
        )}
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

      {/* 3-Tab Switcher */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={cn(
            'inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'stock'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <Package className="h-4 w-4" />
          <span>{t.warehouseTabStock}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('warranties')}
          className={cn(
            'inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'warranties'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{t.warehouseTabWarranties}</span>
        </button>

        {isOwner && (
          <button
            type="button"
            onClick={() => setActiveTab('vendors')}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
              activeTab === 'vendors'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            <Building2 className="h-4 w-4" />
            <span>{t.warehouseTabVendors}</span>
          </button>
        )}
      </div>

      {/* TAB 1: SPARE PARTS STOCK */}
      {activeTab === 'stock' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Search part name..."
                className="pl-10"
              />
            </div>

            <div className="inline-flex max-w-full overflow-x-auto shrink-0 items-center rounded-xl border border-border bg-muted p-1">
              {(
                [
                  { key: 'ALL', label: t.filterAll },
                  { key: '2W', label: '2W' },
                  { key: '4W', label: '4W' },
                  { key: 'LOW', label: t.lowStockBadge },
                ] as { key: StockFilter; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStockFilter(pill.key)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                    stockFilter === pill.key
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredParts.map((part) => {
              const isLow = part.stock_qty <= part.low_stock_threshold;
              const ownerPart =
                isOwner && 'buying_price' in part
                  ? (part as WarehousePartOwner)
                  : null;
              const marginRs = ownerPart
                ? ownerPart.selling_price - ownerPart.buying_price
                : 0;
              const marginPct =
                ownerPart && ownerPart.selling_price > 0
                  ? Math.round((marginRs / ownerPart.selling_price) * 100)
                  : 0;

              return (
                <Card
                  key={part.id}
                  className={cn(isLow && 'border-rose-500/40')}
                >
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {part.part_name}
                        </p>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant="outline">{part.category}</Badge>
                          {isLow && (
                            <Badge variant="rose">
                              <AlertTriangle className="h-3 w-3" />
                              {t.lowStockBadge}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="font-semibold text-foreground">
                          Qty: {part.stock_qty}
                        </span>
                        <span className="font-bold text-foreground">
                          {t.sellingPriceLabel}: {formatINR(part.selling_price)}
                        </span>
                        {ownerPart && (
                          <>
                            <span className="text-muted-foreground">
                              {t.buyingPriceLabel}:{' '}
                              {formatINR(ownerPart.buying_price)}
                            </span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {t.marginLabel}: {formatINR(marginRs)} ({marginPct}
                              %)
                            </span>
                          </>
                        )}
                      </div>

                      {ownerPart?.vendor_name && (
                        <p className="text-[11px] text-muted-foreground">
                          Vendor: {ownerPart.vendor_name}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 border-t border-border pt-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setErrorMsg(null);
                          setRestockAddQty('5');
                          setRestockTarget(part);
                        }}
                      >
                        <PackagePlus className="h-3.5 w-3.5 text-primary" />
                        <span>{t.restockButton}</span>
                      </Button>

                      {isOwner && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => openEditPartModal(part)}
                            aria-label="Edit part"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={busy}
                            onClick={() => void handleDeletePart(part)}
                            aria-label="Delete part"
                            className="text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVE WARRANTIES VAULT */}
      {activeTab === 'warranties' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={warrantySearch}
              onChange={(e) => setWarrantySearch(e.target.value)}
              placeholder="Search reg number, customer phone, part, or serial..."
              className="pl-10"
            />
          </div>

          {filteredWarranties.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No warranties recorded yet. Attach a warranty to any part row
                while generating a bill.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWarranties.map((w) => {
                const status = getWarrantyStatus(w.expiry_date);
                return (
                  <Card key={w.id}>
                    <CardContent className="flex gap-3 p-4">
                      {w.warranty_card_photo_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhoto(w.warranty_card_photo_url)
                          }
                          className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={w.warranty_card_photo_url}
                            alt={w.part_name}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-bold text-foreground">
                            {w.part_name}
                          </p>
                          <Badge
                            variant={
                              status === 'active'
                                ? 'emerald'
                                : status === 'expiring'
                                  ? 'amber'
                                  : 'rose'
                            }
                          >
                            {status === 'active'
                              ? t.warrantyActive
                              : status === 'expiring'
                                ? t.warrantyExpiringSoon
                                : t.warrantyExpired}
                          </Badge>
                        </div>

                        <p className="font-mono text-xs font-semibold text-foreground">
                          {w.vehicle?.reg_number ??
                            `Walk-in • ${w.customer?.name ?? 'Customer'}`}
                        </p>
                        {w.serial_number && (
                          <p className="text-[11px] text-muted-foreground">
                            S/N: {w.serial_number}
                          </p>
                        )}
                        <p className="text-[11px] text-muted-foreground">
                          {w.start_date ?? '—'} &rarr; {w.expiry_date ?? '—'}
                        </p>
                        {w.vendor_name && (
                          <p className="text-[11px] text-muted-foreground">
                            Vendor: {w.vendor_name}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VENDOR KHATA (OWNER ONLY) */}
      {activeTab === 'vendors' && isOwner && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vendorsList.length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-3">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No parts suppliers or sublet partners added yet.
              </CardContent>
            </Card>
          ) : (
            vendorsList.map((v) => (
              <Card key={v.id}>
                <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-foreground">
                        {v.name}
                      </p>
                      <Badge variant="secondary">
                        {v.type === 'parts_supplier' ? 'Parts' : 'Sublet'}
                      </Badge>
                    </div>
                    {v.phone && (
                      <p className="text-xs text-muted-foreground">{v.phone}</p>
                    )}
                    <p className="text-sm font-extrabold text-foreground">
                      Payable: {formatINR(v.pending_payable)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 border-t border-border pt-2.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setErrorMsg(null);
                        setVendorPayAmount(
                          v.pending_payable > 0 ? String(v.pending_payable) : ''
                        );
                        setPayVendorTarget(v);
                      }}
                    >
                      <IndianRupee className="h-3.5 w-3.5 text-primary" />
                      <span>{t.recordVendorPayment}</span>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      onClick={() => openEditVendorModal(v)}
                      aria-label="Edit vendor"
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Add / Edit Part Modal */}
      <SheetModal
        open={partModalOpen}
        onOpenChange={setPartModalOpen}
        title={editingPartId ? 'Edit Spare Part' : t.addPartButton}
        position="center"
      >
        <form onSubmit={handleSavePart} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="wh-part-name">Part Name *</Label>
            <Input
              id="wh-part-name"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder="e.g. Castrol Activ 4T 1L"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wh-part-cat">Category</Label>
              <select
                id="wh-part-cat"
                value={partCategory}
                onChange={(e) =>
                  setPartCategory(e.target.value as '2W' | '4W' | 'both')
                }
                className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                <option value="2W">2W</option>
                <option value="4W">4W</option>
                <option value="both">Both (2W & 4W)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wh-sell-price">{t.sellingPriceLabel} (₹) *</Label>
              <Input
                id="wh-sell-price"
                type="number"
                min={0}
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wh-stock-qty">Stock Qty *</Label>
              <Input
                id="wh-stock-qty"
                type="number"
                min={0}
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wh-low-thresh">Low Stock Alert At</Label>
              <Input
                id="wh-low-thresh"
                type="number"
                min={0}
                value={lowThreshold}
                onChange={(e) => setLowThreshold(e.target.value)}
              />
            </div>
          </div>

          {isOwner && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wh-buy-price">{t.buyingPriceLabel} (₹)</Label>
                <Input
                  id="wh-buy-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={buyingPrice}
                  onChange={(e) => setBuyingPrice(e.target.value)}
                  placeholder="0"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wh-vendor">Supplier Vendor</Label>
                <select
                  id="wh-vendor"
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                >
                  <option value="">None</option>
                  {vendorsList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPartModalOpen(false)}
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

      {/* Restock Modal */}
      <SheetModal
        open={Boolean(restockTarget)}
        onOpenChange={(open) => {
          if (!open) setRestockTarget(null);
        }}
        title={t.restockButton}
        subtitle={restockTarget?.part_name}
        position="center"
      >
        <form onSubmit={handleQuickRestock} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="restock-add-qty">Add Quantity</Label>
            <Input
              id="restock-add-qty"
              type="number"
              min={1}
              value={restockAddQty}
              onChange={(e) => setRestockAddQty(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRestockTarget(null)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.restockButton}</span>
            </Button>
          </div>
        </form>
      </SheetModal>

      {/* Add / Edit Vendor Modal (Owner only) */}
      {isOwner && (
        <SheetModal
          open={vendorModalOpen}
          onOpenChange={setVendorModalOpen}
          title={editingVendorId ? 'Edit Vendor' : t.addVendorButton}
          position="center"
        >
          <form onSubmit={handleSaveVendor} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="vendor-name">Vendor Name *</Label>
              <Input
                id="vendor-name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vendor-phone">Phone</Label>
                <Input
                  id="vendor-phone"
                  type="tel"
                  value={vendorPhone}
                  onChange={(e) => setVendorPhone(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor-type">Type</Label>
                <select
                  id="vendor-type"
                  value={vendorType}
                  onChange={(e) =>
                    setVendorType(
                      e.target.value as 'parts_supplier' | 'sublet_partner'
                    )
                  }
                  className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                >
                  <option value="parts_supplier">Parts Supplier</option>
                  <option value="sublet_partner">Sublet Partner</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vendor-payable">Pending Payable (₹)</Label>
              <Input
                id="vendor-payable"
                type="number"
                min={0}
                step="0.01"
                value={vendorPayable}
                onChange={(e) => setVendorPayable(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVendorModalOpen(false)}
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
      )}

      {/* Pay Vendor Modal (Owner only) */}
      {isOwner && (
        <SheetModal
          open={Boolean(payVendorTarget)}
          onOpenChange={(open) => {
            if (!open) setPayVendorTarget(null);
          }}
          title={t.recordVendorPayment}
          subtitle={payVendorTarget?.name}
          position="center"
        >
          <form onSubmit={handleRecordVendorPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vendor-pay-amt">Amount Paid (₹)</Label>
              <Input
                id="vendor-pay-amt"
                type="number"
                min={1}
                step="0.01"
                value={vendorPayAmount}
                onChange={(e) => setVendorPayAmount(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayVendorTarget(null)}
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
      )}

      {/* Warranty Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxPhoto}
            alt="Warranty card"
            className="max-h-[85vh] w-auto rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
