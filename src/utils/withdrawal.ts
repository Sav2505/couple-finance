import type { Wallet, WalletLiquidity } from '@/types/finance';
import { isPensionWalletType } from '../types/finance.ts';
import dayjs from 'dayjs';

function liquidityTime(wallet: Wallet, today: Date): number {
  const date = new Date(today);
  switch (wallet.liquidity) {
    case 'immediate': break;
    case 'daily': date.setDate(date.getDate() + 1); break;
    case 'weekly': date.setDate(date.getDate() + 7); break;
    case 'monthly': return dayjs(date).add(1, 'month').valueOf();
    case 'yearly': return dayjs(date).add(1, 'year').valueOf();
    case 'date': {
      if (!wallet.liquidityDate || !/^\d{4}-\d{2}-\d{2}$/.test(wallet.liquidityDate)) return Infinity;
      const selected = new Date(`${wallet.liquidityDate}T00:00:00`);
      return Number.isNaN(selected.getTime()) || dayjs(selected).format('YYYY-MM-DD') !== wallet.liquidityDate ? Infinity : Math.max(today.getTime(), selected.getTime());
    }
    default: return Infinity;
  }
  return date.getTime();
}

function withdrawalPriority(wallet: Wallet): number {
  if (wallet.type === 'checking') return 0;
  if (wallet.type === 'cash') return 1;
  if (wallet.type === 'studyFund') return 3;
  return 2;
}

export interface WithdrawalAllocation {
  wallet: Wallet;
  amount: number;
  liquidity: WalletLiquidity;
}

export interface WithdrawalPlan {
  requestedAmount: number;
  availableAmount: number;
  remainingAmount: number;
  liquidity: WalletLiquidity | null;
  liquidityWallet: Wallet | null;
  allocations: WithdrawalAllocation[];
  excludedWalletCount: number;
  notYetAvailableCount: number;
}

export function calculateWithdrawal(requestedAmount: number, wallets: Wallet[], withdrawalDate?: Date): WithdrawalPlan {
  const requestedCents = Math.round(requestedAmount * 100);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadline = withdrawalDate ? new Date(withdrawalDate).setHours(0, 0, 0, 0) : Infinity;
  const eligibleWallets = wallets
    .filter((wallet): wallet is Wallet & { liquidity: WalletLiquidity } =>
      !isPensionWalletType(wallet.type)
      && wallet.liquidity !== 'other'
      && Boolean(wallet.liquidity)
      && Number.isFinite(liquidityTime(wallet, today))
      && liquidityTime(wallet, today) <= deadline
      && Number.isFinite(wallet.balance)
      && wallet.balance > 0)
    .sort((first, second) =>
      withdrawalPriority(first) - withdrawalPriority(second)
      || liquidityTime(first, today) - liquidityTime(second, today)
      || second.balance - first.balance,
    );
  const availableCents = eligibleWallets.reduce((sum, wallet) => sum + Math.round(wallet.balance * 100), 0);
  let remainingCents = requestedCents;
  const allocations: WithdrawalAllocation[] = [];

  for (const wallet of eligibleWallets) {
    if (remainingCents <= 0) break;
    const balanceCents = Math.round(wallet.balance * 100);
    const amountCents = Math.min(balanceCents, remainingCents);
    allocations.push({ wallet, amount: amountCents / 100, liquidity: wallet.liquidity });
    remainingCents -= amountCents;
  }

  const liquidityWallet = remainingCents <= 0 ? allocations.reduce<Wallet | null>((latest, allocation) =>
    !latest || liquidityTime(allocation.wallet, today) > liquidityTime(latest, today) ? allocation.wallet : latest, null) : null;

  return {
    requestedAmount,
    availableAmount: availableCents / 100,
    remainingAmount: Math.max(remainingCents, 0) / 100,
    liquidity: liquidityWallet?.liquidity ?? null,
    liquidityWallet,
    allocations,
    excludedWalletCount: wallets.filter((wallet) => wallet.balance > 0
      && (isPensionWalletType(wallet.type) || !Number.isFinite(liquidityTime(wallet, today)))).length,
    notYetAvailableCount: wallets.filter((wallet) => wallet.balance > 0 && !isPensionWalletType(wallet.type)
      && Number.isFinite(liquidityTime(wallet, today)) && liquidityTime(wallet, today) > deadline).length,
  };
}