import type { PlanningSettings, Wallet } from '../types/finance';

export function walletPlanningUpdate(
  planning: PlanningSettings | undefined,
  wallet: Pick<Wallet, 'id'>,
  monthlyContribution: number | undefined,
  annualReturn: number | undefined,
): PlanningSettings | undefined {
  const plannedWallet = planning?.wallets?.[wallet.id];
  if ((plannedWallet?.externalContribution ?? 0) > (monthlyContribution ?? 0)) {
    throw new Error('ההפקדה החודשית אינה יכולה להיות נמוכה מההפקדה החיצונית שהוגדרה בתכנון.');
  }
  if (annualReturn === plannedWallet?.annualReturn
    && (!plannedWallet || (monthlyContribution ?? 0) === plannedWallet.monthlyContribution)) return undefined;
  const current = planning ?? { monthlyIncome: 0, monthlyExpenses: 0, wallets: {} };
  return {
    ...current,
    wallets: {
      ...current.wallets,
      [wallet.id]: { ...plannedWallet, monthlyContribution: monthlyContribution ?? 0, annualReturn },
    },
  };
}