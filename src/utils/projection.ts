export interface ProjectionWallet {
  id: number;
  balance: number;
  annualReturn: number;
  monthlyContribution: number;
  externalContribution?: number;
  isPension: boolean;
  includeInTotal?: boolean;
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

function parseProjectionDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null;
}

export function isValidProjectionDate(value: string): boolean {
  return parseProjectionDate(value) !== null;
}

export function projectionDate(startDate: Date, month: number): Date {
  const first = new Date(startDate.getFullYear(), startDate.getMonth() + month, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(startDate.getDate(), lastDay));
  return first;
}

export function calculateProjection(wallets: ProjectionWallet[], months = 60, expenses: ProjectionExpense[] = [], startDate = new Date(), monthlyBudget?: ProjectionMonthlyBudget): ProjectionMonth[] {
  if (wallets.some((wallet) => !Number.isFinite(wallet.externalContribution ?? 0)
    || (wallet.externalContribution ?? 0) < 0 || (wallet.externalContribution ?? 0) > wallet.monthlyContribution)) {
    throw new Error('External contribution must be between zero and the total contribution');
  }
  let balances = Object.fromEntries(wallets.map((wallet) => [wallet.id, wallet.balance]));
  const today = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const checkingWallet = wallets.find((wallet) => wallet.isChecking);
  const monthlyContributions = wallets.reduce((sum, wallet) => sum + wallet.monthlyContribution - (wallet.externalContribution ?? 0), 0);
  if (monthlyBudget && !checkingWallet && (monthlyBudget.income !== 0 || monthlyBudget.expenses !== 0 || monthlyContributions !== 0)) {
    throw new Error('A checking wallet is required for recurring cash flow');
  }
  return Array.from({ length: months + 1 }, (_, month) => {
    if (month > 0) {
      balances = Object.fromEntries(wallets.map((wallet) => [
        wallet.id,
        balances[wallet.id] + Math.max(0, balances[wallet.id]) * (wallet.annualReturn - (wallet.managementFeeFromBalance ?? 0)) / 1200
          + wallet.monthlyContribution * (1 - (wallet.managementFeeFromDeposit ?? 0) / 100),
      ]));
      if (checkingWallet && monthlyBudget) {
        balances[checkingWallet.id] += monthlyBudget.income - monthlyBudget.expenses - monthlyContributions;
      }
      const periodEnd = projectionDate(today, month);
      const previousEnd = projectionDate(today, month - 1);
      for (const expense of expenses) {
        const date = parseProjectionDate(expense.date);
        if (!date || !(expense.walletId in balances)) continue;
        if (date >= today && (month === 1 || date > previousEnd) && date <= periodEnd) {
          balances[expense.walletId] += expense.kind === 'income' ? expense.amount : -expense.amount;
        }
      }
    }
    return {
      month,
      balances,
      total: wallets.reduce((sum, wallet) => sum + (wallet.isPension || wallet.includeInTotal === false ? 0 : balances[wallet.id]), 0),
      pensionTotal: wallets.reduce((sum, wallet) => sum + (wallet.isPension ? balances[wallet.id] : 0), 0),
    };
  });
}

export function selectProjectionPeriods(projection: ProjectionMonth[], interval: 'monthly' | 'yearly'): ProjectionMonth[] {
  const lastMonth = projection.length - 1;
  return projection.slice(1).filter(({ month }) => interval === 'monthly' || month % 12 === 0 || month === lastMonth);
}