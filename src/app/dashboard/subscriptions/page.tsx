'use client';

import { useEffect, useState } from 'react';
import { getSubscriptionStats } from '@/lib/api';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface SubscriptionStats {
  totalPaid: number;
  byTier: { free: number; gold: number; platinum: number };
  newThisMonth: number;
  churned: number;
  estimatedMRR: number;
}

interface StatCardProps {
  label: string;
  value: string | number;
  accent?: boolean;
}

function StatCard({ label, value, accent }: StatCardProps) {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-1">
      <span className={`text-2xl font-bold ${accent ? 'text-primary' : 'text-text'}`}>
        {value}
      </span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

const PIE_COLORS = ['#6B7280', '#EAB308', '#9333EA'];

export default function SubscriptionsPage() {
  const [stats, setStats] = useState<SubscriptionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getSubscriptionStats()
      .then((res) => {
        setStats(res.data?.data ?? res.data);
      })
      .catch(() => {
        setError('Failed to load subscription stats.');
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

  const s = stats!;

  const tier = s.byTier ?? { free: 0, gold: 0, platinum: 0 };
  const pieData = [
    { name: 'Free', value: tier.free },
    { name: 'Gold', value: tier.gold },
    { name: 'Platinum', value: tier.platinum },
  ];

  const formatMRR = (n: number) => {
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
        <StatCard label="Total Paid Subscribers" value={s.totalPaid.toLocaleString()} />
        <StatCard label="Gold Members" value={tier.gold.toLocaleString()} />
        <StatCard label="Platinum Members" value={tier.platinum.toLocaleString()} />
        <StatCard label="New This Month" value={s.newThisMonth.toLocaleString()} />
        <StatCard label="Churned" value={s.churned.toLocaleString()} />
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
                  formatter={(value: number) => [value.toLocaleString(), 'Users']}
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
              const total = pieData.reduce((sum, e) => sum + e.value, 0);
              const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : '0.0';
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
      </div>
    </div>
  );
}
