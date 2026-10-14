'use client';

import { useCallback, useEffect, useState } from 'react';
import { getMetrics, Metrics } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { ErrorState, LoadingBlock } from '@/components/ui';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

function MetricCard({
  label,
  value,
  suffix = '',
}: {
  label: string;
  value: number | string;
  suffix?: string;
}) {
  const missing = value === '—';
  return (
    <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-1">
      <span className={`text-2xl font-bold ${missing ? 'text-muted' : 'text-primary'}`}>
        {value}
        {!missing && suffix}
      </span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function fmt(n: unknown, decimals = 1): string {
  if (!isNum(n)) return '—';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(decimals) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(decimals) + 'K';
  return String(n);
}

function pct(n: unknown, decimals = 1): string {
  return isNum(n) ? n.toFixed(decimals) : '—';
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Partial<Metrics> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMetrics();
      if (!res.data || typeof res.data !== 'object') {
        throw new Error('Unexpected metrics response from server.');
      }
      setMetrics(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingBlock />;

  if (error || !metrics) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-text">Dashboard</h1>
          <p className="text-muted text-sm mt-1">Platform-wide metrics overview</p>
        </div>
        <ErrorState message={error || 'No metrics available.'} onRetry={load} />
      </div>
    );
  }

  const m = metrics;
  const ret = {
    d1: isNum(m.retention?.d1) ? m.retention!.d1 : null,
    d7: isNum(m.retention?.d7) ? m.retention!.d7 : null,
    d30: isNum(m.retention?.d30) ? m.retention!.d30 : null,
  };
  const retentionData = [
    { name: 'D1 Retention', value: ret.d1 ?? 0, fill: '#E8315B' },
    { name: 'D7 Retention', value: ret.d7 ?? 0, fill: '#9333EA' },
    { name: 'D30 Retention', value: ret.d30 ?? 0, fill: '#3B82F6' },
  ];
  const hasRetention = ret.d1 !== null || ret.d7 !== null || ret.d30 !== null;

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Dashboard</h1>
          <p className="text-muted text-sm mt-1">Platform-wide metrics overview</p>
        </div>
        <button
          onClick={load}
          className="px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Primary metrics */}
      <div>
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-4">
          Core Metrics
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <MetricCard label="Daily Active Users" value={fmt(m.dau)} />
          <MetricCard label="Monthly Active Users" value={fmt(m.mau)} />
          <MetricCard label="Swipe Volume (24h)" value={fmt(m.swipeVolume24h)} />
          <MetricCard label="Like Ratio" value={pct(m.likeRatio)} suffix="%" />
          <MetricCard label="Match Rate" value={pct(m.matchRate)} suffix="%" />
          <MetricCard label="Message Rate" value={pct(m.messageRate)} suffix="%" />
          <MetricCard label="Conversion Rate" value={pct(m.conversionRate)} suffix="%" />
          <MetricCard label="Reports (24h)" value={fmt(m.reportsToday)} />
          <MetricCard label="Report Rate" value={pct(m.reportRate, 2)} suffix="%" />
        </div>
      </div>

      {/* Retention cards */}
      <div>
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-4">
          Retention
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <MetricCard label="D1 Retention" value={pct(ret.d1)} suffix="%" />
          <MetricCard label="D7 Retention" value={pct(ret.d7)} suffix="%" />
          <MetricCard label="D30 Retention" value={pct(ret.d30)} suffix="%" />
        </div>
      </div>

      {/* Bar Chart */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-6">
          Retention Breakdown
        </h2>
        {hasRetention ? (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={retentionData}
              margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
              barCategoryGap="40%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2A3E" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#6B7280', fontSize: 13 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#6B7280', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                domain={[0, 100]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1A1A2E',
                  border: '1px solid #2A2A3E',
                  borderRadius: 8,
                  color: '#F0F0F5',
                }}
                formatter={(value: number) => [`${Number(value).toFixed(1)}%`, 'Retention']}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {retentionData.map((entry, index) => (
                  <Cell key={index} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-muted text-sm py-12 text-center">No retention data available.</p>
        )}
      </div>
    </div>
  );
}
