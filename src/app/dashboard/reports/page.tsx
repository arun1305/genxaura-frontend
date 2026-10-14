'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  getReports,
  triageReport,
  readPageInfo,
  AdminReport,
  Paginated,
  ReportStatusFilter,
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
  Tabs,
  cancelButtonClass,
  formatDate,
  inputClass,
} from '@/components/ui';

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-red-900/40 text-red-400 border border-red-700/50',
  high: 'bg-orange-900/40 text-orange-400 border border-orange-700/50',
  medium: 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/50',
  low: 'bg-gray-800 text-gray-400 border border-gray-600/50',
};

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-blue-900/40 text-blue-400 border border-blue-700/50',
  under_review: 'bg-orange-900/40 text-orange-400 border border-orange-700/50',
};
const RESOLVED_BADGE = 'bg-gray-800 text-gray-400 border border-gray-600/50';

const TABS: { key: ReportStatusFilter; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under review' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' },
];

type Action = 'accept' | 'dismiss' | 'escalate';

interface TriageModal {
  reportId: string;
  reporterName: string;
  reportedUserName: string;
  action: Action;
}

const ACTION_CONFIG: Record<
  Action,
  { label: string; short: string; buttonClass: string; rowClass: string; icon: string; help: string }
> = {
  accept: {
    label: 'Accept Report',
    short: 'Accept',
    buttonClass: 'bg-green-700 hover:bg-green-600 text-white',
    rowClass: 'bg-green-900/40 hover:bg-green-900/60 text-green-400 border-green-700/50',
    icon: '✅',
    help: 'The reported user receives a strike and a 30-day suspension.',
  },
  dismiss: {
    label: 'Dismiss Report',
    short: 'Dismiss',
    buttonClass: 'bg-gray-700 hover:bg-gray-600 text-white',
    rowClass: 'bg-gray-800 hover:bg-gray-700 text-gray-400 border-gray-600/50',
    icon: '❌',
    help: 'No action is taken against the reported user.',
  },
  escalate: {
    label: 'Escalate Report',
    short: 'Escalate',
    buttonClass: 'bg-orange-700 hover:bg-orange-600 text-white',
    rowClass: 'bg-orange-900/40 hover:bg-orange-900/60 text-orange-400 border-orange-700/50',
    icon: '⬆️',
    help: 'Moves the report to “Under review” where it can still be accepted or dismissed.',
  },
};

const actionsFor = (status: string): Action[] =>
  status === 'pending'
    ? ['accept', 'dismiss', 'escalate']
    : status === 'under_review'
    ? ['accept', 'dismiss']
    : [];

const statusLabel = (s: string) =>
  s ? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/_/g, ' ') : '—';

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportStatusFilter>('pending');
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [meta, setMeta] = useState<Paginated>({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestId = useRef(0);

  const [modal, setModal] = useState<TriageModal | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchReports = useCallback(
    async (page = 1) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');
      try {
        const res = await getReports(activeTab, page);
        if (id !== requestId.current) return;
        const d = res.data;
        const info = readPageInfo(d, page);
        if (page > 1 && info.totalPages < page && info.total > 0) {
          void fetchReports(info.totalPages);
          return;
        }
        setReports(Array.isArray(d?.reports) ? d.reports : []);
        setMeta(info);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(getErrorMessage(err, 'Failed to load reports.'));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [activeTab]
  );

  useEffect(() => {
    fetchReports(1);
  }, [fetchReports]);

  const openModal = (report: AdminReport, action: Action) => {
    setModal({
      reportId: report._id,
      reporterName: report.reporter?.name || 'Unknown user',
      reportedUserName: report.reportedUser?.name || 'Unknown user',
      action,
    });
    setNote('');
    setSubmitError('');
  };

  const closeModal = useCallback(() => {
    if (!submitting) setModal(null);
  }, [submitting]);

  const handleSubmitTriage = async () => {
    if (!modal) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await triageReport(modal.reportId, modal.action, note.trim() || undefined);
      setNotice(
        modal.action === 'accept'
          ? `Report accepted — ${modal.reportedUserName} received a strike and suspension.`
          : modal.action === 'dismiss'
          ? 'Report dismissed.'
          : 'Report escalated to “Under review”.'
      );
      setModal(null);
      await fetchReports(meta.page);
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Failed to submit triage action.'));
    } finally {
      setSubmitting(false);
    }
  };

  const showActions = activeTab !== 'resolved';
  const showStatus = activeTab === 'all';
  const colCount = 5 + (showStatus ? 1 : 0) + (showActions ? 1 : 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Reports</h1>
        <p className="text-muted text-sm mt-1">Triage user-submitted reports</p>
      </div>

      <Tabs
        tabs={TABS}
        active={activeTab}
        onChange={(k) => {
          setNotice('');
          setActiveTab(k);
        }}
      />

      {notice && <Notice kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-6 py-4 text-muted font-medium">Reporter</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Reported User</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Category</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Severity</th>
                {showStatus && (
                  <th className="text-left px-6 py-4 text-muted font-medium">Status</th>
                )}
                <th className="text-left px-6 py-4 text-muted font-medium">Date</th>
                {showActions && (
                  <th className="text-left px-6 py-4 text-muted font-medium">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={colCount} className="text-center py-16">
                    <Spinner />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={colCount} className="p-6">
                    <ErrorState message={error} onRetry={() => fetchReports(meta.page)} />
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="text-center py-16 text-muted">
                    No reports in this queue.
                  </td>
                </tr>
              ) : (
                reports.map((report) => {
                  const actions = actionsFor(report.status);
                  return (
                    <tr
                      key={report._id}
                      className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors align-top"
                    >
                      <td className="px-6 py-4 text-text font-medium">
                        {report.reporter?.name || <span className="text-muted">Unknown</span>}
                      </td>
                      <td className="px-6 py-4 text-text">
                        <div className="flex items-center gap-3">
                          <Avatar
                            url={report.reportedUser?.photoUrl}
                            name={report.reportedUser?.name}
                            size={8}
                          />
                          <span>
                            {report.reportedUser?.name || (
                              <span className="text-muted">Unknown</span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-muted max-w-xs">
                        <span className="capitalize">{statusLabel(report.category)}</span>
                        {report.details && (
                          <p
                            className="text-xs text-muted/80 mt-1 line-clamp-2"
                            title={report.details}
                          >
                            {report.details}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          className={`capitalize ${
                            SEVERITY_BADGE[report.severity] || SEVERITY_BADGE.low
                          }`}
                          label={report.severity || 'low'}
                        />
                      </td>
                      {showStatus && (
                        <td className="px-6 py-4">
                          <Badge
                            className={STATUS_BADGE[report.status] || RESOLVED_BADGE}
                            label={statusLabel(report.status)}
                          />
                        </td>
                      )}
                      <td className="px-6 py-4 text-muted whitespace-nowrap">
                        {formatDate(report.createdAt)}
                      </td>
                      {showActions && (
                        <td className="px-6 py-4">
                          {actions.length === 0 ? (
                            <span className="text-muted text-xs">—</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              {actions.map((action) => (
                                <button
                                  key={action}
                                  onClick={() => openModal(report, action)}
                                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${ACTION_CONFIG[action].rowClass}`}
                                >
                                  {ACTION_CONFIG[action].icon} {ACTION_CONFIG[action].short}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      )}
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
          noun="reports"
          disabled={loading}
          onChange={(p) => fetchReports(p)}
        />
      </div>

      {/* Triage Modal */}
      {modal && (
        <Modal
          title={
            <>
              {ACTION_CONFIG[modal.action].icon} {ACTION_CONFIG[modal.action].label}
            </>
          }
          subtitle={
            <>
              Report by <span className="text-text font-medium">{modal.reporterName}</span>{' '}
              against <span className="text-text font-medium">{modal.reportedUserName}</span>.{' '}
              {ACTION_CONFIG[modal.action].help}
            </>
          }
          onClose={closeModal}
        >
          {submitError && (
            <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
              {submitError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">
              Resolution Note <span className="text-muted font-normal">(optional)</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add context or reasoning..."
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={closeModal} disabled={submitting} className={cancelButtonClass}>
              Cancel
            </button>
            <button
              onClick={handleSubmitTriage}
              disabled={submitting}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-60 ${ACTION_CONFIG[modal.action].buttonClass}`}
            >
              {submitting ? 'Submitting...' : 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
