import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, AppTheme, ModelMetricsReport } from '../lib/types';

interface AnalyticsViewProps {
  analytics: AnalyticsSummary | null;
  metrics: ModelMetricsReport | null;
  theme: AppTheme;
  loading: boolean;
  onNavigateDetect: () => void;
}

export function AnalyticsView({
  analytics,
  metrics,
  theme,
  loading,
  onNavigateDetect,
}: AnalyticsViewProps) {
  const [tab, setTab] = useState<'database' | 'model'>('database');
  const isDark = theme === 'dark';
  const axisColor = isDark ? '#94A3B8' : '#475569';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0D1526' : '#FFFFFF',
    border: `1px solid ${isDark ? '#1E293B' : '#CBD5E1'}`,
    borderRadius: '8px',
    color: isDark ? '#F1F5F9' : '#0F172A',
    fontSize: '12px',
  };

  const hasData = (analytics?.totalAnalyzed ?? 0) > 0;
  const distributionColors = ['#EF4444', '#10B981'];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analytics &amp; Model Evaluation
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect live PostgreSQL detection statistics alongside the trained UCI test-set evaluation.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('database')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'database'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            User Analytics
          </button>
          <button
            type="button"
            onClick={() => setTab('model')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'model'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            ML Evaluation
          </button>
        </div>
      </div>

      {tab === 'database' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400">Total analyzed</p>
              <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                {loading && !analytics ? '—' : (analytics?.totalAnalyzed ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400">Spam detected</p>
              <p className="mt-2 text-3xl font-display font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {loading && !analytics ? '—' : (analytics?.spamDetected ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400">Legitimate messages</p>
              <p className="mt-2 text-3xl font-display font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {loading && !analytics ? '—' : (analytics?.legitimateCount ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400">Spam percentage</p>
              <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                {loading && !analytics ? '—' : `${(analytics?.spamPercentage ?? 0).toFixed(1)}%`}
              </p>
            </div>
          </div>

          {!hasData ? (
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-12 text-center bg-white/50 dark:bg-[#0D1526]/40">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                No database records to chart yet
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                SpamShield AI never plots fabricated statistics. Run analyses in the detection workspace to populate live trend and distribution charts, or switch to the ML Evaluation tab to inspect the real UCI test-set benchmarks.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onNavigateDetect}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                >
                  Analyze a message
                </button>
                <button
                  type="button"
                  onClick={() => setTab('model')}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  View ML Evaluation
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                  Detection trend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Daily volume of spam and legitimate messages recorded in PostgreSQL
                </p>
                <div className="h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics!.dailyTrend}>
                      <defs>
                        <linearGradient id="spamGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="hamGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="spam"
                        name="Spam"
                        stroke="#EF4444"
                        strokeWidth={2}
                        fill="url(#spamGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="legitimate"
                        name="Legitimate"
                        stroke="#10B981"
                        strokeWidth={2}
                        fill="url(#hamGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                  Spam vs. legitimate
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Proportional class split of your saved analyses
                </p>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics!.distribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {analytics!.distribution.map((entry, idx) => (
                          <Cell key={entry.name} fill={distributionColors[idx % 2]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 flex items-center justify-center gap-6 text-xs font-mono tabular-nums">
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
                    Spam ({analytics!.spamDetected})
                  </span>
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                    Legitimate ({analytics!.legitimateCount})
                  </span>
                </div>
              </div>

              <div className="lg:col-span-12 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                  Confidence distribution
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Count of predictions grouped by model posterior confidence range
                </p>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics!.confidenceHistogram}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="range" tick={{ fill: axisColor, fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="spam" name="Spam" fill="#EF4444" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="legitimate" name="Legitimate" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      ) : !metrics ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading model evaluation metrics…
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {[
              { label: 'Accuracy', value: `${(metrics.metrics.accuracy * 100).toFixed(2)}%` },
              { label: 'Precision', value: `${(metrics.metrics.precision * 100).toFixed(2)}%` },
              { label: 'Recall', value: `${(metrics.metrics.recall * 100).toFixed(2)}%` },
              { label: 'F1-score', value: `${(metrics.metrics.f1_score * 100).toFixed(2)}%` },
              { label: 'ROC-AUC', value: metrics.metrics.roc_auc.toFixed(4) },
            ].map((item) => (
              <div key={item.label} className="p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* ROC Curve */}
            <div className="lg:col-span-6 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                ROC curve (AUC = {metrics.metrics.roc_auc.toFixed(4)})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                True positive rate vs. false positive rate across classification thresholds
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.metrics.roc_curve}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis
                      dataKey="fpr"
                      type="number"
                      domain={[0, 1]}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <YAxis
                      type="number"
                      domain={[0, 1]}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line
                      type="monotone"
                      dataKey="tpr"
                      name="TPR"
                      stroke="#7C3AED"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5-Fold Cross-Validation */}
            <div className="lg:col-span-6 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                5-fold stratified cross-validation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 font-mono tabular-nums">
                Mean accuracy {(metrics.cross_validation.mean_accuracy * 100).toFixed(2)}% · Mean F1 {(metrics.cross_validation.mean_f1 * 100).toFixed(2)}%
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.cross_validation.fold_results.map((f) => ({
                      fold: `Fold ${f.fold}`,
                      accuracy: Number((f.accuracy * 100).toFixed(2)),
                      f1: Number((f.f1_score * 100).toFixed(2)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="fold" tick={{ fill: axisColor, fontSize: 11 }} />
                    <YAxis domain={[85, 100]} tick={{ fill: axisColor, fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="accuracy" name="Accuracy (%)" fill="#7C3AED" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="f1" name="F1-score (%)" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Confusion Matrix & Top Learned Features */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Confusion matrix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                {metrics.dataset.test_size.toLocaleString()} hold-out test messages ({metrics.dataset.split_ratio})
              </p>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">True Negative</p>
                  <p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {metrics.metrics.true_negatives}
                  </p>
                </div>
                <div className="p-5 rounded-lg bg-amber-500/10 border border-amber-500/25">
                  <p className="text-xs text-amber-700 dark:text-amber-300">False Positive</p>
                  <p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                    {metrics.metrics.false_positives}
                  </p>
                </div>
                <div className="p-5 rounded-lg bg-amber-500/10 border border-amber-500/25">
                  <p className="text-xs text-amber-700 dark:text-amber-300">False Negative</p>
                  <p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                    {metrics.metrics.false_negatives}
                  </p>
                </div>
                <div className="p-5 rounded-lg bg-rose-500/10 border border-rose-500/25">
                  <p className="text-xs text-rose-700 dark:text-rose-300">True Positive</p>
                  <p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-rose-700 dark:text-rose-300">
                    {metrics.metrics.true_positives}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Highest log-odds spam terms
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                Learned directly from the {metrics.dataset.train_size.toLocaleString()} training messages
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                {metrics.top_spam_features.slice(0, 12).map((feat) => (
                  <div
                    key={feat.token}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80"
                  >
                    <span className="font-mono text-slate-800 dark:text-slate-200 truncate pr-2">
                      {feat.token}
                    </span>
                    <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                      +{feat.log_odds.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
