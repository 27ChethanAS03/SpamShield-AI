import { useState } from 'react';
import { Download, Link2, Search, ShieldAlert, ShieldCheck, Trash2, X } from 'lucide-react';
import { analyzePhishing, exportHistoryToCsv, formatDateTime } from '../lib/api';
import type { HistoryItem, PhishingAssessment } from '../lib/types';
import { PhishingPanel } from './PhishingPanel';

interface HistoryViewProps {
  items: HistoryItem[];
  loading: boolean;
  error: string | null;
  supabaseReady: boolean;
  filterClassification: string;
  filterSource: string;
  searchQuery: string;
  onFilterClassificationChange: (val: string) => void;
  onFilterSourceChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onDelete: (id: string) => Promise<void>;
  onNavigateDetect: () => void;
  onOpenAuth: () => void;
}

export function HistoryView({
  items,
  loading,
  error,
  supabaseReady,
  filterClassification,
  filterSource,
  searchQuery,
  onFilterClassificationChange,
  onFilterSourceChange,
  onSearchChange,
  onDelete,
  onNavigateDetect,
  onOpenAuth,
}: HistoryViewProps) {
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [phishingResult, setPhishingResult] = useState<PhishingAssessment | null>(null);
  const [phishingLoading, setPhishingLoading] = useState(false);
  const [phishingError, setPhishingError] = useState<string | null>(null);

  const openRecord = (item: HistoryItem) => {
    setSelected(item);
    setPhishingResult(null);
    setPhishingError(null);
  };

  const handleRunPhishingCheck = async (item: HistoryItem) => {
    setPhishingLoading(true);
    setPhishingError(null);
    try {
      const res = await analyzePhishing({ subject: item.subject, message: item.message });
      setPhishingResult(res);
    } catch (err) {
      setPhishingError(err instanceof Error ? err.message : 'Unable to run phishing check.');
    } finally {
      setPhishingLoading(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      if (selected?.id === id) setSelected(null);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Detection History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, export, or remove saved message analyses from Supabase PostgreSQL.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportHistoryToCsv(items)}
          disabled={items.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {!supabaseReady ? (
        <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-12 text-center bg-white/50 dark:bg-[#0D1526]/40">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Supabase PostgreSQL history is not connected yet
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
            Configure your Supabase project environment variables (<span className="font-mono text-xs">VITE_SUPABASE_URL</span>, <span className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</span>, <span className="font-mono text-xs">SUPABASE_URL</span>, <span className="font-mono text-xs">SUPABASE_SERVICE_ROLE_KEY</span>) and run <span className="font-mono text-xs">database/schema.sql</span> to store and query per-user detections.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
            >
              View setup &amp; sign in
            </button>
            <button
              type="button"
              onClick={onNavigateDetect}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Use live detector
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search subject or message..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'SPAM', label: 'Spam' },
                { id: 'NOT SPAM', label: 'Legitimate' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onFilterClassificationChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterClassification === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {[
                { id: 'all', label: 'All types' },
                { id: 'email', label: 'Email' },
                { id: 'sms', label: 'SMS' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onFilterSourceChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterSource === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-700 dark:text-rose-300" role="alert">
              {error}
            </div>
          )}

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] overflow-hidden">
            {loading ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No matching records found
                </p>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  {searchQuery || filterClassification !== 'ALL' || filterSource !== 'all'
                    ? 'Try clearing your search or filter selections.'
                    : 'Analyze a message in the detection workspace to save your first entry.'}
                </p>
                {!searchQuery && filterClassification === 'ALL' && filterSource === 'all' && (
                  <button
                    type="button"
                    onClick={onNavigateDetect}
                    className="mt-5 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer"
                  >
                    Open detector
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="px-6 py-3">Verdict</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3 text-right">Confidence</th>
                      <th className="px-4 py-3 text-right">Timestamp</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {items.map((item) => {
                      const isSpam = item.classification === 'SPAM';
                      return (
                        <tr
                          key={item.id}
                          onClick={() => openRecord(item)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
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
                              {item.classification}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {item.sourceType === 'email' ? 'Email' : 'SMS'}
                          </td>
                          <td className="px-4 py-3 max-w-md truncate text-slate-800 dark:text-slate-200">
                            {item.subject ? (
                              <>
                                <span className="font-medium">{item.subject}</span>
                                <span className="text-slate-400 mx-1.5">·</span>
                                <span className="text-slate-600 dark:text-slate-400">{item.message}</span>
                              </>
                            ) : (
                              item.message
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.confidenceScore.toFixed(1)}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatDateTime(item.createdAt)}
                          </td>
                          <td
                            className="px-6 py-3 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {confirmDeleteId === item.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleConfirmDelete(item.id)}
                                  className="text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                                >
                                  {deletingId === item.id ? 'Removing…' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-slate-500 hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete record ${item.id}`}
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Analysis record
                </h2>
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                  {formatDateTime(selected.createdAt)} · {selected.sourceType === 'email' ? 'Email' : 'SMS'} · {selected.classification} ({selected.confidenceScore.toFixed(2)}%)
                </p>
              </div>
              <button
                type="button"
                aria-label="Close detail"
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {selected.subject && (
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Subject</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{selected.subject}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Message text</p>
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                  {selected.message}
                </div>
              </div>

              {selected.indicators.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    Top weighted vocabulary terms
                  </p>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    {(() => {
                      const maxW = Math.max(
                        0.2,
                        ...selected.indicators.slice(0, 8).map((t) => Math.abs(t.weight)),
                      );
                      return selected.indicators.slice(0, 8).map((term) => {
                        const pct = Math.min(100, (Math.abs(term.weight) / maxW) * 100);
                        const isSpam = term.direction === 'spam';
                        return (
                          <div
                            key={term.term}
                            className="px-4 py-2.5 grid grid-cols-[minmax(90px,140px)_1fr_70px] items-center gap-3 text-xs"
                          >
                            <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                              {term.term}
                            </span>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${isSpam ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                            <span
                              className={`font-mono tabular-nums text-right ${
                                isSpam
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {term.weight > 0 ? `+${term.weight.toFixed(4)}` : term.weight.toFixed(4)}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      On-demand phishing check
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Inspect URLs, shorteners, and phishing cues statically for this saved message.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={phishingLoading}
                    onClick={() => handleRunPhishingCheck(selected)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {phishingLoading ? 'Checking…' : phishingResult ? 'Re-run check' : 'Run phishing check'}
                  </button>
                </div>

                {phishingError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                    {phishingError}
                  </p>
                )}

                {phishingResult && <PhishingPanel assessment={phishingResult} embedded />}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
