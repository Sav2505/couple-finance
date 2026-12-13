import type { Wallet, WalletLiquidity } from '@/types/finance';

const liquidityPriority: Record<WalletLiquidity, number> = {
  immediate: 0,
  daily: 1,
  weekly: 2,
  monthly: 3,
  other: 4,
};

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
  allocations: WithdrawalAllocation[];
  excludedWalletCount: number;
}

export function calculateWithdrawal(requestedAmount: number, wallets: Wallet[]): WithdrawalPlan {
  const requestedCents = Math.round(requestedAmount * 100);
  const eligibleWallets = wallets
    .filter((wallet): wallet is Wallet & { liquidity: WalletLiquidity } =>
      wallet.type !== 'pensionFund'
      && wallet.liquidity !== 'other'
      && Boolean(wallet.liquidity)
      && Number.isFinite(wallet.balance)
      && wallet.balance > 0)
    .sort((first, second) =>
      liquidityPriority[first.liquidity] - liquidityPriority[second.liquidity]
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

  return {
    requestedAmount,
    availableAmount: availableCents / 100,
    remainingAmount: Math.max(remainingCents, 0) / 100,
    liquidity: remainingCents <= 0 ? allocations.at(-1)?.liquidity ?? null : null,
    allocations,
    excludedWalletCount: wallets.filter((wallet) => wallet.balance > 0
      && (wallet.type === 'pensionFund' || !wallet.liquidity || wallet.liquidity === 'other')).length,
  };
}