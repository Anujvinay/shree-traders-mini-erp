import { jsPDF } from 'jspdf';
import type { Invoice } from '../types/index.js';

const pageWidth = 210;
const pageHeight = 297;
const margin = 16;
const contentWidth = pageWidth - margin * 2;
const money = (value: number | undefined) =>
  `INR ${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const text = (value: unknown) => String(value ?? '—');

export const createInvoicePdf = (invoice: Invoice) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = margin;
  let page = 1;
  const footer = () => {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${page}`, pageWidth - margin, pageHeight - 9, { align: 'right' });
  };
  const newPage = () => {
    footer();
    doc.addPage();
    page += 1;
    y = margin;
  };
  const ensure = (height: number) => {
    if (y + height > pageHeight - 20) newPage();
  };
  doc.setFillColor(21, 34, 56);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SHREE TRADERS', margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('TAX INVOICE', margin, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(invoice.invoiceNumber, pageWidth - margin, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(new Date(invoice.issuedAt).toLocaleDateString('en-IN'), pageWidth - margin, 22, {
    align: 'right',
  });
  y = 42;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('SELLER', margin, y);
  doc.text('BUYER', pageWidth / 2, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(21, 34, 56);
  const seller = [
    invoice.seller.name,
    invoice.seller.address,
    `State code: ${invoice.seller.stateCode}`,
  ];
  const buyer = [
    invoice.buyer.name,
    invoice.buyer.address,
    invoice.buyer.gstin ? `GSTIN: ${invoice.buyer.gstin}` : 'No GSTIN',
    `State code: ${invoice.buyer.stateCode}`,
  ];
  const infoGap = 5;
  const infoColumnWidth = (contentWidth - infoGap) / 2;
  const buyerX = margin + infoColumnWidth + infoGap;
  const infoLineHeight = 5;
  const sellerLines = seller.flatMap(
    (line) => doc.splitTextToSize(text(line), infoColumnWidth) as string[],
  );
  const buyerLines = buyer.flatMap(
    (line) => doc.splitTextToSize(text(line), infoColumnWidth) as string[],
  );
  let infoIndex = 0;
  let infoStart = y + 6;
  let lastInfoRows = 0;
  const maxInfoLines = Math.max(sellerLines.length, buyerLines.length);
  while (infoIndex < maxInfoLines) {
    const availableLines = Math.max(1, Math.floor((pageHeight - 25 - infoStart) / infoLineHeight));
    const end = Math.min(maxInfoLines, infoIndex + availableLines);
    lastInfoRows = end - infoIndex;
    sellerLines
      .slice(infoIndex, end)
      .forEach((line, index) => doc.text(line, margin, infoStart + index * infoLineHeight));
    buyerLines
      .slice(infoIndex, end)
      .forEach((line, index) => doc.text(line, buyerX, infoStart + index * infoLineHeight));
    infoIndex = end;
    if (infoIndex < maxInfoLines) {
      newPage();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(21, 34, 56);
      infoStart = margin + 10;
    }
  }
  y = infoStart + lastInfoRows * infoLineHeight + 8;

  const columns = [
    { label: 'Item', x: margin, width: 64 },
    { label: 'Qty', x: 82, width: 16 },
    { label: 'Rate', x: 100, width: 25 },
    { label: 'GST', x: 129, width: 18 },
    { label: 'Total', x: 150, width: 44 },
  ];
  const tableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 5, contentWidth, 9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    columns.forEach((column) => doc.text(column.label, column.x, y));
    y += 9;
  };
  tableHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(21, 34, 56);
  for (const item of invoice.items) {
    const itemLines = doc.splitTextToSize(text(item.name || item.sku), 60) as string[];
    const rowHeight = Math.max(8, itemLines.length * 4 + 3);
    if (y + rowHeight > pageHeight - 35) {
      newPage();
      tableHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(21, 34, 56);
    }
    doc.text(itemLines, margin, y);
    doc.text(text(item.quantity), 82, y);
    doc.text(money(item.unitPrice), 100, y);
    doc.text(`${text(item.gstRate)}%`, 129, y);
    doc.text(money(item.total), 150, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowHeight - 3, pageWidth - margin, y + rowHeight - 3);
    y += rowHeight;
  }

  ensure(46);
  y += 8;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const totals = [
    ['Subtotal', money(invoice.subtotal)],
    ['CGST', money(invoice.cgst)],
    ['SGST', money(invoice.sgst)],
    ['IGST', money(invoice.igst)],
  ];
  totals.forEach(([label, value]) => {
    doc.text(label, 135, y);
    doc.text(value, pageWidth - margin, y, { align: 'right' });
    y += 6;
  });
  doc.setDrawColor(148, 163, 184);
  doc.line(135, y - 3, pageWidth - margin, y - 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(21, 34, 56);
  doc.text('Grand total', 135, y + 4);
  doc.text(money(invoice.total), pageWidth - margin, y + 4, { align: 'right' });
  y += 13;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const words = doc.splitTextToSize(
    `Amount in words: ${text(invoice.amountInWords)}`,
    contentWidth,
  ) as string[];
  ensure(words.length * 5 + 8);
  doc.text(words, margin, y);
  footer();
  return doc;
};

export const downloadInvoicePdf = (invoice: Invoice) =>
  createInvoicePdf(invoice).save(`${invoice.invoiceNumber}.pdf`);
