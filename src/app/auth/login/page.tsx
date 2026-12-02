'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { Eye, EyeOff, Mail, Lock, ArrowLeft, Loader2 } from 'lucide-react';
import { friendlyAuthError, safeRedirectPath } from '@/lib/auth-errors';
import Logo from '@/components/brand/Logo';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // QA W-19 (2026-11-30): only same-site paths are honoured; an absolute/protocol-relative URL
  // in ?redirect= would otherwise send the user off-site right after they sign in.
  const redirectTo = safeRedirectPath(searchParams.get('redirect'));
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(
    // The phone menu's Register button links to /auth/login?mode=register
    searchParams.get('mode') === 'register' ? 'signup' : 'login'
  );

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(friendlyAuthError(error));
      } else {
        // Redirect to the specified page or home
        router.push(redirectTo);
        router.refresh();
      }
    } catch (err) {
      // fetch() itself threw (offline / DNS / backend unreachable)
      setError(friendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setError(friendlyAuthError(error));
        return;
      }

      // QA W-03 (2026-11-30): no confirmation email is sent (project has "Confirm email" off),
      // so never promise one. If signUp did not hand back a session, sign in with the same
      // credentials; only if that fails do we ask the user to sign in themselves.
      let signedIn = !!data.session;
      if (!signedIn) {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        signedIn = !signInError;
      }

      if (signedIn) {
        setNotice('Account created. Taking you in…');
        router.push(redirectTo);
        router.refresh();
      } else {
        setMode('login');
        setNotice('Account created. Please sign in with your email and password.');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
      });

      if (error) {
        setError(friendlyAuthError(error));
      } else {
        setNotice('If that email has an account, a password reset link is on its way. Check your inbox.');
        setMode('login');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100dvh-104px)] items-center justify-center bg-background px-4 py-6">
      <div className="w-full max-w-md">
        {/* Back to Home */}
        <Link
          href="/"
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        {/* Card */}
        <div className="rounded-2xl border border-border bg-white p-6 shadow-lg sm:p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            {/* Navy-KB logo on the white card (the white-KB file would be invisible here) */}
            <div className="mx-auto mb-5 flex justify-center">
              <Logo tone="light" height={44} priority />
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              {mode === 'login' && 'Welcome Back'}
              {mode === 'signup' && 'Create Account'}
              {mode === 'forgot' && 'Reset Password'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === 'login' && (redirectTo === '/checkout' ? 'Sign in to complete your order' : 'Sign in to your KB Stylish account')}
              {mode === 'signup' && (redirectTo === '/checkout' ? 'Create account to complete your order' : 'Join KB Stylish today')}
              {mode === 'forgot' && 'Enter your email to reset password'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div role="alert" className="mb-4 rounded-[10px] border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Inline success / info message (replaces browser alert()) */}
          {notice && !error && (
            <div role="status" className="mb-4 rounded-[10px] border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {notice}
            </div>
          )}

          {/* Form */}
          <form onSubmit={mode === 'login' ? handleLogin : mode === 'signup' ? handleSignup : handleForgotPassword}>
            {/* Email */}
            <div className="mb-4">
              <label htmlFor="auth-email" className="mb-1 block text-sm font-medium text-foreground">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="min-h-12 w-full rounded-[10px] border border-input bg-white pl-10 pr-4 text-base text-foreground focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
                />
              </div>
            </div>

            {/* Password (not shown for forgot mode) */}
            {mode !== 'forgot' && (
              <div className="mb-6">
                <label htmlFor="auth-password" className="mb-1 block text-sm font-medium text-foreground">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={mode === 'signup' ? 8 : undefined} // 8 = mobile rule (QA A-07); never enforced on sign-in, old accounts may be shorter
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
            )}

            {/* Forgot Password Link (login mode only) */}
            {mode === 'login' && (
              <div className="mb-6 text-right">
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(null); setNotice(null); }}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-brand-blue hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              {mode === 'login' && (isLoading ? 'Signing in...' : 'Sign In')}
              {mode === 'signup' && (isLoading ? 'Creating account...' : 'Create Account')}
              {mode === 'forgot' && (isLoading ? 'Sending...' : 'Send Reset Link')}
            </button>
          </form>

          {/* Mode Switcher */}
          <div className="mt-5 text-center text-sm text-muted-foreground">
            {mode === 'login' && (
              <>
                Don&apos;t have an account?{' '}
                <button
                  onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
                  className="inline-flex min-h-11 items-center px-1 font-semibold text-brand-blue hover:underline"
                >
                  Sign up
                </button>
              </>
            )}
            {mode === 'signup' && (
              <>
                Already have an account?{' '}
                <button
                  onClick={() => { setMode('login'); setError(null); setNotice(null); }}
                  className="inline-flex min-h-11 items-center px-1 font-semibold text-brand-blue hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
            {mode === 'forgot' && (
              <button
                onClick={() => { setMode('login'); setError(null); setNotice(null); }}
                className="inline-flex min-h-11 items-center px-1 font-semibold text-brand-blue hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="mt-5 text-center text-xs text-muted-foreground">
          By continuing, you agree to our{' '}
          <Link href="/legal/terms" className="text-brand-blue hover:underline">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" className="text-brand-blue hover:underline">
            Privacy Policy
          </Link>
        </p>
      </div>
    </main>
  );
}
