import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProjection, isValidProjectionDate, projectionDate, selectProjectionPeriods } from './projection.ts';

test('compounds monthly returns and adds deposits at the end of each month', () => {
  const [initial, first, second] = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 12, monthlyContribution: 100, isPension: false },
  ], 2);
  assert.equal(initial.total, 1000);
  assert.equal(first.total, 1110);
  assert.equal(second.total, 1221.1);
});

test('credits net income and deducts only entered expenses from checking', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false },
  ], 1, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[0].balances[1], 1000);
  assert.equal(projection[1].balances[1], 1400);
  assert.equal(projection[1].balances[2], 700);
  assert.equal(projection[1].total, 2100);
});

test('does not deduct a deposit twice when it is included in monthly expenses', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false },
  ], 1, [], new Date(2026, 0, 1), { income: 1000, expenses: 800 });
  assert.equal(projection[1].balances[1], 1200);
  assert.equal(projection[1].balances[2], 700);
  assert.equal(projection[1].total, 1900);
});

test('counts net salary once and adds pension and savings contributions over a year', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, managementFeeFromDeposit: 1, isPension: false },
    { id: 3, balance: 2000, annualReturn: 0, monthlyContribution: 100, isPension: true },
  ], 12, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[12].balances[1], 5800);
  assert.equal(projection[12].balances[2], 2876);
  assert.equal(projection[12].pensionTotal, 3200);
  assert.equal(projection[12].total, 8676);
  assert.equal(projection[12].total + projection[12].pensionTotal, 3500 + 12 * (1000 - 600 + 200 + 100 - 2));
});

test('does not apply investment returns or management fees to negative balances', () => {
  const projection = calculateProjection([
    { id: 1, balance: -1000, annualReturn: 12, monthlyContribution: 0, managementFeeFromBalance: 1.2, isPension: false, isChecking: true },
  ], 4, [], new Date(2026, 0, 1), { income: 1000, expenses: 500 });
  assert.deepEqual(projection.map(({ total }) => total), [-1000, -500, 0, 500, 1004.5]);
});

test('combines recurring contributions and dated transactions without extra checking deductions', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false },
  ], 2, [
    { walletId: 1, amount: 50, date: '2026-12-20' },
    { walletId: 2, amount: 300, date: '2027-01-10', kind: 'income' },
    { walletId: 2, amount: 100, date: '2027-02-01' },
  ], new Date(2026, 11, 15), { income: 1000, expenses: 600 });
  assert.deepEqual(projection.map(({ total }) => total), [1500, 2350, 2850]);
  assert.equal(projection[2].balances[1], 1750);
  assert.equal(projection[2].balances[2], 1100);
});

test('validates calendar dates consistently with planned transaction processing', () => {
  assert.equal(isValidProjectionDate('2028-02-29'), true);
  assert.equal(isValidProjectionDate('2027-02-29'), false);
  assert.equal(isValidProjectionDate('2026-04-31'), false);
  assert.equal(isValidProjectionDate('2026-13-01'), false);
  assert.equal(isValidProjectionDate('2026-1-01'), false);
});

test('requires a checking account for income or expenses but not contributions', () => {
  const wallet = { id: 1, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false };
  const zeroBudget = { income: 0, expenses: 0 };
  assert.equal(calculateProjection([wallet], 1, [], new Date(2026, 0, 1), zeroBudget)[1].total, 700);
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

test('deducts planned expenses in their period and compounds the remaining balance', () => {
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
  assert.equal(projection[1].total, 1010);
  assert.equal(projection[2].total, 870.1);
  assert.equal(projection[2].pensionTotal, 400);
  assert.ok(Math.abs(projection[3].total - 878.801) < 1e-9);
});

test('includes upcoming expenses in the first period and ignores invalid dates or missing wallets', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false },
  ], 1, [
    { walletId: 1, amount: 100, date: '2026-01-15' },
    { walletId: 1, amount: 50, date: '2026-01-31' },
    { walletId: 1, amount: 200, date: '2026-02-30' },
    { walletId: 2, amount: 300, date: '2026-01-20' },
  ], new Date(2026, 0, 15));
  assert.equal(projection[0].total, 1000);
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
  assert.equal(projection[0].pensionTotal, 500);
  assert.equal(projection[1].pensionTotal, 700);
  assert.equal(projection[1].total, 1010);
  assert.equal(projection[2].total, 1070.1);
});

test('uses exact period boundaries and clamps end-of-month dates', () => {
  const start = new Date(2027, 0, 31);
  assert.equal(projectionDate(start, 1).getDate(), 28);
  assert.equal(projectionDate(start, 2).getDate(), 31);
  const projection = calculateProjection([{ id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false }], 2, [
    { walletId: 1, amount: 100, date: '2027-02-28' },
    { walletId: 1, amount: 200, date: '2027-03-01' },
    { walletId: 1, amount: 400, date: '2027-04-01' },
  ], start);
  assert.deepEqual(projection.map(({ total }) => total), [1000, 900, 700]);
});

test('ignores legacy external funding settings when applying contributions', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 2000, annualReturn: 0, monthlyContribution: 500, externalContribution: 300, managementFeeFromDeposit: 2, isPension: true },
  ], 1, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[1].balances[1], 1400);
  assert.equal(projection[1].pensionTotal, 2490);
  assert.equal(projection[1].total + projection[1].pensionTotal, 3890);
});

test('excludes selected wallets from the total but retains their cash flows and balances', () => {
  const projection = calculateProjection([
    { id: 1, balance: 1000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 500, annualReturn: 0, monthlyContribution: 200, isPension: false, includeInTotal: false },
  ], 1, [], new Date(2026, 0, 1), { income: 1000, expenses: 600 });
  assert.equal(projection[1].balances[1], 1400);
  assert.equal(projection[1].balances[2], 700);
  assert.equal(projection[1].total, 1400);
});

test('includes net income, expenses, contributions, fees and dated events over a year', () => {
  const projection = calculateProjection([
    { id: 1, balance: 10000, annualReturn: 0, monthlyContribution: 0, isPension: false, isChecking: true },
    { id: 2, balance: 4000, annualReturn: 0, monthlyContribution: 400, externalContribution: 100, managementFeeFromDeposit: 5, isPension: false },
    { id: 3, balance: 6000, annualReturn: 0, monthlyContribution: 300, externalContribution: 200, managementFeeFromDeposit: 2, isPension: true },
  ], 12, [
    { walletId: 1, amount: 700, date: '2026-03-10' },
    { walletId: 2, amount: 250, date: '2026-06-10', kind: 'income' },
  ], new Date(2026, 0, 15), { income: 3000, expenses: 2000 });
  assert.equal(projection[12].total + projection[12].pensionTotal, 20000 + 12 * (3000 - 2000 + 700 - 20 - 6) - 700 + 250);
});