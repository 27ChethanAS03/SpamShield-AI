import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { predictAndSaveMessage, predictDemoMessage } from '../lib/api';
import type { MessageSourceType, ModelMetricsReport, PredictionResult } from '../lib/types';
import { ResultPanel } from './ResultPanel';

const SAMPLE_SPOOFED_HEADERS = `From: "PayPal Security <security@paypal.com>" <alert@account-verify-example.xyz>
Reply-To: support@free-claims-example.top
Return-Path: <bounce@mailer-example.xyz>
Message-ID: <202612250100.abc123@mailer-example.xyz>
Subject: Urgent: Verify your account within 24 hours
Received: from relay-unknown.example.xyz (203.0.113.45) by mx.recipient-example.net with ESMTP; Thu, 24 Dec 2026 12:04:12 +0000
Authentication-Results: mx.recipient-example.net;
  spf=fail (sender IP is 203.0.113.45) smtp.mailfrom=bounce@mailer-example.xyz;
  dkim=fail header.d=account-verify-example.xyz header.s=s1;
  dmarc=fail (p=reject) header.from=paypal.com`;

const SAMPLE_ALIGNED_HEADERS = `From: "Acme Billing" <billing@acme-example.com>
Reply-To: billing@acme-example.com
Return-Path: <bounces@mail.acme-example.com>
Message-ID: <msg-49201@mail.acme-example.com>
Subject: Monthly invoice #49201
Received: from mail.acme-example.com (198.51.100.12) by mx.recipient-example.net with ESMTPS (TLSv1.3); Thu, 24 Dec 2026 10:15:02 +0000
Authentication-Results: mx.recipient-example.net;
  spf=pass smtp.mailfrom=bounces@mail.acme-example.com;
  dkim=pass header.d=acme-example.com header.s=selector1;
  dmarc=pass (p=reject) header.from=acme-example.com`;

interface DetectWorkspaceProps {
  metrics: ModelMetricsReport | null;
  canPersistToSupabase: boolean;
  onRecordSaved: () => void;
  onOpenAuth: () => void;
}

export function DetectWorkspace({
  metrics,
  canPersistToSupabase,
  onRecordSaved,
  onOpenAuth,
}: DetectWorkspaceProps) {
  const [sourceType, setSourceType] = useState<MessageSourceType>('email');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [headers, setHeaders] = useState('');
  const [showHeaders, setShowHeaders] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);

  const spamSamples = metrics?.sample_test_messages.spam ?? [];
  const hamSamples = metrics?.sample_test_messages.ham ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      setError('Please enter at least 3 characters of email or SMS text.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = {
        subject: sourceType === 'email' ? subject : '',
        message,
        sourceType,
        headers: sourceType === 'email' ? headers : '',
      };
      const prediction = canPersistToSupabase
        ? await predictAndSaveMessage(payload)
        : await predictDemoMessage(payload);
      setResult(prediction);
      if (canPersistToSupabase) {
        onRecordSaved();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze message.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setSubject('');
    setMessage('');
    setHeaders('');
    setResult(null);
    setError(null);
  };

  const handleLoadSample = (text: string) => {
    setSourceType('sms');
    setSubject('');
    setHeaders('');
    setMessage(text);
    setError(null);
    setResult(null);
  };

  const handleLoadPhishingEmailSample = () => {
    setSourceType('email');
    setSubject('Urgent: Verify your account within 24 hours');
    setMessage(
      'Your account has been suspended due to unauthorized login attempts. Please confirm your password immediately at https://bit.ly/verify-now-example or http://paypal.com.account-verify-example.xyz/login?otp=reset',
    );
    setHeaders(SAMPLE_SPOOFED_HEADERS);
    setShowHeaders(true);
    setError(null);
    setResult(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Spam Detection Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Classify email or SMS text using the trained TF-IDF + Multinomial Naive Bayes model on the UCI SMS Spam Collection.
          </p>
        </div>

        {!canPersistToSupabase && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            Connect Supabase to save history →
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-6 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSourceType('email')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sourceType === 'email'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Email
              </button>
              <button
                type="button"
                onClick={() => setSourceType('sms')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sourceType === 'sms'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                SMS
              </button>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {message.length.toLocaleString()} / 10,000 chars
            </span>
          </div>

          {sourceType === 'email' && (
            <div>
              <label htmlFor="email-subject" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Subject line (optional)
              </label>
              <input
                id="email-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={240}
                placeholder="e.g. Urgent verification required for your account"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="detect-body" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Message content
            </label>
            <textarea
              id="detect-body"
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={10000}
              placeholder="Paste the full email body or SMS message here for classification..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
            />
          </div>

          {sourceType === 'email' && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-slate-50/50 dark:bg-[#070D1B]/60">
              <button
                type="button"
                onClick={() => setShowHeaders((prev) => !prev)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <span>
                  Email headers (optional)
                  {headers.trim() ? ' · attached' : ''}
                </span>
                {showHeaders ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                )}
              </button>
              {showHeaders && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Paste raw RFC 5322 headers to inspect SPF, DKIM, DMARC &amp; sender alignment
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setHeaders(SAMPLE_SPOOFED_HEADERS)}
                        className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Load spoofed sample
                      </button>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <button
                        type="button"
                        onClick={() => setHeaders(SAMPLE_ALIGNED_HEADERS)}
                        className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Load aligned sample
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="email-headers"
                    rows={5}
                    value={headers}
                    onChange={(e) => setHeaders(e.target.value)}
                    maxLength={32000}
                    placeholder="From: ...&#10;Reply-To: ...&#10;Authentication-Results: ..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070D1B] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Analyzing message...' : 'Analyze message'}
            </button>
          </div>

          {(spamSamples.length > 0 || hamSamples.length > 0) && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Try unseen messages from the UCI hold-out test split
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {spamSamples.slice(0, 2).map((s, idx) => (
                  <button
                    key={`spam-${idx}`}
                    type="button"
                    onClick={() => handleLoadSample(s.text)}
                    className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-400/50 hover:bg-rose-500/5 transition-colors cursor-pointer"
                  >
                    <span className="block text-xs font-medium text-rose-600 dark:text-rose-400 mb-1">
                      Spam test sample {idx + 1}
                    </span>
                    <span className="block text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {s.text}
                    </span>
                  </button>
                ))}
                {hamSamples.slice(0, 2).map((s, idx) => (
                  <button
                    key={`ham-${idx}`}
                    type="button"
                    onClick={() => handleLoadSample(s.text)}
                    className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-400/50 hover:bg-emerald-500/5 transition-colors cursor-pointer"
                  >
                    <span className="block text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-1">
                      Legitimate test sample {idx + 1}
                    </span>
                    <span className="block text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {s.text}
                    </span>
                  </button>
                ))}
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleLoadPhishingEmailSample}
                  className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400/50 hover:bg-violet-500/5 transition-colors cursor-pointer"
                >
                  <span className="block text-xs font-medium text-violet-600 dark:text-violet-400 mb-1">
                    Combined phishing email + spoofed headers example
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">
                    Tests Explainable AI, URL phishing risk, and SPF/DKIM/DMARC header checks together.
                  </span>
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="xl:col-span-6">
          {result ? (
            <ResultPanel
              result={result}
              onClear={handleClear}
              onAnalyzeAgain={() => {
                setResult(null);
                document.getElementById('detect-body')?.focus();
              }}
            />
          ) : (
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 bg-white/50 dark:bg-[#0D1526]/40 min-h-[360px] flex flex-col justify-center">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Ready to classify
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                Enter an email or SMS message and select <span className="font-medium text-slate-800 dark:text-slate-200">Analyze message</span>. You will see:
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
                <li>SPAM or NOT SPAM classification with calibrated confidence</li>
                <li>Explainable AI log-odds ledger, diverging chart, and dual-color word highlights</li>
                <li>Static phishing risk assessment with URL &amp; shortener inspection</li>
                <li>Optional email header analysis (SPF, DKIM, DMARC, Reply-To alignment)</li>
                <li>
                  {canPersistToSupabase
                    ? 'Timestamped record saved directly to Supabase PostgreSQL'
                    : 'Live ML output (connect Supabase Auth to persist history)'}
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
