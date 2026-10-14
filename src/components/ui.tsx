'use client';

import { ReactNode, useEffect } from 'react';

export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`inline-block ${cls} border-2 border-primary border-t-transparent rounded-full animate-spin`}
    />
  );
}

export function LoadingBlock() {
  return (
    <div className="flex items-center justify-center h-64">
      <Spinner size="lg" />
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  compact = false,
}: {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={`flex ${
        compact ? 'flex-row items-center justify-between gap-4' : 'flex-col items-center gap-3 text-center'
      } px-4 py-3 bg-red-900/30 border border-red-700 text-red-300 rounded-lg text-sm`}
    >
      <span>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="shrink-0 px-3 py-1.5 text-xs font-medium bg-red-800/60 hover:bg-red-700/70 text-red-100 border border-red-600/60 rounded-lg transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function Notice({
  kind,
  message,
  onDismiss,
}: {
  kind: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
}) {
  const cls =
    kind === 'error'
      ? 'bg-red-900/30 border-red-700 text-red-300'
      : 'bg-green-900/30 border-green-700 text-green-300';
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-4 px-4 py-3 border rounded-lg text-sm ${cls}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 text-xs opacity-70 hover:opacity-100"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && <span className="text-5xl mb-4">{icon}</span>}
      <p className="text-text font-medium">{title}</p>
      {subtitle && <p className="text-muted text-sm mt-1">{subtitle}</p>}
    </div>
  );
}

export function Badge({ className, label }: { className: string; label: string }) {
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${className}`}>
      {label}
    </span>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  noun,
  disabled,
  bordered = true,
  onChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  noun?: string;
  disabled?: boolean;
  /** Draw a top divider (when placed under a table inside a card). */
  bordered?: boolean;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const btn =
    'px-4 py-2 text-sm bg-surface border border-border rounded-lg text-text hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
  return (
    <div
      className={`flex items-center justify-between gap-4 px-6 py-4 ${
        bordered ? 'border-t border-border' : ''
      }`}
    >
      <span className="text-muted text-sm">
        Page {page} of {totalPages}
        {typeof total === 'number' ? ` (${total.toLocaleString()} ${noun ?? 'items'})` : ''}
      </span>
      <div className="flex gap-2">
        <button disabled={disabled || page <= 1} onClick={() => onChange(page - 1)} className={btn}>
          Previous
        </button>
        <button
          disabled={disabled || page >= totalPages}
          onClick={() => onChange(page + 1)}
          className={btn}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: T; label: string }[];
  active: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 bg-surface border border-border rounded-xl p-1 w-fit">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
            active === tab.key ? 'bg-primary text-white' : 'text-muted hover:text-text'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-lg font-semibold text-text mb-1">{title}</h3>
        {subtitle && <p className="text-muted text-sm mb-5">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

export function Avatar({ url, name, size = 9 }: { url?: string | null; name?: string | null; size?: 8 | 9 | 10 }) {
  const dim = size === 8 ? 'w-8 h-8' : size === 10 ? 'w-10 h-10' : 'w-9 h-9';
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name || 'User photo'}
        className={`${dim} rounded-full object-cover border border-border shrink-0 bg-bg`}
      />
    );
  }
  return (
    <div
      className={`${dim} rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-primary font-bold text-sm shrink-0`}
    >
      {initial}
    </div>
  );
}

export function formatDate(value?: string | null, withTime = false): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return withTime ? d.toLocaleString() : d.toLocaleDateString();
}

export const inputClass =
  'w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm';

export const cancelButtonClass =
  'flex-1 py-2.5 text-sm border border-border rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors';

export function ConfigErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="w-full px-4 py-3 bg-red-900/60 border-b border-red-700 text-red-200 text-sm text-center"
    >
      {message}
    </div>
  );
}
