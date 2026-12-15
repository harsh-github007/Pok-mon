import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, unitPrice, validateEntry, valuation } from '../lib/valuation.ts';

const base = { lang: 'en', card: 'sample', variant: 'regular', quantity: 1, cost: 1.05 };
const estimate = lots => valuation(lots, lot => lot.price);

test('unpriced units are excluded from both sides of gain and loss', () => {
  const s = estimate([{ ...base, quantity: 3, price: 1.10 }, { ...base, quantity: 2 }]);
  assert.equal(s.paid, 5.25);
  assert.equal(s.value, 3.30);
  assert.equal(s.gain, .15);
  assert.equal(s.unpricedCost, 2.10);
  assert.equal(s.pricedCopies, 3);
  assert.equal(s.owned, 5);
});

test('repeated lots share an exposure, different languages and printings do not', () => {
  const priced = { ...base, price: 1 };
  const s = estimate([priced, priced, { ...priced, variant: 'special' }, { ...priced, lang: 'ja' }]);
  assert.equal(s.largestShare, .5);
  assert.equal(s.effectivePrintings, 1 / (.5 ** 2 + .25 ** 2 + .25 ** 2));
});

test('duplicate, missing and malformed quotes remain unpriced', () => {
  const quote = { name: 'regular', price: 1.005 };
  assert.equal(unitPrice([quote], 'regular'), 1.01);
  assert.equal(unitPrice([quote], 'other'), undefined);
  assert.equal(unitPrice([quote, quote], 'regular'), undefined);
  for (const price of [NaN, Infinity, -1]) assert.equal(unitPrice([{ ...quote, price }], 'regular'), undefined);
});

test('zero quotes are observed prices but cannot supply value weights', () => {
  assert.equal(estimate([]).effectivePrintings, null);
  const zero = estimate([{ ...base, price: 0 }]);
  assert.equal(zero.pricedLots, 1);
  assert.equal(zero.gain, -1.05);
  assert.equal(zero.largestShare, null);
});

test('invalid saved quantities and costs are rejected before writing', () => {
  for (const n of [1.1, 0, 10001, NaN]) assert.throws(() => validateEntry(n, 1));
  for (const c of [-1, 1.001, NaN, Infinity]) assert.throws(() => validateEntry(1, c));
  for (const c of [0, .29, 112.11]) validateEntry(10000, c);
});

test('CSV quotes text, escapes delimiters and protects spreadsheet cells', () => {
  assert.equal(csvCell('A, "B"'), '"A, ""B"""');
  assert.equal(csvCell(' =1+1'), '"\' =1+1"');
  assert.equal(csvCell(-1.25), '"-1.25"');
});
