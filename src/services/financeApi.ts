import { api } from './api';
import type { AppSettings, PlanningSettings, SettingsInput, Wallet, WalletHistory, WalletInput } from '@/types/finance';

const settingsId = 1;

export const financeApi = {
  async getSnapshot(): Promise<{ wallets: Wallet[]; history: WalletHistory[]; settings: AppSettings }> {
    const [walletsResponse, historyResponse, settingsResponse] = await Promise.all([
      api.get<Wallet[]>('/wallets'),
      api.get<WalletHistory[]>('/history'),
      api.get<AppSettings>(`/settings/${settingsId}`),
    ]);

    return {
      wallets: walletsResponse.data,
      history: historyResponse.data,
      settings: settingsResponse.data,
    };
  },

  async createWallet(input: WalletInput): Promise<Wallet> {
    const now = new Date().toISOString();
    const response = await api.post<Wallet>('/wallets', { ...input, createdAt: now, updatedAt: now });
    return response.data;
  },

  async updateWallet(wallet: Wallet, input: WalletInput): Promise<{ wallet: Wallet; history?: WalletHistory }> {
    const updatedAt = new Date().toISOString();
    const response = await api.patch<Wallet>(`/wallets/${wallet.id}`, { ...input, updatedAt });
    const updatedWallet = response.data;
    let historyEntry: WalletHistory | undefined;

    if (wallet.balance !== input.balance) {
      try {
        const historyResponse = await api.post<WalletHistory>('/history', {
          walletId: wallet.id,
          previousBalance: wallet.balance,
          newBalance: input.balance,
          updatedAt,
        });
        historyEntry = historyResponse.data;
      } catch (error) {
        try {
          await api.patch(`/wallets/${wallet.id}`, { balance: wallet.balance, updatedAt: wallet.updatedAt });
        } catch {
          throw new Error('היתרה נשמרה אך היסטוריית העדכון לא נשמרה. כדאי לרענן ולבדוק את הקופה.');
        }
        throw error;
      }
    }

    return { wallet: updatedWallet, history: historyEntry };
  },

  async deleteWallet(walletId: number, walletHistory: WalletHistory[]): Promise<void> {
    const relatedHistory = walletHistory.filter((entry) => entry.walletId === walletId);
    for (const entry of relatedHistory) {
      await api.delete(`/history/${entry.id}`);
    }
    await api.delete(`/wallets/${walletId}`);
  },

  async updateSettings(input: SettingsInput): Promise<AppSettings> {
    const response = await api.patch<AppSettings>(`/settings/${settingsId}`, {
      ...input,
      updatedAt: new Date().toISOString(),
    });
    return response.data;
  },

  async updatePlanning(planning: PlanningSettings): Promise<AppSettings> {
    const response = await api.patch<AppSettings>(`/settings/${settingsId}`, {
      planning,
      updatedAt: new Date().toISOString(),
    });
    return response.data;
  },
};