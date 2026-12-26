import { useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link2, MailCheck, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { formatDateTime } from '../lib/api';
import type { IndicatorTerm, PredictionResult } from '../lib/types';
import { HeaderSecurityPanel } from './HeaderSecurityPanel';
import { PhishingPanel } from './PhishingPanel';

interface ResultPanelProps {
  result: PredictionResult;
  onClear?: () => void;
  onAnalyzeAgain?: () => void;
  compact?: boolean;
}

type ResultTab = 'explain' | 'phishing' | 'headers';

function formatReadableTerm(term: string): string {
  return term
    .replaceAll('currencytoken', '$currency')
    .replaceAll('numtoken', '#number')
    .replaceAll('urltoken', '<url>')
    .replaceAll('phonetoken', '<phone>')
    .replaceAll('emailtoken', '<email>')
    .replaceAll('exclamtoken', '!!');
}

function highlightMessage(
  message: string,
  indicators: IndicatorTerm[],
  highlightedTokens?: Array<{ term: string; direction: 'spam' | 'legitimate'; weight: number }>,
) {
  const tokenMap = new Map<string, { direction: 'spam' | 'legitimate'; weight: number }>();

  const source =
    highlightedTokens && highlightedTokens.length > 0
      ? highlightedTokens
      : indicators.map((i) => ({ term: i.term, direction: i.direction, weight: i.weight }));

  for (const item of source) {
    if (item.term.includes(' ') || item.term.endsWith('token')) continue;
    tokenMap.set(item.term.toLowerCase(), { direction: item.direction, weight: item.weight });
  }

  if (tokenMap.size === 0) {
    return <span>{message}</span>;
  }

  const parts = message.split(/(\b[A-Za-z]{2,}\b)/g);
  return parts.map((part, idx) => {
    const match = tokenMap.get(part.toLowerCase());
    if (match) {
      const isSpam = match.direction === 'spam';
      return (
        <mark
          key={`${part}-${idx}`}
          title={`Model log-odds contribution: ${match.weight > 0 ? '+' : ''}${match.weight.toFixed(4)} (${isSpam ? 'pushes toward SPAM' : 'pushes toward NOT SPAM'})`}
          className={
            isSpam
              ? 'bg-rose-500/20 text-rose-800 dark:text-rose-200 px-0.5 rounded cursor-help'
              : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 px-0.5 rounded cursor-help'
          }
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function ContributorList({
  title,
  items,
  maxAbsWeight,
}: {
  title: string;
  items: IndicatorTerm[];
  maxAbsWeight: number;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</h5>
      <div className="space-y-2">
        {items.map((item) => {
          const isSpam = item.direction === 'spam';
          const pct = Math.min(100, (Math.abs(item.weight) / maxAbsWeight) * 100);
          return (
            <div
              key={item.term}
              className="grid grid-cols-[minmax(95px,155px)_1fr_64px] items-center gap-3 text-xs"
            >
              <span
                className="font-mono text-slate-800 dark:text-slate-200 truncate"
                title={item.term}
              >
                {formatReadableTerm(item.term)}
              </span>
              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${isSpam ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              </div>
              <span
                className={`font-mono tabular-nums text-right ${
                  isSpam ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {item.weight > 0 ? `+${item.weight.toFixed(2)}` : item.weight.toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ResultPanel({
  result,
  onClear,
  onAnalyzeAgain,
  compact = false,
}: ResultPanelProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>('explain');
  const isSpam = result.classification === 'SPAM';
  const explain = result.explainability;
  const maxAbsWeight = Math.max(
    0.25,
    ...result.topContributors.map((c) => Math.abs(c.weight)),
  );

  const chartData = result.topContributors
    .slice(0, compact ? 6 : 10)
    .map((c) => ({
      name: formatReadableTerm(c.term),
      weight: Number(c.weight.toFixed(4)),
      direction: c.direction,
    }))
    .sort((a, b) => b.weight - a.weight);

  const showTabs = !compact && (Boolean(result.phishing) || Boolean(result.headerAnalysis));

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] rounded-xl overflow-hidden">
      {/* Header verdict */}
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`mt-0.5 p-2.5 rounded-lg shrink-0 ${
              isSpam
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {isSpam ? (
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3
                className={`text-xl font-bold font-display tracking-tight ${
                  isSpam
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {result.classification}
              </h3>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                {result.confidenceScore.toFixed(2)}% confidence
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {formatDateTime(result.analyzedAt)} · {result.sourceType === 'email' ? 'Email' : 'SMS'} ·{' '}
              {result.savedToDatabase ? 'Saved to history' : 'Live preview'}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {result.confidenceScore.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Model confidence</div>
        </div>
      </div>

      {/* Probability split bar */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0A1120]">
        <div className="flex items-center justify-between text-xs font-medium mb-2">
          <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            Spam probability: {result.spamProbability.toFixed(2)}%
          </span>
          <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            Legitimate: {result.hamProbability.toFixed(2)}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-rose-500 transition-all duration-300"
            style={{ width: `${Math.max(result.spamProbability, 0.5)}%` }}
          />
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.max(result.hamProbability, 0.5)}%` }}
          />
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {result.tokenCount} extracted n-grams · {result.matchedVocabularyCount} matched trained vocabulary terms
          {result.phishing ? ` · Phishing: ${result.phishing.riskLevel} (${result.phishing.riskScore}/100)` : ''}
          {result.headerAnalysis ? ` · Headers: ${result.headerAnalysis.overallStatus}` : ''}
        </p>
      </div>

      {/* Segmented tabs */}
      {showTabs && (
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526]">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('explain')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'explain'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Explainable AI
            </button>
            {result.phishing && (
              <button
                type="button"
                onClick={() => setActiveTab('phishing')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'phishing'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                Phishing Risk ({result.phishing.urlsFound})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('headers')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'headers'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Header Security
            </button>
          </div>
        </div>
      )}

      {/* Tab Body */}
      <div className="p-6 space-y-5">
        {activeTab === 'explain' && (
          <>
            {/* Plain-language summary */}
            {explain && (
              <div className="space-y-3">
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {explain.summaryText}
                </p>

                {/* Additive log-odds ledger */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-3">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Base prior
                    </span>
                    <span className="mt-0.5 block text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {explain.basePriorLogOdds >= 0
                        ? `+${explain.basePriorLogOdds.toFixed(2)}`
                        : explain.basePriorLogOdds.toFixed(2)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {explain.baseSpamPriorPct}% spam
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-3">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Spam shift
                    </span>
                    <span className="mt-0.5 block text-sm font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      +{explain.totalSpamShift.toFixed(2)}
                    </span>
                    <span className="text-[11px] text-slate-400">log-odds push</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-3">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Legitimate shift
                    </span>
                    <span className="mt-0.5 block text-sm font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {explain.totalLegitimateShift.toFixed(2)}
                    </span>
                    <span className="text-[11px] text-slate-400">log-odds push</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-3">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Final log-odds
                    </span>
                    <span
                      className={`mt-0.5 block text-sm font-mono tabular-nums font-semibold ${
                        explain.finalLogOdds >= 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {explain.finalLogOdds >= 0
                        ? `+${explain.finalLogOdds.toFixed(2)}`
                        : explain.finalLogOdds.toFixed(2)}
                    </span>
                    <span className="text-[11px] text-slate-400">threshold 0.00</span>
                  </div>
                </div>
              </div>
            )}

            {/* Highlighted message preview */}
            {!compact && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Token-highlighted message preview
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="text-rose-600 dark:text-rose-400 font-medium">Rose = spam push</span>
                    {' · '}
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Emerald = legitimate push
                    </span>
                  </span>
                </div>
                {result.subject && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    Subject:{' '}
                    <span className="text-slate-800 dark:text-slate-200 font-medium">
                      {result.subject}
                    </span>
                  </p>
                )}
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words rounded-lg bg-slate-50/70 dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800 p-4">
                  {highlightMessage(
                    result.message,
                    result.topContributors,
                    explain?.highlightedTokens,
                  )}
                </p>
              </div>
            )}

            {/* Diverging Contribution Chart */}
            {chartData.length > 0 && !compact && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Feature contribution balance (log-odds)
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Right = spam · Left = legitimate
                  </span>
                </div>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                    >
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                        axisLine={{ stroke: '#334155', strokeOpacity: 0.4 }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={108}
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine x={0} stroke="#64748B" strokeDasharray="3 3" />
                      <Tooltip
                        cursor={{ fill: 'rgba(139,92,246,0.08)' }}
                        contentStyle={{
                          backgroundColor: '#0F172A',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#F8FAFC',
                        }}
                        formatter={(value: unknown) => {
                          const num = Number(value ?? 0);
                          return [
                            `${num > 0 ? '+' : ''}${num.toFixed(4)}`,
                            num > 0 ? 'Spam shift' : 'Legitimate shift',
                          ];
                        }}
                      />
                      <Bar dataKey="weight" radius={[4, 4, 4, 4]} barSize={14}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={`${entry.name}-${idx}`}
                            fill={entry.weight > 0 ? '#F43F5E' : '#10B981'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Separated Words vs Phrases vs Semantic Tokens */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              {result.topContributors.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No strong vocabulary features matched the trained dataset. Classification relied on the baseline class prior.
                </p>
              ) : explain && !compact ? (
                <>
                  <ContributorList
                    title="Word contributors (unigrams)"
                    items={explain.wordContributors.slice(0, 8)}
                    maxAbsWeight={maxAbsWeight}
                  />
                  <ContributorList
                    title="Phrase contributors (bigrams)"
                    items={explain.phraseContributors.slice(0, 6)}
                    maxAbsWeight={maxAbsWeight}
                  />
                  <ContributorList
                    title="Normalized structural patterns"
                    items={explain.semanticTokens.slice(0, 6)}
                    maxAbsWeight={maxAbsWeight}
                  />
                </>
              ) : (
                <ContributorList
                  title="Weighted vocabulary indicators"
                  items={result.topContributors.slice(0, compact ? 6 : 10)}
                  maxAbsWeight={maxAbsWeight}
                />
              )}
            </div>

            {/* Decision factors list */}
            {explain && explain.decisionFactors.length > 0 && !compact && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Why the model made this decision
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-5 leading-relaxed">
                  {explain.decisionFactors.map((factor, idx) => (
                    <li key={idx}>{factor}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {activeTab === 'phishing' && result.phishing && (
          <PhishingPanel assessment={result.phishing} embedded />
        )}

        {activeTab === 'headers' && (
          result.headerAnalysis ? (
            <HeaderSecurityPanel analysis={result.headerAnalysis} embedded />
          ) : (
            <div className="py-8 text-center space-y-2">
              <MailCheck className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No email headers were included with this scan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Switch to Email mode, expand <span className="font-medium">Email headers (optional)</span>, and paste raw headers to inspect SPF, DKIM, DMARC, and sender alignment.
              </p>
            </div>
          )
        )}
      </div>

      {/* Actions */}
      {(onClear || onAnalyzeAgain) && (
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/40 dark:bg-[#0A1120]">
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
          {onAnalyzeAgain && (
            <button
              type="button"
              onClick={onAnalyzeAgain}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analyze another
            </button>
          )}
        </div>
      )}
    </div>
  );
}
