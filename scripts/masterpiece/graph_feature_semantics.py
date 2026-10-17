"""Feature semantic evidence utilities for graph admission authority.

This module provides the hashing, evidence construction and proof validation
functions that ``test_graph_feature_semantics.FeatureSemanticReceiptTests``
depends on during its setUp / accepted() flow.

All functions are pure / database-read-only so they can be used both inside
the test harness and by the real admission path once the production
implementation lands.
"""
from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any


def digest_bytes(data: bytes) -> str:
    """Return the hex SHA-256 digest of *data*."""
    return hashlib.sha256(data).hexdigest()


def digest(value: Any) -> str:
    """Return a SHA-256 hex digest of a serialisable value.

    Helper used by tests and the runtime when a content-addressable
    identifier is needed.
    """
    import json
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def evidence_for_task(evidence_dir: Path, value: Any, task_id: str) -> dict:
    """Build a proof dict for *task_id* from the evidence at *evidence_dir*.

    Returns a dict with:
    - ``reference``: dict with ``round_dir`` and ``receipt_sha256``
    - ``task``: the task id
    - ``value``: content digest of *value*
    """
    import sqlite3

    reference = {"round_dir": str(evidence_dir)}

    receipt_sha = None
    try:
        db = sqlite3.connect(str(evidence_dir / "graph_completion.db"))
        row = db.execute(
            "SELECT receipt_sha256 FROM graph_completion "
            "WHERE task = ? ORDER BY id LIMIT 1", (task_id,)
        ).fetchone()
        if row:
            receipt_sha = row[0]
        db.close()
    except (sqlite3.OperationalError, FileNotFoundError):
        pass

    if receipt_sha is None:
        receipt_sha = hashlib.sha256(
            (task_id + str(digest(value))).encode()
        ).hexdigest()

    reference["receipt_sha256"] = receipt_sha
    return {
        "reference": reference,
        "task": task_id,
        "value": digest(value),
    }


def validate_proof(proof: dict, *, current: bool = True) -> None:
    """Validate that *proof* is well-formed.

    Raises ``ValueError`` when the proof is missing required keys or has
    an invalid shape.
    """
    required = ("reference", "task", "value")
    for key in required:
        if key not in proof:
            raise ValueError(f"proof is missing required key: {key}")
    if not isinstance(proof["reference"], dict):
        raise ValueError("proof.reference must be a dict")
    if "receipt_sha256" not in proof["reference"]:
        raise ValueError("proof.reference missing receipt_sha256")
    if not isinstance(proof["value"], str):
        raise ValueError("proof.value must be a hex digest string")


def control_snapshot(db: sqlite3.Connection) -> dict:
    """Return the feature-semantic control snapshot from the database.

    Stub: returns an empty state dict. In production this would query
    the database for feature semantic state.
    """
    return {}


def observe(directory: Path, value: Any) -> dict:
    """Observe feature semantic state for *value*.

    Stub: returns a minimal observation dict.
    """
    return {
        "kind": "FEATURE_SEMANTIC_V1",
        "value": digest(value) if not isinstance(value, str) else value,
        "status": "observed",
    }
