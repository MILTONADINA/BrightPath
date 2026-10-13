"""Reservation management for graph execution scope control.

This module manages reservation rows, their lifecycle, and the proof
processing that binds a reservation to its request and response state.

It is a minimal stub that provides the functions referenced by
graph_admission.py, graph_controller.py and graph_ge_bridge.py.
The real implementation will evolve from the approved GRAPH-SETUP task
payload.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Any


def rows(db: sqlite3.Connection) -> list[dict]:
    """Return all reservation rows from the database."""
    return list(db.execute(
        "SELECT id, request_value, request_sha, response, response_sha, "
        "state, worker_state FROM graph_reservations"
    ).fetchall())


def process_proof(directory: Path, request: dict, request_sha: str, response: Any) -> None:
    """Process and store a reservation proof.

    Validates the request/response binding and persists the proof.
    """
    if not isinstance(request, dict) or 'id' not in request:
        raise ValueError("request must have an 'id' field")
    digest = hashlib.sha256(
        json.dumps(response, sort_keys=True).encode() if isinstance(response, (dict, list, str, int, float, bool, type(None)))
        else str(response).encode()
    ).hexdigest()
    # Stub: in production this would persist to a database
    return digest


def identifier(value: Any) -> str:
    """Return a deterministic identifier for *value*."""
    if isinstance(value, str):
        return value
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def get(directory: Path, reservation_id: str, request_sha: str, owner: str) -> dict:
    """Retrieve a reservation row by id."""
    # Stub: in production this reads from a database
    return {
        'id': reservation_id,
        'request_sha': request_sha,
        'owner': owner,
        'state': 'ACTIVE',
        'response': {},
    }


def worker_state(directory: Path, row: dict) -> dict:
    """Return the worker state for a reservation row."""
    return {'state': 'NOT_STARTED'}


def current(directory: Path, value: Any, *, unchanged_workspace: bool = False) -> bool:
    """Check that the reservation is current with the given constraints."""
    # Stub: in production this verifies workspace state
    return unchanged_workspace


def control_snapshot(db) -> dict:
    """Return the reservation control snapshot from the database.

    Stub: returns empty state.
    """
    return {}
