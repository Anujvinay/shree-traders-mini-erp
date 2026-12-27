import type { Column, FileContent, Sheet } from 'write-excel-file/browser';
import writeXlsxFile, { mapObjectsToDataRows } from 'write-excel-file/browser';
import type { Customer, Invoice, Order, Product } from '../types/index.js';

type ExportColumn<T> = Column<T>;
type ExportSheet = Sheet<FileContent>;

const safeText = (value: unknown): string => {
  // Every text column below explicitly serializes cells with `type: String`.
  // write-excel-file writes those cells as shared strings, not formulas, so
  // preserving the user's text avoids corrupting legitimate leading characters.
  return String(value ?? '');
};
const header = (value: string) => ({
  value,
  fontWeight: 'bold' as const,
  textColor: '#FFFFFF',
  backgroundColor: '#1D4ED8',
  align: 'center' as const,
  wrap: true,
});
const textColumn = <T>(
  name: string,
  width: number,
  value: (row: T) => unknown,
): ExportColumn<T> => ({
  header: header(name),
  width,
  value: (row) => safeText(value(row)),
  type: String,
});
const numberColumn = <T>(
  name: string,
  width: number,
  value: (row: T) => number | undefined,
  format = '#,##0.00',
): ExportColumn<T> => ({
  header: header(name),
  width,
  cell: (row) => ({ value: Number(value(row) || 0), type: Number, format }),
});
const dateColumn = <T>(
  name: string,
  width: number,
  value: (row: T) => string | undefined,
): ExportColumn<T> => ({
  header: header(name),
  width,
  cell: (row) => {
    const date = value(row);
    return date ? { value: new Date(date), type: Date } : '';
  },
});
const sheet = <T>(name: string, objects: T[], columns: ExportColumn<T>[]): ExportSheet => ({
  sheet: name,
  data: mapObjectsToDataRows(objects, columns),
  columns,
  autoFilter: true,
  stickyRowsCount: 1,
  showGridLines: false,
  dateFormat: 'dd/mm/yyyy',
});

const today = () => new Date().toISOString().slice(0, 10);
const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

export async function downloadWorkbook(sheets: ExportSheet[], filename: string) {
  const blob = await buildWorkbook(sheets);
  downloadBlob(blob, filename);
}

export async function buildWorkbook(sheets: ExportSheet[]): Promise<Blob> {
  return writeXlsxFile(sheets, { fontFamily: 'Arial', fontSize: 10, worker: false }).toBlob();
}

export const customerSheet = (rows: Customer[]) =>
  sheet('Customers', rows, [
    textColumn('Name', 28, (row) => row.name),
    textColumn('Email', 30, (row) => row.email),
    textColumn('Phone', 16, (row) => row.phone),
    textColumn('Address', 42, (row) => row.address),
    textColumn('GSTIN', 20, (row) => row.gstin),
    textColumn('State code', 12, (row) => row.stateCode),
    textColumn('Status', 12, (row) => (row.active === false ? 'Inactive' : 'Active')),
  ]);

export const productSheet = (rows: Product[]) =>
  sheet('Products', rows, [
    textColumn('Product', 28, (row) => row.name),
    textColumn('SKU', 18, (row) => row.sku),
    textColumn('Description', 42, (row) => row.description),
    textColumn('Unit', 12, (row) => row.unit),
    numberColumn('Price', 16, (row) => row.price),
    numberColumn('GST rate %', 14, (row) => row.gstRate, '0.00'),
    numberColumn('Current stock', 16, (row) => row.stock, '0.00'),
    numberColumn('Reorder level', 16, (row) => row.reorderLevel, '0.00'),
    textColumn('Status', 12, (row) => (row.active === false ? 'Inactive' : 'Active')),
  ]);

const customerName = (order: Order) =>
  typeof order.customer === 'object' ? order.customer.name : '';
export const orderSheets = (rows: Order[]): ExportSheet[] => [
  sheet('Orders', rows, [
    textColumn('Order number', 20, (row) => row.orderNumber || 'Draft'),
    textColumn('Customer', 28, customerName),
    textColumn('Status', 14, (row) => row.status),
    textColumn('Place of supply', 16, (row) => row.placeOfSupply),
    numberColumn('Subtotal', 16, (row) => row.subtotal),
    numberColumn('Tax', 16, (row) => row.tax),
    numberColumn('Grand total', 16, (row) => row.total),
  ]),
  sheet(
    'Order lines',
    rows.flatMap((order) => order.lines.map((line, index) => ({ order, line, index }))),
    [
      textColumn('Order number', 20, (row) => row.order.orderNumber || 'Draft'),
      textColumn('Item', 28, (row) => row.line.name || row.line.sku || row.line.product),
      textColumn('SKU', 18, (row) => row.line.sku),
      numberColumn('Quantity', 12, (row) => row.line.quantity, '0.00'),
      numberColumn('Rate', 16, (row) => row.line.unitPrice),
      numberColumn('GST rate %', 14, (row) => row.line.gstRate, '0.00'),
      numberColumn('Taxable', 16, (row) => row.line.taxable),
      numberColumn('Tax', 16, (row) => row.line.tax),
      numberColumn('Total', 16, (row) => row.line.total),
    ],
  ),
];

const invoiceNumber = (invoice: Invoice) =>
  typeof invoice.order === 'object' ? invoice.order.orderNumber || '' : String(invoice.order || '');
export const invoiceSheets = (rows: Invoice[]): ExportSheet[] => [
  sheet('Invoices', rows, [
    textColumn('Invoice number', 20, (row) => row.invoiceNumber),
    dateColumn('Issued', 16, (row) => row.issuedAt),
    textColumn('Order number', 20, invoiceNumber),
    textColumn('Buyer', 28, (row) => row.buyer.name),
    textColumn('Buyer GSTIN', 20, (row) => row.buyer.gstin),
    textColumn('Buyer state', 14, (row) => row.buyer.stateCode),
    numberColumn('Subtotal', 16, (row) => row.subtotal),
    numberColumn('CGST', 14, (row) => row.cgst),
    numberColumn('SGST', 14, (row) => row.sgst),
    numberColumn('IGST', 14, (row) => row.igst),
    numberColumn('Grand total', 16, (row) => row.total),
    textColumn('Amount in words', 48, (row) => row.amountInWords),
  ]),
  sheet(
    'Invoice items',
    rows.flatMap((invoice) => invoice.items.map((item) => ({ invoice, item }))),
    [
      textColumn('Invoice number', 20, (row) => row.invoice.invoiceNumber),
      textColumn('Item', 28, (row) => row.item.name || row.item.sku || row.item.product),
      textColumn('SKU', 18, (row) => row.item.sku),
      textColumn('Unit', 12, (row) => row.item.unit),
      numberColumn('Quantity', 12, (row) => row.item.quantity, '0.00'),
      numberColumn('Rate', 16, (row) => row.item.unitPrice),
      numberColumn('GST rate %', 14, (row) => row.item.gstRate, '0.00'),
      numberColumn('Taxable', 16, (row) => row.item.taxable),
      numberColumn('Tax', 16, (row) => row.item.tax),
      numberColumn('Total', 16, (row) => row.item.total),
    ],
  ),
];

export type LedgerExportRow = {
  change: number;
  runningBalance: number;
  reason: string;
  createdAt?: string;
  order?: { orderNumber?: string };
  createdBy?: { name?: string; email?: string };
};
export const ledgerSheet = (product: Product, rows: LedgerExportRow[]) =>
  sheet('Stock ledger', rows, [
    textColumn('Product', 28, () => product.name),
    textColumn('SKU', 18, () => product.sku),
    numberColumn('Change', 14, (row) => row.change, '0.00'),
    numberColumn('Running balance', 18, (row) => row.runningBalance, '0.00'),
    textColumn('Reason', 22, (row) => row.reason),
    textColumn('Order number', 20, (row) => row.order?.orderNumber),
    textColumn('User', 28, (row) => row.createdBy?.name || row.createdBy?.email),
    dateColumn('Timestamp', 22, (row) => row.createdAt),
  ]);

export const downloadCustomers = (rows: Customer[]) =>
  downloadWorkbook([customerSheet(rows)], `customers-${today()}.xlsx`);
export const downloadProducts = (rows: Product[]) =>
  downloadWorkbook([productSheet(rows)], `products-${today()}.xlsx`);
export const downloadOrders = (rows: Order[]) =>
  downloadWorkbook(orderSheets(rows), `orders-${today()}.xlsx`);
export const downloadInvoices = (rows: Invoice[]) =>
  downloadWorkbook(invoiceSheets(rows), `invoices-${today()}.xlsx`);
export const downloadLedger = (product: Product, rows: LedgerExportRow[]) =>
  downloadWorkbook([ledgerSheet(product, rows)], `stock-ledger-${product.sku}-${today()}.xlsx`);
export const safeExportText = safeText;
