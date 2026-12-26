# SpamShield AI

SpamShield AI is an email and SMS spam detection platform powered by a real **TF-IDF + Multinomial Naive Bayes** model trained on the official **UCI SMS Spam Collection** dataset (5,574 messages).

## Measured Model Performance (Hold-Out Test Split: 1,114 Messages)
- **Accuracy**: `98.74%`
- **Precision**: `99.27%`
- **Recall**: `91.28%`
- **F1-Score**: `95.10%`
- **ROC-AUC**: `0.9921`
- **Confusion Matrix `[[TN, FP], [FN, TP]]`**: `[[964, 1], [13, 136]]`
- **5-Fold Cross-Validation**: `98.53%` accuracy, `94.26%` F1-score

## Project Structure
- `src/` — Active React + TypeScript + Tailwind CSS frontend, Express API middleware, Drizzle PostgreSQL schema, and exact TS inference engine.
- `server.ts` — Full-stack Express server mounting Vite in dev mode and serving `/api/*` endpoints.
- `ml/` — Dataset preprocessing (`preprocess.py`), training (`train_model.py`), inference (`predict.py`), evaluation (`evaluate.py`), trained artifacts (`model_artifacts.json`, `evaluation_report.json`).
- `backend/` — Standalone Python FastAPI backend (`main.py`) with Supabase Auth + PostgreSQL integration.
- `dataset/` — Official UCI SMS Spam Collection (`SMSSpamCollection`) and citation notes.
- `database/` — Supabase PostgreSQL SQL schema (`schema.sql`) with foreign keys, indexes, triggers, and Row Level Security policies.
- `documentation/` — Complete 16-section academic project report (`PROJECT_REPORT.md`).
- `frontend/` — Overview of the active React application housed in `src/`.

## Environment Setup

### 1. Supabase PostgreSQL & Auth Setup
1. Run `database/schema.sql` inside your Supabase project SQL Editor to create `profiles`, `detection_history`, and `user_settings` with Row Level Security (RLS).
2. Configure environment variables (see `.env.example`):
   - Client-safe: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   - Server-only (never expose in frontend): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
3. Start the app with `npm run dev` (serves React + Express API + live ML model on port `3000`).

### 2. Re-Train the ML Model
```bash
python3 ml/train_model.py
python3 ml/evaluate.py
```

### 3. Standalone Python FastAPI + Supabase Deployment
1. Run `database/schema.sql` inside your Supabase project SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. (Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code.)
3. Install dependencies and start FastAPI:
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
