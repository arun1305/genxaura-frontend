'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { loginAdmin, API_CONFIG_ERROR } from '@/lib/api';
import { setToken, LOGIN_REASON_MESSAGES, LoginRedirectReason } from '@/lib/auth';
import { getErrorMessage, getErrorStatus } from '@/lib/errors';
import { ConfigErrorBanner } from '@/components/ui';

const NO_ADMIN_ACCESS = 'This account does not have admin access';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // Show why the user was sent here (session expired, not authorized, ...).
  // Read from window.location to avoid a Suspense boundary for useSearchParams.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = (Object.keys(LOGIN_REASON_MESSAGES) as LoginRedirectReason[]).find((r) =>
      params.has(r)
    );
    if (reason) setInfo(LOGIN_REASON_MESSAGES[reason]);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (API_CONFIG_ERROR) {
      setError(API_CONFIG_ERROR);
      return;
    }
    setLoading(true);
    try {
      const res = await loginAdmin(email.trim(), password);
      const data = res.data?.data;
      const token = data?.tokens?.accessToken;
      if (!token || !data?.user) {
        setError('Unexpected response from server. Please try again.');
        return;
      }
      if (data.user.isAdmin !== true) {
        // Do not store the token or call anything else.
        setError(NO_ADMIN_ACCESS);
        return;
      }
      setToken(token);
      router.replace('/dashboard');
    } catch (err: unknown) {
      const status = getErrorStatus(err);
      setError(
        status === 401
          ? 'Invalid email or password.'
          : getErrorMessage(err, 'Sign in failed. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <ConfigErrorBanner message={API_CONFIG_ERROR} />
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-10">
            <h1 className="text-4xl font-extrabold text-primary tracking-tight">GenXAura</h1>
            <p className="text-muted text-sm mt-2 tracking-widest uppercase">Admin Portal</p>
          </div>

          {/* Card */}
          <div className="bg-surface border border-border rounded-2xl p-8 shadow-2xl">
            <h2 className="text-xl font-semibold text-text mb-6">Sign in to continue</h2>

            {info && !error && (
              <div
                role="status"
                className="mb-5 px-4 py-3 rounded-lg bg-yellow-900/30 border border-yellow-700 text-yellow-300 text-sm"
              >
                {info}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-5 px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-300 text-sm"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-muted mb-1.5">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-muted mb-1.5">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-text placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !!API_CONFIG_ERROR}
                className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-muted text-xs mt-6">
            GenXAura Admin &copy; {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  );
}
