const TOKEN_KEY = 'admin_token';

export const getToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token: string): void => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage unavailable (private mode etc.) — session will not persist
  }
};

export const clearToken = (): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
};

/** Reasons the app can send the user back to /login with (`/login?reason=...`). */
export type LoginRedirectReason = 'expired' | 'forbidden' | 'suspended';

export const LOGIN_REASON_MESSAGES: Record<LoginRedirectReason, string> = {
  expired: 'Your session has expired. Please sign in again.',
  forbidden: 'You are not authorized to access the admin dashboard.',
  suspended: 'This account has been suspended.',
};
