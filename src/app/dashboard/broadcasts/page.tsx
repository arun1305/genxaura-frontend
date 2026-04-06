'use client';

import { useEffect, useState } from 'react';
import { getBroadcasts, createBroadcast } from '@/lib/api';

interface Broadcast {
  _id: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  type: 'announcement' | 'promotional' | 'system';
  status: 'draft' | 'published' | 'archived';
  publishedAt?: string;
  expiresAt?: string;
}

const TYPE_COLORS: Record<string, string> = {
  announcement: 'bg-blue-900 text-blue-300',
  promotional: 'bg-purple-900 text-purple-300',
  system: 'bg-gray-700 text-gray-300',
};

const STATUS_COLORS: Record<string, string> = {
  published: 'bg-green-900 text-green-300',
  draft: 'bg-yellow-900 text-yellow-300',
  archived: 'bg-gray-700 text-gray-400',
};

const DEFAULT_FORM = {
  title: '',
  body: '',
  ctaLabel: '',
  ctaUrl: '',
  type: 'announcement',
  expiresAt: '',
};

export default function BroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchBroadcasts = async (p = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await getBroadcasts(p);
      const data = res.data?.data || res.data;
      setBroadcasts(data.broadcasts || data.items || []);
      setTotalPages(data.totalPages || 1);
    } catch {
      setError('Failed to load broadcasts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBroadcasts(); }, [page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) {
      setFormError('Title and body are required.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        body: form.body,
        type: form.type,
      };
      if (form.ctaLabel) payload.ctaLabel = form.ctaLabel;
      if (form.ctaUrl) payload.ctaUrl = form.ctaUrl;
      if (form.expiresAt) payload.expiresAt = new Date(form.expiresAt).toISOString();
      await createBroadcast(payload);
      setForm(DEFAULT_FORM);
      setShowForm(false);
      fetchBroadcasts(1);
    } catch {
      setFormError('Failed to create broadcast. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">📣 Content Broadcasts</h1>
        <button
          onClick={() => { setShowForm(!showForm); setFormError(''); }}
          className="px-4 py-2 bg-primary text-white rounded-lg font-semibold hover:bg-opacity-80 transition"
        >
          {showForm ? '✕ Cancel' : '+ New Broadcast'}
        </button>
      </div>

      <div className="flex gap-6">
        {/* Broadcast List */}
        <div className={showForm ? 'flex-1' : 'w-full'}>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="bg-red-900 border border-red-700 text-red-300 p-4 rounded-lg">{error}</div>
          ) : broadcasts.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
              No broadcasts yet. Create one to send announcements to all users.
            </div>
          ) : (
            <div className="space-y-3">
              {broadcasts.map((b) => (
                <div key={b._id} className="bg-surface border border-border rounded-xl p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[b.type] || 'bg-gray-700 text-gray-300'}`}>
                          {b.type}
                        </span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[b.status] || 'bg-gray-700 text-gray-300'}`}>
                          {b.status}
                        </span>
                      </div>
                      <h3 className="font-semibold text-white text-lg truncate">{b.title}</h3>
                      <p className="text-muted text-sm mt-1 line-clamp-2">{b.body}</p>
                      {b.ctaLabel && (
                        <p className="text-xs text-primary mt-1">CTA: {b.ctaLabel}{b.ctaUrl ? ` → ${b.ctaUrl}` : ''}</p>
                      )}
                    </div>
                    <div className="text-right text-xs text-muted shrink-0">
                      {b.publishedAt && (
                        <p>Published<br />{new Date(b.publishedAt).toLocaleDateString()}</p>
                      )}
                      {b.expiresAt && (
                        <p className="mt-1">Expires<br />{new Date(b.expiresAt).toLocaleDateString()}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-6">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 bg-surface border border-border rounded-lg text-sm text-white disabled:opacity-40 hover:border-primary transition"
              >
                ← Prev
              </button>
              <span className="px-4 py-1.5 text-sm text-muted">
                {page} / {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 bg-surface border border-border rounded-lg text-sm text-white disabled:opacity-40 hover:border-primary transition"
              >
                Next →
              </button>
            </div>
          )}
        </div>

        {/* Create Form Panel */}
        {showForm && (
          <div className="w-96 shrink-0">
            <div className="bg-surface border border-border rounded-xl p-6 sticky top-6">
              <h2 className="text-lg font-bold text-white mb-5">New Broadcast</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Title <span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Announcement title"
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary"
                  />
                  <p className="text-right text-xs text-muted mt-0.5">{form.title.length}/120</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Body <span className="text-primary">*</span>
                  </label>
                  <textarea
                    maxLength={500}
                    rows={4}
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    placeholder="Broadcast message..."
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary resize-none"
                  />
                  <p className="text-right text-xs text-muted mt-0.5">{form.body.length}/500</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="announcement">Announcement</option>
                    <option value="promotional">Promotional</option>
                    <option value="system">System</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    CTA Label <span className="text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={form.ctaLabel}
                    onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                    placeholder="e.g. Upgrade Now"
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    CTA URL <span className="text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="url"
                    value={form.ctaUrl}
                    onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Expires At <span className="text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                {formError && (
                  <p className="text-red-400 text-sm bg-red-900 bg-opacity-30 border border-red-800 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-primary text-white font-semibold rounded-lg hover:bg-opacity-80 transition disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : '📣 Publish Broadcast'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
