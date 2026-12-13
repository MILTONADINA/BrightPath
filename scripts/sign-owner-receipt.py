#!/usr/bin/env python3
"""Owner signature receipts for reviewed documents. Owner-only signing.

ADR-007: agents never sign. Agents may run `list` and `show`, NEVER `ACCEPT`
or `REJECT`. No push, merge, network or API call.

Each item pins the SHA-256 of the exact bytes the owner reviews. `show` prints
the item, every bound file with its digest, whether it can be signed now, the
exact text a signature writes and the phrase the owner types. It reads no key
and no signing configuration.

`ACCEPT` and `REJECT` run only in the owner's own interactive terminal. They
use, unchanged, the owner-identity helpers of scripts/sign-adr007-amendment-4.py
(the registered ED25519 key, an allowed-signers file that must verify the
owner's TRUST-R2 and TRUST-R4 receipt commits, owner name and email,
gpg.format=ssh, commit.gpgsign=true, a public .pub signing key), ask the owner
to type the item's phrase, write the change and record it in ONE owner-signed
local commit, then verify that commit. The commit goes on the current
`feature/owner-signature-receipts-*` branch, otherwise on
`feature/owner-signature-receipts-<YYYYMMDD>` (America/Chicago date) at HEAD.
An existing dated branch may be reused only if it is an ancestor of HEAD.
Nothing is pushed.
"""
from __future__ import annotations

import argparse
import datetime
import hashlib
import importlib.util
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
_SPEC = importlib.util.spec_from_file_location("a4_signer", ROOT / "scripts" / "sign-adr007-amendment-4.py")
if _SPEC is None or _SPEC.loader is None:
    raise SystemExit("REFUSING: cannot load scripts/sign-adr007-amendment-4.py (the reviewed owner-identity checks)")
A4 = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(A4)
require, git, git_run = A4.require, A4.git, A4.git_run

BRANCH = A4.BRANCH
A3 = "docs/architecture/ADR/ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md"
PROFILE_R2 = "docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md"
OD_MD = "docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md"
OD_JSON = "docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.json"
ADR012 = "docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md"
A5 = "docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md"
A5_STATUS = "Status: DRAFT — NOT ACCEPTED, NOT SIGNED. Drafted 2026-12-11 by an agent under\n"
SIGNED_STATUS = ("Status: REJECTED BY THE OWNER ", "Status: ACCEPTED BY THE OWNER ", "Status: SIGNED — ")
NOTHING = ("It grants no authority, admits or enables nothing, and changes no release profile, "
           "key, boot policy or hosting.")


def adr012_rows(data: bytes) -> str:
    rows = [line for line in data.decode().splitlines() if re.match(r"^\| O[1-6] \| ", line)]
    require(len(rows) == 6, "ADR-012 must hold exactly the six decision rows O1-O6")
    return "\n".join(["| # | Decision | Recommended default |", "| --- | --- | --- |", *rows])


def profile_r2_stale(data: bytes) -> list[str]:
    """Still-binding pins (sections 2, 5 and 10) whose bytes in this checkout differ; fail closed on any other digest line."""
    pins, unparsed = [], []
    for number, line in enumerate(data.decode().splitlines(), 1):
        if not re.search(r"[0-9a-f]{64}", line):
            continue
        match = (re.match(r"^\| [^|]+ \| `(?:<set>|origin/dev):([^`]+)` \| `([0-9a-f]{64})` \|\s*$", line)
                 or re.match(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$", line))
        if match:
            pins.append(match.groups())
            continue
        match = re.match(r"^\| \d+ \| [^|]+ \| `([^`]+)` \| `([0-9a-f]{64})` \| (yes|no)\b[^|]*\|\s*$", line)
        if match:
            if match.group(3) == "yes":
                pins.append(match.groups()[:2])
            continue
        unparsed.append(str(number))
    require(not unparsed, "PROFILE-R2 digest lines not understood (" + ", ".join(unparsed) + "); refusing")
    require(len(pins) >= 30, "PROFILE-R2 pin tables not found; refusing")
    stale = []
    for path, pinned in pins:
        target = ROOT / path
        actual = hashlib.sha256(target.read_bytes()).hexdigest() if target.is_file() else "missing"
        if actual != pinned:
            stale.append(path + " pinned " + pinned[:12] + " now " + actual[:12])
    return sorted(set(stale))


def profile_r2_section8(data: bytes) -> list[str]:
    """PROFILE-R2 says it is not ready for signature while its section 8 lists open work."""
    lines = data.decode().splitlines()
    heading = "## 8. Not ready for signature until"
    marked = [line for line in lines if line.startswith("## 8.")]
    if marked == ["## 8. Signature readiness: no open items"]:
        return []
    require(lines.count(heading) == 1 and marked == [heading],
            "PROFILE-R2 section 8 is not in its reviewed form; refusing until it is reviewed again")
    start = lines.index(heading) + 1
    end = next((i for i in range(start, len(lines)) if lines[i].startswith("## ")), len(lines))
    open_items = [line.split(".")[0] for line in lines[start:end] if re.match(r"^\d+\. ", line)]
    return ["section 8 still lists " + str(len(open_items)) + " open items (" + ", ".join(open_items)
            + ") before signature" if open_items else "section 8 is present but lists no item; it must be"
            " retitled 'Signature readiness: no open items' by a reviewed change"]


def signed_state(item: dict) -> str:
    """Non-empty when the owner has already signed this item in this tree."""
    for spec in item["modes"].values():
        target = ROOT / spec["path"]
        if spec["kind"] == "new" and target.exists():
            return "receipt exists at " + spec["path"]
        if spec["kind"] == "edit" and target.is_file():
            status = next((line for line in target.read_text().splitlines() if line.startswith("Status: ")), "")
            if status.startswith(SIGNED_STATUS):
                return spec["path"] + ": " + status
    return ""


def reviewed_draft_item(title: str, path: str, digest: str, phrase: str) -> dict:
    """Use the existing owner-only edit ceremony, never a runtime signature."""
    old = "Status: DRAFT — NOT ACCEPTED, NOT SIGNED."
    def outcome(mode: str, date: str) -> str:
        return ("Status: " + mode + " BY THE OWNER " + date
                + " — SIGNED (document decision only; activates nothing).\n\n"
                + "Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED.")
    return {
        "title": title,
        "pins": {path: digest},
        "modes": {
            "ACCEPT": {"phrase": "ACCEPT " + phrase, "kind": "edit", "path": path,
                       "old": old, "new": lambda date: outcome("ACCEPTED", date)},
            "REJECT": {"phrase": "REJECT " + phrase, "kind": "edit", "path": path,
                       "old": old, "new": lambda date: outcome("REJECTED", date)},
        },
    }


ITEMS = {
    "A3": {
        "title": "ADR-007 Amendment 3 (pre-principal ceremonies and system mail)",
        "pins": {A3: "19b48ca6c568afb80b8a90d4218cd5410b7e1f598e36b10244f7d6af135376a4"},
        "refused": {"ACCEPT": "the draft says it is not signing-ready (lines 90-91), and its new PRE_PRINCIPAL ids "
                              "contradict Amendment 4's 'exactly three' boot baseline; a new amendment carries them"},
        "modes": {"REJECT": {
            "phrase": "REJECT ADR-007 AMENDMENT 3", "kind": "edit", "path": A3,
            "old": "Status: DRAFT — NOT ACCEPTED, NOT SIGNED. CTO-MAIL-ADMISSION-001 permits\n",
            "new": lambda date: (
                "Status: REJECTED BY THE OWNER " + date + " — SIGNED. This draft grants no authority;\n"
                "any of its operations needs a new amendment and a new owner signature.\n\n"
                "Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. CTO-MAIL-ADMISSION-001 permits\n")}},
    },
    "A5": {
        "title": "ADR-007 Amendment 5 (four pre-principal operations for the first school, rows 4, 6 and 11)",
        "pins": {A5: "8f43a9fef2351291718147f348a8abadf93179c28e9ef9ff6ac5dcae03b451a7"},
        "modes": {
            "ACCEPT": {"phrase": "ACCEPT ADR-007 AMENDMENT 5", "kind": "edit", "path": A5, "old": A5_STATUS,
                       "new": lambda date: (
                           "Status: ACCEPTED BY THE OWNER " + date + " — SIGNED. Enabling any of its operations\n"
                           "still needs everything under 'What is still required after signing'.\n\n"
                           "Draft status before the decision: " + A5_STATUS[len("Status: "):])},
            "REJECT": {"phrase": "REJECT ADR-007 AMENDMENT 5", "kind": "edit", "path": A5, "old": A5_STATUS,
                       "new": lambda date: (
                           "Status: REJECTED BY THE OWNER " + date + " — SIGNED. This draft grants no authority.\n\n"
                           "Draft status before the decision: " + A5_STATUS[len("Status: "):])}},
    },
    "PROFILE-R2": {
        "title": "PROFILE-R2 owner-approval receipt (FIRST_SCHOOL_PORTAL_V1)",
        "pins": {PROFILE_R2: "a35339845fd68054ae3053dcae97a27121c92023e821516048b7e8fef04251a6"},
        "blocked": lambda: (profile_r2_stale((ROOT / PROFILE_R2).read_bytes())
                            + profile_r2_section8((ROOT / PROFILE_R2).read_bytes())),
        "modes": {
            "ACCEPT": {"phrase": "CONFIRM PROFILE-R2", "kind": "edit", "path": PROFILE_R2,
                       "old": "Status: DRAFT — NOT SIGNED\n",
                       "new": lambda date: "Status: SIGNED — PROFILE-R2 CONFIRMED " + date
                       + " (design acceptance; activates nothing)\n"},
            "REJECT": {"phrase": "REJECT PROFILE-R2", "kind": "edit", "path": PROFILE_R2,
                       "old": "Status: DRAFT — NOT SIGNED\n",
                       "new": lambda date: "Status: SIGNED — PROFILE-R2 REJECTED " + date + "\n"}},
    },
    "OWNER-DECISIONS": {
        "title": "Owner decision record OWNER_DECISIONS_2026-10-07 (ratification)",
        "pins": {OD_MD: "3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95",
                 OD_JSON: "d2674bae514e36bbe9029880fb252f64e8900350228cddaa926857ea15835009"},
        "modes": {"ACCEPT": {
            "phrase": "RATIFY OWNER DECISIONS 2026-10-07", "kind": "new",
            "path": "docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07_RATIFICATION_RECEIPT.md",
            "heading": "OWNER_DECISIONS_2026-10-07 ratification receipt",
            "status": "SIGNED — OWNER DECISIONS 2026-10-07 RATIFIED (activates nothing)",
            "statement": lambda: (
                "The owner ratifies, as the owner's own, every decision recorded under the 2026-10-07 delegation\n"
                "in these exact bytes. Each named receipt in that record (PROFILE-R1, PROFILE-R2, TRUST-R1 to\n"
                "TRUST-R4 and the addenda) keeps its own status: this receipt signs none of them."),
            "files": [OD_MD, OD_JSON]}},
    },
    "ADR012-O1-O6": {
        "title": "ADR-012 native session custody, decisions O1-O6",
        "pins": {ADR012: "27859e197162e55cdae331ebe08a783965521fa0c8cd6e6019743f166580414e"},
        "modes": {"ACCEPT": {
            "phrase": "CONFIRM ADR-012 O1-O6", "kind": "new",
            "path": "docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md",
            "heading": "ADR-012 decisions O1-O6 receipt",
            "status": "SIGNED — ADR-012 O1-O6 CONFIRMED (decision record; ADR-012 stays Proposed; activates nothing)",
            "statement": lambda: (
                "The owner confirms ADR-012 decisions O1-O6 at their recommended defaults, as recorded in these\n"
                "exact bytes (decided in chat on 2026-11-20). This does not accept ADR-012: acceptance still needs\n"
                "O11 (the native threat model Accepted, F1-F15 pass, D1-D6 exist). It adds no Custody-Evidence\n"
                "marker and signs no native release-profile approval.\n\n" + adr012_rows((ROOT / ADR012).read_bytes())),
            "files": [ADR012]}},
    },
}
ITEMS.update({
    "OWNER-INVITE-002": reviewed_draft_item(
        "Exact platform administrator-invitation contract (not runtime activation)",
        "docs/product/owner-decisions/OWNER-INVITE-002-PLATFORM-ADMIN-INVITATION.draft.md",
        "bb024001233ae8080feabaaa67bce56757617ea462b6d2f507c722d7d5ea0f9f", "OWNER-INVITE-002"),
    "TRUST-R5": reviewed_draft_item(
        "Amendment 5 successor to TRUST-R4 (four named ids; activates nothing)",
        "docs/product/owner-decisions/ADR007_TRUST_R5_FIRST_SCHOOL_RECEIPT.draft.md",
        "c0bfbd3bb24cc9393c5d6f9d565053f84479ff9d494bfc25c5eccff983e3dbfe", "TRUST-R5"),
    "A5-MANIFEST": reviewed_draft_item(
        "A5 publication manifest procedure ONLY (not an artifact or manifest signature)",
        "docs/product/receipts/A5-PUBLICATION-MANIFEST.draft.md",
        "47dd4601552a81c1bf0243b48513bdb95c9099176a2b9ae2bd195398720d7b21", "A5 MANIFEST PROCEDURE"),
    "A5-ACTIVATION": reviewed_draft_item(
        "A5 activation procedure ONLY (not target-specific live-activation approval)",
        "docs/product/receipts/A5-ACTIVATION-STEP.draft.md",
        "6faf66677a8c034f395df755271cc49c0354b89d800ab02e962d06fea94ab30e", "A5 ACTIVATION PROCEDURE"),
})


def signature_date() -> str:
    return datetime.datetime.now().astimezone().strftime("%Y-%m-%d %Z")


def checked_pins(item: dict) -> None:
    require(__debug__, "refusing Python optimized mode; assertions must run")
    require(git("rev-parse", "--show-toplevel") == str(ROOT), "wrong repository root")
    for commit in (A4.TRUST_R2, A4.TRUST_R4):
        git("merge-base", "--is-ancestor", commit, "HEAD")
    for path, digest in item["pins"].items():
        target = ROOT / path
        require(target.is_file() and not target.is_symlink(), path + " is not a regular file")
        require(hashlib.sha256(target.read_bytes()).hexdigest() == digest,
                path + " bytes differ from the reviewed digest; a new review is required")


def new_bytes(spec: dict, date: str, head: str) -> bytes:
    """The exact bytes the signature writes at spec['path']."""
    if spec["kind"] == "edit":
        data = (ROOT / spec["path"]).read_bytes().decode()
        require(data.count(spec["old"]) == 1, "the status text to replace is not present exactly once")
        return data.replace(spec["old"], spec["new"](date)).encode()
    lines = ["# " + spec["heading"], "", "Status: " + spec["status"],
             "Signer: Milton Adina (accountable owner, OWNER-DOC-001)",
             "Signature: this file's introducing commit, SSH-signed with the owner's registered signing key"
             " (ED25519 " + A4.OWNER_FINGERPRINT + ")",
             "Provenance: written by `scripts/sign-owner-receipt.py` in the owner's own terminal after the owner"
             " typed the confirmation phrase; no agent ran the signing command",
             "Signature date: " + date, "Reviewed source commit: " + head, "",
             spec["statement"](), "", "| File | SHA-256 |", "| --- | --- |"]
    lines += ["| `" + p + "` | `" + hashlib.sha256((ROOT / p).read_bytes()).hexdigest() + "` |"
              for p in spec["files"]]
    lines += ["", "This receipt binds only the bytes above. " + NOTHING, ""]
    return "\n".join(lines).encode()


def preview(key: str, item: dict, blocked: list[str]) -> None:
    print("Item: " + key + " | " + item["title"])
    for path, digest in item["pins"].items():
        print("File: " + path + "\n  sha256 " + digest)
    print("Signable now: " + ("NO:\n  " + "\n  ".join(blocked) if blocked else "yes"))
    for mode, reason in item.get("refused", {}).items():
        print("Not offered: " + mode + " (" + reason + ")")
    date, head = signature_date(), git("rev-parse", "HEAD")
    for mode, spec in item["modes"].items():
        print("--- " + mode + ": type exactly '" + spec["phrase"] + "'; writes " + spec["path"])
        if spec["kind"] == "edit":
            print("replaces: " + spec["old"] + "with:\n" + spec["new"](date), end="")
        else:
            print(new_bytes(spec, date, head).decode(), end="")
    print("A signature is ONE owner-signed local commit on " + A4.receipt_branch()
          + " (or the current " + BRANCH + "* branch); "
          "no push, merge or pull request. " + NOTHING)


def target_branch() -> tuple[str, bool]:
    return A4.target_branch()


def sign(key: str, item: dict, mode: str, allowed_arg: str) -> None:
    spec = item["modes"][mode]
    require(not git("status", "--porcelain=v1", "--untracked-files=all"),
            "tree/index must be entirely clean, including untracked files")
    require(spec["kind"] != "new" or not (ROOT / spec["path"]).exists(),
            "a receipt already exists at " + spec["path"] + "; refusing to overwrite it")
    branch, create = target_branch()
    require(sys.stdin.isatty() and sys.stdout.isatty() and sys.stderr.isatty(),
            "signing requires the owner's interactive Terminal (stdin, stdout and stderr)")
    require(A4.config("user.name") == A4.OWNER and A4.config("user.email") == A4.EMAIL,
            "configure the recorded owner name and email in git first")
    require(A4.config("gpg.format") == "ssh", "owner git signing must use gpg.format=ssh")
    require(A4.config("commit.gpgsign") == "true", "configure commit.gpgsign=true")
    require(A4.config("gpg.ssh.program") in ("", "ssh-keygen", "/usr/bin/ssh-keygen"),
            "custom SSH signing programs are outside this reviewed script")
    signing_key = A4.config("user.signingkey")
    public_path = Path(signing_key).expanduser()
    require(bool(signing_key) and public_path.is_absolute() and public_path.suffix == ".pub",
            "user.signingkey must be an absolute public .pub path; never read a private key")
    require(not public_path.is_symlink() and public_path.resolve() == public_path and public_path.is_file(),
            "user.signingkey must name a regular public key file without symlinks")
    allowed = Path(allowed_arg).expanduser()
    require(allowed.is_absolute() and not allowed.is_symlink() and allowed.resolve() == allowed
            and allowed.is_file(), "allowed-signers path must be absolute, regular and contain no symlinks")
    require(git("var", "GIT_AUTHOR_IDENT").startswith(A4.OWNER + " <" + A4.EMAIL + "> ")
            and git("var", "GIT_COMMITTER_IDENT").startswith(A4.OWNER + " <" + A4.EMAIL + "> "),
            "environment overrides the owner author/committer identity")
    # OpenSSH/Git alone read key and signers bytes. An agent must NEVER execute this mode.
    A4.require_owner_key(public_path)
    A4.require_owner_signers(allowed)
    for commit in (A4.TRUST_R2, A4.TRUST_R4):
        require(A4.verified_commit(commit, allowed),
                "allowed-signers does not verify the historical receipt " + commit + "; refusing")
    date, head = signature_date(), git("rev-parse", "HEAD")
    payload = new_bytes(spec, date, head)
    print("Exact bytes to be written at " + spec["path"] + " (sha256 " + hashlib.sha256(payload).hexdigest() + "):")
    print(payload.decode(), end="" if payload.endswith(b"\n") else "\n")
    require(A4.owner_confirms(spec["phrase"], "these bytes"), "owner did not confirm")
    checked_pins(item)
    require(mode != "ACCEPT" or not item.get("blocked") or not item["blocked"](),
            "the receipt is no longer signable; refusing")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed during confirmation")
    require(git("rev-parse", "HEAD") == head, "HEAD moved during confirmation")
    target = ROOT / spec["path"]
    target.write_bytes(payload)
    git("add", "--", spec["path"])
    require(git("diff", "--cached", "--name-only").splitlines() == [spec["path"]],
            "unexpected staged file; stop and inspect")
    if create:
        A4.select_branch(branch)
    message = ("docs(owner): " + key + " " + mode + " receipt (signed by the owner)\n\n"
               + item["title"] + ": " + mode + " by the owner, typed phrase '" + spec["phrase"] + "'.\n"
               + "".join("Reviewed " + p + " sha256 " + d + ".\n" for p, d in item["pins"].items())
               + "Written " + spec["path"] + " sha256 " + hashlib.sha256(payload).hexdigest() + ".\n"
               + "Reviewed source commit " + head + ". " + NOTHING + "\n")
    git("-c", "gpg.format=ssh", "-c", A4.SSH_PROGRAM, "-c", "user.signingkey=" + str(public_path),
        "commit", "-S", "--file=-", input=message)
    signed = git("rev-parse", "HEAD")
    require(A4.verified_commit(signed, allowed), "new commit verification failed; DO NOT PUSH")
    require(git("rev-parse", signed + "^") == head, "the signed commit is not a child of the reviewed HEAD; DO NOT PUSH")
    require(git("ls-tree", signed, "--", spec["path"]).split()[:3]
            == ["100644", "blob", git("hash-object", "--no-filters", "--stdin", input=payload.decode())],
            "the committed file is not the reviewed bytes; DO NOT PUSH")
    require(git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").splitlines() == [spec["path"]],
            "commit includes unexpected paths; DO NOT PUSH")
    require(target.read_bytes() == payload, "receipt changed after signing; DO NOT PUSH")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed by hooks; DO NOT PUSH")
    print("SIGNED LOCAL COMMIT on " + branch + ": " + signed)
    print("Not pushed, not merged, no pull request opened.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("item", nargs="?", default="list", choices=("list", *ITEMS))
    parser.add_argument("mode", nargs="?", default="show", choices=("show", "ACCEPT", "REJECT"))
    parser.add_argument("--allowed-signers", help="absolute path the owner supplies; required to sign")
    args = parser.parse_args()
    if args.item == "list":
        for key, item in ITEMS.items():
            print(key + ": " + item["title"] + " | modes: " + ", ".join(item["modes"]))
        return
    item = ITEMS[args.item]
    done = signed_state(item)
    if done:
        require(args.mode == "show", args.item + " is already signed by the owner (" + done + "); nothing to sign")
        print("Item: " + args.item + " | " + item["title"] + "\nAlready signed by the owner: " + done)
        print("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network")
        return
    if args.mode != "show":
        require(args.mode in item["modes"], args.mode + " is not offered for " + args.item + ": "
                + item.get("refused", {}).get(args.mode, "no such decision for this item"))
        require(bool(args.allowed_signers), "signing requires --allowed-signers <absolute owner-supplied path>")
    checked_pins(item)
    blocked = item["blocked"]() if "blocked" in item else []
    if args.mode == "show":
        preview(args.item, item, blocked)
        print("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network")
        return
    require(args.mode != "ACCEPT" or not blocked, args.item + " is not signable: " + "; ".join(blocked))
    sign(args.item, item, args.mode, args.allowed_signers)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, AssertionError, OSError, ValueError) as error:
        print("REFUSING: " + str(error), file=sys.stderr)
        sys.exit(2)
