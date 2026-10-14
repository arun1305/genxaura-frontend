import axios, { AxiosError, AxiosHeaders } from 'axios';
import { getToken, clearToken, LoginRedirectReason } from './auth';
import { API_BASE_URL, API_CONFIG_ERROR } from './config';

export { API_BASE_URL, API_CONFIG_ERROR };

const api = axios.create({ baseURL: API_BASE_URL || undefined, timeout: 30000 });

api.interceptors.request.use((config) => {
  if (API_CONFIG_ERROR) {
    // Never silently fall back to another host in a misconfigured build.
    return Promise.reject(new Error(API_CONFIG_ERROR));
  }
  const token = getToken();
  if (token) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set('Authorization', `Bearer ${token}`);
    config.headers = headers;
  }
  return config;
});

// ─── Session handling ────────────────────────────────────────────────────────

let redirecting = false;

function redirectToLogin(reason: LoginRedirectReason) {
  if (typeof window === 'undefined') return;
  clearToken();
  // Avoid loops: never redirect while already on the login page.
  if (window.location.pathname.startsWith('/login')) return;
  if (redirecting) return;
  redirecting = true;
  window.location.replace(`/login?${reason}=1`);
}

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // /auth/* calls (login, logout) handle their own errors.
    const isAuthCall = url.startsWith('/auth/');
    if (!isAuthCall) {
      const body = error.response?.data as { error?: unknown } | undefined;
      if (status === 401) {
        redirectToLogin('expired');
      } else if (status === 403 && body?.error === 'ACCOUNT_SUSPENDED') {
        redirectToLogin('suspended');
      } else if (status === 403 && url.startsWith('/admin')) {
        redirectToLogin('forbidden');
      }
    }
    return Promise.reject(error);
  }
);

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Paginated {
  total: number;
  page: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  isAdmin: boolean;
  isOnboarded: boolean;
}

export interface AuthResponse {
  success: boolean;
  data: {
    tokens: { accessToken: string; refreshToken: string };
    isNew: boolean;
    user: AuthUser;
  };
}

export type UserStatus = 'active' | 'suspended' | 'banned' | 'shadow_banned' | 'deactivated';
export type Tier = 'free' | 'gold' | 'platinum';

export interface AdminUser {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  isBanned: boolean;
  isShadowBanned: boolean;
  isAdmin: boolean;
  isActive: boolean;
  strikeCount: number;
  tier: Tier | null;
  banExpiresAt: string | null;
  createdAt: string | null;
  lastActive: string | null;
  photoUrl: string | null;
}

export interface UsersResponse extends Paginated {
  users: AdminUser[];
}

export type ReportStatusFilter = 'pending' | 'under_review' | 'resolved' | 'all';

export interface AdminReport {
  _id: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | string;
  status: string;
  details?: string | null;
  createdAt: string;
  reporter: { userId: string; name: string | null } | null;
  reportedUser: { userId: string; name: string | null; photoUrl: string | null } | null;
}

export interface ReportsResponse extends Paginated {
  reports: AdminReport[];
}

export interface QueuePhoto {
  url: string;
  storagePath: string;
  order: number;
  isMain: boolean;
  verificationStatus: string;
}

export interface PhotoQueueItem {
  userId: string;
  name: string | null;
  photos: QueuePhoto[];
}

export interface PhotoQueueResponse extends Paginated {
  items: PhotoQueueItem[];
}

export type VerificationType = 'liveness' | 'id';

export interface VerificationItem {
  userId: string;
  name: string | null;
  profilePhotoUrl: string | null;
  type: VerificationType;
  status: string;
  idType: string | null;
  documentUrl: string | null;
  selfieUrl: string | null;
  submittedAt: string | null;
  attemptCount: number | null;
}

export interface VerificationsResponse extends Paginated {
  items: VerificationItem[];
}

export interface SubscriptionStats {
  totalPaid: number;
  byTier: { free: number; gold: number; platinum: number };
  newThisMonth: number;
  churned: number;
  estimatedMRR: number;
}

export interface Metrics {
  dau: number;
  mau: number;
  swipeVolume24h: number;
  likeRatio: number;
  matchRate: number;
  messageRate: number;
  conversionRate: number;
  reportsToday: number;
  reportRate: number;
  retention: { d1: number; d7: number; d30: number };
}

export type BroadcastType = 'announcement' | 'promotional' | 'system';

export interface Broadcast {
  _id: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  type: BroadcastType;
  status?: string;
  publishedAt?: string;
  expiresAt?: string;
}

export interface BroadcastsResponse extends Paginated {
  broadcasts: Broadcast[];
}

export interface CreateBroadcastPayload {
  title: string;
  body: string;
  type: BroadcastType;
  ctaLabel?: string;
  ctaUrl?: string;
  expiresAt?: string;
}

const PAGE_SIZE = 20;

// ─── Auth ────────────────────────────────────────────────────────────────────

export const loginAdmin = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password });

/** Best-effort server-side logout; never throws. */
export const logoutAdmin = async (): Promise<void> => {
  if (!getToken()) return;
  try {
    await api.post('/auth/logout', undefined, { timeout: 5000 });
  } catch {
    // ignore — the local session is cleared regardless
  }
};

// ─── Metrics ─────────────────────────────────────────────────────────────────

export const getMetrics = () => api.get<Partial<Metrics>>('/admin/metrics');

// ─── Users ───────────────────────────────────────────────────────────────────

export const searchUsers = (q: string, page = 1) =>
  api.get<UsersResponse>('/admin/users', { params: { q, page, limit: PAGE_SIZE } });

export const getUserDetail = (userId: string) => api.get(`/admin/users/${userId}`);

export const banUser = (userId: string, reason: string, permanent: boolean) =>
  api.post(`/admin/users/${userId}/ban`, { reason, permanent });

export const shadowBanUser = (userId: string) =>
  api.post(`/admin/users/${userId}/shadow-ban`);

export const unbanUser = (userId: string) => api.post(`/admin/users/${userId}/unban`);

export const grantSubscription = (userId: string, tier: Tier, durationDays: number) =>
  api.post(`/admin/users/${userId}/subscription`, { tier, durationDays });

// ─── Reports ─────────────────────────────────────────────────────────────────

export const getReports = (status: ReportStatusFilter = 'pending', page = 1) =>
  api.get<ReportsResponse>('/admin/reports', { params: { status, page, limit: PAGE_SIZE } });

export const triageReport = (
  reportId: string,
  action: 'accept' | 'dismiss' | 'escalate',
  note?: string
) => api.post(`/admin/reports/${reportId}/triage`, note ? { action, note } : { action });

// ─── Photos ──────────────────────────────────────────────────────────────────

export const getPhotoQueue = (page = 1) =>
  api.get<PhotoQueueResponse>('/admin/photos', { params: { page, limit: PAGE_SIZE } });

export const moderatePhoto = (
  userId: string,
  storagePath: string,
  action: 'approve' | 'reject',
  reason?: string
) =>
  api.post('/admin/photos/moderate', {
    userId,
    storagePath,
    action,
    ...(reason ? { reason } : {}),
  });

// ─── Verifications ───────────────────────────────────────────────────────────

export const getVerifications = (type: VerificationType, page = 1) =>
  api.get<VerificationsResponse>('/admin/verifications', {
    params: { status: 'pending', type, page, limit: PAGE_SIZE },
  });

export const approveVerification = (userId: string, type: VerificationType) =>
  api.post(`/admin/verifications/${userId}/${type}/approve`);

export const rejectVerification = (userId: string, type: VerificationType, reason: string) =>
  api.post(`/admin/verifications/${userId}/${type}/reject`, { reason });

// ─── Subscriptions ───────────────────────────────────────────────────────────

export const getSubscriptionStats = () =>
  api.get<Partial<SubscriptionStats>>('/admin/subscriptions');

// ─── Broadcasts ──────────────────────────────────────────────────────────────

export const getBroadcasts = (page = 1) =>
  api.get<BroadcastsResponse>('/admin/broadcasts', { params: { page, limit: PAGE_SIZE } });

export const createBroadcast = (data: CreateBroadcastPayload) =>
  api.post('/admin/broadcasts', data);

export default api;

/** Normalizes pagination fields of a list response (tolerates missing keys). */
export function readPageInfo(d: Partial<Paginated> | null | undefined, requestedPage: number): Paginated {
  const total = typeof d?.total === 'number' && d.total >= 0 ? d.total : 0;
  const page = typeof d?.page === 'number' && d.page >= 1 ? d.page : requestedPage;
  const totalPages =
    typeof d?.totalPages === 'number' && d.totalPages >= 1 ? d.totalPages : 1;
  return { total, page, totalPages };
}
