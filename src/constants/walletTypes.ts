import type { WalletLiquidity, WalletType } from '@/types/finance';

export const walletTypeLabels: Record<WalletType, string> = {
  checking: 'עו"ש',
  jointAccount: 'חשבון משותף',
  personalAccount: 'חשבון אישי',
  bankSavings: 'חיסכון בבנק',
  deposit: 'פיקדון',
  studyFund: 'קרן השתלמות',
  providentFund: 'קופת גמל',
  investmentProvidentFund: 'קופת גמל להשקעה',
  pensionFund: 'קרן פנסיה',
  pensionSavings: 'חיסכון פנסיוני',
  investmentPortfolio: 'תיק השקעות',
  cash: 'מזומן',
  other: 'אחר',
};

export const walletTypeOptions = Object.entries(walletTypeLabels) as [WalletType, string][];

export const currencyOptions = [
  { value: 'ILS', label: 'שקל חדש (₪)' },
  { value: 'USD', label: 'דולר אמריקאי ($)' },
  { value: 'EUR', label: 'אירו (€)' },
  { value: 'GBP', label: 'לירה שטרלינג (£)' },
];

export const walletLiquidityLabels: Record<WalletLiquidity, string> = {
  immediate: 'מיידית',
  daily: 'יומית',
  weekly: 'שבועית',
  monthly: 'חודשית',
  yearly: 'שנתית',
  date: 'בתאריך',
  other: 'אחר',
};

export const walletLiquidityOptions = Object.entries(walletLiquidityLabels) as [WalletLiquidity, string][];

export const walletTypeDefaultLiquidity: Record<WalletType, WalletLiquidity> = {
  checking: 'immediate',
  jointAccount: 'immediate',
  personalAccount: 'immediate',
  bankSavings: 'daily',
  deposit: 'monthly',
  studyFund: 'daily',
  providentFund: 'daily',
  investmentProvidentFund: 'daily',
  pensionFund: 'other',
  pensionSavings: 'daily',
  investmentPortfolio: 'daily',
  cash: 'immediate',
  other: 'monthly',
};