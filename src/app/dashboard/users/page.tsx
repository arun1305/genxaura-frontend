'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  searchUsers,
  banUser,
  shadowBanUser,
  unbanUser,
  grantSubscription,
  readPageInfo,
  AdminUser,
  Paginated,
  Tier,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import {
  Avatar,
  Badge,
  ErrorState,
  Modal,
  Notice,
  Pagination,
  Spinner,
  cancelButtonClass,
  formatDate,
  inputClass,
} from '@/components/ui';

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-green-900/40 text-green-400 border border-green-700/50',
  suspended: 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/50',
  banned: 'bg-red-900/40 text-red-400 border border-red-700/50',
  shadow_banned: 'bg-orange-900/40 text-orange-400 border border-orange-700/50',
  deactivated: 'bg-gray-800 text-gray-400 border border-gray-600/50',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  suspended: 'Suspended',
  banned: 'Banned',
  shadow_banned: 'Shadow Banned',
  deactivated: 'Deactivated',
};

const TIER_BADGE: Record<string, string> = {
  free: 'bg-gray-800 text-gray-400 border border-gray-600/50',
  gold: 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/50',
  platinum: 'bg-purple-900/40 text-purple-400 border border-purple-700/50',
};

const TIERS: Tier[] = ['free', 'gold', 'platinum'];

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

interface TargetUser {
  userId: string;
  userName: string;
}

export default function UsersPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [meta, setMeta] = useState<Paginated>({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; message: string } | null>(
    null
  );
  const requestId = useRef(0);

  // Ban modal state
  const [banModal, setBanModal] = useState<TargetUser | null>(null);
  const [banReason, setBanReason] = useState('');
  const [banPermanent, setBanPermanent] = useState(false);
  const [banLoading, setBanLoading] = useState(false);
  const [banError, setBanError] = useState('');

  // Grant subscription modal state
  const [grantModal, setGrantModal] = useState<TargetUser | null>(null);
  const [grantTier, setGrantTier] = useState<Tier>('gold');
  const [grantDays, setGrantDays] = useState('30');
  const [grantLoading, setGrantLoading] = useState(false);
  const [grantError, setGrantError] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchUsers = useCallback(
    async (page = 1) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');
      try {
        const res = await searchUsers(debouncedQuery, page);
        if (id !== requestId.current) return;
        const d = res.data;
        const info = readPageInfo(d, page);
        // Page no longer exists (e.g. last item on the last page was removed)
        if (page > 1 && info.totalPages < page && info.total > 0) {
          void fetchUsers(info.totalPages);
          return;
        }
        setUsers(Array.isArray(d?.users) ? d.users : []);
        setMeta(info);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(getErrorMessage(err, 'Failed to load users.'));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [debouncedQuery]
  );

  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  const runAction = async (
    key: string,
    fn: () => Promise<unknown>,
    successMsg: string,
    failMsg: string
  ) => {
    setActionLoading(key);
    setNotice(null);
    try {
      await fn();
      setNotice({ kind: 'success', message: successMsg });
      await fetchUsers(meta.page);
    } catch (err) {
      setNotice({ kind: 'error', message: getErrorMessage(err, failMsg) });
    } finally {
      setActionLoading(null);
    }
  };

  const handleShadowBan = (user: AdminUser) =>
    runAction(
      user.userId + '-shadow',
      () => shadowBanUser(user.userId),
      `${user.name || 'User'} has been shadow banned.`,
      'Failed to shadow ban user.'
    );

  const handleUnban = (user: AdminUser) =>
    runAction(
      user.userId + '-unban',
      () => unbanUser(user.userId),
      `${user.name || 'User'} has been unbanned.`,
      'Failed to unban user.'
    );

  const openBanModal = (user: AdminUser) => {
    setBanModal({ userId: user.userId, userName: user.name || 'Unnamed user' });
    setBanReason('');
    setBanPermanent(false);
    setBanError('');
  };

  const closeBanModal = useCallback(() => {
    if (!banLoading) setBanModal(null);
  }, [banLoading]);

  const handleBanSubmit = async () => {
    if (!banModal) return;
    const reason = banReason.trim();
    if (!reason) {
      setBanError('A reason is required.');
      return;
    }
    setBanLoading(true);
    setBanError('');
    try {
      await banUser(banModal.userId, reason, banPermanent);
      setNotice({
        kind: 'success',
        message: `${banModal.userName} has been ${banPermanent ? 'permanently banned' : 'suspended for 30 days'}.`,
      });
      setBanModal(null);
      await fetchUsers(meta.page);
    } catch (err) {
      setBanError(getErrorMessage(err, 'Failed to ban user.'));
    } finally {
      setBanLoading(false);
    }
  };

  const openGrantModal = (user: AdminUser) => {
    setGrantModal({ userId: user.userId, userName: user.name || 'Unnamed user' });
    setGrantTier(user.tier && user.tier !== 'free' ? user.tier : 'gold');
    setGrantDays('30');
    setGrantError('');
  };

  const closeGrantModal = useCallback(() => {
    if (!grantLoading) setGrantModal(null);
  }, [grantLoading]);

  const handleGrantSubmit = async () => {
    if (!grantModal) return;
    const days = Number(grantDays);
    if (!TIERS.includes(grantTier)) {
      setGrantError('Select a valid tier.');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setGrantError('Duration must be a whole number of days between 1 and 365.');
      return;
    }
    setGrantLoading(true);
    setGrantError('');
    try {
      await grantSubscription(grantModal.userId, grantTier, days);
      setNotice({
        kind: 'success',
        message: `Granted ${capitalize(grantTier)} for ${days} day${days === 1 ? '' : 's'} to ${grantModal.userName}.`,
      });
      setGrantModal(null);
      await fetchUsers(meta.page);
    } catch (err) {
      setGrantError(getErrorMessage(err, 'Failed to grant subscription.'));
    } finally {
      setGrantLoading(false);
    }
  };

  const actionBtn =
    'px-3 py-1.5 text-xs rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';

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
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted text-sm">🔍</span>
        <input
          type="text"
          placeholder="Search by name, email or phone..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-3 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
        />
      </div>

      {notice && (
        <Notice kind={notice.kind} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-6 py-4 text-muted font-medium">Name</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Email / Phone</th>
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
                    <Spinner />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <ErrorState message={error} onRetry={() => fetchUsers(meta.page)} />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-muted">
                    {debouncedQuery ? `No users match “${debouncedQuery}”.` : 'No users found.'}
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const status = user.status || 'active';
                  const tier = user.tier || 'free';
                  const busy = !!actionLoading;
                  const canBan = !user.isAdmin && status !== 'banned';
                  const canShadowBan =
                    !user.isAdmin && status !== 'banned' && status !== 'shadow_banned';
                  const canUnban =
                    status === 'suspended' || status === 'banned' || status === 'shadow_banned';
                  return (
                    <tr
                      key={user.userId}
                      className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar url={user.photoUrl} name={user.name} size={8} />
                          <div>
                            <p className="font-medium text-text">{user.name || 'Unnamed user'}</p>
                            {user.isAdmin && (
                              <span className="text-xs text-primary font-medium">Admin</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-muted">
                        {user.email || user.phone || '—'}
                        {user.email && user.phone && (
                          <span className="block text-xs">{user.phone}</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          className={STATUS_BADGE[status] || STATUS_BADGE.deactivated}
                          label={STATUS_LABEL[status] || status}
                        />
                        {status === 'suspended' && user.banExpiresAt && (
                          <span className="block text-xs text-muted mt-1 whitespace-nowrap">
                            until {formatDate(user.banExpiresAt, true)}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          className={TIER_BADGE[tier] || TIER_BADGE.free}
                          label={capitalize(tier)}
                        />
                      </td>
                      <td className="px-6 py-4 text-text">{user.strikeCount ?? 0}</td>
                      <td className="px-6 py-4 text-muted">{formatDate(user.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {canBan && (
                            <button
                              onClick={() => openBanModal(user)}
                              disabled={busy}
                              className={`${actionBtn} bg-red-900/40 hover:bg-red-900/60 text-red-400 border-red-700/50`}
                            >
                              {status === 'suspended' ? 'Ban permanently' : 'Ban'}
                            </button>
                          )}
                          {canShadowBan && (
                            <button
                              onClick={() => handleShadowBan(user)}
                              disabled={busy}
                              className={`${actionBtn} bg-orange-900/40 hover:bg-orange-900/60 text-orange-400 border-orange-700/50`}
                            >
                              {actionLoading === user.userId + '-shadow' ? '...' : 'Shadow Ban'}
                            </button>
                          )}
                          {canUnban && (
                            <button
                              onClick={() => handleUnban(user)}
                              disabled={busy}
                              className={`${actionBtn} bg-green-900/40 hover:bg-green-900/60 text-green-400 border-green-700/50`}
                            >
                              {actionLoading === user.userId + '-unban' ? '...' : 'Unban'}
                            </button>
                          )}
                          <button
                            onClick={() => openGrantModal(user)}
                            disabled={busy}
                            className={`${actionBtn} bg-purple-900/40 hover:bg-purple-900/60 text-purple-400 border-purple-700/50`}
                          >
                            Grant plan
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          noun="users"
          disabled={loading}
          onChange={(p) => fetchUsers(p)}
        />
      </div>

      {/* Ban Modal */}
      {banModal && (
        <Modal
          title="Ban User"
          subtitle={
            <>
              Banning <span className="text-text font-medium">{banModal.userName}</span>
            </>
          }
          onClose={closeBanModal}
        >
          {banError && (
            <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
              {banError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Reason <span className="text-primary">*</span>
              </label>
              <textarea
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Describe the reason for ban..."
                rows={3}
                className={`${inputClass} resize-none`}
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
            <p className="text-xs text-muted">
              {banPermanent
                ? 'The account will be banned until manually unbanned.'
                : 'The account will be suspended for 30 days.'}
            </p>
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={closeBanModal} disabled={banLoading} className={cancelButtonClass}>
              Cancel
            </button>
            <button
              onClick={handleBanSubmit}
              disabled={banLoading || !banReason.trim()}
              className="flex-1 py-2.5 text-sm bg-red-700 hover:bg-red-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
            >
              {banLoading ? 'Banning...' : 'Confirm Ban'}
            </button>
          </div>
        </Modal>
      )}

      {/* Grant Subscription Modal */}
      {grantModal && (
        <Modal
          title="Grant Subscription"
          subtitle={
            <>
              Grant a plan to <span className="text-text font-medium">{grantModal.userName}</span>
            </>
          }
          onClose={closeGrantModal}
        >
          {grantError && (
            <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
              {grantError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">Tier</label>
              <select
                value={grantTier}
                onChange={(e) => setGrantTier(e.target.value as Tier)}
                className={inputClass}
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {capitalize(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Duration (days, 1–365)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                step={1}
                value={grantDays}
                onChange={(e) => setGrantDays(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={closeGrantModal} disabled={grantLoading} className={cancelButtonClass}>
              Cancel
            </button>
            <button
              onClick={handleGrantSubmit}
              disabled={grantLoading}
              className="flex-1 py-2.5 text-sm bg-primary hover:bg-primary/90 disabled:opacity-60 text-white font-medium rounded-lg transition-colors"
            >
              {grantLoading ? 'Granting...' : 'Grant'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
