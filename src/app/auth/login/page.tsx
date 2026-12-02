'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { Eye, EyeOff, Mail, Lock, ArrowLeft, Loader2 } from 'lucide-react';
import { friendlyAuthError, safeRedirectPath } from '@/lib/auth-errors';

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
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');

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
    <main className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Back to Home */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-[#1976D2] mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        {/* Card */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-[#1976D2] rounded-xl flex items-center justify-center mx-auto mb-4">
              <span className="text-white font-bold text-2xl">KB</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-800">
              {mode === 'login' && 'Welcome Back'}
              {mode === 'signup' && 'Create Account'}
              {mode === 'forgot' && 'Reset Password'}
            </h1>
            <p className="text-gray-500 mt-1">
              {mode === 'login' && (redirectTo === '/checkout' ? 'Sign in to complete your order' : 'Sign in to your KB Stylish account')}
              {mode === 'signup' && (redirectTo === '/checkout' ? 'Create account to complete your order' : 'Join KB Stylish today')}
              {mode === 'forgot' && 'Enter your email to reset password'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Inline success / info message (replaces browser alert()) */}
          {notice && !error && (
            <div role="status" className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
              {notice}
            </div>
          )}

          {/* Form */}
          <form onSubmit={mode === 'login' ? handleLogin : mode === 'signup' ? handleSignup : handleForgotPassword}>
            {/* Email */}
            <div className="mb-4">
              <label htmlFor="auth-email" className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1976D2] focus:border-transparent"
                />
              </div>
            </div>

            {/* Password (not shown for forgot mode) */}
            {mode !== 'forgot' && (
              <div className="mb-6">
                <label htmlFor="auth-password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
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
            )}

            {/* Forgot Password Link (login mode only) */}
            {mode === 'login' && (
              <div className="mb-6 text-right">
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(null); setNotice(null); }}
                  className="text-sm text-[#1976D2] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#1976D2] text-white font-semibold rounded-lg hover:bg-[#1565C0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              {mode === 'login' && (isLoading ? 'Signing in...' : 'Sign In')}
              {mode === 'signup' && (isLoading ? 'Creating account...' : 'Create Account')}
              {mode === 'forgot' && (isLoading ? 'Sending...' : 'Send Reset Link')}
            </button>
          </form>

          {/* Mode Switcher */}
          <div className="mt-6 text-center text-sm text-gray-600">
            {mode === 'login' && (
              <>
                Don&apos;t have an account?{' '}
                <button
                  onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
                  className="text-[#1976D2] font-medium hover:underline"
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
                  className="text-[#1976D2] font-medium hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
            {mode === 'forgot' && (
              <button
                onClick={() => { setMode('login'); setError(null); setNotice(null); }}
                className="text-[#1976D2] font-medium hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500 mt-6">
          By continuing, you agree to our{' '}
          <Link href="/legal/terms" className="text-[#1976D2] hover:underline">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" className="text-[#1976D2] hover:underline">
            Privacy Policy
          </Link>
        </p>
      </div>
    </main>
  );
}
