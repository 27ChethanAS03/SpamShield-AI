import { useState, type FormEvent } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import type {
  AppTheme,
  HealthStatus,
  NotificationPreferences,
  UserProfile,
  UserSettingsData,
} from '../lib/types';

interface SettingsViewProps {
  profile: UserProfile | null;
  settings: UserSettingsData | null;
  health: HealthStatus | null;
  theme: AppTheme;
  isAuthenticated: boolean;
  onSaveProfile: (fullName: string) => Promise<void>;
  onSaveSettings: (payload: {
    theme?: AppTheme;
    notificationPreferences?: NotificationPreferences;
  }) => Promise<void>;
  onToggleLocalTheme: (nextTheme: AppTheme) => void;
  onSignOut: () => Promise<void>;
  onOpenAuth: () => void;
}

const DEFAULT_AVATAR = '/src/assets/images/security_avatar_default_1798129199460.jpg';

export function SettingsView({
  profile,
  settings,
  health,
  theme,
  isAuthenticated,
  onSaveProfile,
  onSaveSettings,
  onToggleLocalTheme,
  onSignOut,
  onOpenAuth,
}: SettingsViewProps) {
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [notifs, setNotifs] = useState<NotificationPreferences>(
    settings?.notificationPreferences ?? {
      spamAlerts: true,
      weeklyDigest: false,
      highConfidenceOnly: true,
    },
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onOpenAuth();
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveProfile(fullName.trim());
      setFeedback('Profile updated in Supabase PostgreSQL.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeSwitch = async (nextTheme: AppTheme) => {
    if (!isAuthenticated) {
      onToggleLocalTheme(nextTheme);
      setFeedback(`Appearance updated to ${nextTheme} mode locally.`);
      return;
    }
    setSavingSettings(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveSettings({ theme: nextTheme });
      setFeedback(`Theme saved to Supabase as ${nextTheme} mode.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update theme preference.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleNotif = async (key: keyof NotificationPreferences) => {
    if (!isAuthenticated) {
      onOpenAuth();
      return;
    }
    const next = { ...notifs, [key]: !notifs[key] };
    setNotifs(next);
    setSavingSettings(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveSettings({ notificationPreferences: next });
      setFeedback('Notification preferences saved to Supabase.');
    } catch (err) {
      setNotifs(notifs);
      setError(err instanceof Error ? err.message : 'Unable to save notification preferences.');
    } finally {
      setSavingSettings(false);
    }
  };

  const missingEnv = health?.missingEnv ?? [];

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your Supabase account profile, theme preference, notifications, and database configuration.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300" role="alert">
          {error}
        </div>
      )}

      {isAuthenticated ? (
        <form
          onSubmit={handleProfileSubmit}
          className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            <img
              src={DEFAULT_AVATAR}
              alt={profile?.fullName ?? 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Account profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {profile?.email ?? 'Signed-in user'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={profile?.email ?? ''}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-500 dark:text-slate-400"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      ) : (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Not signed in
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sign in with Supabase Auth to sync your profile, notification rules, and detection history.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer whitespace-nowrap"
          >
            Sign in
          </button>
        </div>
      )}

      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAuthenticated
                ? 'Synced to your Supabase user_settings row'
                : 'Stored in your browser until you sign in'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleThemeSwitch('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleThemeSwitch('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Notification preferences
          </h3>

          {[
            {
              key: 'spamAlerts' as const,
              title: 'Spam detection alerts',
              desc: 'Flag high-risk phishing and prize scam classifications in your workspace summary.',
            },
            {
              key: 'highConfidenceOnly' as const,
              title: 'High confidence threshold only',
              desc: 'Limit alerts to detections with 90% or greater posterior probability.',
            },
            {
              key: 'weeklyDigest' as const,
              title: 'Weekly summary preference',
              desc: 'Record preference for a consolidated spam rate summary.',
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifs[item.key]}
                disabled={savingSettings}
                onClick={() => handleToggleNotif(item.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  notifs[item.key] ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    notifs[item.key] ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Supabase PostgreSQL & FastAPI setup checklist */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Supabase PostgreSQL &amp; Python FastAPI setup
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {missingEnv.length === 0
            ? 'All Supabase environment variables are configured on the server.'
            : `Missing environment variables: ${missingEnv.join(', ')}.`}
        </p>
        <ol className="list-decimal pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
          <li>
            Run <span className="font-mono text-slate-800 dark:text-slate-200">database/schema.sql</span> inside your Supabase project SQL Editor to provision <span className="font-mono">profiles</span>, <span className="font-mono">detection_history</span>, and <span className="font-mono">user_settings</span> with Row Level Security.
          </li>
          <li>
            Add <span className="font-mono text-slate-800 dark:text-slate-200">VITE_SUPABASE_URL</span>, <span className="font-mono text-slate-800 dark:text-slate-200">VITE_SUPABASE_ANON_KEY</span>, <span className="font-mono text-slate-800 dark:text-slate-200">SUPABASE_URL</span>, and server-only <span className="font-mono text-slate-800 dark:text-slate-200">SUPABASE_SERVICE_ROLE_KEY</span> to your runtime environment.
          </li>
          <li>
            To run the Python FastAPI service alongside this frontend, install <span className="font-mono text-slate-800 dark:text-slate-200">backend/requirements.txt</span> and execute <span className="font-mono text-slate-800 dark:text-slate-200">uvicorn main:app --port 8000</span> inside <span className="font-mono">backend/</span>.
          </li>
        </ol>
      </div>

      {isAuthenticated && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
