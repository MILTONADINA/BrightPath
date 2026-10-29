#!/usr/bin/env python3
"""Re-capture restore-rehearsal-governance.patch against a base checkout.

The patch adds clause INV-VERIFY-065 and gate [66] and records ONLY that clause
in the two ratchet baselines. It is rebuilt from the text files beside it, never
by running `check-spec-traceability.mjs --update`: that command also writes every
clause the baselines have not seen yet (at e75af030d twelve ids the checker
merely announces as "new clauses this round"), which would put an undisclosed
catch-up of other people's clauses into a protected file the owner signs.

Usage, from the repository that holds this directory:

    git worktree add --detach /tmp/bp-base <the base commit of the transaction>
    python3 docs/ops/pending-bound-edits/regenerate-governance-patch.py /tmp/bp-base --floor 62
    git apply --check docs/ops/pending-bound-edits/restore-rehearsal-governance.patch   # from /tmp/bp-base

`--floor` is the number of tests the hermetic suite reports (`node --test
scripts/ops/restore-rehearsal.test.mjs`, line "tests N"); node_test_floor fails
when the suite reports fewer. The script leaves the base worktree exactly as it
found it. To verify the result, apply the patch there, copy in scripts/ops/,
docs/ops/BACKUP_AND_RESTORE.md and the two `.proposed` files, and run
`node scripts/check-spec-traceability.mjs` WITHOUT --update (README, "Regenerating").
"""
import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CLAUSE_FILE = os.path.join(HERE, "INV-VERIFY-065.proposed.md")
PATCH_FILE = os.path.join(HERE, "restore-rehearsal-governance.patch")
SPEC = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
GATES = "scripts/ci-local-gates.sh"
UNENFORCED = "scripts/.spec-unenforced-baseline"
FALSIFIABLE = "scripts/.spec-falsifiability-baseline"
FILES = [SPEC, FALSIFIABLE, UNENFORCED, GATES]
CLAUSE_ID = "INV-VERIFY-065"

GATE_BLOCK = '''hr; echo "[66] A restore rehearsal fails closed, isolates its target and redacts its receipt."
echo "     INV-VERIFY-065: a bad or truncated artifact never starts a target, the"
echo "     target has no network, port or host mount, no caller variable outside the"
echo "     allowlist reaches a child process, the dump goes only to a local daemon,"
echo "     a signal removes the container, and no data value survives into a receipt."
node_test_floor 'restore rehearsal hermetic proof' scripts/ops/restore-rehearsal.test.mjs {floor}
[ $? -ne 0 ] && fail=1

'''


def git(root, *args, check=True):
    return subprocess.run(["git", "-C", root, *args], capture_output=True, text=True, check=check).stdout


def add_to_list(text, key, entry):
    """Insert `entry` into the sorted JSON list `key` of a ratchet baseline, keeping the file's layout."""
    data = json.loads(text)
    if entry in data[key]:
        raise SystemExit("%s already holds %s" % (key, entry))
    data[key] = sorted(data[key] + [entry])
    out = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    # the baselines are written with two-space indentation and the same key order
    if list(json.loads(out).keys()) != list(json.loads(text).keys()):
        raise SystemExit("key order changed")
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("base_worktree", help="a clean checkout of the commit the maintenance transaction is built on")
    parser.add_argument("--floor", type=int, required=True, help="tests the hermetic suite reports")
    args = parser.parse_args()
    root = os.path.abspath(args.base_worktree)

    dirty = git(root, "status", "--porcelain", "--", *FILES).strip()
    if dirty:
        raise SystemExit("the base worktree has changes in the files this patch touches:\n" + dirty)
    if CLAUSE_ID in open(os.path.join(root, SPEC), encoding="utf-8").read():
        raise SystemExit("%s already exists in the base spec: renumber the clause and gate together first" % CLAUSE_ID)

    originals = {name: open(os.path.join(root, name), encoding="utf-8").read() for name in FILES}
    try:
        clause = open(CLAUSE_FILE, encoding="utf-8").read().rstrip("\n") + "\n\n"
        spec = originals[SPEC]
        marker = "## Enforcement debt\n"
        if spec.count(marker) != 1:
            raise SystemExit("cannot find the insertion point in the spec")
        updated = {SPEC: spec.replace(marker, clause + marker)}

        gates = originals[GATES]
        anchor = 'hr; echo "[35] Every tree-walking gate asserts it scanned something."\n'
        if gates.count(anchor) != 1 or re.search(r'echo "\[66\]', gates):
            raise SystemExit("cannot place gate [66]: the anchor is missing or the number is taken")
        updated[GATES] = gates.replace(anchor, GATE_BLOCK.format(floor=args.floor) + anchor)

        updated[UNENFORCED] = add_to_list(originals[UNENFORCED], "enforced", CLAUSE_ID)
        updated[FALSIFIABLE] = add_to_list(originals[FALSIFIABLE], "falsifiable", CLAUSE_ID)

        for name, text in updated.items():
            open(os.path.join(root, name), "w", encoding="utf-8").write(text)
        patch = git(root, "diff", "--", *FILES)
    finally:
        for name, text in originals.items():
            open(os.path.join(root, name), "w", encoding="utf-8").write(text)
    if git(root, "status", "--porcelain", "--", *FILES).strip():
        raise SystemExit("the base worktree was not restored")
    open(PATCH_FILE, "w", encoding="utf-8").write(patch)
    print("wrote %s (%d lines)" % (os.path.relpath(PATCH_FILE), patch.count("\n")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
