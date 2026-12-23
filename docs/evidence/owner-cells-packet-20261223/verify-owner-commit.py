#!/usr/bin/env python3
"""Verify the owner's signed commit for OWNER-CELLS-ROW17 before anything trusts it.

INV-AUTHZ-323 method. A Status line is never trusted on its own. The decision
counts only when ALL of these hold, else this exits 1 with "REFUSED: <reason>":

1. The signed receipt in the working tree equals HEAD's bytes, says ACCEPTED,
   and no later commit changed it.
2. The commit that added it has one parent and changes exactly the receipt, the
   register and the code table.
3. That commit carries a valid SSH signature of the owner key (the checks of
   scripts/owner-cells-accept.py, which are those of
   scripts/sign-adr007-amendment-4.py). The SSH armour is required: git picks the
   signature format from the armour, so a PGP block would be answered by whatever
   gpg.program the git config names. The only trust anchor is the committed
   OWNER_FINGERPRINT: the public key is the one inside the signature, and no
   caller-supplied allowed-signers file is read.
4. The receipt is the draft at the parent commit with only the status line
   replaced, and the draft names a degraded-network test and the dev commit that
   holds it. That commit is in the parent's history and holds the parent's bytes
   of the test; in mode `gate` it is also an ancestor of origin/dev.
5. The register and code table in that commit are the parent's bytes with
   cells.patch applied, nothing else.
6. Every file the receipt's "## Bound bytes" table names has that sha256:
   cells.patch and the register as they were at the parent, the follow-up patch
   and both helpers as they are in the working tree.

What it reads and what it runs (repair r3):
- Every git call ignores replace refs, grafts and the commit-graph file, so the signature, the tree and
  the parents are those of one real commit; and the gate refuses while any
  replace ref exists.
- The signature checks and OWNER_FINGERPRINT are scripts/owner-cells-accept.py
  and scripts/sign-adr007-amendment-4.py as the signing commit's objects hold
  them, never as the working tree does. The apply script runs this file from that
  commit too.
- It runs only under `python3 -I`, and refuses a clone whose index hides edits
  (skip-worktree, assume-unchanged).

Modes `gate` (before the apply script writes) and `signed` (for reconcile.py
afterwards, also in clones without origin/dev) differ only in that origin/dev
check: every register check reads commit bytes. It signs nothing, reads no
private key and makes no network call.
"""
import sys

# Before any other import (a `from __future__` line is one too): without -I this file's directory is
# on the import path, where a git-ignored *.pyc would answer for a standard module.
if not sys.flags.isolated:
    raise SystemExit("REFUSED: run this verifier with python3 -I")
sys.dont_write_bytecode = True

import argparse
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import subprocess
import tempfile

_HERE = Path(__file__).resolve()
ROOT = _HERE.parents[min(3, len(_HERE.parents) - 1)]  # --root replaces it for a committed copy
PACKET = "docs/evidence/owner-cells-packet-20261223"
DRAFT = PACKET + "/OWNER-CELLS-ROW17.draft.md"
PATCH = PACKET + "/cells.patch"
RECEIPT = "docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
CATALOGUE = "backend/src/locale-policy/locale-policy-operations.catalogue.ts"
PRE_PATCH = REGISTER + " (before cells.patch)"
BOUND = (PATCH, PACKET + "/rebind.patch", PACKET + "/refresh-coverage-pin.py",
         "docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py", PRE_PATCH)
DRAFT_STATUS = "Status: DRAFT, NOT SIGNED."
ACCEPTED = re.compile(r"^Status: ACCEPTED BY THE OWNER (\d{4}-\d{2}-\d{2} [A-Za-z0-9+:-]+)"
                      r" — SIGNED \(document decision only; activates nothing for production\)\.\n\n"
                      r"Draft status before the decision: DRAFT, NOT SIGNED\.$", re.M)

CHECKS = ("scripts/owner-cells-accept.py", "scripts/sign-adr007-amendment-4.py")
# No inherited GIT_* variable, and no substitute for what a commit holds.
ENV = dict({name: value for name, value in os.environ.items() if not name.startswith("GIT_")},
           GIT_OPTIONAL_LOCKS="0", LC_ALL="C", GIT_NO_REPLACE_OBJECTS="1",
           GIT_GRAFT_FILE=os.devnull + "/none",
           GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="core.commitGraph", GIT_CONFIG_VALUE_0="false")


class Refused(Exception):
    pass


def need(condition: bool, reason: str) -> None:
    if not condition:
        raise Refused(reason)


def git_bytes(*args: str) -> bytes:
    result = subprocess.run(["git", *args], cwd=ROOT, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    need(result.returncode == 0, "git " + " ".join(args) + " failed: " + result.stderr.decode().strip())
    return result.stdout


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def committed_checks(commit: str):
    """The owner-signature checks, and so OWNER_FINGERPRINT, as `commit` holds them.

    They load from a fresh directory outside the repository, so neither a working-tree
    edit nor bytecode cached beside the tracked files can answer for them.
    """
    with tempfile.TemporaryDirectory(prefix="bp-owner-row17-code-") as directory:
        for path in CHECKS:
            copy = Path(directory) / path
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes(git_bytes("cat-file", "blob", commit + ":" + path))
        spec = importlib.util.spec_from_file_location("accept_1218", Path(directory) / CHECKS[0])
        need(spec is not None and spec.loader is not None, "cannot load the committed " + CHECKS[0])
        checks = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(checks)
    # Their git calls read this repository, with the same environment as ours.
    checks.ROOT = checks.A4.ROOT = ROOT
    checks.A4.ENV = ENV
    checks.Refused = Refused
    return checks


def check_clone_state() -> None:
    """Refuse a clone holding what the clean-tree check cannot show."""
    replaced = git_bytes("for-each-ref", "--format=%(refname)", "refs/replace/").decode().split()
    need(not replaced, "this clone has replace refs; delete them or use a fresh clone: " + " ".join(replaced[:3]))
    hidden = [row[2:] for row in git_bytes("ls-files", "-v").decode().splitlines() if not row.startswith("H ")]
    need(not hidden, "index entries are marked skip-worktree or assume-unchanged: " + ", ".join(hidden[:3]))


def signing_commit() -> tuple[str, str]:
    """The commit that added the receipt, and its parent."""
    added = git_bytes("log", "--diff-filter=A", "--format=%H", "HEAD", "--", RECEIPT).decode().split()
    last = git_bytes("log", "-1", "--format=%H", "HEAD", "--", RECEIPT).decode().strip()
    need(len(added) == 1 and added[0] == last, "the receipt was changed after the commit that added it")
    commit = added[0]
    parents = git_bytes("rev-list", "--parents", "-n", "1", commit).decode().split()[1:]
    need(len(parents) == 1, "the signing commit " + commit[:12] + " is not an ordinary one-parent commit")
    paths = git_bytes("diff-tree", "--no-commit-id", "--name-only", "-r", commit).decode().splitlines()
    need(sorted(paths) == sorted([RECEIPT, REGISTER, CATALOGUE]), "the signing commit " + commit[:12]
         + " must change exactly the receipt, the register and the code table, not " + str(paths))
    return commit, parents[0]


def check_patch_result(commit: str, parent: str) -> None:
    """Both files in the signing commit are the parent's bytes with cells.patch applied."""
    with tempfile.TemporaryDirectory(prefix="bp-owner-row17-") as directory:
        for path in (REGISTER, CATALOGUE):
            copy = Path(directory) / path
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes(git_bytes("show", parent + ":" + path))
        patch = Path(directory) / "cells.patch"
        patch.write_bytes(git_bytes("show", parent + ":" + PATCH))
        result = subprocess.run(["git", "apply", "--whitespace=nowarn", str(patch)], cwd=directory,
                                env=dict(ENV, GIT_CEILING_DIRECTORIES=str(Path(directory).parent)),
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        need(result.returncode == 0, "cells.patch does not apply to the signing commit's parent")
        for path in (REGISTER, CATALOGUE):
            need((Path(directory) / path).read_bytes() == git_bytes("show", commit + ":" + path),
                 path + " in the signing commit is not the reviewed patch applied to its parent")


def check_bound_bytes(receipt: str, parent: str) -> None:
    rows = dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$", receipt, re.M))
    need(sorted(rows) == sorted(BOUND), "the receipt's Bound bytes table must name exactly " + ", ".join(BOUND))
    for name, pinned in rows.items():
        if name == PRE_PATCH:
            actual = sha256(git_bytes("show", parent + ":" + REGISTER))
        elif name == PATCH:
            actual = sha256(git_bytes("show", parent + ":" + PATCH))
            need((ROOT / PATCH).is_file() and sha256((ROOT / PATCH).read_bytes()) == actual,
                 PATCH + " changed after the owner signed")
        else:
            target = ROOT / name
            actual = sha256(target.read_bytes()) if target.is_file() else "missing"
        need(actual == pinned, name + " is " + actual[:12] + ", the owner's receipt names " + pinned[:12])


def is_ancestor(commit: str, of: str) -> bool:
    return subprocess.run(["git", "merge-base", "--is-ancestor", commit, of], cwd=ROOT, env=ENV,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).returncode == 0


def check_degraded_test(receipt: str, parent: str, mode: str) -> None:
    named = re.search(r"^- EVIDENCE-DEGRADED-PORTAL: `(apps/portal/src/[^`]+\.degraded\.test\.tsx)`"
                      r" at dev commit `([0-9a-f]{40})`$", receipt, re.M)
    need(named is not None, "the receipt names no degraded-network test of SubjectVersionsPage with its dev commit")
    path, commit = named.group(1), named.group(2)
    need(is_ancestor(commit, parent), "dev commit " + commit[:12] + " is not in the signed commit's history")
    if mode == "gate":
        need(is_ancestor(commit, "refs/remotes/origin/dev"), "dev commit " + commit[:12]
             + " is not an ancestor of origin/dev (run 'git fetch origin dev' if that ref is old)")
    need(git_bytes("cat-file", "blob", commit + ":" + path) == git_bytes("cat-file", "blob", parent + ":" + path),
         path + " was not the bytes of dev commit " + commit[:12] + " when the owner signed")


def verify(mode: str) -> str:
    receipt_path = ROOT / RECEIPT
    need(receipt_path.is_file() and not receipt_path.is_symlink(), RECEIPT + " is missing")
    receipt = receipt_path.read_bytes()
    need(git_bytes("show", "HEAD:" + RECEIPT) == receipt, RECEIPT + " differs from HEAD's committed bytes")
    text = receipt.decode()
    status = next((line for line in text.splitlines() if line.startswith("Status: ")), "")
    need(status.startswith("Status: ACCEPTED BY THE OWNER "), RECEIPT + " is not accepted by the owner ("
         + (status or "no Status line") + ")")
    commit, parent = signing_commit()
    # None = no override: the signer is read out of the commit's own SSH signature, so a commit
    # without SSH armour is refused before git is asked to verify anything.
    committed_checks(commit).owner_signed(commit, None)
    draft = git_bytes("show", parent + ":" + DRAFT).decode()
    match = ACCEPTED.search(text)
    need(match is not None and draft.count(DRAFT_STATUS) == 1 and text == draft.replace(DRAFT_STATUS, match.group(0)),
         "the receipt is not the reviewed draft with only the owner's status line")
    check_degraded_test(text, parent, mode)
    check_patch_result(commit, parent)
    check_bound_bytes(text, parent)
    check_clone_state()
    return commit


def main() -> int:
    global ROOT
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("mode", choices=("gate", "signed"))
    parser.add_argument("--root", help="the repository, when this file runs from a committed copy outside it")
    args = parser.parse_args()
    if args.root:
        ROOT = Path(args.root).resolve()
    try:
        commit = verify(args.mode)
    except Refused as refusal:
        print("REFUSED: " + str(refusal))
        return 1
    print("OWNER ACCEPT VERIFIED: " + RECEIPT + " signed by the owner in " + commit)
    return 0


if __name__ == "__main__":
    sys.exit(main())
