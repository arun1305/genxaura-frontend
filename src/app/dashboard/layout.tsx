'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { getToken, clearToken } from '@/lib/auth';
import { logoutAdmin, API_CONFIG_ERROR } from '@/lib/api';
import { ConfigErrorBanner } from '@/components/ui';

const navItems = [
  { label: 'Dashboard', icon: '📊', href: '/dashboard' },
  { label: 'Users', icon: '👥', href: '/dashboard/users' },
  { label: 'Reports', icon: '🚨', href: '/dashboard/reports' },
  { label: 'Photos', icon: '🖼️', href: '/dashboard/photos' },
  { label: 'Verifications', icon: '🪪', href: '/dashboard/verifications' },
  { label: 'Subscriptions', icon: '💎', href: '/dashboard/subscriptions' },
  { label: 'Broadcasts', icon: '📣', href: '/dashboard/broadcasts' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/login');
    } else {
      setChecked(true);
    }
  }, [router]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    // Best effort: tell the server first (needs the token), then clear locally.
    await logoutAdmin();
    clearToken();
    router.replace('/login');
  };

  if (!checked) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Sidebar */}
      <aside
        className="fixed top-0 left-0 h-full flex flex-col bg-surface border-r border-border z-40"
        style={{ width: 240 }}
      >
        {/* Logo */}
        <div className="px-6 py-6 border-b border-border">
          <span className="text-2xl font-extrabold text-primary tracking-tight">GenXAura</span>
          <p className="text-muted text-xs mt-0.5 tracking-widest uppercase">Admin</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-primary/20 text-primary border border-primary/30'
                    : 'text-muted hover:text-text hover:bg-white/5'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="px-3 py-4 border-t border-border">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-muted hover:text-red-400 hover:bg-red-900/20 transition-colors duration-150 disabled:opacity-60"
          >
            <span className="text-base">🚪</span>
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-h-screen overflow-y-auto" style={{ marginLeft: 240 }}>
        <ConfigErrorBanner message={API_CONFIG_ERROR} />
        <div className="p-8">{children}</div>
      </main>
    </div>
  );
}
