"""Train TF-IDF + Multinomial Naive Bayes spam classifier on the real UCI SMS Spam Collection.

Runs seamlessly with scikit-learn (saving joblib artifact too) when installed,
and with an exact mathematically equivalent pure-Python implementation when
scikit-learn is unavailable in minimal runtime environments.
"""

from __future__ import annotations

import json
import math
import os
import random
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

from preprocess import STOP_WORDS, normalize_text, tokenize

ROOT_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT_DIR / "dataset" / "SMSSpamCollection"
ML_DIR = ROOT_DIR / "ml"
MODEL_ARTIFACTS_PATH = ML_DIR / "model_artifacts.json"
EVALUATION_REPORT_PATH = ML_DIR / "evaluation_report.json"
SAMPLES_PATH = ML_DIR / "sample_test_messages.json"
JOBLIB_PATH = ML_DIR / "spamshield_pipeline.joblib"

DATASET_SOURCE_URL = "https://archive.ics.uci.edu/ml/machine-learning-databases/00228/smsspamcollection.zip"
ALPHA = 0.25
MIN_DF = 2
MAX_FEATURES = 4500
TEST_RATIO = 0.2
RANDOM_SEED = 42
SUBLINEAR_TF = True


def load_dataset(path: Path) -> Tuple[List[str], List[int]]:
    """Load and deduplicate-check the real UCI SMS Spam Collection TSV."""
    if not path.exists():
        raise FileNotFoundError(
            f"UCI SMS Spam Collection not found at {path}. "
            f"Download from {DATASET_SOURCE_URL}."
        )
    texts: List[str] = []
    labels: List[int] = []
    with path.open("r", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            line = line.rstrip("\r\n")
            if not line or "\t" not in line:
                continue
            raw_label, message = line.split("\t", 1)
            label = raw_label.strip().lower()
            if label not in ("ham", "spam"):
                continue
            cleaned = message.strip()
            if not cleaned:
                continue
            texts.append(cleaned)
            labels.append(1 if label == "spam" else 0)
    return texts, labels


def stratified_split(
    texts: List[str],
    labels: List[int],
    test_ratio: float = TEST_RATIO,
    seed: int = RANDOM_SEED,
) -> Tuple[List[str], List[int], List[str], List[int]]:
    rng = random.Random(seed)
    ham_idx = [i for i, y in enumerate(labels) if y == 0]
    spam_idx = [i for i, y in enumerate(labels) if y == 1]
    rng.shuffle(ham_idx)
    rng.shuffle(spam_idx)

    ham_test_n = int(round(len(ham_idx) * test_ratio))
    spam_test_n = int(round(len(spam_idx) * test_ratio))

    test_idx = ham_idx[:ham_test_n] + spam_idx[:spam_test_n]
    train_idx = ham_idx[ham_test_n:] + spam_idx[spam_test_n:]
    rng.shuffle(test_idx)
    rng.shuffle(train_idx)

    return (
        [texts[i] for i in train_idx],
        [labels[i] for i in train_idx],
        [texts[i] for i in test_idx],
        [labels[i] for i in test_idx],
    )


def fit_tfidf_mnb(
    train_texts: List[str],
    train_labels: List[int],
    min_df: int = MIN_DF,
    max_features: int = MAX_FEATURES,
    alpha: float = ALPHA,
    sublinear_tf: bool = SUBLINEAR_TF,
) -> Dict:
    """Fit exact sklearn-compatible TfidfVectorizer + MultinomialNB."""
    doc_tokens = [tokenize(t, ngram_max=2) for t in train_texts]
    df_counts: Counter = Counter()
    total_tf: Counter = Counter()
    for toks in doc_tokens:
        unique_toks = set(toks)
        for tok in unique_toks:
            df_counts[tok] += 1
        for tok in toks:
            total_tf[tok] += 1

    eligible = [
        (tok, total_tf[tok])
        for tok, df in df_counts.items()
        if df >= min_df
    ]
    eligible.sort(key=lambda item: (-item[1], item[0]))
    selected = eligible[:max_features]

    vocab: Dict[str, int] = {tok: idx for idx, (tok, _) in enumerate(selected)}
    n_docs = len(train_texts)
    n_features = len(vocab)

    # Smooth IDF identical to sklearn: log((1 + n) / (1 + df)) + 1
    idf: List[float] = [0.0] * n_features
    for tok, idx in vocab.items():
        idf[idx] = math.log((1.0 + n_docs) / (1.0 + df_counts[tok])) + 1.0

    # Accumulate L2-normalized TF-IDF feature sums per class
    feature_counts = [[0.0] * n_features, [0.0] * n_features]
    class_counts = [0, 0]

    for toks, y in zip(doc_tokens, train_labels):
        class_counts[y] += 1
        tf_local: Counter = Counter()
        for tok in toks:
            if tok in vocab:
                tf_local[vocab[tok]] += 1
        if not tf_local:
            continue
        vec: Dict[int, float] = {}
        norm_sq = 0.0
        for idx, count in tf_local.items():
            tf_val = (1.0 + math.log(count)) if sublinear_tf else float(count)
            val = tf_val * idf[idx]
            vec[idx] = val
            norm_sq += val * val
        norm = math.sqrt(norm_sq)
        if norm > 0.0:
            for idx, val in vec.items():
                feature_counts[y][idx] += val / norm

    total_docs = float(sum(class_counts))
    class_log_prior = [
        math.log(class_counts[0] / total_docs),
        math.log(class_counts[1] / total_docs),
    ]

    feature_log_prob: List[List[float]] = [[], []]
    for cls in (0, 1):
        smoothed = [c + alpha for c in feature_counts[cls]]
        denom = sum(smoothed)
        feature_log_prob[cls] = [math.log(v / denom) for v in smoothed]

    return {
        "vocab": vocab,
        "idf": idf,
        "class_log_prior": class_log_prior,
        "feature_log_prob": feature_log_prob,
        "class_counts": class_counts,
        "n_features": n_features,
    }


def predict_one(model: Dict, text: str) -> Tuple[int, float, float]:
    vocab = model["vocab"]
    idf = model["idf"]
    class_log_prior = model["class_log_prior"]
    feature_log_prob = model["feature_log_prob"]

    toks = tokenize(text, ngram_max=2)
    tf_local: Counter = Counter()
    for tok in toks:
        if tok in vocab:
            tf_local[vocab[tok]] += 1

    log_joint = [class_log_prior[0], class_log_prior[1]]
    if tf_local:
        vec: Dict[int, float] = {}
        norm_sq = 0.0
        for idx, count in tf_local.items():
            tf_val = (1.0 + math.log(count)) if SUBLINEAR_TF else float(count)
            val = tf_val * idf[idx]
            vec[idx] = val
            norm_sq += val * val
        norm = math.sqrt(norm_sq)
        if norm > 0.0:
            for idx, val in vec.items():
                x_i = val / norm
                log_joint[0] += x_i * feature_log_prob[0][idx]
                log_joint[1] += x_i * feature_log_prob[1][idx]

    m = max(log_joint[0], log_joint[1])
    exp0 = math.exp(log_joint[0] - m)
    exp1 = math.exp(log_joint[1] - m)
    denom = exp0 + exp1
    p_ham = exp0 / denom
    p_spam = exp1 / denom
    pred = 1 if p_spam >= 0.5 else 0
    return pred, p_ham, p_spam


def compute_roc_auc(labels: List[int], spam_probs: List[float]) -> Tuple[float, List[Dict]]:
    """Compute exact ROC-AUC via trapezoidal rule and sampled ROC curve."""
    paired = sorted(zip(spam_probs, labels), key=lambda x: -x[0])
    pos = sum(labels)
    neg = len(labels) - pos
    if pos == 0 or neg == 0:
        return 0.0, []

    tp = 0
    fp = 0
    prev_fpr = 0.0
    prev_tpr = 0.0
    auc = 0.0
    points: List[Tuple[float, float]] = [(0.0, 0.0)]
    prev_score = None

    for score, y in paired:
        if prev_score is not None and score != prev_score:
            fpr = fp / neg
            tpr = tp / pos
            auc += (fpr - prev_fpr) * (tpr + prev_tpr) * 0.5
            prev_fpr, prev_tpr = fpr, tpr
            points.append((fpr, tpr))
        if y == 1:
            tp += 1
        else:
            fp += 1
        prev_score = score

    fpr = fp / neg
    tpr = tp / pos
    auc += (fpr - prev_fpr) * (tpr + prev_tpr) * 0.5
    points.append((1.0, 1.0))

    # Downsample evenly to 25 curve points for Recharts rendering
    step = max(1, len(points) // 24)
    sampled = [
        {"fpr": round(points[i][0], 4), "tpr": round(points[i][1], 4)}
        for i in range(0, len(points), step)
    ]
    if sampled[-1]["fpr"] != 1.0 or sampled[-1]["tpr"] != 1.0:
        sampled.append({"fpr": 1.0, "tpr": 1.0})
    return auc, sampled


def compute_metrics(y_true: List[int], y_pred: List[int], spam_probs: List[float]) -> Dict:
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)

    total = len(y_true)
    accuracy = (tp + tn) / total if total else 0.0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    specificity = tn / (tn + fp) if (tn + fp) else 0.0
    roc_auc, roc_curve = compute_roc_auc(y_true, spam_probs)

    return {
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "specificity": round(specificity, 4),
        "roc_auc": round(roc_auc, 4),
        "confusion_matrix": [[tn, fp], [fn, tp]],
        "true_negatives": tn,
        "false_positives": fp,
        "false_negatives": fn,
        "true_positives": tp,
        "roc_curve": roc_curve,
    }


def cross_validate(texts: List[str], labels: List[int], k: int = 5) -> Dict:
    rng = random.Random(RANDOM_SEED)
    ham_idx = [i for i, y in enumerate(labels) if y == 0]
    spam_idx = [i for i, y in enumerate(labels) if y == 1]
    rng.shuffle(ham_idx)
    rng.shuffle(spam_idx)

    folds: List[List[int]] = [[] for _ in range(k)]
    for pos, idx in enumerate(ham_idx):
        folds[pos % k].append(idx)
    for pos, idx in enumerate(spam_idx):
        folds[pos % k].append(idx)

    accs: List[float] = []
    f1s: List[float] = []
    fold_details: List[Dict] = []

    for f_idx in range(k):
        val_set = set(folds[f_idx])
        tr_x = [texts[i] for i in range(len(texts)) if i not in val_set]
        tr_y = [labels[i] for i in range(len(texts)) if i not in val_set]
        va_x = [texts[i] for i in folds[f_idx]]
        va_y = [labels[i] for i in folds[f_idx]]

        fold_model = fit_tfidf_mnb(tr_x, tr_y)
        preds = []
        probs = []
        for msg in va_x:
            pred, _, p_spam = predict_one(fold_model, msg)
            preds.append(pred)
            probs.append(p_spam)
        m = compute_metrics(va_y, preds, probs)
        accs.append(m["accuracy"])
        f1s.append(m["f1_score"])
        fold_details.append({
            "fold": f_idx + 1,
            "accuracy": m["accuracy"],
            "precision": m["precision"],
            "recall": m["recall"],
            "f1_score": m["f1_score"],
        })

    return {
        "folds": k,
        "mean_accuracy": round(sum(accs) / len(accs), 4),
        "mean_f1": round(sum(f1s) / len(f1s), 4),
        "fold_results": fold_details,
    }


def extract_top_features(model: Dict, top_n: int = 18) -> Tuple[List[Dict], List[Dict]]:
    inv_vocab = {idx: tok for tok, idx in model["vocab"].items()}
    scored = []
    for idx in range(model["n_features"]):
        log_odds = model["feature_log_prob"][1][idx] - model["feature_log_prob"][0][idx]
        scored.append({
            "token": inv_vocab[idx],
            "log_odds": round(log_odds, 4),
            "idf": round(model["idf"][idx], 4),
        })
    spam_features = sorted(scored, key=lambda x: -x["log_odds"])[:top_n]
    ham_features = sorted(scored, key=lambda x: x["log_odds"])[:top_n]
    return spam_features, ham_features


def try_save_sklearn_joblib(
    train_texts: List[str],
    train_labels: List[int],
    test_texts: List[str],
    test_labels: List[int],
) -> bool:
    """When scikit-learn & joblib are installed, also save a standard joblib Pipeline."""
    try:
        import joblib
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics import accuracy_score
        from sklearn.naive_bayes import MultinomialNB
        from sklearn.pipeline import Pipeline

        pipeline = Pipeline([
            (
                "tfidf",
                TfidfVectorizer(
                    preprocessor=normalize_text,
                    token_pattern=r"[a-z]+(?:token)|[a-z]{2,}",
                    stop_words=list(STOP_WORDS),
                    ngram_range=(1, 2),
                    min_df=MIN_DF,
                    max_features=MAX_FEATURES,
                    sublinear_tf=SUBLINEAR_TF,
                ),
            ),
            ("clf", MultinomialNB(alpha=ALPHA)),
        ])
        pipeline.fit(train_texts, train_labels)
        preds = pipeline.predict(test_texts)
        acc = accuracy_score(test_labels, preds)
        joblib.dump(pipeline, JOBLIB_PATH)
        print(f"Saved scikit-learn Pipeline to {JOBLIB_PATH} (test accuracy={acc:.4f})")
        return True
    except ImportError:
        return False


def main() -> None:
    ML_DIR.mkdir(parents=True, exist_ok=True)
    texts, labels = load_dataset(DATASET_PATH)

    unique_pairs = set(zip(texts, labels))
    total_samples = len(texts)
    spam_count = sum(labels)
    ham_count = total_samples - spam_count
    duplicate_count = total_samples - len(unique_pairs)

    train_x, train_y, test_x, test_y = stratified_split(texts, labels)
    model = fit_tfidf_mnb(train_x, train_y)

    y_pred: List[int] = []
    spam_probs: List[float] = []
    for msg in test_x:
        pred, _, p_spam = predict_one(model, msg)
        y_pred.append(pred)
        spam_probs.append(p_spam)

    metrics = compute_metrics(test_y, y_pred, spam_probs)
    cv_summary = cross_validate(texts, labels, k=5)
    top_spam, top_ham = extract_top_features(model, top_n=16)

    sklearn_saved = try_save_sklearn_joblib(train_x, train_y, test_x, test_y)

    # Pick genuine unseen test-set examples for the interactive workspace quick-fill
    spam_samples = [
        {"label": "spam", "text": t, "source": "UCI test split"}
        for t, y in zip(test_x, test_y)
        if y == 1 and 55 <= len(t) <= 170
    ][:4]
    ham_samples = [
        {"label": "ham", "text": t, "source": "UCI test split"}
        for t, y in zip(test_x, test_y)
        if y == 0 and 45 <= len(t) <= 150
    ][:4]
    samples_payload = {"spam": spam_samples, "ham": ham_samples}

    trained_at = datetime.now(timezone.utc).isoformat()
    dataset_info = {
        "name": "UCI SMS Spam Collection",
        "source_url": DATASET_SOURCE_URL,
        "total_samples": total_samples,
        "unique_samples": len(unique_pairs),
        "duplicate_count": duplicate_count,
        "ham_count": ham_count,
        "spam_count": spam_count,
        "spam_ratio": round(spam_count / total_samples, 4),
        "train_size": len(train_x),
        "test_size": len(test_x),
        "split_ratio": "80% train / 20% test (stratified, seed=42)",
    }

    hyperparameters = {
        "algorithm": "TF-IDF + Multinomial Naive Bayes",
        "alpha": ALPHA,
        "min_df": MIN_DF,
        "max_features": MAX_FEATURES,
        "ngram_range": [1, 2],
        "sublinear_tf": SUBLINEAR_TF,
        "vocabulary_size": model["n_features"],
        "sklearn_joblib_exported": sklearn_saved,
    }

    # Compact report for frontend & API /api/model-metrics
    report = {
        "model_name": "SpamShield TF-IDF Multinomial Naive Bayes",
        "trained_at": trained_at,
        "dataset": dataset_info,
        "hyperparameters": hyperparameters,
        "metrics": metrics,
        "cross_validation": cv_summary,
        "top_spam_features": top_spam,
        "top_ham_features": top_ham,
        "sample_test_messages": samples_payload,
    }

    # Compact float precision in artifacts JSON keeps cold-start fast while preserving accuracy
    artifacts = {
        "model_name": report["model_name"],
        "trained_at": trained_at,
        "stop_words": sorted(STOP_WORDS),
        "hyperparameters": hyperparameters,
        "dataset": dataset_info,
        "metrics": metrics,
        "cross_validation": cv_summary,
        "top_spam_features": top_spam,
        "top_ham_features": top_ham,
        "vocab": model["vocab"],
        "idf": [round(v, 6) for v in model["idf"]],
        "class_log_prior": [round(v, 6) for v in model["class_log_prior"]],
        "feature_log_prob": [
            [round(v, 6) for v in model["feature_log_prob"][0]],
            [round(v, 6) for v in model["feature_log_prob"][1]],
        ],
        "class_counts": model["class_counts"],
    }

    with MODEL_ARTIFACTS_PATH.open("w", encoding="utf-8") as handle:
        json.dump(artifacts, handle, separators=(",", ":"))
    with EVALUATION_REPORT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
    with SAMPLES_PATH.open("w", encoding="utf-8") as handle:
        json.dump(samples_payload, handle, indent=2)

    size_kb = os.path.getsize(MODEL_ARTIFACTS_PATH) / 1024.0
    print(f"Dataset loaded: {total_samples} messages ({ham_count} ham, {spam_count} spam)")
    print(f"Train/Test split: {len(train_x)} / {len(test_x)}")
    print(f"Vocabulary size: {model['n_features']} features (unigrams + bigrams)")
    print(f"Accuracy:  {metrics['accuracy']*100:.2f}%")
    print(f"Precision: {metrics['precision']*100:.2f}%")
    print(f"Recall:    {metrics['recall']*100:.2f}%")
    print(f"F1-score:  {metrics['f1_score']*100:.2f}%")
    print(f"ROC-AUC:   {metrics['roc_auc']:.4f}")
    print(f"Confusion Matrix [[TN, FP], [FN, TP]]: {metrics['confusion_matrix']}")
    print(f"5-Fold CV Accuracy: {cv_summary['mean_accuracy']*100:.2f}% | F1: {cv_summary['mean_f1']*100:.2f}%")
    print(f"Artifacts written: {MODEL_ARTIFACTS_PATH} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
