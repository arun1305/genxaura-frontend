'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  getVerifications,
  approveVerification,
  rejectVerification,
  readPageInfo,
  Paginated,
  VerificationItem,
  VerificationType,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Modal,
  Notice,
  Pagination,
  Spinner,
  Tabs,
  cancelButtonClass,
  formatDate,
  inputClass,
} from '@/components/ui';

const TABS: { key: VerificationType; label: string }[] = [
  { key: 'liveness', label: 'Liveness selfies' },
  { key: 'id', label: 'ID documents' },
];

const ID_TYPE_LABEL: Record<string, string> = {
  passport: 'Passport',
  drivers_license: "Driver's license",
  national_id: 'National ID',
};

interface RejectTarget {
  userId: string;
  name: string;
  type: VerificationType;
}

function ImagePanel({
  label,
  url,
  emptyText,
}: {
  label: string;
  url: string | null | undefined;
  emptyText: string;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);

  return (
    <div className="flex-1 min-w-0 space-y-1.5">
      <p className="text-xs font-semibold text-muted uppercase tracking-wide">{label}</p>
      <div className="relative rounded-lg overflow-hidden bg-bg border border-border aspect-[3/4]">
        {url && !broken ? (
          <a href={url} target="_blank" rel="noopener noreferrer" title="Open full size">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={label}
              className="w-full h-full object-cover"
              onError={() => setBroken(true)}
            />
          </a>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-center px-3 text-muted text-xs">
            {url ? 'Image failed to load — the link may have expired. Refresh the list.' : emptyText}
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerificationsPage() {
  const [type, setType] = useState<VerificationType>('liveness');
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [meta, setMeta] = useState<Paginated>({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; message: string } | null>(
    null
  );
  const [busy, setBusy] = useState<string | null>(null);
  const requestId = useRef(0);

  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState('');

  const fetchItems = useCallback(
    async (page = 1) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');
      try {
        const res = await getVerifications(type, page);
        if (id !== requestId.current) return;
        const d = res.data;
        const info = readPageInfo(d, page);
        if (page > 1 && info.totalPages < page && info.total > 0) {
          void fetchItems(info.totalPages);
          return;
        }
        setItems(Array.isArray(d?.items) ? d.items : []);
        setMeta(info);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(getErrorMessage(err, 'Failed to load verifications.'));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [type]
  );

  useEffect(() => {
    fetchItems(1);
  }, [fetchItems]);

  const handleApprove = async (item: VerificationItem) => {
    const key = `${item.userId}:${item.type}`;
    setBusy(key);
    setNotice(null);
    try {
      await approveVerification(item.userId, item.type || type);
      setNotice({
        kind: 'success',
        message: `Approved ${item.type === 'id' ? 'ID' : 'liveness'} verification for ${
          item.name || 'user'
        }.`,
      });
      await fetchItems(meta.page);
    } catch (err) {
      setNotice({ kind: 'error', message: getErrorMessage(err, 'Failed to approve verification.') });
    } finally {
      setBusy(null);
    }
  };

  const openReject = (item: VerificationItem) => {
    setRejectTarget({
      userId: item.userId,
      name: item.name || 'Unnamed user',
      type: item.type || type,
    });
    setRejectReason('');
    setRejectError('');
  };

  const closeReject = useCallback(() => {
    if (!rejecting) setRejectTarget(null);
  }, [rejecting]);

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError('A reason is required — it is shown to the user.');
      return;
    }
    setRejecting(true);
    setRejectError('');
    try {
      await rejectVerification(rejectTarget.userId, rejectTarget.type, reason);
      setNotice({ kind: 'success', message: `Rejected verification for ${rejectTarget.name}.` });
      setRejectTarget(null);
      await fetchItems(meta.page);
    } catch (err) {
      setRejectError(getErrorMessage(err, 'Failed to reject verification.'));
    } finally {
      setRejecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Verifications</h1>
          <p className="text-muted text-sm mt-1">
            Review pending liveness selfies and ID documents
            {!loading && !error && meta.total > 0
              ? ` · ${meta.total.toLocaleString()} pending`
              : ''}
          </p>
        </div>
        <button
          onClick={() => fetchItems(meta.page)}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 disabled:opacity-50 transition-colors"
        >
          {loading && <Spinner size="sm" />}
          Refresh
        </button>
      </div>

      <Tabs
        tabs={TABS}
        active={type}
        onChange={(k) => {
          setNotice(null);
          setType(k);
        }}
      />

      {notice && (
        <Notice kind={notice.kind} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      {loading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchItems(meta.page)} />
      ) : items.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl">
          <EmptyState
            icon="✅"
            title="Nothing to review"
            subtitle={`No pending ${type === 'id' ? 'ID document' : 'liveness'} verifications`}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
          {items.map((item) => {
            const itemType = item.type || type;
            const key = `${item.userId}:${itemType}`;
            const isBusy = busy === key;
            const name = item.name?.trim() || 'Unnamed user';
            return (
              <div
                key={key}
                className="bg-surface border border-border rounded-xl overflow-hidden flex flex-col"
              >
                {/* Header */}
                <div className="px-5 py-4 border-b border-border flex items-center gap-3">
                  <Avatar url={item.profilePhotoUrl} name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="text-text font-medium text-sm truncate">{name}</p>
                    <p className="text-muted text-xs">
                      Submitted {formatDate(item.submittedAt, true)}
                    </p>
                  </div>
                  <Badge
                    className="bg-blue-900/40 text-blue-400 border border-blue-700/50"
                    label={itemType === 'id' ? 'ID' : 'Liveness'}
                  />
                </div>

                {/* Details */}
                <div className="px-5 pt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
                  {itemType === 'id' && (
                    <span>
                      ID type:{' '}
                      <span className="text-text">
                        {item.idType ? ID_TYPE_LABEL[item.idType] || item.idType : '—'}
                      </span>
                    </span>
                  )}
                  <span>
                    Attempts: <span className="text-text">{item.attemptCount ?? '—'}</span>
                  </span>
                </div>

                {/* Images */}
                <div className="p-5 flex gap-3">
                  <ImagePanel
                    label="Profile photo"
                    url={item.profilePhotoUrl}
                    emptyText="No profile photo"
                  />
                  {itemType === 'id' ? (
                    <>
                      <ImagePanel
                        label="ID document"
                        url={item.documentUrl}
                        emptyText="No document"
                      />
                      {item.selfieUrl && (
                        <ImagePanel label="Selfie" url={item.selfieUrl} emptyText="No selfie" />
                      )}
                    </>
                  ) : (
                    <ImagePanel label="Selfie" url={item.selfieUrl} emptyText="No selfie" />
                  )}
                </div>

                {/* Actions */}
                <div className="px-5 pb-5 mt-auto flex gap-2">
                  <button
                    onClick={() => handleApprove(item)}
                    disabled={!!busy}
                    className="flex-1 py-2 text-xs font-medium bg-green-900/40 hover:bg-green-900/60 text-green-400 border border-green-700/50 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {isBusy ? 'Approving...' : '✓ Approve'}
                  </button>
                  <button
                    onClick={() => openReject(item)}
                    disabled={!!busy}
                    className="flex-1 py-2 text-xs font-medium bg-red-900/40 hover:bg-red-900/60 text-red-400 border border-red-700/50 rounded-lg transition-colors disabled:opacity-50"
                  >
                    ✕ Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && !error && meta.totalPages > 1 && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            noun="pending"
            bordered={false}
            onChange={(p) => fetchItems(p)}
          />
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <Modal
          title="Reject Verification"
          subtitle={
            <>
              Rejecting {rejectTarget.type === 'id' ? 'ID' : 'liveness'} verification for{' '}
              <span className="text-text font-medium">{rejectTarget.name}</span>
            </>
          }
          onClose={closeReject}
        >
          {rejectError && (
            <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
              {rejectError}
            </div>
          )}
          <label className="block text-sm font-medium text-muted mb-1.5">
            Reason <span className="text-primary">*</span>
          </label>
          <textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Document is blurry, face does not match profile photo..."
            rows={3}
            className={`${inputClass} resize-none`}
          />
          <div className="flex gap-3 mt-6">
            <button onClick={closeReject} disabled={rejecting} className={cancelButtonClass}>
              Cancel
            </button>
            <button
              onClick={handleRejectSubmit}
              disabled={rejecting || !rejectReason.trim()}
              className="flex-1 py-2.5 text-sm bg-red-700 hover:bg-red-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
            >
              {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
