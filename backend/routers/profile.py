"""
Profile analysis router.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from ml.fake_profile_model import predict_fake_profile
from services.gemini_service import analyze_profile_context

router = APIRouter(prefix="/api", tags=["profile"])


class ProfileInput(BaseModel):
    followers: int = Field(..., ge=0, description="Number of followers")
    following: int = Field(..., ge=0, description="Number of accounts following")
    posts: int = Field(..., ge=0, description="Number of posts")
    account_age_days: int = Field(..., ge=0, description="Account age in days")
    bio_length: int = Field(..., ge=0, description="Character count of bio")
    has_profile_pic: int = Field(..., ge=0, le=1, description="1 if has photo, 0 if none")
    is_verified: int = Field(0, ge=0, le=1, description="1 if verified")
    avg_likes_per_post: float = Field(..., ge=0)
    avg_comments_per_post: float = Field(..., ge=0)
    external_url: int = Field(0, ge=0, le=1, description="1 if has external URL")
    username_digit_ratio: float = Field(..., ge=0, le=1, description="Fraction of digits in username")


@router.post("/analyze-profile")
async def analyze_profile(profile: ProfileInput):
    profile_dict = profile.model_dump()

    # ML inference
    ml_result = predict_fake_profile(profile_dict)

    # Gemini analysis
    gemini_result = None
    try:
        gemini_result = analyze_profile_context(
            profile=profile_dict,
            risk_score=ml_result["risk_score"],
            risk_factors=ml_result["risk_factors"],
            is_fake=ml_result["is_fake"],
        )
    except Exception as e:
        gemini_result = {"error": str(e), "note": "Gemini analysis unavailable — ML result shown"}

    return {
        "ml_analysis": ml_result,
        "gemini_analysis": gemini_result,
        "profile": profile_dict,
    }


@router.get("/profile/health")
async def profile_health():
    try:
        from ml.fake_profile_model import _load_model
        _load_model()
        return {"status": "ok", "model": "loaded"}
    except FileNotFoundError as e:
        raise HTTPException(503, str(e))
