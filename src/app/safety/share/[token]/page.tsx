'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL, API_CONFIG_ERROR } from '@/lib/config';

const REFRESH_MS = 30_000;

interface ShareView {
  userName: string | null;
  userPhoto: string | null;
  dateVenueName: string | null;
  dateVenueAddress: string | null;
  matchPersonName: string | null;
  lastLocation: { lat: number; lng: number; address?: string | null } | null;
  lastLocationAt: string | null;
  expiresAt: string | null;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'invalid' } // 400 / 404 / expired
  | { kind: 'error'; message: string }; // network / server error, no data yet

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function relativeTime(date: Date, now: number): string {
  const diffMs = now - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hours} h ${rem} min ago` : `${hours} h ago`;
}

function timeUntil(date: Date, now: number): string {
  const mins = Math.max(0, Math.round((date.getTime() - now) / 60_000));
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `in ${hours} h ${rem} min` : `in ${hours} h`;
}

const isFiniteNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export default function EmergencySharePage({ params }: { params: { token: string } }) {
  const token = params.token;
  const [data, setData] = useState<ShareView | null>(null);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [refreshError, setRefreshError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [photoBroken, setPhotoBroken] = useState(false);
  const stopped = useRef(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (stopped.current || inFlight.current) return;
    if (API_CONFIG_ERROR) {
      setState({ kind: 'error', message: 'This service is temporarily unavailable.' });
      return;
    }
    inFlight.current = true;
    try {
      const res = await fetch(
        `${API_BASE_URL}/verification/emergency-share/view/${encodeURIComponent(token)}`,
        { cache: 'no-store', headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer' }
      );
      if (res.status === 404 || res.status === 400 || res.status === 410) {
        stopped.current = true;
        setData(null);
        setState({ kind: 'invalid' });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      // Public endpoint uses the { success, data } envelope; tolerate a raw object too.
      const view: ShareView | null =
        json && typeof json === 'object' && 'data' in json ? json.data : json;
      if (!view || typeof view !== 'object') {
        stopped.current = true;
        setData(null);
        setState({ kind: 'invalid' });
        return;
      }
      setData(view);
      setState({ kind: 'ready' });
      setRefreshError(false);
    } catch {
      // Keep showing the last known data if we have it.
      setRefreshError(true);
      setState((prev) =>
        prev.kind === 'ready'
          ? prev
          : { kind: 'error', message: "We couldn't load this safety share. Retrying…" }
      );
    } finally {
      inFlight.current = false;
      setNow(Date.now());
    }
  }, [token]);

  useEffect(() => {
    load();
    const interval = setInterval(() => {
      setNow(Date.now());
      load();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  useEffect(() => setPhotoBroken(false), [data?.userPhoto]);

  const expiresAt = parseDate(data?.expiresAt);
  const expiredLocally = !!expiresAt && expiresAt.getTime() <= now;

  // ─── Render states ─────────────────────────────────────────────────────────

  if (state.kind === 'loading') {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted text-sm">Loading safety details…</p>
        </div>
      </Shell>
    );
  }

  if (state.kind === 'invalid' || expiredLocally) {
    return (
      <Shell>
        <div className="bg-surface border border-border rounded-2xl p-8 text-center">
          <div className="text-5xl mb-4">🔒</div>
          <h1 className="text-xl font-semibold text-text">This link has expired or is invalid</h1>
          <p className="text-muted text-sm mt-2">
            The person who shared it may have ended their date, or the share timed out. If you are
            worried about their safety, try contacting them directly or call your local emergency
            number.
          </p>
        </div>
      </Shell>
    );
  }

  if (state.kind === 'error' || !data) {
    return (
      <Shell>
        <div className="bg-surface border border-border rounded-2xl p-8 text-center">
          <div className="text-5xl mb-4">📡</div>
          <h1 className="text-lg font-semibold text-text">
            {state.kind === 'error' ? state.message : 'Unable to load this safety share.'}
          </h1>
          <button
            onClick={() => load()}
            className="mt-5 px-5 py-2.5 bg-primary hover:bg-primary/90 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  const name = data.userName?.trim() || 'Your contact';
  const loc = data.lastLocation;
  const hasLoc = !!loc && isFiniteNum(loc.lat) && isFiniteNum(loc.lng);
  const locAt = parseDate(data.lastLocationAt);
  const mapsUrl = hasLoc ? `https://www.google.com/maps?q=${loc!.lat},${loc!.lng}` : null;
  const stale = !!locAt && now - locAt.getTime() > 15 * 60_000;

  return (
    <Shell>
      {refreshError && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-lg bg-yellow-900/30 border border-yellow-700 text-yellow-300 text-sm"
        >
          Connection problem — showing the last details we received. Retrying automatically.
        </div>
      )}

      {/* Person */}
      <div className="bg-surface border border-border rounded-2xl p-6 flex items-center gap-4">
        {data.userPhoto && !photoBroken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.userPhoto}
            alt={name}
            className="w-20 h-20 rounded-full object-cover border-2 border-primary/40 shrink-0 bg-bg"
            onError={() => setPhotoBroken(true)}
          />
        ) : (
          <div className="w-20 h-20 rounded-full bg-primary/20 border-2 border-primary/40 flex items-center justify-center text-primary font-bold text-2xl shrink-0">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs text-muted uppercase tracking-widest">Safety share from</p>
          <h1 className="text-2xl font-bold text-text break-words">{name}</h1>
          {expiresAt && (
            <p className="text-xs text-muted mt-1">
              Link expires {timeUntil(expiresAt, now)} ·{' '}
              {expiresAt.toLocaleString([], {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          )}
        </div>
      </div>

      {/* Date details */}
      <div className="bg-surface border border-border rounded-2xl p-6 mt-4 space-y-4">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest">Date details</h2>
        <Detail label="Meeting" value={data.matchPersonName} />
        <Detail label="Venue" value={data.dateVenueName} />
        <Detail label="Venue address" value={data.dateVenueAddress} />
      </div>

      {/* Location */}
      <div className="bg-surface border border-border rounded-2xl p-6 mt-4">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-widest mb-4">
          Last known location
        </h2>
        {hasLoc ? (
          <>
            {loc!.address && <p className="text-text break-words">{loc!.address}</p>}
            <p className="text-muted text-xs mt-1">
              {loc!.lat.toFixed(5)}, {loc!.lng.toFixed(5)}
            </p>
            <p className={`text-sm mt-3 ${stale ? 'text-yellow-400' : 'text-muted'}`}>
              {locAt ? `Last updated ${relativeTime(locAt, now)}` : 'Update time unknown'}
              {stale && ' — location has not been updated recently'}
            </p>
            <a
              href={mapsUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white font-semibold py-3 rounded-lg transition-colors"
            >
              📍 Open in Google Maps
            </a>
          </>
        ) : (
          <p className="text-muted text-sm">No location has been shared yet.</p>
        )}
      </div>

      <p className="text-center text-muted text-xs mt-6">
        This page refreshes automatically every 30 seconds. In an emergency, call your local
        emergency number.
      </p>
    </Shell>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="text-text break-words">{value?.trim() || <span className="text-muted">Not provided</span>}</p>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg px-4 py-8">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <span className="text-2xl font-extrabold text-primary tracking-tight">GenXAura</span>
          <p className="text-muted text-xs mt-0.5 tracking-widest uppercase">Date Safety</p>
        </div>
        {children}
      </div>
    </div>
  );
}
