import type {
  AuthCheckStatus,
  HeaderAuthResult,
  HeaderFinding,
  HeaderSecurityAnalysis,
  ParsedEmailAddress,
  RoutingHop,
} from './types.ts';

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
]);

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'aol.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'mail.com',
  'gmx.com',
  'yandex.com',
]);

function getOrgDomain(domain: string): string {
  const clean = domain.toLowerCase().replace(/^@/, '').replace(/\.$/, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

function domainsAligned(a: string | null | undefined, b: string | null | undefined): boolean | null {
  if (!a || !b) return null;
  const orgA = getOrgDomain(a);
  const orgB = getOrgDomain(b);
  if (!orgA || !orgB) return null;
  return orgA === orgB;
}

/**
 * Unfold RFC 5322 multi-line email headers into a case-insensitive map.
 */
function parseRawHeaders(rawHeaders: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const lines = rawHeaders.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let currentKey: string | null = null;
  let currentVal = '';

  const flush = () => {
    if (currentKey) {
      const existing = map.get(currentKey) ?? [];
      existing.push(currentVal.trim());
      map.set(currentKey, existing);
    }
    currentKey = null;
    currentVal = '';
  };

  for (const line of lines) {
    if (!line.trim()) continue;
    if (/^[ \t]/.test(line) && currentKey) {
      currentVal += ` ${line.trim()}`;
      continue;
    }
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const candidateName = line.slice(0, colonIdx).trim();
    if (!/^[A-Za-z0-9-]+$/.test(candidateName)) continue;
    flush();
    currentKey = candidateName.toLowerCase();
    currentVal = line.slice(colonIdx + 1).trim();
  }
  flush();
  return map;
}

function parseAddress(raw: string | undefined): ParsedEmailAddress | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const angleMatch = trimmed.match(/^(.*)<([^<>]+)>/);
  let displayName = '';
  let address = '';

  if (angleMatch) {
    displayName = angleMatch[1].trim().replace(/^["']|["']$/g, '').trim();
    address = angleMatch[2].trim();
  } else {
    const emailMatch = trimmed.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    address = emailMatch ? emailMatch[0] : trimmed.replace(/[<>]/g, '').trim();
  }

  const atIdx = address.lastIndexOf('@');
  const domain = atIdx !== -1 ? address.slice(atIdx + 1).toLowerCase().replace(/[>\s]/g, '') : '';
  return {
    raw: trimmed,
    displayName,
    address: address.toLowerCase(),
    domain,
  };
}

function normalizeStatus(raw: string | undefined): AuthCheckStatus {
  if (!raw) return 'not_present';
  const val = raw.toLowerCase();
  if (val === 'pass') return 'pass';
  if (val === 'fail' || val === 'hardfail') return 'fail';
  if (val === 'softfail') return 'softfail';
  if (val === 'neutral') return 'neutral';
  if (val === 'none') return 'none';
  if (val === 'temperror') return 'temperror';
  if (val === 'permerror') return 'permerror';
  return 'not_present';
}

function extractSpfResult(headers: Map<string, string[]>, fromDomain: string | null): HeaderAuthResult {
  const authResults = headers.get('authentication-results') ?? [];
  for (const header of authResults) {
    const m = header.match(/\bspf=(pass|fail|softfail|neutral|none|temperror|permerror)\b/i);
    if (m) {
      const status = normalizeStatus(m[1]);
      const mailfromMatch = header.match(/smtp\.mailfrom=([^\s;]+)/i);
      const spfDomain = mailfromMatch
        ? mailfromMatch[1].replace(/[<>]/g, '').split('@').pop()?.toLowerCase() ?? null
        : null;
      return {
        protocol: 'SPF',
        status,
        detail: spfDomain
          ? `SPF reported "${status}" for envelope sender domain "${spfDomain}".`
          : `SPF reported "${status}" in Authentication-Results.`,
        sourceHeader: 'Authentication-Results',
        alignedWithFrom: domainsAligned(spfDomain, fromDomain),
        domain: spfDomain,
      };
    }
  }

  const receivedSpf = headers.get('received-spf') ?? [];
  if (receivedSpf.length > 0) {
    const val = receivedSpf[0];
    const m = val.match(/^(pass|fail|softfail|neutral|none|temperror|permerror)\b/i);
    const status = m ? normalizeStatus(m[1]) : 'not_present';
    const envMatch = val.match(/envelope-from=([^\s;]+)/i);
    const spfDomain = envMatch
      ? envMatch[1].replace(/[<>"]/g, '').split('@').pop()?.toLowerCase() ?? null
      : null;
    return {
      protocol: 'SPF',
      status,
      detail: spfDomain
        ? `Received-SPF reported "${status}" for "${spfDomain}".`
        : `Received-SPF reported "${status}".`,
      sourceHeader: 'Received-SPF',
      alignedWithFrom: domainsAligned(spfDomain, fromDomain),
      domain: spfDomain,
    };
  }

  return {
    protocol: 'SPF',
    status: 'not_present',
    detail: 'No SPF authentication header (Authentication-Results or Received-SPF) was present.',
    sourceHeader: null,
    alignedWithFrom: null,
    domain: null,
  };
}

function extractDkimResult(headers: Map<string, string[]>, fromDomain: string | null): HeaderAuthResult {
  const dkimSigs = headers.get('dkim-signature') ?? [];
  const sigDomainMatch = dkimSigs[0]?.match(/\bd=([A-Za-z0-9.-]+)/i);
  const sigSelectorMatch = dkimSigs[0]?.match(/\bs=([A-Za-z0-9._-]+)/i);
  const sigDomain = sigDomainMatch ? sigDomainMatch[1].toLowerCase() : null;
  const sigSelector = sigSelectorMatch ? sigSelectorMatch[1] : null;

  const authResults = headers.get('authentication-results') ?? [];
  for (const header of authResults) {
    const m = header.match(/\bdkim=(pass|fail|neutral|none|temperror|permerror)\b/i);
    if (m) {
      const status = normalizeStatus(m[1]);
      const dMatch = header.match(/header\.d=([A-Za-z0-9.-]+)/i) ?? header.match(/header\.i=@?([A-Za-z0-9.-]+)/i);
      const dkimDomain = dMatch ? dMatch[1].toLowerCase() : sigDomain;
      const sMatch = header.match(/header\.s=([A-Za-z0-9._-]+)/i);
      return {
        protocol: 'DKIM',
        status,
        detail: dkimDomain
          ? `DKIM reported "${status}" signed by "${dkimDomain}".`
          : `DKIM reported "${status}" in Authentication-Results.`,
        sourceHeader: 'Authentication-Results',
        alignedWithFrom: domainsAligned(dkimDomain, fromDomain),
        domain: dkimDomain,
        selector: sMatch ? sMatch[1] : sigSelector,
      };
    }
  }

  if (dkimSigs.length > 0) {
    return {
      protocol: 'DKIM',
      status: 'none',
      detail: sigDomain
        ? `DKIM-Signature header present (d=${sigDomain}), but no receiving-server verification result was provided.`
        : 'DKIM-Signature header present, but no verification result was provided.',
      sourceHeader: 'DKIM-Signature',
      alignedWithFrom: domainsAligned(sigDomain, fromDomain),
      domain: sigDomain,
      selector: sigSelector,
    };
  }

  return {
    protocol: 'DKIM',
    status: 'not_present',
    detail: 'No DKIM result or DKIM-Signature header was present.',
    sourceHeader: null,
    alignedWithFrom: null,
    domain: null,
    selector: null,
  };
}

function extractDmarcResult(headers: Map<string, string[]>, fromDomain: string | null): HeaderAuthResult {
  const authResults = headers.get('authentication-results') ?? [];
  for (const header of authResults) {
    const m = header.match(/\bdmarc=(pass|fail|bestguesspass|none|temperror|permerror)\b/i);
    if (m) {
      const rawStatus = m[1].toLowerCase();
      const status: AuthCheckStatus = rawStatus === 'bestguesspass' ? 'neutral' : normalizeStatus(rawStatus);
      const pMatch = header.match(/\bp=([A-Za-z]+)\b/i);
      const hfMatch = header.match(/header\.from=([A-Za-z0-9.-]+)/i);
      const dmarcDomain = hfMatch ? hfMatch[1].toLowerCase() : fromDomain;
      const policy = pMatch ? pMatch[1].toLowerCase() : null;
      return {
        protocol: 'DMARC',
        status,
        detail: `DMARC reported "${rawStatus}"${policy ? ` (policy p=${policy})` : ''}${dmarcDomain ? ` for "${dmarcDomain}"` : ''}.`,
        sourceHeader: 'Authentication-Results',
        alignedWithFrom: domainsAligned(dmarcDomain, fromDomain),
        domain: dmarcDomain,
        policy,
      };
    }
  }

  return {
    protocol: 'DMARC',
    status: 'not_present',
    detail: 'No DMARC evaluation result was present in Authentication-Results.',
    sourceHeader: null,
    alignedWithFrom: null,
    domain: null,
    policy: null,
  };
}

function parseRoutingHops(headers: Map<string, string[]>): RoutingHop[] {
  const received = headers.get('received') ?? [];
  // Received headers appear top-down (newest first); reverse for chronological origin -> destination order
  const ordered = [...received].reverse().slice(0, 12);
  return ordered.map((line, idx) => {
    const fromMatch = line.match(/\bfrom\s+([^\s;()]+)/i);
    const byMatch = line.match(/\bby\s+([^\s;()]+)/i);
    const semiIdx = line.lastIndexOf(';');
    const timestamp = semiIdx !== -1 ? line.slice(semiIdx + 1).trim() : '';
    const usesTls = /\b(?:ESMTPS|TLS|SSL)\b/i.test(line);
    return {
      hopNumber: idx + 1,
      fromHost: fromMatch ? fromMatch[1] : 'unknown',
      byHost: byMatch ? byMatch[1] : 'unknown',
      timestamp,
      usesTls,
    };
  });
}

export function analyzeEmailHeaders(rawHeaders: string | undefined): HeaderSecurityAnalysis {
  const cleaned = (rawHeaders ?? '').trim();
  const analyzedAt = new Date().toISOString();

  const emptyAuth = (protocol: 'SPF' | 'DKIM' | 'DMARC'): HeaderAuthResult => ({
    protocol,
    status: 'not_present',
    detail: `No ${protocol} data available.`,
    sourceHeader: null,
    alignedWithFrom: null,
    domain: null,
  });

  if (!cleaned) {
    return {
      provided: false,
      overallStatus: 'No Headers Provided',
      riskScore: 0,
      summary: 'No raw email headers were supplied for authentication and sender analysis.',
      sender: {
        from: null,
        replyTo: null,
        returnPath: null,
        senderHeader: null,
        messageId: null,
        messageIdDomain: null,
        subject: null,
        date: null,
        to: null,
        originatingIp: null,
        mailer: null,
      },
      alignment: {
        replyToMatchesFrom: null,
        returnPathAligned: null,
        displayNameSpoofRisk: false,
        messageIdMatchesFrom: null,
      },
      authentication: {
        spf: emptyAuth('SPF'),
        dkim: emptyAuth('DKIM'),
        dmarc: emptyAuth('DMARC'),
      },
      routingHops: [],
      findings: [],
      parsedHeaderCount: 0,
      disclaimer:
        'Header analysis evaluates values supplied by the user; receiving mail server headers can be incomplete if only partial headers were copied.',
      analyzedAt,
    };
  }

  const headers = parseRawHeaders(cleaned);
  let parsedHeaderCount = 0;
  for (const vals of headers.values()) parsedHeaderCount += vals.length;

  const from = parseAddress(headers.get('from')?.[0]);
  const replyTo = parseAddress(headers.get('reply-to')?.[0]);
  const returnPath = parseAddress(headers.get('return-path')?.[0]);
  const senderHeader = parseAddress(headers.get('sender')?.[0]);
  const messageIdRaw = headers.get('message-id')?.[0] ?? null;
  const msgIdDomainMatch = messageIdRaw?.match(/@([A-Za-z0-9.-]+)/);
  const messageIdDomain = msgIdDomainMatch ? msgIdDomainMatch[1].toLowerCase() : null;

  const fromDomain = from?.domain || null;
  const replyToMatchesFrom = replyTo && from ? domainsAligned(replyTo.domain, from.domain) : null;
  const returnPathAligned =
    returnPath && from ? domainsAligned(returnPath.domain, from.domain) : null;
  const messageIdMatchesFrom =
    messageIdDomain && fromDomain ? domainsAligned(messageIdDomain, fromDomain) : null;

  // Detect display-name spoofing where From display name embeds a different email domain
  let displayNameSpoofRisk = false;
  if (from?.displayName && from.domain) {
    const embeddedEmail = from.displayName.match(/[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/);
    if (embeddedEmail) {
      const embeddedDomain = embeddedEmail[1].toLowerCase();
      if (getOrgDomain(embeddedDomain) !== getOrgDomain(from.domain)) {
        displayNameSpoofRisk = true;
      }
    }
  }

  const spf = extractSpfResult(headers, fromDomain);
  const dkim = extractDkimResult(headers, fromDomain);
  const dmarc = extractDmarcResult(headers, fromDomain);
  const routingHops = parseRoutingHops(headers);

  const findings: HeaderFinding[] = [];
  let riskScore = 0;

  if (parsedHeaderCount === 0) {
    findings.push({
      code: 'UNRECOGNIZED_FORMAT',
      severity: 'info',
      title: 'No standard RFC 5322 headers parsed',
      detail: 'Paste raw headers in "Header-Name: value" format (for example From, Reply-To, Return-Path, Authentication-Results).',
    });
  }

  if (displayNameSpoofRisk && from) {
    riskScore += 35;
    findings.push({
      code: 'DISPLAY_NAME_SPOOF',
      severity: 'high',
      title: 'Display name contains a different email domain',
      detail: `Display name "${from.displayName}" references a domain that does not match the real sender "${from.address}".`,
    });
  }

  if (replyTo && from && replyToMatchesFrom === false) {
    const replyFree = FREE_MAIL_DOMAINS.has(replyTo.domain);
    const fromFree = FREE_MAIL_DOMAINS.has(from.domain);
    const severe = replyFree && !fromFree;
    riskScore += severe ? 30 : 18;
    findings.push({
      code: 'REPLY_TO_MISMATCH',
      severity: severe ? 'high' : 'medium',
      title: severe
        ? 'Corporate sender redirects replies to free webmail'
        : 'Reply-To domain differs from From domain',
      detail: `From uses "${from.domain}" while Reply-To directs responses to "${replyTo.domain}". Verify this is expected before replying.`,
    });
  }

  if (returnPath && from && returnPathAligned === false) {
    riskScore += 12;
    findings.push({
      code: 'RETURN_PATH_MISMATCH',
      severity: 'low',
      title: 'Return-Path differs from From domain',
      detail: `Envelope bounce address uses "${returnPath.domain}" while From uses "${from.domain}". Third-party mailers can cause this legitimately, though it also appears in spoofing.`,
    });
  }

  for (const auth of [spf, dkim, dmarc]) {
    if (auth.status === 'fail') {
      riskScore += auth.protocol === 'DMARC' ? 35 : 28;
      findings.push({
        code: `${auth.protocol}_FAIL`,
        severity: 'high',
        title: `${auth.protocol} authentication failed`,
        detail: auth.detail,
      });
    } else if (auth.status === 'softfail') {
      riskScore += 18;
      findings.push({
        code: `${auth.protocol}_SOFTFAIL`,
        severity: 'medium',
        title: `${auth.protocol} returned softfail`,
        detail: auth.detail,
      });
    } else if (auth.status === 'pass' && auth.alignedWithFrom === false) {
      riskScore += 12;
      findings.push({
        code: `${auth.protocol}_UNALIGNED`,
        severity: 'medium',
        title: `${auth.protocol} passed for a different domain`,
        detail: `${auth.protocol} passed for "${auth.domain}", which does not align with From domain "${fromDomain}".`,
      });
    } else if (auth.status === 'not_present') {
      findings.push({
        code: `${auth.protocol}_MISSING`,
        severity: 'info',
        title: `${auth.protocol} header not present`,
        detail: auth.detail,
      });
    }
  }

  if (fromDomain && messageIdDomain && messageIdMatchesFrom === false) {
    findings.push({
      code: 'MESSAGE_ID_DOMAIN_DIFF',
      severity: 'info',
      title: 'Message-ID domain differs from From domain',
      detail: `Message-ID uses "${messageIdDomain}" while From uses "${fromDomain}" (common for relays and marketing platforms).`,
    });
  }

  const cappedRisk = Math.min(100, riskScore);
  const anyFail = spf.status === 'fail' || dkim.status === 'fail' || dmarc.status === 'fail';
  const authPresentCount = [spf, dkim, dmarc].filter((a) => a.status !== 'not_present').length;

  let overallStatus: HeaderSecurityAnalysis['overallStatus'];
  let summary: string;

  if (anyFail) {
    overallStatus = 'Authentication Failed';
    summary = 'One or more email authentication checks (SPF, DKIM, or DMARC) explicitly failed. Treat the sender identity as unverified.';
  } else if (cappedRisk >= 25) {
    overallStatus = 'Warnings Detected';
    summary = 'Header inspection identified sender mismatches or softfail warnings that should be reviewed before trusting this message.';
  } else if (authPresentCount === 0) {
    overallStatus = 'Incomplete Evidence';
    summary = `Parsed ${parsedHeaderCount} header line(s), but no SPF, DKIM, or DMARC verification results were included to verify sender authenticity.`;
  } else if (spf.status === 'pass' && dkim.status === 'pass' && dmarc.status === 'pass') {
    overallStatus = 'Passed & Aligned';
    summary = 'SPF, DKIM, and DMARC all reported pass with consistent sender information.';
  } else {
    overallStatus = 'Incomplete Evidence';
    summary = `Available authentication checks passed without failures (${authPresentCount} of 3 protocols reported).`;
  }

  return {
    provided: true,
    overallStatus,
    riskScore: cappedRisk,
    summary,
    sender: {
      from,
      replyTo,
      returnPath,
      senderHeader,
      messageId: messageIdRaw,
      messageIdDomain,
      subject: headers.get('subject')?.[0] ?? null,
      date: headers.get('date')?.[0] ?? null,
      to: headers.get('to')?.[0] ?? null,
      originatingIp: headers.get('x-originating-ip')?.[0]?.replace(/[[\]]/g, '') ?? null,
      mailer: headers.get('x-mailer')?.[0] ?? headers.get('user-agent')?.[0] ?? null,
    },
    alignment: {
      replyToMatchesFrom,
      returnPathAligned,
      displayNameSpoofRisk,
      messageIdMatchesFrom,
    },
    authentication: { spf, dkim, dmarc },
    routingHops,
    findings,
    parsedHeaderCount,
    disclaimer:
      'Header analysis parses only the text you provide. Receiving-server Authentication-Results headers are trustworthy only when copied directly from your mail provider.',
    analyzedAt,
  };
}
