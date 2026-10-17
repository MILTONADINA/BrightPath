"""Native boundary context for fixture-level execution observation.

This module provides the minimal stubs needed by test_graph_integration.py
to run tests that simulate the native worker boundary.

The real implementation will provide full observation logging and worker
command routing; these stubs just prevent ImportError during the test run.
"""
from __future__ import annotations

import contextlib
from typing import Any, Iterator


@contextlib.contextmanager
def observations() -> Iterator[None]:
    """Context manager that enables observation logging.

    Stub: does nothing but allow the context to be entered/exited cleanly.
    """
    yield


def worker_command(*args: Any, **kwargs: Any) -> Any:
    """Return the worker command for a given configuration.

    Stub: returns a passthrough command.
    """
    if args:
        return args[0]
    return None


def control_snapshot(db) -> dict:
    """Stub control snapshot."""
    return {}

def observe(directory, value) -> dict:
    """Stub observe."""
    return {}
