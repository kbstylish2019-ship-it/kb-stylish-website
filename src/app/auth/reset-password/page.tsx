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
import Logo from '@/components/brand/Logo';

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
    <main className="flex min-h-[calc(100dvh-104px)] items-center justify-center bg-background px-4 py-6">
      <div className="w-full max-w-md">
        <Link
          href="/auth/login"
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>

        <div className="rounded-2xl border border-border bg-white p-6 shadow-lg sm:p-8">
          <div className="text-center mb-8">
            <div className="mx-auto mb-5 flex justify-center">
              <Logo tone="light" height={44} priority />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Set a new password</h1>
            <p className="mt-1 text-sm text-muted-foreground">Choose a new password for your KB Stylish account</p>
          </div>

          {session === 'checking' && (
            <div className="flex justify-center py-6" role="status" aria-label="Checking your reset link">
              <Loader2 className="h-6 w-6 animate-spin text-brand-blue" />
            </div>
          )}

          {session === 'missing' && !done && (
            <div role="alert" className="text-center">
              <p className="mb-4 rounded-[10px] border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                This password reset link is invalid or has expired. Request a new one from the sign-in page.
              </p>
              <Link
                href="/auth/login"
                className="flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Go to sign in
              </Link>
            </div>
          )}

          {done && (
            <div role="status" className="text-center">
              <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-emerald-600" />
              <p className="mb-4 rounded-[10px] border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                Your password has been updated. You can now sign in with your new password.
              </p>
              <Link
                href="/auth/login"
                className="flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Continue to sign in
              </Link>
            </div>
          )}

          {session === 'ready' && !done && (
            <form onSubmit={handleSubmit} noValidate>
              {error && (
                <div role="alert" className="mb-4 rounded-[10px] border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="mb-4">
                <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-foreground">
                  New password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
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
                    className="min-h-12 w-full rounded-[10px] border border-input bg-white pl-10 pr-12 text-base text-foreground focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div className="mb-6">
                <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-foreground">
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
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
                    className="min-h-12 w-full rounded-[10px] border border-input bg-white pl-10 pr-4 text-base text-foreground focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
                {isLoading ? 'Saving...' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
