#!/usr/bin/env python3
"""Check the saved census snapshots against the tree they sit in (spec.md V-1 to V-3). Not a test suite."""
import json
import sys
from pathlib import Path

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parents[2]
sys.path.insert(0, str(FOLDER))
import census  # noqa: E402
import stores  # noqa: E402


def cites(node):
    if isinstance(node, dict):
        if 'at' in node and 'quote' in node:
            yield node
        node = list(node.values())
    if isinstance(node, list):
        for item in node:
            yield from cites(item)


def resolves(cite):
    path, number = cite['at'].rsplit(':', 1)
    file = ROOT / path
    lines = file.read_text(errors='replace').splitlines() if file.is_file() else []
    return 0 < int(number) <= len(lines) and lines[int(number) - 1].strip() == cite['quote']


def check(row, name, module):
    saved = json.loads((FOLDER / name).read_text())
    fresh = json.loads(json.dumps(module.current(ROOT)))
    stale = sorted(key for key in saved.keys() | fresh.keys() if saved.get(key) != fresh.get(key))
    print(f"{row} {'FAIL' if stale else 'PASS'} {name}" + (f" stale sections: {', '.join(stale)}" if stale else ''))
    return saved, not stale


def main():
    routes, first = check('V-1', 'route-call-current.json', census)
    _, second = check('V-2', 'stores-current.json', stores)
    found = list(cites(routes))
    broken = [c['at'] for c in found if not resolves(c)]
    third = bool(found) and not broken
    print(f"V-3 {'PASS' if third else 'FAIL'} {len(found)} citations, {len(broken)} unresolved {broken[:10]}")
    ok = first and second and third
    print('VERIFY PASS' if ok else 'VERIFY FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
