"""
Fake profile ML inference module — powered by the PyTorch neural network.

This is the integration layer between the backend routers and the new
FakeProfileClassifier (ml/model.py + ml/predictor.py + ml/trainer.py).

Response shape (backward-compatible with existing router):
    {
        risk_score: float (0-100),
        is_fake: bool,
        confidence: float (0-1),
        risk_factors: list[str],
        feature_importances: dict[str, float],
    }
"""
import os
from typing import Dict, Any

from ml.predictor import Predictor, FEATURE_COLUMNS
from ml.trainer import Trainer, MODEL_PATH, SCALER_PATH, CSV_PATH

# ── Singleton predictor cache ─────────────────────────────────────────────────
_predictor: Predictor | None = None


def _load_model() -> Predictor:
    """Load or train the PyTorch model and cache it."""
    global _predictor

    if _predictor is not None:
        return _predictor

    if os.path.exists(MODEL_PATH) and os.path.exists(SCALER_PATH):
        print("[ML] Loading pre-trained PyTorch model…")
        _predictor = Predictor.load(MODEL_PATH, SCALER_PATH)
        print("[ML] Model loaded successfully.")
    else:
        # No saved model — train from scratch on the CSV
        if not os.path.exists(CSV_PATH):
            raise FileNotFoundError(
                f"Training CSV not found at {CSV_PATH}. "
                "Please ensure fake_profiles.csv is present in backend/ml/."
            )
        print("[ML] No saved model found. Training from scratch…")
        trainer = Trainer(data_path=CSV_PATH)
        _metrics, _predictor = trainer.run()
        _predictor.save(MODEL_PATH, SCALER_PATH)
        print("[ML] Training complete. Model saved.")

    return _predictor


def predict_fake_profile(profile: Dict[str, Any]) -> Dict[str, Any]:
    """
    Runs inference with the PyTorch neural network.

    Returns a dict that matches the shape expected by routers/profile.py:
        risk_score          float  0–100
        is_fake             bool
        confidence          float  0–1
        risk_factors        list[str]
        feature_importances dict[str, float]  (approximate, based on profile values)
    """
    predictor = _load_model()
    prob, label = predictor.predict_one(profile)

    risk_score = round(prob * 100, 1)
    is_fake    = bool(label)

    risk_factors = _explain_factors(profile, prob)

    # The PyTorch model has no tree-based feature importances, so we expose
    # normalised absolute input values as a proxy importance signal.
    feature_importances = _proxy_importances(profile)

    return {
        "risk_score":          risk_score,
        "is_fake":             is_fake,
        "confidence":          round(float(prob), 4),
        "risk_factors":        risk_factors,
        "feature_importances": feature_importances,
    }


# ── Helpers ────────────────────────────────────────────────────────────────────

def _explain_factors(profile: Dict[str, Any], prob: float) -> list[str]:
    """Generate human-readable risk explanations."""
    explanations = []

    followers = profile.get("followers", 0)
    following = profile.get("following", 0)
    ratio = followers / (following + 1)
    if ratio < 0.1 and following > 500:
        explanations.append(
            f"Follows {following} accounts but has only {followers} followers — a classic bot pattern"
        )

    age = profile.get("account_age_days", 999)
    if age < 60:
        explanations.append(f"Account is only {age} days old")

    if not profile.get("has_profile_pic"):
        explanations.append("No profile picture set")

    bio = profile.get("bio_length", 99)
    if bio < 10:
        explanations.append("Bio is extremely short or empty")

    digit_ratio = profile.get("username_digit_ratio", 0)
    if digit_ratio > 0.3:
        explanations.append(
            f"Username contains a high proportion of digits ({digit_ratio:.0%})"
        )

    posts = profile.get("posts", 0)
    freq  = posts / (age + 1)
    if freq < 0.01:
        explanations.append(f"Very low post frequency ({freq:.3f} posts/day)")

    likes    = profile.get("avg_likes_per_post", 0)
    comments = profile.get("avg_comments_per_post", 0)
    eng = (likes + comments) / (followers + 1)
    if followers > 1000 and eng < 0.001:
        explanations.append("Engagement rate is near zero for follower count")

    if not explanations:
        explanations.append("Multiple weak signals collectively indicate suspicious activity")

    return explanations[:3]


def _proxy_importances(profile: Dict[str, Any]) -> Dict[str, float]:
    """
    Return a proxy feature-importance dict derived from normalised input magnitudes.
    This gives the frontend a real bar chart even without a tree-based model.
    """
    raw = {col: float(profile.get(col, 0)) for col in FEATURE_COLUMNS}

    # Add engineered features the frontend chart knows about
    followers = raw["followers"]
    following = raw["following"]
    posts     = raw["posts"]
    age       = raw["account_age_days"]

    raw["follower_following_ratio"] = followers / (following + 1)
    raw["post_frequency"]           = posts / (age + 1)
    raw["engagement_rate"]          = (
        raw["avg_likes_per_post"] + raw["avg_comments_per_post"]
    ) / (followers + 1)

    total = sum(abs(v) for v in raw.values()) or 1.0
    return {k: round(abs(v) / total, 4) for k, v in raw.items()}
