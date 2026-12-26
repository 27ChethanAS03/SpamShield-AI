import { useState, type FormEvent } from 'react';
import { ArrowLeft, Database, ShieldCheck } from 'lucide-react';
import {
  isSupabaseConfigured,
  signInWithEmail,
  signInWithGoogleOAuth,
  signUpWithEmail,
} from '../lib/supabase';
import type { HealthStatus } from '../lib/types';
import { BrandMark } from './BrandMark';

interface LoginPageProps {
  health: HealthStatus | null;
  onBack: () => void;
  onSuccess: () => void;
  onOpenGuestScanner: () => void;
}

export function LoginPage({
  health,
  onBack,
  onSuccess,
  onOpenGuestScanner,
}: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clientReady = isSupabaseConfigured;
  const serverReady = health?.supabaseConfigured ?? false;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!clientReady) {
      setError(
        'Supabase Auth is not configured in this environment yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign-in.',
      );
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail({ email, password, fullName });
        if (res.session) {
          onSuccess();
        } else {
          setNotice(
            'Account created. Check your email inbox to confirm your Supabase account, then sign in.',
          );
          setMode('login');
        }
      } else {
        await signInWithEmail({ email, password });
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete authentication.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    if (!clientReady) {
      setError(
        'Supabase Auth is not configured in this environment yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      );
      return;
    }
    setLoading(true);
    try {
      await signInWithGoogleOAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070D1B] text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="max-w-7xl w-full mx-auto px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to overview
        </button>
        <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-900 dark:text-white">
          <BrandMark className="w-5 h-5" />
          SpamShield AI
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] rounded-xl p-8">
          <div className="mb-6">
            <BrandMark className="w-8 h-8 mb-3" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in with Supabase' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Connect to your private PostgreSQL detection history and analytics workspace.
            </p>
          </div>

          {(!clientReady || !serverReady) && (
            <div className="mb-6 p-4 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Supabase credentials required
              </div>
              <p className="leading-relaxed">
                Set <span className="font-mono">VITE_SUPABASE_URL</span>,{' '}
                <span className="font-mono">VITE_SUPABASE_ANON_KEY</span>,{' '}
                <span className="font-mono">SUPABASE_URL</span>, and{' '}
                <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> in your environment, then run{' '}
                <span className="font-mono">database/schema.sql</span> in Supabase.
              </p>
              <button
                type="button"
                onClick={onOpenGuestScanner}
                className="text-violet-700 dark:text-violet-300 font-semibold underline cursor-pointer"
              >
                Open workspace to run live ML predictions without saving →
              </button>
            </div>
          )}

          <div className="inline-flex w-full items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter password' : 'Minimum 6 characters'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !clientReady}
              className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={loading || !clientReady}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Continue with Google (Supabase OAuth)
          </button>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Row Level Security isolates every profile, detection record, and settings entry inside Supabase PostgreSQL.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
