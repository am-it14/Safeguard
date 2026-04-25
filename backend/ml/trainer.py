"""Training pipeline — encapsulates data loading, training loop, and evaluation."""

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")           # non-interactive backend for server use
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    roc_curve, auc, confusion_matrix,
    classification_report, precision_recall_curve,
)
from typing import List, Tuple
import os

from ml.model import FakeProfileClassifier
from ml.predictor import Predictor

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

ML_DIR = os.path.dirname(__file__)
MODEL_PATH  = os.path.join(ML_DIR, "saved_model.pt")
SCALER_PATH = os.path.join(ML_DIR, "saved_scaler.pkl")
CSV_PATH    = os.path.join(ML_DIR, "fake_profiles.csv")


class TrainMetrics:
    """Simple dataclass-like container for training metrics."""
    def __init__(self, val_accuracy, val_loss, roc_auc, pr_auc, classification_report_str):
        self.val_accuracy = val_accuracy
        self.val_loss = val_loss
        self.roc_auc = roc_auc
        self.pr_auc = pr_auc
        self.classification_report = classification_report_str


class Trainer:
    def __init__(
        self,
        data_path: str = CSV_PATH,
        hidden_dims: List[int] = None,
        dropout: float = 0.3,
        epochs: int = 50,
        lr: float = 1e-3,
        batch_size: int = 64,
        random_seed: int = 42,
    ):
        self.data_path   = data_path
        self.hidden_dims = hidden_dims or [64, 32, 16]
        self.dropout     = dropout
        self.epochs      = epochs
        self.lr          = lr
        self.batch_size  = batch_size
        self.random_seed = random_seed

        torch.manual_seed(random_seed)
        np.random.seed(random_seed)

        # populated by run()
        self._history: dict = {}
        self._eval_data: dict = {}

    # ── Public ──────────────────────────────────────────────────────────────
    def run(self) -> Tuple[TrainMetrics, Predictor]:
        train_loader, test_loader, scaler, input_dim = self._load_data()

        model     = FakeProfileClassifier(input_dim, self.hidden_dims, self.dropout).to(DEVICE)
        criterion = nn.BCEWithLogitsLoss()
        optimizer = torch.optim.Adam(model.parameters(), lr=self.lr)
        scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
            optimizer, patience=5, factor=0.5
        )

        history = {"train_loss": [], "val_loss": [], "train_acc": [], "val_acc": []}

        for epoch in range(1, self.epochs + 1):
            t_loss, t_acc = self._train_epoch(model, train_loader, criterion, optimizer)
            v_loss, v_acc, _, _ = self._evaluate(model, test_loader, criterion)
            scheduler.step(v_loss)

            history["train_loss"].append(t_loss)
            history["val_loss"].append(v_loss)
            history["train_acc"].append(t_acc)
            history["val_acc"].append(v_acc)

            if epoch % 10 == 0:
                print(
                    f"Epoch {epoch:3d}/{self.epochs} | "
                    f"Train Loss: {t_loss:.4f} Acc: {t_acc:.4f} | "
                    f"Val Loss: {v_loss:.4f} Acc: {v_acc:.4f}"
                )

        # Final evaluation
        _, _, probs, labels = self._evaluate(model, test_loader, criterion)
        probs  = probs.flatten()
        labels = labels.flatten()
        preds  = (probs >= 0.5).astype(int)

        fpr, tpr, _ = roc_curve(labels, probs)
        roc_auc     = auc(fpr, tpr)
        precision, recall, _ = precision_recall_curve(labels, probs)
        pr_auc = auc(recall, precision)
        clf_report = classification_report(labels, preds, target_names=["Real", "Fake"])
        print("\nClassification Report:\n", clf_report)

        self._history   = history
        self._eval_data = dict(labels=labels, probs=probs, preds=preds,
                               fpr=fpr, tpr=tpr, roc_auc=roc_auc,
                               precision=precision, recall=recall, pr_auc=pr_auc)

        metrics = TrainMetrics(
            val_accuracy=history["val_acc"][-1],
            val_loss=history["val_loss"][-1],
            roc_auc=float(roc_auc),
            pr_auc=float(pr_auc),
            classification_report_str=clf_report,
        )

        predictor = Predictor(model=model, scaler=scaler, hidden_dims=self.hidden_dims,
                              dropout=self.dropout, input_dim=input_dim)
        return metrics, predictor

    def save_plot(self, path: str = "training_dashboard.png"):
        """Render and save the 6-panel training dashboard."""
        if not self._history:
            raise RuntimeError("Call run() before save_plot().")

        h  = self._history
        ed = self._eval_data
        epochs_range = range(1, self.epochs + 1)

        fig, axes = plt.subplots(2, 3, figsize=(18, 10))
        fig.suptitle("Fake Profile Classifier — Training Dashboard", fontsize=16, fontweight="bold")

        ax = axes[0, 0]
        ax.plot(epochs_range, h["train_loss"], label="Train Loss", color="#2563eb")
        ax.plot(epochs_range, h["val_loss"],   label="Val Loss",   color="#dc2626", linestyle="--")
        ax.set_title("Loss Curve"); ax.set_xlabel("Epoch"); ax.set_ylabel("BCE Loss")
        ax.legend(); ax.grid(alpha=0.3)

        ax = axes[0, 1]
        ax.plot(epochs_range, h["train_acc"], label="Train Acc", color="#16a34a")
        ax.plot(epochs_range, h["val_acc"],   label="Val Acc",   color="#d97706", linestyle="--")
        ax.set_title("Accuracy Curve"); ax.set_xlabel("Epoch"); ax.set_ylabel("Accuracy")
        ax.legend(); ax.grid(alpha=0.3)

        ax = axes[0, 2]
        ax.plot(ed["fpr"], ed["tpr"], color="#7c3aed", lw=2, label=f"AUC = {ed['roc_auc']:.4f}")
        ax.plot([0, 1], [0, 1], "k--", lw=1)
        ax.set_title("ROC Curve"); ax.set_xlabel("False Positive Rate"); ax.set_ylabel("True Positive Rate")
        ax.legend(); ax.grid(alpha=0.3)

        ax = axes[1, 0]
        ax.plot(ed["recall"], ed["precision"], color="#0891b2", lw=2, label=f"PR-AUC = {ed['pr_auc']:.4f}")
        ax.set_title("Precision-Recall Curve"); ax.set_xlabel("Recall"); ax.set_ylabel("Precision")
        ax.legend(); ax.grid(alpha=0.3)

        cm = confusion_matrix(ed["labels"], ed["preds"])
        ax = axes[1, 1]
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", ax=ax,
                    xticklabels=["Real", "Fake"], yticklabels=["Real", "Fake"])
        ax.set_title("Confusion Matrix"); ax.set_xlabel("Predicted"); ax.set_ylabel("Actual")

        ax = axes[1, 2]
        ax.hist(ed["probs"][ed["labels"] == 0], bins=40, alpha=0.6, color="#2563eb", label="Real (0)")
        ax.hist(ed["probs"][ed["labels"] == 1], bins=40, alpha=0.6, color="#dc2626", label="Fake (1)")
        ax.axvline(0.5, color="black", linestyle="--", lw=1.5, label="Threshold = 0.5")
        ax.set_title("Predicted Probability Distribution")
        ax.set_xlabel("P(Fake)"); ax.set_ylabel("Count")
        ax.legend(); ax.grid(alpha=0.3)

        plt.tight_layout()
        plt.savefig(path, dpi=150, bbox_inches="tight")
        plt.close(fig)
        print(f"Plot saved to {path}")

    # ── Private ─────────────────────────────────────────────────────────────
    def _load_data(self):
        df = pd.read_csv(self.data_path)
        X  = df.drop(columns=["label"]).values.astype(np.float32)
        y  = df["label"].values.astype(np.float32)

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=self.random_seed, stratify=y
        )

        scaler  = StandardScaler()
        X_train = scaler.fit_transform(X_train)
        X_test  = scaler.transform(X_test)

        def make_loader(X, y, shuffle):
            ds = TensorDataset(
                torch.tensor(X, dtype=torch.float32),
                torch.tensor(y, dtype=torch.float32).unsqueeze(1),
            )
            return DataLoader(ds, batch_size=self.batch_size, shuffle=shuffle)

        return (
            make_loader(X_train, y_train, shuffle=True),
            make_loader(X_test,  y_test,  shuffle=False),
            scaler,
            X_train.shape[1],
        )

    @staticmethod
    def _train_epoch(model, loader, criterion, optimizer):
        model.train()
        total_loss, correct, total = 0.0, 0, 0
        for X_b, y_b in loader:
            X_b, y_b = X_b.to(DEVICE), y_b.to(DEVICE)
            optimizer.zero_grad()
            logits = model(X_b)
            loss   = criterion(logits, y_b)
            loss.backward()
            optimizer.step()
            probs  = torch.sigmoid(logits)
            preds  = (probs >= 0.5).float()
            total_loss += loss.item() * len(y_b)
            correct    += (preds == y_b).sum().item()
            total      += len(y_b)
        return total_loss / total, correct / total

    @staticmethod
    def _evaluate(model, loader, criterion):
        model.eval()
        total_loss, correct, total = 0.0, 0, 0
        all_probs, all_labels = [], []
        with torch.no_grad():
            for X_b, y_b in loader:
                X_b, y_b = X_b.to(DEVICE), y_b.to(DEVICE)
                logits = model(X_b)
                loss   = criterion(logits, y_b)
                probs  = torch.sigmoid(logits)
                preds  = (probs >= 0.5).float()
                total_loss += loss.item() * len(y_b)
                correct    += (preds == y_b).sum().item()
                total      += len(y_b)
                all_probs.append(probs.cpu().numpy())
                all_labels.append(y_b.cpu().numpy())
        return (
            total_loss / total,
            correct / total,
            np.vstack(all_probs),
            np.vstack(all_labels),
        )
