'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSubscriptionStats, SubscriptionStats } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { ErrorState, LoadingBlock } from '@/components/ui';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface StatCardProps {
  label: string;
  value: string | number;
  accent?: boolean;
}

function StatCard({ label, value, accent }: StatCardProps) {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-1">
      <span
        className={`text-2xl font-bold ${
          value === '—' ? 'text-muted' : accent ? 'text-primary' : 'text-text'
        }`}
      >
        {value}
      </span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

const PIE_COLORS = ['#6B7280', '#EAB308', '#9333EA'];

const num = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) ? n : null;
const count = (n: unknown): string => {
  const v = num(n);
  return v === null ? '—' : v.toLocaleString();
};

export default function SubscriptionsPage() {
  const [stats, setStats] = useState<Partial<SubscriptionStats> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getSubscriptionStats();
      if (!res.data || typeof res.data !== 'object') {
        throw new Error('Unexpected subscription stats response from server.');
      }
      setStats(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load subscription stats.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingBlock />;

  if (error || !stats) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-text">Subscriptions</h1>
          <p className="text-muted text-sm mt-1">Revenue and subscriber overview</p>
        </div>
        <ErrorState message={error || 'No subscription data available.'} onRetry={load} />
      </div>
    );
  }

  const s = stats;

  const tier = {
    free: num(s.byTier?.free) ?? 0,
    gold: num(s.byTier?.gold) ?? 0,
    platinum: num(s.byTier?.platinum) ?? 0,
  };
  const pieData = [
    { name: 'Free', value: tier.free },
    { name: 'Gold', value: tier.gold },
    { name: 'Platinum', value: tier.platinum },
  ];
  const pieTotal = pieData.reduce((sum, e) => sum + e.value, 0);

  const formatMRR = (value: unknown) => {
    const n = num(value);
    if (n === null) return '—';
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(2)}`;
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-text">Subscriptions</h1>
        <p className="text-muted text-sm mt-1">Revenue and subscriber overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <StatCard label="Total Paid Subscribers" value={count(s.totalPaid)} />
        <StatCard label="Gold Members" value={count(s.byTier?.gold)} />
        <StatCard label="Platinum Members" value={count(s.byTier?.platinum)} />
        <StatCard label="New This Month" value={count(s.newThisMonth)} />
        <StatCard label="Churned" value={count(s.churned)} />
        <StatCard
          label="Estimated MRR"
          value={formatMRR(s.estimatedMRR)}
          accent
        />
      </div>

      {/* Pie chart */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-6">
          Tier Distribution
        </h2>
        {pieTotal === 0 ? (
          <p className="text-muted text-sm py-12 text-center">No subscriber data yet.</p>
        ) : (
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="w-full md:w-64 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1A1A2E',
                    border: '1px solid #2A2A3E',
                    borderRadius: 8,
                    color: '#F0F0F5',
                  }}
                  formatter={(value: number) => [Number(value).toLocaleString(), 'Users']}
                />
                <Legend
                  formatter={(value) => (
                    <span style={{ color: '#F0F0F5', fontSize: 13 }}>{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Legend detail */}
          <div className="flex-1 space-y-4">
            {pieData.map((entry, index) => {
              const pct = pieTotal > 0 ? ((entry.value / pieTotal) * 100).toFixed(1) : '0.0';
              return (
                <div key={entry.name} className="flex items-center gap-4">
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: PIE_COLORS[index] }}
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-text">{entry.name}</span>
                      <span className="text-sm text-muted">
                        {entry.value.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-bg rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: PIE_COLORS[index],
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
