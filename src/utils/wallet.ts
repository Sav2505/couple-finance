import type { AppSettings, Wallet } from '@/types/finance';
import { walletLiquidityLabels, walletTypeLabels } from '@/constants/walletTypes';
import dayjs from 'dayjs';

export function getWalletLiquidityLabel(wallet: Wallet): string {
  if (wallet.type === 'pensionFund') return walletLiquidityLabels.other;
  if (!wallet.liquidity) return 'לא הוגדרה';
  if (wallet.liquidity === 'date') {
    const date = dayjs(wallet.liquidityDate);
    return wallet.liquidityDate && date.isValid() ? `בתאריך ${date.format('DD/MM/YYYY')}` : 'תאריך לא הוגדר';
  }
  return walletLiquidityLabels[wallet.liquidity];
}

export function getOwnerLabel(owner: Wallet['owner'], settings: AppSettings): string {
  if (owner === 'shared') return 'משותף';
  if (owner === 'partnerOne') return settings.partnerOneName.trim() || 'בן/בת זוג 1';
  return settings.partnerTwoName.trim() || 'בן/בת זוג 2';
}

export function getWalletTypeOwnerLabel(wallet: Wallet, settings: AppSettings): string {
  const typeLabel = wallet.type === 'other' && wallet.customType?.trim()
    ? wallet.customType.trim()
    : walletTypeLabels[wallet.type];
  return `${typeLabel} - ${getOwnerLabel(wallet.owner, settings)}`;
}

export function getWalletDisplayName(wallet: Wallet, settings: AppSettings): string {
  return wallet.name.trim() || getWalletTypeOwnerLabel(wallet, settings);
}