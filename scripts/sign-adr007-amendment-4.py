#!/usr/bin/env python3
"""ADR-007 Amendment 4 acceptance receipt. Owner-only signing.

Agents may run `show`, NEVER `SIGN`. No push, merge, network or API call.

`show` prints the amendment path, its exact SHA-256, the exact receipt bytes and
what a signature attests. It reads no key and no signing configuration.

`SIGN` runs only in the owner's own interactive terminal. It uses the owner's
existing signing identity exactly as the repository's owner-signing scripts do
(docs/evidence/signing/ on docs/p11-sign-readiness-20261207): git
`user.signingkey` names the owner's public ED25519 key (gpg.format=ssh), an
owner-supplied allowed-signers file names exactly the `owner` principal with
the registered fingerprint, and that file must verify the historical TRUST-R2
receipt commit before anything is signed. SIGN writes the receipt and its
detached SSH signature (`ssh-keygen -Y sign`, namespace below) at the fixed
paths the backend reads, verifies the signature with `ssh-keygen -Y verify`,
and records both files in one owner-signed local commit on the current
`feature/owner-signature-receipts-*` branch, otherwise on
`feature/owner-signature-receipts-<YYYYMMDD>` (America/Chicago date) at HEAD.
"""
from __future__ import annotations

import argparse
import datetime
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
from zoneinfo import ZoneInfo

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
AMENDMENT = "docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md"
AMENDMENT_SHA256 = "01e8ba0cb532a7dd586b7d9fdcc5c40c6a294100f509720aa5783891f36cc51e"
DECISION = "CTO-RELEASE-CONTROL-PROPOSAL-001"
# The fixed repository paths read by
# backend/src/release-authority/release-control-acceptance.helper.ts.
RECEIPT = "backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt"
SIGNATURE = RECEIPT + ".sig"
NAMESPACE = "brightpath-release-control-amendment"
RECEIPT_SCHEMA = "brightpath.release-control-amendment-receipt.v1"
OWNER = "Milton Adina"
EMAIL = "MILTONADINA@users.noreply.github.com"
OWNER_PRINCIPAL = "owner"
# The key that signed the owner's TRUST-R2 (ad4df21b) and TRUST-R4 (e66bf478)
# receipt commits; both are ancestors of this branch.
OWNER_FINGERPRINT = "SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ"
TRUST_R2 = "ad4df21bdafd9add104067bff70efc936832d2dd"
TRUST_R4 = "e66bf478190f6d722a7c077a9589ba638a8a7271"
BRANCH = "feature/owner-signature-receipts-"
TITLE = "docs(owner): ADR-007 Amendment 4 acceptance receipt (signed by the owner)"
# No inherited GIT_* variable (GIT_DIR, GIT_INDEX_FILE, GIT_CONFIG_*, GIT_AUTHOR_*, ...) may redirect what
# is read, committed or verified.
ENV = dict({k: v for k, v in os.environ.items() if not k.startswith("GIT_")}, GIT_OPTIONAL_LOCKS="0", LC_ALL="C")
# Signing and verification always use the system ssh-keygen, never one found on PATH.
SSH_PROGRAM = "gpg.ssh.program=/usr/bin/ssh-keygen"
AGENT_ENV_PREFIXES = ("CLAUDECODE", "CLAUDE_CODE_")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def git_run(*args: str, input: str | None = None) -> subprocess.CompletedProcess[str]:
    """Run git and return the completed process; the caller judges the exit code."""
    return subprocess.run(["git", *args], cwd=ROOT, env=ENV, input=input, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def git(*args: str, input: str | None = None) -> str:
    """Run git, require exit 0 and return stripped stdout text."""
    result = git_run(*args, input=input)
    require(result.returncode == 0, "git " + " ".join(args) + ": " + result.stderr.strip())
    return result.stdout.strip()


def receipt_branch() -> str:
    return BRANCH + datetime.datetime.now(ZoneInfo("America/Chicago")).strftime("%Y%m%d")


def target_branch() -> tuple[str, bool]:
    current = git_run("symbolic-ref", "--quiet", "--short", "HEAD")
    name = current.stdout.strip() if current.returncode == 0 else ""
    if name.startswith(BRANCH):
        return name, False
    branch = receipt_branch()
    existing = git_run("show-ref", "--verify", "--quiet", "refs/heads/" + branch)
    require(existing.returncode in (0, 1), "cannot inspect local branch " + branch)
    require(existing.returncode == 1 or git_run("merge-base", "--is-ancestor", branch, "HEAD").returncode == 0,
            "local branch " + branch + " exists and is not an ancestor of HEAD; refusing to reuse it")
    return branch, True


def select_branch(branch: str) -> None:
    """Attach at HEAD without moving back to an older receipt branch's tree."""
    ref = "refs/heads/" + branch
    existing = git_run("show-ref", "--verify", "--quiet", ref)
    require(existing.returncode in (0, 1), "cannot inspect local branch " + branch)
    if existing.returncode == 1:
        git("switch", "-c", branch)
        return
    previous = git("rev-parse", ref)
    require(git_run("merge-base", "--is-ancestor", previous, "HEAD").returncode == 0,
            "local branch " + branch + " exists and is not an ancestor of HEAD; refusing to reuse it")
    require(not git("for-each-ref", "--format=%(worktreepath)", ref),
            "local branch " + branch + " is checked out in another worktree; refusing to reuse it")
    git("update-ref", ref, "HEAD", previous)
    git("symbolic-ref", "HEAD", ref)


def receipt_bytes() -> bytes:
    """The exact receipt bytes; the backend rebuilds the same bytes and compares."""
    return (RECEIPT_SCHEMA + "\n"
            + "amendment: " + AMENDMENT + "\n"
            + "sha256: " + AMENDMENT_SHA256 + "\n"
            + "decision: " + DECISION + "\n"
            + "signer: " + OWNER_PRINCIPAL + " " + OWNER_FINGERPRINT + "\n").encode()


def checked_amendment() -> bytes:
    require(__debug__, "refusing Python optimized mode; assertions must run")
    require(git("rev-parse", "--show-toplevel") == str(ROOT), "wrong repository root")
    for commit in (TRUST_R2, TRUST_R4):
        git("merge-base", "--is-ancestor", commit, "HEAD")
    path = ROOT / AMENDMENT
    require(path.is_file() and not path.is_symlink(), "amendment is not a regular file")
    data = path.read_bytes()
    require(hashlib.sha256(data).hexdigest() == AMENDMENT_SHA256,
            "amendment bytes differ from the reviewed digest; a new review is required")
    return data


def preview():
    print("Object: ADR-007 Amendment 4 (release-control runtime), decision " + DECISION)
    print("Amendment file: " + AMENDMENT)
    print("Amendment sha256: " + AMENDMENT_SHA256)
    print("Receipt file: " + RECEIPT)
    print("Detached signature file: " + SIGNATURE)
    print("SSH signature namespace: " + NAMESPACE)
    print("Signer: principal '" + OWNER_PRINCIPAL + "', ED25519 key " + OWNER_FINGERPRINT
          + " (the key of the TRUST-R2 and TRUST-R4 receipt commits)")
    print("Exact receipt bytes (sha256 " + hashlib.sha256(receipt_bytes()).hexdigest() + "):")
    print(receipt_bytes().decode(), end="")
    print("A signature attests: the owner accepts ADR-007 Amendment 4 as the exact bytes")
    print("with the sha256 above. It lets a non-practice runtime install the release-control")
    print("authority; it signs no manifest, boot policy or key, admits and enables nothing,")
    print("and does not replace the boot-installation receipt or any WIDEN receipt.")
    print("SIGN uses local branch " + receipt_branch() + " at HEAD (or the current " + BRANCH
          + "* branch) with one owner-signed commit:")
    print("  " + TITLE)
    print("No push or pull request is performed by this script.")
    print("Owner signing configuration: NOT INSPECTED in show; verified only by owner-run SIGN.")


def ssh_keygen(*args, input=None):
    return subprocess.run(["/usr/bin/ssh-keygen", *args], input=input, capture_output=True,
                          env=dict(os.environ, LC_ALL="C"), check=False)


def require_owner_key(path: Path):
    result = ssh_keygen("-l", "-E", "sha256", "-f", str(path))
    lines = result.stdout.decode().splitlines()
    match = re.fullmatch(r"256 (SHA256:[A-Za-z0-9+/]{43}) .+ \(ED25519\)", lines[0]) if len(lines) == 1 else None
    require(result.returncode == 0 and not result.stderr and match is not None
            and match.group(1) == OWNER_FINGERPRINT,
            "key file must contain exactly one registered owner ED25519 key; refusing")


def require_owner_signers(path: Path):
    result = ssh_keygen("-Y", "match-principals", "-I", OWNER_PRINCIPAL, "-f", str(path))
    require(result.returncode == 0 and not result.stderr
            and result.stdout.decode().splitlines() == [OWNER_PRINCIPAL],
            "allowed-signers must contain exactly one entry for the exact owner principal; refusing")
    require_owner_key(path)


def verified_commit(commit: str, allowed: Path) -> bool:
    result = git_run("-c", "gpg.format=ssh", "-c", SSH_PROGRAM, "-c", "gpg.ssh.allowedSignersFile=" + str(allowed),
                 "verify-commit", commit)
    expected = 'Good "git" signature for ' + OWNER_PRINCIPAL + " with ED25519 key " + OWNER_FINGERPRINT
    good = [line for line in result.stderr.splitlines() if line.startswith('Good "')]
    return result.returncode == 0 and good == [expected]


def owner_confirms(phrase: str, what: str) -> bool:
    """Ask on the controlling terminal; refuse agent sessions and background runs (after the TTY check)."""
    require(not any(k.startswith(AGENT_ENV_PREFIXES) for k in os.environ),
            "refusing inside an agent session; the owner signs in his own Terminal")
    require(os.tcgetpgrp(sys.stdin.fileno()) == os.getpgrp(),
            "signing must run in the foreground of the owner's Terminal")
    with open("/dev/tty", "w") as prompt, open("/dev/tty") as answer:
        prompt.write("Type " + phrase + " to sign only " + what + ": ")
        prompt.flush()
        return answer.readline().rstrip("\r\n") == phrase


def config(name):
    result = git_run("config", "--get", name)
    require(result.returncode in (0, 1), "cannot read git config " + name)
    return result.stdout.strip()


def sign(allowed_arg):
    require(not git("status", "--porcelain=v1", "--untracked-files=all"),
            "tree/index must be entirely clean, including untracked files")
    require(not (ROOT / RECEIPT).exists() and not (ROOT / SIGNATURE).exists(),
            "a receipt already exists at the fixed path; refusing to overwrite it")
    branch, create = target_branch()
    require(sys.stdin.isatty() and sys.stdout.isatty() and sys.stderr.isatty(),
            "SIGN requires the owner's interactive Terminal (stdin, stdout and stderr)")
    require(config("user.name") == OWNER and config("user.email") == EMAIL,
            "configure the recorded owner name and email in git first")
    require(config("gpg.format") == "ssh", "owner git signing must use gpg.format=ssh")
    require(config("commit.gpgsign") == "true", "configure commit.gpgsign=true")
    require(config("gpg.ssh.program") in ("", "ssh-keygen", "/usr/bin/ssh-keygen"),
            "custom SSH signing programs are outside this reviewed script")
    key = config("user.signingkey")
    public_path = Path(key).expanduser()
    require(bool(key) and public_path.is_absolute() and public_path.suffix == ".pub",
            "user.signingkey must be an absolute public .pub path; never read a private key")
    require(not public_path.is_symlink() and public_path.resolve() == public_path and public_path.is_file(),
            "user.signingkey must name a regular public key file without symlinks")
    allowed = Path(allowed_arg).expanduser()
    require(allowed.is_absolute() and not allowed.is_symlink() and allowed.resolve() == allowed
            and allowed.is_file(), "allowed-signers path must be absolute, regular and contain no symlinks")
    require(git("var", "GIT_AUTHOR_IDENT").startswith(OWNER + " <" + EMAIL + "> ")
            and git("var", "GIT_COMMITTER_IDENT").startswith(OWNER + " <" + EMAIL + "> "),
            "environment overrides the owner author/committer identity")
    # OpenSSH/Git alone read key and signers bytes. An agent must NEVER execute this mode.
    require_owner_key(public_path)
    require_owner_signers(allowed)
    for commit in (TRUST_R2, TRUST_R4):
        require(verified_commit(commit, allowed),
                "allowed-signers does not verify the historical receipt " + commit + "; refusing")
    phrase = "ACCEPT ADR-007 AMENDMENT 4"
    require(owner_confirms(phrase, "this receipt"), "owner did not confirm the acceptance")
    checked_amendment()
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed during confirmation")
    base = git("rev-parse", "HEAD")
    if create:
        select_branch(branch)
    receipt_path = ROOT / RECEIPT
    receipt_path.parent.mkdir(exist_ok=True)
    receipt_path.write_bytes(receipt_bytes())
    result = ssh_keygen("-Y", "sign", "-f", str(public_path), "-n", NAMESPACE, str(receipt_path))
    require(result.returncode == 0 and (ROOT / SIGNATURE).is_file(),
            "ssh-keygen -Y sign failed; nothing committed; inspect and remove the receipt files")
    result = ssh_keygen("-Y", "verify", "-f", str(allowed), "-I", OWNER_PRINCIPAL, "-n", NAMESPACE,
                        "-s", str(ROOT / SIGNATURE), input=receipt_bytes())
    expected = 'Good "' + NAMESPACE + '" signature for ' + OWNER_PRINCIPAL + " with ED25519 key " + OWNER_FINGERPRINT
    require(result.returncode == 0 and result.stdout.decode().strip() == expected,
            "the new receipt signature does not verify for the owner; DO NOT COMMIT")
    git("add", "--", RECEIPT, SIGNATURE)
    require(sorted(git("diff", "--cached", "--name-only").splitlines()) == sorted([RECEIPT, SIGNATURE]),
            "unexpected staged file; stop and inspect")
    message = (TITLE + "\n\nThe owner accepts ADR-007 Amendment 4 (" + DECISION + ") as the exact bytes of\n"
               + AMENDMENT + "\nsha256 " + AMENDMENT_SHA256 + ".\n"
               + "Receipt sha256 " + hashlib.sha256(receipt_bytes()).hexdigest()
               + ", detached SSH signature (namespace " + NAMESPACE + ").\n"
               + "No manifest, boot policy, key or activation is signed or changed.\n")
    git("-c", "gpg.format=ssh", "-c", SSH_PROGRAM, "-c", "user.signingkey=" + str(public_path),
        "commit", "-S", "--file=-", input=message)
    require(verified_commit("HEAD", allowed), "new commit verification failed; DO NOT PUSH")
    require(sorted(git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").splitlines())
            == sorted([RECEIPT, SIGNATURE]), "commit includes unexpected paths; DO NOT PUSH")
    require(receipt_path.read_bytes() == receipt_bytes(), "receipt changed after signing; DO NOT PUSH")
    require(git("rev-parse", "HEAD^") == base, "the signed commit is not a child of the reviewed HEAD; DO NOT PUSH")
    require(git("rev-parse", "HEAD:" + RECEIPT) == git("hash-object", "--no-filters", "--stdin", input=receipt_bytes().decode()),
            "the committed receipt is not the reviewed bytes; DO NOT PUSH")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed by hooks; DO NOT PUSH")
    print("SIGNED LOCAL COMMIT: " + git("rev-parse", "HEAD"))
    print("Not pushed, not merged, no pull request opened.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", nargs="?", choices=("show", "SIGN"), default="show")
    parser.add_argument("--allowed-signers", help="absolute path the owner supplies; required for SIGN")
    args = parser.parse_args()
    require(args.mode == "show" or bool(args.allowed_signers),
            "SIGN requires --allowed-signers <absolute owner-supplied path>")
    checked_amendment()
    preview()
    if args.mode == "show":
        print("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network")
    else:
        sign(args.allowed_signers)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, AssertionError, OSError, ValueError) as error:
        print("REFUSING: " + str(error), file=sys.stderr)
        sys.exit(2)
