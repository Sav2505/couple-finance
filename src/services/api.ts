import axios from 'axios';

const configuredBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

export const api = axios.create({
  baseURL: configuredBaseUrl || undefined,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
    if (!error.response) return 'לא הצלחנו להתחבר לשרת. כדאי לבדוק את החיבור ולנסות שוב.';
    return error.response.data?.message || error.response.data?.error || 'הפעולה לא הצליחה. כדאי לנסות שוב.';
  }

  return error instanceof Error ? error.message : 'אירעה שגיאה לא צפויה.';
}