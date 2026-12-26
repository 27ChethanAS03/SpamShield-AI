"""Standalone inference helper loading the trained SpamShield AI model."""

from __future__ import annotations

import json
import math
from collections import Counter
from pathlib import Path
from typing import Dict, List

from preprocess import tokenize

ARTIFACTS_PATH = Path(__file__).resolve().parent / "model_artifacts.json"


class SpamClassifier:
    def __init__(self, artifacts_path: Path = ARTIFACTS_PATH) -> None:
        with artifacts_path.open("r", encoding="utf-8") as handle:
            data = json.load(handle)
        self.model_name = data["model_name"]
        self.vocab: Dict[str, int] = data["vocab"]
        self.idf: List[float] = data["idf"]
        self.class_log_prior: List[float] = data["class_log_prior"]
        self.feature_log_prob: List[List[float]] = data["feature_log_prob"]
        self.sublinear_tf: bool = bool(data["hyperparameters"].get("sublinear_tf", True))
        self.metrics = data["metrics"]

    def predict(self, text: str, subject: str = "") -> Dict:
        combined = f"{subject} {text}".strip()
        toks = tokenize(combined, ngram_max=2)
        tf_local: Counter = Counter()
        for tok in toks:
            if tok in self.vocab:
                tf_local[self.vocab[tok]] += 1

        log_joint = [self.class_log_prior[0], self.class_log_prior[1]]
        contributions = []

        if tf_local:
            vec: Dict[int, float] = {}
            norm_sq = 0.0
            for idx, count in tf_local.items():
                tf_val = (1.0 + math.log(count)) if self.sublinear_tf else float(count)
                val = tf_val * self.idf[idx]
                vec[idx] = val
                norm_sq += val * val
            norm = math.sqrt(norm_sq)
            inv_vocab = {v: k for k, v in self.vocab.items()}
            if norm > 0.0:
                for idx, val in vec.items():
                    x_i = val / norm
                    c_ham = x_i * self.feature_log_prob[0][idx]
                    c_spam = x_i * self.feature_log_prob[1][idx]
                    log_joint[0] += c_ham
                    log_joint[1] += c_spam
                    delta = c_spam - c_ham
                    contributions.append({
                        "term": inv_vocab[idx],
                        "weight": round(delta, 4),
                        "direction": "spam" if delta > 0 else "legitimate",
                        "count": tf_local[idx],
                    })

        m = max(log_joint[0], log_joint[1])
        exp0 = math.exp(log_joint[0] - m)
        exp1 = math.exp(log_joint[1] - m)
        p_ham = exp0 / (exp0 + exp1)
        p_spam = exp1 / (exp0 + exp1)
        is_spam = p_spam >= 0.5

        contributions.sort(key=lambda item: (-abs(item["weight"]), item["term"]))
        spam_indicators = [c for c in contributions if c["weight"] > 0][:10]

        base_prior_log_odds = self.class_log_prior[1] - self.class_log_prior[0]
        base_spam_prior_pct = round((1.0 / (1.0 + math.exp(-base_prior_log_odds))) * 100.0, 2)
        total_spam_shift = sum(c["weight"] for c in contributions if c["weight"] > 0)
        total_legit_shift = sum(c["weight"] for c in contributions if c["weight"] < 0)
        final_log_odds = log_joint[1] - log_joint[0]

        semantic_tokens = [c for c in contributions if c["term"].startswith("__")][:8]
        non_semantic = [c for c in contributions if not c["term"].startswith("__")]
        word_contributors = [c for c in non_semantic if " " not in c["term"]][:12]
        phrase_contributors = [c for c in non_semantic if " " in c["term"]][:8]

        net_prob = (p_spam if is_spam else p_ham) * 100.0
        if not tf_local:
            summary_text = (
                f"Classified as {'SPAM' if is_spam else 'NOT SPAM'} ({net_prob:.1f}%) "
                "based on the dataset baseline prior because no terms overlapped with the trained vocabulary."
            )
        elif is_spam:
            top_names = ", ".join(f'"{c["term"]}"' for c in spam_indicators[:3])
            summary_text = (
                f"Classified as SPAM ({net_prob:.1f}% confidence) because spam-weighted terms "
                f"({top_names or 'matched patterns'}) pushed log-odds from {base_prior_log_odds:.2f} to {final_log_odds:+.2f}."
            )
        else:
            ham_terms = [c for c in contributions if c["weight"] < 0][:3]
            top_names = ", ".join(f'"{c["term"]}"' for c in ham_terms)
            summary_text = (
                f"Classified as NOT SPAM ({net_prob:.1f}% confidence) because legitimate-weighted terms "
                f"({top_names or 'baseline prior'}) kept final log-odds at {final_log_odds:.2f}."
            )

        return {
            "classification": "SPAM" if is_spam else "NOT SPAM",
            "confidence_score": round(net_prob, 2),
            "spam_probability": round(p_spam * 100.0, 2),
            "ham_probability": round(p_ham * 100.0, 2),
            "indicators": spam_indicators,
            "top_contributors": contributions[:12],
            "explainability": {
                "base_prior_log_odds": round(base_prior_log_odds, 4),
                "base_spam_prior_pct": base_spam_prior_pct,
                "total_spam_shift": round(total_spam_shift, 4),
                "total_legitimate_shift": round(total_legit_shift, 4),
                "final_log_odds": round(final_log_odds, 4),
                "word_contributors": word_contributors,
                "phrase_contributors": phrase_contributors,
                "semantic_tokens": semantic_tokens,
                "summary_text": summary_text,
            },
        }


if __name__ == "__main__":
    clf = SpamClassifier()
    sample = "URGENT! You have won a £1000 cash prize! Call now to claim your reward."
    print(json.dumps(clf.predict(sample), indent=2))
