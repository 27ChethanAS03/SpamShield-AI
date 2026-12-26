import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BarChart3,
  BookOpen,
  History,
  LayoutDashboard,
  Link2,
  LogIn,
  LogOut,
  MailCheck,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import {
  deleteHistoryRecord,
  fetchAnalytics,
  fetchHealth,
  fetchHistory,
  fetchModelMetrics,
  fetchProfile,
  updateProfile,
  updateSettings,
} from './lib/api';
import { isSupabaseConfigured, signOutUser, supabase } from './lib/supabase';
import type {
  AnalyticsSummary,
  AppTheme,
  HealthStatus,
  HistoryItem,
  ModelMetricsReport,
  NotificationPreferences,
  UserProfile,
  UserSettingsData,
} from './lib/types';
import { AnalyticsView } from './components/AnalyticsView';
import { BrandMark } from './components/BrandMark';
import { DashboardView } from './components/DashboardView';
import { DetectWorkspace } from './components/DetectWorkspace';
import { HeaderAnalysisView } from './components/HeaderAnalysisView';
import { HistoryView } from './components/HistoryView';
import { LandingPage } from './components/LandingPage';
import { LoginPage } from './components/LoginPage';
import { PhishingCheckView } from './components/PhishingCheckView';
import { SettingsView } from './components/SettingsView';
import { UserGuideView } from './components/UserGuideView';

type AppRoute =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'detect'
  | 'phishing'
  | 'headers'
  | 'history'
  | 'analytics'
  | 'guide'
  | 'settings';

const NAV_ITEMS: Array<{
  id: Exclude<AppRoute, 'landing' | 'login'>;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'detect', label: 'Detect Spam', icon: ShieldAlert },
  { id: 'phishing', label: 'Phishing Check', icon: Link2 },
  { id: 'headers', label: 'Header Analysis', icon: MailCheck },
  { id: 'history', label: 'History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'guide', label: 'User Guide', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [theme, setTheme] = useState<AppTheme>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('spamshield_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [metrics, setMetrics] = useState<ModelMetricsReport | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettingsData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);

  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [filterClassification, setFilterClassification] = useState('ALL');
  const [filterSource, setFilterSource] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const supabaseReady = Boolean(isSupabaseConfigured && health?.supabaseConfigured);
  const isAuthenticated = Boolean(session?.user);
  const canPersistToSupabase = Boolean(isAuthenticated && supabaseReady);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('spamshield_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    fetchHealth()
      .then((data) => setHealth(data))
      .catch((err) => console.error('Unable to load health status:', err));
    fetchModelMetrics()
      .then((data) => setMetrics(data))
      .catch((err) => console.error('Unable to load model report:', err));
  }, []);

  useEffect(() => {
  if (!supabase) {
    setAuthReady(true);
    return;
  }

  let active = true;

  const { data: listener } = supabase.auth.onAuthStateChange(
    (event, nextSession) => {
      if (!active) return;

      setSession(nextSession ?? null);

      // Navigate to dashboard after successful login
      if (event === 'SIGNED_IN' && nextSession) {
        setRoute('dashboard');
      }

      if (event === 'SIGNED_OUT' || !nextSession) {
        setProfile(null);
        setSettings(null);
        setAnalytics(null);
        setHistoryItems([]);

        if (event === 'SIGNED_OUT') {
          setRoute('landing');
        }
      }
    },
  );

  supabase.auth
    .getSession()
    .then(({ data, error }) => {
      if (!active) return;

      if (error) {
        console.error('Unable to restore session:', error);
      }

      const currentSession = data.session ?? null;

      setSession(currentSession);

      // Restore dashboard after Google OAuth redirect
      if (currentSession) {
        setRoute('dashboard');
      }

      setAuthReady(true);
    })
    .catch((error) => {
      console.error('Session loading failed:', error);
      if (active) setAuthReady(true);
    });

  return () => {
    active = false;
    listener.subscription.unsubscribe();
  };
}, []);

  const loadAnalytics = useCallback(async () => {
    if (!canPersistToSupabase) return;
    setAnalyticsLoading(true);
    setDataError(null);
    try {
      const data = await fetchAnalytics();
      setAnalytics(data);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [canPersistToSupabase]);

  const loadHistory = useCallback(async () => {
    if (!canPersistToSupabase) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await fetchHistory({
        classification: filterClassification,
        sourceType: filterSource,
        search: searchQuery,
      });
      setHistoryItems(res.items);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to load history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [canPersistToSupabase, filterClassification, filterSource, searchQuery]);

  useEffect(() => {
    if (!canPersistToSupabase) return;
    let active = true;
    fetchProfile()
      .then((res) => {
        if (!active) return;
        setProfile(res.profile);
        setSettings(res.settings);
        setTheme(res.settings.theme);
      })
      .catch((err) => {
        if (active) setDataError(err instanceof Error ? err.message : 'Unable to load profile.');
      });
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [canPersistToSupabase, loadAnalytics]);

  useEffect(() => {
    if (!canPersistToSupabase) return;
    if (route === 'history' || route === 'dashboard') {
      const timer = setTimeout(() => {
        loadHistory();
      }, searchQuery ? 220 : 0);
      return () => clearTimeout(timer);
    }
  }, [canPersistToSupabase, route, searchQuery, filterClassification, filterSource, loadHistory]);

  const handleToggleTheme = async () => {
    const nextTheme: AppTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (canPersistToSupabase) {
      try {
        const res = await updateSettings({ theme: nextTheme });
        setSettings(res.settings);
      } catch (err) {
        console.error('Failed to persist theme:', err);
      }
    }
  };

  const handleSaveSettings = async (payload: {
    theme?: AppTheme;
    notificationPreferences?: NotificationPreferences;
  }) => {
    if (payload.theme) setTheme(payload.theme);
    const res = await updateSettings(payload);
    setSettings(res.settings);
  };

  const handleSaveProfile = async (fullName: string) => {
    const res = await updateProfile(fullName);
    setProfile(res.profile);
  };

  const handleDeleteHistory = async (id: string) => {
    await deleteHistoryRecord(id);
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    loadAnalytics();
  };

  const handleSignOut = async () => {
    await signOutUser();
    setSession(null);
    setRoute('landing');
    setSidebarOpen(false);
  };

  const navigateWorkspace = (target: Exclude<AppRoute, 'landing' | 'login'>) => {
    setSidebarOpen(false);
    setRoute(target);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#070D1B] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
          <BrandMark className="w-6 h-6" />
          <span>Loading SpamShield AI…</span>
        </div>
      </div>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        metrics={metrics}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isAuthenticated={isAuthenticated}
        onGetStarted={() => setRoute('dashboard')}
      />
    );
  }

  if (route === 'login') {
    return (
      <LoginPage
        health={health}
        onBack={() => setRoute('landing')}
        onSuccess={() => setRoute('dashboard')}
        onOpenGuestScanner={() => setRoute('detect')}
      />
    );
  }

  const displayName =
    profile?.fullName ||
    (typeof session?.user?.user_metadata?.full_name === 'string'
      ? session.user.user_metadata.full_name
      : '') ||
    session?.user?.email ||
    'Guest Workspace';
  const currentTitle = NAV_ITEMS.find((n) => n.id === route)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070D1B] text-slate-900 dark:text-slate-100 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#0A1120] border-r border-slate-200 dark:border-slate-800 flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="flex items-center gap-2.5 text-base font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap cursor-pointer"
          >
            <BrandMark className="w-6 h-6 shrink-0" />
            SpamShield AI
          </button>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateWorkspace(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-violet-600/12 text-violet-700 dark:text-violet-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
              {isAuthenticated
                ? profile?.email || session?.user?.email
                : supabaseReady
                  ? 'Not signed in'
                  : 'Supabase env pending'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-400/50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRoute('login')}
                aria-label="Sign in"
                className="inline-flex items-center justify-center p-2 rounded-lg border border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#070D1B]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              SpamShield AI
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">/</span>
            <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
              {currentTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigateWorkspace('detect')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Analyze message
          </button>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
          {route === 'dashboard' && (
            <DashboardView
              userName={displayName}
              analytics={analytics}
              metrics={metrics}
              loading={analyticsLoading}
              error={dataError}
              onRefresh={loadAnalytics}
              onNavigate={navigateWorkspace}
            />
          )}
          {route === 'detect' && (
            <DetectWorkspace
              metrics={metrics}
              canPersistToSupabase={canPersistToSupabase}
              onRecordSaved={() => {
                loadAnalytics();
                loadHistory();
              }}
              onOpenAuth={() => setRoute('login')}
            />
          )}
          {route === 'phishing' && <PhishingCheckView />}
          {route === 'headers' && <HeaderAnalysisView />}
          {route === 'history' && (
            <HistoryView
              items={historyItems}
              loading={historyLoading}
              error={historyError}
              supabaseReady={canPersistToSupabase}
              filterClassification={filterClassification}
              filterSource={filterSource}
              searchQuery={searchQuery}
              onFilterClassificationChange={setFilterClassification}
              onFilterSourceChange={setFilterSource}
              onSearchChange={setSearchQuery}
              onDelete={handleDeleteHistory}
              onNavigateDetect={() => navigateWorkspace('detect')}
              onOpenAuth={() => setRoute('login')}
            />
          )}
          {route === 'analytics' && (
            <AnalyticsView
              analytics={analytics}
              metrics={metrics}
              theme={theme}
              loading={analyticsLoading}
              onNavigateDetect={() => navigateWorkspace('detect')}
            />
          )}
          {route === 'guide' && <UserGuideView onNavigate={navigateWorkspace} />}
          {route === 'settings' && (
            <SettingsView
              profile={profile}
              settings={settings}
              health={health}
              theme={theme}
              isAuthenticated={isAuthenticated}
              onSaveProfile={handleSaveProfile}
              onSaveSettings={handleSaveSettings}
              onToggleLocalTheme={(nextTheme) => setTheme(nextTheme)}
              onSignOut={handleSignOut}
              onOpenAuth={() => setRoute('login')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
