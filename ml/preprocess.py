"""Text preprocessing and normalization utilities for SpamShield AI.

Designed to produce identical tokenization in both scikit-learn and
pure-Python/TypeScript runtime inference so predictions remain strictly consistent.
"""

from __future__ import annotations

import re
from typing import List

STOP_WORDS = frozenset({
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
    "has", "he", "in", "is", "it", "its", "of", "on", "that", "the",
    "to", "was", "were", "will", "with", "i", "me", "my", "we", "our",
    "you", "your", "yours", "they", "them", "their", "this", "these",
    "those", "am", "been", "being", "but", "if", "or", "because", "until",
    "while", "about", "against", "between", "into", "through", "during",
    "before", "after", "above", "below", "up", "down", "out", "off", "over",
    "under", "again", "further", "then", "once", "here", "there", "when",
    "where", "why", "how", "all", "any", "both", "each", "few", "more",
    "most", "other", "some", "such", "no", "nor", "not", "only", "own",
    "same", "so", "than", "too", "very", "s", "t", "can", "just", "don",
    "should", "now", "d", "ll", "m", "o", "re", "ve", "y", "she", "her",
    "him", "his", "do", "does", "did", "doing", "had", "have", "having",
})

URL_RE = re.compile(r"(https?://\S+|www\.\S+)", re.IGNORECASE)
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
CURRENCY_RE = re.compile(r"(?:[$£€]\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:gbp|usd|eur|pounds?))", re.IGNORECASE)
PHONE_RE = re.compile(r"\b(?:\+?\d[\d\s\-()]{6,}\d)\b")
NUMBER_RE = re.compile(r"\b\d+(?:[.,]\d+)?\b")
TOKEN_RE = re.compile(r"[a-z]+(?:token)|[a-z]{2,}")


def normalize_text(text: str) -> str:
    """Normalize raw email/SMS text while preserving spam-indicative structure."""
    if not text:
        return ""
    value = text.lower()
    value = URL_RE.sub(" urltoken ", value)
    value = EMAIL_RE.sub(" emailtoken ", value)
    value = CURRENCY_RE.sub(" currencytoken ", value)
    value = PHONE_RE.sub(" phonetoken ", value)
    value = re.sub(r"[!]{2,}", " exclamtoken ", value)
    value = NUMBER_RE.sub(" numtoken ", value)
    value = re.sub(r"[^a-z\s]", " ", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value


def tokenize(text: str, ngram_max: int = 2) -> List[str]:
    """Tokenize normalized text into unigrams and optional bigrams."""
    normalized = normalize_text(text)
    raw_tokens = [
        tok for tok in TOKEN_RE.findall(normalized)
        if tok not in STOP_WORDS and len(tok) >= 2
    ]
    if ngram_max < 2:
        return raw_tokens
    features = list(raw_tokens)
    for idx in range(len(raw_tokens) - 1):
        features.append(f"{raw_tokens[idx]} {raw_tokens[idx + 1]}")
    return features
