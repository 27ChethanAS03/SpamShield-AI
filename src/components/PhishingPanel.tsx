import { AlertTriangle, Info, Link2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../lib/api';
import type { PhishingAssessment, PhishingRiskLevel, PhishingSignal } from '../lib/types';

interface PhishingPanelProps {
  assessment: PhishingAssessment;
  embedded?: boolean;
}

function getRiskAccent(level: PhishingRiskLevel) {
  switch (level) {
    case 'High Risk':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        bar: 'bg-rose-500',
        iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
        Icon: ShieldAlert,
      };
    case 'Suspicious':
      return {
        text: 'text-amber-600 dark:text-amber-400',
        bar: 'bg-amber-500',
        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        Icon: AlertTriangle,
      };
    case 'Low Risk':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        bar: 'bg-emerald-500',
        iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        Icon: ShieldCheck,
      };
    default:
      return {
        text: 'text-slate-600 dark:text-slate-300',
        bar: 'bg-slate-400 dark:bg-slate-600',
        iconBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
        Icon: Info,
      };
  }
}

function getSeverityText(severity: PhishingSignal['severity']): string {
  switch (severity) {
    case 'high':
      return 'text-rose-600 dark:text-rose-400';
    case 'medium':
      return 'text-amber-600 dark:text-amber-400';
    case 'low':
      return 'text-violet-600 dark:text-violet-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function PhishingPanel({ assessment, embedded = false }: PhishingPanelProps) {
  const accent = getRiskAccent(assessment.riskLevel);
  const VerdictIcon = accent.Icon;
  const wrapperClass = embedded
    ? 'space-y-5'
    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] rounded-xl overflow-hidden';

  const content = (
    <>
      {/* Assessment Header */}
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
                {assessment.riskLevel}
              </h3>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Phishing score {assessment.riskScore}/100
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {assessment.urlsFound} URL{assessment.urlsFound === 1 ? '' : 's'} ·{' '}
              {assessment.shortenedUrlCount} shortened · {assessment.suspiciousUrlCount} flagged ·{' '}
              {formatDateTime(assessment.analyzedAt)}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {assessment.riskScore}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Static risk score</div>
        </div>
      </div>

      {/* Risk bar & summary */}
      <div
        className={
          embedded
            ? 'space-y-2.5'
            : 'px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0A1120] space-y-2.5'
        }
      >
        <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-300 ${accent.bar}`}
            style={{ width: `${Math.max(assessment.riskScore, assessment.riskLevel === 'Insufficient Evidence' ? 0 : 4)}%` }}
          />
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {assessment.summary}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {assessment.evidenceNote}
        </p>
      </div>

      {/* Extracted URLs */}
      <div className={embedded ? 'space-y-3' : 'px-6 py-5 border-b border-slate-200 dark:border-slate-800 space-y-3'}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            Extracted URLs ({assessment.urlsFound})
          </h4>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Displayed as plain text for safety
          </span>
        </div>

        {assessment.urls.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            No HTTP, HTTPS, www., Markdown, or HTML links were detected in this text.
          </p>
        ) : (
          <div className="space-y-3">
            {assessment.urls.map((url, idx) => {
              const urlAccent = getRiskAccent(url.riskLevel);
              return (
                <div
                  key={`${url.raw}-${idx}`}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070D1B] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {/* Intentionally non-clickable plain text to prevent accidental navigation */}
                      <p className="font-mono text-xs text-slate-900 dark:text-slate-100 break-all select-all">
                        {url.raw}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {url.protocol.toUpperCase()} · {url.registrableDomain || url.hostname || 'unknown host'}
                        {url.isShortened && url.shortenerName ? ` · Shortener: ${url.shortenerName}` : ''}
                        {url.impersonatedBrand ? ` · Brand cue: ${url.impersonatedBrand}` : ''}
                        {url.subdomainDepth >= 3 ? ` · ${url.subdomainDepth} subdomains` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`block text-xs font-semibold ${urlAccent.text}`}>
                        {url.riskLevel}
                      </span>
                      <span className="block text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {url.riskScore}/100
                      </span>
                    </div>
                  </div>

                  {url.findings.length > 0 ? (
                    <ul className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                      {url.findings.map((finding, fIdx) => (
                        <li key={`${finding.code}-${fIdx}`} className="text-xs flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className={`font-semibold ${getSeverityText(finding.severity)}`}>
                              {finding.label}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400"> — {finding.detail}</span>
                          </div>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            +{finding.points}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                      No static structural anomalies found for this link.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Message-level phishing cues */}
      {assessment.messageSignals.length > 0 && (
        <div className={embedded ? 'space-y-2.5' : 'px-6 py-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5'}>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Message-level phishing cues ({assessment.messageSignals.length})
          </h4>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {assessment.messageSignals.map((sig, idx) => (
              <li key={`${sig.code}-${idx}`} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className={`font-semibold ${getSeverityText(sig.severity)}`}>
                    {sig.label}
                  </span>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">{sig.detail}</p>
                </div>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  +{sig.points}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Honest Disclaimer */}
      <div
        className={
          embedded
            ? 'pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed'
            : 'px-6 py-3.5 bg-slate-50/40 dark:bg-[#0A1120] text-xs text-slate-500 dark:text-slate-400 leading-relaxed'
        }
      >
        {assessment.disclaimer}
      </div>
    </>
  );

  return <div className={wrapperClass}>{content}</div>;
}
