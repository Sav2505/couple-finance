import { useCallback, useEffect, useState } from 'react';
import { financeApi } from '@/services/financeApi';
import { getErrorMessage } from '@/services/api';
import type { AppSettings, PlanningSettings, SettingsInput, Wallet, WalletHistory, WalletInput } from '@/types/finance';

const defaultSettings: AppSettings = {
  id: 1,
  partnerOneName: '',
  partnerTwoName: '',
  currency: 'ILS',
  updatedAt: null,
};

export function useFinanceData() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [history, setHistory] = useState<WalletHistory[]>([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await financeApi.getSnapshot();
      setWallets(snapshot.wallets);
      setHistory(snapshot.history);
      setSettings(snapshot.settings);
      setHasLoaded(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function saveWallet(input: WalletInput, wallet?: Wallet): Promise<boolean> {
    const optionalAmounts = [input.monthlyContribution, input.managementFeeFromBalance, input.managementFeeFromDeposit];
    const invalidOptionalAmount = optionalAmounts.some((value) => value !== undefined && (!Number.isFinite(value) || value < 0));
    const invalidFee = [input.managementFeeFromBalance, input.managementFeeFromDeposit]
      .some((value) => value !== undefined && value > 100);

    if (!Number.isFinite(input.balance) || !input.type || !input.owner || invalidOptionalAmount || invalidFee) {
      setError('צריך למלא סוג, סכום ובעלות תקינים.');
      return false;
    }

    setSaving(true);
    setError(null);
    try {
      let savedWallet: Wallet;
      let savedHistory: WalletHistory | undefined;
      if (wallet) {
        const result = await financeApi.updateWallet(wallet, { ...input, name: input.name.trim() });
        savedWallet = result.wallet;
        savedHistory = result.history;
      } else {
        savedWallet = await financeApi.createWallet({ ...input, name: input.name.trim() });
      }

      setWallets((current) => wallet
        ? current.map((item) => item.id === savedWallet.id ? savedWallet : item)
        : [savedWallet, ...current]);
      if (savedHistory) setHistory((current) => [savedHistory, ...current]);
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function removeWallet(walletId: number): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      await financeApi.deleteWallet(walletId, history);
      setWallets((current) => current.filter((wallet) => wallet.id !== walletId));
      setHistory((current) => current.filter((entry) => entry.walletId !== walletId));
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      await refresh();
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(input: SettingsInput): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const savedSettings = await financeApi.updateSettings(input);
      setSettings(savedSettings);
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function savePlanning(input: PlanningSettings): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      setSettings(await financeApi.updatePlanning(input));
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { wallets, history, settings, loading, hasLoaded, saving, error, refresh, saveWallet, removeWallet, saveSettings, savePlanning, setError };
}