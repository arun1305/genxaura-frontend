import axios from 'axios';
import { getToken } from './auth';

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth
export const loginAdmin = (email: string, password: string) =>
  api.post('/auth/login', { email, password });

// Metrics
export const getMetrics = () => api.get('/admin/metrics');

// Users
export const searchUsers = (q: string, page = 1) =>
  api.get('/admin/users', { params: { q, page, limit: 20 } });

export const getUserDetail = (userId: string) =>
  api.get(`/admin/users/${userId}`);

export const banUser = (userId: string, reason: string, permanent: boolean) =>
  api.post(`/admin/users/${userId}/ban`, { reason, permanent });

export const shadowBanUser = (userId: string) =>
  api.post(`/admin/users/${userId}/shadow-ban`);

export const unbanUser = (userId: string) =>
  api.post(`/admin/users/${userId}/unban`);

// Reports
export const getReports = (status = 'pending', page = 1) =>
  api.get('/admin/reports', { params: { status, page, limit: 20 } });

export const triageReport = (reportId: string, action: string, note: string) =>
  api.post(`/admin/reports/${reportId}/triage`, { action, note });

// Photos
export const getPhotoQueue = (page = 1) =>
  api.get('/admin/photos', { params: { page, limit: 20 } });

export const moderatePhoto = (
  userId: string,
  storagePath: string,
  action: string,
  reason?: string
) => api.post('/admin/photos/moderate', { userId, storagePath, action, reason });

// Subscriptions
export const getSubscriptionStats = () => api.get('/admin/subscriptions');

// Broadcasts
export const getBroadcasts = (page = 1) =>
  api.get('/admin/broadcasts', { params: { page, limit: 20 } });

export const createBroadcast = (data: object) =>
  api.post('/admin/broadcasts', data);

export default api;
