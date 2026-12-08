#!/usr/bin/env python3
"""Owner-only receipt signing. Agents may run show, NEVER SIGN. No push/merge/API."""
from __future__ import annotations

import argparse
import datetime
import difflib
import hashlib
import os
from pathlib import Path
import subprocess
import sys
from typing import Literal, overload

sys.dont_write_bytecode = True
from check_signing_inputs import ROOT, RECEIPT, pending_cells
from signing_identity import require_owner_key, require_owner_signers, verified_owner

BASE = "744c0648c6eae4f773729a9765290713aed15eec"
OWNER = "Milton Adina"
EMAIL = "MILTONADINA@users.noreply.github.com"
OWNER_PRINCIPAL = "owner"
# Historical fallback: accepted TRUST-R4 on dev, e66bf478190f6d722a7c077a9589ba638a8a7271.
# Its SSH signature pins the same receipt key as TRUST-R2; not an ADR-007 runtime key.
OWNER_FINGERPRINT = "SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ"
TRUST_R2 = "ad4df21bdafd9add104067bff70efc936832d2dd"
BRANCH = "feature/owner-pending-cells-126-20261207"
PR_TITLE = "docs(owner): accept 126 applicability obligations; no activation"
INPUTS = {
    "docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md": "802d597bb927d951628099f663a16999d18131f432b5c1c1faeb32e06d919c5d",
    "docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md": "601b4c75dc46ecb9868d4ea2856e5835f942b91e0b6951c4d6935319311c939f",
    "docs/evidence/fixq-pending-cells-126-20261129.md": "402fbe3140b1dbdd6a4fa6337f000adf2cb5a89a0ebf5e17f05162d2e47bb2ea",
    "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json": "6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f",
    "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv": "1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9",
    "docs/product/PRODUCT_SPEC.md": "1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb",
    "docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md": "004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77",
    "docs/evidence/signing/check_signing_inputs.py": "b3e267cff9157040de03a1a37540a2166543b178b467fb1d52217979a2b949a0"
}
ENV = dict(os.environ, GIT_OPTIONAL_LOCKS="0", LC_ALL="C")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


@overload
def git(*args: str, input: str | None = None, check: Literal[True] = True) -> str: ...


@overload
def git(*args: str, input: str | None = None, check: Literal[False]) -> subprocess.CompletedProcess[str]: ...


def git(*args: str, input: str | None = None, check: bool = True) -> str | subprocess.CompletedProcess[str]:
    result = subprocess.run(
        ["git", *args], cwd=ROOT, env=ENV, input=input,
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    require(not check or result.returncode == 0,
            "git " + " ".join(args) + ": " + result.stderr.strip())
    return result.stdout.strip() if check else result


def checked_inputs():
    require(__debug__, "refusing Python optimized mode; source-audit assertions must run")
    require(git("rev-parse", "--show-toplevel") == str(ROOT), "wrong repository root")
    git("merge-base", "--is-ancestor", BASE, "HEAD")
    for relative, expected in INPUTS.items():
        path = ROOT / relative
        require(path.is_file() and not path.is_symlink(), "not a regular input: " + relative)
        require(path.resolve().is_relative_to(ROOT), "input escapes repository: " + relative)
        require(hashlib.sha256(path.read_bytes()).hexdigest() == expected,
                "reviewed digest changed; new review required: " + relative)
    pending_cells()
    return (ROOT / RECEIPT).read_text()


def git_blob(object_name):
    result = subprocess.run(["git", "show", object_name], cwd=ROOT, env=ENV,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    require(result.returncode == 0, "cannot read exact git blob " + object_name)
    return result.stdout


def once(text, old, new):
    require(text.count(old) == 1, "draft field missing or ambiguous: " + old)
    return text.replace(old, new, 1)


def proposed(text, date):
    replacements = [
        ("Status: DRAFT — NOT SIGNED", "Status: SIGNED — 126 APPLIES obligations accepted; no satisfaction or activation"),
        ("(DRAFT)\n", "(signed applicability decision only)\n"),
        ("Signature: none. This draft was prepared by a worker session.",
         "Signature: the owner's signed commit changing this status. Prepared as a draft by a worker session."),
        ("## Owner block (blank; to be completed only by the owner's signed commit)", "## Owner block"),
        ("- Decision: ____________ (accept all 126 as APPLIES / other)", "- Decision: accept all 126 as APPLIES; evidence obligations only"),
        ("- Date: ____________", "- Date: " + date + " (UTC)"),
        ("- Signed commit: ____________", "- Signed commit: this owner-authored signed commit"),
    ]
    for old, new in replacements:
        text = once(text, old, new)
    return text


def message(before, after):
    return (PR_TITLE + "\n\n"
            "The owner accepts exactly the 126 APPLIES dispositions in the receipt, "
            "including G06 and G13 as obligations, not N/A exclusions. "
            "The signature supplies no missing evidence, settles no canonical cell, "
            "approves no release profile, grants no key and activates nothing.\n\n"
            + "Receipt before sha256: " + before + "\nReceipt after sha256: " + after + "\n"
            + "Reviewed bindings (sha256):\n"
            + "".join(value + "  " + path + "\n" for path, value in INPUTS.items()))


def preview(old, new, commit_message):
    print("Object: PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1 (applicability obligations only)")
    print("Current branch: " + git("branch", "--show-current"))
    print("SIGN start: clean dev at local origin/dev, descended from " + BASE)
    print("SIGN creates local branch: " + BRANCH)
    print("Intended pull request: MILTONADINA/BrightPath " + BRANCH + " -> dev")
    print("Pull request title: " + PR_TITLE)
    print("No push or pull request is performed by this script; the owner/orchestrator opens that PR after verification.")
    print("Exact changed-file list (one file):\n  " + RECEIPT)
    print("Reviewed input file list and sha256:")
    for path, value in INPUTS.items():
        print("  " + value + "  " + path)
    print("Resulting receipt sha256: " + hashlib.sha256(new.encode()).hexdigest())
    print("Exact commit message:\n" + commit_message, end="")
    print("Exact receipt diff (all other bytes stay unchanged):")
    print("".join(difflib.unified_diff(old.splitlines(True), new.splitlines(True),
                                      fromfile="a/" + RECEIPT, tofile="b/" + RECEIPT, n=0)), end="")
    print("Owner signing configuration: NOT INSPECTED in show; verified only by owner-run SIGN.")


def sign(old, new, commit_message, allowed):
    require(sys.stdin.isatty() and sys.stdout.isatty() and sys.stderr.isatty(),
            "SIGN requires the owner's interactive Terminal (stdin, stdout and stderr)")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"),
            "tree/index must be entirely clean, including untracked files")
    require(git("branch", "--show-current") == "dev", "SIGN must start from dev")
    require(git("rev-parse", "HEAD") == git("rev-parse", "origin/dev"),
            "local dev must equal local origin/dev; synchronize it yourself first")
    require(git("show-ref", "--verify", "--quiet", "refs/heads/" + BRANCH, check=False).returncode == 1,
            "target local branch already exists; refusing to reuse it")
    def config(name):
        result = git("config", "--get", name, check=False)
        require(result.returncode in (0, 1), "cannot read git config " + name)
        return result.stdout.strip()
    require(config("user.name") == OWNER and config("user.email") == EMAIL,
            "configure the recorded owner name and email in git first")
    require(config("gpg.format") == "ssh", "owner git signing must use gpg.format=ssh")
    require(config("commit.gpgsign") == "true", "configure commit.gpgsign=true")
    require(config("gpg.ssh.program") in ("", "ssh-keygen", "/usr/bin/ssh-keygen"),
            "custom SSH signing programs are outside this reviewed script")
    key = config("user.signingkey")
    require(bool(key), "configure the owner's user.signingkey first")
    public_path = Path(key).expanduser()
    require(public_path.is_absolute() and public_path.suffix == ".pub",
            "user.signingkey must be an absolute public .pub path; never read a private key")
    require(not public_path.is_symlink() and public_path.resolve() == public_path,
            "user.signingkey must not contain symlink components")
    require(public_path.is_file(), "user.signingkey must name a regular public key file")
    key = str(public_path)
    require(bool(allowed), "supply the owner-supplied allowed-signers argument by path first")
    allowed_path = Path(allowed).expanduser()
    require(allowed_path.is_absolute() and not allowed_path.is_symlink()
            and allowed_path.resolve() == allowed_path and allowed_path.is_file(),
            "owner-supplied allowed-signers path must be absolute, regular and contain no symlinks")
    verify_config = ["-c", "gpg.format=ssh", "-c", "gpg.ssh.allowedSignersFile=" + str(allowed_path)]
    require(git("var", "GIT_AUTHOR_IDENT").startswith(OWNER + " <" + EMAIL + "> ")
            and git("var", "GIT_COMMITTER_IDENT").startswith(OWNER + " <" + EMAIL + "> "),
            "environment overrides the owner author/committer identity")
    # OpenSSH/Git alone read key/signers bytes. The agent must NEVER execute this mode.
    require_owner_key(public_path, OWNER_FINGERPRINT)
    require_owner_signers(allowed_path, OWNER_PRINCIPAL, OWNER_FINGERPRINT)
    result = git(*verify_config, "verify-commit", TRUST_R2, check=False)
    require(verified_owner(result, OWNER_PRINCIPAL, OWNER_FINGERPRINT),
            "owner-supplied allowed-signers file does not verify the historical TRUST-R2 receipt; refusing")
    require(input("Type ACCEPT 126 APPLIES to make only this signed receipt commit: ") == "ACCEPT 126 APPLIES",
            "owner did not confirm the exact disposition")
    require(checked_inputs() == old, "input changed during confirmation")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed during confirmation")
    require(proposed(old, datetime.datetime.now(datetime.timezone.utc).date().isoformat()) == new,
            "UTC date changed; rerun show before signing")
    git("switch", "-c", BRANCH)
    # No automatic undo: a failed hook/signature leaves the reviewed draft for owner inspection.
    (ROOT / RECEIPT).write_bytes(new.encode())
    git("add", "--", RECEIPT)
    require(git("diff", "--cached", "--name-only") == RECEIPT, "unexpected staged file; stop and inspect")
    require(git_blob(":" + RECEIPT) == new.encode(), "unexpected staged bytes; stop and inspect")
    git("-c", "gpg.format=ssh", "-c", "user.signingkey=" + key,
        "commit", "-S", "--file=-", input=commit_message)
    result = git(*verify_config, "verify-commit", "HEAD", check=False)
    require(verified_owner(result, OWNER_PRINCIPAL, OWNER_FINGERPRINT),
            "new commit verification failed; DO NOT PUSH")
    require(git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD") == RECEIPT,
            "commit includes unexpected paths; DO NOT PUSH")
    require(git_blob("HEAD:" + RECEIPT) == new.encode(), "unexpected committed bytes; DO NOT PUSH")
    require(hashlib.sha256((ROOT / RECEIPT).read_bytes()).hexdigest() == hashlib.sha256(new.encode()).hexdigest(),
            "receipt changed after signing; DO NOT PUSH")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed by hooks; DO NOT PUSH")
    print("SIGNED LOCAL COMMIT: " + git("rev-parse", "HEAD"))
    print("Not pushed, not merged, no PR opened. GitHub Verified status remains to be checked by the owner/orchestrator.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", nargs="?", choices=("show", "SIGN"), default="show")
    parser.add_argument("--allowed-signers", help="absolute path the owner supplies; required for SIGN")
    args = parser.parse_args()
    require(args.mode == "show" or bool(args.allowed_signers), "SIGN requires --allowed-signers <absolute owner-supplied path>")
    old = checked_inputs()
    date = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    new = proposed(old, date)
    commit_message = message(INPUTS[RECEIPT], hashlib.sha256(new.encode()).hexdigest())
    preview(old, new, commit_message)
    if args.mode == "show":
        print("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network")
    else:
        sign(old, new, commit_message, args.allowed_signers)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, AssertionError, OSError, ValueError) as error:
        print("REFUSING: " + str(error), file=sys.stderr)
        sys.exit(2)
