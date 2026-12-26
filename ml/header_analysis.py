"""RFC 5322 email header security analyzer (SPF, DKIM, DMARC, alignment, hops)."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from email.utils import parseaddr
from typing import Dict, List, Optional, Tuple

MULTIPART_TLDS = {
    "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "net.au", "org.au",
    "co.in", "org.in", "net.in", "com.sg", "com.br", "co.jp", "co.nz", "co.za",
}

DISCLAIMER = (
    "Header analysis evaluates only the raw RFC 5322 headers provided. Missing SPF, DKIM, or DMARC "
    "fields are reported as 'not_present' rather than fabricated. Upstream Authentication-Results "
    "headers can be forged if pasted from an untrusted relay."
)


def _registrable_domain(domain: str) -> str:
    clean = (domain or "").strip().lower().rstrip(".")
    parts = [p for p in clean.split(".") if p]
    if len(parts) <= 1:
        return clean
    if len(parts) >= 3 and ".".join(parts[-2:]) in MULTIPART_TLDS:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def _unfold_headers(raw: str) -> List[Tuple[str, str]]:
    lines = raw.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    unfolded: List[str] = []
    for line in lines:
        if not line.strip():
            # Stop at header/body blank line separator if a full message was pasted
            if unfolded:
                break
            continue
        if line[0] in (" ", "\t") and unfolded:
            unfolded[-1] += " " + line.strip()
        else:
            unfolded.append(line.strip())

    parsed: List[Tuple[str, str]] = []
    for line in unfolded:
        if ":" in line:
            name, value = line.split(":", 1)
            key = name.strip().lower()
            if re.fullmatch(r"[a-z0-9-]+", key):
                parsed.append((key, value.strip()))
    return parsed


def _parse_address(raw_value: Optional[str]) -> Optional[Dict]:
    if not raw_value:
        return None
    display_name, addr = parseaddr(raw_value)
    addr = addr.strip().lower()
    if "@" not in addr:
        return None
    domain = addr.split("@", 1)[1].strip("<> ").lower()
    return {
        "raw": raw_value.strip(),
        "displayName": display_name.strip().strip('"'),
        "address": addr,
        "domain": domain,
    }


def _extract_auth_token(value: str, protocol: str) -> Tuple[str, str]:
    match = re.search(rf"\b{protocol.lower()}\s*=\s*(pass|fail|softfail|neutral|none|temperror|permerror)", value, re.I)
    if not match:
        return "not_present", ""
    return match.group(1).lower(), match.group(0)


def _extract_param(value: str, key: str) -> Optional[str]:
    match = re.search(rf"\b{re.escape(key)}\s*=\s*\"?([^\s;\">]+)", value, re.I)
    return match.group(1).lower() if match else None


def _is_aligned(candidate: Optional[str], from_domain: Optional[str]) -> Optional[bool]:
    if not candidate or not from_domain:
        return None
    return _registrable_domain(candidate) == _registrable_domain(from_domain)


def analyze_email_headers(raw_headers: str) -> Dict:
    trimmed = (raw_headers or "").strip()
    now_iso = datetime.now(timezone.utc).isoformat()
    if not trimmed:
        return {
            "provided": False,
            "overallStatus": "No Headers Provided",
            "riskScore": 0,
            "summary": "No raw email headers were provided for inspection.",
            "sender": {
                "from": None, "replyTo": None, "returnPath": None, "senderHeader": None,
                "messageId": None, "messageIdDomain": None, "subject": None, "date": None,
                "to": None, "originatingIp": None, "mailer": None,
            },
            "alignment": {
                "replyToMatchesFrom": None, "returnPathAligned": None,
                "displayNameSpoofRisk": False, "messageIdMatchesFrom": None,
            },
            "authentication": {
                "spf": {"protocol": "SPF", "status": "not_present", "detail": "No headers provided.", "sourceHeader": None, "alignedWithFrom": None, "domain": None},
                "dkim": {"protocol": "DKIM", "status": "not_present", "detail": "No headers provided.", "sourceHeader": None, "alignedWithFrom": None, "domain": None, "selector": None},
                "dmarc": {"protocol": "DMARC", "status": "not_present", "detail": "No headers provided.", "sourceHeader": None, "alignedWithFrom": None, "domain": None, "policy": None},
            },
            "routingHops": [],
            "findings": [],
            "parsedHeaderCount": 0,
            "disclaimer": DISCLAIMER,
            "analyzedAt": now_iso,
        }

    pairs = _unfold_headers(trimmed)
    grouped: Dict[str, List[str]] = {}
    for k, v in pairs:
        grouped.setdefault(k, []).append(v)

    def first(key: str) -> Optional[str]:
        vals = grouped.get(key)
        return vals[0] if vals else None

    from_addr = _parse_address(first("from"))
    reply_to = _parse_address(first("reply-to"))
    return_path = _parse_address(first("return-path"))
    sender_hdr = _parse_address(first("sender"))
    message_id = first("message-id")
    msg_id_domain = None
    if message_id:
        m = re.search(r"@([a-z0-9.-]+)>?", message_id, re.I)
        if m:
            msg_id_domain = m.group(1).lower()

    from_domain = from_addr["domain"] if from_addr else None
    reply_match = _is_aligned(reply_to["domain"] if reply_to else None, from_domain)
    return_aligned = _is_aligned(return_path["domain"] if return_path else None, from_domain)
    msg_id_match = _is_aligned(msg_id_domain, from_domain)

    display_spoof = False
    if from_addr and from_addr["displayName"]:
        dn_match = re.search(r"([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})", from_addr["displayName"], re.I)
        if dn_match:
            embedded_domain = dn_match.group(1).split("@", 1)[1].lower()
            if _registrable_domain(embedded_domain) != _registrable_domain(from_addr["domain"]):
                display_spoof = True

    auth_results_all = grouped.get("authentication-results", []) + grouped.get("arc-authentication-results", [])
    auth_blob = " ; ".join(auth_results_all)

    # SPF
    spf_status, _ = _extract_auth_token(auth_blob, "spf")
    spf_source = "Authentication-Results" if spf_status != "not_present" else None
    spf_domain = _extract_param(auth_blob, "smtp.mailfrom")
    if spf_domain and "@" in spf_domain:
        spf_domain = spf_domain.split("@", 1)[1]
    if spf_status == "not_present" and first("received-spf"):
        rspf = first("received-spf") or ""
        m = re.match(r"\s*(pass|fail|softfail|neutral|none|temperror|permerror)\b", rspf, re.I)
        if m:
            spf_status = m.group(1).lower()
            spf_source = "Received-SPF"
            spf_domain = spf_domain or _extract_param(rspf, "envelope-from")
            if spf_domain and "@" in spf_domain:
                spf_domain = spf_domain.split("@", 1)[1]
    if not spf_domain and return_path:
        spf_domain = return_path["domain"]
    spf_aligned = _is_aligned(spf_domain, from_domain) if spf_status != "not_present" else None

    # DKIM
    dkim_status, _ = _extract_auth_token(auth_blob, "dkim")
    dkim_source = "Authentication-Results" if dkim_status != "not_present" else None
    dkim_domain = _extract_param(auth_blob, "header.d")
    dkim_selector = _extract_param(auth_blob, "header.s")
    if first("dkim-signature"):
        sig = first("dkim-signature") or ""
        dkim_domain = dkim_domain or _extract_param(sig, "d")
        dkim_selector = dkim_selector or _extract_param(sig, "s")
    dkim_aligned = _is_aligned(dkim_domain, from_domain) if dkim_domain else None

    # DMARC
    dmarc_status, _ = _extract_auth_token(auth_blob, "dmarc")
    dmarc_source = "Authentication-Results" if dmarc_status != "not_present" else None
    dmarc_domain = _extract_param(auth_blob, "header.from") or from_domain
    dmarc_policy = _extract_param(auth_blob, "p") or _extract_param(auth_blob, "policy")
    dmarc_aligned = _is_aligned(dmarc_domain, from_domain) if dmarc_status != "not_present" else None

    # Routing hops (chronological: oldest Received header first)
    routing_hops: List[Dict] = []
    for idx, line in enumerate(reversed(grouped.get("received", [])[:15]), start=1):
        from_m = re.search(r"\bfrom\s+([^\s(;]+)", line, re.I)
        by_m = re.search(r"\bby\s+([^\s(;]+)", line, re.I)
        ts = line.rsplit(";", 1)[1].strip() if ";" in line else ""
        uses_tls = bool(re.search(r"\b(esmtps|smtps|tlsv1(\.[23])?|tls)\b", line, re.I))
        routing_hops.append({
            "hopNumber": idx,
            "fromHost": from_m.group(1) if from_m else "unknown",
            "byHost": by_m.group(1) if by_m else "unknown",
            "timestamp": ts,
            "usesTls": uses_tls,
        })

    findings: List[Dict] = []
    risk = 0
    if display_spoof:
        risk += 32
        findings.append({
            "code": "display_name_spoof",
            "severity": "high",
            "title": "Display-name email mismatch",
            "detail": "The From display name contains an email address belonging to a different domain than the actual sender.",
        })
    if reply_match is False:
        risk += 24
        findings.append({
            "code": "reply_to_mismatch",
            "severity": "high",
            "title": "Reply-To domain mismatch",
            "detail": f"Replies go to '{reply_to['domain'] if reply_to else ''}' instead of From domain '{from_domain or ''}'.",
        })
    if return_aligned is False:
        risk += 14
        findings.append({
            "code": "return_path_mismatch",
            "severity": "medium",
            "title": "Return-Path unaligned with From",
            "detail": f"Bounce/envelope domain '{return_path['domain'] if return_path else ''}' differs from From domain '{from_domain or ''}'.",
        })
    if dmarc_status == "fail":
        risk += 32
        findings.append({
            "code": "dmarc_fail",
            "severity": "high",
            "title": "DMARC authentication failed",
            "detail": "The receiving mail server reported DMARC failure, meaning sender alignment could not be verified.",
        })
    if spf_status in ("fail", "softfail"):
        pts = 24 if spf_status == "fail" else 12
        risk += pts
        findings.append({
            "code": f"spf_{spf_status}",
            "severity": "high" if spf_status == "fail" else "medium",
            "title": f"SPF returned {spf_status.upper()}",
            "detail": f"Sending host did not cleanly pass SPF authorization ({spf_status}).",
        })
    if dkim_status == "fail":
        risk += 24
        findings.append({
            "code": "dkim_fail",
            "severity": "high",
            "title": "DKIM signature failed",
            "detail": "The DKIM cryptographic signature failed validation at the receiving relay.",
        })

    present_count = sum(1 for s in (spf_status, dkim_status, dmarc_status) if s != "not_present")
    risk = min(100, risk)

    if any(s == "fail" for s in (spf_status, dkim_status, dmarc_status)):
        overall = "Authentication Failed"
        summary = "One or more email authentication checks (SPF, DKIM, or DMARC) explicitly failed."
    elif risk >= 20 or findings:
        overall = "Warnings Detected"
        summary = f"Detected {len(findings)} sender alignment or authentication warning(s) across {len(pairs)} parsed headers."
    elif present_count == 0:
        overall = "Incomplete Evidence"
        summary = "Parsed headers contain no SPF, DKIM, or DMARC authentication results; verification is incomplete."
    elif spf_status == "pass" and dkim_status == "pass" and dmarc_status == "pass":
        overall = "Passed & Aligned"
        summary = "SPF, DKIM, and DMARC all passed with no sender alignment discrepancies detected."
    else:
        overall = "Incomplete Evidence"
        summary = f"Found {present_count} of 3 authentication checks without failures or alignment warnings."

    return {
        "provided": True,
        "overallStatus": overall,
        "riskScore": risk,
        "summary": summary,
        "sender": {
            "from": from_addr,
            "replyTo": reply_to,
            "returnPath": return_path,
            "senderHeader": sender_hdr,
            "messageId": message_id,
            "messageIdDomain": msg_id_domain,
            "subject": first("subject"),
            "date": first("date"),
            "to": first("to"),
            "originatingIp": first("x-originating-ip"),
            "mailer": first("x-mailer") or first("user-agent"),
        },
        "alignment": {
            "replyToMatchesFrom": reply_match,
            "returnPathAligned": return_aligned,
            "displayNameSpoofRisk": display_spoof,
            "messageIdMatchesFrom": msg_id_match,
        },
        "authentication": {
            "spf": {
                "protocol": "SPF", "status": spf_status,
                "detail": f"SPF reported '{spf_status}'." if spf_status != "not_present" else "No SPF result found in headers.",
                "sourceHeader": spf_source, "alignedWithFrom": spf_aligned, "domain": spf_domain,
            },
            "dkim": {
                "protocol": "DKIM", "status": dkim_status,
                "detail": f"DKIM reported '{dkim_status}'." if dkim_status != "not_present" else "No DKIM result found in headers.",
                "sourceHeader": dkim_source, "alignedWithFrom": dkim_aligned, "domain": dkim_domain, "selector": dkim_selector,
            },
            "dmarc": {
                "protocol": "DMARC", "status": dmarc_status,
                "detail": f"DMARC reported '{dmarc_status}'." if dmarc_status != "not_present" else "No DMARC result found in headers.",
                "sourceHeader": dmarc_source, "alignedWithFrom": dmarc_aligned, "domain": dmarc_domain, "policy": dmarc_policy,
            },
        },
        "routingHops": routing_hops,
        "findings": findings,
        "parsedHeaderCount": len(pairs),
        "disclaimer": DISCLAIMER,
        "analyzedAt": now_iso,
    }
