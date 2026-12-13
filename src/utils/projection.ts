export interface ProjectionWallet {
  id: number;
  balance: number;
  annualReturn: number;
  monthlyContribution: number;
  isPension: boolean;
  managementFeeFromBalance?: number;
  managementFeeFromDeposit?: number;
}

export interface ProjectionMonth {
  month: number;
  balances: Record<number, number>;
  total: number;
  pensionTotal: number;
}

export function calculateProjection(wallets: ProjectionWallet[], months = 60): ProjectionMonth[] {
  let balances = Object.fromEntries(wallets.map((wallet) => [wallet.id, wallet.balance]));
  return Array.from({ length: months + 1 }, (_, month) => {
    if (month > 0) {
      balances = Object.fromEntries(wallets.map((wallet) => [
        wallet.id,
        balances[wallet.id] * (1 + (wallet.annualReturn - (wallet.managementFeeFromBalance ?? 0)) / 1200)
          + wallet.monthlyContribution * (1 - (wallet.managementFeeFromDeposit ?? 0) / 100),
      ]));
    }
    return {
      month,
      balances,
      total: wallets.reduce((sum, wallet) => sum + (wallet.isPension ? 0 : balances[wallet.id]), 0),
      pensionTotal: wallets.reduce((sum, wallet) => sum + (wallet.isPension ? balances[wallet.id] : 0), 0),
    };
  });
}

export function selectProjectionPeriods(projection: ProjectionMonth[], interval: 'monthly' | 'yearly'): ProjectionMonth[] {
  const lastMonth = projection.length - 1;
  return projection.slice(1).filter(({ month }) => interval === 'monthly' || month % 12 === 0 || month === lastMonth);
}