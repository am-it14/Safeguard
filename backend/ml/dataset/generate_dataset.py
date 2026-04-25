"""
Generates a synthetic fake vs real social media profile dataset.
Run once: python generate_dataset.py
"""
import numpy as np
import pandas as pd

np.random.seed(42)
N = 5000


def generate_real(n):
    return pd.DataFrame({
        "followers": np.random.randint(10, 50000, n),
        "following": np.random.randint(10, 5000, n),
        "posts": np.random.randint(0, 2000, n),
        "account_age_days": np.random.randint(10, 3650, n),
        "bio_length": np.random.randint(0, 150, n),
        "has_profile_pic": np.random.choice([0, 1], n, p=[0.1, 0.9]),
        "is_verified": np.random.choice([0, 1], n, p=[0.95, 0.05]),
        "avg_likes_per_post": np.random.uniform(0, 5000, n),
        "avg_comments_per_post": np.random.uniform(0, 500, n),
        "external_url": np.random.choice([0, 1], n, p=[0.6, 0.4]),
        "username_digit_ratio": np.random.uniform(0, 0.4, n),
        "label": np.zeros(n, dtype=int),  # 0 = real
    })


def generate_fake(n):
    return pd.DataFrame({
        "followers": np.random.randint(0, 5000, n),
        "following": np.random.randint(100, 7500, n),
        "posts": np.random.randint(0, 50, n),
        "account_age_days": np.random.randint(1, 300, n),
        "bio_length": np.random.randint(0, 50, n),
        "has_profile_pic": np.random.choice([0, 1], n, p=[0.5, 0.5]),
        "is_verified": np.random.choice([0, 1], n, p=[0.99, 0.01]),
        "avg_likes_per_post": np.random.uniform(0, 100, n),
        "avg_comments_per_post": np.random.uniform(0, 10, n),
        "external_url": np.random.choice([0, 1], n, p=[0.7, 0.3]),
        "username_digit_ratio": np.random.uniform(0.1, 1.0, n),
        "label": np.ones(n, dtype=int),  # 1 = fake
    })


if __name__ == "__main__":
    half = N // 2
    real = generate_real(half)
    fake = generate_fake(half)
    df = pd.concat([real, fake], ignore_index=True).sample(frac=1, random_state=42)
    df.to_csv("fake_profiles.csv", index=False)
    print(f"Generated {len(df)} rows -> fake_profiles.csv")
    print(df["label"].value_counts())
