"""Predictor — wraps a trained model + scaler for inference and persistence."""

import torch
import numpy as np
import pickle
import os
from typing import Dict, List, Tuple

from ml.model import FakeProfileClassifier

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# Canonical feature order (must match training CSV column order, minus 'label')
FEATURE_COLUMNS = [
    "followers", "following", "posts", "account_age_days", "bio_length",
    "has_profile_pic", "is_verified", "avg_likes_per_post",
    "avg_comments_per_post", "external_url", "username_digit_ratio",
]


class Predictor:
    def __init__(self, model: FakeProfileClassifier, scaler, hidden_dims, dropout, input_dim):
        self.model       = model
        self.scaler      = scaler
        self.hidden_dims = hidden_dims
        self.dropout     = dropout
        self.input_dim   = input_dim
        self.model.eval()

    # ── Inference ────────────────────────────────────────────────────────────
    def predict_one(self, profile: Dict) -> Tuple[float, int]:
        probs = self._infer([profile])
        prob  = float(probs[0])
        return prob, int(prob >= 0.5)

    def predict_batch(self, profiles: List[Dict]) -> List[Dict]:
        probs = self._infer(profiles)
        return [
            {"fake_probability": float(p), "is_fake": bool(p >= 0.5)}
            for p in probs
        ]

    # ── Persistence ──────────────────────────────────────────────────────────
    def save(self, model_path: str, scaler_path: str):
        torch.save(
            {
                "state_dict": self.model.state_dict(),
                "hidden_dims": self.hidden_dims,
                "dropout":     self.dropout,
                "input_dim":   self.input_dim,
            },
            model_path,
        )
        with open(scaler_path, "wb") as f:
            pickle.dump(self.scaler, f)
        print(f"Model saved to {model_path}, scaler to {scaler_path}")

    @classmethod
    def load(cls, model_path: str, scaler_path: str) -> "Predictor":
        checkpoint  = torch.load(model_path, map_location=DEVICE, weights_only=False)
        hidden_dims = checkpoint["hidden_dims"]
        dropout     = checkpoint["dropout"]
        input_dim   = checkpoint["input_dim"]

        model = FakeProfileClassifier(input_dim, hidden_dims, dropout).to(DEVICE)
        model.load_state_dict(checkpoint["state_dict"])
        model.eval()

        with open(scaler_path, "rb") as f:
            scaler = pickle.load(f)

        return cls(model=model, scaler=scaler, hidden_dims=hidden_dims,
                   dropout=dropout, input_dim=input_dim)

    # ── Helpers ──────────────────────────────────────────────────────────────
    def _infer(self, profiles: List[Dict]) -> np.ndarray:
        X = np.array(
            [[p[col] for col in FEATURE_COLUMNS] for p in profiles],
            dtype=np.float32,
        )
        X = self.scaler.transform(X)
        tensor = torch.tensor(X, dtype=torch.float32).to(DEVICE)
        with torch.no_grad():
            logits = self.model(tensor)
            probs  = torch.sigmoid(logits).cpu().numpy().flatten()
        return probs
