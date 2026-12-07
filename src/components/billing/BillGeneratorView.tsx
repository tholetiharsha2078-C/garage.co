'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '@/lib/i18n';
import type {
  Garage,
  InventoryPartOption,
  JobItemType,
  PaymentMode,
  StaffRole,
  VehicleType,
} from '@/types/database';
import {
  addMonthsToDate,
  getIstTodayDateString,
  validateMediaFile,
} from '@/lib/workshop';
import { cn, formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export interface BillLineDraft {
  draftId: string;
  item_type: JobItemType;
  part_id: string | null;
  description: string;
  qty: number;
  unit_price: number;
  is_customer_provided: boolean;
  gst_rate: number;
  warranty?: {
    enabled: boolean;
    period: '6m' | '1y' | '2y' | 'custom';
    serial_number: string;
    vendor_name: string;
    start_date: string;
    expiry_date: string;
    photo_url: string;
    uploading?: boolean;
  };
}

export interface BillCustomerOption {
  id: string;
  name: string;
  phone: string;
}

export interface BillVehicleOption {
  id: string;
  customer_id: string;
  reg_number: string;
  type: VehicleType;
  brand_model: string;
}

interface BillGeneratorViewProps {
  garage: Garage;
  role: StaffRole;
  jobContext?: {
    jobCardId: string;
    customer: BillCustomerOption | null;
    vehicle: BillVehicleOption | null;
  } | null;
  initialLines: BillLineDraft[];
  initialParts: InventoryPartOption[];
  customers: BillCustomerOption[];
  vehicles: BillVehicleOption[];
}

export function BillGeneratorView({
  garage,
  role,
  jobContext,
  initialLines,
  initialParts,
  customers,
  vehicles,
}: BillGeneratorViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const isOwner = role === 'owner';
  const istToday = React.useMemo(() => getIstTodayDateString(), []);

  const [lines, setLines] = React.useState<BillLineDraft[]>(initialLines);
  const [parts, setParts] = React.useState<InventoryPartOption[]>(initialParts);

  // Customer / Vehicle selection (Quick Bill vs Job Card)
  const [selectedCustomerId, setSelectedCustomerId] = React.useState(
    jobContext?.customer?.id ?? ''
  );
  const [selectedVehicleId, setSelectedVehicleId] = React.useState(
    jobContext?.vehicle?.id ?? ''
  );
  const [walkinOpen, setWalkinOpen] = React.useState(false);
  const [walkinName, setWalkinName] = React.useState('');
  const [walkinPhone, setWalkinPhone] = React.useState('');
  const [walkinSaving, setWalkinSaving] = React.useState(false);
  const [customerList, setCustomerList] =
    React.useState<BillCustomerOption[]>(customers);

  // Add Part / Add on the Fly / Labor state
  const [partSearch, setPartSearch] = React.useState('');
  const [flyOpen, setFlyOpen] = React.useState(false);
  const [flyName, setFlyName] = React.useState('');
  const [flyCat, setFlyCat] = React.useState<'2W' | '4W' | 'both'>('2W');
  const [flySell, setFlySell] = React.useState('');
  const [flyBuy, setFlyBuy] = React.useState('');
  const [flyStock, setFlyStock] = React.useState('1');
  const [flyBusy, setFlyBusy] = React.useState(false);

  const [laborMode, setLaborMode] = React.useState<'labor' | 'sublet'>('labor');
  const [laborDesc, setLaborDesc] = React.useState('');
  const [laborPrice, setLaborPrice] = React.useState('');
  const [laborQty, setLaborQty] = React.useState('1');

  // GST, Discount & Payment
  const [isGstBill, setIsGstBill] = React.useState(
    Boolean(garage.gst_number)
  );
  const [discountInput, setDiscountInput] = React.useState('0');
  const [paymentMode, setPaymentMode] = React.useState<PaymentMode>('upi');
  const [paidInput, setPaidInput] = React.useState('');
  const [paidTouched, setPaidTouched] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const totals = React.useMemo(() => {
    let partsTotal = 0;
    let laborTotal = 0;
    let taxAmount = 0;

    for (const line of lines) {
      const effectivePrice = line.is_customer_provided ? 0 : line.unit_price;
      const sub = Math.round(line.qty * effectivePrice * 100) / 100;
      const tax =
        isGstBill && !line.is_customer_provided
          ? Math.round(sub * (line.gst_rate / 100) * 100) / 100
          : 0;

      if (line.item_type === 'part') partsTotal += sub;
      else laborTotal += sub;
      taxAmount += tax;
    }

    const subtotal = partsTotal + laborTotal;
    const rawDiscount = Math.max(0, Number.parseFloat(discountInput || '0') || 0);
    const grandTotal = Math.max(subtotal + taxAmount - rawDiscount, 0);

    return {
      partsTotal,
      laborTotal,
      taxAmount,
      subtotal,
      discountAmount: rawDiscount,
      grandTotal,
    };
  }, [discountInput, isGstBill, lines]);

  const effectivePaidAmount = React.useMemo(() => {
    if (paymentMode === 'khata' && !paidTouched) return 0;
    if (!paidTouched) return totals.grandTotal;
    return Math.max(0, Number.parseFloat(paidInput || '0') || 0);
  }, [paidInput, paidTouched, paymentMode, totals.grandTotal]);

  const balanceToKhata = Math.max(totals.grandTotal - effectivePaidAmount, 0);
  const maxBillingDiscount = Math.round(totals.subtotal * 0.05 * 100) / 100;

  const filteredParts = React.useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    const list = q
      ? parts.filter((p) => p.part_name.toLowerCase().includes(q))
      : parts;
    return list.slice(0, 20);
  }, [partSearch, parts]);

  const customerVehicles = React.useMemo(() => {
    if (!selectedCustomerId) return vehicles;
    return vehicles.filter((v) => v.customer_id === selectedCustomerId);
  }, [selectedCustomerId, vehicles]);

  const addPartLine = (part: InventoryPartOption) => {
    setLines((prev) => [
      ...prev,
      {
        draftId: crypto.randomUUID(),
        item_type: 'part',
        part_id: part.id,
        description: part.part_name,
        qty: 1,
        unit_price: part.selling_price,
        is_customer_provided: false,
        gst_rate: 18,
      },
    ]);
  };

  const handleAddPartOnTheFly = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = flyName.trim();
    const sellNum = Number.parseFloat(flySell || '0');
    const buyNum = Number.parseFloat(flyBuy || '0');
    const stockNum = Number.parseInt(flyStock || '1', 10);

    if (cleanName.length < 2) {
      setErrorMsg('Part name must be at least 2 characters.');
      return;
    }
    if (Number.isNaN(sellNum) || sellNum < 0) {
      setErrorMsg('Enter a valid selling price.');
      return;
    }

    setFlyBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('add_part_on_the_fly', {
        p_part_name: cleanName,
        p_category: flyCat,
        p_selling_price: sellNum,
        p_stock_qty: Number.isNaN(stockNum) ? 1 : Math.max(0, stockNum),
        p_low_stock_threshold: 5,
        p_buying_price: isOwner ? (Number.isNaN(buyNum) ? 0 : buyNum) : null,
        p_vendor_id: null,
      });

      if (error || !data) {
        throw new Error(error?.message ?? 'Failed to add part.');
      }

      const newPart: InventoryPartOption = {
        id: data.id,
        part_name: data.part_name,
        category: data.category,
        selling_price: Number(data.selling_price ?? 0),
        stock_qty: Number(data.stock_qty ?? 0),
      };

      setParts((prev) => [newPart, ...prev]);
      addPartLine(newPart);
      setFlyName('');
      setFlySell('');
      setFlyBuy('');
      setFlyStock('1');
      setFlyOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to add part on the fly.'
      );
    } finally {
      setFlyBusy(false);
    }
  };

  const handleAddLaborOrSublet = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanDesc = laborDesc.trim();
    const priceNum = Number.parseFloat(laborPrice || '0');
    const qtyNum = Number.parseFloat(laborQty || '1');

    if (cleanDesc.length < 2) {
      setErrorMsg('Please enter a description.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setErrorMsg('Enter a valid price.');
      return;
    }
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setErrorMsg('Quantity must be greater than 0.');
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        draftId: crypto.randomUUID(),
        item_type: laborMode,
        part_id: null,
        description: cleanDesc,
        qty: qtyNum,
        unit_price: priceNum,
        is_customer_provided: false,
        gst_rate: 18,
      },
    ]);

    setLaborDesc('');
    setLaborPrice('');
    setLaborQty('1');
  };

  const updateLine = (
    draftId: string,
    updater: (prev: BillLineDraft) => BillLineDraft
  ) => {
    setLines((prev) =>
      prev.map((line) => (line.draftId === draftId ? updater(line) : line))
    );
  };

  const toggleWarranty = (line: BillLineDraft) => {
    updateLine(line.draftId, (prev) => {
      if (prev.warranty?.enabled) {
        return {
          ...prev,
          warranty: { ...prev.warranty, enabled: false },
        };
      }
      return {
        ...prev,
        warranty: prev.warranty
          ? { ...prev.warranty, enabled: true }
          : {
              enabled: true,
              period: '1y',
              serial_number: '',
              vendor_name: '',
              start_date: istToday,
              expiry_date: addMonthsToDate(istToday, 12),
              photo_url: '',
            },
      };
    });
  };

  const handleWarrantyPhotoUpload = async (
    draftId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    const err = validateMediaFile(file);
    if (err) {
      setErrorMsg(err);
      return;
    }

    updateLine(draftId, (prev) =>
      prev.warranty
        ? { ...prev, warranty: { ...prev.warranty, uploading: true } }
        : prev
    );

    try {
      const supabase = createClient();
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${garage.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('warranty-cards')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || undefined,
        });
      if (uploadErr) throw new Error(uploadErr.message);

      const { data } = supabase.storage
        .from('warranty-cards')
        .getPublicUrl(path);

      updateLine(draftId, (prev) =>
        prev.warranty
          ? {
              ...prev,
              warranty: {
                ...prev.warranty,
                photo_url: data.publicUrl,
                uploading: false,
              },
            }
          : prev
      );
    } catch (uploadError) {
      setErrorMsg(
        uploadError instanceof Error
          ? uploadError.message
          : 'Failed to upload warranty card photo.'
      );
      updateLine(draftId, (prev) =>
        prev.warranty
          ? { ...prev, warranty: { ...prev.warranty, uploading: false } }
          : prev
      );
    }
  };

  const handleSaveWalkinCustomer = async () => {
    const cleanName = walkinName.trim();
    const cleanPhone = walkinPhone.trim();
    if (cleanName.length < 2 || cleanPhone.length < 8) {
      setErrorMsg('Enter valid customer name and phone.');
      return;
    }

    setErrorMsg(null);
    setWalkinSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('customers')
        .upsert(
          { garage_id: garage.id, name: cleanName, phone: cleanPhone },
          { onConflict: 'garage_id,phone' }
        )
        .select('id, name, phone')
        .single();

      if (error || !data) {
        setErrorMsg(error?.message ?? 'Failed to add customer.');
        return;
      }

      setCustomerList((prev) => {
        const exists = prev.some((c) => c.id === data.id);
        return exists ? prev : [data, ...prev];
      });
      setSelectedCustomerId(data.id);
      setWalkinName('');
      setWalkinPhone('');
      setWalkinOpen(false);
    } finally {
      setWalkinSaving(false);
    }
  };

  const handleFinalizeInvoice = async () => {
    setErrorMsg(null);

    if (lines.length === 0) {
      setErrorMsg('Add at least one part or labor item before finalizing.');
      return;
    }

    if (totals.discountAmount > totals.subtotal) {
      setErrorMsg('Discount cannot exceed pre-tax subtotal.');
      return;
    }

    if (!isOwner && totals.discountAmount > maxBillingDiscount) {
      setErrorMsg(t.billingDiscountCapHint);
      return;
    }

    if (effectivePaidAmount > totals.grandTotal) {
      setErrorMsg('Paid amount cannot exceed grand total.');
      return;
    }

    if (balanceToKhata > 0 && !selectedCustomerId) {
      setErrorMsg('Please select or add a customer for Khata / partial payment.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      const itemsPayload = lines.map((line) => ({
        item_type: line.item_type,
        part_id: line.part_id,
        description: line.description,
        qty: line.qty,
        unit_price: line.is_customer_provided ? 0 : line.unit_price,
        is_customer_provided: line.is_customer_provided,
        gst_rate: isGstBill && !line.is_customer_provided ? line.gst_rate : 0,
      }));

      const warrantiesPayload = lines
        .filter((l) => l.item_type === 'part' && l.warranty?.enabled)
        .map((l) => ({
          part_name: l.description,
          serial_number: l.warranty?.serial_number ?? '',
          warranty_card_photo_url: l.warranty?.photo_url ?? '',
          start_date: l.warranty?.start_date ?? istToday,
          expiry_date: l.warranty?.expiry_date ?? '',
          vendor_name: l.warranty?.vendor_name ?? '',
        }));

      const { data, error } = await supabase.rpc('finalize_invoice', {
        p_job_card_id: jobContext?.jobCardId ?? null,
        p_customer_id: selectedCustomerId || null,
        p_vehicle_id: selectedVehicleId || null,
        p_is_gst_bill: isGstBill,
        p_discount_amount: totals.discountAmount,
        p_paid_amount: effectivePaidAmount,
        p_payment_mode: paymentMode,
        p_items: itemsPayload,
        p_warranties: warrantiesPayload,
      });

      if (error || !data?.invoice_id) {
        throw new Error(error?.message ?? 'Failed to finalize invoice.');
      }

      router.replace(`/dashboard/billing/${data.invoice_id}`);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to finalize invoice.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={
              jobContext
                ? `/dashboard/jobs/${jobContext.jobCardId}`
                : '/dashboard/billing'
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{jobContext ? 'Back to Job Card' : t.navBilling}</span>
          </Link>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
            {jobContext ? t.generateBillButton : t.newQuickBillButton}
          </h2>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-2.5">
          <div>
            <p className="text-xs font-bold text-foreground">
              {isGstBill ? t.gstInvoiceLabel : t.cashMemoLabel}
            </p>
            {garage.gst_number && (
              <p className="font-mono text-[11px] text-muted-foreground">
                GSTIN: {garage.gst_number}
              </p>
            )}
          </div>
          <Switch
            checked={isGstBill}
            onCheckedChange={setIsGstBill}
            aria-label={t.gstBillToggle}
          />
        </div>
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

      {/* Customer & Vehicle Card */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          {jobContext ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  Linked Job Card
                </p>
                <p className="text-base font-bold text-foreground">
                  {jobContext.customer?.name ?? 'Customer'} &bull;{' '}
                  {jobContext.customer?.phone}
                </p>
                {jobContext.vehicle && (
                  <p className="font-mono text-xs text-muted-foreground">
                    {jobContext.vehicle.reg_number} —{' '}
                    {jobContext.vehicle.brand_model} ({jobContext.vehicle.type})
                  </p>
                )}
              </div>
              <Badge variant="emerald">Auto-loaded from Job Card</Badge>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="qb-customer">Customer</Label>
                    <button
                      type="button"
                      onClick={() => setWalkinOpen((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Quick Add Customer</span>
                    </button>
                  </div>
                  <select
                    id="qb-customer"
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      setSelectedVehicleId('');
                    }}
                    className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="">Walk-in Customer (Cash/UPI/Card)</option>
                    {customerList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qb-vehicle">Vehicle ({t.optional})</Label>
                  <select
                    id="qb-vehicle"
                    value={selectedVehicleId}
                    onChange={(e) => setSelectedVehicleId(e.target.value)}
                    className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="">No specific vehicle</option>
                    {customerVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.reg_number} — {v.brand_model}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {walkinOpen && (
                <div className="grid gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-3">
                  <Input
                    value={walkinName}
                    onChange={(e) => setWalkinName(e.target.value)}
                    placeholder="Customer Name"
                  />
                  <Input
                    value={walkinPhone}
                    onChange={(e) => setWalkinPhone(e.target.value)}
                    placeholder="Mobile Number"
                    type="tel"
                  />
                  <Button
                    type="button"
                    disabled={walkinSaving}
                    onClick={() => void handleSaveWalkinCustomer()}
                  >
                    {walkinSaving && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>Save Customer</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left: Item Pickers */}
        <div className="space-y-5 lg:col-span-2">
          {/* Warehouse Parts Picker + Add Part on the Fly */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-bold">
                {t.addPartTab}
              </CardTitle>
              <button
                type="button"
                onClick={() => setFlyOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.addPartOnTheFly}</span>
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              {flyOpen && (
                <form
                  onSubmit={handleAddPartOnTheFly}
                  className="space-y-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3"
                >
                  <Input
                    value={flyName}
                    onChange={(e) => setFlyName(e.target.value)}
                    placeholder="New part name"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={flyCat}
                      onChange={(e) =>
                        setFlyCat(e.target.value as '2W' | '4W' | 'both')
                      }
                      className="flex h-10 rounded-xl border border-border bg-background px-2.5 text-xs"
                    >
                      <option value="2W">2W</option>
                      <option value="4W">4W</option>
                      <option value="both">Both</option>
                    </select>
                    <Input
                      type="number"
                      min={0}
                      value={flyStock}
                      onChange={(e) => setFlyStock(e.target.value)}
                      placeholder="Initial stock"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={flySell}
                      onChange={(e) => setFlySell(e.target.value)}
                      placeholder="Selling ₹ *"
                      required
                    />
                    {isOwner && (
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={flyBuy}
                        onChange={(e) => setFlyBuy(e.target.value)}
                        placeholder="Buying ₹"
                      />
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    disabled={flyBusy}
                  >
                    {flyBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save & Add to Bill</span>
                  </Button>
                </form>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  placeholder="Search warehouse parts..."
                  className="pl-9"
                />
              </div>

              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-border p-1.5">
                {filteredParts.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => addPartLine(part)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-muted cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {part.part_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {part.category} &bull; {part.stock_qty} {t.inStockLabel}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-primary">
                      + {formatINR(part.selling_price)}
                    </span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Add Labor / Sublet */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-bold">
                <Wrench className="h-4 w-4 text-primary" />
                <span>{t.addLaborTab}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddLaborOrSublet} className="space-y-2.5">
                {garage.enabled_modules.sublet && (
                  <div className="grid grid-cols-2 gap-2">
                    {(['labor', 'sublet'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLaborMode(m)}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-bold capitalize cursor-pointer',
                          laborMode === m
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground'
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}

                <Input
                  value={laborDesc}
                  onChange={(e) => setLaborDesc(e.target.value)}
                  placeholder={
                    laborMode === 'labor'
                      ? 'e.g. Full Periodic Service'
                      : 'e.g. Lathe / Painting Work'
                  }
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={laborPrice}
                    onChange={(e) => setLaborPrice(e.target.value)}
                    placeholder="Price ₹"
                    required
                  />
                  <Input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={laborQty}
                    onChange={(e) => setLaborQty(e.target.value)}
                    placeholder="Qty"
                    required
                  />
                </div>
                <Button type="submit" variant="outline" className="w-full">
                  <Plus className="h-4 w-4" />
                  <span>
                    {laborMode === 'labor' ? t.addLaborTab : t.addSubletTab}
                  </span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right: Invoice Lines, Warranties, Totals & Payment */}
        <div className="space-y-5 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Bill Line Items ({lines.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {lines.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                  Pick parts or add labor on the left to build this invoice.
                </div>
              ) : (
                lines.map((line) => {
                  const effPrice = line.is_customer_provided
                    ? 0
                    : line.unit_price;
                  const lineSub = line.qty * effPrice;
                  const lineTax =
                    isGstBill && !line.is_customer_provided
                      ? (lineSub * line.gst_rate) / 100
                      : 0;
                  const warrantyOn = Boolean(line.warranty?.enabled);

                  return (
                    <div
                      key={line.draftId}
                      className="space-y-3 rounded-2xl border border-border bg-background p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="uppercase">
                              {line.item_type}
                            </Badge>
                            {warrantyOn && (
                              <Badge variant="emerald">Warranty Attached</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-bold text-foreground">
                            {line.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {line.item_type === 'part' && (
                            <Button
                              type="button"
                              size="sm"
                              variant={warrantyOn ? 'default' : 'outline'}
                              onClick={() => toggleWarranty(line)}
                              title={t.attachWarranty}
                            >
                              <Shield className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">
                                {t.attachWarranty}
                              </span>
                            </Button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) =>
                                prev.filter((l) => l.draftId !== line.draftId)
                              )
                            }
                            aria-label="Remove item"
                            className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-border bg-card">
                            <button
                              type="button"
                              onClick={() =>
                                updateLine(line.draftId, (p) => ({
                                  ...p,
                                  qty: Math.max(0.5, p.qty - 1),
                                }))
                              }
                              className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-8 text-center font-bold">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateLine(line.draftId, (p) => ({
                                  ...p,
                                  qty: p.qty + 1,
                                }))
                              }
                              className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <Input
                            type="number"
                            min={0}
                            step="1"
                            disabled={line.is_customer_provided}
                            value={line.is_customer_provided ? 0 : line.unit_price}
                            onChange={(e) => {
                              const val = Number.parseFloat(e.target.value || '0');
                              updateLine(line.draftId, (p) => ({
                                ...p,
                                unit_price: Number.isNaN(val) ? 0 : Math.max(0, val),
                              }));
                            }}
                            className="h-8 w-24 text-xs"
                          />

                          {isGstBill && !line.is_customer_provided && (
                            <select
                              value={line.gst_rate}
                              onChange={(e) => {
                                const rate = Number.parseFloat(e.target.value);
                                updateLine(line.draftId, (p) => ({
                                  ...p,
                                  gst_rate: rate,
                                }));
                              }}
                              className="h-8 rounded-lg border border-border bg-card px-2 text-xs"
                            >
                              <option value={0}>0% GST</option>
                              <option value={5}>5% GST</option>
                              <option value={12}>12% GST</option>
                              <option value={18}>18% GST</option>
                              <option value={28}>28% GST</option>
                            </select>
                          )}
                        </div>

                        <span className="text-sm font-extrabold text-foreground">
                          {formatINR(lineSub + lineTax)}
                        </span>
                      </div>

                      {line.item_type === 'part' && (
                        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={line.is_customer_provided}
                            onChange={(e) =>
                              updateLine(line.draftId, (p) => ({
                                ...p,
                                is_customer_provided: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span>{t.customerProvidedPart}</span>
                        </label>
                      )}

                      {/* Expandable Warranty Form */}
                      {warrantyOn && line.warranty && (
                        <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(
                              [
                                { key: '6m', label: '6 Months', months: 6 },
                                { key: '1y', label: '1 Year', months: 12 },
                                { key: '2y', label: '2 Years', months: 24 },
                                { key: 'custom', label: 'Custom', months: 0 },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() =>
                                  updateLine(line.draftId, (p) =>
                                    p.warranty
                                      ? {
                                          ...p,
                                          warranty: {
                                            ...p.warranty,
                                            period: opt.key,
                                            expiry_date:
                                              opt.months > 0
                                                ? addMonthsToDate(
                                                    p.warranty.start_date,
                                                    opt.months
                                                  )
                                                : p.warranty.expiry_date,
                                          },
                                        }
                                      : p
                                  )
                                }
                                className={cn(
                                  'rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer',
                                  line.warranty?.period === opt.key
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-border bg-card text-foreground'
                                )}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          <div className="grid gap-2 sm:grid-cols-3">
                            <Input
                              value={line.warranty.serial_number}
                              onChange={(e) =>
                                updateLine(line.draftId, (p) =>
                                  p.warranty
                                    ? {
                                        ...p,
                                        warranty: {
                                          ...p.warranty,
                                          serial_number: e.target.value,
                                        },
                                      }
                                    : p
                                )
                              }
                              placeholder="Serial Number"
                              className="h-9 text-xs"
                            />
                            <Input
                              value={line.warranty.vendor_name}
                              onChange={(e) =>
                                updateLine(line.draftId, (p) =>
                                  p.warranty
                                    ? {
                                        ...p,
                                        warranty: {
                                          ...p.warranty,
                                          vendor_name: e.target.value,
                                        },
                                      }
                                    : p
                                )
                              }
                              placeholder="Vendor / Brand"
                              className="h-9 text-xs"
                            />
                            <Input
                              type="date"
                              value={line.warranty.expiry_date}
                              onChange={(e) =>
                                updateLine(line.draftId, (p) =>
                                  p.warranty
                                    ? {
                                        ...p,
                                        warranty: {
                                          ...p.warranty,
                                          period: 'custom',
                                          expiry_date: e.target.value,
                                        },
                                      }
                                    : p
                                )
                              }
                              className="h-9 text-xs"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold cursor-pointer hover:bg-muted">
                              {line.warranty.uploading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Camera className="h-3.5 w-3.5 text-primary" />
                              )}
                              <span>Warranty Card Photo</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  void handleWarrantyPhotoUpload(
                                    line.draftId,
                                    e.target.files?.[0]
                                  );
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {line.warranty.photo_url && (
                              <span className="text-[11px] font-semibold text-emerald-600">
                                Uploaded
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Totals, Discount & Payment Box */}
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t.partsSubtotal}</span>
                  <span>{formatINR(totals.partsTotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t.laborSubtotal}</span>
                  <span>{formatINR(totals.laborTotal)}</span>
                </div>
                {isGstBill && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>GST Tax</span>
                    <span>{formatINR(totals.taxAmount)}</span>
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="bill-discount">{t.discountLabel}</Label>
                  <Input
                    id="bill-discount"
                    type="number"
                    min={0}
                    step="1"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                  />
                  {!isOwner && (
                    <p className="text-[11px] text-muted-foreground">
                      {t.billingDiscountCapHint} (Max {formatINR(maxBillingDiscount)})
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="bill-paid">{t.paidAmountLabel}</Label>
                  <Input
                    id="bill-paid"
                    type="number"
                    min={0}
                    step="1"
                    value={paidTouched ? paidInput : String(effectivePaidAmount)}
                    onChange={(e) => {
                      setPaidTouched(true);
                      setPaidInput(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{t.paymentModeLabel}</Label>
                <div className="grid grid-cols-4 gap-2">
                  {(['upi', 'cash', 'card', 'khata'] as PaymentMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setPaymentMode(mode);
                          if (mode === 'khata') {
                            setPaidTouched(true);
                            setPaidInput('0');
                          } else {
                            setPaidTouched(false);
                          }
                        }}
                        className={cn(
                          'h-10 rounded-xl border text-xs font-bold uppercase cursor-pointer',
                          paymentMode === mode
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-border bg-muted/40 p-4">
                <div className="flex justify-between text-lg font-extrabold text-foreground">
                  <span>Grand Total</span>
                  <span>{formatINR(totals.grandTotal)}</span>
                </div>
                {balanceToKhata > 0 && (
                  <div className="flex justify-between text-xs font-bold text-primary">
                    <span>{t.balanceToKhataLabel}</span>
                    <span>{formatINR(balanceToKhata)}</span>
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={
                  submitting ||
                  lines.length === 0 ||
                  lines.some((l) => Boolean(l.warranty?.uploading))
                }
                onClick={() => void handleFinalizeInvoice()}
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                <span>{t.finalizeInvoiceButton}</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
