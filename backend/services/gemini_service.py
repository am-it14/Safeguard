"""
Google Gemini integration using the new google-genai SDK.
"""
import os
import json
from typing import Dict, Any

try:
    from google import genai
    from google.genai import types
    _SDK = "new"
except ImportError:
    import google.generativeai as genai_legacy
    _SDK = "legacy"

_client = None


def _get_client():
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("GEMINI_API_KEY not set in environment")
        if _SDK == "new":
            _client = genai.Client(api_key=api_key)
        else:
            genai_legacy.configure(api_key=api_key)
            _client = genai_legacy.GenerativeModel("gemini-2.5-flash")
    return _client


def _generate(prompt: str) -> str:
    client = _get_client()
    if _SDK == "new":
        response = client.models.generate_content(
            model="gemini-2.0-flash",
            contents=prompt,
        )
        return response.text
    else:
        response = client.generate_content(prompt)
        return response.text


def _parse_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        parts = text.split("```")
        text = parts[1] if len(parts) > 1 else text
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text.strip())


def analyze_profile_context(
    profile: Dict[str, Any],
    risk_score: float,
    risk_factors: list,
    is_fake: bool,
) -> Dict[str, Any]:
    verdict = "LIKELY FAKE" if is_fake else "LIKELY REAL"
    factors_text = "\n".join(f"- {f}" for f in risk_factors)

    prompt = f"""You are a cybersecurity expert specializing in social media fraud detection.

A machine learning model analyzed a social media profile and returned:
- Risk Score: {risk_score}/100 ({verdict})
- Followers: {profile.get('followers')}
- Following: {profile.get('following')}
- Posts: {profile.get('posts')}
- Account Age: {profile.get('account_age_days')} days
- Has Profile Picture: {bool(profile.get('has_profile_pic'))}
- Bio Length: {profile.get('bio_length')} characters
- Username Digit Ratio: {profile.get('username_digit_ratio', 0):.2f}
- Avg Likes/Post: {profile.get('avg_likes_per_post')}
- Avg Comments/Post: {profile.get('avg_comments_per_post')}

Key risk indicators:
{factors_text}

Provide a threat analysis in this JSON format:
{{
  "verdict": "FAKE" or "REAL" or "SUSPICIOUS",
  "summary": "One clear sentence verdict",
  "threat_level": "CRITICAL" or "HIGH" or "MEDIUM" or "LOW",
  "explanation": "2-3 sentences explaining why",
  "recommended_action": "What the user should do",
  "scam_type": "Type of scam if fake (e.g. Romance Scam, Investment Fraud) or null if real"
}}

Respond ONLY with the JSON. No markdown wrapper."""

    try:
        text = _generate(prompt)
        return _parse_json(text)
    except Exception as e:
        return {
            "verdict": "SUSPICIOUS" if is_fake else "REAL",
            "summary": f"Risk score: {risk_score}/100",
            "threat_level": "HIGH" if risk_score > 70 else "MEDIUM",
            "explanation": f"ML model flagged this profile with {risk_score:.0f}/100 risk score. Gemini analysis error: {str(e)[:100]}",
            "recommended_action": "Proceed with caution",
            "scam_type": None,
        }


def summarize_evidence(audio_description: str, trigger_type: str) -> Dict[str, Any]:
    prompt = f"""You are a digital forensics AI assistant.

A SafeGuard AI recording was automatically triggered because: {trigger_type}
Audio content: {audio_description}

Generate a forensic evidence summary in this JSON format:
{{
  "incident_type": "Description of what likely happened",
  "severity": "CRITICAL" or "HIGH" or "MEDIUM" or "LOW",
  "summary": "2-3 sentence factual summary for legal/forensic purposes",
  "recommended_next_steps": ["step1", "step2", "step3"],
  "timestamp_note": "Evidence was automatically collected and secured"
}}

Respond ONLY with JSON."""

    try:
        text = _generate(prompt)
        return _parse_json(text)
    except Exception:
        return {
            "incident_type": "Emergency recording",
            "severity": "HIGH",
            "summary": f"Automatic evidence collection triggered by: {trigger_type}. Audio recording secured.",
            "recommended_next_steps": [
                "Contact emergency services if needed",
                "Share evidence link with authorities",
                "Keep the evidence URL secure",
            ],
            "timestamp_note": "Evidence was automatically collected and secured",
        }
