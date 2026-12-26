"""FastAPI backend for SpamShield AI (standalone Python + Supabase deployment)."""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Literal, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "ml"))

from header_analysis import analyze_email_headers  # noqa: E402
from phishing import analyze_phishing_risk  # noqa: E402
from predict import SpamClassifier  # noqa: E402

try:
    from supabase import Client, create_client  # type: ignore
except ImportError:
    Client = None  # type: ignore
    create_client = None  # type: ignore

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app = FastAPI(
    title="SpamShield AI API",
    description="Real TF-IDF + Multinomial Naive Bayes email and SMS spam detection service.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

classifier = SpamClassifier(ROOT_DIR / "ml" / "model_artifacts.json")


def get_supabase_admin() -> Client:
    if not create_client or not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase credentials are not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)


def verify_user(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer token.",
        )
    token = authorization[len("Bearer "):].strip()
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Empty token.")
    sb = get_supabase_admin()
    try:
        user_resp = sb.auth.get_user(token)
        if not user_resp or not user_resp.user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session.")
        return user_resp.user.id
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token verification failed.") from exc


class PredictRequest(BaseModel):
    subject: str = Field(default="", max_length=240)
    message: str = Field(..., min_length=3, max_length=10000)
    source_type: Literal["email", "sms"] = "email"
    headers: str = Field(default="", max_length=32000)


class PhishingRequest(BaseModel):
    subject: str = Field(default="", max_length=240)
    message: str = Field(..., min_length=1, max_length=10000)


class HeaderAnalysisRequest(BaseModel):
    headers: str = Field(..., min_length=3, max_length=32000)


class IndicatorOut(BaseModel):
    term: str
    weight: float
    direction: Literal["spam", "legitimate"]
    count: int


class PredictResponse(BaseModel):
    id: Optional[str] = None
    classification: Literal["SPAM", "NOT SPAM"]
    confidence_score: float
    spam_probability: float
    ham_probability: float
    indicators: List[IndicatorOut]
    explainability: Optional[dict] = None
    phishing: Optional[dict] = None
    header_analysis: Optional[dict] = None
    analyzed_at: str


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "SpamShield AI",
        "algorithm": "TF-IDF + Multinomial Naive Bayes",
        "model_loaded": True,
        "dataset": "UCI SMS Spam Collection",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest, user_id: str = Depends(verify_user)):
    result = classifier.predict(payload.message, payload.subject)
    phishing = analyze_phishing_risk(payload.message, payload.subject)
    raw_headers = (payload.headers or "").strip()
    header_result = analyze_email_headers(raw_headers) if raw_headers else None
    analyzed_at = datetime.now(timezone.utc).isoformat()
    sb = get_supabase_admin()
    insert_resp = (
        sb.table("detection_history")
        .insert({
            "user_id": user_id,
            "subject": payload.subject.strip(),
            "message": payload.message.strip(),
            "source_type": payload.source_type,
            "classification": result["classification"],
            "confidence_score": result["confidence_score"],
            "spam_probability": result["spam_probability"],
            "indicators": result["top_contributors"],
        })
        .execute()
    )
    row_id = insert_resp.data[0]["id"] if insert_resp.data else None
    return PredictResponse(
        id=str(row_id) if row_id else None,
        classification=result["classification"],
        confidence_score=result["confidence_score"],
        spam_probability=result["spam_probability"],
        ham_probability=result["ham_probability"],
        indicators=result["indicators"],
        explainability=result.get("explainability"),
        phishing=phishing,
        header_analysis=header_result,
        analyzed_at=analyzed_at,
    )


@app.post("/analyze/phishing")
def analyze_phishing(payload: PhishingRequest):
    return analyze_phishing_risk(payload.message, payload.subject)


@app.post("/analyze/headers")
def analyze_headers(payload: HeaderAnalysisRequest):
    return analyze_email_headers(payload.headers)


@app.get("/history")
def get_history(
    classification: Optional[Literal["SPAM", "NOT SPAM"]] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=250),
    user_id: str = Depends(verify_user),
):
    sb = get_supabase_admin()
    query = (
        sb.table("detection_history")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
    )
    if classification:
        query = query.eq("classification", classification)
    resp = query.execute()
    return {"items": resp.data or [], "total": len(resp.data or [])}


@app.get("/analytics")
def get_analytics(user_id: str = Depends(verify_user)):
    sb = get_supabase_admin()
    resp = (
        sb.table("detection_history")
        .select("classification, confidence_score, created_at")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    rows = resp.data or []
    total = len(rows)
    spam_count = sum(1 for r in rows if r["classification"] == "SPAM")
    legit_count = total - spam_count
    spam_pct = round((spam_count / total) * 100, 1) if total else 0.0
    return {
        "total_analyzed": total,
        "spam_detected": spam_count,
        "legitimate_messages": legit_count,
        "spam_percentage": spam_pct,
        "distribution": [
            {"name": "Spam", "value": spam_count},
            {"name": "Legitimate", "value": legit_count},
        ],
    }


@app.delete("/history/{record_id}")
def delete_history(record_id: str, user_id: str = Depends(verify_user)):
    sb = get_supabase_admin()
    resp = (
        sb.table("detection_history")
        .delete()
        .eq("id", record_id)
        .eq("user_id", user_id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    return {"deleted": True, "id": record_id}
