import axios from 'axios';

const configuredBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');
export const authTokenKey = 'couple-finance.auth-token';

export const api = axios.create({
  baseURL: configuredBaseUrl || undefined,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(authTokenKey);
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error)
    && error.response?.status === 401
    && !error.config?.url?.endsWith('/auth/login')) {
    localStorage.removeItem(authTokenKey);
    window.dispatchEvent(new Event('couple-finance:unauthorized'));
  }

  return Promise.reject(error);
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
    if (!error.response) return 'לא הצלחנו להתחבר לשרת. כדאי לבדוק את החיבור ולנסות שוב.';
    return error.response.data?.message || error.response.data?.error || 'הפעולה לא הצליחה. כדאי לנסות שוב.';
  }

  return error instanceof Error ? error.message : 'אירעה שגיאה לא צפויה.';
}