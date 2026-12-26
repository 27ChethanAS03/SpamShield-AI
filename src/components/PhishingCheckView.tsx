import { useState, type FormEvent } from 'react';
import { analyzePhishing } from '../lib/api';
import type { PhishingAssessment } from '../lib/types';
import { PhishingPanel } from './PhishingPanel';

const PHISHING_SAMPLES = [
  {
    label: 'Brand subdomain spoof',
    tone: 'text-rose-600 dark:text-rose-400',
    subject: 'Action required: account access restricted',
    message:
      'Your account has been suspended due to unauthorized login attempts. Confirm your password and OTP within 24 hours at http://paypal.com.secure-verify-example.xyz/login?reset=1',
  },
  {
    label: 'Shortened URL lure',
    tone: 'text-amber-600 dark:text-amber-400',
    subject: 'Parcel delivery on hold',
    message:
      'Your package could not be delivered today. Please pay the small redelivery fee and update delivery address here: https://bit.ly/3example-link',
  },
  {
    label: 'Standard HTTPS link',
    tone: 'text-emerald-600 dark:text-emerald-400',
    subject: 'Quarterly release notes',
    message:
      'Hi team, the documentation update is published at https://developer.mozilla.org/en-US/docs/Web/HTTP. Let me know if anything looks unclear.',
  },
  {
    label: 'Plain text (no URLs)',
    tone: 'text-slate-600 dark:text-slate-300',
    subject: 'Lunch tomorrow?',
    message: 'Are you still free for lunch around 12:30 tomorrow near the main office?',
  },
];

export function PhishingCheckView() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<PhishingAssessment | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please enter a message or URL to inspect.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await analyzePhishing({ subject, message });
      setAssessment(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run phishing check.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setSubject('');
    setMessage('');
    setAssessment(null);
    setError(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Phishing &amp; URL Check
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Extract and statically inspect URLs for shorteners, IP hosts, punycode, suspicious TLDs, brand-impersonating subdomains, and phishing language cues — without ever fetching external sites.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1526] p-6 space-y-5"
        >
          <div>
            <label
              htmlFor="phishing-subject"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Subject (optional)
            </label>
            <input
              id="phishing-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={240}
              placeholder="e.g. Action required: verify your account"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="phishing-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Message text or URL(s)
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {message.length.toLocaleString()} / 10,000
              </span>
            </div>
            <textarea
              id="phishing-input"
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={10000}
              placeholder="Paste a message, email snippet, HTML link, or raw URL to inspect safely..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070D1B] px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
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
              {loading ? 'Inspecting URLs…' : 'Check phishing risk'}
            </button>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Load an illustrative test scenario
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PHISHING_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setSubject(sample.subject);
                    setMessage(sample.message);
                    setAssessment(null);
                    setError(null);
                  }}
                  className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400/50 hover:bg-violet-500/5 transition-colors cursor-pointer"
                >
                  <span className={`block text-xs font-semibold ${sample.tone}`}>
                    {sample.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {sample.subject}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </form>

        <div className="xl:col-span-7">
          {assessment ? (
            <PhishingPanel assessment={assessment} />
          ) : (
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 bg-white/50 dark:bg-[#0D1526]/40 min-h-[360px] flex flex-col justify-center">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Static link inspection ready
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                SpamShield AI evaluates URLs and phishing cues locally with zero outbound network requests. Results distinguish cautiously between:
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
                <li><span className="font-medium text-slate-800 dark:text-slate-200">Insufficient Evidence</span> — no links or lure indicators found</li>
                <li><span className="font-medium text-emerald-600 dark:text-emerald-400">Low Risk</span> — clean static structure (not a safety guarantee)</li>
                <li><span className="font-medium text-amber-600 dark:text-amber-400">Suspicious</span> — shortened links, risky TLDs, or isolated caution signals</li>
                <li><span className="font-medium text-rose-600 dark:text-rose-400">High Risk</span> — multiple corroborating indicators such as spoofing, IP hosts, or credential requests</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
