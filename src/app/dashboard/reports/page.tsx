'use client';

import { useEffect, useState, useCallback } from 'react';
import { getReports, triageReport } from '@/lib/api';

interface Report {
  id: string;
  reporterName: string;
  reportedUserName: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: 'pending' | 'under_review' | 'resolved';
  createdAt: string;
}

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-red-900/40 text-red-400 border border-red-700/50',
  high: 'bg-orange-900/40 text-orange-400 border border-orange-700/50',
  medium: 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/50',
  low: 'bg-gray-800 text-gray-400 border border-gray-600/50',
};

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'resolved', label: 'Resolved' },
];

type Action = 'accept' | 'dismiss' | 'escalate';

interface TriageModal {
  reportId: string;
  reporterName: string;
  reportedUserName: string;
  action: Action;
}

const ACTION_CONFIG: Record<Action, { label: string; buttonClass: string; icon: string }> = {
  accept: {
    label: 'Accept Report',
    buttonClass: 'bg-green-700 hover:bg-green-600 text-white',
    icon: '✅',
  },
  dismiss: {
    label: 'Dismiss Report',
    buttonClass: 'bg-gray-700 hover:bg-gray-600 text-white',
    icon: '❌',
  },
  escalate: {
    label: 'Escalate Report',
    buttonClass: 'bg-orange-700 hover:bg-orange-600 text-white',
    icon: '⬆️',
  },
};

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('pending');
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [modal, setModal] = useState<TriageModal | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getReports(activeTab);
      const d = res.data?.data ?? res.data;
      setReports(d.reports ?? d.items ?? d);
    } catch {
      setError('Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const openModal = (report: Report, action: Action) => {
    setModal({
      reportId: report.id,
      reporterName: report.reporterName,
      reportedUserName: report.reportedUserName,
      action,
    });
    setNote('');
    setSubmitError('');
  };

  const handleSubmitTriage = async () => {
    if (!modal) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await triageReport(modal.reportId, modal.action, note.trim());
      setModal(null);
      await fetchReports();
    } catch {
      setSubmitError('Failed to submit triage action.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Reports</h1>
        <p className="text-muted text-sm mt-1">Triage user-submitted reports</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface border border-border rounded-xl p-1 w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
              activeTab === tab.key
                ? 'bg-primary text-white'
                : 'text-muted hover:text-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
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
                <th className="text-left px-6 py-4 text-muted font-medium">Reporter</th>
                <th className="text-left px-6 py-4 text-muted font-medium">
                  Reported User
                </th>
                <th className="text-left px-6 py-4 text-muted font-medium">Category</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Severity</th>
                <th className="text-left px-6 py-4 text-muted font-medium">Date</th>
                {activeTab === 'pending' && (
                  <th className="text-left px-6 py-4 text-muted font-medium">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-16">
                    <div className="inline-block w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-muted">
                    No reports in this queue.
                  </td>
                </tr>
              ) : (
                reports.map((report) => (
                  <tr
                    key={report.id}
                    className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-6 py-4 text-text font-medium">
                      {report.reporterName}
                    </td>
                    <td className="px-6 py-4 text-text">{report.reportedUserName}</td>
                    <td className="px-6 py-4 text-muted capitalize">{report.category}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          SEVERITY_BADGE[report.severity] || SEVERITY_BADGE.low
                        }`}
                      >
                        {report.severity}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted">
                      {new Date(report.createdAt).toLocaleDateString()}
                    </td>
                    {activeTab === 'pending' && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {(['accept', 'dismiss', 'escalate'] as Action[]).map(
                            (action) => (
                              <button
                                key={action}
                                onClick={() => openModal(report, action)}
                                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                                  action === 'accept'
                                    ? 'bg-green-900/40 hover:bg-green-900/60 text-green-400 border-green-700/50'
                                    : action === 'dismiss'
                                    ? 'bg-gray-800 hover:bg-gray-700 text-gray-400 border-gray-600/50'
                                    : 'bg-orange-900/40 hover:bg-orange-900/60 text-orange-400 border-orange-700/50'
                                }`}
                              >
                                {ACTION_CONFIG[action].icon}{' '}
                                {action.charAt(0).toUpperCase() + action.slice(1)}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Triage Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-semibold text-text mb-1">
              {ACTION_CONFIG[modal.action].icon} {ACTION_CONFIG[modal.action].label}
            </h3>
            <p className="text-muted text-sm mb-5">
              Report by{' '}
              <span className="text-text font-medium">{modal.reporterName}</span> against{' '}
              <span className="text-text font-medium">{modal.reportedUserName}</span>
            </p>

            {submitError && (
              <div className="mb-4 px-3 py-2 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm">
                {submitError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-muted mb-1.5">
                Resolution Note{' '}
                <span className="text-muted font-normal">(optional)</span>
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add context or reasoning..."
                rows={3}
                className="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary resize-none text-sm"
              />
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setModal(null)}
                className="flex-1 py-2.5 text-sm border border-border rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors"
              >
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
          </div>
        </div>
      )}
    </div>
  );
}
