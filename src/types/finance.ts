export const walletTypes = [
  'checking',
  'jointAccount',
  'personalAccount',
  'bankSavings',
  'deposit',
  'studyFund',
  'providentFund',
  'investmentProvidentFund',
  'pensionFund',
  'pensionSavings',
  'investmentPortfolio',
  'cash',
  'other',
] as const;

export type WalletType = (typeof walletTypes)[number];
export function isPensionWalletType(type: WalletType): boolean {
  return type === 'pensionFund' || type === 'pensionSavings';
}
export type WalletOwner = 'shared' | 'partnerOne' | 'partnerTwo';
export type WalletLiquidity = 'immediate' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'date' | 'other';

export interface Wallet {
  id: number;
  name: string;
  type: WalletType;
  customType?: string;
  balance: number;
  owner: WalletOwner;
  liquidity?: WalletLiquidity;
  liquidityDate?: string | null;
  company?: string;
  track?: string;
  monthlyContribution?: number;
  managementFeeFromBalance?: number;
  managementFeeFromDeposit?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WalletHistory {
  id: number;
  walletId: number;
  previousBalance: number;
  newBalance: number;
  updatedAt: string;
}

export interface AppSettings {
  id: number;
  partnerOneName: string;
  partnerTwoName: string;
  currency: string;
  updatedAt: string | null;
  planning?: PlanningSettings;
}

export interface PlanningSettings {
  monthlyIncome: number;
  monthlyExpenses: number;
  checkingWalletId?: number;
  forecastPeriod?: { value: number; unit: 'months' | 'years' };
  wallets: Record<number, { annualReturn?: number; monthlyContribution: number; externalContribution?: number }>;
  plannedExpenses?: PlannedExpense[];
  plannedIncomes?: PlannedIncome[];
}

export interface PlannedExpense {
  id: string;
  reason: string;
  amount: number;
  date: string;
  walletId: number;
  notes?: string;
}

export interface PlannedIncome {
  id: string;
  source: string;
  amount: number;
  date: string;
  walletId: number;
  notes?: string;
}

export type WalletInput = Omit<Wallet, 'id' | 'createdAt' | 'updatedAt'>;
export type SettingsInput = Pick<AppSettings, 'partnerOneName' | 'partnerTwoName' | 'currency'>;