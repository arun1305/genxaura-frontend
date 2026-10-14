import axios from 'axios';
import { API_CONFIG_ERROR } from './config';

/**
 * Extracts a human-readable message from an API error.
 * Nest errors look like `{ statusCode, message, error }` where `message`
 * may be a string or a string[] (validation errors).
 */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: unknown; error?: unknown } | undefined;
    const msg = data?.message;
    if (Array.isArray(msg)) {
      const parts = msg.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
      if (parts.length) return parts.join('; ');
    } else if (typeof msg === 'string' && msg.trim()) {
      return msg;
    }
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
    if (!err.response) {
      if (API_CONFIG_ERROR) return API_CONFIG_ERROR;
      return 'Network error: could not reach the API server.';
    }
    return `${fallback} (HTTP ${err.response.status})`;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function getErrorStatus(err: unknown): number | undefined {
  return axios.isAxiosError(err) ? err.response?.status : undefined;
}

/** Like getErrorMessage but keeps validation messages (string[]) separate. */
export function getErrorMessages(err: unknown, fallback = 'Something went wrong.'): string[] {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: unknown } | undefined)?.message;
    if (Array.isArray(msg)) {
      const parts = msg.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
      if (parts.length) return parts;
    }
  }
  return [getErrorMessage(err, fallback)];
}
