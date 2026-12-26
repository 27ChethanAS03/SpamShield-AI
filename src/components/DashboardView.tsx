import { ArrowRight, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../lib/api';
import type { AnalyticsSummary, ModelMetricsReport } from '../lib/types';

interface DashboardViewProps {
  userName: string;
  analytics: AnalyticsSummary | null;
  metrics: ModelMetricsReport | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigate: (view: 'detect' | 'history' | 'analytics' | 'settings') => void;
}

export function DashboardView({
  userName,
  analytics,
  metrics,
  loading,
  error,
  onRefresh,
  onNavigate,
}: DashboardViewProps) {
  const firstName = userName.split(' ')[0] || 'Analyst';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live detection counts from your Supabase PostgreSQL workspace and trained classifier metrics.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('detect')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New analysis
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-700 dark:text-rose-300" role="alert">
          {error}
        </div>
      )}

      {/* 4-column live database KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Messages analyzed</p>
          <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {loading && !analytics ? '—' : (analytics?.totalAnalyzed ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {analytics ? `${analytics.emailCount} email · ${analytics.smsCount} sms` : 'PostgreSQL total'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Spam detected</p>
          <p className="mt-2 text-3xl font-display font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {loading && !analytics ? '—' : (analytics?.spamDetected ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {analytics && analytics.spamDetected > 0
              ? `Avg ${analytics.avgSpamConfidence.toFixed(1)}% confidence`
              : 'No spam logged yet'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Legitimate messages</p>
          <p className="mt-2 text-3xl font-display font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {loading && !analytics ? '—' : (analytics?.legitimateCount ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Classified as NOT SPAM
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Spam rate</p>
          <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {loading && !analytics ? '—' : `${(analytics?.spamPercentage ?? 0).toFixed(1)}%`}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {analytics && analytics.totalAnalyzed > 0
              ? `Mean confidence ${analytics.avgConfidence.toFixed(1)}%`
              : 'Awaiting first scan'}
          </p>
        </div>
      </div>

      {/* Main split: Recent Detections + Model Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent detections
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              View full history
            </button>
          </div>

          {loading && !analytics ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : !analytics || analytics.recentDetections.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No messages analyzed yet
              </p>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Run your first email or SMS scan to populate your detection history and real-time analytics charts.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('detect')}
                className="mt-5 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer"
              >
                Analyze first message
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="px-6 py-3">Verdict</th>
                    <th className="px-4 py-3">Message excerpt</th>
                    <th className="px-4 py-3 text-right">Confidence</th>
                    <th className="px-6 py-3 text-right">Analyzed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {analytics.recentDetections.map((row) => {
                    const isSpam = row.classification === 'SPAM';
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isSpam
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isSpam ? (
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {row.classification}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-xs truncate text-slate-700 dark:text-slate-300">
                          {row.subject ? `${row.subject} — ${row.message}` : row.message}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.confidenceScore.toFixed(1)}%
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTime(row.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active ML model
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              TF-IDF + Multinomial Naive Bayes · UCI SMS Spam Collection
            </p>
          </div>

          {metrics ? (
            <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Test accuracy</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {(metrics.metrics.accuracy * 100).toFixed(2)}%
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Precision</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {(metrics.metrics.precision * 100).toFixed(2)}%
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Recall</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {(metrics.metrics.recall * 100).toFixed(2)}%
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">F1-score</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {(metrics.metrics.f1_score * 100).toFixed(2)}%
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">ROC-AUC</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {metrics.metrics.roc_auc.toFixed(4)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Training samples</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {metrics.dataset.train_size.toLocaleString()}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading model report…</p>
          )}

          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="w-full px-4 py-2.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Inspect confusion matrix &amp; charts
          </button>
        </div>
      </div>
    </div>
  );
}
