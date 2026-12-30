#!/usr/bin/env python3
"""Verify the owner's signed ACCEPT of OWNER-CELLS-1218 before anything trusts it.

INV-AUTHZ-323. A Status line is never trusted on its own. The receipt counts as
accepted only when ALL of these hold, else this exits 1 with "REFUSED: <reason>":

1. The receipt in the working tree equals HEAD's receipt bytes.
2. The last commit on HEAD that touched the receipt (the signing commit) changed
   only the receipt, has one parent, and turned the reviewed draft Status line
   into the exact ACCEPTED text scripts/sign-owner-receipt.py writes; no other
   byte of the receipt changed in that commit.
3. That commit carries a valid SSH signature of the owner key, checked with the
   repository's own owner-signature verification (scripts/sign-adr007-amendment-4.py:
   require_owner_signers + verified_commit: principal "owner", ED25519,
   OWNER_FINGERPRINT). The allowed-signers file is the owner-supplied
   --allowed-signers path or, without it, one line built from the public key
   inside the commit's own signature, which require_owner_signers accepts only
   when its fingerprint is OWNER_FINGERPRINT.
4. Every file the receipt's "## Bound bytes" table names has exactly that
   sha256 in the working tree: cells.patch, the register-pin helper and, in
   mode `gate`, the register before the patch (so a replay after the register
   changed is refused). Mode `signed` (used by reconcile.py after the patch)
   skips only the pre-patch register row.

It signs nothing, reads no private key, writes only a temporary allowed-signers
file, and makes no network call. Agents may run it; it can never produce the
signature it checks.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import sys
import tempfile

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
RECEIPT = "docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
PRE_PATCH = REGISTER + " (before cells.patch)"
BOUND = ("docs/evidence/owner-cells-packet-20261218/cells.patch",
         "docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py", PRE_PATCH)
DRAFT = "Status: DRAFT — NOT ACCEPTED, NOT SIGNED."
ACCEPTED = re.compile(r"^Status: ACCEPTED BY THE OWNER (\d{4}-\d{2}-\d{2} [A-Za-z0-9+:-]+)"
                      r" — SIGNED \(document decision only; activates nothing\)\.\n\n"
                      r"Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED\.$", re.M)

_SPEC = importlib.util.spec_from_file_location("a4_signer", ROOT / "scripts" / "sign-adr007-amendment-4.py")
if _SPEC is None or _SPEC.loader is None:
    raise SystemExit("REFUSED: cannot load scripts/sign-adr007-amendment-4.py (the owner-signature checks)")
A4 = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(A4)


class Refused(Exception):
    pass


def need(condition: bool, reason: str) -> None:
    if not condition:
        raise Refused(reason)


def git_bytes(*args: str) -> bytes:
    result = A4.subprocess.run(["git", *args], cwd=ROOT, env=A4.ENV, stdout=A4.subprocess.PIPE,
                               stderr=A4.subprocess.PIPE)
    need(result.returncode == 0, "git " + " ".join(args) + " failed: " + result.stderr.decode().strip())
    return result.stdout


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def signing_commit() -> str:
    commit = git_bytes("log", "-1", "--format=%H", "HEAD", "--", RECEIPT).decode().strip()
    need(bool(commit), "no commit on HEAD wrote " + RECEIPT)
    parents = git_bytes("rev-list", "--parents", "-n", "1", commit).decode().split()[1:]
    need(len(parents) == 1, "the receipt's last commit " + commit[:12] + " is not an ordinary one-parent commit")
    paths = git_bytes("diff-tree", "--no-commit-id", "--name-only", "-r", commit).decode().splitlines()
    need(paths == [RECEIPT], "the receipt's last commit " + commit[:12] + " also changes " + str(paths))
    before = git_bytes("show", parents[0] + ":" + RECEIPT).decode()
    after = git_bytes("show", commit + ":" + RECEIPT).decode()
    match = ACCEPTED.search(after)
    need(match is not None, "the receipt's last commit " + commit[:12] + " does not record the owner's ACCEPT")
    need(before.count(DRAFT) == 1 and after == before.replace(DRAFT, match.group(0)),
         "the receipt's last commit " + commit[:12] + " changes more than the draft Status line")
    return commit


def embedded_signer(commit: str, directory: str) -> Path:
    """One allowed-signers line from the public key inside the commit's SSH signature."""
    raw = git_bytes("cat-file", "commit", commit).decode()
    header, _, _ = raw.partition("\n\n")
    lines, inside = [], False
    for line in header.split("\n"):
        if line.startswith("gpgsig "):
            inside, line = True, line[len("gpgsig "):]
        elif inside and line.startswith(" "):
            line = line[1:]
        elif inside:
            break
        if inside:
            lines.append(line)
    need(bool(lines) and lines[0] == "-----BEGIN SSH SIGNATURE-----"
         and lines[-1] == "-----END SSH SIGNATURE-----", "the receipt's last commit " + commit[:12]
         + " carries no SSH signature")
    blob = base64.b64decode("".join(lines[1:-1]), validate=True)
    need(blob[:6] == b"SSHSIG", "the commit signature is not an SSHSIG blob")
    size = int.from_bytes(blob[10:14], "big")
    key = blob[14:14 + size]
    kind_size = int.from_bytes(key[:4], "big")
    need(key[4:4 + kind_size] == b"ssh-ed25519", "the commit is not signed with an ED25519 key")
    path = Path(directory) / "allowed-signers"
    path.write_text(A4.OWNER_PRINCIPAL + " ssh-ed25519 " + base64.b64encode(key).decode() + "\n")
    return path


def owner_signed(commit: str, allowed_arg: str | None) -> None:
    with tempfile.TemporaryDirectory(prefix="bp-owner-cells-") as directory:
        allowed = Path(allowed_arg) if allowed_arg else embedded_signer(commit, directory)
        try:
            A4.require_owner_signers(allowed)
        except RuntimeError as error:
            raise Refused("the signing commit " + commit[:12] + " is not signed by the owner key ("
                          + str(error) + ")") from error
        need(A4.verified_commit(commit, allowed),
             "the signing commit " + commit[:12] + " has no valid owner SSH signature")


def bound_bytes(receipt: str, mode: str) -> None:
    rows = dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$", receipt, re.M))
    need(sorted(rows) == sorted(BOUND), "the receipt's Bound bytes table must name exactly " + ", ".join(BOUND))
    for name, pinned in rows.items():
        if name == PRE_PATCH:
            if mode != "gate":
                continue
            name = REGISTER
        target = ROOT / name
        actual = sha256(target.read_bytes()) if target.is_file() else "missing"
        need(actual == pinned, name + " is " + actual[:12] + ", the owner's receipt names " + pinned[:12])


def verify(mode: str, allowed_arg: str | None) -> str:
    receipt_path = ROOT / RECEIPT
    need(receipt_path.is_file() and not receipt_path.is_symlink(), RECEIPT + " is missing")
    receipt = receipt_path.read_bytes()
    need(git_bytes("show", "HEAD:" + RECEIPT) == receipt, RECEIPT + " differs from HEAD's committed bytes")
    status = next((line for line in receipt.decode().splitlines() if line.startswith("Status: ")), "")
    need(status.startswith("Status: ACCEPTED BY THE OWNER "), RECEIPT + " is not accepted by the owner ("
         + (status or "no Status line") + ")")
    commit = signing_commit()
    owner_signed(commit, allowed_arg)
    bound_bytes(receipt.decode(), mode)
    return commit


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("mode", choices=("gate", "signed"))
    parser.add_argument("--allowed-signers", help="optional owner-supplied allowed-signers path")
    args = parser.parse_args()
    try:
        commit = verify(args.mode, args.allowed_signers)
    except Refused as refusal:
        print("REFUSED: " + str(refusal))
        return 1
    print("OWNER ACCEPT VERIFIED: " + RECEIPT + " signed by the owner in " + commit)
    return 0


if __name__ == "__main__":
    sys.exit(main())
