'use client';

// QA W-02 (2026-11-30): the "forgot password" email links to /auth/callback?type=recovery, which
// exchanges the code for a recovery session and now redirects here. Before this page existed
// nothing in the app called supabase.auth.updateUser({ password }), so a user who forgot their
// password could never set a new one.

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { Eye, EyeOff, Lock, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { friendlyAuthError } from '@/lib/auth-errors';

const MIN_LENGTH = 8;

export default function ResetPasswordPage() {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      ),
    []
  );

  // 'checking' until we know whether the recovery link produced a session.
  const [session, setSession] = useState<'checking' | 'ready' | 'missing'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled) setSession(data.session ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!cancelled) setSession('missing');
      });
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < MIN_LENGTH) {
      setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(friendlyAuthError(updateError));
        return;
      }
      // End the recovery session so the user signs in fresh with the new password.
      try {
        await supabase.auth.signOut();
      } catch {
        /* the password is already changed; a failed sign-out must not hide that */
      }
      setDone(true);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-[#1976D2] mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>

        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-[#1976D2] rounded-xl flex items-center justify-center mx-auto mb-4">
              <span className="text-white font-bold text-2xl">KB</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-800">Set a New Password</h1>
            <p className="text-gray-500 mt-1">Choose a new password for your KB Stylish account</p>
          </div>

          {session === 'checking' && (
            <div className="flex justify-center py-6" role="status" aria-label="Checking your reset link">
              <Loader2 className="h-6 w-6 animate-spin text-[#1976D2]" />
            </div>
          )}

          {session === 'missing' && !done && (
            <div role="alert" className="text-center">
              <p className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm mb-4">
                This password reset link is invalid or has expired. Request a new one from the sign-in page.
              </p>
              <Link
                href="/auth/login"
                className="inline-block w-full py-3 bg-[#1976D2] text-white font-semibold rounded-lg hover:bg-[#1565C0] transition-colors"
              >
                Go to sign in
              </Link>
            </div>
          )}

          {done && (
            <div role="status" className="text-center">
              <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-3" />
              <p className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm mb-4">
                Your password has been updated. You can now sign in with your new password.
              </p>
              <Link
                href="/auth/login"
                className="inline-block w-full py-3 bg-[#1976D2] text-white font-semibold rounded-lg hover:bg-[#1565C0] transition-colors"
              >
                Continue to sign in
              </Link>
            </div>
          )}

          {session === 'ready' && !done && (
            <form onSubmit={handleSubmit} noValidate>
              {error && (
                <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                  {error}
                </div>
              )}

              <div className="mb-4">
                <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 mb-1">
                  New password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    id="new-password"
                    name="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    minLength={MIN_LENGTH}
                    className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1976D2] focus:border-transparent"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div className="mb-6">
                <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    id="confirm-password"
                    name="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Type it again"
                    required
                    minLength={MIN_LENGTH}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1976D2] focus:border-transparent"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-[#1976D2] text-white font-semibold rounded-lg hover:bg-[#1565C0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
                {isLoading ? 'Saving...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
