import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  ClipboardPaste,
  Eye,
  FileText,
  Flag,
  Gauge,
  Globe,
  Hourglass,
  KeyRound,
  Link2Off,
  ListChecks,
  LogIn,
  MailCheck,
  MousePointerClick,
  RefreshCw,
  ScanSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wifi,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface UserGuideViewProps {
  onNavigate?: (target: 'detect' | 'phishing' | 'headers') => void;
}

interface RequirementItem {
  title: string;
  note: string;
  icon: LucideIcon;
  tone: string;
}

interface FlowchartStep {
  title: string;
  note: string;
  icon: LucideIcon;
  accent: string;
  badge: string;
  actionLabel?: string;
  actionTarget?: 'detect' | 'phishing' | 'headers';
}

interface ResultCardItem {
  label: string;
  description: string;
  icon: LucideIcon;
  cardTone: string;
  iconTone: string;
  visual: 'spam' | 'safe' | 'confidence' | 'indicators';
}

interface SafetyTipItem {
  text: string;
  note: string;
  icon: LucideIcon;
}

const REQUIREMENTS: RequirementItem[] = [
  {
    title: 'An internet connection',
    note: 'Needed to open the app and run checks.',
    icon: Wifi,
    tone: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  },
  {
    title: 'A supported web browser',
    note: 'Use an up-to-date desktop or mobile browser.',
    icon: Globe,
    tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',
  },
  {
    title: 'An account, if authentication is required',
    note: 'Sign in when you want to save your history.',
    icon: UserCheck,
    tone: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  },
  {
    title: 'An email message or SMS text to analyse',
    note: 'Copy the message you want to check.',
    icon: FileText,
    tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
  },
  {
    title: 'Readable text in the message',
    note: 'Make sure the message contains clear text.',
    icon: Eye,
    tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  },
  {
    title: 'Email headers when available',
    note: 'Optional, for email security checks.',
    icon: MailCheck,
    tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  },
];

const WORKFLOW_STEPS: FlowchartStep[] = [
  {
    title: 'OPEN SPAMSHIELD AI',
    note: 'Launch the app in your web browser.',
    icon: Shield,
    accent: 'border-blue-500/30 hover:border-blue-500/60',
    badge: 'bg-blue-600 text-white',
  },
  {
    title: 'SIGN IN (if required)',
    note: 'Log in if you need access to saved history or account features.',
    icon: LogIn,
    accent: 'border-indigo-500/30 hover:border-indigo-500/60',
    badge: 'bg-indigo-600 text-white',
  },
  {
    title: 'OPEN LIVE SCANNER',
    note: 'Go to Detect Spam from the sidebar menu.',
    icon: ScanSearch,
    accent: 'border-violet-500/30 hover:border-violet-500/60',
    badge: 'bg-violet-600 text-white',
    actionLabel: 'Open Live Scanner',
    actionTarget: 'detect',
  },
  {
    title: 'PASTE YOUR EMAIL OR SMS',
    note: 'Copy and paste the message text into the input box.',
    icon: ClipboardPaste,
    accent: 'border-purple-500/30 hover:border-purple-500/60',
    badge: 'bg-purple-600 text-white',
  },
  {
    title: 'SELECT ANALYSIS TYPE',
    note: 'Choose SMS or Email, and add headers if available.',
    icon: ListChecks,
    accent: 'border-sky-500/30 hover:border-sky-500/60',
    badge: 'bg-sky-600 text-white',
  },
  {
    title: 'CLICK ANALYSE',
    note: 'Press the Analyse button to submit your message.',
    icon: MousePointerClick,
    accent: 'border-violet-500/30 hover:border-violet-500/60',
    badge: 'bg-violet-600 text-white',
  },
  {
    title: 'WAIT FOR ANALYSIS',
    note: 'Pause for a moment while the check finishes.',
    icon: Hourglass,
    accent: 'border-indigo-500/30 hover:border-indigo-500/60',
    badge: 'bg-indigo-600 text-white',
  },
  {
    title: 'VIEW DETECTION RESULT',
    note: 'Check whether the message is marked SPAM or NOT SPAM.',
    icon: BadgeCheck,
    accent: 'border-emerald-500/30 hover:border-emerald-500/60',
    badge: 'bg-emerald-600 text-white',
  },
  {
    title: 'UNDERSTAND THE RISK INDICATORS',
    note: 'Review the confidence level and highlighted warning signs.',
    icon: AlertTriangle,
    accent: 'border-amber-500/30 hover:border-amber-500/60',
    badge: 'bg-amber-500 text-white',
  },
  {
    title: 'CLEAR OR ANALYSE ANOTHER MESSAGE',
    note: 'Reset the box anytime to check a new email or SMS.',
    icon: RefreshCw,
    accent: 'border-blue-500/30 hover:border-blue-500/60',
    badge: 'bg-blue-600 text-white',
  },
];

const RESULT_CARDS: ResultCardItem[] = [
  {
    label: 'SPAM',
    description: 'The message is classified as unwanted or suspicious.',
    icon: ShieldAlert,
    cardTone: 'border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20',
    iconTone: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    visual: 'spam',
  },
  {
    label: 'NOT SPAM',
    description: 'The message is classified as legitimate.',
    icon: ShieldCheck,
    cardTone: 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20',
    iconTone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    visual: 'safe',
  },
  {
    label: 'Confidence',
    description: "Indicates the model's confidence in its classification.",
    icon: Gauge,
    cardTone: 'border-violet-200 dark:border-violet-900/60 bg-violet-50/50 dark:bg-violet-950/20',
    iconTone: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    visual: 'confidence',
  },
  {
    label: 'Risk indicators',
    description: 'Show suspicious characteristics identified during analysis.',
    icon: AlertTriangle,
    cardTone: 'border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20',
    iconTone: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    visual: 'indicators',
  },
];

const SAFETY_TIPS: SafetyTipItem[] = [
  {
    text: 'Never click suspicious links.',
    note: 'Avoid opening unexpected URLs before checking the sender.',
    icon: Link2Off,
  },
  {
    text: 'Never share passwords, OTPs or banking information.',
    note: 'Trusted services will never ask for private codes by message.',
    icon: KeyRound,
  },
  {
    text: 'Verify unexpected payment or prize messages.',
    note: 'Confirm directly using the official app, website, or phone number.',
    icon: AlertTriangle,
  },
  {
    text: 'Do not assume every message classified as legitimate is completely safe.',
    note: 'Use your own judgment before replying, paying, or downloading files.',
    icon: ShieldCheck,
  },
  {
    text: 'Report suspicious messages through appropriate channels.',
    note: 'Block the sender and report spam to your email or mobile provider.',
    icon: Flag,
  },
];

export function UserGuideView({ onNavigate }: UserGuideViewProps) {
  return (
    <div className="space-y-10 pb-10">
      {/* Intro Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50 to-violet-50/60 dark:from-[#0D1526] dark:via-[#0B1325] dark:to-violet-950/30 p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              <Shield className="w-4 h-4" aria-hidden="true" />
              Quick Start Guide
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              User Guide
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Follow these simple steps to check an email or SMS message and stay safe online in under two minutes.
            </p>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('detect')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Live Scanner
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Section 1: What You Need */}
      <section aria-labelledby="guide-requirements" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Section 1
            </p>
            <h2
              id="guide-requirements"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
            >
              What You Need
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            6 simple items
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REQUIREMENTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] hover:border-violet-400/50 dark:hover:border-violet-500/40 transition-colors"
              >
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${item.tone}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.note}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: How to Use SpamShield AI (Vertical Flowchart) */}
      <section aria-labelledby="guide-flowchart" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Section 2
            </p>
            <h2
              id="guide-flowchart"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
            >
              How to Use SpamShield AI
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Step-by-step flow
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-[#0A1120] p-5 sm:p-8 lg:p-10">
          <ol className="mx-auto max-w-xl flex flex-col items-stretch">
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isLast = index === WORKFLOW_STEPS.length - 1;
              return (
                <li key={step.title} className="flex flex-col items-center">
                  <div
                    className={`w-full rounded-xl border bg-white dark:bg-[#0D1526] px-4 sm:px-5 py-4 shadow-sm transition-all duration-150 flex items-center gap-4 ${step.accent}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${step.badge}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-slate-900 dark:text-white">
                          {step.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {step.note}
                      </p>
                    </div>

                    {step.actionLabel && step.actionTarget && onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate(step.actionTarget!)}
                        className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-violet-600/10 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Go
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {!isLast && (
                    <div
                      className="flex flex-col items-center py-1 text-violet-500 dark:text-violet-400"
                      aria-hidden="true"
                    >
                      <div className="w-0.5 h-3 bg-gradient-to-b from-violet-500/40 to-violet-500/80" />
                      <ArrowDown className="w-4 h-4 -mt-1" />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Section 3: Understanding Your Results */}
      <section aria-labelledby="guide-results" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Section 3
            </p>
            <h2
              id="guide-results"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
            >
              Understanding Your Results
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            At a glance
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {RESULT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className={`rounded-xl border p-5 sm:p-6 flex flex-col justify-between gap-4 ${card.cardTone}`}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${card.iconTone}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {card.label}
                    </h3>
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                {/* Simple visual cue */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                  {card.visual === 'spam' && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      SPAM — Be cautious
                    </div>
                  )}
                  {card.visual === 'safe' && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-600 text-white text-xs font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      NOT SPAM — Looks legitimate
                    </div>
                  )}
                  {card.visual === 'confidence' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium text-violet-700 dark:text-violet-300">
                        <span>Higher percentage = stronger certainty</span>
                        <span className="font-mono">0% – 100%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-violet-200/70 dark:bg-violet-950 overflow-hidden">
                        <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-blue-500 to-violet-600" />
                      </div>
                    </div>
                  )}
                  {card.visual === 'indicators' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        Urgent wording
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        Suspicious links
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        Sender warnings
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 4: User Safety Tips */}
      <section aria-labelledby="guide-safety" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Section 4
            </p>
            <h2
              id="guide-safety"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
            >
              User Safety Tips
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Stay protected
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] divide-y divide-slate-200 dark:divide-slate-800">
          {SAFETY_TIPS.map((tip, index) => {
            const Icon = tip.icon;
            return (
              <div
                key={tip.text}
                className="flex items-start gap-4 p-4 sm:p-5 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    <span className="font-mono text-xs text-slate-400 dark:text-slate-500 mr-2 tabular-nums">
                      {index + 1}.
                    </span>
                    {tip.text}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tip.note}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Action Footer */}
      {onNavigate && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Ready to check a message?
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Jump straight to the tool you need.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('detect')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Detect Spam
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('phishing')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Phishing Check
            </button>
            <button
              type="button"
              onClick={() => onNavigate('headers')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Header Analysis
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
