// NEXT_PUBLIC_* variables are inlined at build time.
const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Base URL of the backend API (including the `/api/v1` prefix).
 * Empty string when a production build was made without NEXT_PUBLIC_API_URL.
 */
export const API_BASE_URL: string =
  rawApiUrl || (isProduction ? '' : 'http://localhost:3000/api/v1');

/** Non-null when the app is misconfigured and must not call any API. */
export const API_CONFIG_ERROR: string | null = API_BASE_URL
  ? null
  : 'Configuration error: NEXT_PUBLIC_API_URL is not set. This build cannot reach the GenXAura API. ' +
    'Set NEXT_PUBLIC_API_URL (e.g. https://api.example.com/api/v1) and rebuild.';
