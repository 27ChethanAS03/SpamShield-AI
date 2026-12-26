"""Static phishing risk and URL analyzer (zero SSRF, evidence-based scoring)."""

from __future__ import annotations

import ipaddress
import re
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

MAX_URLS = 25

SHORTENER_DOMAINS: Dict[str, str] = {
    "bit.ly": "Bitly",
    "tinyurl.com": "TinyURL",
    "t.co": "X / Twitter",
    "goo.gl": "Google (legacy)",
    "ow.ly": "Hootsuite",
    "is.gd": "is.gd",
    "v.gd": "v.gd",
    "buff.ly": "Buffer",
    "cutt.ly": "Cuttly",
    "rb.gy": "Rebrandly",
    "shorturl.at": "ShortURL",
    "tiny.cc": "tiny.cc",
    "bit.do": "bit.do",
    "rebrand.ly": "Rebrandly",
    "s.id": "s.id",
    "lnkd.in": "LinkedIn",
    "trib.al": "Tribal",
    "x.co": "GoDaddy",
    "soo.gd": "soo.gd",
    "clck.ru": "Yandex Clck",
    "bl.ink": "BL.INK",
}

ELEVATED_ABUSE_TLDS = {
    "zip", "mov", "xyz", "top", "click", "link", "gq", "ml", "cf", "ga", "tk",
    "work", "support", "rest", "icu", "buzz", "fit", "cam", "cfd", "sbs", "vip",
}

MULTIPART_TLDS = {
    "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "net.au", "org.au",
    "co.in", "org.in", "net.in", "com.sg", "com.br", "co.jp", "co.nz", "co.za",
}

BRAND_DOMAINS: Dict[str, Tuple[str, ...]] = {
    "PayPal": ("paypal.com",),
    "Microsoft": ("microsoft.com", "live.com", "outlook.com", "office.com", "microsoftonline.com"),
    "Google": ("google.com", "gmail.com", "youtube.com", "googleapis.com"),
    "Apple": ("apple.com", "icloud.com"),
    "Amazon": ("amazon.com", "amazon.co.uk", "amazon.in", "amazonaws.com"),
    "Netflix": ("netflix.com",),
    "Meta / Facebook": ("facebook.com", "meta.com", "instagram.com", "whatsapp.com"),
    "LinkedIn": ("linkedin.com",),
    "Chase": ("chase.com",),
    "Bank of America": ("bankofamerica.com",),
    "Wells Fargo": ("wellsfargo.com",),
    "Citi": ("citi.com", "citibank.com"),
    "HSBC": ("hsbc.com",),
    "Barclays": ("barclays.co.uk", "barclays.com"),
    "DHL": ("dhl.com",),
    "FedEx": ("fedex.com",),
    "UPS": ("ups.com",),
    "USPS": ("usps.com",),
    "Stripe": ("stripe.com",),
    "Coinbase": ("coinbase.com",),
    "Binance": ("binance.com",),
}

SUSPICIOUS_PATH_KEYWORDS = (
    "login", "signin", "sign-in", "verify", "verification", "account", "suspend",
    "suspended", "locked", "unlock", "password", "reset", "billing", "invoice",
    "confirm", "update", "secure", "security", "webscr", "wallet", "kyc", "otp",
    "claim", "reward", "prize", "refund", "payment",
)

URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"'()\[\]{}]+", re.IGNORECASE)
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^\s)]+)\)", re.IGNORECASE)
HTML_LINK_RE = re.compile(r"<a\s+[^>]*href=[\"'](https?://[^\"']+)[\"'][^>]*>(.*?)</a>", re.IGNORECASE | re.DOTALL)

LURE_RULES = [
    ("credential_request", "Credential / sensitive data request", "high", 24,
     re.compile(r"\b(password|passcode|otp|one[- ]time code|pin number|ssn|social security|cvv|card number|seed phrase|recovery phrase)\b", re.I)),
    ("account_threat", "Account suspension or lock urgency", "medium", 16,
     re.compile(r"\b(account (has been )?(suspended|locked|disabled|compromised|limited)|unauthorized (login|access|transaction)|verify within \d+|final notice|immediate action required)\b", re.I)),
    ("financial_lure", "Unexpected payment, refund, or invoice prompt", "low", 10,
     re.compile(r"\b(overdue invoice|failed payment|tax refund|claim your (prize|reward|refund)|wire transfer|gift card|crypto wallet)\b", re.I)),
    ("delivery_lure", "Parcel or delivery fee prompt", "low", 10,
     re.compile(r"\b(package (could not|failed to) be delivered|redelivery fee|customs fee|delivery on hold|update delivery address)\b", re.I)),
]

DISCLAIMER = (
    "This static phishing assessment inspects URL structure and message language locally without "
    "fetching external websites, resolving live DNS, or querying threat-intelligence blocklists. "
    "A Suspicious or Low Risk score is not a definitive verdict that a link is malicious or safe."
)


def _registrable_domain(hostname: str) -> Tuple[str, str]:
    clean = hostname.lower().rstrip(".")
    parts = [p for p in clean.split(".") if p]
    if len(parts) <= 1:
        return clean, ""
    if len(parts) >= 3 and ".".join(parts[-2:]) in MULTIPART_TLDS:
        return ".".join(parts[-3:]), parts[-1]
    return ".".join(parts[-2:]), parts[-1]


def _is_ip_host(hostname: str) -> bool:
    clean = hostname.strip("[]")
    try:
        ipaddress.ip_address(clean)
        return True
    except ValueError:
        return bool(re.fullmatch(r"0x[0-9a-f]+", clean, re.I) or re.fullmatch(r"\d{8,10}", clean))


def _strip_trailing_punct(url: str) -> str:
    return url.rstrip(".,;:!?\"')")


def _detect_brand(hostname: str, reg_domain: str) -> Optional[str]:
    lower_host = hostname.lower()
    for brand, official_domains in BRAND_DOMAINS.items():
        if any(reg_domain == d or lower_host.endswith(f".{d}") for d in official_domains):
            continue
        token = re.sub(r"[^a-z]", "", brand.split("/")[0].lower())
        if len(token) >= 4 and token in lower_host:
            return brand
    return None


def _score_to_level(score: int, has_evidence: bool) -> str:
    if not has_evidence and score == 0:
        return "Insufficient Evidence"
    if score >= 55:
        return "High Risk"
    if score >= 25:
        return "Suspicious"
    return "Low Risk"


def analyze_phishing_risk(message: str, subject: str = "") -> Dict:
    combined = f"{subject}\n{message}".strip()
    seen = set()
    extracted: List[str] = []

    for m in HTML_LINK_RE.finditer(combined):
        href = _strip_trailing_punct(m.group(1))
        if href not in seen and len(extracted) < MAX_URLS:
            seen.add(href)
            extracted.append(href)

    for m in MD_LINK_RE.finditer(combined):
        href = _strip_trailing_punct(m.group(2))
        if href not in seen and len(extracted) < MAX_URLS:
            seen.add(href)
            extracted.append(href)

    for m in URL_RE.finditer(combined):
        raw = _strip_trailing_punct(m.group(0))
        if raw not in seen and len(extracted) < MAX_URLS:
            seen.add(raw)
            extracted.append(raw)

    analyzed_urls: List[Dict] = []
    shortened_count = 0
    suspicious_count = 0
    max_url_score = 0

    for raw in extracted:
        normalized = raw if re.match(r"^https?://", raw, re.I) else f"https://{raw}"
        parsed = urlparse(normalized)
        hostname = (parsed.hostname or "").lower()
        reg_domain, tld = _registrable_domain(hostname)
        protocol = (parsed.scheme or "https").lower()
        has_userinfo = "@" in parsed.netloc
        is_ip = _is_ip_host(hostname)
        is_punycode = "xn--" in hostname
        shortener_name = SHORTENER_DOMAINS.get(reg_domain) or SHORTENER_DOMAINS.get(hostname)
        is_shortened = shortener_name is not None
        if is_shortened:
            shortened_count += 1

        host_parts = [p for p in hostname.split(".") if p]
        reg_parts = [p for p in reg_domain.split(".") if p]
        subdomain_depth = 0 if is_ip else max(0, len(host_parts) - len(reg_parts))
        impersonated = None if is_ip else _detect_brand(hostname, reg_domain)
        path_lower = f"{parsed.path}?{parsed.query}".lower()
        path_matches = [kw for kw in SUSPICIOUS_PATH_KEYWORDS if kw in path_lower][:6]
        has_suspicious_tld = tld in ELEVATED_ABUSE_TLDS
        port = parsed.port
        has_non_standard_port = port is not None and port not in (80, 443)

        findings: List[Dict] = []
        score = 0

        if has_userinfo:
            score += 32
            findings.append({
                "code": "userinfo_trick",
                "label": "Embedded @ credential trick",
                "severity": "high",
                "detail": "URL contains '@' in the authority section, which can obscure the actual destination host.",
                "points": 32,
            })
        if is_ip:
            score += 28
            findings.append({
                "code": "ip_literal",
                "label": "Direct IP address host",
                "severity": "high",
                "detail": f"Links directly to IP host '{hostname}' instead of an established domain name.",
                "points": 28,
            })
        if impersonated:
            score += 30
            findings.append({
                "code": "brand_impersonation",
                "label": f"Possible {impersonated} impersonation",
                "severity": "high",
                "detail": f"Hostname references '{impersonated}' outside its official registrable domain.",
                "points": 30,
            })
        if is_punycode:
            score += 24
            findings.append({
                "code": "punycode_idn",
                "label": "Punycode / internationalized domain",
                "severity": "medium",
                "detail": "Domain uses 'xn--' encoding, which can be used in look-alike homograph attacks.",
                "points": 24,
            })
        if is_shortened:
            score += 14
            findings.append({
                "code": "url_shortener",
                "label": f"Shortened URL ({shortener_name})",
                "severity": "medium",
                "detail": "Destination is obscured behind a link shortener; not proof of malice on its own.",
                "points": 14,
            })
        if subdomain_depth >= 3:
            score += 14
            findings.append({
                "code": "deep_subdomains",
                "label": "Deeply nested subdomains",
                "severity": "medium",
                "detail": f"Host uses {subdomain_depth} subdomain levels, a pattern sometimes used to mask the registrable domain.",
                "points": 14,
            })
        if path_matches:
            pts = min(18, 6 + len(path_matches) * 3)
            score += pts
            findings.append({
                "code": "sensitive_path",
                "label": "Sensitive action keywords in URL path",
                "severity": "medium" if len(path_matches) >= 2 else "low",
                "detail": f"Path/query references: {', '.join(path_matches)}.",
                "points": pts,
            })
        if has_suspicious_tld:
            score += 10
            findings.append({
                "code": "elevated_abuse_tld",
                "label": f"Higher-abuse TLD (.{tld})",
                "severity": "low",
                "detail": f"The '.{tld}' TLD appears more frequently in spam campaigns; contextual signal only.",
                "points": 10,
            })
        if raw.lower().startswith("http://"):
            score += 8
            findings.append({
                "code": "insecure_http",
                "label": "Unencrypted HTTP link",
                "severity": "low",
                "detail": "Link uses plain HTTP rather than HTTPS.",
                "points": 8,
            })
        if has_non_standard_port:
            score += 12
            findings.append({
                "code": "non_standard_port",
                "label": f"Non-standard port (:{port})",
                "severity": "medium",
                "detail": "Public web links rarely specify non-standard ports.",
                "points": 12,
            })

        score = min(100, score)
        url_level = _score_to_level(score, has_evidence=True)
        if score >= 25:
            suspicious_count += 1
        max_url_score = max(max_url_score, score)

        analyzed_urls.append({
            "raw": raw,
            "normalizedUrl": normalized,
            "protocol": protocol,
            "hostname": hostname,
            "registrableDomain": reg_domain,
            "tld": tld,
            "isShortened": is_shortened,
            "shortenerName": shortener_name,
            "isIpHost": is_ip,
            "isPunycode": is_punycode,
            "hasUserinfoTrick": has_userinfo,
            "subdomainDepth": subdomain_depth,
            "impersonatedBrand": impersonated,
            "hasSuspiciousPath": bool(path_matches),
            "suspiciousPathMatches": path_matches,
            "hasSuspiciousTld": has_suspicious_tld,
            "hasNonStandardPort": has_non_standard_port,
            "riskScore": score,
            "riskLevel": url_level,
            "findings": findings,
        })

    message_signals: List[Dict] = []
    msg_score = 0
    for code, label, severity, pts, pattern in LURE_RULES:
        m = pattern.search(combined)
        if m:
            msg_score += pts
            message_signals.append({
                "code": code,
                "label": label,
                "severity": severity,
                "detail": f"Matched language cue: \"{m.group(0)}\".",
                "points": pts,
            })

    # Corroborated risk: require multiple signals before escalating strongly
    combined_score = min(100, max_url_score + min(30, msg_score))
    has_evidence = bool(analyzed_urls) or bool(message_signals)
    overall_level = _score_to_level(combined_score, has_evidence=has_evidence)

    if not has_evidence:
        summary = "No URLs or phishing lure indicators were found in this message. There is insufficient evidence to classify phishing risk."
        evidence_note = "Provide a message containing links or suspicious prompts for URL-level inspection."
    elif overall_level == "High Risk":
        summary = f"Detected {len(analyzed_urls)} URL(s) and {len(message_signals)} message cue(s) with multiple corroborating high-risk indicators (score {combined_score}/100)."
        evidence_note = "Multiple structural and/or linguistic risk signals coincide; verify sender independently before clicking."
    elif overall_level == "Suspicious":
        summary = f"Found notable caution signals across {len(analyzed_urls)} URL(s) and {len(message_signals)} message cue(s) (score {combined_score}/100), without definitive proof of malice."
        evidence_note = "Treat as suspicious and double-check the destination domain through an official bookmark."
    else:
        summary = f"Inspected {len(analyzed_urls)} URL(s) and {len(message_signals)} language cue(s) with few static risk indicators (score {combined_score}/100)."
        evidence_note = "Low static risk does not guarantee a destination is safe; live site reputation is not queried."

    return {
        "riskLevel": overall_level,
        "riskScore": combined_score,
        "urlsFound": len(analyzed_urls),
        "shortenedUrlCount": shortened_count,
        "suspiciousUrlCount": suspicious_count,
        "urls": analyzed_urls,
        "messageSignals": message_signals,
        "summary": summary,
        "evidenceNote": evidence_note,
        "disclaimer": DISCLAIMER,
        "analyzedAt": datetime.now(timezone.utc).isoformat(),
    }
