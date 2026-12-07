'use client';

import * as React from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  MessageCircle,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type {
  Garage,
  InvoiceItemRecord,
  InvoiceRecord,
  WarrantyRecord,
} from '@/types/database';
import { cleanIndianPhoneForWhatsApp } from '@/lib/workshop';
import { downloadInvoicePdf } from '@/lib/pdf-invoice';
import { formatINR } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface InvoiceOutputViewProps {
  garage: Garage;
  invoice: InvoiceRecord;
  items: InvoiceItemRecord[];
  warranties: WarrantyRecord[];
  autoPrintThermal?: boolean;
}

export function InvoiceOutputView({
  garage,
  invoice,
  items,
  warranties,
  autoPrintThermal = false,
}: InvoiceOutputViewProps) {
  const { t } = useI18n();
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);

  const balanceDue = Math.max(invoice.grand_total - invoice.paid_amount, 0);
  const showUpiQr =
    Boolean(garage.upi_id) && (balanceDue > 0 || invoice.paid_amount === 0);
  const qrAmount = balanceDue > 0 ? balanceDue : invoice.grand_total;

  React.useEffect(() => {
    if (!showUpiQr || !garage.upi_id) return;
    let active = true;

    const upiUri = `upi://pay?pa=${garage.upi_id}&pn=${encodeURIComponent(
      garage.name
    )}&am=${qrAmount}&cu=INR&tn=${invoice.invoice_number}`;

    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [garage.name, garage.upi_id, invoice.invoice_number, qrAmount, showUpiQr]);

  React.useEffect(() => {
    if (!autoPrintThermal) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [autoPrintThermal]);

  const partItems = items.filter((i) => i.item_type === 'part');
  const laborItems = items.filter((i) => i.item_type !== 'part');

  const whatsappUrl = React.useMemo(() => {
    const phone = invoice.customer?.phone;
    if (!phone) return null;

    const warrantyLines =
      warranties.length > 0
        ? [
            '',
            '*Warranties:*',
            ...warranties.map(
              (w) =>
                `- ${w.part_name}${w.serial_number ? ` (S/N: ${w.serial_number})` : ''} valid till ${w.expiry_date ?? 'N/A'}`
            ),
          ]
        : [];

    const text = [
      `Hello ${invoice.customer?.name ?? ''},`,
      `Thank you for visiting *${garage.name}*!`,
      `Invoice: *${invoice.invoice_number}*`,
      invoice.vehicle
        ? `Vehicle: ${invoice.vehicle.reg_number} (${invoice.vehicle.brand_model})`
        : '',
      `Grand Total: *₹${invoice.grand_total}*`,
      `Paid (${invoice.payment_mode.toUpperCase()}): ₹${invoice.paid_amount}`,
      balanceDue > 0 ? `*Balance Due (Khata): ₹${balanceDue}*` : 'Status: Paid in Full',
      balanceDue > 0 && garage.upi_id ? `Pay via UPI: *${garage.upi_id}*` : '',
      ...warrantyLines,
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/${cleanIndianPhoneForWhatsApp(phone)}?text=${encodeURIComponent(text)}`;
  }, [balanceDue, garage.name, garage.upi_id, invoice, warranties]);

  return (
    <>
      {/* SCREEN VIEW (hidden during thermal print) */}
      <div className="space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.navBilling}</span>
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-2xl font-extrabold text-foreground">
                {invoice.invoice_number}
              </h2>
              <Badge variant="secondary" className="uppercase">
                {invoice.payment_mode}
              </Badge>
              {invoice.is_gst_bill && <Badge variant="outline">GST</Badge>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadInvoicePdf({
                  garage,
                  invoice,
                  items,
                  warranties,
                  upiQrDataUrl: qrDataUrl,
                })
              }
            >
              <Download className="h-4 w-4 text-primary" />
              <span>{t.downloadPdfButton}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4 text-primary" />
              <span>{t.thermalPrintButton}</span>
            </Button>

            {whatsappUrl && (
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <Button
                  type="button"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.sendBillWhatsAppButton}</span>
                </Button>
              </a>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="border-b border-border">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">{garage.name}</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ph: {garage.phone}
                    {garage.gst_number && ` • GSTIN: ${garage.gst_number}`}
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p className="font-bold text-foreground">
                    {invoice.is_gst_bill ? t.gstInvoiceLabel : t.cashMemoLabel}
                  </p>
                  <p>
                    {new Date(invoice.created_at).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 p-5">
              <div className="grid gap-3 rounded-2xl bg-muted/40 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-muted-foreground">
                    Billed To
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-foreground">
                    {invoice.customer?.name ?? 'Walk-in Customer'}
                  </p>
                  {invoice.customer?.phone && (
                    <p className="text-muted-foreground">
                      {invoice.customer.phone}
                    </p>
                  )}
                </div>
                {invoice.vehicle && (
                  <div>
                    <p className="font-semibold text-muted-foreground">
                      Vehicle
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                      {invoice.vehicle.reg_number}
                    </p>
                    <p className="text-muted-foreground">
                      {invoice.vehicle.brand_model} ({invoice.vehicle.type})
                    </p>
                  </div>
                )}
              </div>

              {partItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                    Spare Parts
                  </p>
                  <div className="divide-y divide-border rounded-2xl border border-border">
                    {partItems.map((item) => {
                      const rate = item.is_customer_provided
                        ? 0
                        : item.unit_price;
                      const sub = item.qty * rate;
                      const tax =
                        invoice.is_gst_bill && !item.is_customer_provided
                          ? (sub * item.gst_rate) / 100
                          : 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-foreground">
                              {item.description}
                              {item.is_customer_provided &&
                                ' (Customer Provided)'}
                            </p>
                            <p className="text-muted-foreground">
                              {item.qty} &times; {formatINR(rate)}
                              {invoice.is_gst_bill &&
                                !item.is_customer_provided &&
                                ` + ${item.gst_rate}% GST`}
                            </p>
                          </div>
                          <span className="font-extrabold text-foreground">
                            {formatINR(sub + tax)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {laborItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                    Labor & Services
                  </p>
                  <div className="divide-y divide-border rounded-2xl border border-border">
                    {laborItems.map((item) => {
                      const sub = item.qty * item.unit_price;
                      const tax = invoice.is_gst_bill
                        ? (sub * item.gst_rate) / 100
                        : 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-foreground">
                              {item.description}
                            </p>
                            <p className="text-muted-foreground">
                              {item.qty} &times; {formatINR(item.unit_price)}
                              {invoice.is_gst_bill &&
                                ` + ${item.gst_rate}% GST`}
                            </p>
                          </div>
                          <span className="font-extrabold text-foreground">
                            {formatINR(sub + tax)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {warranties.length > 0 && (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Attached Part Warranties</span>
                  </p>
                  <div className="space-y-2">
                    {warranties.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-foreground">
                            {w.part_name}
                          </p>
                          {w.serial_number && (
                            <p className="text-muted-foreground">
                              S/N: {w.serial_number}
                            </p>
                          )}
                        </div>
                        <span className="font-semibold text-muted-foreground">
                          Exp: {w.expiry_date ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right Summary + Smart UPI QR / Paid Stamp */}
          <Card className="h-fit">
            <CardContent className="space-y-4 p-5">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.partsSubtotal}</span>
                  <span>{formatINR(invoice.parts_total)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.laborSubtotal}</span>
                  <span>{formatINR(invoice.labor_total)}</span>
                </div>
                {invoice.is_gst_bill && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST Tax</span>
                    <span>{formatINR(invoice.tax_amount)}</span>
                  </div>
                )}
                {invoice.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Discount</span>
                    <span>- {formatINR(invoice.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-extrabold text-foreground">
                  <span>Grand Total</span>
                  <span>{formatINR(invoice.grand_total)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-foreground">
                  <span>Paid ({invoice.payment_mode.toUpperCase()})</span>
                  <span>{formatINR(invoice.paid_amount)}</span>
                </div>
                {balanceDue > 0 && (
                  <div className="flex justify-between text-sm font-extrabold text-primary">
                    <span>Balance Due (Khata)</span>
                    <span>{formatINR(balanceDue)}</span>
                  </div>
                )}
              </div>

              {balanceDue <= 0 && invoice.paid_amount > 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
                  <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-base font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {t.paidInFullStamp}
                  </p>
                </div>
              ) : showUpiQr && qrDataUrl ? (
                <div className="flex flex-col items-center rounded-2xl border border-border bg-white p-4 text-center text-slate-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="UPI Payment QR"
                    className="h-44 w-44"
                  />
                  <p className="mt-2 text-xs font-extrabold">
                    Scan to Pay {formatINR(qrAmount)}
                  </p>
                  <p className="font-mono text-[11px] text-slate-600">
                    {garage.upi_id}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* THERMAL RECEIPT PRINT LAYOUT (58mm/80mm clean @media print) */}
      <div className="hidden print:block mx-auto w-[76mm] p-2 font-mono text-[11px] leading-tight text-black bg-white">
        <div className="text-center border-b border-dashed border-black pb-2 mb-2">
          <p className="text-sm font-bold">{garage.name}</p>
          <p>Ph: {garage.phone}</p>
          {garage.gst_number && <p>GSTIN: {garage.gst_number}</p>}
          <p className="mt-1 font-bold">
            {invoice.is_gst_bill ? 'TAX INVOICE' : 'CASH MEMO'}
          </p>
          <p>{invoice.invoice_number}</p>
          <p>
            {new Date(invoice.created_at).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
            })}
          </p>
        </div>

        <div className="border-b border-dashed border-black pb-2 mb-2">
          <p>Cust: {invoice.customer?.name ?? 'Walk-in'}</p>
          {invoice.customer?.phone && <p>Ph: {invoice.customer.phone}</p>}
          {invoice.vehicle && (
            <p>
              Veh: {invoice.vehicle.reg_number} ({invoice.vehicle.brand_model})
            </p>
          )}
        </div>

        <div className="border-b border-dashed border-black pb-2 mb-2 space-y-1">
          {items.map((item) => {
            const rate = item.is_customer_provided ? 0 : item.unit_price;
            const sub = item.qty * rate;
            const tax =
              invoice.is_gst_bill && !item.is_customer_provided
                ? (sub * item.gst_rate) / 100
                : 0;
            return (
              <div key={item.id} className="flex justify-between gap-2">
                <span className="flex-1">
                  {item.description} x{item.qty}
                </span>
                <span>₹{Math.round(sub + tax)}</span>
              </div>
            );
          })}
        </div>

        <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
          <div className="flex justify-between">
            <span>Parts:</span>
            <span>₹{invoice.parts_total}</span>
          </div>
          <div className="flex justify-between">
            <span>Labor:</span>
            <span>₹{invoice.labor_total}</span>
          </div>
          {invoice.is_gst_bill && (
            <div className="flex justify-between">
              <span>GST:</span>
              <span>₹{invoice.tax_amount}</span>
            </div>
          )}
          {invoice.discount_amount > 0 && (
            <div className="flex justify-between">
              <span>Discount:</span>
              <span>-₹{invoice.discount_amount}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-xs pt-1 border-t border-black">
            <span>TOTAL:</span>
            <span>₹{invoice.grand_total}</span>
          </div>
          <div className="flex justify-between">
            <span>Paid ({invoice.payment_mode.toUpperCase()}):</span>
            <span>₹{invoice.paid_amount}</span>
          </div>
          {balanceDue > 0 && (
            <div className="flex justify-between font-bold">
              <span>Khata Due:</span>
              <span>₹{balanceDue}</span>
            </div>
          )}
        </div>

        {showUpiQr && qrDataUrl && (
          <div className="text-center pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt="UPI QR"
              className="mx-auto h-28 w-28"
            />
            <p>UPI: {garage.upi_id}</p>
          </div>
        )}

        <p className="text-center mt-3">Thank you! Visit again.</p>
      </div>
    </>
  );
}
