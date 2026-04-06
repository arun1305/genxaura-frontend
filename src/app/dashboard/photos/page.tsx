'use client';

import { useEffect, useState } from 'react';
import { getPhotoQueue, moderatePhoto } from '@/lib/api';

interface PendingPhoto {
  storagePath: string;
  url: string;
}

interface UserPhotoGroup {
  userId: string;
  userName: string;
  photos: PendingPhoto[];
}

interface PhotoAction {
  storagePath: string;
  type: 'reject';
  reason: string;
}

export default function PhotosPage() {
  const [groups, setGroups] = useState<UserPhotoGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionInProgress, setActionInProgress] = useState<Set<string>>(new Set());
  const [rejectInputs, setRejectInputs] = useState<Record<string, string>>({});
  const [showRejectInput, setShowRejectInput] = useState<Set<string>>(new Set());

  const fetchQueue = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getPhotoQueue();
      const d = res.data?.data ?? res.data;
      // Backend may return array of user groups or flat list
      if (Array.isArray(d)) {
        setGroups(d);
      } else {
        setGroups(d.users ?? d.items ?? []);
      }
    } catch {
      setError('Failed to load photo moderation queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const photoKey = (userId: string, storagePath: string) => `${userId}::${storagePath}`;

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

  const handleApprove = async (userId: string, storagePath: string) => {
    const key = photoKey(userId, storagePath);
    setActionInProgress((prev) => new Set(prev).add(key));
    try {
      await moderatePhoto(userId, storagePath, 'approve');
      removePhoto(userId, storagePath);
    } catch {
      alert('Failed to approve photo.');
    } finally {
      setActionInProgress((prev) => {
        const s = new Set(prev);
        s.delete(key);
        return s;
      });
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

  const handleRejectSubmit = async (userId: string, storagePath: string) => {
    const key = photoKey(userId, storagePath);
    const reason = rejectInputs[key] || '';
    setActionInProgress((prev) => new Set(prev).add(key));
    try {
      await moderatePhoto(userId, storagePath, 'reject', reason);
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
    } catch {
      alert('Failed to reject photo.');
    } finally {
      setActionInProgress((prev) => {
        const s = new Set(prev);
        s.delete(key);
        return s;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Photo Moderation</h1>
        <p className="text-muted text-sm mt-1">
          Review and approve or reject pending user photos
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
          {error}
        </div>
      )}

      {groups.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <span className="text-5xl mb-4">🎉</span>
          <p className="text-text font-medium">Queue is empty</p>
          <p className="text-muted text-sm mt-1">No photos pending moderation</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {groups.map((group) => (
          <div
            key={group.userId}
            className="bg-surface border border-border rounded-xl overflow-hidden"
          >
            {/* User header */}
            <div className="px-5 py-4 border-b border-border flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-primary font-bold text-sm">
                {group.userName.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-text font-medium text-sm">{group.userName}</p>
                <p className="text-muted text-xs">
                  {group.photos.length} photo{group.photos.length !== 1 ? 's' : ''}{' '}
                  pending
                </p>
              </div>
            </div>

            {/* Photos */}
            <div className="p-4 space-y-4">
              {group.photos.map((photo) => {
                const key = photoKey(group.userId, photo.storagePath);
                const inProgress = actionInProgress.has(key);
                const showReject = showRejectInput.has(key);

                return (
                  <div key={photo.storagePath} className="space-y-2">
                    {/* Image */}
                    <div className="relative rounded-lg overflow-hidden bg-bg border border-border aspect-[4/3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.url}
                        alt="Pending photo"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      {inProgress && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(group.userId, photo.storagePath)}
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
                            setRejectInputs((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-red-500 text-xs"
                        />
                        <button
                          onClick={() =>
                            handleRejectSubmit(group.userId, photo.storagePath)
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
        ))}
      </div>
    </div>
  );
}
