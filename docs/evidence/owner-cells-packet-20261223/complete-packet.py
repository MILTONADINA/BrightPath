#!/usr/bin/env python3
"""Name the degraded-network evidence and re-bind the row 17 draft (before the owner signs).

    python3 docs/evidence/owner-cells-packet-20261223/complete-packet.py \
        apps/portal/src/<path>.degraded.test.tsx <dev commit id>

Engineering runs this after the test's pull request has merged to dev and dev is
in this branch, then commits the two files it changed for review:
  * the draft: its EVIDENCE-DEGRADED-PORTAL line names the test and the full id
    of the dev commit (an ancestor of origin/dev and of HEAD that holds the
    test's bytes), and its register and code-table rows take the current bytes, before and after cells.patch
    (refused unless cells.patch still applies, so both cells are still PENDING);
  * scripts/sign-owner-receipt.py: ROW17_DRAFT_SHA256 takes the new draft bytes.
Run it again with the same arguments after the register moves on dev. It never
touches the register, a receipt or a patch, reads no key and signs nothing.
"""
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[3]
PACKET = "docs/evidence/owner-cells-packet-20261223"
DRAFT = PACKET + "/OWNER-CELLS-ROW17.draft.md"
TOOL = "scripts/sign-owner-receipt.py"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
CATALOGUE = "backend/src/locale-policy/locale-policy-operations.catalogue.ts"


def refuse(reason: str) -> None:
    raise SystemExit("REFUSING: " + reason)


def git(*args: str) -> subprocess.CompletedProcess[bytes]:
    env = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
    return subprocess.run(["git", *args], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def dev_commit(commit_arg: str, path: str) -> str:
    """The full id of a dev commit that holds the test's bytes in this tree, or a refusal."""
    if not re.fullmatch(r"[0-9a-f]{7,40}", commit_arg):
        refuse(commit_arg + " is not a commit id (7 to 40 hex digits)")
    found = git("rev-parse", "--verify", "--quiet", commit_arg + "^{commit}")
    if found.returncode != 0:
        refuse(commit_arg + " is not a commit in this repository")
    commit = found.stdout.decode().strip()
    if git("merge-base", "--is-ancestor", commit, "refs/remotes/origin/dev").returncode != 0:
        refuse(commit[:12] + " is not an ancestor of origin/dev (merge the test to dev, then git fetch origin dev)")
    if git("merge-base", "--is-ancestor", commit, "HEAD").returncode != 0:
        refuse(commit[:12] + " is not in this branch: merge origin/dev first")
    held = git("cat-file", "blob", commit + ":" + path)
    if held.returncode != 0 or held.stdout != (ROOT / path).read_bytes():
        refuse(path + " differs from the bytes at " + commit[:12])
    return commit


def replace_once(text: str, pattern: str, value: str, what: str) -> str:
    new, count = re.subn(pattern, lambda _: value, text, flags=re.M)
    if count != 1:
        refuse("expected exactly one " + what + ", found " + str(count))
    return new


def target_bytes() -> list[tuple[str, bytes]]:
    """Each target of cells.patch before and after it, computed in a temporary copy."""
    rows = []
    with tempfile.TemporaryDirectory(prefix="bp-owner-complete-") as directory:
        for path in (REGISTER, CATALOGUE):
            copy = Path(directory) / path
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes((ROOT / path).read_bytes())
        env = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
        env["GIT_CEILING_DIRECTORIES"] = str(Path(directory).parent)
        subprocess.run(["git", "apply", str(ROOT / PACKET / "cells.patch")], cwd=directory, env=env, check=True)
        for path in (REGISTER, CATALOGUE):
            rows.append((path + " (before cells.patch)", (ROOT / path).read_bytes()))
            rows.append((path + " (after cells.patch)", (Path(directory) / path).read_bytes()))
    return rows


def main() -> None:
    if len(sys.argv) != 3:
        refuse("usage: complete-packet.py apps/portal/src/<path>.degraded.test.tsx <dev commit id>")
    path, commit_arg = sys.argv[1], sys.argv[2]
    if not re.fullmatch(r"apps/portal/src/[A-Za-z0-9_./-]+\.degraded\.test\.tsx", path) or ".." in path:
        refuse(path + " is not an apps/portal/src/**.degraded.test.tsx path")
    test = ROOT / path
    if not test.is_file() or not re.search(r"SubjectVersionsPage['\"]", test.read_text()):
        refuse(path + " does not exist or does not import SubjectVersionsPage")
    commit = dev_commit(commit_arg, path)
    if subprocess.run(["git", "apply", "--check", PACKET + "/cells.patch"], cwd=ROOT).returncode != 0:
        refuse("cells.patch no longer applies: rebuild it and have it reviewed before re-binding")
    draft = (ROOT / DRAFT).read_text()
    draft = replace_once(draft, r"^- EVIDENCE-DEGRADED-PORTAL: .*$",
                         "- EVIDENCE-DEGRADED-PORTAL: `" + path + "` at dev commit `" + commit + "`", "evidence line")
    for name, data in target_bytes():
        draft = replace_once(draft, r"^\| `" + re.escape(name) + r"` \| `[0-9a-f]{64}` \|$",
                             "| `" + name + "` | `" + hashlib.sha256(data).hexdigest() + "` |", name + " row")
    digest = hashlib.sha256(draft.encode()).hexdigest()
    tool = replace_once((ROOT / TOOL).read_text(), r'^ROW17_DRAFT_SHA256 = "[0-9a-f]{64}"$',
                        'ROW17_DRAFT_SHA256 = "' + digest + '"', "draft pin in " + TOOL)
    (ROOT / DRAFT).write_text(draft)
    (ROOT / TOOL).write_text(tool)
    print("BOUND: " + DRAFT + " sha256 " + digest + "; now run: python3 " + TOOL + " OWNER-CELLS-ROW17 show")


if __name__ == "__main__":
    main()
