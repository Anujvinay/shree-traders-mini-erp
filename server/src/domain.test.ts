import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLine,
  calculateTotals,
  gstinSchema,
  stateCodeSchema,
  amountInWords,
} from './domain.js';
import { pageSchema, searchQuery } from './validators/index.js';

describe('P0 validation and GST calculations', () => {
  it('escapes regex metacharacters and bounds search input', () => {
    const query = searchQuery('[', ['name']);
    const first = query.$or?.[0] as unknown as { name: { $regex: string } };
    assert.equal(first.name.$regex, '\\[');
    assert.throws(() => pageSchema.parse({ q: 'x'.repeat(101) }));
  });
  it('accepts valid two digit state codes and rejects malformed values', () => {
    assert.equal(stateCodeSchema.test('23'), true);
    assert.equal(stateCodeSchema.test('9'), false);
    assert.equal(stateCodeSchema.test('\\d2'), false);
  });
  it('validates the 15 character GSTIN shape', () => {
    assert.equal(gstinSchema.test('23ABCDE1234F1Z5'), true);
    assert.equal(gstinSchema.test('ABCDE1234F1Z5'), false);
  });
  it('rounds line and total calculations to paise precision', () => {
    assert.deepEqual(calculateLine(99.99, 3, 18), { taxable: 299.97, tax: 53.99, total: 353.96 });
  });
  it('uses CGST/SGST for MP and IGST for other states', () => {
    const lines = [calculateLine(100, 1, 18)];
    assert.deepEqual(calculateTotals(lines, '23'), {
      subtotal: 100,
      tax: 18,
      total: 118,
      cgst: 9,
      sgst: 9,
      igst: 0,
    });
    assert.deepEqual(calculateTotals(lines, '29'), {
      subtotal: 100,
      tax: 18,
      total: 118,
      cgst: 0,
      sgst: 0,
      igst: 18,
    });
  });
  it('formats Indian currency amounts including paise, lakh and crore', () => {
    assert.equal(amountInWords(0), 'Zero Rupees Only');
    assert.equal(amountInWords(118.5), 'One Hundred Eighteen Rupees and Fifty Paise Only');
    assert.match(amountInWords(125000), /One Lakh Twenty Five Thousand/);
    assert.match(amountInWords(10000000), /One Crore/);
  });
});
