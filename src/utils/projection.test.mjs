import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProjection } from './projection.ts';

test('compounds monthly returns and adds deposits at the end of each month', () => {
  const [initial, first, second] = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 12, monthlyContribution: 100, isPension: false },
  ], 2);
  assert.equal(initial.total, 1000);
  assert.equal(first.total, 1110);
  assert.equal(second.total, 1221.1);
});

test('keeps pension separate and supports negative returns', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: -12, monthlyContribution: 0, isPension: false },
    { id: 2, balance: 2000, annualReturn: 0, monthlyContribution: 100, isPension: true },
  ], 1);
  assert.equal(projection[1].total, 990);
  assert.equal(projection[1].pensionTotal, 2100);
  assert.equal(projection[1].balances[2], 2100);
});