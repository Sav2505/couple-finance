import assert from 'node:assert/strict';
import test from 'node:test';
import { walletPlanningUpdate } from './planning.ts';
import { formatMoney } from './format.ts';

test('updating a wallet synchronizes its contribution without losing other planning settings', () => {
  const planning = { monthlyIncome: 1000, monthlyExpenses: 500, checkingWalletId: 3, wallets: { 1: { monthlyContribution: 200, externalContribution: 50, annualReturn: 4 } } };
  const updated = walletPlanningUpdate(planning, { id: 1 }, 300, 6);
  assert.deepEqual(updated, { ...planning, wallets: { 1: { monthlyContribution: 300, externalContribution: 50, annualReturn: 6 } } });
  assert.equal(walletPlanningUpdate(updated, { id: 1 }, 300, 6), undefined);
  assert.equal(walletPlanningUpdate(updated, { id: 1 }, 40, 6).wallets[1].monthlyContribution, 40);
});

test('a newly configured return uses the newly entered contribution', () => {
  const updated = walletPlanningUpdate(undefined, { id: 7 }, 350, 5);
  assert.equal(updated.wallets[7].monthlyContribution, 350);
  assert.equal(updated.wallets[7].annualReturn, 5);
  assert.equal(walletPlanningUpdate(undefined, { id: 7 }, 350, undefined), undefined);
});

test('shows nonzero cents in monetary amounts', () => {
  assert.match(formatMoney(10.25, 'ILS'), /10\.25/);
});