'use client';

import { useEffect, useState, useCallback } from 'react';
import { searchUsers, banUser, shadowBanUser, unbanUser } from '@/lib/api';

interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  status: 'active' | 'banned' | 'shadowBanned';
  tier: 'free' | 'gold' | 'platinum';
  strikeCount: number;
  createdAt: string;
}

interface PaginationMeta {
  page: number;
  totalPages: number;
  total: number;
}

interface BanModal {
  userId: string;
  userName: string;
}

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-green-900/40 text-green-400 border border-green-700/50',
  banned: 'bg-red-900/40 text-red-400 border border-red-700/50',
  shadowBanned: 'bg-orange-900/40 text-orange-400 border border-orange-700/50',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  banned: 'Banned',
  shadowBanned: 'Shadow Banned',
};

const TIER_BADGE: Record<string, string> = {
  free: 'bg-gray-800 text-gray-400 border border-gray-600/50',
  gold: 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/50',
  platinum: 'bg-purple-900/40 text-purple-400 border border-purple-700/50',
};

function Badge({ className, label }: { className: string; label: string }) {
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {label}
    </span>
  );
}

export default function UsersPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Ban modal state
  const [banModal, setBanModal] = useState<BanModal | null>(null);
  const [banReason, setBanReason] = useState('');
  const [banPermanent, setBanPermanent] = useState(false);
  const [banLoading, setBanLoading] = useState(false);
  const [banError, setBanError] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 400);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchUsers = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError('');
      try {
        const res = await searchUsers(debouncedQuery, page);
        const d = res.data?.data ?? res.data;
        setUsers(d.users ?? d.items ?? d);
        if (d.meta) setMeta(d.meta);
        else if (d.pagination) setMeta(d.pagination);
      } catch {
        setError('Failed to load users.');
      } finally {
        setLoading(false);
      }
    },
    [debouncedQuery]
  );

  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  const handleShadowBan = async (userId: string) => {
    setActionLoading(userId + '-shadow');
    try {
      await shadowBanUser(userId);
      await fetchUsers(meta.page);
    } catch {
      alert('Failed to shadow ban user.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnban = async (userId: string) => {
    setActionLoading(userId + '-unban');
    try {
      await unbanUser(userId);
      await fetchUsers(meta.page);
    } catch {
      alert('Failed to unban user.');
    } finally {
      setActionLoading(null);
    }
  };

  const openBanModal = (user: User) => {
    setBanModal({ userId: user.id, userName: user.name });
    setBanReason('');
    setBanPermanent(false);
    setBanError('');
  };

  const handleBanSubmit = async () => {
    if (!banModal) return;
    if (!banReason.trim()) {
      setBanError('Please provide a reason.');
      return;
    }
    setBanLoading(true);
    setBanError('');
    try {
      await banUser(banModal.userId, banReason.trim(), banPermanent);
      setBanModal(null);
      await fetchUsers(meta.page);
    } catch {
      setBanError('Failed to ban user.');
    } finally {
      setBanLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Users</h1>
          <p className="text-muted text-sm mt-1">Search and manage user accounts</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted text-sm">
          🔍
        </span>
        <input
          type="text"
          placeholder="Search by name, email or phone..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-3 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-3 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-6 py-4 text-muted font-medium">Name</th>
                <th className="text-left px-6 py-4 text-muted font-medium">
                  Email / Phone
                </th>
                <th className="text-left px-6 py-4 text-muted font-medium">Status</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Tier</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Strikes</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Joined</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="inline-block w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-muted">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-text">{user.name}</td>
                    <td className="px-6 py-4 text-muted">
                      {user.email || user.phone || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        className={STATUS_BADGE[user.status] || STATUS_BADGE.active}
                        label={STATUS_LABEL[user.status] || user.status}
                      />
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        className={TIER_BADGE[user.tier] || TIER_BADGE.free}
                        label={
                          user.tier.charAt(0).toUpperCase() + user.tier.slice(1)
                        }
                      />
                    </td>
                    <td className="px-6 py-4 text-text">{user.strikeCount ?? 0}</td>
                    <td className="px-6 py-4 text-muted">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openBanModal(user)}
                          disabled={!!actionLoading}
                          className="px-3 py-1.5 text-xs bg-red-900/40 hover:bg-red-900/60 text-red-400 border border-red-700/50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          Ban
                        </button>
                        <button
                          onClick={() => handleShadowBan(user.id)}
                          disabled={actionLoading === user.id + '-shadow'}
                          className="px-3 py-1.5 text-xs bg-orange-900/40 hover:bg-orange-900/60 text-orange-400 border border-orange-700/50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {actionLoading === user.id + '-shadow' ? '...' : 'Shadow Ban'}
                        </button>
                        <button
                          onClick={() => handleUnban(user.id)}
                          disabled={actionLoading === user.id + '-unban'}
                          className="px-3 py-1.5 text-xs bg-green-900/40 hover:bg-green-900/60 text-green-400 border border-green-700/50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {actionLoading === user.id + '-unban' ? '...' : 'Unban'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-border">
            <span className="text-muted text-sm">
              Page {meta.page} of {meta.totalPages} ({meta.total} users)
            </span>
            <div className="flex gap-2">
              <button
                disabled={meta.page <= 1}
                onClick={() => fetchUsers(meta.page - 1)}
                className="px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <button
                disabled={meta.page >= meta.totalPages}
                onClick={() => fetchUsers(meta.page + 1)}
                className="px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ban Modal */}
      {banModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-semibold text-text mb-1">Ban User</h3>
            <p className="text-muted text-sm mb-5">
              Banning{' '}
              <span className="text-text font-medium">{banModal.userName}</span>
            </p>

            {banError && (
              <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
                {banError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1.5">
                  Reason
                </label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Describe the reason for ban..."
                  rows={3}
                  className="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary resize-none text-sm"
                />
              </div>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={banPermanent}
                  onChange={(e) => setBanPermanent(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm text-text">Permanent ban</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setBanModal(null)}
                className="flex-1 py-2.5 text-sm border border-border rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleBanSubmit}
                disabled={banLoading}
                className="flex-1 py-2.5 text-sm bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white font-medium rounded-lg transition-colors"
              >
                {banLoading ? 'Banning...' : 'Confirm Ban'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
