'use client';

import { useEffect, useState } from 'react';
import { getMetrics } from '@/lib/api';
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

interface Metrics {
  dau: number;
  mau: number;
  swipeVolume24h: number;
  likeRatio: number;
  matchRate: number;
  messageRate: number;
  conversionRate: number;
  reportRate: number;
  retention: { d1: number; d7: number; d30: number };
}

function MetricCard({
  label,
  value,
  suffix = '',
}: {
  label: string;
  value: number | string;
  suffix?: string;
}) {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-1">
      <span className="text-2xl font-bold text-primary">
        {value}
        {suffix}
      </span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

function fmt(n: number, decimals = 1) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(decimals) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(decimals) + 'K';
  return String(n);
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getMetrics()
      .then((res) => {
        setMetrics(res.data?.data ?? res.data);
      })
      .catch(() => {
        setError('Failed to load metrics. Please refresh.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-400">{error}</p>
      </div>
    );
  }

  const m = metrics!;

  const ret = m.retention ?? { d1: 0, d7: 0, d30: 0 };
  const retentionData = [
    { name: 'D1 Retention', value: ret.d1, fill: '#E8315B' },
    { name: 'D7 Retention', value: ret.d7, fill: '#9333EA' },
    { name: 'D30 Retention', value: ret.d30, fill: '#3B82F6' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-text">Dashboard</h1>
        <p className="text-muted text-sm mt-1">Platform-wide metrics overview</p>
      </div>

      {/* Primary metrics — 8 cards */}
      <div>
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-4">
          Core Metrics
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <MetricCard label="Daily Active Users" value={fmt(m.dau)} />
          <MetricCard label="Monthly Active Users" value={fmt(m.mau)} />
          <MetricCard label="Swipe Volume (24h)" value={fmt(m.swipeVolume24h)} />
          <MetricCard label="Like Ratio" value={m.likeRatio.toFixed(1)} suffix="%" />
          <MetricCard label="Match Rate" value={m.matchRate.toFixed(1)} suffix="%" />
          <MetricCard label="Message Rate" value={m.messageRate.toFixed(1)} suffix="%" />
          <MetricCard
            label="Conversion Rate"
            value={m.conversionRate.toFixed(1)}
            suffix="%"
          />
          <MetricCard label="Report Rate" value={m.reportRate.toFixed(2)} suffix="%" />
        </div>
      </div>

      {/* Retention cards */}
      <div>
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-4">
          Retention
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <MetricCard label="D1 Retention" value={ret.d1.toFixed(1)} suffix="%" />
          <MetricCard label="D7 Retention" value={ret.d7.toFixed(1)} suffix="%" />
          <MetricCard label="D30 Retention" value={ret.d30.toFixed(1)} suffix="%" />
        </div>
      </div>

      {/* Bar Chart */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-6">
          Retention Breakdown
        </h2>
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
              formatter={(value: number) => [`${value.toFixed(1)}%`, 'Retention']}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {retentionData.map((entry, index) => (
                <Cell key={index} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
