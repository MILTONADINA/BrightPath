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
import subprocess
import sys
import tempfile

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
A2 = "docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md"
TM_NATIVE = "docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md"
ADR011 = "docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md"
INVARIANTS = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
NATIVE_RECEIPT = "docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md"
A2_STATUS = "Status: DRAFT — NOT SIGNED\n"
CHANNEL_OLD = ("In FIRST_SCHOOL_PORTAL_V1 every user\n"
               "operation names the BFF_SESSION channel only. A Bearer-class or second channel, or a missing\n"
               "channel, fails, and Bearer-class operations stay disabled until the custody decision is accepted.")
CHANNEL_NEW = ("Portal operations name BFF_SESSION only. Native operations name BEARER only, and only\n"
               "those listed by the signed native release profile may be enabled. Each operation names exactly\n"
               "one channel per surface. A missing or second channel fails. A Bearer-class operation stays\n"
               "disabled while no native release profile is approved.")
FALSIFIER_OLD = "or a V1\noperation naming a channel other than BFF_SESSION, while the tests below pass."
FALSIFIER_NEW = ("or a portal operation naming a channel other than BFF_SESSION, a native operation naming\n"
                 "a channel other than BEARER, a missing or second channel on either surface, or a Bearer-class\n"
                 "operation enabled without an approved native release profile, while the tests below pass.")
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
    for spec in (edit for mode in item["modes"].values() for edit in mode_edits(mode)):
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


# OWNER-CELLS-ROW17 (register row 17, BP-ACADEMIC-SUBJECT-001). The draft and the
# patch live only in the packet folder; the signed receipt and the two cells come
# into existence only in the owner's signed commit.
ROW17_PACKET = "docs/evidence/owner-cells-packet-20261223"
ROW17_DRAFT = ROW17_PACKET + "/OWNER-CELLS-ROW17.draft.md"
ROW17_PATCH = ROW17_PACKET + "/cells.patch"
ROW17_RECEIPT = "docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md"
ROW17_REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
ROW17_CATALOGUE = "backend/src/locale-policy/locale-policy-operations.catalogue.ts"
# Each target as it is (before) and as cells.patch leaves it (after).
ROW17_TARGET_ROWS = {path + " (" + when + " cells.patch)": (path, when)
                     for path in (ROW17_REGISTER, ROW17_CATALOGUE) for when in ("before", "after")}
ROW17_BOUND = (ROW17_PATCH, ROW17_PACKET + "/rebind.patch", ROW17_PACKET + "/refresh-coverage-pin.py",
               "docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py", *ROW17_TARGET_ROWS)
ROW17_DRAFT_SHA256 = "0753fca38b2d6cc4e98e68e2d6d1afef4c081642f6f832862f3d930ac178bc89"
ROW17_PATCH_SHA256 = "51ba3e3e489c6f99ebfa52baea3891d05b79f98cc3a1589093aeb918c14dfba4"
ROW17_STATUS = "Status: DRAFT, NOT SIGNED."


def row17_incomplete() -> str:
    """Why the packet cannot be shown or accepted; empty once the degraded-network evidence is named."""
    lines = [line for line in (ROOT / ROW17_DRAFT).read_text().splitlines() if "EVIDENCE-DEGRADED-PORTAL" in line]
    if len(lines) != 1:
        return "the draft must hold exactly one EVIDENCE-DEGRADED-PORTAL line"
    named = re.fullmatch(r"- EVIDENCE-DEGRADED-PORTAL: `(apps/portal/src/[A-Za-z0-9_./-]+\.degraded\.test\.tsx)`"
                         r" at dev commit `([0-9a-f]{40})`", lines[0])
    if not named or ".." in named.group(1):
        return ("the degraded-network test of SubjectVersionsPage.tsx is MISSING or not one backticked "
                "apps/portal/src/**.degraded.test.tsx path with its full dev commit id (" + lines[0] + ")")
    target = ROOT / named.group(1)
    if not target.is_file() or target.is_symlink():
        return named.group(1) + " does not exist"
    if not re.search(r"SubjectVersionsPage['\"]", target.read_text()):
        return named.group(1) + " does not import SubjectVersionsPage"
    commit = named.group(2)
    if A4.git_run("merge-base", "--is-ancestor", commit, "refs/remotes/origin/dev").returncode != 0:
        return "commit " + commit[:12] + " is not an ancestor of origin/dev (git fetch origin dev if that ref is old)"
    if A4.git_run("merge-base", "--is-ancestor", commit, "HEAD").returncode != 0:
        return "commit " + commit[:12] + " is not in this branch: merge origin/dev first"
    held = subprocess.run(["git", "cat-file", "blob", commit + ":" + named.group(1)], cwd=ROOT, env=A4.ENV,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if held.returncode != 0 or held.stdout != target.read_bytes():
        return named.group(1) + " differs from the bytes at dev commit " + commit[:12]
    return ""


def row17_stale() -> list[str]:
    """Bytes the draft binds that differ in this tree."""
    rows = dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|\s*$", (ROOT / ROW17_DRAFT).read_text(), re.M))
    require(sorted(rows) == sorted(ROW17_BOUND), "the draft's Bound bytes table must name exactly "
            + ", ".join(ROW17_BOUND))
    stale = []
    for name, pinned in rows.items():
        path, when = ROW17_TARGET_ROWS.get(name, (name, ""))
        target = ROOT / path
        if when == "after" and not stale:  # only once every "before" matches does the patch mean anything
            actual = hashlib.sha256(patched(ROW17_PATCH, path)).hexdigest()
        elif when == "after":
            continue
        else:
            actual = hashlib.sha256(target.read_bytes()).hexdigest() if target.is_file() else "missing"
        if actual != pinned:
            stale.append(name + " is " + actual[:12] + ", the draft names " + pinned[:12])
    return stale


def row17_receipt(mode: str, date: str) -> bytes:
    data = (ROOT / ROW17_DRAFT).read_bytes().decode()
    require(data.count(ROW17_STATUS) == 1, ROW17_DRAFT + ": the draft status line is not present exactly once")
    return data.replace(ROW17_STATUS, "Status: " + mode + " BY THE OWNER " + date
                        + " — SIGNED (document decision only; activates nothing for production).\n\n"
                        + "Draft status before the decision: DRAFT, NOT SIGNED.").encode()


def patched(patch: str, path: str) -> bytes:
    """The bytes of `path` after the pinned patch, computed in a temporary copy; this tree is not written."""
    text = (ROOT / patch).read_text()
    targets = re.findall(r"^diff --git a/(\S+) b/\S+$", text, re.M)
    require(sorted(targets) == sorted([ROW17_REGISTER, ROW17_CATALOGUE]),
            patch + " must change exactly the register and the code table")
    with tempfile.TemporaryDirectory(prefix="bp-owner-patch-") as directory:
        for target in targets:
            copy = Path(directory) / target
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes((ROOT / target).read_bytes())
        # The ceiling stops git from treating an enclosing repository as the patch root.
        result = subprocess.run(["git", "apply", "--whitespace=nowarn", str(ROOT / patch)], cwd=directory,
                                env=dict(A4.ENV, GIT_CEILING_DIRECTORIES=str(Path(directory).parent)),
                                text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        require(result.returncode == 0, patch + " does not apply: " + result.stderr.strip())
        data = (Path(directory) / path).read_bytes()
    require(data != (ROOT / path).read_bytes(), patch + " changes nothing in " + path)
    return data


def patch_hunks(patch: str, path: str) -> str:
    parts = (ROOT / patch).read_text().split("diff --git ")
    return "".join("diff --git " + part for part in parts if part.startswith("a/" + path + " "))


def mode_edits(spec: dict) -> list[dict]:
    return spec["edits"] if spec["kind"] == "multi" else [spec]


def accepted_design_terms() -> str:
    return "- **Acceptance terms:** ADR-012 Amendment A2 (`" + A2 + "`); acceptance is not activation.\n"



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
        "pins": {PROFILE_R2: "66664b623cb37fc5e40eb48bf84b0e3b49d51526fa3381b0d8d6a1cb4de7da08"},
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
    "ADR012-A2": {
        "title": "ADR-012 Amendment A2 (Flutter at v1 launch; design acceptance, not activation)",
        "pins": {
            A2: "66d0d914e2070a7ae49ebed98d5760236aa0fec826db3d13b311a7105aea0b01",
            ADR012: "27859e197162e55cdae331ebe08a783965521fa0c8cd6e6019743f166580414e",
            TM_NATIVE: "d5f9b8cc9cab6963f79c834821eaba94a7b455ef2f85529df20b24da69c92134",
            ADR011: "303fa6ba2faba9ee1180334d8e270c4c8e343584cb8e4c3a25cbd374bf4271fe",
            INVARIANTS: "99a1604ad3a2475e3a669f6e97b6cbb1bd31e25ec0ff268dd49f31ce06bee76d",
        },
        "modes": {
            "ACCEPT": {"phrase": "ACCEPT ADR-012 AMENDMENT A2", "kind": "multi", "path": A2, "edits": [
                {"kind": "edit", "path": A2, "old": A2_STATUS,
                 "new": lambda date: "Status: ACCEPTED BY THE OWNER " + date + " — SIGNED\n"},
                {"kind": "edit", "path": TM_NATIVE,
                 "old": "- **Status:** Proposed — awaiting owner acceptance\n",
                 "new": lambda date: "- **Status:** Accepted\n" + accepted_design_terms()},
                {"kind": "edit", "path": ADR012,
                 "old": "- **Status:** Proposed — owner decisions O1-O11 recorded 2026-11-20 (recommended defaults); "
                        "ADR acceptance follows O11 (threat model Accepted, F1-F15 pass, D1-D6 exist)\n",
                 "new": lambda date: "- **Status:** Accepted\nCustody-Evidence: INV-SEC-022\n" + accepted_design_terms()},
                {"kind": "edit", "path": ADR011,
                 "old": "- **Status:** Proposed. CTO recommends acceptance (2026-11-18); awaiting owner approval. "
                        "Implementation may proceed locally behind a disabled profile.\n",
                 "new": lambda date: "- **Status:** Accepted\n" + accepted_design_terms()},
                {"kind": "edit", "path": INVARIANTS, "replacements": [
                    {"old": CHANNEL_OLD, "new": lambda date: CHANNEL_NEW},
                    {"old": FALSIFIER_OLD, "new": lambda date: FALSIFIER_NEW}]},
                {"kind": "new", "path": NATIVE_RECEIPT,
                 "heading": "OWNER-IDENTITY-001-NATIVE-CUSTODY under OWNER-NATIVE-SECURITY-001",
                 "status": "SIGNED — native custody design ACCEPTED (activates nothing)",
                 "statement": lambda: (
                     "The owner accepts TM-NATIVE-SESSION-CUSTODY and ADR-012 as Accepted custody evidence under\n"
                     "INV-SEC-022, on the terms of ADR-012 Amendment A2. ADR-011 is Accepted but must still be built.\n"
                     "Flutter ships at v1 launch. O10 is No for v1; pre-re-authentication work is undeliverable\n"
                     "and counts in the profile RPO. O11 separates acceptance from activation. O1-O9 do not change.\n"
                     "F1-F16, F18, F19, D1-D7, the push-inert proof and the named O17 iOS Simulator deviations\n"
                     "remain profile evidence obligations. No native release-profile approval is signed here.\n"
                     "A second owner signature is needed after the activation evidence exists."),
                 "files": [A2, ADR012, TM_NATIVE, ADR011, INVARIANTS],
                 "result_files": [A2, ADR012, TM_NATIVE, ADR011, INVARIANTS]},
            ]},
            "REJECT": {"phrase": "REJECT ADR-012 AMENDMENT A2", "kind": "edit", "path": A2,
                       "old": A2_STATUS,
                       "new": lambda date: "Status: REJECTED BY THE OWNER " + date + " — SIGNED\n"},
        },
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
        "6faf66677a8c034f395df755271cc49c0354b89d800ab02e962d06fea94ab30e", "A5 ACTIVATION PROCEDURE"),    "A7": reviewed_draft_item(
        "ADR-007 Amendment 7: cohort-change route, boot policy v4, bound invitation step-up (activates nothing)",
        "docs/architecture/ADR/ADR-007-AMENDMENT-7-COHORT-CHANGE-ROUTE.draft.md",
        "de7c131d02670690a1e9f3a8ff37f1a379afba3caa473d5c38984aa7cbe5ee82", "ADR-007 AMENDMENT 7"),
    "OWNER-CELLS-1218": reviewed_draft_item(
        "Three first-school register cells APPLIES (STRUCT-GLOBAL-AC-PENDING; activates nothing)",
        "docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md",
        "fa3dc34bb8e5c3fe847f74814a5f5e11e62a814cb189a0bf763ff1dd7d157abb", "OWNER CELLS 1218"),
})


ITEMS["OWNER-CELLS-ROW17"] = {
    "title": "Register row 17 cells AC-005 and AC-006 APPLIES (STRUCT-GLOBAL-AC-PENDING; activates nothing for production)",
    "pins": {ROW17_DRAFT: ROW17_DRAFT_SHA256, ROW17_PATCH: ROW17_PATCH_SHA256},
    "incomplete": row17_incomplete,
    "blocked": row17_stale,
    "modes": {
        "ACCEPT": {"phrase": "ACCEPT OWNER CELLS ROW 17", "kind": "multi", "path": ROW17_RECEIPT, "edits": [
            {"kind": "new", "path": ROW17_RECEIPT, "render": lambda date: row17_receipt("ACCEPTED", date)},
            {"kind": "patch", "path": ROW17_REGISTER, "patch": ROW17_PATCH},
            {"kind": "patch", "path": ROW17_CATALOGUE, "patch": ROW17_PATCH},
        ]},
        "REJECT": {"phrase": "REJECT OWNER CELLS ROW 17", "kind": "new", "path": ROW17_RECEIPT,
                   "render": lambda date: row17_receipt("REJECTED", date)},
    },
}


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


def replacements(spec: dict) -> list[dict]:
    return spec["replacements"] if "replacements" in spec else [spec]


def new_bytes(spec: dict, date: str, head: str, written: dict | None = None) -> bytes:
    """The exact bytes the signature writes at spec['path']."""
    if spec["kind"] == "patch":
        return patched(spec["patch"], spec["path"])
    if "render" in spec:
        return spec["render"](date)
    if spec["kind"] == "edit":
        data = (ROOT / spec["path"]).read_bytes().decode()
        for edit in replacements(spec):
            require(data.count(edit["old"]) == 1,
                    spec["path"] + ": the old text to replace is not present exactly once")
        for edit in replacements(spec):
            data = data.replace(edit["old"], edit["new"](date))
        return data.encode()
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
    if spec.get("result_files"):
        require(written is not None, "result digests require the complete prepared decision")
        lines += ["", "Resulting Accepted documents (same signed commit):", "", "| File | SHA-256 |", "| --- | --- |"]
        lines += ["| `" + p + "` | `" + hashlib.sha256(written[p]).hexdigest() + "` |"
                  for p in spec["result_files"]]
    lines += ["", "This receipt binds only the bytes above. " + NOTHING, ""]
    return "\n".join(lines).encode()


def prepare_changes(spec: dict, date: str, head: str) -> dict[str, bytes]:
    """Validate every input before any write (INV-VERIFY-172)."""
    edits = mode_edits(spec)
    require(len({edit["path"] for edit in edits}) == len(edits), "duplicate decision path")
    for edit in edits:
        target = ROOT / edit["path"]
        require(target.resolve() == target and not target.is_symlink(), "decision path must not contain symlinks")
        require(target.parent.is_dir(), "decision parent directory is missing")
        if edit["kind"] == "new":
            require(not target.exists(), "a receipt already exists at " + edit["path"] + "; refusing to overwrite it")
        else:
            require(edit["kind"] in ("edit", "patch") and target.is_file(), "decision target must be a regular file")
    changes = {}
    for edit in edits:
        if edit["kind"] in ("edit", "patch"):
            changes[edit["path"]] = new_bytes(edit, date, head)
    for edit in edits:
        if edit["kind"] == "new":
            changes[edit["path"]] = new_bytes(edit, date, head, changes)
    return changes


def print_changes(spec: dict, date: str, changes: dict[str, bytes]) -> None:
    for edit in mode_edits(spec):
        path = edit["path"]
        print("Exact change at " + path + " (result sha256 " + hashlib.sha256(changes[path]).hexdigest() + "):")
        if edit["kind"] == "patch":
            print(patch_hunks(edit["patch"], path), end="")
        elif edit["kind"] == "edit":
            for replacement in replacements(edit):
                print("replaces (UTF-8):\n" + replacement["old"] + "\nwith (UTF-8):\n" + replacement["new"](date))
        else:
            print(changes[path].decode(), end="")


def preview(key: str, item: dict, blocked: list[str]) -> None:
    print("Item: " + key + " | " + item["title"])
    for path, digest in item["pins"].items():
        print("File: " + path + "\n  sha256 " + digest)
    print("Signable now: " + ("NO:\n  " + "\n  ".join(blocked) if blocked else "yes"))
    for mode, reason in item.get("refused", {}).items():
        print("Not offered: " + mode + " (" + reason + ")")
    date, head = signature_date(), git("rev-parse", "HEAD")
    prepared = {mode: prepare_changes(spec, date, head) for mode, spec in item["modes"].items()}
    for mode, spec in item["modes"].items():
        print("--- " + mode + ": type exactly '" + spec["phrase"] + "'; writes " + spec["path"])
        print_changes(spec, date, prepared[mode])
    print("A signature is ONE owner-signed local commit on " + A4.receipt_branch()
          + " (or the current " + BRANCH + "* branch); "
          "no push, merge or pull request. " + NOTHING)


def target_branch() -> tuple[str, bool]:
    return A4.target_branch()


def sign(key: str, item: dict, mode: str, allowed_arg: str) -> None:
    spec = item["modes"][mode]
    require(not git("status", "--porcelain=v1", "--untracked-files=all"),
            "tree/index must be entirely clean, including untracked files")
    date, head = signature_date(), git("rev-parse", "HEAD")
    changes = prepare_changes(spec, date, head)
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
    print_changes(spec, date, changes)
    require(A4.owner_confirms(spec["phrase"], "these bytes"), "owner did not confirm")
    checked_pins(item)
    require(mode != "ACCEPT" or not item.get("blocked") or not item["blocked"](),
            "the receipt is no longer signable; refusing")
    require(not git("status", "--porcelain=v1", "--untracked-files=all"), "tree changed during confirmation")
    require(git("rev-parse", "HEAD") == head, "HEAD moved during confirmation")
    require(prepare_changes(spec, date, head) == changes, "decision bytes changed during confirmation")
    paths = sorted(changes)
    message = ("docs(owner): " + key + " " + mode + " receipt (signed by the owner)\n\n"
               + item["title"] + ": " + mode + " by the owner, typed phrase '" + spec["phrase"] + "'.\n"
               + "".join("Reviewed " + p + " sha256 " + d + ".\n" for p, d in item["pins"].items())
               + "".join("Written " + p + " sha256 " + hashlib.sha256(changes[p]).hexdigest() + ".\n" for p in paths)
               + "Reviewed source commit " + head + ". " + NOTHING + "\n")
    originals = {p: (ROOT / p).read_bytes() if (ROOT / p).exists() else None for p in paths}
    index = Path(git("rev-parse", "--git-path", "index"))
    if not index.is_absolute():
        index = ROOT / index
    index_bytes = index.read_bytes()
    try:
        for path, payload in changes.items():
            (ROOT / path).write_bytes(payload)
        git("add", "--", *paths)
        require(git("diff", "--cached", "--name-only").splitlines() == paths,
                "unexpected staged file; stop and inspect")
        if create:
            A4.select_branch(branch)
        git("-c", "gpg.format=ssh", "-c", A4.SSH_PROGRAM, "-c", "user.signingkey=" + str(public_path),
            "commit", "-S", "--file=-", input=message)
    except (RuntimeError, OSError, ValueError):
        require(git("rev-parse", "HEAD") == head, "commit exists after failure; DO NOT PUSH; inspect without rewriting history")
        for path, original in originals.items():
            target = ROOT / path
            if original is None:
                target.unlink(missing_ok=True)
            else:
                target.write_bytes(original)
        index.write_bytes(index_bytes)
        raise
    signed = git("rev-parse", "HEAD")
    require(A4.verified_commit(signed, allowed), "new commit verification failed; DO NOT PUSH")
    require(git("rev-parse", signed + "^") == head, "the signed commit is not a child of the reviewed HEAD; DO NOT PUSH")
    for path, payload in changes.items():
        require(git("ls-tree", signed, "--", path).split()[:3]
                == ["100644", "blob", git("hash-object", "--no-filters", "--stdin", input=payload.decode())],
                "the committed file is not the reviewed bytes; DO NOT PUSH")
        require((ROOT / path).read_bytes() == payload, "receipt changed after signing; DO NOT PUSH")
    require(git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").splitlines() == paths,
            "commit includes unexpected paths; DO NOT PUSH")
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
    if args.mode != "REJECT" and "incomplete" in item:
        # Before any pin, key or configuration read: a REJECT changes no cell and stays offered.
        missing = item["incomplete"]()
        require(not missing, args.item + " is incomplete: " + missing)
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