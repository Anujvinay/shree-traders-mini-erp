import { describe, expect, it } from '@jest/globals';
import {
  amountInWords,
  calculateLine,
  calculateTotals,
  deductStock,
  isOrderTransitionAllowed,
  restoreStock,
  restoresStockOnCancellation,
} from '../dist/domain.js';
import { orderInput, productInput } from '../dist/validators/index.js';

describe('financial domain calculations', () => {
  it.each([
    [0, 0],
    [5, 5],
    [12, 12],
    [18, 18],
    [28, 28],
  ])('calculates GST rate %i without losing precision', (rate, expectedRate) => {
    const line = calculateLine(99.99, 3, rate);
    expect(line.taxable).toBe(299.97);
    expect(line.tax).toBe(Math.round(((299.97 * expectedRate) / 100) * 100) / 100);
    expect(line.total).toBe(Math.round((line.taxable + line.tax) * 100) / 100);
  });

  it('calculates multiple intra-state items with CGST and SGST', () => {
    const lines = [calculateLine(100, 2, 5), calculateLine(249.99, 1, 18)];
    expect(calculateTotals(lines, '23')).toEqual({
      subtotal: 449.99,
      tax: 55,
      total: 504.99,
      cgst: 27.5,
      sgst: 27.5,
      igst: 0,
    });
  });

  it('calculates interstate items with IGST only', () => {
    const line = calculateLine(1000, 2, 28);
    expect(calculateTotals([line], '29')).toEqual({
      subtotal: 2000,
      tax: 560,
      total: 2560,
      cgst: 0,
      sgst: 0,
      igst: 560,
    });
  });

  it('keeps order totals consistent with invoice snapshot values', () => {
    const lines = [calculateLine(19.99, 3, 12), calculateLine(7.5, 4, 5)];
    const totals = calculateTotals(lines, '23');
    const invoiceSnapshot = {
      subtotal: totals.subtotal,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      total: totals.total,
    };
    expect(invoiceSnapshot.total).toBe(
      Math.round((invoiceSnapshot.subtotal + invoiceSnapshot.cgst + invoiceSnapshot.sgst) * 100) /
        100,
    );
    expect(invoiceSnapshot.igst).toBe(0);
  });

  it('rejects invalid financial inputs at the validation boundary', () => {
    expect(() =>
      productInput.parse({
        name: 'Invalid',
        sku: 'INVALID',
        unit: 'Pcs',
        price: -1,
        gstRate: 18,
        reorderLevel: 0,
      }),
    ).toThrow();
    expect(() =>
      orderInput.parse({
        customer: '507f1f77bcf86cd799439011',
        placeOfSupply: '23',
        lines: [{ product: '507f1f77bcf86cd799439012', quantity: 0 }],
      }),
    ).toThrow();
    expect(amountInWords(118.5)).toBe('One Hundred Eighteen Rupees and Fifty Paise Only');
  });

  describe('stock transitions and order status rules', () => {
    it('deducts stock for multiple products without allowing a negative result', () => {
      const startingStock = [10, 4];
      const quantities = [3, 4];
      expect(startingStock.map((stock, index) => deductStock(stock, quantities[index]))).toEqual([
        7, 0,
      ]);
      expect(() => deductStock(2, 3)).toThrow('Insufficient stock');
      expect(() => deductStock(-1, 1)).toThrow('Insufficient stock');
    });

    it('restores the exact confirmed-order quantities', () => {
      expect(restoreStock(7, 3)).toBe(10);
      expect(restoreStock(0, 4)).toBe(4);
      expect(() => restoreStock(-1, 1)).toThrow('Stock cannot be negative');
    });

    it('enforces confirmation, cancellation and invoicing status transitions', () => {
      expect(isOrderTransitionAllowed('draft', 'confirmed')).toBe(true);
      expect(isOrderTransitionAllowed('draft', 'cancelled')).toBe(true);
      expect(isOrderTransitionAllowed('confirmed', 'invoiced')).toBe(true);
      expect(isOrderTransitionAllowed('confirmed', 'cancelled')).toBe(true);
      expect(isOrderTransitionAllowed('invoiced', 'cancelled')).toBe(false);
      expect(isOrderTransitionAllowed('cancelled', 'confirmed')).toBe(false);
      expect(restoresStockOnCancellation('confirmed')).toBe(true);
      expect(restoresStockOnCancellation('draft')).toBe(false);
    });
  });
});
