'use client';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  Garage,
  InvoiceItemRecord,
  InvoiceRecord,
  WarrantyRecord,
} from '@/types/database';

function formatCurrencyPDF(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadInvoicePdf({
  garage,
  invoice,
  items,
  warranties,
  upiQrDataUrl,
}: {
  garage: Garage;
  invoice: InvoiceRecord;
  items: InvoiceItemRecord[];
  warranties: WarrantyRecord[];
  upiQrDataUrl?: string | null;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(garage.name, 14, 15);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const subParts = [`Ph: ${garage.phone}`];
  if (garage.gst_number) subParts.push(`GSTIN: ${garage.gst_number}`);
  if (garage.upi_id) subParts.push(`UPI: ${garage.upi_id}`);
  doc.text(subParts.join('  |  '), 14, 22);
  if (garage.address) {
    doc.text(garage.address.slice(0, 80), 14, 28);
  }

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(
    invoice.is_gst_bill ? 'TAX INVOICE (GST)' : 'CASH MEMO / BILL',
    pageWidth - 14,
    14,
    { align: 'right' }
  );
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.invoice_number, pageWidth - 14, 21, { align: 'right' });
  doc.text(
    new Date(invoice.created_at).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    pageWidth - 14,
    27,
    { align: 'right' }
  );

  // Customer & Vehicle details
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Billed To:', 14, 44);
  doc.setFont('helvetica', 'normal');
  doc.text(
    invoice.customer
      ? `${invoice.customer.name} (${invoice.customer.phone})`
      : 'Walk-in Customer',
    14,
    50
  );

  if (invoice.vehicle) {
    doc.setFont('helvetica', 'bold');
    doc.text('Vehicle:', pageWidth - 14, 44, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${invoice.vehicle.reg_number} — ${invoice.vehicle.brand_model} (${invoice.vehicle.type})`,
      pageWidth - 14,
      50,
      { align: 'right' }
    );
  }

  // Split Parts & Labor/Sublet rows
  const partItems = items.filter((i) => i.item_type === 'part');
  const laborItems = items.filter((i) => i.item_type !== 'part');

  const tableRows: (string | number)[][] = [];

  if (partItems.length > 0) {
    tableRows.push(['SPARE PARTS', '', '', '', '', '']);
    partItems.forEach((item, idx) => {
      const rate = item.is_customer_provided ? 0 : item.unit_price;
      const lineSub = item.qty * rate;
      const tax =
        invoice.is_gst_bill && !item.is_customer_provided
          ? (lineSub * item.gst_rate) / 100
          : 0;
      tableRows.push([
        `${idx + 1}. ${item.description}${item.is_customer_provided ? ' (Customer Provided)' : ''}`,
        'Part',
        item.qty,
        formatCurrencyPDF(rate),
        invoice.is_gst_bill ? `${item.gst_rate}%` : '—',
        formatCurrencyPDF(lineSub + tax),
      ]);
    });
  }

  if (laborItems.length > 0) {
    tableRows.push(['LABOR & SERVICES', '', '', '', '', '']);
    laborItems.forEach((item, idx) => {
      const lineSub = item.qty * item.unit_price;
      const tax = invoice.is_gst_bill ? (lineSub * item.gst_rate) / 100 : 0;
      tableRows.push([
        `${idx + 1}. ${item.description}`,
        item.item_type === 'sublet' ? 'Sublet' : 'Labor',
        item.qty,
        formatCurrencyPDF(item.unit_price),
        invoice.is_gst_bill ? `${item.gst_rate}%` : '—',
        formatCurrencyPDF(lineSub + tax),
      ]);
    });
  }

  autoTable(doc, {
    startY: 57,
    head: [['Description', 'Type', 'Qty', 'Rate', 'GST', 'Amount']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [225, 29, 72], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      2: { halign: 'right', cellWidth: 16 },
      3: { halign: 'right', cellWidth: 26 },
      4: { halign: 'right', cellWidth: 16 },
      5: { halign: 'right', cellWidth: 28 },
    },
    didParseCell(data) {
      if (
        data.section === 'body' &&
        (data.cell.raw === 'SPARE PARTS' || data.cell.raw === 'LABOR & SERVICES')
      ) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 120;

  let cursorY = finalY + 8;

  // Totals box on right
  const balanceDue = Math.max(invoice.grand_total - invoice.paid_amount, 0);
  const summaryRows: [string, string][] = [
    ['Parts Total', formatCurrencyPDF(invoice.parts_total)],
    ['Labor & Sublet Total', formatCurrencyPDF(invoice.labor_total)],
  ];
  if (invoice.is_gst_bill) {
    summaryRows.push(['GST Tax', formatCurrencyPDF(invoice.tax_amount)]);
  }
  if (invoice.discount_amount > 0) {
    summaryRows.push([
      'Discount',
      `- ${formatCurrencyPDF(invoice.discount_amount)}`,
    ]);
  }
  summaryRows.push(['Grand Total', formatCurrencyPDF(invoice.grand_total)]);
  summaryRows.push([
    `Paid (${invoice.payment_mode.toUpperCase()})`,
    formatCurrencyPDF(invoice.paid_amount),
  ]);
  summaryRows.push(['Balance Due (Khata)', formatCurrencyPDF(balanceDue)]);

  summaryRows.forEach(([label, val], idx) => {
    const isBold =
      label === 'Grand Total' || label === 'Balance Due (Khata)';
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(isBold ? 10 : 9);
    doc.text(label, pageWidth - 65, cursorY + idx * 5.5);
    doc.text(val, pageWidth - 14, cursorY + idx * 5.5, { align: 'right' });
  });

  // UPI QR Code on left if balance is due and UPI ID is present
  if (upiQrDataUrl && garage.upi_id && balanceDue > 0) {
    doc.addImage(upiQrDataUrl, 'PNG', 14, cursorY - 2, 34, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Scan to Pay via UPI', 14, cursorY + 36);
    doc.setFont('helvetica', 'normal');
    doc.text(garage.upi_id, 14, cursorY + 41);
  } else if (balanceDue <= 0) {
    doc.setDrawColor(16, 185, 129);
    doc.setTextColor(16, 185, 129);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.roundedRect(14, cursorY + 2, 42, 12, 2, 2);
    doc.text('PAID IN FULL', 35, cursorY + 9.5, { align: 'center' });
    doc.setTextColor(15, 23, 42);
  }

  cursorY += Math.max(summaryRows.length * 5.5 + 8, 46);

  // Warranties Summary
  if (warranties.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Attached Part Warranties', 14, cursorY);
    autoTable(doc, {
      startY: cursorY + 3,
      head: [['Part', 'Serial #', 'Valid From', 'Expires On', 'Vendor']],
      body: warranties.map((w) => [
        w.part_name,
        w.serial_number || '—',
        w.start_date || '—',
        w.expiry_date || '—',
        w.vendor_name || '—',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`${invoice.invoice_number}.pdf`);
}
