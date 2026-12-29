#!/usr/bin/env python3
"""Verify the owner's signed commit for OWNER-CELLS-ROW17 before anything trusts it.

THE TRUST ANCHOR NEVER COMES FROM WHAT IS BEING VERIFIED (repair r4).

    python3 -I <dev checkout>/docs/evidence/owner-cells-packet-20261223/verify-owner-commit.py \\
        gate --root <signing clone> --allowed-signers <absolute path> [--export <empty dir>]

`gate` decides a write. It exits 1 with "REFUSED: <reason>" unless ALL of these hold:

1. It runs from its own checkout, not the signing clone: clean, at a commit that is on that
   checkout's origin/dev, with no replace ref or hidden index entry. The gate code (CHECKS and
   the apply script) is read from that commit, and so is OWNER_FINGERPRINT. The output names it.
2. Nothing in the signing clone beyond that commit holds other bytes of the gate code or of the
   file that pins the fingerprint, at any point of its history.
3. The signers file the owner passes holds one key with that fingerprint, and the signing commit
   carries a valid SSH signature of it (a PGP block is refused before git is asked).
4. The signed commit is the signing clone's HEAD, has one parent and changes exactly the receipt,
   the register and the code table.
5. The receipt is the reviewed draft with only the status line replaced, names a degraded-network
   test held by a commit on origin/dev, and its "## Bound bytes" table has the sha256 of
   cells.patch, rebind.patch, both helpers, and each target before and after. The two targets in the
   signed commit are the parent's bytes with cells.patch applied, nothing else.

Every byte of the signing clone is fetched into a fresh scratch repository first: git names each
object by hashing it there, so overwritten loose objects, replace refs, grafts, a commit-graph and
the clone's git config cannot substitute content. --export writes the verified patch and helpers,
which are what the apply script then uses.

What this cannot show: a local origin/dev ref, like this file, can be changed by anyone who can
write to the checkout the gate runs from. The owner must run it from a fresh clone of dev taken
from GitHub and compare the named commit with dev on GitHub.

`signed` is NOT a gate. reconcile.py and tests use it in the merged tree to check that a committed
receipt, its signature and the bound bytes still agree. It reads the fingerprint from that tree, so
it proves nothing about who the owner is, and it never prints VERIFIED.

It signs nothing, reads no private key and makes no network call.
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
CHECKOUT = _HERE.parents[min(3, len(_HERE.parents) - 1)]  # the checkout this file belongs to
ROOT = CHECKOUT  # the repository git commands read; `verify` moves it
PACKET = "docs/evidence/owner-cells-packet-20261223"
DRAFT = PACKET + "/OWNER-CELLS-ROW17.draft.md"
PATCH = PACKET + "/cells.patch"
RECEIPT = "docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
CATALOGUE = "backend/src/locale-policy/locale-policy-operations.catalogue.ts"
DRAFT_STATUS = "Status: DRAFT, NOT SIGNED."
ACCEPTED = re.compile(r"^Status: ACCEPTED BY THE OWNER (\d{4}-\d{2}-\d{2} [A-Za-z0-9+:-]+)"
                      r" — SIGNED \(document decision only; activates nothing for production\)\.\n\n"
                      r"Draft status before the decision: DRAFT, NOT SIGNED\.$", re.M)

APPLY = PACKET + "/apply-after-owner-decision.sh"
SELF = PACKET + "/verify-owner-commit.py"
CHECKS = ("scripts/owner-cells-accept.py", "scripts/sign-adr007-amendment-4.py")
# What only dev may change: the code that decides, and the file that pins the owner's fingerprint.
ANCHOR = (SELF, APPLY, *CHECKS)
TARGETS = (REGISTER, CATALOGUE)
EXPORTED = (PACKET + "/rebind.patch", PACKET + "/refresh-coverage-pin.py",
            "docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py")
BOUND = (PATCH, *EXPORTED, *(path + when for path in TARGETS
                             for when in (" (before cells.patch)", " (after cells.patch)")))
# No inherited GIT_* variable, no substitute for what a commit holds, and no program from a
# repository's git config.
_CONFIG = {"core.commitGraph": "false", "core.fsmonitor": "false", "core.hooksPath": os.devnull,
           "log.showSignature": "false"}
ENV = dict({name: value for name, value in os.environ.items() if not name.startswith("GIT_")},
           GIT_OPTIONAL_LOCKS="0", LC_ALL="C", GIT_NO_REPLACE_OBJECTS="1",
           GIT_GRAFT_FILE=os.devnull + "/none", GIT_CONFIG_COUNT=str(len(_CONFIG)),
           **{f"GIT_CONFIG_KEY_{n}": key for n, key in enumerate(_CONFIG)},
           **{f"GIT_CONFIG_VALUE_{n}": value for n, value in enumerate(_CONFIG.values())})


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
    checks.ROOT = checks.A4.ROOT = ROOT  # the scratch repository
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
    history = ("log", "--no-show-signature", "--format=%H")
    added = git_bytes(*history, "--diff-filter=A", "HEAD", "--", RECEIPT).decode().split()
    last = git_bytes(*history, "-1", "HEAD", "--", RECEIPT).decode().strip()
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


def check_bound_bytes(receipt: str, commit: str, parent: str) -> None:
    rows = dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$", receipt, re.M))
    need(sorted(rows) == sorted(BOUND), "the receipt's Bound bytes table must name exactly " + ", ".join(BOUND))
    held = {PATCH: (parent, PATCH), **{path: ("HEAD", path) for path in EXPORTED},
            **{path + " (before cells.patch)": (parent, path) for path in TARGETS},
            **{path + " (after cells.patch)": (commit, path) for path in TARGETS}}
    for name, pinned in rows.items():
        rev, path = held[name]
        actual = sha256(git_bytes("cat-file", "blob", rev + ":" + path))
        need(actual == pinned, name + " is " + actual[:12] + ", the owner's receipt names " + pinned[:12])
    need(git_bytes("cat-file", "blob", "HEAD:" + PATCH) == git_bytes("cat-file", "blob", parent + ":" + PATCH),
         PATCH + " changed after the owner signed")


def is_ancestor(commit: str, of: str) -> bool:
    return subprocess.run(["git", "merge-base", "--is-ancestor", commit, of], cwd=ROOT, env=ENV,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).returncode == 0


def check_degraded_test(receipt: str, parent: str, dev: str | None) -> None:
    named = re.search(r"^- EVIDENCE-DEGRADED-PORTAL: `(apps/portal/src/[^`]+\.degraded\.test\.tsx)`"
                      r" at dev commit `([0-9a-f]{40})`$", receipt, re.M)
    need(named is not None, "the receipt names no degraded-network test of SubjectVersionsPage with its dev commit")
    path, commit = named.group(1), named.group(2)
    need(is_ancestor(commit, parent), "dev commit " + commit[:12] + " is not in the signed commit's history")
    if dev is not None:
        need(is_ancestor(commit, dev), "dev commit " + commit[:12] + " is not an ancestor of origin/dev")
    need(git_bytes("cat-file", "blob", commit + ":" + path) == git_bytes("cat-file", "blob", parent + ":" + path),
         path + " was not the bytes of dev commit " + commit[:12] + " when the owner signed")


def gate_checkout() -> tuple[str, str]:
    """The dev commit this gate runs from, and that checkout's origin/dev."""
    global ROOT
    ROOT = CHECKOUT
    head = git_bytes("rev-parse", "HEAD").decode().strip()
    dev = git_bytes("rev-parse", "refs/remotes/origin/dev").decode().strip()
    need(is_ancestor(head, dev), "the gate checkout is at " + head[:12] + ", which is not on origin/dev;"
         " run the gate from a fresh clone of dev")
    need(not git_bytes("status", "--porcelain=v1", "--untracked-files=all"), "the gate checkout is not clean")
    check_clone_state()
    for path in ANCHOR:
        need(git_bytes("cat-file", "blob", head + ":" + path) == (CHECKOUT / path).read_bytes(),
             "the gate checkout's " + path + " is not what " + head[:12] + " holds")
    return head, dev


def check_signing_clone(root: Path) -> None:
    """The clone the apply step will write in: clean, separate, and with nothing hidden."""
    global ROOT
    common = []
    for ROOT in (CHECKOUT, root):
        common.append(Path(ROOT, git_bytes("rev-parse", "--git-common-dir").decode().strip()).resolve())
    need(root != CHECKOUT and common[0] != common[1],
         "run the gate from a separate checkout (a fresh clone of dev), not from the signing clone")
    check_clone_state()


def fetch_into(scratch: Path, source: Path, refspec: str) -> None:
    """Copy commits across git's transport, which names every object by hashing what arrived."""
    result = subprocess.run(["git", "-c", "fetch.fsckObjects=true", "fetch", "-q", "--no-tags",
                             "--no-write-fetch-head", str(source), refspec],
                            cwd=scratch, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    need(result.returncode == 0, "cannot read " + str(source) + " object by object (damaged, altered or"
         " shallow): " + (result.stderr.decode().strip().splitlines() or ["no message"])[-1])


def check_history_keeps_anchor(dev_commit: str) -> None:
    """No commit of the signing clone beyond the gate's commit holds other gate code or another pin."""
    pinned = {path: git_bytes("rev-parse", dev_commit + ":" + path) for path in ANCHOR}
    for commit in git_bytes("rev-list", "HEAD", "^" + dev_commit).decode().split():
        listed = git_bytes("ls-tree", commit, "--", *ANCHOR).decode().splitlines()
        held = {line.split("\t", 1)[1]: line.split()[2] for line in listed}
        for path in ANCHOR:
            need(held.get(path) == pinned[path].decode().strip(),
                 "commit " + commit[:12] + " changes " + path + ", which only dev may change")


def verify(mode: str, root: Path, allowed: str | None, export: str | None) -> tuple[str, str | None]:
    global ROOT
    dev_commit = dev = None
    if mode == "gate":
        need(allowed is not None, "gate needs --allowed-signers <absolute path> from the owner")
        dev_commit, dev = gate_checkout()
        check_signing_clone(root)
    ROOT = root
    check_clone_state()
    receipt_path = root / RECEIPT
    need(receipt_path.is_file() and not receipt_path.is_symlink(), RECEIPT + " is missing")
    receipt = receipt_path.read_bytes()
    with tempfile.TemporaryDirectory(prefix="bp-owner-row17-objects-") as directory:
        scratch = Path(directory)
        ROOT = scratch
        git_bytes("init", "-q", "--bare")
        if mode == "gate":
            fetch_into(scratch, CHECKOUT, "+refs/remotes/origin/dev:refs/heads/trusted-dev")
        fetch_into(scratch, root, "+HEAD:refs/heads/candidate")
        need(git_bytes("rev-parse", "--is-shallow-repository").strip() == b"false", "the clone is shallow")
        git_bytes("symbolic-ref", "HEAD", "refs/heads/candidate")
        need(git_bytes("show", "HEAD:" + RECEIPT) == receipt, RECEIPT + " differs from HEAD's committed bytes")
        text = receipt.decode()
        status = next((line for line in text.splitlines() if line.startswith("Status: ")), "")
        need(status.startswith("Status: ACCEPTED BY THE OWNER "), RECEIPT + " is not accepted by the owner ("
             + (status or "no Status line") + ")")
        commit, parent = signing_commit()
        if mode == "gate":
            check_history_keeps_anchor(dev_commit)
            # The dev commit's own modules; a commit without SSH armour is refused before git verifies it.
            checks = committed_checks(dev_commit)
            with tempfile.TemporaryDirectory(prefix="bp-owner-row17-signer-") as signer:
                checks.embedded_signer(commit, signer)
            signers = Path(allowed).expanduser()
            need(signers.is_absolute() and signers.is_file() and not signers.is_symlink(),
                 "--allowed-signers must be the absolute path of a regular file")
            try:
                checks.A4.require_owner_signers(signers)
            except RuntimeError as error:
                raise Refused("allowed-signers is not the one key dev pins for the owner (" + str(error) + ")") from error
            need(checks.A4.verified_commit(commit, signers),
                 "the signing commit " + commit[:12] + " has no valid owner SSH signature")
        else:
            committed_checks(commit).owner_signed(commit, None)
        draft = git_bytes("show", parent + ":" + DRAFT).decode()
        match = ACCEPTED.search(text)
        need(match is not None and draft.count(DRAFT_STATUS) == 1
             and text == draft.replace(DRAFT_STATUS, match.group(0)),
             "the receipt is not the reviewed draft with only the owner's status line")
        check_degraded_test(text, parent, dev)
        check_patch_result(commit, parent)
        check_bound_bytes(text, commit, parent)
        if mode == "gate":
            need(git_bytes("rev-parse", "HEAD").decode().strip() == commit,
                 "commits follow the owner's signed commit; the gate decides only on the signed state")
            ROOT = root
            need(not git_bytes("status", "--porcelain=v1", "--untracked-files=all"),
                 "the signing clone is not clean")
            ROOT = scratch
            if export:
                for path in EXPORTED:
                    Path(export, Path(path).name).write_bytes(git_bytes("cat-file", "blob", commit + ":" + path))
    return commit, dev_commit


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("mode", choices=("gate", "signed"))
    parser.add_argument("--root", help="gate: the signing clone; signed: defaults to this file's checkout")
    parser.add_argument("--allowed-signers", help="gate: the owner's signers file (one key)")
    parser.add_argument("--export", help="gate: an empty directory for the verified patch and helpers")
    args = parser.parse_args()
    if args.mode == "gate" and not args.root:
        print("REFUSED: gate needs --root <signing clone>")
        return 1
    if args.mode == "signed" and (args.allowed_signers or args.export):
        print("REFUSED: signed takes no --allowed-signers or --export; it is not a gate")
        return 1
    try:
        commit, dev_commit = verify(args.mode, Path(args.root).resolve() if args.root else CHECKOUT,
                                    args.allowed_signers, args.export)
    except Refused as refusal:
        print("REFUSED: " + str(refusal))
        return 1
    if args.mode == "gate":
        print("OWNER ACCEPT VERIFIED: " + RECEIPT + " signed by the owner in " + commit
              + "; owner fingerprint and gate code from dev commit " + dev_commit)
    else:
        print("OWNER-CELLS-ROW17 CONSISTENT (not a gate; no proof of who signed): " + RECEIPT + " in " + commit)
    return 0


if __name__ == "__main__":
    sys.exit(main())
