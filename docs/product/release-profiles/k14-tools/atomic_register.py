#!/usr/bin/env python3
"""Derive the FIRST_SCHOOL_PORTAL_V1 acceptance-criterion (AC) register (preflight row G1.2).

Reads (never edits): the reconciled matrix FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json
(which requirement ids are in the profile subject), the first review record
FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json (the AC text, `ac_fit_list_a` and
`ac_fit_controls`, the same input reconcile.py reads), FIRST_SCHOOL_PORTAL_V1.md (activation
state, from its section headings) and FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md
(evidence). Writes FIRST_SCHOOL_PORTAL_V1_AC_REGISTER.json: one row per (requirement, AC),
sorted, deterministic. Approves nothing, signs nothing, edits no requirement text.

Run from anywhere:
    python3 docs/product/release-profiles/k14-tools/atomic_register.py          # write + print counts
    python3 docs/product/release-profiles/k14-tools/atomic_register.py --check  # exit 0, or 1 on a hard failure / stale file

Mechanical atomicity rules (every rule is a text/shape test; none proves semantic atomicity):
  AC-NO-ID             requirement id or AC id missing/empty. A requirement with no AC in the
                       review record is emitted as one row with ac_id null and fails here.
                       Limit: says nothing about whether the AC set is complete.
  AC-FAMILY-ID         an id with a wildcard, or one not of the shape BP-<WORDS>-<NNN> (requirement)
                       / BP-<WORDS>-AC-<NNN> or BP-BLUEPRINT-<NNNN>-R<NN>-AC-<NNN> (AC); a family
                       or placeholder id cannot be a row. Limit: a well-formed id may still
                       stand for a family of outcomes.
  AC-EMPTY-OUTCOME     fewer than 5 words of outcome text. Limit: length is not content.
  AC-MULTI-MUST        more than one of must/shall in the outcome. Limit: the register's AC
                       text rarely uses these words, so this rule seldom fires.
  AC-DUPLICATE-ROW     the same (requirement id, AC id) twice. Limit: not a text-similarity test.
  AC-EMPTY-OUTCOME, AC-DUPLICATE-ROW and AC-EVIDENCE-UNVERIFIED are hard failures too.
  AC-EVIDENCE-UNVERIFIED  a mapped evidence file is missing or does not contain the cited title.
                       Limit: proves the title text exists, not that the test asserts the AC.

Review flag (NOT a failure; CTO ruling: punctuation does not prove two outcomes):
  NEEDS-ATOMICITY-REVIEW  the outcome has a semicolon, more than one sentence, "and then",
                       "as well as", "and also", or "and" directly followed by one of a fixed
                       verb list. It is listed (row field review_flags) and counted
                       (counts.flagged_for_review) so a human can judge atomicity, and it
                       never makes --check fail. Limit: a text-shape heuristic; it both
                       over-flags (one outcome in two clauses) and misses (two outcomes
                       phrased otherwise).

Evidence limit: the only evidence inventory in the profile is per requirement (the list A
journey matrix, status COVERED only). Each AC of a covered requirement carries that
requirement-level journey, scope REQUIREMENT_LEVEL_NOT_PER_AC; it is not a per-AC proof.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
RP = ROOT / "docs/product/release-profiles"
REC_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json"
REVIEW_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json"
PROFILE_PATH = RP / "FIRST_SCHOOL_PORTAL_V1.md"
MATRIX_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md"
OUT_PATH = RP / "FIRST_SCHOOL_PORTAL_V1_AC_REGISTER.json"

REQ_ID = re.compile(r"^BP(?:-[A-Z0-9]+)+-\d{3}$")
AC_ID = re.compile(r"^BP(?:-[A-Z0-9]+)+-AC-\d{3}$")
OWNER_PREFIX = re.compile(r"^\S+ \(owner [^)]+\):\s*")
MUST = re.compile(r"\b(?:must|shall)\b", re.I)
SENTENCES = re.compile(r"(?<!e\.g)(?<!i\.e)[.!?]\s+[A-Z`]")
CONJ = re.compile(
    r"\b(?:and then|as well as|and also)\b|"
    r"\band (?:the |a |an |no |each |every )?(?:\w+ ){0,1}"
    r"(?:rejects?|returns?|creates?|records?|denies|deny|writes?|emits?|shows?|refuses|"
    r"reproduces?|fails?|finds?|retains?|requires?)\b", re.I)
JOURNEY = re.compile(r"(apps/portal/e2e/[\w./-]+\.spec\.ts):(\d+)`? \"([^\"]+)\"")
ID_TOKEN = re.compile(r"`(BP-[A-Z0-9-]+-\d{3})`")

ACTIVATION = {"A": "PROPOSED_ENABLED", "B": "OWNER_DECISION_DISABLED_UNLESS_ENABLED",
              "C": "DISABLED", "CTRL": "CONTROL_PREREQUISITE_NEVER_ENABLED"}
NOT_LISTED = "NOT_LISTED_IN_PROFILE"


def outcome_of(ac_id, text):
    return OWNER_PREFIX.sub("", text or "", count=1).strip()


# ---- rules: each returns True when the row VIOLATES the rule ----
def rule_no_id(row, ctx):
    return not row.get("requirement_id") or not row.get("ac_id")


def rule_family_id(row, ctx):
    rid, ac = row.get("requirement_id") or "", row.get("ac_id") or ""
    return "*" in rid + ac or (bool(rid) and not REQ_ID.match(rid)) or (bool(ac) and not AC_ID.match(ac))


def rule_empty_outcome(row, ctx):
    return bool(row.get("ac_id")) and len((row.get("outcome") or "").split()) < 5


def rule_multi_must(row, ctx):
    return len(MUST.findall(row.get("outcome") or "")) > 1


def flag_needs_review(row, ctx):
    o = row.get("outcome") or ""
    return ";" in o or bool(SENTENCES.search(o)) or bool(CONJ.search(o))


def rule_duplicate(row, ctx):
    return ctx["seen"].get((row.get("requirement_id"), row.get("ac_id")), 0) > 1


def rule_evidence(row, ctx):
    ev = row.get("evidence")
    if not ev:
        return False
    f = ctx["root"] / ev["test_file"]
    return not f.is_file() or ev["title"] not in f.read_text(errors="replace")


RULES = [("AC-NO-ID", rule_no_id), ("AC-FAMILY-ID", rule_family_id),
         ("AC-EMPTY-OUTCOME", rule_empty_outcome), ("AC-MULTI-MUST", rule_multi_must),
         ("AC-DUPLICATE-ROW", rule_duplicate), ("AC-EVIDENCE-UNVERIFIED", rule_evidence)]
FLAGS = [("NEEDS-ATOMICITY-REVIEW", flag_needs_review)]


RULE_TEXT = {
    "AC-NO-ID": "requirement id or AC id missing (a requirement with no AC is one row, ac_id null)",
    "AC-FAMILY-ID": "id has a wildcard or is not a BP-...-NNN requirement / BP-...-AC-NNN AC id",
    "AC-EMPTY-OUTCOME": "fewer than 5 words of outcome text",
    "AC-MULTI-MUST": "more than one must/shall in the outcome",
    "AC-DUPLICATE-ROW": "the same (requirement id, AC id) appears twice",
    "AC-EVIDENCE-UNVERIFIED": "mapped evidence file missing or does not contain the cited title",
}
FLAG_TEXT = {
    "NEEDS-ATOMICITY-REVIEW": "not a failure: semicolon, several sentences, 'and then'/'as well as'/"
                              "'and also', or 'and' + listed verb; a human judges atomicity",
}


def failures(row, ctx):
    return [name for name, fn in RULES if fn(row, ctx)]


def review_flags(row, ctx):
    return [name for name, fn in FLAGS if fn(row, ctx)]


def activation_map(profile_text):
    """requirement id -> activation state, from the profile's section headings."""
    out, sect = {}, None
    for line in profile_text.splitlines():
        if line.startswith("### A."):
            sect = "A"
        elif line.startswith("### B."):
            sect = "B"
        elif line.startswith("### C."):
            sect = "C"
        elif line.startswith("### Control prerequisites"):
            sect = "CTRL"
        elif line.startswith("## ") or line.startswith("### "):
            sect = None
        if sect:
            for rid in ID_TOKEN.findall(line):
                out.setdefault(rid, ACTIVATION[sect])
    return out


def evidence_map(matrix_text):
    """requirement id -> {test_file, line, title} for journey-matrix rows with status COVERED."""
    out = {}
    for line in matrix_text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 6 or not cells[0].isdigit() or cells[4] != "COVERED":
            continue
        rid, m = cells[1].split(" ")[0], JOURNEY.search(cells[3])
        if m:
            out[rid] = {"test_file": m.group(1), "line": int(m.group(2)), "title": m.group(3),
                        "scope": "REQUIREMENT_LEVEL_NOT_PER_AC"}
    return out


def derive(rec, review, profile_text, matrix_text, root=ROOT):
    """Build the register dict from already-loaded inputs."""
    subject = sorted({r["id"] for r in rec["rows"]} | {c["id"] for c in rec["controls"]})
    verdict = {x["id"]: x["reconciled_verdict"] for x in rec["rows"] + rec["controls"]}
    acs = {}
    for a in review["ac_fit_list_a"] + review["ac_fit_controls"]:
        acs.setdefault(a["requirement_id"], []).append(a)
    act, evid = activation_map(profile_text), evidence_map(matrix_text)
    rows = []
    for rid in subject:
        base = {"requirement_id": rid, "activation_state": act.get(rid, NOT_LISTED),
                "reconciled_verdict": verdict[rid], "evidence": evid.get(rid)}
        items = sorted(acs.get(rid, []), key=lambda a: a["ac_id"]) or [None]
        for a in items:
            row = dict(base)
            row.update(ac_id=a["ac_id"] if a else None,
                       outcome=outcome_of(a["ac_id"], a["text"]) if a else None,
                       first_record_fit=a["fit"] if a else None,
                       ac_owned_by_requirement=a["own"] if a else None)
            rows.append(row)
    rows.sort(key=lambda r: (r["requirement_id"], r["ac_id"] or ""))
    seen = {}
    for r in rows:
        k = (r["requirement_id"], r["ac_id"])
        seen[k] = seen.get(k, 0) + 1
    ctx = {"seen": seen, "root": root}
    for r in rows:
        r["rule_failures"] = failures(r, ctx)
        r["review_flags"] = review_flags(r, ctx)
        r["evidence_mapping"] = "NONE" if r["evidence"] is None else "REQUIREMENT_LEVEL_JOURNEY"
    failing = [r for r in rows if r["rule_failures"]]
    flagged = [r for r in rows if r["review_flags"]]
    return {
        "schema": "brightpath.release-profile-ac-register/1",
        "profile_id": "FIRST_SCHOOL_PORTAL_V1",
        "status": "DRAFT, unapproved",
        "approves": [],
        "owner_signature": "NOT SIGNED. Signing step: the owner reads this register against the "
                           "profile and signs it in a PROFILE-R2 packet; this tool does not sign.",
        "profile_activation_state": "NOT_LISTED (the profile is a draft; no manifest exists)",
        "generator": "docs/product/release-profiles/k14-tools/atomic_register.py",
        "rules": RULE_TEXT,
        "review_flags": FLAG_TEXT,
        "counts": {"rows": len(rows),
                   "rows_with_evidence": sum(1 for r in rows if r["evidence"]),
                   "rows_with_evidence_NONE": sum(1 for r in rows if not r["evidence"]),
                   "rows_failing_a_rule": len(failing),
                   "failures_by_rule": {n: sum(1 for r in rows if n in r["rule_failures"])
                                        for n, _ in RULES},
                   "flagged_for_review": len(flagged),
                   "flags_by_name": {n: sum(1 for r in rows if n in r["review_flags"])
                                     for n, _ in FLAGS}},
        "rows": rows,
    }


def render(reg):
    return json.dumps(reg, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def load_and_derive():
    return derive(json.loads(REC_PATH.read_text()), json.loads(REVIEW_PATH.read_text()),
                  PROFILE_PATH.read_text(), MATRIX_PATH.read_text())


def check(reg, out_path):
    """Return (exit_code, messages): 1 stale or a hard rule failure, else 0. Review flags never fail."""
    msgs = []
    if not out_path.is_file() or out_path.read_text() != render(reg):
        msgs.append(f"STALE: {out_path.name} differs from the register derived from its sources")
        return 1, msgs
    bad = [r for r in reg["rows"] if r["rule_failures"]]
    for r in bad:
        msgs.append(f"NOT ATOMIC: {r['requirement_id']} / {r['ac_id']}: {','.join(r['rule_failures'])}")
    return (1 if bad else 0), msgs


def summary(reg):
    c = reg["counts"]
    lines = [f"rows={c['rows']} with_evidence={c['rows_with_evidence']} "
             f"evidence_NONE={c['rows_with_evidence_NONE']} failing_a_rule={c['rows_failing_a_rule']} "
             f"flagged_for_review={c['flagged_for_review']}",
             "failures_by_rule=" + json.dumps(c["failures_by_rule"], sort_keys=True),
             "flags_by_name=" + json.dumps(c["flags_by_name"], sort_keys=True)]
    for r in [r for r in reg["rows"] if r["rule_failures"]][:30]:
        lines.append(f"  FAIL {r['requirement_id']} / {r['ac_id']}: {','.join(r['rule_failures'])}")
    return "\n".join(lines)


def main(argv):
    reg = load_and_derive()
    if "--check" in argv:
        code, msgs = check(reg, OUT_PATH)
        print("\n".join(msgs[:30]) if msgs else "CHECK OK")
        if code:
            print(f"CHECK FAILED ({len(msgs)} finding(s)); exit {code}")
        return code
    OUT_PATH.write_text(render(reg))
    print(summary(reg))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
