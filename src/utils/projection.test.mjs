import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProjection, isValidProjectionDate, selectProjectionPeriods } from './projection.ts';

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

test('counts salary once and treats contributions as transfers over a year', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, managementFeeFromDeposit: 1, isPension: false },
    { id: 3, balance: 2000, annualReturn: 0, monthlyContribution: 100, isPension: true },
  ], 12, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[12].balances[1], 2200);
  assert.equal(projection[12].balances[2], 2876);
  assert.equal(projection[12].pensionTotal, 3200);
  assert.equal(projection[12].total, 5076);
  assert.equal(projection[12].total + projection[12].pensionTotal, 3500 + 12 * (1000 - 600 - 2));
});

test('does not apply investment returns or management fees to negative balances', () => {
  const projection = calculateProjection([
    { id: 1, balance: -1000, annualReturn: 12, monthlyContribution: 0, managementFeeFromBalance: 1.2, isPension: false, isChecking: true },
  ], 4, [], new Date(2026, 0, 1), { income: 1000, expenses: 500 });
  assert.deepEqual(projection.map(({ total }) => total), [-1000, -500, 0, 500, 1004.5]);
});

test('combines recurring and dated transactions without double-counting transfers', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false },
  ], 2, [
    { walletId: 1, amount: 50, date: '2026-12-20' },
    { walletId: 2, amount: 300, date: '2027-01-10', kind: 'income' },
    { walletId: 2, amount: 100, date: '2027-02-01' },
  ], new Date(2026, 11, 15), { income: 1000, expenses: 600 });
  assert.deepEqual(projection.map(({ total }) => total), [1450, 2150, 2450]);
  assert.equal(projection[2].balances[1], 1350);
  assert.equal(projection[2].balances[2], 1100);
});

test('validates calendar dates consistently with planned transaction processing', () => {
  assert.equal(isValidProjectionDate('2028-02-29'), true);
  assert.equal(isValidProjectionDate('2027-02-29'), false);
  assert.equal(isValidProjectionDate('2026-04-31'), false);
  assert.equal(isValidProjectionDate('2026-13-01'), false);
  assert.equal(isValidProjectionDate('2026-1-01'), false);
});

test('requires a checking account for recurring cash flow or contributions', () => {
  const wallet = { id: 1, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false };
  const zeroBudget = { income: 0, expenses: 0 };
  assert.throws(() => calculateProjection([wallet], 1, [], new Date(2026, 0, 1), zeroBudget), /checking wallet/);
  assert.throws(() => calculateProjection([], 1, [], new Date(2026, 0, 1), { income: 100, expenses: 0 }), /checking wallet/);
  assert.equal(calculateProjection([{ ...wallet, monthlyContribution: 0 }], 1, [], new Date(2026, 0, 1), zeroBudget)[1].total, 500);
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