import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProjection, selectProjectionPeriods } from './projection.ts';

test('compounds monthly returns and adds deposits at the end of each month', () => {
  const [initial, first, second] = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 12, monthlyContribution: 100, isPension: false },
  ], 2);
  assert.equal(initial.total, 1000);
  assert.equal(first.total, 1110);
  assert.equal(second.total, 1221.1);
});

test('credits monthly income and deducts expenses and wallet contributions from checking', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false },
  ], 1, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[0].balances[1], 1000);
  assert.equal(projection[1].balances[1], 1200);
  assert.equal(projection[1].balances[2], 700);
  assert.equal(projection[1].total, 1900);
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

test('subtracts monthly balance fees from returns and deposit fees from contributions', () => {
  const [initial, first] = calculateProjection([
    {
      id: 1,
      balance: 1000,
      annualReturn: 12,
      monthlyContribution: 100,
      isPension: false,
      managementFeeFromBalance: 0.6,
      managementFeeFromDeposit: 1,
    },
  ], 1);
  assert.equal(initial.total, 1000);
  assert.equal(first.total, 1108.5);
});

test('projects for the chosen duration and includes the final partial year', () => {
  const wallet = { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 100, isPension: false };
  const projection = calculateProjection([wallet], 18);
  assert.equal(projection[18].total, 2800);
  assert.equal(selectProjectionPeriods(projection, 'monthly').length, 18);
  assert.deepEqual(selectProjectionPeriods(projection, 'yearly').map(({ month }) => month), [12, 18]);
  assert.deepEqual(selectProjectionPeriods(calculateProjection([wallet], 24), 'yearly').map(({ month }) => month), [12, 24]);
  assert.deepEqual(selectProjectionPeriods(calculateProjection([wallet], 6), 'yearly').map(({ month }) => month), [6]);
});

test('deducts planned expenses in their month and compounds the remaining balance', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 12, monthlyContribution: 0, isPension: false },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 0, isPension: true },
  ], 3, [
    { walletId: 1, amount: 100, date: '2026-02-20' },
    { walletId: 1, amount: 50, date: '2026-02-25' },
    { walletId: 2, amount: 100, date: '2026-03-01' },
    { walletId: 1, amount: 999, date: '2026-01-01' },
    { walletId: 1, amount: 999, date: '2026-05-01' },
  ], new Date(2026, 0, 15));
  assert.equal(projection[0].total, 1000);
  assert.equal(projection[1].total, 860);
  assert.equal(projection[2].total, 868.6);
  assert.equal(projection[2].pensionTotal, 400);
  assert.ok(Math.abs(projection[3].total - 877.286) < 1e-9);
});

test('includes upcoming expenses in the current month and ignores invalid dates or missing wallets', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false },
  ], 1, [
    { walletId: 1, amount: 100, date: '2026-01-15' },
    { walletId: 1, amount: 50, date: '2026-01-31' },
    { walletId: 1, amount: 200, date: '2026-02-30' },
    { walletId: 2, amount: 300, date: '2026-01-20' },
  ], new Date(2026, 0, 15));
  assert.equal(projection[0].total, 850);
  assert.equal(projection[1].total, 850);
});

test('adds expected income to the chosen wallet in its month and compounds it thereafter', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 12, monthlyContribution: 0, isPension: false },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 0, isPension: true },
  ], 2, [
    { walletId: 1, amount: 100, date: '2026-02-20', kind: 'income' },
    { walletId: 1, amount: 50, date: '2026-02-25' },
    { walletId: 2, amount: 200, date: '2026-01-20', kind: 'income' },
    { walletId: 1, amount: 999, date: '2026-01-01', kind: 'income' },
    { walletId: 1, amount: 999, date: '2026-04-01', kind: 'income' },
  ], new Date(2026, 0, 15));
  assert.equal(projection[0].total, 1000);
  assert.equal(projection[0].pensionTotal, 700);
  assert.equal(projection[1].total, 1060);
  assert.equal(projection[2].total, 1070.6);
});