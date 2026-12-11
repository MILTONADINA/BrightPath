"""Generate the dated V1 preflight measurement from executed checks and probes.

Report-only; it never grants release, activation or lifecycle authority
(INV-VERIFY-161). Run from the repository root:

    python3 -B docs/release/preflight_remeasure.py --date YYYY-MM-DD \
        --previous docs/evidence/preflight-v1-rows-<prior>.json

Each row's status is computed, not typed:

* a BLOCKER probe reads a repository file (an owner decision record, a receipt
  Status line, a ledger count). While its pattern still matches, the owner act,
  signature or review it names has not been recorded, and the row cannot be MET.
  When the owner records the act, the probe stops matching on the next run;
* a NEEDS entry is an environment the row's own acceptance criterion requires
  (staging stack, selected host, phone, browser, independent reviewer). It is
  satisfied only by a retained evidence file that exists in the repository;
* a CODE GAP is repository work an agent can do; it is open while its probe
  matches;
* a CHECK is a command executed by this run; its exit code and last output
  line are recorded verbatim.

MET iff no blocker holds, no need is unmet, no code gap is open, the row has at
least one check and every check exited 0. NOT MET iff a check the row marks
required failed, or the row's subject probe (the approval that is the row's
own content) still holds. Otherwise PARTIAL. NOT APPLICABLE only while the
recorded exclusion probe still matches.
"""

import argparse
import json
import re
import subprocess
import sys
import unittest
from hashlib import sha256
from pathlib import Path

STATUSES = ("MET", "PARTIAL", "NOT MET", "NOT APPLICABLE")

# id -> (command, timeout seconds). Every command runs from the repository root.
CHECKS = {
    "candidate-inventory": ("node --test scripts/candidate-input-inventory.test.mjs", 300),
    "reconcile": ("python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check", 300),
    "stale-examples": ("python3 -B docs/release/g1_5_stale_examples_check.py", 120),
    "blueprint-structure": ("python3 -B scripts/masterpiece/blueprint_reconciliation.py --root . --structure", 600),
    "backend-build": ("cd backend && ./node_modules/.bin/prisma generate && npm run build", 1800),
    "openapi-freshness": ("node scripts/check-openapi-freshness.mjs", 1800),
    "operation-catalogue": ("node --test scripts/operation-catalogue.test.mjs", 600),
    "release-catalogue": ("node scripts/check-release-catalogue.mjs --selftest && node scripts/check-release-catalogue.mjs", 600),
    "release-artifact-build": ("node --test scripts/release-artifact-build.test.mjs", 600),
    "release-authority": ("node scripts/check-release-authority-readiness.mjs", 300),
    "endpoint-dto-binding": ("node scripts/check-endpoint-dto-binding.mjs", 600),
    "openapi-breaking": ("node scripts/check-openapi-breaking.mjs", 300),
    "openapi-responses": ("node scripts/check-openapi-response-schemas.mjs", 300),
    "shared-ts-projection": ("node scripts/shared-ts-projection.mjs --check", 300),
    "migration-order": ("node scripts/check-migration-order.mjs", 300),
    "migration-rls": ("node scripts/check-migration-rls.mjs", 300),
    "orphan-tests": ("node scripts/check-portal-orphan-tests.mjs apps/portal/src", 600),
    "assertion-free": ("sh scripts/assertion-free-spec-ratchet.sh", 600),
    "backend-vacuity": (
        "SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 "
        "BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 "
        "sh scripts/portal-vacuous-test-ratchet.sh",
        900,
    ),
    "gate-mutation-proofs": ("node scripts/check-gate-mutation-proofs.mjs", 900),
    "canonical-receipt": ("node scripts/canonical-backend-verification.mjs check", 300),
    "ledger-integrity": ("python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .", 300),
    "anchor-invalidation": ("python3 -B -m unittest scripts/masterpiece/test_anchor_invalidation.py", 600),
    "totals-tests": ("python3 -B -m unittest docs/release/preflight_totals.py docs/release/preflight_remeasure.py", 120),
}

P_DOCS = "docs/product"
# id -> (kind, path, regex, meaning). The blocker holds while the regex matches.
PROBES = {
    "host-open": ("owner-decision", f"{P_DOCS}/owner-decisions/LB-28-HOSTING.md", r"\| Status \| OPEN", "LB-28 production host is OPEN"),
    "topology-open": ("owner-decision", f"{P_DOCS}/owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md", r"\| Status \| OPEN", "LB-04 first-school topology is OPEN"),
    "artifact-open": ("owner-decision", f"{P_DOCS}/owner-decisions/OWNER-ARTIFACT-001.md", r"\| Status \| OPEN", "OWNER-ARTIFACT-001 candidate artifact set is OPEN (no release candidate)"),
    "ops-open": ("owner-decision", f"{P_DOCS}/owner-decisions/OWNER-OPS-001.md", r"\| Status \| OPEN", "OWNER-OPS-001 SLO/RTO/RPO/on-call is OPEN"),
    "r2-unsigned": ("owner-signature", f"{P_DOCS}/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md", r"^Status: DRAFT — NOT SIGNED", "PROFILE-R2 is not signed"),
    "exclusions-unsigned": ("owner-signature", f"{P_DOCS}/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md", r"^Status: DRAFT — NOT SIGNED", "file exclusions receipt is not signed"),
    "adr007-proposed": ("owner-signature", "docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md", r"\*\*Status:\*\* Proposed", "ADR-007 is Proposed; INV-AUTHZ-028 keeps Gate 2 unclaimed"),
    "pending-cells": ("owner-decision", f"{P_DOCS}/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md", r"Reconciled PENDING: [1-9]", "requirement x profile cells still PENDING"),
    "blueprint-not-admitted": ("review", "docs/architecture/BLUEPRINT_RECONCILIATION.md", r"Canonical admission: NOT ADMITTED", "Blueprint reconciliation not admitted; independent_review null"),
    "delta-not-reviewed": ("review", f"{P_DOCS}/receipts/profile-r1/ERRATA-2026-11-25.md", r"BLUEPRINT_RECONCILIATION\.json.*\*\*Not reviewed\*\*", "reconciliation delta not independently reviewed"),
    "profile-draft": ("owner-signature", f"{P_DOCS}/release-profiles/FIRST_SCHOOL_PORTAL_V1.md", r"\*\*Status: DRAFT, unapproved\.\*\*", "release profile is DRAFT, unapproved"),
    "counsel-open": ("counsel", "docs/ops/LAUNCH_PACKET.md", r"no real school data may be entered until counsel signs off", "counsel sign-off not recorded"),
    "fixed-not-live": ("owner-production-act", "scripts/masterpiece/state.json", r"FIXED_NOT_LIVE; production action remains owner-gated", "known-open FIXED_NOT_LIVE items need the owner's production act"),
    "native-excluded": ("exclusion", f"{P_DOCS}/owner-decisions/OWNER_DECISIONS_2026-11-07.md", r"Native apps and the App Store are out of v1", "OWNER-2026-11-07-A item 3 excludes native from v1"),
    # Code-gap probes: repository work an agent can do.
    "ledger-open": ("code", "scripts/masterpiece/state.json", r'"status": "(BINDING|HYPOTHESIS)"', "ledger has open BINDING/HYPOTHESIS entries"),
    "dto-swagger-debt": ("code", "backend/src/common/controller-dto-swagger-coverage.exceptions.json", r'"DEBT\(', "DTO/Swagger DEBT entries remain"),
    "unclassified-ops": ("code", "backend/operation-catalogue.json", r'"unclassified_count": [1-9]', "operation catalogue still has unclassified operations"),
    "browser-token-persisted": ("code", "apps/portal/src/integrations/supabase/client.ts", r"persistSession: true", "generated client still persists a browser session"),
    "assertion-free-debt": ("code", "backend/.assertion-free-spec-baseline", r"^[1-9]", "assertion-free spec blocks remain admitted"),
}

# Environment kinds whose evidence must come from outside this repository run.
NEEDS = {
    "staging": "the local release-restricted staging stack (Docker, real PostgreSQL, provider)",
    "host": "the owner-selected host, after LB-28",
    "device": "a representative Android phone and network",
    "browser": "a production-mode browser run against a built artifact",
    "review": "an independent reviewer who is not the author",
    "candidate": "a selected release-candidate commit (OWNER-ARTIFACT-001)",
}

# Row map. subject: blocker whose holding makes the row NOT MET.
ROWS = {
    "G0.1": dict(checks=["candidate-inventory"], blockers=["artifact-open"], needs=["candidate"], gaps=[]),
    "G0.2": dict(checks=[], blockers=["host-open", "topology-open", "artifact-open", "r2-unsigned"], needs=[], gaps=[], subject="host-open"),
    "G0.3": dict(checks=["backend-build", "openapi-freshness", "operation-catalogue", "release-artifact-build", "migration-order", "canonical-receipt"], blockers=["host-open"], needs=["staging"], gaps=[]),
    "G0.4": dict(checks=["candidate-inventory"], blockers=["artifact-open"], needs=["candidate"], gaps=[]),
    "G0.5": dict(checks=[], blockers=["r2-unsigned"], needs=["candidate"], gaps=[]),
    "G1.1": dict(checks=[], blockers=["r2-unsigned", "profile-draft"], needs=["review"], gaps=[], subject="r2-unsigned"),
    "G1.2": dict(checks=["reconcile"], blockers=["r2-unsigned"], needs=[], gaps=["per-AC activation/evidence validator with family-switch rejection"]),
    "G1.3": dict(checks=["reconcile"], blockers=["pending-cells"], needs=[], gaps=[], subject="pending-cells"),
    "G1.4": dict(checks=["blueprint-structure"], blockers=["blueprint-not-admitted"], needs=["review"], gaps=[], subject="blueprint-not-admitted"),
    "G1.5": dict(checks=["stale-examples"], blockers=["host-open"], needs=["review"], gaps=[]),
    "G1.6": dict(checks=[], blockers=["r2-unsigned", "delta-not-reviewed"], needs=[], gaps=["issuer-versus-approver separation-of-duty scenarios"]),
    "G1.7": dict(checks=[], blockers=["delta-not-reviewed"], needs=["review"], gaps=[]),
    "G2.1": dict(checks=["operation-catalogue", "release-catalogue"], blockers=["adr007-proposed"], needs=["review"], gaps=["unclassified-ops"]),
    "G2.2": dict(checks=["backend-build", "operation-catalogue", "release-artifact-build"], blockers=["adr007-proposed"], needs=["candidate"], gaps=[]),
    "G2.3": dict(checks=["release-authority"], blockers=["adr007-proposed"], needs=[], gaps=[]),
    "G2.4": dict(checks=[], blockers=["adr007-proposed", "r2-unsigned"], needs=["candidate"], gaps=[], subject="r2-unsigned"),
    "G2.5": dict(checks=["release-catalogue"], blockers=["adr007-proposed"], needs=[], gaps=["no-tenant-effect proofs for every public/pre-auth/meta-control operation"]),
    "G2.6": dict(checks=[], blockers=["adr007-proposed"], needs=["staging"], gaps=[]),
    "G3.1": dict(checks=[], blockers=[], needs=["staging", "browser"], gaps=["browser-token-persisted"]),
    "G3.2": dict(checks=[], blockers=[], needs=["staging"], gaps=[]),
    "G3.3": dict(checks=[], blockers=[], needs=["candidate"], gaps=["revocation-between-requests scenarios for every enabled operation"]),
    "G3.4": dict(checks=["migration-rls"], blockers=[], needs=["staging", "review"], gaps=["service-role query-class census beyond the 200-table diagnostic"]),
    "G3.5": dict(checks=[], blockers=[], needs=["staging"], gaps=[]),
    "G3.6": dict(checks=["endpoint-dto-binding"], blockers=[], needs=["review"], gaps=["one reviewed rich-text sanitizer with parser-differential tests"]),
    "G3.7": dict(checks=[], blockers=["host-open"], needs=["host"], gaps=[], subject="host-open"),
    "G3.8": dict(checks=[], blockers=["host-open"], needs=["host"], gaps=[]),
    "G3.9": dict(checks=[], blockers=["counsel-open"], needs=[], gaps=[], subject="counsel-open"),
    "G4.1": dict(checks=["openapi-freshness", "endpoint-dto-binding", "openapi-breaking", "openapi-responses", "shared-ts-projection"], blockers=[], needs=[], gaps=["dto-swagger-debt"]),
    "G4.2": dict(checks=[], blockers=[], needs=["staging"], gaps=["declared semantics census of every V1 list endpoint"]),
    "G4.3": dict(checks=[], blockers=[], needs=["staging"], gaps=[]),
    "G4.4": dict(checks=[], blockers=[], needs=["staging"], gaps=["reversal-lock and currency-refusal real-PG proofs"]),
    "G4.5": dict(checks=[], blockers=["exclusions-unsigned"], needs=["staging"], gaps=[]),
    "G4.6": dict(checks=[], blockers=["exclusions-unsigned"], needs=["staging"], gaps=[]),
    "G4.7": dict(checks=["migration-order", "migration-rls"], blockers=[], needs=["staging"], gaps=[]),
    "G5.1": dict(checks=[], blockers=["r2-unsigned"], needs=["browser"], gaps=[], subject="r2-unsigned"),
    "G5.2": dict(checks=[], blockers=[], needs=["browser"], gaps=["lost-response and remount-loss cases on remaining enabled screens"]),
    "G5.3": dict(checks=[], blockers=[], needs=["browser"], gaps=[]),
    "G5.4": dict(checks=[], blockers=[], needs=["device"], gaps=[]),
    "G5.5": dict(checks=[], blockers=["r2-unsigned"], needs=["browser"], gaps=[]),
    "G5.6": dict(checks=[], blockers=["r2-unsigned"], needs=["device"], gaps=[], subject="r2-unsigned"),
    "G5.7": dict(checks=[], blockers=["host-open"], needs=["device"], gaps=[], subject="host-open"),
    "G5.8": dict(checks=[], blockers=[], needs=["browser"], gaps=[]),
    "G6.1": dict(checks=["canonical-receipt"], blockers=[], needs=["staging", "candidate"], gaps=[], required=["canonical-receipt"]),
    "G6.2": dict(checks=["gate-mutation-proofs"], blockers=[], needs=[], gaps=["source-bound revert proof for every authoritative control"]),
    "G6.3": dict(checks=[], blockers=[], needs=["staging"], gaps=[]),
    "G6.4": dict(checks=["orphan-tests", "assertion-free", "backend-vacuity"], blockers=[], needs=[], gaps=["assertion-free-debt"]),
    "G6.5": dict(checks=[], blockers=["artifact-open"], needs=["candidate"], gaps=[]),
    "G6.6": dict(checks=[], blockers=["artifact-open"], needs=["review", "candidate"], gaps=[], subject="artifact-open"),
    "G7.1": dict(checks=[], blockers=["host-open"], needs=["host"], gaps=[], subject="host-open"),
    "G7.2": dict(checks=[], blockers=["artifact-open"], needs=["candidate"], gaps=[], subject="artifact-open"),
    "G7.3": dict(checks=[], blockers=["host-open"], needs=["staging"], gaps=[]),
    "G7.4": dict(checks=[], blockers=["ops-open"], needs=["host"], gaps=[], subject="ops-open"),
    "G7.5": dict(checks=[], blockers=["ops-open"], needs=["host"], gaps=[], subject="ops-open"),
    "G7.6": dict(checks=[], blockers=[], needs=[], gaps=[], exclusion="native-excluded"),
    "G7.7": dict(checks=[], blockers=["fixed-not-live", "host-open"], needs=["host"], gaps=[], subject="fixed-not-live"),
    "G8.1": dict(checks=["ledger-integrity"], blockers=["fixed-not-live"], needs=[], gaps=["ledger-open"], subject="ledger-open"),
    "G8.2": dict(checks=["ledger-integrity"], blockers=[], needs=["candidate"], gaps=["ledger-open"]),
    "G8.3": dict(checks=["anchor-invalidation"], blockers=[], needs=["candidate"], gaps=["invalidation bound to the ledger/receipt lifecycle"]),
}


def probe_holds(root, probe_id):
    _kind, path, pattern, _meaning = PROBES[probe_id]
    text = (root / path).read_text()
    return re.search(pattern, text, re.MULTILINE) is not None


def probe_evidence(root, probe_id):
    _kind, path, pattern, meaning = PROBES[probe_id]
    lines = [ln for ln in (root / path).read_text().splitlines() if re.search(pattern, ln)]
    first = lines[0].strip()[:80] if lines else ""
    return f"{meaning}: {len(lines)} matching line(s) in {path}, first `{first}`"


def gap_open(root, gap):
    """A gap named by a probe id clears when the probe stops matching; a prose gap stays open."""
    return probe_holds(root, gap) if gap in PROBES else True


def need_met(root, row_id, need, evidence_index):
    """A need is met only by a retained evidence file registered for that row and kind."""
    path = evidence_index.get(row_id, {}).get(need)
    return bool(path) and (root / path).is_file()


def decide(row, results, holds, open_gaps, unmet_needs, prior):
    """Pure status rule; see the module docstring."""
    if row.get("exclusion"):
        return "NOT APPLICABLE" if holds.get(row["exclusion"]) else "PARTIAL"
    exits = [results[c]["exit_code"] for c in row["checks"]]
    for required in row.get("required", []):
        if results[required]["exit_code"] != 0:
            return "NOT MET"
    subject = row.get("subject")
    if subject and (holds.get(subject) or subject in open_gaps):
        return "NOT MET"
    blocked = any(holds.get(b) for b in row["blockers"])
    if not blocked and not open_gaps and not unmet_needs and exits and all(e == 0 for e in exits):
        return "MET"
    if exits and all(e != 0 for e in exits):
        return "NOT MET"
    return "PARTIAL" if prior != "NOT MET" or exits else "NOT MET"


def category(status, row, holds, open_gaps, unmet_needs):
    if status == "MET":
        return "met by code"
    if status == "NOT APPLICABLE":
        return "not applicable"
    external = [PROBES[b][0] for b in row["blockers"] if holds.get(b)] + list(unmet_needs)
    if not external:
        return "provable from code"
    return "needs " + ", ".join(dict.fromkeys(external))


def run_check(root, command, timeout):
    try:
        proc = subprocess.run(
            command, shell=True, cwd=root, capture_output=True, text=True, timeout=timeout,
            env={**__import__("os").environ, "PYTHONDONTWRITEBYTECODE": "1", "NO_COLOR": "1"},
        )
        out = (proc.stdout + proc.stderr).strip()
        code = proc.returncode
    except subprocess.TimeoutExpired:
        out, code = f"TIMEOUT after {timeout}s", 124
    lines = [line for line in out.splitlines() if line.strip()]
    return {"command": command, "exit_code": code, "last_line": result_line(lines), "output_tail": lines[-6:]}


def result_line(lines):
    """node --test ends on a duration line; report its pass/fail counts instead."""
    counts = [ln.strip() for ln in lines if re.match(r"^(ℹ|#) (tests|pass|fail) \d+$", ln.strip())]
    if counts:
        return ", ".join(counts)
    return lines[-1] if lines else ""


def git(root, *args):
    return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=True).stdout.strip()


def measure(root, previous, date, only=None, evidence_index=None):
    evidence_index = evidence_index or {}
    prior_rows = {r["id"]: r for r in previous["rows"]}
    if list(prior_rows) != list(ROWS):
        raise ValueError("row map differs from the previous measurement's checklist rows")
    head = git(root, "rev-parse", "HEAD")
    status_lines = git(root, "status", "--porcelain=v1", "--untracked-files=no")
    wanted = [c for c in CHECKS if only is None or c in only]
    results = {}
    for cid in wanted:
        command, timeout = CHECKS[cid]
        print(f"[{cid}] {command}", file=sys.stderr, flush=True)
        results[cid] = run_check(root, command, timeout)
        print(f"   exit {results[cid]['exit_code']}: {results[cid]['last_line'][:160]}", file=sys.stderr, flush=True)
    holds = {p: probe_holds(root, p) for p in PROBES}
    rows, counts, sources = [], {s: 0 for s in STATUSES}, {}
    for rid, row in ROWS.items():
        prior = prior_rows[rid]
        missing = [c for c in row["checks"] if c not in results]
        if missing:
            raise ValueError(f"{rid}: checks not executed: {missing}")
        open_gaps = [g for g in row["gaps"] if gap_open(root, g)]
        unmet = [n for n in row["needs"] if not need_met(root, rid, n, evidence_index)]
        status = decide(row, results, holds, open_gaps, unmet, prior["status"])
        counts[status] += 1
        ev_path = prior["evidence_file"].split(":")[0]
        if (root / ev_path).is_file():
            sources[ev_path] = "sha256:" + sha256((root / ev_path).read_bytes()).hexdigest()
        for p in row["blockers"] + [g for g in row["gaps"] if g in PROBES]:
            sources[PROBES[p][1]] = "sha256:" + sha256((root / PROBES[p][1]).read_bytes()).hexdigest()
        rows.append({
            "id": rid,
            "checklist_line": prior["checklist_line"],
            "title": prior["title"],
            "status": status,
            "prior_status_20261208": prior["status"],
            "category": category(status, row, holds, open_gaps, unmet),
            "evidence_file": prior["evidence_file"],
            "checks": [{"id": c, "exit_code": results[c]["exit_code"], "last_line": results[c]["last_line"]} for c in row["checks"]],
            "blockers_holding": [{"probe": b, "kind": PROBES[b][0], "path": PROBES[b][1], "meaning": PROBES[b][3]} for b in row["blockers"] if holds[b]],
            "needs_unmet": [{"kind": n, "meaning": NEEDS[n]} for n in unmet],
            "code_gaps_open": [
                (probe_evidence(root, g) if g in PROBES else g)
                for g in open_gaps
            ],
            "bucket": prior["bucket"],
            "next_action": prior["next_action"],
        })
    return {
        "schema": "brightpath.preflight-assessment.v2",
        "date": date,
        "source_commit": head,
        "worktree_tracked_changes": status_lines.splitlines(),
        "generator": "docs/release/preflight_remeasure.py",
        "rule": __doc__.split("Each row's status is computed, not typed:")[1].strip(),
        "counts": counts,
        "rows": rows,
        "probes": {p: {"kind": PROBES[p][0], "path": PROBES[p][1], "holds": holds[p], "meaning": PROBES[p][3]} for p in PROBES},
        "checks": results,
        "sources": [{"path": p, "sha256": h} for p, h in sorted(sources.items())],
        "previous": {"path": previous.get("_path"), "counts": previous["counts"], "source_commit": previous["source_commit"]},
        "old_counts_20261129": previous["old_counts_20261129"],
        "closed_rows": [
            f"{r['id']} ({r['status']})" for r in rows
            if r["status"] in ("MET", "NOT APPLICABLE") and r["status"] != r["prior_status_20261208"]
        ],
        "execution_boundary": "Only the checks object holds commands run by this generator, with real exits. No Docker, staging stack, provider, device, browser or owner signature was used. A blocker probe reads a repository file; it is not an approval.",
    }


def summary(counts):
    return "58 rows: " + ", ".join(f"{s} {counts[s]}" for s in STATUSES) + "."


def render(record):
    out = [
        f"# V1 preflight re-measure — {record['date']}",
        "",
        f"Generated by `{record['generator']}` at `{record['source_commit']}`. "
        "Statuses come from the rule below; nothing in this table is typed by hand. "
        "Report-only: no release, activation or lifecycle authority (INV-VERIFY-161).",
        "",
        f"Before ({record['previous']['source_commit'][:10]}): "
        + ", ".join(f"{k} {v}" for k, v in record["previous"]["counts"].items()) + ".",
        "",
        summary(record["counts"]),
        "",
        "Rule: " + " ".join(record["rule"].split()),
        "",
        "| ID / source line | Checklist item | Status | Category | Checks (exit) | Holding blockers, unmet needs, open code gaps |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for r in record["rows"]:
        checks = "; ".join(f"`{c['id']}` {c['exit_code']}" for c in r["checks"]) or "none"
        rest = "; ".join(
            [f"{b['kind']}: {b['meaning']}" for b in r["blockers_holding"]]
            + [f"needs {n['kind']}" for n in r["needs_unmet"]]
            + [f"code: {g}" for g in r["code_gaps_open"]]
        ) or "none"
        out.append(f"| {r['id']} / {r['checklist_line']} | {r['title']} | {r['status']} | {r['category']} | {checks} | {rest} |")
    out += ["", "## Executed checks", "", "| Check | Command | Exit | Last output line |", "| --- | --- | --- | --- |"]
    for cid, c in record["checks"].items():
        last = c["last_line"].replace("|", "\\|")[:220]
        out.append(f"| {cid} | `{c['command'][:120]}` | {c['exit_code']} | {last} |")
    out += ["", "## Probes", "", "| Probe | Kind | File | Holds |", "| --- | --- | --- | --- |"]
    for pid, p in record["probes"].items():
        out.append(f"| {pid} | {p['kind']} | `{p['path']}` | {'yes' if p['holds'] else 'no'} |")
    return "\n".join(out) + "\n"


INTRO = re.compile(r"Re-measured .*?\n\n(?=58 rows: )", re.DOTALL)
TOTAL = re.compile(r"^58 rows: [^\n]*$", re.MULTILINE)


def update_inventory(text, record):
    """Rewrite only the measured parts of the inventory: intro, totals line, status cells."""
    sha = record["source_commit"][:10]
    intro = (
        f"Re-measured {record['date']} on dev `{sha}` by `{record['generator']}`: every status\n"
        "below is computed from checks it executed and repository probes it read, per\n"
        f"INV-VERIFY-161; results, probes and the rule are in `{record['report']}` and its\n"
        "JSON sibling. The evidence-cell prose below is history and claims no fresh run.\n\n"
    )
    text, n = INTRO.subn(lambda _m: intro, text, count=1)
    if n != 1:
        raise ValueError("inventory intro paragraph not found")
    text, n = TOTAL.subn(summary(record["counts"]), text, count=1)
    if n != 1:
        raise ValueError("inventory totals line not found")
    for row in record["rows"]:
        cell = re.compile(
            rf"^(\| {re.escape(row['id'])} / \d+ \|[^|\n]+\| )(?:MET|PARTIAL|NOT MET|NOT APPLICABLE)(?: \([^|\n]*\))?( \|)",
            re.MULTILINE,
        )
        stamp = f"{row['status']} (generated {record['date']} at `{sha}`: {record['report']})"
        text, n = cell.subn(lambda m, stamp=stamp: m[1] + stamp + m[2], text, count=1)
        if n != 1:
            raise ValueError(f"inventory row {row['id']} not found")
    return text


def main(argv):
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", required=True)
    parser.add_argument("--previous", required=True)
    parser.add_argument(
        "--evidence-index",
        default="docs/release/preflight-evidence-index.json",
        help="JSON {row: {need: path}} registering retained external evidence (staging, host, device, browser, review, candidate)",
    )
    args = parser.parse_args(argv)
    root = Path.cwd()
    previous = json.loads(Path(args.previous).read_text())
    previous["_path"] = args.previous
    index = {k: v for k, v in json.loads(Path(args.evidence_index).read_text()).items() if not k.startswith("_")}
    record = measure(root, previous, args.date, evidence_index=index)
    stem = f"docs/evidence/preflight-v1-rows-{args.date.replace('-', '')}"
    record["report"] = stem + ".md"
    Path(stem + ".json").write_text(json.dumps(record, indent=2, ensure_ascii=False) + "\n")
    Path(stem + ".md").write_text(render(record))
    inventory = root / "docs/release/V1_PREFLIGHT_EVIDENCE.md"
    inventory.write_text(update_inventory(inventory.read_text(), record))
    print(summary(record["counts"]))


class RemeasureTests(unittest.TestCase):
    def row(self, **kw):
        base = dict(checks=["a"], blockers=[], needs=[], gaps=[])
        base.update(kw)
        return base

    def ok(self, code=0):
        return {"a": {"exit_code": code}, "b": {"exit_code": 0}}

    def test_met_needs_every_check_green_and_nothing_open(self):
        self.assertEqual(decide(self.row(), self.ok(), {}, [], [], "PARTIAL"), "MET")

    def test_failing_check_prevents_met(self):
        self.assertNotEqual(decide(self.row(checks=["a", "b"]), self.ok(1), {}, [], [], "PARTIAL"), "MET")

    def test_holding_blocker_prevents_met(self):
        self.assertEqual(decide(self.row(blockers=["x"]), self.ok(), {"x": True}, [], [], "PARTIAL"), "PARTIAL")

    def test_cleared_blocker_allows_met(self):
        self.assertEqual(decide(self.row(blockers=["x"]), self.ok(), {"x": False}, [], [], "PARTIAL"), "MET")

    def test_unmet_need_or_open_gap_prevents_met(self):
        self.assertEqual(decide(self.row(), self.ok(), {}, [], ["staging"], "PARTIAL"), "PARTIAL")
        self.assertEqual(decide(self.row(), self.ok(), {}, ["gap"], [], "PARTIAL"), "PARTIAL")

    def test_row_without_checks_is_never_met(self):
        self.assertNotEqual(decide(self.row(checks=[]), {}, {}, [], [], "PARTIAL"), "MET")

    def test_required_check_failure_is_not_met(self):
        row = self.row(required=["a"])
        self.assertEqual(decide(row, self.ok(1), {}, [], [], "PARTIAL"), "NOT MET")

    def test_holding_subject_is_not_met(self):
        row = self.row(blockers=["x"], subject="x")
        self.assertEqual(decide(row, self.ok(), {"x": True}, [], [], "PARTIAL"), "NOT MET")

    def test_exclusion_only_while_its_probe_holds(self):
        row = self.row(checks=[], exclusion="n")
        self.assertEqual(decide(row, {}, {"n": True}, [], [], "NOT APPLICABLE"), "NOT APPLICABLE")
        self.assertEqual(decide(row, {}, {"n": False}, [], [], "NOT APPLICABLE"), "PARTIAL")

    def test_result_line_prefers_node_test_counts(self):
        lines = ["✔ x", "ℹ tests 3", "ℹ pass 2", "ℹ fail 1", "ℹ duration_ms 9.1"]
        self.assertEqual(result_line(lines), "ℹ tests 3, ℹ pass 2, ℹ fail 1")
        self.assertEqual(result_line(["CHECK OK"]), "CHECK OK")
        self.assertEqual(result_line([]), "")

    def test_update_inventory_rewrites_only_measured_cells(self):
        text = (
            "# Inv\n\nRe-measured 2026-12-08 on old.\nMore.\n\n58 rows: MET 0, PARTIAL 1, NOT MET 0, NOT APPLICABLE 0.\n\n"
            "| G0.1 / 20 | Item | PARTIAL (executed 2026-11-29 on `x`: y) | prose kept |\n"
        )
        record = {
            "date": "2026-12-11", "source_commit": "0123456789abcdef", "generator": "g.py", "report": "r.md",
            "counts": {"MET": 1, "PARTIAL": 0, "NOT MET": 0, "NOT APPLICABLE": 0},
            "rows": [{"id": "G0.1", "status": "MET"}],
        }
        out = update_inventory(text, record)
        self.assertIn("58 rows: MET 1, PARTIAL 0, NOT MET 0, NOT APPLICABLE 0.", out)
        self.assertIn("| G0.1 / 20 | Item | MET (generated 2026-12-11 at `0123456789`: r.md) | prose kept |", out)
        self.assertNotIn("Re-measured 2026-12-08", out)
        with self.assertRaisesRegex(ValueError, "G9.9"):
            update_inventory(text, dict(record, rows=[{"id": "G9.9", "status": "MET"}]))

    def test_probe_reads_the_file(self):
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / PROBES["r2-unsigned"][1]
            path.parent.mkdir(parents=True)
            path.write_text("# R2\n\nStatus: DRAFT — NOT SIGNED\n")
            self.assertTrue(probe_holds(root, "r2-unsigned"))
            path.write_text("# R2\n\nStatus: SIGNED\n")
            self.assertFalse(probe_holds(root, "r2-unsigned"))

    def test_need_met_only_by_an_existing_registered_file(self):
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            index = {"G5.4": {"device": "receipt.json"}}
            self.assertFalse(need_met(root, "G5.4", "device", index))
            (root / "receipt.json").write_text("{}")
            self.assertTrue(need_met(root, "G5.4", "device", index))
            self.assertFalse(need_met(root, "G5.4", "browser", index))

    def test_row_map_covers_every_checklist_row_once(self):
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from preflight_totals import CHECKLIST, checklist_ids  # noqa: PLC0415

        root = Path(__file__).resolve().parents[2]
        self.assertEqual(list(ROWS), checklist_ids((root / CHECKLIST).read_text()))

    def test_every_reference_resolves(self):
        root = Path(__file__).resolve().parents[2]
        for rid, row in ROWS.items():
            for c in row["checks"] + row.get("required", []):
                self.assertIn(c, CHECKS, rid)
            for b in row["blockers"] + ([row["subject"]] if row.get("subject") in PROBES else []):
                self.assertIn(b, PROBES, rid)
            for n in row["needs"]:
                self.assertIn(n, NEEDS, rid)
        for pid, (_k, path, _p, _m) in PROBES.items():
            self.assertTrue((root / path).is_file(), pid)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main(sys.argv[1:])
