# SpamShield AI — Project Report

## 1. Abstract
SpamShield AI is a full-stack email and SMS spam detection platform that combines Natural Language Processing (NLP), Term Frequency–Inverse Document Frequency (TF-IDF) vectorization, and Multinomial Naive Bayes classification with a responsive cybersecurity web application. Trained directly on the publicly available UCI SMS Spam Collection dataset (5,574 labeled messages), the classifier achieves **98.74% test accuracy**, **99.27% precision**, **91.28% recall**, **95.10% F1-score**, and **0.9921 ROC-AUC** on a stratified 20% hold-out split. Users receive transparent word-level risk attribution, calibrated posterior probabilities, persistent PostgreSQL detection history, and interactive analytics.

## 2. Introduction
Unsolicited bulk messages (spam) and phishing lures delivered via email and SMS account for a major share of credential theft, financial fraud, and productivity loss. Modern detection platforms must combine statistical rigor, explainable term-level evidence, authenticated user isolation, and clean analyst ergonomics.

## 3. Problem Statement
Rule-based keyword filters degrade quickly against obfuscated wording, varied currency/number formats, and emerging promotional scams, while opaque black-box APIs deprive analysts of insight into why a message was flagged. Organizations and students need a reproducible, transparent, end-to-end spam detection system with verifiable metrics and persistent audit history.

## 4. Objectives
- Load, clean, normalize, and analyze the official UCI SMS Spam Collection dataset.
- Train and evaluate a TF-IDF + Multinomial Naive Bayes classifier without fabricated metrics.
- Expose exact probabilistic inference alongside ranked word-level log-odds indicators.
- Persist authenticated user profiles, detection history, and settings in PostgreSQL.
- Deliver a responsive dual-theme cybersecurity SaaS interface with live analytics.
- Package reproducible Python FastAPI, ML training scripts, and Supabase SQL DDL with Row Level Security.

## 5. Existing and Proposed Systems
**Existing Systems**: Static regex blocklists suffer high false negatives when spam wording changes and high false positives on legitimate messages containing words like "free" or "call". Closed commercial filters prevent academic inspection of features and evaluation matrices.

**Proposed System (SpamShield AI)**: Normalizes semantic tokens (URLs, emails, currencies, phone numbers, numbers, repeated exclamation marks), applies sublinear L2-normalized TF-IDF over unigrams and bigrams, classifies via Laplace-smoothed Multinomial Naive Bayes (`alpha = 0.25`), highlights exact per-token contributions, and records detections in a relational PostgreSQL database.

## 6. System Architecture
```
[React + TypeScript + Recharts UI]
          |  HTTPS + Bearer Token
          v
[API Layer: Express (server.ts) / FastAPI (backend/main.py)]
   |-- Authentication Verification (Firebase Admin / Supabase Auth)
   |-- Exact ML Inference Engine (TF-IDF + MultinomialNB artifacts)
   |-- PostgreSQL Data Layer (Drizzle ORM / Supabase PostgREST + RLS)
          |
          v
[PostgreSQL: profiles, detection_history, user_settings]
```

## 7. Dataset Description
- **Source**: UCI Machine Learning Repository — SMS Spam Collection (`https://archive.ics.uci.edu/ml/machine-learning-databases/00228/smsspamcollection.zip`).
- **Total Records**: 5,574 labeled messages.
- **Class Distribution**: 4,827 legitimate (`ham`, 86.60%) and 747 spam (`spam`, 13.40%).
- **Split Strategy**: Stratified 80% / 20% split (`random_state=42`) yielding 4,460 training messages and 1,114 hold-out test messages.

## 8. Machine Learning Algorithm Explanation
**TF-IDF Vectorization**: Assigns each unigram or bigram a weight combining sublinear term frequency `1 + log(tf)` with smooth inverse document frequency `log((1 + n) / (1 + df)) + 1`, followed by L2 normalization per message vector.

**Multinomial Naive Bayes**: Computes class log-posteriors using empirical class priors `log P(c)` and Laplace-smoothed feature likelihoods `log P(w | c)` with `alpha = 0.25`. Softmax over the two class log-posteriors yields calibrated probabilities for `SPAM` and `NOT SPAM`. Per-feature contribution is calculated as `x_i * (log P(w_i | spam) - log P(w_i | ham))`.

## 9. Methodology
1. Download and parse tab-separated `SMSSpamCollection` rows.
2. Normalize text (lowercasing, semantic placeholders `urltoken`, `emailtoken`, `currencytoken`, `phonetoken`, `numtoken`, `exclamtoken`, punctuation removal, stop-word filtering).
3. Perform stratified 80/20 train/test split.
4. Fit TF-IDF vectorizer (`ngram_range=(1, 2)`, `min_df=2`, `max_features=4500`, `sublinear_tf=True`) and MultinomialNB (`alpha=0.25`).
5. Evaluate on the unseen test split and via 5-fold stratified cross-validation.
6. Export trained parameters to `ml/model_artifacts.json` and `ml/evaluation_report.json` (plus `joblib` pipeline when scikit-learn is installed).

## 10. Database Design
Three normalized relational tables with foreign keys, cascade deletes, and indexes:
- `profiles`: `id`, `uid` (unique), `full_name`, `email`, `created_at`.
- `detection_history`: `id`, `user_id` (FK -> `profiles.id`), `subject`, `message`, `source_type`, `classification`, `confidence_score`, `spam_probability`, `indicators` (JSON), `created_at`.
- `user_settings`: `id`, `user_id` (unique FK -> `profiles.id`), `theme`, `notification_preferences` (JSON), `updated_at`.

Row Level Security (RLS) SQL policies for Supabase PostgreSQL are provided in `database/schema.sql`.

## 11. Implementation
- **ML Pipeline**: `ml/preprocess.py`, `ml/train_model.py`, `ml/predict.py`, `ml/evaluate.py`.
- **Standalone Python API**: `backend/main.py` implementing `/health`, `/predict`, `/history`, `/analytics`, and `/history/{id}`.
- **Live Full-Stack Runtime**: `server.ts` serving React SPA + Express API backed by Cloud SQL PostgreSQL (Drizzle ORM) and Firebase Authentication, loading the exact trained `ml/model_artifacts.json` model.
- **Frontend**: Responsive React + TypeScript + Tailwind CSS v4 (navy, white, purple dual-theme) with Recharts analytics visualizations.

## 12. Testing and Evaluation
Trained model evaluated strictly on 1,114 hold-out test messages never seen during fitting:
- **True Negatives (TN)**: 964
- **False Positives (FP)**: 1
- **False Negatives (FN)**: 13
- **True Positives (TP)**: 136

## 13. Results
| Metric | Measured Value |
| --- | --- |
| Test Accuracy | 98.74% |
| Precision | 99.27% |
| Recall | 91.28% |
| F1-Score | 95.10% |
| Specificity | 99.90% |
| ROC-AUC | 0.9921 |
| 5-Fold CV Mean Accuracy | 98.53% |
| 5-Fold CV Mean F1-Score | 94.26% |

Node/TypeScript inference in `src/lib/classifier.ts` was verified for mathematical parity against Python `ml/predict.py` on identical test inputs (matching probabilities and top indicator weights to 4 decimal places).

## 14. Advantages and Limitations
**Advantages**: Fast inference (sub-millisecond per message), tiny artifact footprint (~199 KB), full word-level interpretability, extremely low false positive rate (1 / 965 legitimate messages), reproducible dataset and split.

**Limitations**: The UCI SMS Spam Collection consists primarily of short English SMS messages; long HTML emails, non-English messages, and adversarial homoglyph attacks may reduce recall compared to domain-specific email corpora.

## 15. Future Enhancements
- Expand training corpora with Enron/SpamAssassin email headers and HTML body features.
- Add URL reputation lookup and SPF/DKIM/DMARC header inspection.
- Introduce calibrated ensemble comparison (Linear SVM, Logistic Regression, Complement Naive Bayes).
- Support bulk CSV batch scanning and analyst feedback loops for active retraining.

## 16. Conclusion
SpamShield AI demonstrates a complete, verifiable AI/ML cybersecurity web application—bridging genuine NLP training on the UCI SMS Spam Collection, explainable inference, authenticated PostgreSQL persistence, and a clear dual-theme analytics workspace suitable for academic demonstration and practical extension.
