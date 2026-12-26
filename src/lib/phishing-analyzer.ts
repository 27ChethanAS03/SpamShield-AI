import type {
  AnalyzedUrl,
  PhishingAssessment,
  PhishingRiskLevel,
  PhishingSignal,
} from './types.ts';

// Well-known link shortening services (hides destination host)
const SHORTENERS: Record<string, string> = {
  'bit.ly': 'Bitly',
  'tinyurl.com': 'TinyURL',
  't.co': 'X / Twitter',
  'goo.gl': 'Google (legacy)',
  'ow.ly': 'Hootsuite',
  'is.gd': 'is.gd',
  'v.gd': 'v.gd',
  'buff.ly': 'Buffer',
  'rebrand.ly': 'Rebrandly',
  'cutt.ly': 'Cutt.ly',
  'shorturl.at': 'ShortURL',
  'rb.gy': 'Rebrandly (rb.gy)',
  'tiny.cc': 'Tiny.cc',
  'lnkd.in': 'LinkedIn',
  's.id': 's.id',
  'bl.ink': 'BL.INK',
  'clck.ru': 'Yandex Clck',
  'shorte.st': 'Shorte.st',
  'adf.ly': 'AdF.ly',
  'dub.sh': 'Dub',
  't.ly': 'T.LY',
};

// TLDs historically associated with elevated phishing/spam registrations (contextual indicator only)
const SUSPICIOUS_TLDS = new Set([
  'zip',
  'mov',
  'top',
  'xyz',
  'click',
  'loan',
  'gq',
  'tk',
  'ml',
  'cf',
  'ga',
  'buzz',
  'work',
  'support',
  'cam',
  'rest',
  'fit',
  'cyou',
  'shop',
  'cfd',
  'sbs',
  'icu',
]);

// High-value impersonated brands mapped to their legitimate apex domains
const BRAND_ROOTS: Record<string, string[]> = {
  paypal: ['paypal.com', 'paypal.me'],
  google: ['google.com', 'google.co.uk', 'googleapis.com', 'accounts.google.com'],
  microsoft: ['microsoft.com', 'office.com', 'live.com', 'outlook.com', 'microsoftonline.com'],
  apple: ['apple.com', 'icloud.com'],
  amazon: ['amazon.com', 'amazon.co.uk', 'amazon.in', 'amzn.to'],
  netflix: ['netflix.com'],
  chase: ['chase.com'],
  bankofamerica: ['bankofamerica.com'],
  wellsfargo: ['wellsfargo.com'],
  citibank: ['citi.com', 'citibank.com'],
  dhl: ['dhl.com'],
  fedex: ['fedex.com'],
  usps: ['usps.com'],
  ups: ['ups.com'],
  dropbox: ['dropbox.com'],
  facebook: ['facebook.com', 'fb.com'],
  instagram: ['instagram.com'],
  whatsapp: ['whatsapp.com', 'wa.me'],
  linkedin: ['linkedin.com'],
  coinbase: ['coinbase.com'],
  binance: ['binance.com'],
};

const SUSPICIOUS_PATH_KEYWORDS = [
  'login',
  'signin',
  'sign-in',
  'verify',
  'verification',
  'secure-update',
  'update-account',
  'account-suspended',
  'reset-password',
  'password',
  'billing',
  'confirm-identity',
  'wallet',
  'seed-phrase',
  'unlock',
  'claim-reward',
  'webscr',
  'kyc',
];

const MULTI_PART_TLDS = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.in',
  'net.in',
  'org.in',
  'co.jp',
  'com.br',
  'co.nz',
  'co.za',
]);

const URL_EXTRACT_RE = /\b(?:https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+)/gi;
const MARKDOWN_LINK_RE = /\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)/gi;
const HTML_LINK_RE = /<a\s+[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([^<]{1,120})<\/a>/gi;
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const HEX_OR_INT_IP_RE = /^(?:0x[0-9a-f]+|\d{7,10})$/i;

function stripTrailingPunctuation(raw: string): string {
  return raw.replace(/[.,;:!?)'"]+$/g, '');
}

function getRegistrableDomain(hostname: string): { registrableDomain: string; tld: string; subdomainDepth: number } {
  const clean = hostname.toLowerCase().replace(/\.$/, '');
  if (IPV4_RE.test(clean)) {
    return { registrableDomain: clean, tld: '', subdomainDepth: 0 };
  }
  const labels = clean.split('.').filter(Boolean);
  if (labels.length <= 2) {
    return {
      registrableDomain: clean,
      tld: labels[labels.length - 1] ?? '',
      subdomainDepth: 0,
    };
  }
  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo) && labels.length >= 3) {
    return {
      registrableDomain: labels.slice(-3).join('.'),
      tld: labels[labels.length - 1],
      subdomainDepth: labels.length - 3,
    };
  }
  return {
    registrableDomain: labels.slice(-2).join('.'),
    tld: labels[labels.length - 1],
    subdomainDepth: labels.length - 2,
  };
}

function classifyScore(score: number, hasAnySignals: boolean): PhishingRiskLevel {
  if (!hasAnySignals && score === 0) return 'Insufficient Evidence';
  if (score >= 55) return 'High Risk';
  if (score >= 25) return 'Suspicious';
  return 'Low Risk';
}

function extractDomainFromLabel(label: string): string | null {
  const match = label.trim().toLowerCase().match(/([a-z0-9-]+(?:\.[a-z0-9-]+)+\.[a-z]{2,})/);
  if (!match) return null;
  const candidate = match[1].replace(/^www\./, '');
  if (/\s/.test(candidate)) return null;
  return candidate;
}

function checkBrandImpersonation(hostname: string, registrableDomain: string): string | null {
  const lowerHost = hostname.toLowerCase();
  const compactHost = lowerHost.replace(/[^a-z0-9]/g, '');

  for (const [brand, legitimateDomains] of Object.entries(BRAND_ROOTS)) {
    if (legitimateDomains.some((legit) => registrableDomain === legit || lowerHost.endsWith(`.${legit}`))) {
      continue;
    }
    // Flag brand inside subdomain, hyphenated deceptive lookalike, or exact brand substring in registrable domain
    const brandTokenRegex = new RegExp(`(^|[.-])${brand}([.-]|$)`, 'i');
    if (brandTokenRegex.test(lowerHost) || compactHost.includes(`${brand}login`) || compactHost.includes(`${brand}verify`) || compactHost.includes(`${brand}secure`) || compactHost.includes(`${brand}support`)) {
      return brand;
    }
    // Basic typosquatting substitutions (e.g., paypa1, g00gle, arnazon)
    const normalizedLeet = lowerHost
      .replace(/0/g, 'o')
      .replace(/1/g, 'l')
      .replace(/3/g, 'e')
      .replace(/5/g, 's')
      .replace(/rn/g, 'm');
    if (normalizedLeet !== lowerHost && brandTokenRegex.test(normalizedLeet)) {
      return brand;
    }
  }
  return null;
}

function analyzeSingleUrl(rawCandidate: string): AnalyzedUrl | null {
  const cleaned = stripTrailingPunctuation(rawCandidate.trim());
  if (!cleaned || cleaned.length > 2048) return null;

  const normalizedUrl = cleaned.toLowerCase().startsWith('www.') ? `http://${cleaned}` : cleaned;
  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) return null;

  const { registrableDomain, tld, subdomainDepth } = getRegistrableDomain(hostname);
  const findings: PhishingSignal[] = [];
  let score = 0;

  const shortenerName = SHORTENERS[registrableDomain] ?? SHORTENERS[hostname] ?? null;
  const isShortened = Boolean(shortenerName);
  const isIpHost = IPV4_RE.test(hostname) || HEX_OR_INT_IP_RE.test(hostname) || hostname.startsWith('[');
  const isPunycode = hostname.includes('xn--');
  const hasUserinfoTrick = Boolean(parsed.username || parsed.password || normalizedUrl.split('?')[0].includes('@'));
  const hasSuspiciousTld = Boolean(tld && SUSPICIOUS_TLDS.has(tld));
  const impersonatedBrand = checkBrandImpersonation(hostname, registrableDomain);

  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const suspiciousPathMatches = SUSPICIOUS_PATH_KEYWORDS.filter((kw) => pathAndQuery.includes(kw));
  const hasSuspiciousPath = suspiciousPathMatches.length > 0;
  const hasNonStandardPort = Boolean(parsed.port && parsed.port !== '80' && parsed.port !== '443');

  if (hasUserinfoTrick) {
    score += 45;
    findings.push({
      code: 'USERINFO_TRICK',
      label: 'Embedded "@" credential trick in URL',
      severity: 'high',
      detail: 'Text before "@" can disguise the real destination domain from readers.',
      points: 45,
    });
  }

  if (isIpHost) {
    score += 38;
    findings.push({
      code: 'IP_ADDRESS_HOST',
      label: 'Direct IP address used instead of domain',
      severity: 'high',
      detail: `Links directly to "${hostname}", avoiding standard brand domain identity.`,
      points: 38,
    });
  }

  if (impersonatedBrand) {
    const labelBrand = impersonatedBrand.charAt(0).toUpperCase() + impersonatedBrand.slice(1);
    score += 40;
    findings.push({
      code: 'BRAND_IMPERSONATION',
      label: `Possible ${labelBrand} domain impersonation`,
      severity: 'high',
      detail: `Host "${hostname}" references "${labelBrand}" while resolving to "${registrableDomain}".`,
      points: 40,
    });
  }

  if (isPunycode) {
    score += 32;
    findings.push({
      code: 'PUNYCODE_IDN',
      label: 'Punycode / internationalized domain encoding',
      severity: 'high',
      detail: `Contains "xn--" encoded characters in "${hostname}", which can mimic familiar ASCII letters.`,
      points: 32,
    });
  }

  if (isShortened) {
    score += 22;
    findings.push({
      code: 'SHORTENED_URL',
      label: `Shortened URL (${shortenerName})`,
      severity: 'medium',
      detail: 'Obscures the final destination domain. Verify before opening; shortened links alone do not prove malice.',
      points: 22,
    });
  }

  if (hasSuspiciousTld) {
    score += 18;
    findings.push({
      code: 'ELEVATED_RISK_TLD',
      label: `Elevated-abuse top-level domain (.${tld})`,
      severity: 'medium',
      detail: `The ".${tld}" TLD sees higher abuse rates statistically, though legitimate sites also use it.`,
      points: 18,
    });
  }

  if (subdomainDepth >= 3) {
    score += 18;
    findings.push({
      code: 'EXCESSIVE_SUBDOMAINS',
      label: `Deeply nested subdomains (${subdomainDepth} levels)`,
      severity: 'medium',
      detail: `Often used to push the true registrable domain ("${registrableDomain}") out of immediate view.`,
      points: 18,
    });
  }

  if (hasSuspiciousPath) {
    const pathPts = Math.min(20, 8 + suspiciousPathMatches.length * 4);
    score += pathPts;
    findings.push({
      code: 'SENSITIVE_PATH_TERMS',
      label: `Sensitive path keywords (${suspiciousPathMatches.slice(0, 3).join(', ')})`,
      severity: suspiciousPathMatches.length >= 2 ? 'medium' : 'low',
      detail: 'Points to an authentication, billing, or verification workflow.',
      points: pathPts,
    });
  }

  if (parsed.protocol === 'http:' && !cleaned.toLowerCase().startsWith('www.')) {
    const pts = hasSuspiciousPath ? 18 : 8;
    score += pts;
    findings.push({
      code: 'INSECURE_HTTP',
      label: 'Unencrypted HTTP link',
      severity: hasSuspiciousPath ? 'medium' : 'low',
      detail: hasSuspiciousPath
        ? 'Uses unencrypted HTTP on a credential or account-action path.'
        : 'Uses plain HTTP instead of HTTPS. By itself this does not indicate phishing.',
      points: pts,
    });
  }

  if (hasNonStandardPort) {
    score += 15;
    findings.push({
      code: 'NON_STANDARD_PORT',
      label: `Non-standard port (:${parsed.port})`,
      severity: 'low',
      detail: 'Web links rarely require explicit non-standard port numbers.',
      points: 15,
    });
  }

  const cappedScore = Math.min(100, score);
  const riskLevel =
    cappedScore === 0
      ? 'Low Risk'
      : cappedScore >= 55
        ? 'High Risk'
        : cappedScore >= 25
          ? 'Suspicious'
          : 'Low Risk';

  return {
    raw: cleaned,
    normalizedUrl: parsed.toString(),
    protocol: parsed.protocol.replace(':', '').toUpperCase(),
    hostname,
    registrableDomain,
    tld,
    isShortened,
    shortenerName,
    isIpHost,
    isPunycode,
    hasUserinfoTrick,
    subdomainDepth,
    impersonatedBrand,
    hasSuspiciousPath,
    suspiciousPathMatches,
    hasSuspiciousTld,
    hasNonStandardPort,
    riskScore: cappedScore,
    riskLevel,
    findings,
  };
}

export function analyzePhishingRisk(params: {
  subject?: string;
  message: string;
}): PhishingAssessment {
  const combined = `${params.subject ?? ''}\n${params.message ?? ''}`.trim();
  const seen = new Set<string>();
  const urls: AnalyzedUrl[] = [];
  const messageSignals: PhishingSignal[] = [];

  // Check Markdown & HTML link text mismatches before raw URL extraction
  for (const regex of [MARKDOWN_LINK_RE, HTML_LINK_RE]) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(combined)) !== null) {
      const display = regex === MARKDOWN_LINK_RE ? m[1] : m[2];
      const href = regex === MARKDOWN_LINK_RE ? m[2] : m[1];
      const shownDomain = extractDomainFromLabel(display);
      try {
        const hrefHost = new URL(href).hostname.toLowerCase().replace(/^www\./, '');
        const { registrableDomain: hrefReg } = getRegistrableDomain(hrefHost);
        if (shownDomain) {
          const { registrableDomain: shownReg } = getRegistrableDomain(shownDomain);
          if (shownReg && hrefReg && shownReg !== hrefReg) {
            messageSignals.push({
              code: 'LINK_TEXT_MISMATCH',
              label: 'Displayed link domain differs from destination',
              severity: 'high',
              detail: `Link text shows "${shownDomain}" while pointing to "${hrefReg}".`,
              points: 45,
            });
          }
        }
      } catch {
        // ignore unparseable href
      }
    }
  }

  const rawMatches = combined.match(URL_EXTRACT_RE) ?? [];
  for (const candidate of rawMatches) {
    if (urls.length >= 25) break;
    const cleaned = stripTrailingPunctuation(candidate.trim());
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const analyzed = analyzeSingleUrl(cleaned);
    if (analyzed) {
      urls.push(analyzed);
    }
  }

  // Message-level phishing context signals
  if (/(?:urgent|immediately|within\s+\d+\s*(?:hours?|hrs?|minutes?)|final\s+notice|act\s+now|suspended|locked|deactivat(?:ed|ion)|terminated)/i.test(combined)) {
    messageSignals.push({
      code: 'URGENCY_PRESSURE',
      label: 'Urgency or account-suspension pressure',
      severity: urls.length > 0 ? 'medium' : 'low',
      detail: 'Uses time pressure or account lockout wording commonly found in phishing lures.',
      points: urls.length > 0 ? 16 : 8,
    });
  }

  if (/(?:password|passcode|otp|one[- ]time\s+code|pin\s+code|cvv|ssn|social\s+security|seed\s+phrase|private\s+key|credit\s+card\s+number|bank\s+details)/i.test(combined)) {
    messageSignals.push({
      code: 'CREDENTIAL_HARVEST_PROMPT',
      label: 'Requests sensitive credentials or financial data',
      severity: 'high',
      detail: 'Mentions sensitive credentials, verification codes, or payment details.',
      points: urls.length > 0 ? 28 : 18,
    });
  }

  if (/(?:verify\s+your\s+(?:account|identity)|confirm\s+your\s+(?:details|billing)|unusual\s+(?:sign[- ]?in|activity)|unauthorized\s+(?:login|transaction))/i.test(combined)) {
    messageSignals.push({
      code: 'ACCOUNT_VERIFICATION_LURE',
      label: 'Account verification lure language',
      severity: urls.length > 0 ? 'medium' : 'low',
      detail: 'Prompts the recipient to confirm identity or review supposed account anomalies.',
      points: urls.length > 0 ? 14 : 6,
    });
  }

  if (/(?:won|prize|lottery|gift\s+card|free\s+cash|refund|inheritance|wire\s+transfer|crypto(?:currency)?\s+giveaway)/i.test(combined) && urls.length > 0) {
    messageSignals.push({
      code: 'REWARD_LURE_WITH_LINK',
      label: 'Financial reward or refund lure paired with a link',
      severity: 'medium',
      detail: 'Combines prize/refund language with an embedded external URL.',
      points: 14,
    });
  }

  const maxUrlScore = urls.reduce((acc, u) => Math.max(acc, u.riskScore), 0);
  const messageSignalScore = messageSignals.reduce((acc, s) => acc + s.points, 0);
  // Require corroboration rather than over-scoring isolated weak hints
  const combinedScore = Math.min(100, maxUrlScore + Math.round(messageSignalScore * (urls.length > 0 ? 0.85 : 0.75)));
  const hasAnySignals = urls.length > 0 || messageSignals.length > 0;
  const riskLevel = classifyScore(combinedScore, hasAnySignals);

  const shortenedUrlCount = urls.filter((u) => u.isShortened).length;
  const suspiciousUrlCount = urls.filter((u) => u.riskScore >= 25).length;

  let summary: string;
  let evidenceNote: string;

  if (urls.length === 0 && messageSignals.length === 0) {
    summary = 'No URLs or phishing-specific indicators were detected in this message.';
    evidenceNote = 'Insufficient evidence to assess link safety because no web links were present.';
  } else if (riskLevel === 'High Risk') {
    summary = `Elevated phishing risk (${combinedScore}/100) driven by multiple corroborating indicators across ${urls.length} extracted URL(s) and message context.`;
    evidenceNote = 'Multiple high-severity structural indicators were found. Treat links as untrusted until independently verified.';
  } else if (riskLevel === 'Suspicious') {
    summary = `Suspicious indicators detected (${combinedScore}/100). This message contains patterns worth verifying, but static analysis alone cannot confirm malicious intent.`;
    evidenceNote =
      shortenedUrlCount > 0
        ? 'Shortened links obscure their destination and cannot be resolved safely by static inspection alone.'
        : 'Moderate risk signals warrant caution before clicking or entering credentials.';
  } else {
    summary = `Low static phishing risk (${combinedScore}/100) across ${urls.length} extracted URL(s). No strong impersonation or deceptive link structures were found.`;
    evidenceNote = 'Absence of structural anomalies does not guarantee a site is safe—always confirm unexpected requests through official channels.';
  }

  return {
    riskLevel,
    riskScore: combinedScore,
    urlsFound: urls.length,
    shortenedUrlCount,
    suspiciousUrlCount,
    urls,
    messageSignals,
    summary,
    evidenceNote,
    disclaimer:
      'Static analysis only: URLs are never fetched by the server and are never labeled definitively malicious without corroborating structural evidence or external threat-intelligence lookups.',
    analyzedAt: new Date().toISOString(),
  };
}
