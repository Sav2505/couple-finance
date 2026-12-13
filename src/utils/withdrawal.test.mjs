import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateWithdrawal } from './withdrawal.ts';

function wallet(id, liquidity, liquidityDate, type = 'checking') {
  return { id, type, balance: 100, liquidity, liquidityDate };
}

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

test('orders dated liquidity alongside recurring periods', () => {
  const plan = calculateWithdrawal(500, [
    wallet(1, 'yearly'),
    wallet(2, 'date', dateOffset(10)),
    wallet(3, 'weekly'),
    wallet(4, 'date', dateOffset(-2)),
    wallet(5, 'monthly'),
  ]);
  assert.deepEqual(plan.allocations.map(({ wallet: item }) => item.id), [4, 3, 2, 5, 1]);
  assert.equal(plan.liquidity, 'yearly');
});

test('prioritizes checking, cash, other wallets, and study funds while excluding pension', () => {
  const plan = calculateWithdrawal(500, [
    wallet(1, 'immediate', undefined, 'studyFund'),
    wallet(2, 'immediate', undefined, 'cash'),
    wallet(3, 'immediate', undefined, 'bankSavings'),
    wallet(4, 'immediate', undefined, 'checking'),
    wallet(5, 'immediate', undefined, 'pensionFund'),
    wallet(6, 'immediate', undefined, 'pensionSavings'),
  ]);
  assert.deepEqual(plan.allocations.map(({ wallet: item }) => item.id), [4, 2, 3, 1]);
  assert.equal(plan.excludedWalletCount, 2);
});

test('reports the latest liquidity among allocations regardless of priority order', () => {
  const plan = calculateWithdrawal(200, [
    wallet(1, 'yearly', undefined, 'checking'),
    wallet(2, 'immediate', undefined, 'cash'),
  ]);
  assert.deepEqual(plan.allocations.map(({ wallet: item }) => item.id), [1, 2]);
  assert.equal(plan.liquidity, 'yearly');
  assert.equal(plan.liquidityWallet.id, 1);
});

test('excludes dated liquidity without a valid date', () => {
  const plan = calculateWithdrawal(100, [wallet(1, 'date'), wallet(2, 'immediate')]);
  assert.equal(plan.excludedWalletCount, 1);
  assert.equal(plan.availableAmount, 100);
  assert.equal(plan.allocations[0].wallet.id, 2);
});

test('filters wallets by the selected withdrawal date, including the deadline', () => {
  const wallets = [
    wallet(1, 'immediate'),
    wallet(2, 'weekly'),
    wallet(3, 'date', dateOffset(7)),
    wallet(4, 'date', dateOffset(8)),
    wallet(5, 'yearly'),
    wallet(6, 'other'),
  ];
  const deadline = new Date(`${dateOffset(7)}T12:00:00`);
  const plan = calculateWithdrawal(500, wallets, deadline);
  assert.deepEqual(plan.allocations.map(({ wallet: item }) => item.id), [1, 2, 3]);
  assert.equal(plan.availableAmount, 300);
  assert.equal(plan.remainingAmount, 200);
  assert.equal(plan.notYetAvailableCount, 2);
  assert.equal(plan.excludedWalletCount, 1);
  assert.equal(calculateWithdrawal(500, wallets).availableAmount, 500);
});

test('today includes past dates but excludes future liquidity', () => {
  const plan = calculateWithdrawal(300, [wallet(1, 'date', dateOffset(-1)), wallet(2, 'daily'), wallet(3, 'date', dateOffset(0))], new Date());
  assert.equal(plan.availableAmount, 200);
  assert.equal(plan.notYetAvailableCount, 1);
});

test('rejects calendar dates that roll over into another month', () => {
  const plan = calculateWithdrawal(100, [wallet(1, 'date', '2027-02-30')]);
  assert.equal(plan.availableAmount, 0);
  assert.equal(plan.excludedWalletCount, 1);
});