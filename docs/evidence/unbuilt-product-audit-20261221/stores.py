#!/usr/bin/env python3
"""Table-writer and grant census of the tree it runs on. Not yet implemented."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import grant_reader  # noqa: E402,F401
import writer_reader  # noqa: E402,F401


def current(root):
    return {'writers': [], 'grants': [], 'dispatch': {}}
