import type { AppSettings, Wallet } from '@/types/finance';
import { walletTypeLabels } from '@/constants/walletTypes';

export function getOwnerLabel(owner: Wallet['owner'], settings: AppSettings): string {
  if (owner === 'shared') return 'משותף';
  if (owner === 'partnerOne') return settings.partnerOneName.trim() || 'בן/בת זוג 1';
  return settings.partnerTwoName.trim() || 'בן/בת זוג 2';
}

export function getWalletDisplayName(wallet: Wallet, settings: AppSettings): string {
  const customName = wallet.name.trim();
  if (customName) return customName;

  const typeLabel = wallet.type === 'other' && wallet.customType?.trim()
    ? wallet.customType.trim()
    : walletTypeLabels[wallet.type];
  return `${typeLabel} - ${getOwnerLabel(wallet.owner, settings)}`;
}