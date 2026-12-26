import { useState, type FormEvent } from 'react';
import { analyzeEmailHeaders } from '../lib/api';
import type { HeaderSecurityAnalysis } from '../lib/types';
import { HeaderSecurityPanel } from './HeaderSecurityPanel';

const HEADER_SAMPLES = [
  {
    label: 'Aligned & authenticated',
    tone: 'text-emerald-600 dark:text-emerald-400',
    description: 'SPF, DKIM, and DMARC pass with aligned domains and TLS hop.',
    headers: `From: "Acme Billing" <billing@acme-example.com>
Reply-To: billing@acme-example.com
Return-Path: <bounces@mail.acme-example.com>
Message-ID: <invoice-2026-492@mail.acme-example.com>
Subject: Monthly Invoice #492
Date: Thu, 24 Dec 2026 10:15:02 +0000
Received: from mail.acme-example.com (198.51.100.12) by mx.recipient-example.net with ESMTPS (TLSv1.3); Thu, 24 Dec 2026 10:15:04 +0000
Authentication-Results: mx.recipient-example.net;
  spf=pass smtp.mailfrom=bounces@mail.acme-example.com;
  dkim=pass header.d=acme-example.com header.s=selector1;
  dmarc=pass (p=reject) header.from=acme-example.com`,
  },
  {
    label: 'Spoofed phishing header',
    tone: 'text-rose-600 dark:text-rose-400',
    description: 'Display-name spoof, Reply-To mismatch, and SPF/DKIM/DMARC fail.',
    headers: `From: "PayPal Security <security@paypal.com>" <alert@verify-account-example.xyz>
Reply-To: claims@untrusted-reply-example.top
Return-Path: <bounce@bulk-mailer-example.xyz>
Message-ID: <202612250100.abc123@bulk-mailer-example.xyz>
Subject: Urgent: Account Suspended
X-Originating-IP: [203.0.113.45]
Received: from unknown.example.xyz (203.0.113.45) by mx.recipient-example.net with ESMTP; Thu, 24 Dec 2026 12:04:12 +0000
Authentication-Results: mx.recipient-example.net;
  spf=fail (sender IP is 203.0.113.45) smtp.mailfrom=bounce@bulk-mailer-example.xyz;
  dkim=fail header.d=verify-account-example.xyz header.s=s1;
  dmarc=fail (p=reject) header.from=paypal.com`,
  },
  {
    label: 'Minimal headers (missing auth)',
    tone: 'text-slate-600 dark:text-slate-300',
    description: 'Tests honest Incomplete Evidence reporting when auth records are absent.',
    headers: `From: "Alex Rivera" <alex@example.org>
To: team@example.org
Subject: Meeting notes
Date: Thu, 24 Dec 2026 09:00:00 +0000
Message-ID: <notes-01@example.org>`,
  },
];

export function HeaderAnalysisView() {
  const [rawHeaders, setRawHeaders] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<HeaderSecurityAnalysis | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (rawHeaders.trim().length < 3) {
      setError('Please paste raw RFC 5322 email headers to analyze.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await analyzeEmailHeaders(rawHeaders);
      setAnalysis(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze headers.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setRawHeaders('');
    setAnalysis(null);
    setError(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Email Header Security
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Inspect raw RFC 5322 email headers for sender alignment, Reply-To mismatches, display-name spoofing, SPF, DKIM, DMARC results, and chronological relay hops.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-5"
        >
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="header-analysis-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Raw email headers
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {rawHeaders.length.toLocaleString()} / 32,000
              </span>
            </div>
            <textarea
              id="header-analysis-input"
              rows={12}
              value={rawHeaders}
              onChange={(e) => setRawHeaders(e.target.value)}
              maxLength={32000}
              placeholder="From: Sender <sender@example.com>&#10;Reply-To: ...&#10;Return-Path: ...&#10;Authentication-Results: ..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-3 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {loading ? 'Analyzing headers…' : 'Analyze headers'}
            </button>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Load an illustrative RFC header sample
            </p>
            <div className="space-y-2">
              {HEADER_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setRawHeaders(sample.headers);
                    setAnalysis(null);
                    setError(null);
                  }}
                  className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400/50 hover:bg-violet-500/5 transition-colors cursor-pointer"
                >
                  <span className={`block text-xs font-semibold ${sample.tone}`}>
                    {sample.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {sample.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </form>

        <div className="xl:col-span-7">
          {analysis ? (
            <HeaderSecurityPanel analysis={analysis} />
          ) : (
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 bg-white/50 dark:bg-[#0D1526]/40 min-h-[360px] flex flex-col justify-center">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                RFC 5322 header parser ready
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                Paste the raw headers from Gmail (&ldquo;Show original&rdquo;), Outlook (&ldquo;View message details&rdquo;), or Apple Mail to inspect:
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
                <li>SPF, DKIM, and DMARC status parsed verbatim (never fabricated when absent)</li>
                <li>From vs. Reply-To, Return-Path, and Message-ID domain alignment</li>
                <li>Display-name spoofing cues (e.g. a brand address placed inside the display name)</li>
                <li>Chronological relay routing hops with TLS encryption flags</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
