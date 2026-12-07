'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

function subscribeNoop() {
  return () => {};
}

export function QrStandeeCard({
  garageName,
  garageSlug,
  garagePhone,
  garageAddress,
  compact = false,
}: {
  garageName: string;
  garageSlug: string;
  garagePhone: string;
  garageAddress?: string | null;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => ''
  );

  const showroomPath = `/${garageSlug}`;
  const fullUrl = origin ? `${origin}${showroomPath}` : `https://garage.co${showroomPath}`;

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(fullUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#09090b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fullUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadStandeePdf = async () => {
    const highResQr = await QRCode.toDataURL(fullUrl, {
      width: 900,
      margin: 2,
      color: {
        dark: '#050507',
        light: '#ffffff',
      },
    });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    // Dark obsidian full-page standee poster background
    doc.setFillColor(7, 7, 11);
    doc.rect(0, 0, pageW, pageH, 'F');

    // Crimson top accent stripe
    doc.setFillColor(225, 29, 72);
    doc.rect(0, 0, pageW, 10, 'F');

    // GARAGE.CO branding header
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text('GARAGE.CO', pageW / 2, 34, { align: 'center' });

    doc.setTextColor(6, 182, 212);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('3D DIGITAL PIT-STOP & SERVICE BOOK', pageW / 2, 43, {
      align: 'center',
    });

    // Local Garage Partner Pill
    doc.setFillColor(24, 24, 32);
    doc.setDrawColor(63, 63, 70);
    doc.roundedRect(24, 52, pageW - 48, 22, 4, 4, 'FD');
    doc.setTextColor(161, 161, 170);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('YOUR SERVICE PARTNER', pageW / 2, 60, { align: 'center' });
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(garageName.slice(0, 42), pageW / 2, 69, { align: 'center' });

    // White QR Card Box
    const qrBoxSize = 104;
    const qrBoxX = (pageW - qrBoxSize) / 2;
    const qrBoxY = 86;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 6, 6, 'F');
    doc.addImage(highResQr, 'PNG', qrBoxX + 6, qrBoxY + 6, qrBoxSize - 12, qrBoxSize - 12);

    // Call-to-action instructions
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('SCAN FOR YOUR 3D VEHICLE SHOWROOM', pageW / 2, 208, {
      align: 'center',
    });

    doc.setTextColor(212, 212, 216);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    const bullets = [
      '• Track Live Workshop Pit-Stop Progress & Photos',
      '• Customize Your Vehicle in Our 3D Showroom',
      '• View Digital Service Book, Bills & Part Warranties',
      '• Book Your Next Service Slot in 15 Seconds',
    ];
    bullets.forEach((line, idx) => {
      doc.text(line, pageW / 2, 222 + idx * 8.5, { align: 'center' });
    });

    // URL Footer Pill
    doc.setFillColor(225, 29, 72);
    doc.roundedRect(36, 260, pageW - 72, 13, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(fullUrl.replace(/^https?:\/\//, '').slice(0, 52), pageW / 2, 268.5, {
      align: 'center',
    });

    doc.setTextColor(161, 161, 170);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const footerLine = garageAddress
      ? `Ph: ${garagePhone}  |  ${garageAddress.slice(0, 55)}`
      : `Workshop Helpline: ${garagePhone}`;
    doc.text(footerLine, pageW / 2, 284, { align: 'center' });

    doc.save(`${garageSlug}-qr-standee.pdf`);
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCopy()}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? t.copiedLabel : t.copyCustomerLink}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleDownloadStandeePdf()}
        >
          <QrCode className="h-3.5 w-3.5 text-rose-500" />
          <span>{t.downloadQrStandeePdf}</span>
        </Button>
        <Link href={showroomPath} target="_blank">
          <Button type="button" variant="secondary" size="sm">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{t.openShowroomLabel}</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-rose-500" />
          <span>{t.qrStandeeTitle}</span>
        </CardTitle>
        <CardDescription>{t.qrStandeeDesc}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl border border-border bg-white p-2 shadow-sm">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`${garageName} QR Code`}
              className="h-full w-full object-contain"
            />
          ) : (
            <QrCode className="h-12 w-12 text-zinc-400" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Public Customer Showroom Link
            </p>
            <p className="mt-1 truncate font-mono text-sm font-bold text-foreground">
              {fullUrl}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void handleDownloadStandeePdf()}
              className="bg-rose-600 text-white hover:bg-rose-500"
            >
              <Download className="h-4 w-4" />
              <span>{t.downloadQrStandeePdf}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => void handleCopy()}
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? t.copiedLabel : t.copyCustomerLink}</span>
            </Button>

            <Link href={showroomPath} target="_blank">
              <Button type="button" variant="secondary">
                <ExternalLink className="h-4 w-4" />
                <span>{t.openShowroomLabel}</span>
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
