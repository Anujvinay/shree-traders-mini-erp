import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import {
  buildWorkbook,
  customerSheet,
  invoiceSheets,
  ledgerSheet,
  orderSheets,
  productSheet,
} from '../client/src/services/excelExport.ts';
import type { Customer, Invoice, Order, Product } from '../client/src/types/index.ts';

type ZipEntry = { name: string; data: Buffer };

function readZipEntries(bytes: Buffer): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let offset = 0;
  while (offset + 30 <= bytes.length) {
    if (bytes.readUInt32LE(offset) === 0x02014b50 || bytes.readUInt32LE(offset) === 0x06054b50)
      break;
    assert.equal(bytes.readUInt32LE(offset), 0x04034b50, 'expected a ZIP local-file header');
    const method = bytes.readUInt16LE(offset + 8);
    const compressedSize = bytes.readUInt32LE(offset + 18);
    const nameLength = bytes.readUInt16LE(offset + 26);
    const extraLength = bytes.readUInt16LE(offset + 28);
    const name = bytes.toString('utf8', offset + 30, offset + 30 + nameLength);
    const start = offset + 30 + nameLength + extraLength;
    const compressed = bytes.subarray(start, start + compressedSize);
    const data = method === 0 ? compressed : inflateRawSync(compressed);
    entries.push({ name, data });
    offset = start + compressedSize;
  }
  return entries;
}

const customer: Customer = {
  _id: 'customer-1',
  name: '=SUM(1,1)',
  email: 'buyer@example.test',
  phone: '9000000000',
  address: '1 Test Street',
  stateCode: '23',
  active: true,
};
const product: Product = {
  _id: 'product-1',
  name: '+not-a-formula',
  sku: 'SKU-1',
  description: 'Normal text',
  unit: 'Pcs',
  price: 125.5,
  gstRate: 18,
  stock: 12,
  reorderLevel: 3,
  active: true,
};
const order: Order = {
  _id: 'order-1',
  orderNumber: 'SO-2026-0001',
  customer,
  lines: [
    {
      product: product._id,
      name: product.name,
      sku: product.sku,
      quantity: 2,
      unitPrice: product.price,
      gstRate: product.gstRate,
      taxable: 251,
      tax: 45.18,
      total: 296.18,
    },
  ],
  placeOfSupply: '23',
  status: 'confirmed',
  subtotal: 251,
  tax: 45.18,
  total: 296.18,
};
const invoice: Invoice = {
  _id: 'invoice-1',
  invoiceNumber: 'INV-2026-0001',
  order,
  issuedAt: '2026-12-27T00:00:00.000Z',
  subtotal: 251,
  cgst: 22.59,
  sgst: 22.59,
  igst: 0,
  total: 296.18,
  amountInWords: 'Two hundred ninety-six rupees and eighteen paise',
  seller: { name: 'Shree Traders', address: 'India', stateCode: '23' },
  buyer: customer,
  items: order.lines.map((line) => ({ ...line, unit: product.unit })),
};
const ledgerRows = [
  {
    change: 12,
    runningBalance: 12,
    reason: 'Opening stock',
    createdAt: '2026-12-27T00:00:00.000Z',
    order: { orderNumber: order.orderNumber },
    createdBy: { name: 'Admin' },
  },
];

const blob = await buildWorkbook([
  customerSheet([customer]),
  productSheet([product]),
  ...orderSheets([order]),
  ...invoiceSheets([invoice]),
  ledgerSheet(product, ledgerRows),
]);
const entries = readZipEntries(Buffer.from(await blob.arrayBuffer()));
const workbook = entries.find((entry) => entry.name === 'xl/workbook.xml')?.data.toString('utf8');
const sharedStrings = entries
  .find((entry) => entry.name === 'xl/sharedStrings.xml')
  ?.data.toString('utf8');
const firstSheet = entries
  .find((entry) => entry.name === 'xl/worksheets/sheet1.xml')
  ?.data.toString('utf8');

assert.ok(workbook?.includes('Customers') && workbook.includes('Products'));
assert.ok(
  workbook?.includes('Orders') &&
    workbook.includes('Order lines') &&
    workbook.includes('Invoices') &&
    workbook.includes('Invoice items') &&
    workbook.includes('Stock ledger'),
);
assert.ok(sharedStrings?.includes('=SUM(1,1)') && sharedStrings.includes('+not-a-formula'));
assert.ok(firstSheet?.includes('<autoFilter ref="A1:G2"'));
assert.ok(firstSheet && !firstSheet.includes('<f>'));
assert.ok(firstSheet?.includes('t="s"'), 'text cells must be explicitly serialized as strings');
assert.match(firstSheet || '', /<v>\d+<\/v>/, 'numeric cells must remain numeric');
assert.equal(entries.filter((entry) => entry.name.startsWith('xl/worksheets/sheet')).length, 7);
console.log(
  'Excel regression passed: workbook sheets, filters, string cells and numeric cells verified.',
);
