import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Lock,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { formatDateTime } from '../lib/api';
import type { AuthCheckStatus, HeaderAuthResult, HeaderSecurityAnalysis } from '../lib/types';

interface HeaderSecurityPanelProps {
  analysis: HeaderSecurityAnalysis;
  embedded?: boolean;
}

function getOverallAccent(status: HeaderSecurityAnalysis['overallStatus']) {
  switch (status) {
    case 'Passed & Aligned':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        bar: 'bg-emerald-500',
        Icon: ShieldCheck,
      };
    case 'Authentication Failed':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
        bar: 'bg-rose-500',
        Icon: ShieldAlert,
      };
    case 'Warnings Detected':
      return {
        text: 'text-amber-600 dark:text-amber-400',
        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        bar: 'bg-amber-500',
        Icon: AlertTriangle,
      };
    default:
      return {
        text: 'text-slate-600 dark:text-slate-300',
        iconBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
        bar: 'bg-slate-400 dark:bg-slate-600',
        Icon: MailCheck,
      };
  }
}

function getAuthStyle(status: AuthCheckStatus) {
  switch (status) {
    case 'pass':
      return { label: 'PASS', color: 'text-emerald-600 dark:text-emerald-400', Icon: CheckCircle2 };
    case 'fail':
      return { label: 'FAIL', color: 'text-rose-600 dark:text-rose-400', Icon: XCircle };
    case 'softfail':
      return { label: 'SOFTFAIL', color: 'text-amber-600 dark:text-amber-400', Icon: AlertTriangle };
    case 'neutral':
    case 'none':
    case 'temperror':
    case 'permerror':
      return { label: status.toUpperCase(), color: 'text-amber-600 dark:text-amber-400', Icon: AlertTriangle };
    default:
      return { label: 'NOT PRESENT', color: 'text-slate-500 dark:text-slate-400', Icon: HelpCircle };
  }
}

function AuthCard({ result }: { result: HeaderAuthResult }) {
  const style = getAuthStyle(result.status);
  const Icon = style.Icon;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-900 dark:text-white">
          {result.protocol}
        </span>
        <span className={`inline-flex items-center gap-1 text-xs font-mono font-semibold ${style.color}`}>
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {style.label}
        </span>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{result.detail}</p>
      <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
        <div>
          Domain:{' '}
          <span className="text-slate-700 dark:text-slate-300">{result.domain || '—'}</span>
        </div>
        {result.selector && (
          <div>
            Selector: <span className="text-slate-700 dark:text-slate-300">{result.selector}</span>
          </div>
        )}
        {result.policy && (
          <div>
            Policy: <span className="text-slate-700 dark:text-slate-300">p={result.policy}</span>
          </div>
        )}
        <div>
          Alignment:{' '}
          <span
            className={
              result.alignedWithFrom === true
                ? 'text-emerald-600 dark:text-emerald-400'
                : result.alignedWithFrom === false
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
            }
          >
            {result.alignedWithFrom === true
              ? 'Aligned'
              : result.alignedWithFrom === false
                ? 'Mismatch'
                : 'Unknown'}
          </span>
        </div>
        {result.sourceHeader && (
          <div className="truncate" title={result.sourceHeader}>
            Source: {result.sourceHeader}
          </div>
        )}
      </div>
    </div>
  );
}

function AlignmentText({ value }: { value: boolean | null }) {
  if (value === true) return <span className="text-emerald-600 dark:text-emerald-400 font-medium">Aligned</span>;
  if (value === false) return <span className="text-rose-600 dark:text-rose-400 font-medium">Mismatch</span>;
  return <span className="text-slate-500 dark:text-slate-400">Not present</span>;
}

export function HeaderSecurityPanel({ analysis, embedded = false }: HeaderSecurityPanelProps) {
  const accent = getOverallAccent(analysis.overallStatus);
  const VerdictIcon = accent.Icon;
  const wrapperClass = embedded
    ? 'space-y-5'
    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] rounded-xl overflow-hidden';

  return (
    <div className={wrapperClass}>
      {/* Summary Header */}
      <div
        className={
          embedded
            ? 'flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800'
            : 'flex flex-wrap items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800'
        }
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div className={`mt-0.5 p-2.5 rounded-lg shrink-0 ${accent.iconBg}`}>
            <VerdictIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className={`text-lg font-bold font-display tracking-tight ${accent.text}`}>
                {analysis.overallStatus}
              </h3>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Header risk {analysis.riskScore}/100
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {analysis.parsedHeaderCount} parsed header{analysis.parsedHeaderCount === 1 ? '' : 's'} ·{' '}
              {analysis.routingHops.length} routing hop{analysis.routingHops.length === 1 ? '' : 's'} ·{' '}
              {formatDateTime(analysis.analyzedAt)}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {analysis.riskScore}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Header risk score</div>
        </div>
      </div>

      {/* Risk bar & summary */}
      <div
        className={
          embedded
            ? 'space-y-2'
            : 'px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0A1120] space-y-2'
        }
      >
        <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-300 ${accent.bar}`}
            style={{ width: `${Math.max(analysis.riskScore, analysis.provided ? 4 : 0)}%` }}
          />
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{analysis.summary}</p>
      </div>

      {/* SPF / DKIM / DMARC */}
      <div className={embedded ? 'space-y-3' : 'px-6 py-5 border-b border-slate-200 dark:border-slate-800 space-y-3'}>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Authentication results (SPF, DKIM, DMARC)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <AuthCard result={analysis.authentication.spf} />
          <AuthCard result={analysis.authentication.dkim} />
          <AuthCard result={analysis.authentication.dmarc} />
        </div>
      </div>

      {/* Sender Identity & Alignment */}
      <div className={embedded ? 'space-y-3' : 'px-6 py-5 border-b border-slate-200 dark:border-slate-800 space-y-3'}>
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Sender identity &amp; alignment
        </h4>
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          <div className="px-4 py-2.5 grid grid-cols-[120px_1fr_auto] gap-3 items-center">
            <span className="font-medium text-slate-500 dark:text-slate-400">From</span>
            <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
              {analysis.sender.from?.raw || 'Not present'}
            </span>
            <span className={analysis.alignment.displayNameSpoofRisk ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
              {analysis.alignment.displayNameSpoofRisk ? 'Display-name spoof risk' : 'No spoof cue'}
            </span>
          </div>
          <div className="px-4 py-2.5 grid grid-cols-[120px_1fr_auto] gap-3 items-center">
            <span className="font-medium text-slate-500 dark:text-slate-400">Reply-To</span>
            <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
              {analysis.sender.replyTo?.raw || 'Not present'}
            </span>
            <AlignmentText value={analysis.alignment.replyToMatchesFrom} />
          </div>
          <div className="px-4 py-2.5 grid grid-cols-[120px_1fr_auto] gap-3 items-center">
            <span className="font-medium text-slate-500 dark:text-slate-400">Return-Path</span>
            <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
              {analysis.sender.returnPath?.raw || 'Not present'}
            </span>
            <AlignmentText value={analysis.alignment.returnPathAligned} />
          </div>
          <div className="px-4 py-2.5 grid grid-cols-[120px_1fr_auto] gap-3 items-center">
            <span className="font-medium text-slate-500 dark:text-slate-400">Message-ID</span>
            <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
              {analysis.sender.messageId || 'Not present'}
            </span>
            <AlignmentText value={analysis.alignment.messageIdMatchesFrom} />
          </div>
          {(analysis.sender.originatingIp || analysis.sender.mailer) && (
            <div className="px-4 py-2.5 grid grid-cols-[120px_1fr] gap-3 items-center">
              <span className="font-medium text-slate-500 dark:text-slate-400">Origin / Mailer</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 break-all">
                {analysis.sender.originatingIp || 'No X-Originating-IP'} ·{' '}
                {analysis.sender.mailer || 'No mailer header'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Findings */}
      {analysis.findings.length > 0 && (
        <div className={embedded ? 'space-y-2.5' : 'px-6 py-5 border-b border-slate-200 dark:border-slate-800 space-y-2.5'}>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Security findings ({analysis.findings.length})
          </h4>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {analysis.findings.map((finding, idx) => (
              <li key={`${finding.code}-${idx}`} className="px-4 py-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      finding.severity === 'high'
                        ? 'text-rose-600 dark:text-rose-400'
                        : finding.severity === 'medium'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {finding.title}
                  </span>
                  <span className="font-mono uppercase text-[11px] text-slate-400">
                    {finding.severity}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{finding.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Routing Hops */}
      {analysis.routingHops.length > 0 && (
        <div className={embedded ? 'space-y-2.5' : 'px-6 py-5 border-b border-slate-200 dark:border-slate-800 space-y-2.5'}>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Relay routing hops (chronological)
          </h4>
          <ol className="space-y-2">
            {analysis.routingHops.map((hop) => (
              <li
                key={hop.hopNumber}
                className="flex items-start gap-3 text-xs p-3 rounded-lg bg-slate-50/70 dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800"
              >
                <span className="font-mono tabular-nums font-semibold text-violet-600 dark:text-violet-400 shrink-0 w-7">
                  #{hop.hopNumber}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-mono text-slate-800 dark:text-slate-200 break-all">
                    {hop.fromHost} <span className="text-slate-400">→</span> {hop.byHost}
                  </p>
                  {hop.timestamp && (
                    <p className="font-mono text-slate-500 dark:text-slate-400 truncate">
                      {hop.timestamp}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 shrink-0 font-mono ${
                    hop.usesTls
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  {hop.usesTls ? 'TLS' : 'Plain'}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Disclaimer */}
      <div
        className={
          embedded
            ? 'pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed'
            : 'px-6 py-3.5 bg-slate-50/40 dark:bg-[#0A1120] text-xs text-slate-500 dark:text-slate-400 leading-relaxed'
        }
      >
        {analysis.disclaimer}
      </div>
    </div>
  );
}
