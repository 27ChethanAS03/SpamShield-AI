import { useState, type FormEvent } from 'react';
import { ArrowRight, Lock, Moon, Sun } from 'lucide-react';
import { predictDemoMessage } from '../lib/api';
import type { AppTheme, MessageSourceType, ModelMetricsReport, PredictionResult } from '../lib/types';
import { BrandMark } from './BrandMark';
import { ResultPanel } from './ResultPanel';

interface LandingPageProps {
  metrics: ModelMetricsReport | null;
  theme: AppTheme;
  onToggleTheme: () => void;
  onGetStarted: () => void;
  isAuthenticated: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_cyber_shield_1798129197021.jpg';
const PIPELINE_IMAGE = '/src/assets/images/ml_pipeline_visual_1798129198569.jpg';

export function LandingPage({
  metrics,
  theme,
  onToggleTheme,
  onGetStarted,
  isAuthenticated,
}: LandingPageProps) {
  const [sourceType, setSourceType] = useState<MessageSourceType>('sms');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      setError('Enter at least 3 characters to analyze.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const prediction = await predictDemoMessage({ message, sourceType });
      setResult(prediction);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to classify message.');
    } finally {
      setLoading(false);
    }
  };

  const applySample = (kind: 'spam' | 'ham') => {
    const sample =
      kind === 'spam'
        ? metrics?.sample_test_messages.spam[0]?.text ??
          'URGENT! You have won a £1000 cash prize! Call now to claim your reward.'
        : metrics?.sample_test_messages.ham[0]?.text ??
          'Are we still meeting for lunch at 1pm outside the library?';
    setSourceType('sms');
    setMessage(sample);
    setError(null);
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070D1B] text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#070D1B]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <BrandMark className="w-6 h-6 shrink-0" />
            SpamShield AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#sandbox" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Live Scanner
            </a>
            <a href="#methodology" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Methodology
            </a>
            <a href="#evaluation" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Evaluation
            </a>
            <a href="#architecture" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
          </nav>

          <button
            type="button"
            onClick={onGetStarted}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? 'Open Workspace' : 'Open App'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-violet-700 dark:text-violet-300 mb-4">
                UCI SMS Spam Collection · TF-IDF &amp; Multinomial Naive Bayes
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
              >
                Explainable spam detection backed by a trained classifier.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                Analyze suspicious emails and SMS messages against a real Multinomial Naive Bayes model fitted on 5,574 labeled records. Inspect exact probability scores, weighted vocabulary indicators, and persistent PostgreSQL analytics.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAuthenticated ? 'Launch Dashboard' : 'Start Analyzing'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href="#sandbox"
                  className="px-5 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
                >
                  Try live scanner
                </a>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label="Toggle color theme"
                  className="p-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#070D1B]">
                <img
                  src={HERO_IMAGE}
                  alt="Translucent navy glass security shield with subtle violet refraction"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070D1B]/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 font-mono tabular-nums">
                  <span>{metrics ? `${metrics.dataset.total_samples.toLocaleString()} training corpus messages` : 'UCI SMS Spam Collection'}</span>
                  <span>{metrics ? `${metrics.hyperparameters.vocabulary_size.toLocaleString()} TF-IDF features` : 'Multinomial Naive Bayes'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column measured KPI strip below hero split */}
          {metrics && (
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
              <div className="p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400">Hold-out test accuracy</p>
                <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                  {(metrics.metrics.accuracy * 100).toFixed(2)}%
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {metrics.dataset.test_size.toLocaleString()} unseen messages
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400">Spam precision</p>
                <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                  {(metrics.metrics.precision * 100).toFixed(2)}%
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {metrics.metrics.false_positives} false positive on {metrics.metrics.true_negatives + metrics.metrics.false_positives} ham
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400">F1-score</p>
                <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                  {(metrics.metrics.f1_score * 100).toFixed(2)}%
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Recall {(metrics.metrics.recall * 100).toFixed(2)}%
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400">ROC-AUC</p>
                <p className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                  {metrics.metrics.roc_auc.toFixed(4)}
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  5-fold CV {(metrics.cross_validation.mean_accuracy * 100).toFixed(2)}%
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Live Interactive ML Demo Scanner */}
        <section id="sandbox" className="border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#0A1120]/70 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                01. Test the trained model directly
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Paste any message or load an unseen hold-out example from the UCI SMS Spam Collection test split. Sign in to save results to your private PostgreSQL history.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleAnalyze}
                className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setSourceType('sms')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        sourceType === 'sms'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      SMS Message
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('email')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        sourceType === 'email'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Email Content
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => applySample('spam')}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Load spam sample
                    </button>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => applySample('ham')}
                      className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Load legitimate sample
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="demo-message" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Message body
                  </label>
                  <textarea
                    id="demo-message"
                    rows={6}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Paste an email or SMS message to classify..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                {error && (
                  <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {loading ? 'Analyzing...' : 'Analyze message'}
                  </button>
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Sign in to save history
                  </button>
                </div>
              </form>

              <div className="lg:col-span-6">
                {result ? (
                  <ResultPanel
                    result={result}
                    compact
                    onClear={() => {
                      setMessage('');
                      setResult(null);
                      setError(null);
                    }}
                  />
                ) : (
                  <div className="h-full min-h-[280px] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 flex flex-col justify-center bg-slate-50/40 dark:bg-[#0D1526]/40">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Model inference output
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                      Submit a message on the left to compute its L2-normalized TF-IDF vector, Multinomial Naive Bayes posterior probability, and top contributing unigram and bigram risk indicators.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Methodology Split */}
        <section id="methodology" className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F172A]">
                <img
                  src={PIPELINE_IMAGE}
                  alt="Isometric illustration of message filtering and vector classification pipeline"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover aspect-[4/3]"
                />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-6">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                02. Real NLP pipeline, zero heuristics guesswork
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                <div className="py-4 grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Text normalization</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Maps URLs, emails, phone numbers, currency amounts, digits, and repeated exclamation marks to structured semantic tokens while removing English stop words.
                  </p>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">TF-IDF vectorization</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Sublinear term frequency with smooth IDF over unigrams and bigrams (up to 4,500 features, minimum document frequency of 2), L2-normalized per message.
                  </p>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Multinomial Naive Bayes</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Laplace-smoothed likelihood estimation (α = 0.25) outputs calibrated posterior probabilities and exact per-token log-odds explanations for every prediction.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Evaluation Matrix Proof */}
        {metrics && (
          <section id="evaluation" className="border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#0A1120]/70 py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    03. Measured test-set confusion matrix
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Computed strictly on the stratified 20% hold-out split ({metrics.dataset.test_size.toLocaleString()} messages) of the official UCI SMS Spam Collection. Out of {metrics.metrics.true_negatives + metrics.metrics.false_positives} legitimate messages, only {metrics.metrics.false_positives} was misclassified.
                  </p>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 gap-4">
                  <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]">
                    <p className="text-xs text-slate-500 dark:text-slate-400">True Negatives · Actual Ham</p>
                    <p className="mt-2 text-3xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {metrics.metrics.true_negatives}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Correctly marked NOT SPAM</p>
                  </div>
                  <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]">
                    <p className="text-xs text-slate-500 dark:text-slate-400">False Positives · Actual Ham</p>
                    <p className="mt-2 text-3xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {metrics.metrics.false_positives}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Flagged incorrectly as SPAM</p>
                  </div>
                  <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]">
                    <p className="text-xs text-slate-500 dark:text-slate-400">False Negatives · Actual Spam</p>
                    <p className="mt-2 text-3xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {metrics.metrics.false_negatives}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Missed spam messages</p>
                  </div>
                  <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]">
                    <p className="text-xs text-slate-500 dark:text-slate-400">True Positives · Actual Spam</p>
                    <p className="mt-2 text-3xl font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {metrics.metrics.true_positives}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Correctly caught as SPAM</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Architecture Overview */}
        <section id="architecture" className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              04. Production architecture ready for deployment
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Authenticated PostgreSQL</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Stores profiles, detection history, and user settings with relational foreign keys, indexes, and strict per-user authorization. Includes Supabase SQL schema with Row Level Security in <span className="font-mono text-xs">database/schema.sql</span>.
              </p>
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Python FastAPI &amp; ML Artifacts</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Complete training scripts and evaluation reports live in <span className="font-mono text-xs">ml/</span>, alongside a standalone FastAPI backend in <span className="font-mono text-xs">backend/main.py</span> matching the live server endpoints.
              </p>
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Live Recharts Analytics</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every dashboard metric, daily trend line, distribution slice, and confidence bucket queries live rows from PostgreSQL—never hardcoded or synthetic counts.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>SpamShield AI · TF-IDF &amp; Multinomial Naive Bayes</span>
          <span>Dataset: UCI Machine Learning Repository (SMS Spam Collection)</span>
        </div>
      </footer>
    </div>
  );
}
