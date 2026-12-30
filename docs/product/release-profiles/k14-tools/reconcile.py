#!/usr/bin/env python3
"""Reconcile the two FIRST_SCHOOL_PORTAL_V1 subset review records (LB-06-K14, LB-06-F03).

Reads (never edits): the first record (.json), the K14 blind record (.json), the
product requirement register (.csv), and digests the decisions file, spec, profile
and R4 source. Writes FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json and .md in
docs/product/release-profiles/. Approves nothing, settles no register cell, writes
no receipt.

Run from the repository root:
    python3 docs/product/release-profiles/k14-tools/reconcile.py --write  # write + print counts
    python3 docs/product/release-profiles/k14-tools/reconcile.py --check  # exit 1 if outputs drifted

Exactly one of --check or --write is required. Any other argument list (no flag, --help, an
unknown flag, both flags) is refused with exit 2 before anything is read or written
(INV-VERIFY-221): the outputs are pinned receipt inputs, so writing is never a default.

Rules (LB-06-K14 reconciliation rule and LB-06-F03 rule, as applied here):
  - Row verdicts: equal -> that verdict; different -> the stricter one
    (ACCEPT < ACCEPT_WITH_CHANGES < REJECT). A control with no first-record
    verdict field is NOT_COMPARABLE; the K14 verdict is carried as the conservative value.
  - Cells: AGREE only when both records propose the same normalised value
    (APPLIES, or N/A:<receipt token>). Agreed APPLIES -> APPLIES; agreed N/A ->
    N/A:<token> proposed, receipt not issued. Any disagreement, a missing proposal,
    or a first-record BLOCKED cell -> PENDING with a reason.
  - LB-06-F03: an exclusion or MISFIT removal stands only where BOTH records class the
    acceptance ID PARTIAL or MISFIT. The K14 record gives no per-ID class, so no
    removal stands on this reconciliation; every first-record PARTIAL/MISFIT stays attached.
"""
import csv
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
RP = ROOT / "docs/product/release-profiles"
R1_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json"
K14_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json"
OUT_JSON = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json"
OUT_MD = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md"
REG_PATH = ROOT / "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
SPEC_PATH = ROOT / "docs/product/PRODUCT_SPEC.md"
PROFILE_PATH = RP / "FIRST_SCHOOL_PORTAL_V1.md"
R4_PATH = ROOT / "docs/architecture/BLUEPRINT_RECONCILIATION.json"
DEC_PATH = ROOT / "docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md"
BRIEF_COMMIT = "1033ef052"
BRIEF_PATH = "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md"

# Digests the brief v2 (section 5) binds to. The R5 value is the full decisions file.
EXPECTED = {
    "R1": (PROFILE_PATH, "44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2"),
    "R2": (SPEC_PATH, "34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2"),
    "R3": (REG_PATH, "5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3"),
    "R4": (R4_PATH, "af1b87eb724b477db0b87cd6c159dd40190887514761581ed2f51d4ae40b26a4"),
    "R5": (DEC_PATH, "3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95"),
}
RANK = {"ACCEPT": 0, "ACCEPT_WITH_CHANGES": 1, "REJECT": 2}
ACS = ["AC-%03d" % i for i in range(1, 14)]
REG_COL = {ac: "BP_GLOBAL_" + ac.replace("-", "_") for ac in ACS}


NOT_IN_REGISTER = "NOT IN REGISTER"

# Subject cells the owner settled APPLIES after the brief, each by a named signed
# owner receipt (STRUCT-GLOBAL-AC-PENDING, OWNER-ONLY). They stay in the brief's
# subject with their reconciled value; register_current shows the register.
# Fail-closed: the receipt's ACCEPT must be in a commit carrying a valid owner SSH
# signature, bound to the exact packet bytes (scripts/owner-cells-accept.py signed,
# INV-AUTHZ-323; a Status line alone is never trusted), and the register APPLIES.
OWNER_CELLS_RECEIPT = "docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md"
OWNER_SETTLED = {
    ("BP-INVITATION-ISSUE-001", "AC-005"): OWNER_CELLS_RECEIPT,
    ("BP-ACADEMIC-LEVEL-001", "AC-005"): OWNER_CELLS_RECEIPT,
    ("BP-ACADEMIC-LEVEL-001", "AC-006"): OWNER_CELLS_RECEIPT,
}

_OWNER_ACCEPT = []


def owner_accept_verified():
    """Run the owner-signature verifier once; never trust the receipt's Status line."""
    if not _OWNER_ACCEPT:
        result = subprocess.run([sys.executable, "-I", str(ROOT / "scripts" / "owner-cells-accept.py"), "signed"],
                                cwd=ROOT, capture_output=True, text=True, check=False)
        assert result.returncode == 0, (result.stdout + result.stderr).strip()
        _OWNER_ACCEPT.append(True)
    return _OWNER_ACCEPT[0]


def brief_pending(reg, rid, ac):
    """True for a register PENDING cell, or a subject cell a signed owner receipt settled."""
    value = reg[rid].get(REG_COL[ac])
    receipt = OWNER_SETTLED.get((rid, ac))
    if receipt is None:
        return value == "PENDING"
    assert owner_accept_verified(), f"{receipt}: no verified owner-signed ACCEPT"
    assert value == "APPLIES", f"{rid}/{ac}: owner-settled cell reads {value!r} in the register"
    return True


def register_label(rid, reg):
    return "(register)" if rid in reg else "(not in register)"


def register_label_problems(payload, md_text, reg):
    """Stored outputs whose register labels contradict the current register.

    Independent of how the outputs were generated: it reads the stored JSON and
    MD and the live register, so a hard-coded label cannot pass --check.
    """
    problems = []
    for x in payload.get("cells_not_in_register", []):
        rid, ac = x["row_or_control"], x["criterion"]
        if rid in reg:
            want = reg[rid].get(REG_COL.get(ac, ""), None)
            if x["register_current"] != want:
                problems.append(f"{rid}/{ac}: register_current {x['register_current']!r}, register has {want!r}")
        elif x["register_current"] != NOT_IN_REGISTER:
            problems.append(f"{rid}/{ac}: register_current {x['register_current']!r}, row is not in the register")
    for r in payload.get("rows", []) + payload.get("cells_not_in_register", []):
        rid, group = r.get("id") or r.get("row_or_control"), r.get("group", "")
        if "(not in register)" in group and rid in reg:
            problems.append(f"{rid}: group {group!r}, but the register has the row")
        elif "(register)" in group and "(not in register)" not in group and rid not in reg:
            problems.append(f"{rid}: group {group!r}, but the register lacks the row")
    for line in md_text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) > 1 and "(not in register)" in cells[1] and cells[0] in reg:
            problems.append(f"MD row {cells[0]}: {cells[1]!r}, but the register has the row")
    return sorted(set(problems))


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_file(path):
    return sha256_bytes(path.read_bytes())


def brief_bytes():
    out = subprocess.run(["git", "show", f"{BRIEF_COMMIT}:{BRIEF_PATH}"], cwd=ROOT,
                         capture_output=True)
    return out.stdout if out.returncode == 0 else None


def norm_r1(cell):
    d = cell["disposition"]
    if d == "APPLICABLE":
        return "APPLIES"
    if d == "NOT_APPLICABLE":
        return "N/A:" + cell["receipt_group"]
    return "PENDING"  # BLOCKED: stays PENDING until the open decision settles it


def load_inputs():
    r1 = json.loads(R1_PATH.read_text())
    k14 = json.loads(K14_PATH.read_text())
    with REG_PATH.open(newline="") as fh:
        reg = {r["requirement_id"]: r for r in csv.DictReader(fh)}
    return r1, k14, reg


def build():
    r1, k14, reg = load_inputs()
    digests = []
    for key, (path, expected) in EXPECTED.items():
        got = sha256_file(path)
        digests.append({"id": key, "path": str(path.relative_to(ROOT)), "sha256": got,
                        "expected_by_brief_v2": expected, "match": got == expected})
    bb = brief_bytes()
    brief_sha = sha256_bytes(bb) if bb is not None else None
    digests.append({"id": "R6", "path": f"{BRIEF_PATH} @ {BRIEF_COMMIT}", "sha256": brief_sha,
                    "expected_by_brief_v2": None, "match": None,
                    "note": "read with git show; not present in this checkout; K14 record cites commit 00a85e5, which this clone does not contain"})

    k14_rows = {r["id"]: r for r in k14["rows"]}
    k14_ctrl = {c["id"]: c for c in k14["controls"]}
    r1_rows = {r["requirement_id"]: r for r in r1["rows"]}
    r1_ctrl = {c["requirement_id"]: c for c in r1["controls"]}
    r1_cond = {c["requirement_id"]: c for c in r1["list_b_conditional"]}
    r1_cell = {c["cell_id"]: c for c in r1["cells"]}

    fit = {}
    for a in r1["ac_fit_list_a"] + r1["ac_fit_controls"]:
        fit.setdefault(a["requirement_id"], []).append(a)

    def fit_summary(rid):
        items = fit.get(rid, [])
        c = Counter(a["fit"] for a in items)
        return {"FIT": c.get("FIT", 0), "PARTIAL": c.get("PARTIAL", 0),
                "MISFIT": c.get("MISFIT", 0), "META": c.get("META", 0),
                "partial_or_misfit_ids": [a["ac_id"] for a in items if a["fit"] in ("PARTIAL", "MISFIT")]}

    # Subject: first-record rows and conditional rows are compared by ID.
    list_a = [r["id"] for r in k14["rows"] if r["group"] == "list_A"]
    added_reg = [r["id"] for r in k14["rows"] if r["group"] == "added_list_A"]
    cond_grade = [r["id"] for r in k14["rows"] if r["group"] == "conditional_grade"]
    onboard = [r["id"] for r in k14["rows"] if r["group"] == "added_onboarding"]
    third = [r["id"] for r in k14["rows"] if r["group"] == "proposed_by_ruling"]
    controls = [c["id"] for c in k14["controls"]]
    assert sorted(list_a) == sorted(r1_rows), "list A IDs differ between records"
    assert sorted(controls) == sorted(k14_ctrl)
    for rid in r1_cond:
        assert rid in k14_rows, rid
    f02_ctrl = [c["id"] for c in k14["controls"] if c["group"] == "F02_added"]

    def group_of(rid):
        # Register membership is read from the register, never hard-coded: a row
        # the K14 record created may have been appended to the register later.
        if rid in list_a:
            return "list_A"
        if rid in added_reg:
            return "added_list_A (register)"
        if rid in cond_grade:
            return "conditional_grade"
        if rid in onboard:
            return "added_onboarding " + register_label(rid, reg)
        if rid in third:
            return "proposed third row " + register_label(rid, reg)
        return "control"

    # ---- register-pending universe (the cells the brief counts) ----
    subject_ids = list_a + added_reg + cond_grade + controls
    universe = []
    for rid in subject_ids:
        if rid not in reg:
            continue
        for ac in ACS:
            if brief_pending(reg, rid, ac):
                universe.append((rid, ac))
    assert len(universe) == 346, len(universe)

    def k14_value(rid, ac):
        src = k14_rows.get(rid) or k14_ctrl.get(rid)
        if not src or ac not in (src.get("cells") or {}):
            return None
        return src["cells"][ac]["proposed"]

    def r1_entry(rid, ac):
        return r1_cell.get(f"{rid}/{ac}")

    def first_missing_reason(rid):
        if rid in f02_ctrl:
            return "added by LB-06-F02 after the first record; not in the first record's subject"
        if rid in ("BP-FEE-POLICY-DRAFT-001", "BP-FEE-POLICY-PUBLISH-001"):
            return "added by LB-06-F06 after the first record; first record did not review it"
        if rid in onboard:
            return "row created by LB-06-F01; first record did not review it"
        return "first record did not propose this cell"

    cells = []
    for rid, ac in universe:
        r1e = r1_entry(rid, ac)
        r1v = norm_r1(r1e) if r1e else None
        k1 = k14_value(rid, ac)
        entry = {"row_or_control": rid, "group": group_of(rid), "criterion": ac,
                 "register_current": reg[rid][REG_COL[ac]], "first_record": r1v,
                 "first_record_disposition": r1e["disposition"] if r1e else None,
                 "k14": k1}
        if r1v is None and k1 is None:
            entry.update(status="NO_PROPOSAL", reconciled="PENDING", reason="neither record proposes this cell")
        elif r1v is None:
            entry.update(status="K14_ONLY", reconciled="PENDING", reason=first_missing_reason(rid))
        elif k1 is None:
            entry.update(status="FIRST_ONLY", reconciled="PENDING", reason="K14 record does not propose this cell")
        elif r1v == k1:
            if r1v == "APPLIES":
                entry.update(status="AGREE", reconciled="APPLIES", reason="")
            else:
                entry.update(status="AGREE", reconciled=r1v + " (proposed; receipt not issued)", reason="")
        else:
            if r1e is not None and r1e["disposition"] == "BLOCKED":
                why = "first record BLOCKED on an open decision (its branch is pre-written); K14 proposes " + k1
            elif r1v.startswith("N/A") and k1.startswith("N/A"):
                why = f"receipt reference differs: first record {r1v}, K14 {k1}"
            elif r1v == "APPLIES":
                why = f"first record APPLIES, K14 {k1}"
            else:
                why = f"first record {r1v}, K14 {k1}"
            entry.update(status="DISAGREE", reconciled="PENDING", reason=why)
        cells.append(entry)

    # Cells the records propose on values the register already holds as APPLIES.
    outside = []
    for rid in subject_ids:
        if rid not in reg:
            continue
        for ac in ACS:
            if brief_pending(reg, rid, ac):
                continue
            r1e = r1_entry(rid, ac)
            if r1e is None:
                continue
            k1 = k14_value(rid, ac)
            r1v = norm_r1(r1e)
            outside.append({"row_or_control": rid, "criterion": ac,
                            "register_current": reg[rid][REG_COL[ac]],
                            "first_record": r1v, "k14": k1,
                            "status": "AGREE" if r1v == k1 else "DISAGREE",
                            "reconciled": "PENDING (proposed change from register APPLIES; no edit made)"
                            if r1v != k1 else reg[rid][REG_COL[ac]]})

    # Cells for rows the K14 record created (the first record did not review them).
    # Whether each row is in the register now is read from the register.
    not_reg = []
    for rid in onboard + third:
        src = k14_rows[rid]
        for ac, v in sorted((src.get("cells") or {}).items()):
            if rid in reg:
                current = reg[rid][REG_COL[ac]]
                reason = "row created by the review; no first-record proposal; register row added later, cell " + current
            else:
                current = NOT_IN_REGISTER
                reason = "row created by the review; no first-record proposal; cell not yet in register"
            not_reg.append({"row_or_control": rid, "group": group_of(rid), "criterion": ac,
                            "register_current": current, "first_record": None,
                            "k14": v["proposed"], "status": "K14_ONLY_NEW_ROW",
                            "reconciled": "PENDING", "reason": reason})

    # ---- rows ----
    def verdict_pair(first, k):
        if first is None:
            return "NO_FIRST_VERDICT", k
        if first == k:
            return "AGREE", first
        return "DISAGREE", max(first, k, key=lambda v: RANK[v])

    row_out = []
    for rid in list_a + [r for r in cond_grade + added_reg if r in k14_rows]:
        first_src = r1_rows.get(rid) or r1_cond.get(rid)
        first_v = (first_src or {}).get("verdict")
        k_v = k14_rows[rid]["verdict"]
        agree, recon = verdict_pair(first_v, k_v)
        cs = [c for c in cells if c["row_or_control"] == rid]
        row_out.append({
            "id": rid, "group": group_of(rid),
            "first_verdict": first_v, "k14_verdict": k_v,
            "verdict_agreement": agree, "reconciled_verdict": recon,
            "first_fit": fit_summary(rid),
            "lb_f03": "ATTACHED: no ID is classed PARTIAL or MISFIT by both records" if fit.get(rid) else "no first-record fit data",
            "cells": dict(Counter(c["status"] for c in cs)),
            "k14_objection_head": (k14_rows[rid].get("objections") or [""])[0][:220],
            "first_reason_head": ((first_src or {}).get("verdict_reason") or "")[:220],
        })
    # Rows only the K14 record covers
    for rid in onboard + third + [r for r in added_reg + cond_grade if r not in r1_rows and r not in r1_cond]:
        if rid in k14_rows and not any(x["id"] == rid for x in row_out):
            row_out.append({"id": rid, "group": group_of(rid), "first_verdict": None,
                            "k14_verdict": k14_rows[rid]["verdict"], "verdict_agreement": "NO_FIRST_VERDICT",
                            "reconciled_verdict": k14_rows[rid]["verdict"], "first_fit": fit_summary(rid),
                            "lb_f03": "no first-record fit data", "cells": dict(Counter(c["status"] for c in cells if c["row_or_control"] == rid)),
                            "k14_objection_head": (k14_rows[rid].get("objections") or [""])[0][:220],
                            "first_reason_head": ""})

    ctrl_out = []
    for cid in controls:
        k_v = k14_ctrl[cid]["verdict"]
        first_rec = r1_ctrl.get(cid)
        cs = [c for c in cells if c["row_or_control"] == cid]
        ctrl_out.append({
            "id": cid, "group": k14_ctrl[cid]["group"],
            "first_verdict": None,
            "first_note": (first_rec or {}).get("short"),
            "k14_verdict": k_v,
            "verdict_agreement": "NOT_COMPARABLE" if first_rec else "NO_FIRST_RECORD",
            "reconciled_verdict": k_v,
            "first_fit": fit_summary(cid),
            "lb_f03": "ATTACHED: no ID is classed PARTIAL or MISFIT by both records" if fit.get(cid) else "no first-record fit data",
            "cells": dict(Counter(c["status"] for c in cs)),
            "k14_objection_head": (k14_ctrl[cid].get("objections") or [""])[0][:220],
        })

    # ---- counts ----
    def cnt(lst, key):
        return dict(Counter(x[key] for x in lst))

    subj_cells = cells
    agreed_applies = sum(1 for c in cells if c["status"] == "AGREE" and c["reconciled"] == "APPLIES")
    agreed_na = sum(1 for c in cells if c["status"] == "AGREE" and c["reconciled"].startswith("N/A"))
    by_group = {}
    for c in cells:
        g = by_group.setdefault(c["group"], Counter())
        g[c["status"]] += 1
    counts = {
        "register_pending_cells_in_subject": len(universe),
        "list_A_rows": len(list_a),
        "list_A_verdict_agree": sum(1 for r in row_out if r["id"] in list_a and r["verdict_agreement"] == "AGREE"),
        "list_A_verdict_disagree": sum(1 for r in row_out if r["id"] in list_a and r["verdict_agreement"] == "DISAGREE"),
        "list_A_reconciled_verdicts": cnt([r for r in row_out if r["id"] in list_a], "reconciled_verdict"),
        "first_record_verdicts_list_A": cnt([r for r in row_out if r["id"] in list_a], "first_verdict"),
        "k14_verdicts_list_A": cnt([r for r in row_out if r["id"] in list_a], "k14_verdict"),
        "conditional_and_added_rows_with_first_verdict": sum(1 for r in row_out if r["id"] not in list_a and r["first_verdict"] is not None),
        "conditional_and_added_rows_k14_only": sum(1 for r in row_out if r["first_verdict"] is None),
        "controls_subject": len(controls),
        "controls_first_verdict_present": sum(1 for c in r1["controls"] if "verdict" in c),
        "controls_not_in_first_record": sum(1 for c in ctrl_out if c["verdict_agreement"] == "NO_FIRST_RECORD"),
        "controls_NOT_COMPARABLE": sum(1 for c in ctrl_out if c["verdict_agreement"] == "NOT_COMPARABLE"),
        "controls_k14_verdicts": cnt(ctrl_out, "k14_verdict"),
        "cells_status": dict(Counter(c["status"] for c in cells)),
        "cells_agree_APPLIES": agreed_applies,
        "cells_agree_NA_receipt_not_issued": agreed_na,
        "cells_reconciled_PENDING": sum(1 for c in cells if c["reconciled"] == "PENDING"),
        "cells_by_group": {g: dict(v) for g, v in by_group.items()},
        "cells_outside_pending_universe": len(outside),
        "cells_not_in_register_K14_only": len(not_reg),
        "brief_section_10_reproduced": None,
    }
    counts["cells_agree_or_disagree_pending_subject"] = {
        "AGREE": counts["cells_status"].get("AGREE", 0),
        "DISAGREE_or_one_sided": sum(counts["cells_status"].get(k, 0) for k in ("DISAGREE", "FIRST_ONLY", "K14_ONLY", "NO_PROPOSAL")),
    }

    # Section 10 of the brief, recomputed here (N/A-free narrow/wide/wide+C5 counts).
    narrow = sum(1 for rid in list_a for ac in ACS if brief_pending(reg, rid, ac))
    c14 = [rid for rid in controls if k14_ctrl[rid]["group"] in ("C1", "C2", "C3", "C4")]
    c5 = ["BP-EXPORT-001", "BP-EXPORT-DOWNLOAD-001", "BP-FILE-CAPABILITY-CUSTODY-001", "BP-FILE-REVOCATION-BOUNDARY-001"]
    wide = narrow + sum(1 for rid in c14 for ac in ACS if brief_pending(reg, rid, ac))
    wide5 = wide + sum(1 for rid in c5 for ac in ACS if brief_pending(reg, rid, ac))
    counts["brief_section_10_reproduced"] = {"narrow": narrow, "wide": wide, "wide_with_C5": wide5}

    # Receipt tokens: a token is issuable only if no cell referencing it is in conflict.
    tokens = {}
    for c in cells + outside:
        named = {v[4:] for v in (c.get("first_record"), c.get("k14")) if v and v.startswith("N/A:")}
        for tok in sorted(named):
            t = tokens.setdefault(tok, {"agree": 0, "conflict": 0, "cells": []})
            if c["status"] == "AGREE":
                t["agree"] += 1
                t["cells"].append(f"{c['row_or_control']}/{c['criterion']}")
            else:
                t["conflict"] += 1
    receipts = []
    for tok, t in sorted(tokens.items()):
        receipts.append({"token": tok, "agreed_cells": t["agree"], "conflicting_cells": t["conflict"],
                         "issuable_if_owner_accepts": t["conflict"] == 0 and t["agree"] > 0,
                         "cells": t["cells"]})

    # Self-checks of this tool (not repository gates): the counts must match the brief and the records.
    assert len(universe) == 346
    assert sum(counts["cells_status"].values()) == 346, counts["cells_status"]
    assert counts["brief_section_10_reproduced"] == {"narrow": 72, "wide": 288, "wide_with_C5": 311}
    assert counts["cells_not_in_register_K14_only"] == 39
    enrol = [r for r in row_out if r["id"] == "BP-ENROLMENT-CREATE-001"][0]
    assert enrol["reconciled_verdict"] == "REJECT", enrol  # stricter verdict wins
    assert all(r["lb_f03"].startswith("ATTACHED") for r in row_out if r["first_fit"]["partial_or_misfit_ids"])
    assert sum(1 for c in cells if c["status"] == "AGREE" and c["reconciled"] == "PENDING") == 0
    return {
        "digests": digests, "rows": row_out, "controls": ctrl_out, "cells": cells,
        "cells_outside_pending_universe": outside, "cells_not_in_register": not_reg,
        "counts": counts, "receipt_tokens": receipts,
        "r1_findings": r1["findings"], "k14_findings": k14["findings"],
        "r1_control_note_count": len(r1["controls"]),
        "first_record_status": r1["status"], "k14_status": k14["status"],
    }


# Merged findings. Severity follows the category rule in AGENTS.md: high = tenant isolation,
# money, auth/session or official-record integrity; medium = correctness or contract;
# low = record hygiene or style. Every R1:F-xx and K14:K14-Fxx id must appear in one item.
MERGED = [
    dict(id="M-01", severity="high (official-record integrity)", kind="OWNER+ENG",
         title="Learner onboarding: composite outcome or split; enrolment prerequisite undefined",
         raised=["R1:F-01", "K14:K14-F04", "K14:K14-F17"],
         record_status="both (same substance: onboarding structure); records disagree on the remedy",
         action="Owner: keep the composite (54 rows, with a written reason) or split enrolment into a third batch row (55 rows, +13 cells). Engineering: enumerate the status set in the BP-ENROLMENT-CREATE-001 prerequisite and resolve AC 0470-R04. Reconciled ENROLMENT-CREATE-001 verdict is REJECT (first record), the stricter of the two."),
    dict(id="M-02", severity="high (auth/session)", kind="OWNER",
         title="BP-SESSION-REVOKE-001: AC 0154-R01 attached as absence test or moved to case exclusion",
         raised=["K14:K14-F02", "R1:F-11"],
         record_status="conflict: K14 keeps 0154-R01 attached (LB-06-F03); first record proposes the LB-06-F11 reading (case exclusion)",
         action="Owner rules. Until then the clause stays attached under the LB-06-F03 rule (no record classes it as an exclusion by both sides)."),
    dict(id="M-03", severity="high (official-record integrity: blindness)", kind="OWNER",
         title="K14 blind record: disclosed read of decision entry LB-10-ACCEPT",
         raised=["K14:K14-F01"], record_status="K14 only",
         action="Owner rules whether the K14 record stands. K14 says it is void under brief section 5 unless ruled. Every K14-dependent value in this reconciliation is provisional until then."),
    dict(id="M-04", severity="high (tenant access control)", kind="OWNER+ENG",
         title="Tenant restriction lift and the ungoverned entitlement end",
         raised=["R1:F-10", "R1:F-05", "K14:K14-F05"],
         record_status="both on the missing lift transition; first record also flags the entitlement end (F-05)",
         action="Owner: lift inside BP-TENANT-RESTRICT-001 or a new BP-TENANT-RESTRICT-LIFT-001 (+1 row, +13 cells). Owner: confirm restrict and lift are the only lever at launch (LB-06-F05, no suspend or cancel row). Engineering: the outcome text names lift."),
    dict(id="M-05", severity="high (money)", kind="OWNER+ENG",
         title="BP-PAYMENT-REVERSAL-001 scope: manual only, or bank return and cheque too",
         raised=["R1:F-04", "K14:K14-F09"],
         record_status="both want a reversal path; they differ on the scope the AC names (provider wording)",
         action="Owner: confirm scope (K14: manual reversal only; a bank return or chargeback is recorded manually). First record: bank transfers and cheques need reversal (LB-07 methods). Engineering: align AC text to the chosen scope."),
    dict(id="M-06", severity="high (money)", kind="ENG",
         title="Invoice obligations bind the learner; issue only from a published fee-policy version",
         raised=["R1:F-06", "R1:F-19", "K14:K14-F06"],
         record_status="both (payer wording); first record also flags the publish path, now added by LB-06-F06",
         action="Engineering: remove the payer obligation from the BP-INVOICE-ISSUE-001 AC (LB-06-F19) and tie issue to a published fee-policy version (LB-06-F06). The two fee rows were not reviewed by the first record."),
    dict(id="M-07", severity="high (official-record integrity)", kind="ENG+OWNER",
         title="Grade publication: audience by capability; guardian cases; appeal standing",
         raised=["K14:K14-F07", "K14:K14-F23", "R1:Q4"],
         record_status="both ACCEPT_WITH_CHANGES; they differ on wording (K14: absence tests in the row; first record: case exclusions under LB-04 option A)",
         action="Engineering: define the audience by capability and assignment (PENDING-BOUND-EDITS item 3) and state the learner and guardian cases as absence tests or exclusions. Owner: whether the school's policy names an appeal stage (then BP-GRADE-APPEAL-001 is enabled and its AC restated)."),
    dict(id="M-08", severity="medium (correctness)", kind="ENG+OWNER",
         title="Seat-capacity race text shared by BLUEPRINT-0050 R01, R02 and R03",
         raised=["K14:K14-F08"], record_status="K14 only; the race text is outside both records' excerpts and is not verified here",
         action="Read the R01 to R03 AC text in PRODUCT_SPEC.md before deciding attachment. K14 proposes detaching R01 (CALENDAR) and R03 (ASSIGNMENT) and keeping R02 on COHORT."),
    dict(id="M-09", severity="high (auth/session clauses among the non-fits)", kind="OWNER+ENG",
         title="Acceptance-ID fit under LB-06-F03: no removal stands on this reconciliation",
         raised=["R1:F-03", "R1:F-18", "K14:K14-F18"],
         record_status="first record classes every ID (list A 94 PARTIAL, 31 MISFIT; controls 30 PARTIAL, 10 MISFIT); K14 classes none per ID",
         action="K14 must class each acceptance ID FIT, PARTIAL or MISFIT before any exclusion or removal can meet the two-record test. Until then each PARTIAL or MISFIT clause stays attached. The eight safety clauses stay as absence tests in any case."),
    dict(id="M-10", severity="medium (contract)", kind="OWNER+ENG",
         title="F02 control prerequisites: legacy-credential control adds nothing while J-C05 holds; BFF control adds CSRF and Origin denial",
         raised=["K14:K14-F18"], record_status="K14 only; the first record predates LB-06-F02 and did not review the two controls",
         action="Owner: accept or reject the LB-06-F02 reversal condition for BP-LEGACY-CREDENTIAL-RETIREMENT-001, and keep BP-BLUEPRINT-0381-BFF-001 (K14: it adds denial no dependent row states)."),
    dict(id="M-11", severity="medium (contract: labels)", kind="OWNER+ENG",
         title="Register disposition label APPROVED_REQUIREMENT on rows in an unapproved profile",
         raised=["K14:K14-F11", "R1:Q7"],
         record_status="both: labels are not evidence; first record gives fresh verdicts",
         action="Owner decides the label for rows in an unapproved profile (K14 checklist item 10). Engineering changes the register after that. This reconciliation does not edit the register."),
    dict(id="M-12", severity="medium (contract)", kind="ENG",
         title="Attendance and grade draft are online-only in the portal",
         raised=["R1:F-16", "K14:K14-F16"],
         record_status="both; the AC-005 cells are kept with the online boundary as the evidence target",
         action="Engineering: state online-only in the row text of BP-ATTENDANCE-CAPTURE-001, BP-ATTENDANCE-COMMIT-001 and BP-GRADE-DRAFT-001 (LB-06-F16, LB-18)."),
    dict(id="M-13", severity="high (tenant isolation)", kind="ENG",
         title="Operator audit search covers control-plane facts only",
         raised=["R1:F-09", "K14:K14-F15"],
         record_status="both; same remedy",
         action="Engineering: name the limit in BP-AUDIT-SEARCH-001 ('control-plane facts only, never school content', LB-06-F09). LB-21 must prove the operator is denied school-content operations."),
    dict(id="M-14", severity="medium (privacy)", kind="ENG+OWNER",
         title="BP-CRASH-EVENT-001: breadcrumbs, screenshots and provider routing are absent by design",
         raised=["K14:K14-F10"],
         record_status="K14 only; the first record carries the row as conditional (BLOCKED on LB-26) without a separate finding",
         action="Engineering: record the absent items as absence tests and keep backend scrubbed error reports only (LB-26 option A). Owner confirms LB-26 option A."),
    dict(id="M-15", severity="medium (privacy)", kind="OWNER",
         title="BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009)",
         raised=["K14:K14-F22"],
         record_status="both leave the cells unsettled: first record BLOCKED; K14 N/A:RG-C3-addendum, effective only once the addendum is signed",
         action="Owner or counsel: the addendum receipt under J-C21, on the planning branch 'rights requests are handled manually through the school' (a planning assumption, not a legal conclusion). Cells stay PENDING until then."),
    dict(id="M-16", severity="high (auth/session: Bearer reachability)", kind="OWNER+ENG",
         title="Native controls C4: N/A basis, and 15 inherited APPLIES cells",
         raised=["R1:Q5", "K14:Q5"],
         record_status="both propose N/A for the native controls on ADR-007-A7(i); they disagree on the 15 inherited cells (AC-007, AC-010 to AC-013): first record N/A, K14 APPLIES",
         action="Owner: accept RG-C6 N/A on the A7(i) basis, effective only after TRUST-R2. Engineering: settle the 15 register APPLIES cells. This reconciliation holds them PENDING as a proposed change and edits nothing."),
    dict(id="M-17", severity="medium (limitation)", kind="ENG",
         title="K14 could read control definitions for only 14 of 29 controls",
         raised=["K14:K14-F21"], record_status="K14 only; the first record read the definitions",
         action="Re-run the K14 control verdicts for the 15 controls whose definitions were outside its excerpts, or accept those verdicts as limited."),
    dict(id="M-18", severity="medium (contract)", kind="ENG",
         title="Topology wording: 'one group root and one leaf' versus root-is-leaf for a standalone tenant",
         raised=["R1:F-07"], record_status="both ACCEPT_WITH_CHANGES on BP-TENANT-PROVISION-001 (K14 objection cites LB-06-F07)",
         action="Engineering: use the LB-06-F07 wording, 'one tenant root organization that is itself the leaf, with one school profile', in the row and the profile."),
    dict(id="M-19", severity="high (auth/session)", kind="ENG",
         title="MFA: stale PRODUCT_SPEC section 8.1 bullet; password recovery must not bypass the second factor",
         raised=["R1:F-08"], record_status="first record (F-08); K14 raises the recovery bypass on BP-IDENTITY-RECOVERY-001 as a row objection (not numbered)",
         action="Engineering: replace the stale section 8.1 bullet (PENDING-BOUND-EDITS item 6) and add the MFA-bypass prohibition to the BP-IDENTITY-RECOVERY-001 AC."),
    dict(id="M-20", severity="medium (contract)", kind="OWNER+ENG",
         title="First-record gating and decided items that K14 did not contest",
         raised=["R1:F-02", "R1:F-14", "R1:F-15", "R1:F-17"],
         record_status="first record only; K14 raised none of these and did not confirm them",
         action="F-02: receipt form and subset reading (Q4 decided W; the receipt form follows OWNER-DOC-001 q2). F-14: release-control evidence needs ADR-007 accepted (a gate, not applicability). F-15: 'absent, not denied' (LB-06-F15, at the rebind). F-17: marketing is outside the release operation set (LB-06-F17)."),
    dict(id="M-21", severity="medium (contract)", kind="OWNER",
         title="Exit, return and deletion; school-year or term boundary inside the cutover window",
         raised=["R1:F-12", "R1:F-13", "K14:Q2"],
         record_status="first record F-12 and F-13; K14 question 2(d) says provisioning without DELETE is sufficient only with the retain-and-restrict fallback",
         action="Owner and counsel (LB-08): the agreement must not promise a return or deletion the profile cannot perform. Confirm the retain-and-restrict fallback (J-C09). Confirm promotion and re-enrolment handling for the window (LB-04, LB-07)."),
    dict(id="M-22", severity="medium (contract)", kind="ENG",
         title="Brief subject counts: section 1 says 72, 288, 311; section 2 sums to 346",
         raised=["K14:K14-F03"], record_status="K14 only; section 10 reproduced here",
         action="Brief section 10 reproduces 72 / 288 / 311 and excludes the F02 controls, the added rows and the conditional cells. The subject is 346 register cells plus 39 cells for rows not yet in the register. Correct the brief text in its next version."),
    dict(id="M-23", severity="low (record hygiene)", kind="ENG",
         title="Brief and record hygiene: commit reference, digests, unverified line citation, K14 tally",
         raised=["K14:K14-F19", "K14:K14-F20", "K14:K14-F24"],
         record_status="K14 only",
         action="K14 cites brief commit 00a85e5, which this clone does not contain; the brief file is at 1033ef052 on origin/chore/sw-briefv2-20261107, and its digest matches K14's R6. The full R5 file is present here and matches 3b2d97ff (K14 had only the extract). The brief's line 1771 citation remains unverified. K14's own tally (18 / 37) disagrees with its row array (19 / 38)."),
    dict(id="M-24", severity="medium (contract: stale record)", kind="ENG",
         title="First record is stale: old register digest, and a recovery sentence LB-06-F20 replaces",
         raised=["R1:F-20", "K14:K14-F12"],
         record_status="both; K14 adds the stale counts and the register digest",
         action="Rebind the first record to the current register (5d5cc3...) and replace the section 6 recovery sentence (24-hour recovery point). This reconciliation does not edit the first record."),
    dict(id="M-25", severity="medium (open owner question)", kind="OWNER",
         title="LB-06-F14 has no decision heading",
         raised=["K14:K14-F14"], record_status="K14 only; the brief (3.14) also says no decision heading exists",
         action="Owner: state what F-14 decided, or confirm it has no subject effect."),
    dict(id="M-26", severity="medium (traceability)", kind="ENG",
         title="Blueprint span join is partial in the K14 record",
         raised=["K14:K14-F13"], record_status="K14 only; the first record reports verified source spans per row",
         action="K14 joined 362 of 1528 register acceptance IDs to R4 candidates. A per-row span check for the cells in this reconciliation is still open."),
]

OWNER_CHECKLIST = [
    dict(id="O-1", decision="Does the K14 record stand, given the disclosed read of LB-10-ACCEPT?", item="M-03",
         options=["Accept the K14 record with the disclosure", "Void the K14 record and commission a third blind review"],
         first_record="No position (it predates the K14 record).",
         k14="Void under brief section 5 unless ruled (its own status line)."),
    dict(id="O-2", decision="AC 0154-R01 on BP-SESSION-REVOKE-001: absence test or case exclusion?", item="M-02",
         options=["Attached as absence test (LB-06-F03; reconciliation default)", "Case exclusion (LB-06-F11)"],
         first_record="F-11: case exclusion (LB-06-F11 reading).",
         k14="Attached; F03 governs (its question 9)."),
    dict(id="O-3", decision="Learner onboarding structure", item="M-01",
         options=["Composite: one learner-plus-membership row, 54 rows, with written reason", "Split: learner-only rows plus a third enrolment batch row, 55 rows, +13 cells"],
         first_record="F-01: no row or prerequisite existed; ENROLMENT-CREATE-001 REJECT until resolved.",
         k14="Split (55 rows); learner-only onboarding rows."),
    dict(id="O-4", decision="Tenant restriction lift", item="M-04",
         options=["Lift as a second transition in BP-TENANT-RESTRICT-001", "New row BP-TENANT-RESTRICT-LIFT-001 (+1 row, +13 cells)"],
         first_record="F-10: the outcome must say lift; F-05 flags the lifecycle gap.",
         k14="Lift is distinct; add a row or state it in the AC."),
    dict(id="O-5", decision="Entitlement end and launch lifecycle levers", item="M-04",
         options=["Restrict and lift only, no suspend or cancel row (LB-06-F05)", "Add a lifecycle row"],
         first_record="F-05: the 402 path is ungoverned; list A has no lifecycle row.",
         k14="Sufficient for launch only with restrict and lift (question 2c)."),
    dict(id="O-6", decision="Payment reversal scope", item="M-05",
         options=["Manual reversal only (bank return or chargeback recorded manually)", "Manual, bank return and cheque reversals in the row"],
         first_record="F-04: bank transfers and cheques need reversal (LB-07 methods).",
         k14="Manual reversal only; the provider wording is removed."),
    dict(id="O-7", decision="Appeals and the school's grade policy (conditional rows)", item="M-07",
         options=["No appeal stage: BP-GRADE-APPEAL-001 and -MODERATE-001 stay out", "Appeal stage named: enable BP-GRADE-APPEAL-001 with a staff-recorded AC"],
         first_record="Q4: publication fits with a staff-only audience; appeal rows conditional.",
         k14="Appeal enabled only if the school's policy names a stage (question 2b)."),
    dict(id="O-8", decision="Seat-capacity race text (BLUEPRINT-0050 R01 to R03)", item="M-08",
         options=["Owner or engineering confirms R01 and R03 belong on CALENDAR and ASSIGNMENT", "Detach R01 and R03 as K14 proposes"],
         first_record="Not addressed as a worked example.",
         k14="Detach R01 and R03 until shown to fit."),
    dict(id="O-9", decision="Acceptance-ID classification before any F03 receipt", item="M-09",
         options=["Require a per-ID K14 classification before any exclusion receipt", "Accept that no exclusion stands until then"],
         first_record="Every ID classed: 125 list A non-fits, 40 control attachments.",
         k14="Per-criterion summaries only; no per-ID classes."),
    dict(id="O-10", decision="F02 controls: legacy-credential reversal and BFF control", item="M-10",
         options=["Accept the reversal: legacy credential is N/A by construction (J-C05)", "Keep the legacy control in the subject"],
         first_record="Not reviewed (predates LB-06-F02).",
         k14="Keep the BFF control; legacy control adds nothing while J-C05 holds."),
    dict(id="O-11", decision="Native controls C4 (RG-C6) and the 15 inherited cells", item="M-16",
         options=["N/A on ADR-007-A7(i), effective after TRUST-R2; the 15 inherited cells follow the control", "Keep the 15 inherited cells APPLIES"],
         first_record="N/A for all 39 cells in C4 (incl. 15 inherited AC-007, AC-010 to AC-013).",
         k14="N/A for the 24 pending cells; the 15 inherited cells APPLIES."),
    dict(id="O-12", decision="Privacy-rights addendum receipt (AC-008, AC-009)", item="M-15",
         options=["Sign the addendum (planning branch, J-C21)", "Keep the two cells PENDING and block activation"],
         first_record="BLOCKED on LB-08.",
         k14="N/A:RG-C3-addendum, effective once signed."),
    dict(id="O-13", decision="Register disposition label for rows in an unapproved profile", item="M-11",
         options=["Keep APPROVED_REQUIREMENT", "Use PENDING_OWNER_DECISION"],
         first_record="Fresh verdicts; label not inherited.",
         k14="Label is not evidence; owner to decide."),
    dict(id="O-14", decision="Crash-event scope (LB-26 option A)", item="M-14",
         options=["Backend scrubbed reports only, absence tests for the rest", "Keep browser diagnostics"],
         first_record="Conditional row, BLOCKED on LB-26.",
         k14="Backend only; absence declarations required."),
    dict(id="O-15", decision="LB-06-F14: what was decided", item="M-25",
         options=["State the decision", "Confirm no subject effect"],
         first_record="Not addressed.",
         k14="No heading exists; no subject effect assumed."),
    dict(id="O-16", decision="Exit, return and retention", item="M-21",
         options=["Retain-and-restrict fallback (J-C09)", "Promise a return or deletion the profile cannot perform (not recommended by either record)"],
         first_record="F-12: no enabled operation for return or deletion; a counsel question (LB-08).",
         k14="Retain-and-restrict only; sufficient for launch with that fallback."),
]

A8_PLACEHOLDER = object()  # replaced by ambiguities(); see there

AMBIGUITIES = [
    "A-1 The first record has no verdict field on controls (its controls carry a short note only). Control agreement is NOT_COMPARABLE; the K14 verdict is carried as the conservative value. Owner or reviewer must confirm.",
    "A-2 The K14 record discloses a read of decision entry LB-10-ACCEPT (M-03). Its validity is undetermined, so every K14-dependent value is provisional.",
    "A-3 The K14 record gives no per-acceptance-ID FIT, PARTIAL or MISFIT class. The LB-06-F03 two-record test therefore cannot be met for any ID; every first-record PARTIAL or MISFIT stays attached (M-09).",
    "A-4 The stricter row verdict governs under the LB-06-K14 rule: ENROLMENT-CREATE-001 stays REJECT (first record) over K14's ACCEPT_WITH_CHANGES.",
    "A-5 Receipt tokens differ between records (RG-C3 versus RG-C3-addendum; RG-A2 only in the first record; J-C05 is not a group in the first record). A token mismatch makes the cell PENDING (rule interpretation).",
    "A-6 Fifteen register cells are APPLIES (native C4, AC-007 and AC-010 to AC-013). The first record proposes N/A and K14 keeps APPLIES. The reconciled value is PENDING as a proposed change. Nothing in the register is edited.",
    "A-7 The first record did not review BP-FEE-POLICY-DRAFT-001, BP-FEE-POLICY-PUBLISH-001 or the two F02 controls. Their cells are PENDING by rule, not by disagreement.",
    A8_PLACEHOLDER,
    "A-9 The K14 record's own tally (18 ACCEPT_WITH_CHANGES, 37 ACCEPT) disagrees with its rows array (19 and 38 across 57 rows). Both are reported; neither is chosen.",
    "A-10 The brief is not in this checkout. It was read with git show from 1033ef052 (origin/chore/sw-briefv2-20261107). K14 cites commit 00a85e5, which this clone does not contain.",
    "A-11 This reconciliation does not re-review fit. The seat-capacity texts, the 0470-R04 text and the control definitions were not read beyond what the two records quote.",
]

def split_new_row_cells(data):
    cells = data["cells_not_in_register"]
    inside = sum(1 for x in cells if x["register_current"] != NOT_IN_REGISTER)
    return inside, len(cells) - inside


def ambiguities(data):
    """A-8 is derived from the register (through the cells), never hard-coded."""
    nr_in, nr_out = split_new_row_cells(data)
    rows_in = sorted({x["row_or_control"] for x in data["cells_not_in_register"] if x["register_current"] != NOT_IN_REGISTER})
    rows_out = sorted({x["row_or_control"] for x in data["cells_not_in_register"] if x["register_current"] == NOT_IN_REGISTER})
    a8 = (f"A-8 {nr_in + nr_out} cells belong to rows the K14 record created (two onboarding rows, the proposed third row). "
          f"{nr_in} are now register cells ({', '.join(rows_in) or 'none'}); {nr_out} belong to rows not in the register "
          f"({', '.join(rows_out) or 'none'}). K14 proposes them; the reconciliation holds them PENDING.")
    return [a8 if a is A8_PLACEHOLDER else a for a in AMBIGUITIES]


LIMITS = [
    "Approves nothing, settles no register cell, writes no receipt or owner decision.",
    "Does not edit either review record, the profile, the register, the spec or the decisions file.",
    "Owner-only decisions are listed in the checklist; engineering items are edits to be made by the engineering team under the normal governed path.",
]


def record_coverage(data):
    seen = {}
    for m in MERGED:
        for ref in m["raised"]:
            if ref.startswith("R1:F-") or ref.startswith("K14:K14-F"):
                seen.setdefault(ref, []).append(m["id"])
    r1_ids = [f"R1:{f['id']}" for f in data["r1_findings"]]
    k_ids = [f"K14:{f['id']}" for f in data["k14_findings"]]
    missing = [x for x in r1_ids + k_ids if x not in seen]
    assert not missing, f"unmapped findings: {missing}"
    return {x: seen[x] for x in r1_ids + k_ids}


def render_md(data):
    c = data["counts"]
    L = []
    w = L.append
    w("# FIRST_SCHOOL_PORTAL_V1 subset review: reconciliation of the two independent records (LB-06-K14, LB-06-F03)")
    w("")
    w("Status: RECONCILIATION_PROPOSALS_ONLY. Approves nothing, settles no register cell, writes no receipt or owner decision. Generated by docs/product/release-profiles/k14-tools/reconcile.py; re-run with --check to detect drift.")
    w("")
    w("Records compared: first record FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json (claude-sonnet-5-5, LANE-SUBSET; independence LIMITED per its own record) and K14 record FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json (claude-haiku-5-5, blind; status COMPLETE_WITH_DISCLOSED_EXPOSURE). The K14 record's validity is an owner ruling (M-03). Every K14-dependent value below is provisional until that ruling.")
    w("")
    w("## 0. Inputs and digests")
    w("")
    for d in data["digests"]:
        mark = "" if d.get("match") is None else (" (matches brief v2)" if d["match"] else " (DIFFERS from brief v2)")
        w(f"- {d['id']} {d['path']} sha256 {d['sha256']}{mark}")
    w("")
    w("## 1. Counts (from reconcile.py)")
    w("")
    lv = c["list_A_reconciled_verdicts"]
    w(f"Rows: list A 46. Verdicts agreed {c['list_A_verdict_agree']}, disagreed {c['list_A_verdict_disagree']}. Reconciled list A: ACCEPT {lv.get('ACCEPT', 0)}, ACCEPT_WITH_CHANGES {lv.get('ACCEPT_WITH_CHANGES', 0)}, REJECT {lv.get('REJECT', 0)}.")
    w(f"Conditional and added rows with a first-record verdict: {c['conditional_and_added_rows_with_first_verdict']}. K14-only rows (no first verdict): {c['conditional_and_added_rows_k14_only']}.")
    w(f"Controls: {c['controls_subject']} in subject. First-record verdict fields present: {c['controls_first_verdict_present']} (controls carry a note, not a verdict). NOT_COMPARABLE: {c['controls_NOT_COMPARABLE']}. Not in the first record (F02): {c['controls_not_in_first_record']}.")
    w(f"Register PENDING cells in subject: {c['register_pending_cells_in_subject']}. AGREE: {c['cells_status'].get('AGREE', 0)}. DISAGREE: {c['cells_status'].get('DISAGREE', 0)}. K14 only (first record did not propose): {c['cells_status'].get('K14_ONLY', 0)}. Reconciled APPLIES (agreed): {c['cells_agree_APPLIES']}. Reconciled N/A, receipt not issued (agreed): {c['cells_agree_NA_receipt_not_issued']}. Reconciled PENDING: {c['cells_reconciled_PENDING']}.")
    settled = sorted(f"{x['row_or_control']}/{x['criterion']}" for x in data["cells"] if x["register_current"] == "APPLIES")
    w(f"Of these, settled APPLIES since the brief by a signed owner receipt ({OWNER_CELLS_RECEIPT}): {len(settled)}" + (f" ({', '.join(settled)})." if settled else "."))
    nr_in, nr_out = split_new_row_cells(data)
    w(f"Outside the PENDING universe (register already APPLIES): {c['cells_outside_pending_universe']} cells. Rows the K14 record created, K14 only: {c['cells_not_in_register_K14_only']} cells ({nr_in} now in the register, {nr_out} not in the register).")
    s10 = c["brief_section_10_reproduced"]
    w(f"Brief section 10 reproduced: narrow {s10['narrow']}, wide {s10['wide']}, wide with C5 {s10['wide_with_C5']}.")
    w("")
    w("## 2. Rows (match by requirement ID)")
    w("")
    w("| ID | Group | First | K14 | Agree | Reconciled | First PARTIAL/MISFIT IDs | F03 result |")
    w("| --- | --- | --- | --- | --- | --- | --- | --- |")
    for r in data["rows"]:
        pm = len(r["first_fit"]["partial_or_misfit_ids"])
        w(f"| {r['id']} | {r['group']} | {r['first_verdict'] or '-'} | {r['k14_verdict']} | {r['verdict_agreement']} | {r['reconciled_verdict']} | {pm} | attached |")
    w("")
    w("## 3. Controls (match by ID)")
    w("")
    w("| ID | Group | First (note only) | K14 | Agree | Reconciled | First PARTIAL/MISFIT IDs | Cells agree/disagree/K14-only |")
    w("| --- | --- | --- | --- | --- | --- | --- | --- |")
    for ct in data["controls"]:
        cc = ct["cells"]
        pm = len(ct["first_fit"]["partial_or_misfit_ids"])
        note = (ct.get("first_note") or "not in first record").replace("|", "/")
        w(f"| {ct['id']} | {ct['group']} | {note} | {ct['k14_verdict']} | {ct['verdict_agreement']} | {ct['reconciled_verdict']} | {pm} | {cc.get('AGREE', 0)}/{cc.get('DISAGREE', 0)}/{cc.get('K14_ONLY', 0)} |")
    w("")
    w("## 4. Register cells")
    w("")
    w("Per-cell rows are in the JSON (cells[]). Disagreements below. The reconciled value is PENDING for every disagreement, one-sided proposal, and outside-universe split.")
    w("")
    w("| Row or control | Criterion | First | K14 | Status | Reconciled | Reason |")
    w("| --- | --- | --- | --- | --- | --- | --- |")
    for x in data["cells"]:
        if x["status"] == "DISAGREE":
            w(f"| {x['row_or_control']} | {x['criterion']} | {x['first_record']} | {x['k14']} | DISAGREE | PENDING | {x['reason']} |")
    for x in data["cells_outside_pending_universe"]:
        if x["status"] == "DISAGREE":
            w(f"| {x['row_or_control']} | {x['criterion']} | {x['first_record']} | {x['k14']} | DISAGREE (register APPLIES) | PENDING (proposed change) | register currently APPLIES |")
    w("")
    w(f"One-sided proposals ({c['cells_status'].get('K14_ONLY', 0)} K14-only cells) and cells for rows the K14 record created ({c['cells_not_in_register_K14_only']}; {nr_in} now in the register, {nr_out} not) are PENDING by rule; see the JSON.")
    w("")
    w("Cell groups: " + "; ".join(f"{g}: " + ", ".join(f"{k} {v}" for k, v in sorted(s.items())) for g, s in c["cells_by_group"].items()) + ".")
    w("")
    w("## 5. Merged findings")
    w("")
    w("| ID | Severity | Kind | Title | Raised by |")
    w("| --- | --- | --- | --- | --- |")
    for m in MERGED:
        w(f"| {m['id']} | {m['severity']} | {m['kind']} | {m['title']} | {', '.join(m['raised'])} |")
    w("")
    for m in MERGED:
        w(f"- {m['id']} ({m['record_status']}): {m['action']}")
    w("")
    w("Severity follows the category rule in AGENTS.md. OWNER means a product, legal or receipt decision only the owner can make. ENG means an edit the engineering team can make under the governed path.")
    w("")
    w("## 6. Owner checklist")
    w("")
    for o in OWNER_CHECKLIST:
        w(f"- {o['id']} ({o['item']}): {o['decision']}")
        w("  Options: " + " | ".join(o["options"]))
        w(f"  First record: {o['first_record']}")
        w(f"  K14: {o['k14']}")
    w("")
    w("## 7. Receipt groups that become issuable if the owner accepts the reconciled outcome")
    w("")
    w("A token is listed as issuable only when every cell that names it is AGREE. Every token also depends on O-1 (K14 validity) and on the receipt sequencing in LB-06-K14. Nothing here issues a receipt.")
    w("")
    w("| Token | Agreed cells | Conflicting cells | Issuable if owner accepts |")
    w("| --- | --- | --- | --- |")
    for t in data["receipt_tokens"]:
        w(f"| {t['token']} | {t['agreed_cells']} | {t['conflicting_cells']} | {'yes' if t['issuable_if_owner_accepts'] else 'no'} |")
    w("")
    w("## 8. Ambiguities and limits")
    w("")
    for a in ambiguities(data):
        w(f"- {a}")
    w("")
    for lim in LIMITS:
        w(f"- {lim}")
    w("")
    w("## 9. Record coverage")
    w("")
    w("Every first-record finding (F-01 to F-20) and every K14 finding (K14-F01 to K14-F24) maps to at least one merged item (asserted by the script).")
    w("")
    return "\n".join(L) + "\n"


def write_outputs(check=False):
    data = build()
    cov = record_coverage(data)
    payload = {
        "schema": "brightpath.release-profile-subset-reconciliation/1",
        "profile_id": "FIRST_SCHOOL_PORTAL_V1",
        "census_item": "LB-06",
        "status": "RECONCILIATION_PROPOSALS_ONLY",
        "approves": [],
        "settles_register_cells": [],
        "statement": "Reconciles the first record and the K14 blind record under the LB-06-K14 rule and the LB-06-F03 rule. Proposes values only; approves nothing; edits no record, profile, register, spec or decision; writes no receipt. Values that depend on the K14 record are provisional until owner ruling M-03.",
        "date": "2026-11-07",
        "generator": "docs/product/release-profiles/k14-tools/reconcile.py",
        "rules": {
            "row_verdicts": "equal -> that verdict; different -> stricter (ACCEPT < ACCEPT_WITH_CHANGES < REJECT)",
            "control_verdicts": "first record has no verdict field; NOT_COMPARABLE; K14 verdict carried as the conservative value",
            "cells": "AGREE only when both normalised values are equal; agreed APPLIES -> APPLIES; agreed N/A -> N/A:<token> (receipt not issued); otherwise PENDING with a reason",
            "f03": "an exclusion or MISFIT removal stands only where both records class the ID PARTIAL or MISFIT; K14 gives no per-ID class, so none stands here",
        },
        "inputs": data["digests"],
        "counts": data["counts"],
        "rows": data["rows"],
        "controls": data["controls"],
        "cells": data["cells"],
        "cells_outside_pending_universe": data["cells_outside_pending_universe"],
        "cells_not_in_register": data["cells_not_in_register"],
        "receipt_tokens": data["receipt_tokens"],
        "findings_merged": MERGED,
        "record_findings_coverage": cov,
        "owner_checklist": OWNER_CHECKLIST,
        "ambiguities": ambiguities(data),
        "limits": LIMITS,
        "first_record_status": data["first_record_status"],
        "k14_status": data["k14_status"],
    }
    j = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    m = render_md(data)
    # Self-check of this tool: what it writes must agree with the register.
    assert not register_label_problems(payload, m, load_inputs()[2])
    if check:
        ok = OUT_JSON.exists() and OUT_JSON.read_text(encoding="utf-8") == j and OUT_MD.exists() and OUT_MD.read_text(encoding="utf-8") == m
        if OUT_JSON.exists() and OUT_MD.exists():
            reg = load_inputs()[2]
            stale = register_label_problems(json.loads(OUT_JSON.read_text(encoding="utf-8")),
                                            OUT_MD.read_text(encoding="utf-8"), reg)
            for p in stale:
                print("STALE REGISTER LABEL: " + p)
            ok = ok and not stale
        print("CHECK OK" if ok else "CHECK DRIFT")
        return 0 if ok else 1
    OUT_JSON.write_text(j, encoding="utf-8")
    OUT_MD.write_text(m, encoding="utf-8")
    print(json.dumps(data["counts"], indent=1, ensure_ascii=False))
    print(f"wrote {OUT_JSON.relative_to(ROOT)} and {OUT_MD.relative_to(ROOT)}")
    return 0


def parse_mode(argv):
    """'check' or 'write' for exactly one explicit flag; None (refused) for anything else."""
    if argv in (["--check"], ["--write"]):
        return argv[0][2:]
    print("REFUSING: usage: reconcile.py --check | --write (got: " + (" ".join(argv) or "no argument")
          + "); nothing read or written", file=sys.stderr)
    return None


if __name__ == "__main__":
    MODE = parse_mode(sys.argv[1:])
    if MODE is None:
        sys.exit(2)
    sys.exit(write_outputs(check=MODE == "check"))
