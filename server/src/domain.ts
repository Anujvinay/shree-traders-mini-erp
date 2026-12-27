import { SELLER_STATE_CODE } from './models.js';
export const stateCodeSchema = /^\d{2}$/;
export const gstinSchema = /^[0-9]{2}[A-Z0-9]{13}$/;
export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const calculateLine = (price: number, quantity: number, gstRate: number) => {
  const taxable = roundMoney(price * quantity);
  const tax = roundMoney((taxable * gstRate) / 100);
  return { taxable, tax, total: roundMoney(taxable + tax) };
};
export const calculateTotals = (
  lines: Array<{ taxable: number; tax: number }>,
  placeOfSupply: string,
) => {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.taxable, 0));
  const tax = roundMoney(lines.reduce((sum, line) => sum + line.tax, 0));
  const interstate = placeOfSupply !== SELLER_STATE_CODE;
  const cgst = interstate ? 0 : roundMoney(tax / 2);
  const sgst = interstate ? 0 : roundMoney(tax - cgst);
  return {
    subtotal,
    tax,
    total: roundMoney(subtotal + tax),
    cgst,
    sgst,
    igst: interstate ? tax : 0,
  };
};
export type StockStatus = 'draft' | 'confirmed' | 'invoiced' | 'cancelled';
export const deductStock = (stock: number, quantity: number) => {
  if (!Number.isInteger(quantity) || quantity <= 0)
    throw new Error('Stock movement quantity must be a positive integer');
  if (!Number.isFinite(stock) || stock < quantity) throw new Error('Insufficient stock');
  return stock - quantity;
};
export const restoreStock = (stock: number, quantity: number) => {
  if (!Number.isInteger(quantity) || quantity <= 0)
    throw new Error('Stock movement quantity must be a positive integer');
  if (!Number.isFinite(stock) || stock < 0) throw new Error('Stock cannot be negative');
  return stock + quantity;
};
export const isOrderTransitionAllowed = (from: string, to: StockStatus) =>
  (from === 'draft' && (to === 'confirmed' || to === 'cancelled')) ||
  (from === 'confirmed' && (to === 'invoiced' || to === 'cancelled'));
export const restoresStockOnCancellation = (status: string) => status === 'confirmed';
export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ones = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const underThousand = (value: number): string => {
  let result = '';
  if (value >= 100) {
    result += `${ones[Math.floor(value / 100)]} Hundred`;
    value %= 100;
    if (value) result += ' ';
  }
  if (value >= 20)
    result += tens[Math.floor(value / 10)] + (value % 10 ? ` ${ones[value % 10]}` : '');
  else if (value) result += ones[value];
  return result;
};
export const amountInWords = (amount: number) => {
  const value = roundMoney(amount);
  const rupees = Math.floor(value);
  const paise = Math.round((value - rupees) * 100);
  const parts: string[] = [];
  if (rupees >= 10000000) {
    parts.push(`${underThousand(Math.floor(rupees / 10000000))} Crore`);
  }
  const crore = rupees % 10000000;
  if (crore >= 100000) parts.push(`${underThousand(Math.floor(crore / 100000))} Lakh`);
  const lakh = crore % 100000;
  if (lakh >= 1000) parts.push(`${underThousand(Math.floor(lakh / 1000))} Thousand`);
  const remainder = lakh % 1000;
  if (remainder) parts.push(underThousand(remainder));
  return `${parts.join(' ') || 'Zero'} Rupees${paise ? ` and ${underThousand(paise)} Paise` : ''} Only`;
};
