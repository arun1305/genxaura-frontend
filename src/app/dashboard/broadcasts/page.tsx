'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getBroadcasts,
  createBroadcast,
  readPageInfo,
  Broadcast,
  BroadcastType,
  CreateBroadcastPayload,
} from '@/lib/api';
import { getErrorMessage, getErrorMessages } from '@/lib/errors';
import { EmptyState, ErrorState, LoadingBlock, Notice, Pagination } from '@/components/ui';

const TITLE_MAX = 120;
const BODY_MAX = 500;
const BROADCAST_TYPES: BroadcastType[] = ['announcement', 'promotional', 'system'];

const TYPE_COLORS: Record<string, string> = {
  announcement: 'bg-blue-900/40 text-blue-300 border border-blue-700/50',
  promotional: 'bg-purple-900/40 text-purple-300 border border-purple-700/50',
  system: 'bg-gray-800 text-gray-300 border border-gray-600/50',
};

const STATUS_COLORS: Record<string, string> = {
  published: 'bg-green-900/40 text-green-300 border border-green-700/50',
  draft: 'bg-yellow-900/40 text-yellow-300 border border-yellow-700/50',
  archived: 'bg-gray-800 text-gray-400 border border-gray-600/50',
};

interface FormState {
  title: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  type: BroadcastType;
  expiresAt: string;
}

const DEFAULT_FORM: FormState = {
  title: '',
  body: '',
  ctaLabel: '',
  ctaUrl: '',
  type: 'announcement',
  expiresAt: '',
};

function isHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !!u.hostname;
  } catch {
    return false;
  }
}

/** Returns a list of validation errors (empty when valid). */
function validate(form: FormState): string[] {
  const errors: string[] = [];
  const title = form.title.trim();
  const body = form.body.trim();
  if (!title) errors.push('Title is required.');
  else if (title.length > TITLE_MAX) errors.push(`Title must be at most ${TITLE_MAX} characters.`);
  if (!body) errors.push('Body is required.');
  else if (body.length > BODY_MAX) errors.push(`Body must be at most ${BODY_MAX} characters.`);
  if (!BROADCAST_TYPES.includes(form.type)) errors.push('Type must be announcement, promotional or system.');
  const ctaUrl = form.ctaUrl.trim();
  if (ctaUrl && !isHttpsUrl(ctaUrl)) errors.push('CTA URL must be a valid https:// URL.');
  if (form.expiresAt) {
    const d = new Date(form.expiresAt);
    if (Number.isNaN(d.getTime())) errors.push('Expiry date is invalid.');
    else if (d.getTime() <= Date.now()) errors.push('Expiry date must be in the future.');
  }
  return errors;
}

function formatDate(value?: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString();
}

export default function BroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const requestId = useRef(0);

  const fetchBroadcasts = useCallback(async (p: number) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const res = await getBroadcasts(p);
      if (id !== requestId.current) return;
      const data = res.data;
      const info = readPageInfo(data, p);
      setBroadcasts(Array.isArray(data?.broadcasts) ? data.broadcasts : []);
      setTotalPages(info.totalPages);
      setTotal(info.total);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(err, 'Failed to load broadcasts.'));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBroadcasts(page);
  }, [fetchBroadcasts, page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validate(form);
    setFormErrors(errors);
    if (errors.length) return;

    setSubmitting(true);
    try {
      const payload: CreateBroadcastPayload = {
        title: form.title.trim(),
        body: form.body.trim(),
        type: form.type,
      };
      if (form.ctaLabel.trim()) payload.ctaLabel = form.ctaLabel.trim();
      if (form.ctaUrl.trim()) payload.ctaUrl = form.ctaUrl.trim();
      if (form.expiresAt) payload.expiresAt = new Date(form.expiresAt).toISOString();
      await createBroadcast(payload);
      setForm(DEFAULT_FORM);
      setShowForm(false);
      setNotice('Broadcast published.');
      // Newest broadcasts are on page 1. If we are already there the effect
      // won't re-run, so fetch explicitly.
      if (page === 1) fetchBroadcasts(1);
      else setPage(1);
    } catch (err) {
      setFormErrors(getErrorMessages(err, 'Failed to create broadcast. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const titleLen = form.title.trim().length;
  const bodyLen = form.body.trim().length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Content Broadcasts</h1>
          <p className="text-muted text-sm mt-1">Send announcements to all users</p>
        </div>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setFormErrors([]);
          }}
          className="px-4 py-2 bg-primary text-white rounded-lg font-semibold hover:bg-primary/90 transition"
        >
          {showForm ? '✕ Cancel' : '+ New Broadcast'}
        </button>
      </div>

      {notice && <Notice kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <div className="flex flex-col xl:flex-row gap-6">
        {/* Broadcast List */}
        <div className="flex-1 min-w-0">
          {loading ? (
            <LoadingBlock />
          ) : error ? (
            <ErrorState message={error} onRetry={() => fetchBroadcasts(page)} />
          ) : broadcasts.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl">
              <EmptyState
                icon="📣"
                title="No broadcasts yet"
                subtitle="Create one to send announcements to all users."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {broadcasts.map((b) => {
                const published = formatDate(b.publishedAt);
                const expires = formatDate(b.expiresAt);
                return (
                  <div key={b._id} className="bg-surface border border-border rounded-xl p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              TYPE_COLORS[b.type] || TYPE_COLORS.system
                            }`}
                          >
                            {b.type}
                          </span>
                          {b.status && (
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                STATUS_COLORS[b.status] || STATUS_COLORS.archived
                              }`}
                            >
                              {b.status}
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-text text-lg truncate">{b.title}</h3>
                        <p className="text-muted text-sm mt-1 line-clamp-2">{b.body}</p>
                        {b.ctaLabel && (
                          <p className="text-xs text-primary mt-1 break-all">
                            CTA: {b.ctaLabel}
                            {b.ctaUrl ? ` → ${b.ctaUrl}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-xs text-muted shrink-0">
                        {published && (
                          <p>
                            Published
                            <br />
                            {published}
                          </p>
                        )}
                        {expires && (
                          <p className="mt-1">
                            Expires
                            <br />
                            {expires}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {!error && totalPages > 1 && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden mt-6">
              <Pagination
                page={page}
                totalPages={totalPages}
                total={total}
                noun="broadcasts"
                bordered={false}
                disabled={loading}
                onChange={(p) => setPage(Math.min(Math.max(1, p), totalPages))}
              />
            </div>
          )}
        </div>

        {/* Create Form Panel */}
        {showForm && (
          <div className="w-full xl:w-96 shrink-0">
            <div className="bg-surface border border-border rounded-xl p-6 sticky top-6">
              <h2 className="text-lg font-bold text-text mb-5">New Broadcast</h2>
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Title <span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={TITLE_MAX}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Announcement title"
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary"
                  />
                  <p
                    className={`text-right text-xs mt-0.5 ${
                      titleLen > TITLE_MAX ? 'text-red-400' : 'text-muted'
                    }`}
                  >
                    {titleLen}/{TITLE_MAX}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Body <span className="text-primary">*</span>
                  </label>
                  <textarea
                    maxLength={BODY_MAX}
                    rows={4}
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    placeholder="Broadcast message..."
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary resize-none"
                  />
                  <p
                    className={`text-right text-xs mt-0.5 ${
                      bodyLen > BODY_MAX ? 'text-red-400' : 'text-muted'
                    }`}
                  >
                    {bodyLen}/{BODY_MAX}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as BroadcastType })}
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary"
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
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                    CTA URL <span className="text-muted font-normal">(optional, https only)</span>
                  </label>
                  <input
                    type="url"
                    value={form.ctaUrl}
                    onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary"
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
                    className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-text text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                {formErrors.length > 0 && (
                  <div
                    role="alert"
                    className="text-red-300 text-sm bg-red-900/30 border border-red-700 rounded-lg px-3 py-2"
                  >
                    {formErrors.length === 1 ? (
                      formErrors[0]
                    ) : (
                      <ul className="list-disc pl-4 space-y-0.5">
                        {formErrors.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition disabled:opacity-50"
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
