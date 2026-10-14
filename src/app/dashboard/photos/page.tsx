'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  getPhotoQueue,
  moderatePhoto,
  readPageInfo,
  Paginated,
  PhotoQueueItem,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import {
  Avatar,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Notice,
  Pagination,
  Spinner,
} from '@/components/ui';

const photoKey = (userId: string, storagePath: string) => `${userId}::${storagePath}`;

export default function PhotosPage() {
  const [groups, setGroups] = useState<PhotoQueueItem[]>([]);
  const [meta, setMeta] = useState<Paginated>({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionInProgress, setActionInProgress] = useState<Set<string>>(new Set());
  const [rejectInputs, setRejectInputs] = useState<Record<string, string>>({});
  const [showRejectInput, setShowRejectInput] = useState<Set<string>>(new Set());
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());
  const requestId = useRef(0);

  /**
   * Loads one page of the queue. `silent` keeps the current cards on screen
   * (used to refresh after a moderation action).
   */
  const fetchQueue = useCallback(async (page = 1, silent = false) => {
    const id = ++requestId.current;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await getPhotoQueue(page);
      if (id !== requestId.current) return;
      const d = res.data;
      const info = readPageInfo(d, page);
      // The page we were on no longer exists (items moderated) — go to the last one.
      if (page > 1 && info.totalPages < page && info.total > 0) {
        void fetchQueue(info.totalPages, silent);
        return;
      }
      const items = Array.isArray(d?.items) ? d.items : [];
      setGroups(
        items
          .map((g) => ({ ...g, photos: Array.isArray(g.photos) ? g.photos : [] }))
          .filter((g) => g.photos.length > 0)
      );
      setMeta(info);
      setLoaded(true);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(err, 'Failed to load photo moderation queue.'));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchQueue(1);
  }, [fetchQueue]);

  const removePhoto = (userId: string, storagePath: string) => {
    setGroups((prev) =>
      prev
        .map((g) =>
          g.userId === userId
            ? { ...g, photos: g.photos.filter((p) => p.storagePath !== storagePath) }
            : g
        )
        .filter((g) => g.photos.length > 0)
    );
  };

  const setBusy = (key: string, busy: boolean) =>
    setActionInProgress((prev) => {
      const s = new Set(prev);
      if (busy) s.add(key);
      else s.delete(key);
      return s;
    });

  const moderate = async (
    userId: string,
    storagePath: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => {
    const key = photoKey(userId, storagePath);
    setBusy(key, true);
    setActionError('');
    try {
      await moderatePhoto(userId, storagePath, action, reason);
      removePhoto(userId, storagePath);
      setRejectInputs((prev) => {
        const r = { ...prev };
        delete r[key];
        return r;
      });
      setShowRejectInput((prev) => {
        const s = new Set(prev);
        s.delete(key);
        return s;
      });
      // Refresh so items from later pages move up and counts stay accurate.
      void fetchQueue(meta.page, true);
    } catch (err) {
      setActionError(
        getErrorMessage(err, `Failed to ${action === 'approve' ? 'approve' : 'reject'} photo.`)
      );
    } finally {
      setBusy(key, false);
    }
  };

  const handleRejectToggle = (userId: string, storagePath: string) => {
    const key = photoKey(userId, storagePath);
    setShowRejectInput((prev) => {
      const s = new Set(prev);
      if (s.has(key)) s.delete(key);
      else s.add(key);
      return s;
    });
  };

  if (loading && !loaded) {
    return <LoadingBlock />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Photo Moderation</h1>
          <p className="text-muted text-sm mt-1">
            Review and approve or reject pending user photos
            {loaded && meta.total > 0
              ? ` · ${meta.total.toLocaleString()} user${meta.total === 1 ? '' : 's'} in queue`
              : ''}
          </p>
        </div>
        <button
          onClick={() => fetchQueue(meta.page, loaded)}
          disabled={loading || refreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 disabled:opacity-50 transition-colors"
        >
          {(loading || refreshing) && <Spinner size="sm" />}
          Refresh
        </button>
      </div>

      {actionError && (
        <Notice kind="error" message={actionError} onDismiss={() => setActionError('')} />
      )}

      {error && <ErrorState message={error} onRetry={() => fetchQueue(meta.page)} compact={loaded} />}

      {loading ? (
        <LoadingBlock />
      ) : !error && loaded && groups.length === 0 ? (
        refreshing ? (
          <LoadingBlock />
        ) : (
          <div className="bg-surface border border-border rounded-xl">
            <EmptyState icon="🎉" title="Queue is empty" subtitle="No photos pending moderation" />
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {groups.map((group) => {
            const displayName = group.name?.trim() || 'Unnamed user';
            return (
              <div
                key={group.userId}
                className="bg-surface border border-border rounded-xl overflow-hidden"
              >
                {/* User header */}
                <div className="px-5 py-4 border-b border-border flex items-center gap-3">
                  <Avatar name={displayName} />
                  <div className="min-w-0">
                    <p className="text-text font-medium text-sm truncate">{displayName}</p>
                    <p className="text-muted text-xs">
                      {group.photos.length} photo{group.photos.length !== 1 ? 's' : ''} pending
                    </p>
                  </div>
                </div>

                {/* Photos */}
                <div className="p-4 space-y-4">
                  {group.photos.map((photo) => {
                    const key = photoKey(group.userId, photo.storagePath);
                    const inProgress = actionInProgress.has(key);
                    const showReject = showRejectInput.has(key);
                    const broken = brokenImages.has(key);

                    return (
                      <div key={photo.storagePath} className="space-y-2">
                        {/* Image */}
                        <div className="relative rounded-lg overflow-hidden bg-bg border border-border aspect-[4/3]">
                          {broken || !photo.url ? (
                            <div className="w-full h-full flex items-center justify-center text-muted text-xs">
                              Image unavailable
                            </div>
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={photo.url}
                              alt={`Pending photo of ${displayName}`}
                              className="w-full h-full object-cover"
                              onError={() =>
                                setBrokenImages((prev) => new Set(prev).add(key))
                              }
                            />
                          )}
                          {photo.isMain && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-black/60 text-white rounded">
                              Main
                            </span>
                          )}
                          {inProgress && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex gap-2">
                          <button
                            onClick={() => moderate(group.userId, photo.storagePath, 'approve')}
                            disabled={inProgress}
                            className="flex-1 py-2 text-xs font-medium bg-green-900/40 hover:bg-green-900/60 text-green-400 border border-green-700/50 rounded-lg transition-colors disabled:opacity-50"
                          >
                            ✓ Approve
                          </button>
                          <button
                            onClick={() => handleRejectToggle(group.userId, photo.storagePath)}
                            disabled={inProgress}
                            className={`flex-1 py-2 text-xs font-medium border rounded-lg transition-colors disabled:opacity-50 ${
                              showReject
                                ? 'bg-red-700 text-white border-red-600'
                                : 'bg-red-900/40 hover:bg-red-900/60 text-red-400 border-red-700/50'
                            }`}
                          >
                            ✕ Reject
                          </button>
                        </div>

                        {/* Reject reason input */}
                        {showReject && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder="Reason for rejection (optional)"
                              value={rejectInputs[key] || ''}
                              onChange={(e) =>
                                setRejectInputs((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-red-500 text-xs"
                            />
                            <button
                              onClick={() =>
                                moderate(
                                  group.userId,
                                  photo.storagePath,
                                  'reject',
                                  (rejectInputs[key] || '').trim() || undefined
                                )
                              }
                              disabled={inProgress}
                              className="w-full py-2 text-xs font-medium bg-red-700 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-60"
                            >
                              {inProgress ? 'Rejecting...' : 'Confirm Rejection'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {loaded && !error && meta.totalPages > 1 && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            noun="users"
            bordered={false}
            disabled={loading || refreshing}
            onChange={(p) => fetchQueue(p)}
          />
        </div>
      )}
    </div>
  );
}
