"""Print evaluation summary from the latest real training run."""

from __future__ import annotations

import json
from pathlib import Path

REPORT_PATH = Path(__file__).resolve().parent / "evaluation_report.json"


def main() -> None:
    if not REPORT_PATH.exists():
        raise FileNotFoundError("evaluation_report.json missing. Run train_model.py first.")
    with REPORT_PATH.open("r", encoding="utf-8") as handle:
        report = json.load(handle)
    ds = report["dataset"]
    m = report["metrics"]
    cv = report["cross_validation"]
    print(f"Model: {report['model_name']}")
    print(f"Dataset: {ds['name']} ({ds['total_samples']} total, {ds['ham_count']} ham, {ds['spam_count']} spam)")
    print(f"Split: {ds['train_size']} train / {ds['test_size']} test")
    print(f"Accuracy:    {m['accuracy']*100:.2f}%")
    print(f"Precision:   {m['precision']*100:.2f}%")
    print(f"Recall:      {m['recall']*100:.2f}%")
    print(f"F1-score:    {m['f1_score']*100:.2f}%")
    print(f"Specificity: {m['specificity']*100:.2f}%")
    print(f"ROC-AUC:     {m['roc_auc']:.4f}")
    print(f"Confusion Matrix: TN={m['true_negatives']} FP={m['false_positives']} FN={m['false_negatives']} TP={m['true_positives']}")
    print(f"5-Fold CV: mean accuracy={cv['mean_accuracy']*100:.2f}%, mean F1={cv['mean_f1']*100:.2f}%")


if __name__ == "__main__":
    main()
