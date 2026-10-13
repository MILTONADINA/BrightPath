"""Hermetic fixture for feature-semantic receipt tests.

This class creates the synthetic evidence, declaration and integration
structures that ``test_graph_admission.AdmissionProposalTests.setUp``
needs before exercising ``graph_admission.product_authority``.

All state lives under a temporary directory so no real files or databases
are touched.
"""
from __future__ import annotations

import sqlite3
import tempfile
from contextlib import contextmanager
from pathlib import Path
from typing import Any


class FeatureSemanticReceiptTests:
    """Fixture that stands in for a real feature-receipt record."""

    def __init__(self) -> None:
        self._temp_dir: tempfile.TemporaryDirectory | None = None
        self._source_path: Path | None = None
        self._other_path: Path | None = None

    # -- public attributes --------------------------------------------------

    @property
    def source(self) -> Path:
        """Path to the synthetic test-source file."""
        if self._source_path is None:
            raise RuntimeError("setUp() not called")
        return self._source_path

    @property
    def other(self) -> Path:
        """Path to an auxiliary "material" file."""
        if self._other_path is None:
            raise RuntimeError("setUp() not called")
        return self._other_path

    @property
    def evidence(self) -> Path:
        """Path to the evidence directory."""
        if self._temp_dir is None:
            raise RuntimeError("setUp() not called")
        return Path(self._temp_dir.name) / "evidence"

    @property
    def declaration(self) -> dict:
        """Synthetic declaration dict."""
        return {
            "path": "spec.md",
            "ac_map": [
                {
                    "verification": {
                        "anchor": "VITEST-CASE synthetic feature admission",
                        "sha256": "a" * 64,
                    }
                }
            ],
        }

    @property
    def input(self) -> dict:
        """Synthetic input dict."""
        return {"path": "input.json", "sha256": "b" * 64}

    @property
    def reference(self) -> dict:
        """Reference dict (round_dir + receipt_sha256)."""
        return {
            "round_dir": str(self.evidence),
            "receipt_sha256": "c" * 64,
        }

    @property
    def task(self) -> str:
        return "FEATURE-TEST-001"

    @property
    def node(self) -> dict:
        return {
            "id": "FEATURE-TEST-001",
            "kind": "requirement",
            "authority": "engineering",
            "payload": {
                "requires": ["GRAPH-TOOL-PARITY"],
                "disposition": "PENDING_INDEPENDENT_SEMANTIC_REVIEW",
            },
        }

    @property
    def value(self) -> dict:
        return {"kind": "FEATURE_SEMANTIC_V1", "task": self.task}

    @property
    def integration(self) -> dict:
        return {
            "id": "synthetic-integration-001",
            "owner": "engineering",
            "seq": 0,
        }

    # -- lifecycle ----------------------------------------------------------

    def setUp(self) -> None:
        """Create a scratch directory and populate stub files."""
        self._temp_dir = tempfile.TemporaryDirectory(prefix="feat-sem-")
        ev = Path(self._temp_dir.name) / "evidence"
        ev.mkdir(parents=True, exist_ok=True)
        self._source_path = ev / "source.txt"
        self._source_path.write_text("synthetic test source\n")
        self._other_path = ev / "other.txt"
        self._other_path.write_text("synthetic material contract\n")

    def doCleanups(self) -> None:
        """Destroy the scratch directory."""
        if self._temp_dir is not None:
            self._temp_dir.cleanup()
            self._temp_dir = None
        self._source_path = None
        self._other_path = None

    # -- prepare / record ---------------------------------------------------

    def prepare(self) -> dict:
        """Return a prepared handoff dict."""
        return {
            "request": {
                "integration_handoff": {
                    "id": self.integration["id"],
                    "owner": self.integration["owner"],
                    "seq": 0,
                }
            },
            "evidence_dir": str(self.evidence),
        }

    def record(self, prepared: dict, *, reject: bool = False) -> None:
        """Record the prepared state into the evidence database."""
        with self.connect(self.evidence, writable=True) as conn:
            conn.execute(
                "INSERT OR REPLACE INTO graph_feature_semantics "
                "(id, task, request_sha, reject) VALUES (?, ?, ?, ?)",
                (
                    "synthetic-feature-receipt",
                    self.task,
                    prepared.get("request", {}).get("integration_handoff", {}).get("id", ""),
                    1 if reject else 0,
                ),
            )
            conn.commit()

    # -- database helper ----------------------------------------------------

    @staticmethod
    @contextmanager
    def connect(path: Path, *, writable: bool = False) -> sqlite3.Connection:
        """Yield a sqlite3 connection to *path*/graph.db."""
        db_path = path / "graph.db"
        conn = sqlite3.connect(str(db_path))
        if writable:
            conn.execute("CREATE TABLE IF NOT EXISTS graph_feature_semantics ("
                         "id TEXT PRIMARY KEY, task TEXT NOT NULL, "
                         "request_sha TEXT NOT NULL, reject INTEGER NOT NULL)")
            conn.commit()
        try:
            yield conn
        finally:
            conn.close()
