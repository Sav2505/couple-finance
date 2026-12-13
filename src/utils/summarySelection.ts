import { authTokenKey } from '@/services/api';

export function getSelectionKey(): string | null {
  try {
    const token = localStorage.getItem(authTokenKey);
    const payload = token?.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    if (!payload) return null;
    const bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
    const session = JSON.parse(new TextDecoder().decode(bytes));
    return typeof session.username === 'string' ? `couple-finance:summary-excluded:${session.username}` : null;
  } catch {
    return null;
  }
}

export function readExcludedWallets(key: string | null): number[] {
  try {
    const stored: unknown = key ? JSON.parse(localStorage.getItem(key) ?? '[]') : [];
    return Array.isArray(stored) ? stored.filter((id): id is number => Number.isSafeInteger(id)) : [];
  } catch {
    return [];
  }
}