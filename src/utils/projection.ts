export interface ProjectionWallet {
  id: number;
  balance: number;
  annualReturn: number;
  monthlyContribution: number;
  isPension: boolean;
  isChecking?: boolean;
  managementFeeFromBalance?: number;
  managementFeeFromDeposit?: number;
}

export interface ProjectionMonth {
  month: number;
  balances: Record<number, number>;
  total: number;
  pensionTotal: number;
}

export interface ProjectionExpense {
  walletId: number;
  amount: number;
  date: string;
  kind?: 'expense' | 'income';
}

export interface ProjectionMonthlyBudget {
  income: number;
  expenses: number;
}

export function calculateProjection(wallets: ProjectionWallet[], months = 60, expenses: ProjectionExpense[] = [], startDate = new Date(), monthlyBudget?: ProjectionMonthlyBudget): ProjectionMonth[] {
  let balances = Object.fromEntries(wallets.map((wallet) => [wallet.id, wallet.balance]));
  const today = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const checkingWallet = wallets.find((wallet) => wallet.isChecking);
  const monthlyContributions = wallets.reduce((sum, wallet) => sum + wallet.monthlyContribution, 0);
  return Array.from({ length: months + 1 }, (_, month) => {
    if (month > 0) {
      balances = Object.fromEntries(wallets.map((wallet) => [
        wallet.id,
        balances[wallet.id] * (1 + (wallet.annualReturn - (wallet.managementFeeFromBalance ?? 0)) / 1200)
          + wallet.monthlyContribution * (1 - (wallet.managementFeeFromDeposit ?? 0) / 100),
      ]));
      if (checkingWallet && monthlyBudget) {
        balances[checkingWallet.id] += monthlyBudget.income - monthlyBudget.expenses - monthlyContributions;
      }
    }
    for (const expense of expenses) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expense.date);
      if (!match || !(expense.walletId in balances)) continue;
      const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) continue;
      const expenseMonth = (date.getFullYear() - today.getFullYear()) * 12 + date.getMonth() - today.getMonth();
      if (date >= today && expenseMonth === month) {
        balances[expense.walletId] += expense.kind === 'income' ? expense.amount : -expense.amount;
      }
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