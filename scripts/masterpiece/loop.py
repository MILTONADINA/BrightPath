#!/usr/bin/env python3
"""BrightPath masterpiece loop — a SELF-IMPROVING audit/fix cycle.

One round = detect (N bounded angles) -> calibrate -> triage -> fix (per
surface, disjoint) -> central verify -> LEARN -> next round. Stops only after
N consecutive trustworthy, fully-covered rounds find zero actionable defects.

Self-improvement is the point. Each round mutates its own inputs:
  1. fixed_titles grows          -> angles are told what NOT to re-report.
  2. learned_failure_classes     -> recurring defect classes reach every brief.
  3. angle_yield tracked         -> exhausted angles are retired.
  4. harness self-repair         -> angle deaths shrink the file budget.
  5. regressions feed protocol   -> preservation requirements compound.
  6. calibration refutations    -> recurring audit biases become mandatory
                                    remedies in every later brief.
"""
import argparse
import glob
import hashlib
import json
import os
import random
import re
import shlex
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path("/Users/milto/Projects/BrightPath")
HOME = Path("/Users/milto/.claude/projects/-Users-milto-Projects-BrightPath")
MASTERPIECE = ROOT / "scripts/masterpiece"
STATE = MASTERPIECE / "state.json"
REACHABLE_FILES = MASTERPIECE / "reachable_files.json"
AUDITED_FILES = MASTERPIECE / "audited_files.json"

CAUSE_RULES = {
    "no-production-reachability": (
        "no production caller", "no production call", "unreachable route",
        "not production reachable", "cannot be reached", "cannot reach",
        "no active capability", "no capability can", "not mounted",
        "never mounted", "no route exposes", "no live caller",
    ),
    "guarded-elsewhere": (
        "guarded elsewhere", "already guarded", "upstream guard",
        "service layer guard", "controller guard", "mandatory guard",
        "authorization is enforced", "authorisation is enforced",
    ),
    "intended-behaviour": (
        "intended behaviour", "intended behavior", "by design",
        "documented behavior", "documented behaviour", "expected behavior",
        "expected behaviour",
    ),
    "dead-or-legacy-duplicate": (
        "dead code", "legacy duplicate", "legacy implementation",
        "unused duplicate", "orphaned component", "orphaned file",
        "superseded implementation",
    ),
    "production-flag-disabled": (
        "compile-time flag", "compile time flag", "flag not set",
        "flag is not set", "production builds do not", "production build does not",
        "disabled in production", "conditional compilation",
    ),
    "wrong-model-or-column": (
        "wrong model", "wrong column", "different model", "different column",
        "same-named column", "same named column", "actual column type",
        "column belongs to", "model does not have",
    ),
}

REMEDIES = {
    "no-production-reachability":
        "REMEDY — PROVE PRODUCTION REACHABILITY BEFORE REPORTING: Name the "
        "production entry point, route/screen/job, caller chain, and active "
        "role or capability that lets a real user execute the exact branch. "
        "A mounted component is still unreachable when no active capability "
        "can open it. If this proof fails, classify dead/config code accurately; "
        "do not report a user-facing defect. This requirement moved an "
        "independent sample from 31% to 88% confirmed.",
    "guarded-elsewhere":
        "REMEDY — TRACE THE EFFECTIVE GUARD END TO END: Quote the controller, "
        "service, policy, or caller guard that actually governs the operation "
        "and prove the candidate reaches the effect without it. A missing local "
        "check is not a bypass when a mandatory upstream guard already enforces it.",
    "intended-behaviour":
        "REMEDY — PROVE A VIOLATED REQUIREMENT: Before calling surprising code "
        "defective, name the product invariant it violates and rule out documented "
        "retention, lifecycle, currency, and soft-delete behaviour.",
    "dead-or-legacy-duplicate":
        "REMEDY — RULE OUT THE CANONICAL IMPLEMENTATION: Prove this exact file is "
        "imported or called from a production entry and search for its live "
        "replacement. Defects confined to dead or legacy duplicates are dead-code "
        "findings, not live workflow failures.",
    "production-flag-disabled":
        "REMEDY — PROVE THE PRODUCTION FLAG: Quote the release build or runtime "
        "configuration that enables the branch. A compile-time or feature-flagged "
        "path that production never enables is a config/dead-code finding, not a "
        "live user defect.",
    "wrong-model-or-column":
        "REMEDY — RESOLVE THE EXACT RUNTIME MODEL AND COLUMN: Trace the call site "
        "to the canonical schema field and quote its type, units, and nullability. "
        "A same-named field on another model is not evidence.",
}

VERIFIER_BRIEF = """AUTHORIZED read-only verification of our own codebase.

Independently verify EVERY sampled finding against the production code. Default
to REFUTING the claim: actively search for the caller, route, role/capability,
upstream guard, intended behaviour, production flag, and exact schema model that
would disprove it. Do not trust the producing auditor's reasoning or verdict.

For every REFUTED verdict, quoted_line must contain the exact code/config line
that disproves the claim, and why must explain the decisive contradiction. For
CONFIRMED, quote the decisive proving line. Use UNCERTAIN only after exhausting
the relevant production path, and state exactly what evidence is missing.

Return STRICT JSON only, no fence or prose, with exactly this shape:
{"confirmed":0,"refuted":0,"uncertain":0,"verdicts":[{"n":1,"file":"path:line","verdict":"CONFIRMED|REFUTED|UNCERTAIN","why":"","quoted_line":""}],"assessment":""}

The numbered, deterministically sampled findings follow:
"""


def ensure_state_defaults(state):
    calibration = state.setdefault("calibration", {})
    calibration.setdefault("master_seed", 20260815)
    calibration.setdefault("pass_threshold", 0.70)
    calibration.setdefault("remedy_threshold", 2)
    calibration.setdefault("round_seeds", {})
    state.setdefault("calibration_history", [])
    state.setdefault("brief_amendments", [])
    return state


def load(path=STATE):
    return ensure_state_defaults(json.loads(Path(path).read_text()))


def atomic_write(path, content):
    """Write bytes atomically in the destination directory."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    mode = (path.stat().st_mode & 0o777) if path.exists() else 0o644
    fd, tmp_name = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    tmp = Path(tmp_name)
    try:
        os.fchmod(fd, mode)
        with os.fdopen(fd, "wb") as handle:
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()


def write_json_atomic(path, value):
    atomic_write(path, (json.dumps(value, indent=2) + "\n").encode())


def save(state, path=STATE):
    """Atomically replace state after preserving its previous bytes as .bak."""
    path = Path(path)
    if path.exists():
        atomic_write(Path(f"{path}.bak"), path.read_bytes())
    write_json_atomic(path, state)


def sh(cmd, timeout=None):
    return subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True,
                          text=True, timeout=timeout)


def parse_json_blob(path):
    try:
        text = Path(path).read_text(errors="ignore")
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", text, re.S)
            return json.loads(match.group(0)) if match else None
    except Exception:
        return None


def round_identity(round_dir):
    name = Path(round_dir).name
    match = re.fullmatch(r"r(\d+)", name, re.I)
    return int(match.group(1)) if match else name


def seed_for_round(state, round_dir):
    calibration = state["calibration"]
    key = str(Path(round_dir).expanduser().resolve())
    seeds = calibration["round_seeds"]
    if key not in seeds:
        material = f"{calibration['master_seed']}::{key}".encode()
        seeds[key] = int.from_bytes(hashlib.sha256(material).digest()[:8], "big")
    return seeds[key]


# -------------------------------------------------------------- calibration ---
def collect_result_findings(round_dir):
    """Return findings annotated with their producing result and angle."""
    records = []
    round_dir = Path(round_dir)
    for path in sorted(round_dir.glob("*.json")):
        if path.name.startswith("_"):
            continue
        data = parse_json_blob(path)
        if not isinstance(data, dict) or not isinstance(data.get("findings"), list):
            continue
        producer = path.stem
        angle = str(data.get("angle") or producer)
        for index, finding in enumerate(data["findings"], 1):
            if not isinstance(finding, dict):
                continue
            severity = str(finding.get("severity") or "unknown").strip().lower()
            records.append({
                "producer": producer,
                "angle": angle,
                "result_file": path.name,
                "finding_index": index,
                "severity": severity,
                "finding": finding,
            })
    return records


def stratified_sample(records, n, seed):
    """Balance picks across producer/angle first and severity second."""
    if n <= 0:
        raise ValueError("--n must be greater than zero")
    if len(records) < n:
        raise ValueError(
            f"requested {n} calibration findings, but only {len(records)} exist")

    queues = defaultdict(list)
    for record in records:
        agent = (record["producer"], record["angle"])
        queues[(agent, record["severity"])].append(record)

    rng = random.Random(seed)
    for queue in queues.values():
        rng.shuffle(queue)

    agent_counts = Counter()
    severity_counts = Counter()
    stratum_counts = Counter()
    selected = []
    while len(selected) < n:
        candidates = [key for key, queue in queues.items() if queue]
        if not candidates:
            raise AssertionError("stratified sampler exhausted before requested size")
        rng.shuffle(candidates)
        key = min(candidates, key=lambda item: (
            agent_counts[item[0]],
            severity_counts[item[1]],
            stratum_counts[item],
        ))
        record = queues[key].pop()
        selected.append(record)
        agent_counts[key[0]] += 1
        severity_counts[key[1]] += 1
        stratum_counts[key] += 1
    return selected


def count_by(records, key):
    return dict(sorted(Counter(record[key] for record in records).items()))


def verifier_command(sample_path, verdict_path):
    sample_path = Path(sample_path).resolve()
    verdict_path = Path(verdict_path).resolve()
    return (
        f"codex exec --sandbox read-only -o {shlex.quote(str(verdict_path))} \"$(\n"
        f"  printf '%s\\n\\n' {shlex.quote(VERIFIER_BRIEF)}\n"
        f"  cat {shlex.quote(str(sample_path))}\n"
        ")\" < /dev/null"
    )


def calibrate_round(state, round_dir, n=16, state_path=STATE,
                    sample_path=None, emit=True):
    round_dir = Path(round_dir).expanduser().resolve()
    records = collect_result_findings(round_dir)
    if n <= 0:
        raise ValueError("--n must be greater than zero")
    if len(records) < n:
        raise ValueError(
            f"requested {n} calibration findings, but only {len(records)} exist")
    seed = seed_for_round(state, round_dir)
    save(state, state_path)
    selected = stratified_sample(records, n, seed)

    numbered = []
    for number, record in enumerate(selected, 1):
        item = dict(record["finding"])
        item.update({
            "n": number,
            "agent": record["producer"],
            "producer": record["producer"],
            "angle": record["angle"],
            "result_file": record["result_file"],
            "finding_index": record["finding_index"],
            "severity": record["severity"],
        })
        numbered.append(item)

    sample = {
        "round": round_identity(round_dir),
        "round_dir": str(round_dir),
        "seed": seed,
        "requested_n": n,
        "sampled_n": len(numbered),
        "stratified_by": ["producer/angle", "severity"],
        "population": {
            "findings": len(records),
            "by_severity": count_by(records, "severity"),
            "by_producer": count_by(records, "producer"),
            "by_angle": count_by(records, "angle"),
        },
        "sample_counts": {
            "by_severity": dict(sorted(Counter(
                item["severity"] for item in numbered).items())),
            "by_producer": dict(sorted(Counter(
                item["producer"] for item in numbered).items())),
            "by_angle": dict(sorted(Counter(
                item["angle"] for item in numbered).items())),
        },
        "sample": numbered,
    }
    sample_path = Path(sample_path) if sample_path else round_dir / "_calibration_sample.json"
    write_json_atomic(sample_path, sample)
    command = verifier_command(
        sample_path, round_dir / "_calibration_verdict.json")
    if emit:
        producers = len({item["producer"] for item in numbered})
        severities = ", ".join(sorted({item["severity"] for item in numbered}))
        print(f"calibration sample: {len(numbered)}/{len(records)} findings; "
              f"producers={producers}; severities={severities}; seed={seed}")
        print(f"wrote {sample_path}")
        print("READY-TO-RUN VERIFIER COMMAND:")
        print(command)
    return sample, command


def read_strict_json(path):
    try:
        return json.loads(Path(path).read_text())
    except json.JSONDecodeError as error:
        raise ValueError(f"{path} is not strict JSON: {error}") from error


def validate_verdicts(sample, verdict_data):
    if not isinstance(sample, dict) or not isinstance(sample.get("sample"), list):
        raise ValueError("calibration sample must be an object with a sample list")
    if not sample["sample"]:
        raise ValueError("an empty calibration sample cannot establish trust")
    if any(not isinstance(item, dict) or not isinstance(item.get("n"), int)
           or isinstance(item.get("n"), bool) for item in sample["sample"]):
        raise ValueError("every calibration sample item must have an integer n")
    sample_numbers = [item["n"] for item in sample["sample"]]
    if len(set(sample_numbers)) != len(sample_numbers):
        raise ValueError("calibration sample item numbers must be unique")
    if not isinstance(verdict_data, dict):
        raise ValueError("verdict JSON must be an object")
    required = {"confirmed", "refuted", "uncertain", "verdicts", "assessment"}
    missing = sorted(required - set(verdict_data))
    if missing:
        raise ValueError(f"verdict JSON missing keys: {', '.join(missing)}")
    if not isinstance(verdict_data["assessment"], str):
        raise ValueError("assessment must be a string")
    verdicts = verdict_data["verdicts"]
    if not isinstance(verdicts, list):
        raise ValueError("verdicts must be a list")

    expected_n = {item["n"] for item in sample["sample"]}
    seen_n = set()
    counts = Counter()
    normalised = []
    allowed = {"confirmed", "refuted", "uncertain"}
    for verdict in verdicts:
        if not isinstance(verdict, dict):
            raise ValueError("each verdict must be an object")
        number = verdict.get("n")
        if (not isinstance(number, int) or isinstance(number, bool)
                or number not in expected_n or number in seen_n):
            raise ValueError(f"verdict n={number!r} is missing, duplicate, or out of sample")
        value = str(verdict.get("verdict") or "").strip().lower()
        if value not in allowed:
            raise ValueError(f"verdict n={number} has invalid verdict {value!r}")
        if not isinstance(verdict.get("file"), str) or not verdict["file"].strip():
            raise ValueError(f"verdict n={number} must name a file")
        if not isinstance(verdict.get("why"), str) or not verdict["why"].strip():
            raise ValueError(f"verdict n={number} must explain why")
        if (value == "refuted" and
                (not isinstance(verdict.get("quoted_line"), str)
                 or not verdict["quoted_line"].strip())):
            raise ValueError(f"REFUTED verdict n={number} must quote the disproving line")
        item = dict(verdict)
        item["verdict"] = value
        normalised.append(item)
        counts[value] += 1
        seen_n.add(number)

    if seen_n != expected_n:
        absent = sorted(expected_n - seen_n)
        raise ValueError(f"verdicts do not cover the sample; missing n={absent}")
    for key in allowed:
        declared = verdict_data[key]
        if isinstance(declared, bool) or not isinstance(declared, int):
            raise ValueError(f"{key} must be an integer")
        if declared != counts[key]:
            raise ValueError(
                f"declared {key}={declared}, but verdicts contain {counts[key]}")
    return normalised, counts


def diagnose_refutations(verdicts):
    causes = Counter()
    for verdict in verdicts:
        if verdict["verdict"] != "refuted":
            continue
        why = verdict["why"].lower()
        scored = []
        for cause, phrases in CAUSE_RULES.items():
            score = sum(1 for phrase in phrases if phrase in why)
            if score:
                scored.append((score, cause))
        cause = max(scored, key=lambda item: (item[0], item[1]))[1] if scored else "other"
        causes[cause] += 1
    return sorted(causes.items(), key=lambda item: (-item[1], item[0]))


def append_remedies(state, causes, round_id, stamp):
    threshold = state["calibration"]["remedy_threshold"]
    amendments = state["brief_amendments"]
    added = []
    for cause, count in causes:
        if cause not in REMEDIES or count < threshold:
            continue
        for amendment in amendments:
            if (isinstance(amendment, dict) and amendment.get("cause") == cause
                    and amendment.get("active", True)):
                amendment["active"] = False
        amendments.append({
            "cause": cause,
            "remedy": REMEDIES[cause],
            "source_round": round_id,
            "refutations": count,
            "timestamp": stamp,
            "active": True,
        })
        added.append(cause)
    return added


def ingest_calibration(state, round_dir, verdict_path, stamp, state_path=STATE,
                       sample_path=None, emit=True):
    if not isinstance(stamp, str) or not stamp.strip():
        raise ValueError("--stamp must be a non-empty caller-supplied timestamp")
    round_dir = Path(round_dir).expanduser().resolve()
    sample_path = Path(sample_path) if sample_path else round_dir / "_calibration_sample.json"
    sample = read_strict_json(sample_path)
    if not isinstance(sample, dict):
        raise ValueError("calibration sample must be a JSON object")
    if sample.get("round_dir") != str(round_dir):
        raise ValueError("calibration sample belongs to a different round directory")
    if sample.get("seed") != seed_for_round(state, round_dir):
        raise ValueError("calibration sample seed does not match the seed recorded in state")
    verdict_data = read_strict_json(verdict_path)
    verdicts, counts = validate_verdicts(sample, verdict_data)
    n = len(verdicts)
    if n == 0:
        raise ValueError("an empty calibration sample cannot establish trust")

    rates = {name: counts[name] / n
             for name in ("confirmed", "refuted", "uncertain")}
    pass_threshold = state["calibration"]["pass_threshold"]
    passed = rates["confirmed"] >= pass_threshold
    causes = diagnose_refutations(verdicts)
    round_id = round_identity(round_dir)
    added = append_remedies(state, causes, round_id, stamp)
    entry = {
        "round": round_id,
        "round_dir": str(round_dir),
        "n": n,
        "counts": {name: counts[name]
                   for name in ("confirmed", "refuted", "uncertain")},
        "rates": rates,
        "confirm_rate": rates["confirmed"],
        "passed": passed,
        "threshold": pass_threshold,
        "seed": sample["seed"],
        "timestamp": stamp,
        "causes": [{"cause": cause, "count": count} for cause, count in causes],
        "amendments_added": added,
    }
    state["calibration_history"].append(entry)
    save(state, state_path)

    if emit:
        label = "PASS" if passed else "FAIL"
        print(f"CALIBRATION {label}: confirm_rate={rates['confirmed']:.1%} "
              f"threshold={pass_threshold:.1%} n={n}")
        if not passed:
            print("REFUSE FIX STAGE: this round is not trustworthy; apply the "
                  "diagnosed remedy, rerun detection, and recalibrate.")
        print("REFUTATION CAUSES:")
        if causes:
            for cause, count in causes[:5]:
                print(f"- {cause}: {count}")
        else:
            print("- none: 0")
        if added:
            print(f"REMEDIES APPENDED: {', '.join(added)}")
    return entry


# ---------------------------------------------------------------- learning ---
def learn(state, round_dir, findings, wave_reports):
    """Mutate the loop's own inputs from what this round proved."""
    known = set(state["fixed_titles"])
    for report in wave_reports:
        for item in (report.get("fixed") or []):
            title = (item.get("title") or item.get("defect")
                     or item.get("endpoint") or "").strip()
            if title:
                known.add(title[:110])
    state["fixed_titles"] = sorted(known)

    keys = {
        "silent-failure": ("silently", "empty state", "zero", "fabricat", "as legitimate"),
        "verification-wired-to-nothing": ("cannot fail", "no gate", "reports success", "skipped"),
        "guard-over-reach": ("blocked", "denied", "locked out", "403"),
        "read-modify-write race": ("concurrent", "race", "interleav", "both succeed"),
        "client-authoritative-fact": ("client-supplied", "client-controlled", "device clock"),
        "cross-surface-fake-close": ("client loop", "server ignores", "end-to-end"),
        "capped-response-treated-as-complete": ("capped", "truncat", "only the newest", "page one"),
    }
    blob = " ".join(
        f"{finding.get('title', '')} {finding.get('wrong_outcome', '')}".lower()
        for finding in findings)
    by_class = {name: sum(blob.count(key) for key in words)
                for name, words in keys.items()}
    for entry in state["learned_failure_classes"]:
        entry["seen"] += by_class.get(entry["class"], 0)

    yields = {}
    for path in sorted(glob.glob(str(Path(round_dir) / "c*.json"))):
        data = parse_json_blob(path)
        count = len(data.get("findings", [])) if data else None
        yields[Path(path).stem] = count
    for angle, count in yields.items():
        history = state.setdefault("angle_yield_by_round", {}).setdefault(angle, [])
        history.append(count)
        if len(history) >= 2 and history[-1] == 0 and history[-2] == 0:
            state.setdefault("retired_angles", [])
            if angle not in state["retired_angles"]:
                state["retired_angles"].append(angle)

    deaths = sum(1 for number in range(1, 11)
                 if not (Path(round_dir) / f"c{number}.json").exists()
                 or (Path(round_dir) / f"c{number}.json").stat().st_size == 0)
    state["harness"]["deaths_last_round"] = deaths
    if deaths > 0:
        state["harness"]["angle_file_budget"] = max(
            15, int(state["harness"]["angle_file_budget"] * 0.75))

    for report in wave_reports:
        for item in (report.get("fixed") or []):
            over = item.get("mutation_over") or ""
            if over and "preservation" in over.lower():
                requirements = state.setdefault("preservation_requirements", [])
                note = f"{(item.get('title') or '')[:70]} :: {over[:120]}"
                if note not in requirements:
                    requirements.append(note)
    return state


def active_amendments(state):
    return [item for item in state.get("brief_amendments", [])
            if not isinstance(item, dict) or item.get("active", True)]


def render_amendments(state):
    amendments = active_amendments(state)
    if not amendments:
        return "  * No calibration remedies are active yet."
    rendered = []
    for amendment in reversed(amendments):
        if isinstance(amendment, str):
            rendered.append(f"  * {amendment}")
        else:
            rendered.append(
                f"  * [{amendment.get('cause', 'calibration')}] "
                f"{amendment.get('remedy', '')}")
    return "\n".join(rendered)


def render_common(state, tests_line, commits):
    """Build the shared brief FROM STATE, so every lesson compounds."""
    classes = sorted(state["learned_failure_classes"],
                     key=lambda item: -item["seen"])
    classes_text = "\n".join(
        f"  * [{item['class']} — seen {item['seen']}x] {item['rule']}"
        for item in classes)
    fixed = state["fixed_titles"]
    fixed_text = "; ".join(title for title in fixed[-160:])
    budget = state["harness"]["angle_file_budget"]
    mode = state.get("next_round_plan", {}).get("mode", "fresh_sweep")
    if mode == "repeat_sweep":
        head = f"""=== ROUND {state['round']} — REPEAT SWEEP (THE STOP TEST) ===
You are re-running the PREVIOUS round's exact question against a tree whose
findings have since been fixed. This is not a new hunt for new territory — it
is the convergence test. Zero here means two things at once: the fixes HELD,
and they INJECTED NOTHING. So spend your budget re-walking the paths the last
round flagged AND the code that changed around them, not on unrelated modules.
A regression introduced by last round's fix is the single most valuable thing
you can find — 8 of 12 findings in one earlier round were exactly that."""
    else:
        head = f"=== ROUND {state['round']} — FRESH WHOLE-PLATFORM SATURATION AUDIT ==="
    return f"""AUTHORIZED pre-launch defensive-security and correctness audit of our OWN codebase. Repo /Users/milto/Projects/BrightPath, branch agent/land-dependabot-222-225. READ-ONLY — you cannot write files; do not try.

{head}
Base: {commits} commits, verified green: {tests_line}, ci-local-gates ALL PASS.
Consecutive zero-finding rounds so far: {state['consecutive_zero_rounds']} (loop stops at {state['stop_after_consecutive_zeros']}).

=== FAILURE CLASSES THIS CODEBASE HAS ACTUALLY PRODUCED — HUNT THESE FIRST ===
{classes_text}

=== CALIBRATION REMEDIES — MANDATORY FOR DETECTION AND FIX AGENTS ===
These are empirical corrections from adversarially refuted findings. Most recent first.
{render_amendments(state)}

=== HARD BUDGET (read-only agents cannot write files; only MESSAGES survive) ===
 * Examine at most ~{budget} files. Depth on high-risk paths beats breadth.
 * EMIT EARLY: after ~15 files output your complete findings JSON as a message, then continue and RE-EMIT the updated JSON after each pass. An unemitted finding is DESTROYED if you hit the context limit. Six angles already died that way and only two findings were recoverable.
 * Your FINAL message must also be the complete JSON.

=== DEFAULT TO REFUTING YOUR OWN CANDIDATE ===
Quote the code that proves it. Three real findings beat twenty speculative ones. A prior scan produced NINE hard-delete claims and an adversarial verifier REFUTED ALL NINE with quoted lines — the service layer already guarded every path. An EMPTY list from a thorough auditor is the most valuable result you can return and WILL be trusted.

=== INVARIANTS THAT DECIDE MOST FINDINGS ===
- Backend Prisma runs as service_role and BYPASSES RLS; explicit tenant_id in every WHERE is the ONLY backend isolation. A migration-level RLS gap does NOT by itself leak through the backend — judge which client can actually reach the table.
- supabase-js resolves with {{ error }} and NEVER throws; an unchecked write matters only if losing it corrupts money/auth/entitlement/delivery.
- @db.Decimal serialises to a STRING; verify the column on the CORRECT model (monthly_price vs price_monthly are different columns on different models).
- invoices.currency = KES; subscription_invoices/credit_notes = USD BY DESIGN.
- Student soft-delete retains financial/academic history BY DESIGN.
- ABSENCE OF EVIDENCE IS NOT EVIDENCE OF A DEFECT. apps/flutter/android/app/google-services.json is REAL and gitignored — a past round DELETED it reasoning from its absence in git. Name the innocent explanation you ruled out.

=== ALREADY FIXED — DO NOT RE-REPORT ({len(fixed)} items) ===
{fixed_text}

A FINDING is a concrete defect with a named trigger and a named wrong outcome: data lost/corrupted/leaked; money miscomputed; auth or entitlement bypassed; a user blocked from a core workflow; or a check that cannot fail. Not style. Not hypotheticals. RANK HONESTLY — a duplicate SMS is not a high; a cross-tenant leak is.

=== OUTPUT — FINAL MESSAGE IS STRICT JSON ONLY, no fences ===
{{"angle":"<name>","examined":["..."],"findings":[{{"title":"","severity":"critical|high|medium|low","file":"path:line","trigger":"","wrong_outcome":"","evidence":"","ruled_out":"","fix_sketch":""}}]}}
Emit "findings": [] if you found nothing.
"""


# --------------------------------------------------------------- convergence ---
def read_path_set(path):
    data = read_strict_json(path)
    if not isinstance(data, list) or not all(isinstance(item, str) for item in data):
        raise ValueError(f"{path} must contain a JSON array of file paths")
    return set(data)


def coverage_stats(reachable_path=REACHABLE_FILES, audited_path=AUDITED_FILES):
    reachable = read_path_set(reachable_path)
    audited = read_path_set(audited_path)
    covered = reachable & audited
    percent = (100.0 * len(covered) / len(reachable)) if reachable else 0.0
    return {
        "audited_reachable": len(covered),
        "total_reachable": len(reachable),
        "percent": percent,
        "complete": bool(reachable) and len(covered) == len(reachable),
    }


def latest_calibration_for_round(state, round_dir):
    resolved = str(Path(round_dir).expanduser().resolve())
    identity = round_identity(round_dir)
    for entry in reversed(state.get("calibration_history", [])):
        if entry.get("round_dir") == resolved:
            return entry
        if "round_dir" not in entry and entry.get("round") == identity:
            return entry
    return None


def status_metrics(state, reachable_path=REACHABLE_FILES,
                   audited_path=AUDITED_FILES):
    coverage = coverage_stats(reachable_path, audited_path)
    history = state.get("calibration_history", [])
    latest = history[-1] if history else {}
    confirm_rate = latest.get(
        "confirm_rate", latest.get("rates", {}).get("confirmed"))
    last_rate = "n/a" if confirm_rate is None else f"{confirm_rate:.1%}"
    return (
        f"coverage: {coverage['percent']:.2f}% "
        f"({coverage['audited_reachable']}/{coverage['total_reachable']} reachable files audited)\n"
        f"last_confirm_rate: {last_rate}\n"
        f"active_amendments: {len(active_amendments(state))}\n"
        f"consecutive_zero_rounds: {state['consecutive_zero_rounds']}"
    )


def collect_round_findings(round_dir):
    findings = []
    for path in sorted(glob.glob(str(Path(round_dir) / "c*.json"))):
        data = parse_json_blob(path)
        if data:
            findings.extend(data.get("findings", []))
    return findings


def default_wave_reports():
    reports = [parse_json_blob(path)
               for path in glob.glob(str(HOME / "r101" / "w_*.json"))]
    return [report for report in reports if report]


def learn_round(state, round_dir, state_path=STATE,
                reachable_path=REACHABLE_FILES, audited_path=AUDITED_FILES,
                wave_reports=None, emit=True):
    round_dir = Path(round_dir).expanduser().resolve()
    findings = collect_round_findings(round_dir)
    reports = default_wave_reports() if wave_reports is None else wave_reports
    learn(state, round_dir, findings, reports)

    zero = len(findings) == 0
    refusal_reasons = []
    counted = False
    if zero:
        calibration = latest_calibration_for_round(state, round_dir)
        if calibration is None:
            refusal_reasons.append(
                f"no calibration exists for round {round_identity(round_dir)}")
        elif not calibration.get("passed", False):
            confirm_rate = calibration.get(
                "confirm_rate", calibration.get("rates", {}).get("confirmed", 0.0))
            refusal_reasons.append(
                "calibration failed "
                f"(confirm_rate={confirm_rate:.1%})")
        try:
            coverage = coverage_stats(reachable_path, audited_path)
            if not coverage["complete"]:
                refusal_reasons.append(
                    f"coverage is {coverage['percent']:.2f}%, requires 100%")
        except (OSError, ValueError) as error:
            refusal_reasons.append(f"coverage unavailable: {error}")

        if refusal_reasons:
            state["consecutive_zero_rounds"] = 0
        else:
            state["consecutive_zero_rounds"] += 1
            counted = True
    else:
        state["consecutive_zero_rounds"] = 0

    state["history"].append({
        "round": state["round"],
        "findings": len(findings),
        "high": sum(1 for finding in findings
                    if finding.get("severity") == "high"),
        "zero_streak_counted": counted,
        "zero_streak_refusal": refusal_reasons,
    })
    state["round"] += 1
    save(state, state_path)
    if emit:
        for reason in refusal_reasons:
            print(f"ZERO STREAK REFUSED: {reason}")
        print(f"learned. round->{state['round']} "
              f"zero_streak={state['consecutive_zero_rounds']} "
              f"classes={len(state['learned_failure_classes'])} "
              f"fixed_known={len(state['fixed_titles'])} "
              f"budget={state['harness']['angle_file_budget']} "
              f"retired={state.get('retired_angles', [])}")
    return {
        "zero": zero,
        "counted": counted,
        "refusal_reasons": refusal_reasons,
        "findings": len(findings),
    }


# ---------------------------------------------------------------- self-test ---
def check(condition, message):
    if not condition:
        raise AssertionError(message)


def synthetic_verdict(sample, confirmed, refuted, uncertain, refuted_why):
    values = (["CONFIRMED"] * confirmed + ["REFUTED"] * refuted
              + ["UNCERTAIN"] * uncertain)
    check(len(values) == len(sample["sample"]),
          "synthetic verdict count does not match sample")
    verdicts = []
    for item, verdict in zip(sample["sample"], values):
        why = refuted_why if verdict == "REFUTED" else (
            "The decisive production line independently supports this verdict.")
        verdicts.append({
            "n": item["n"],
            "file": item.get("file") or item["result_file"],
            "verdict": verdict,
            "why": why,
            "quoted_line": "exact decisive code line",
        })
    return {
        "confirmed": confirmed,
        "refuted": refuted,
        "uncertain": uncertain,
        "verdicts": verdicts,
        "assessment": "synthetic self-test verdict over real sampled findings",
    }


def run_self_test():
    cov2 = HOME / "cov2"
    r103 = HOME / "r103"
    try:
        check(cov2.is_dir(), f"missing real calibration data: {cov2}")
        check(r103.is_dir(), f"missing real calibration data: {r103}")
        with tempfile.TemporaryDirectory(
                prefix=".loop-self-test-", dir=MASTERPIECE) as temp_name:
            temp = Path(temp_name)
            test_state_path = temp / "state.json"
            state = json.loads(json.dumps(load()))
            state["calibration_history"] = []
            state["brief_amendments"] = []
            state["calibration"]["round_seeds"] = {}
            save(state, test_state_path)

            cov_sample_path = temp / "cov2_calibration_sample.json"
            cov_sample, cov_command = calibrate_round(
                state, cov2, 16, test_state_path, cov_sample_path, emit=False)
            cov_records = collect_result_findings(cov2)
            check(len(cov_sample["sample"]) == 16,
                  "calibrate did not return the requested 16 findings")
            population_producers = {item["producer"] for item in cov_records}
            sample_producers = {item["producer"] for item in cov_sample["sample"]}
            check(len(sample_producers) == min(16, len(population_producers)),
                  "producer/angle stratification collapsed onto too few agents")
            population_severities = {item["severity"] for item in cov_records}
            sample_severities = {item["severity"] for item in cov_sample["sample"]}
            check(sample_severities == population_severities,
                  "severity stratification omitted a populated severity")
            seed_key = str(cov2.resolve())
            backup = read_strict_json(Path(f"{test_state_path}.bak"))
            check(seed_key in state["calibration"]["round_seeds"],
                  "calibration seed was not recorded in state")
            check(seed_key not in backup["calibration"]["round_seeds"],
                  "state backup did not preserve the version before the new seed")
            check("codex exec --sandbox read-only" in cov_command,
                  "calibrate did not emit a ready-to-run codex exec command")
            check("REFUTING" in cov_command and "quoted_line" in cov_command,
                  "verifier command omitted adversarial verification instructions")
            check(str(cov_sample_path.resolve()) in cov_command,
                  "verifier command did not embed the written sample")
            repeat_path = temp / "cov2_calibration_repeat.json"
            repeated, _ = calibrate_round(
                state, cov2, 16, test_state_path, repeat_path, emit=False)
            check(repeated["sample"] == cov_sample["sample"],
                  "recorded seed did not reproduce the exact sample")
            print("PASS calibrate: cov2 requested=16 sampled=16 "
                  f"producers={len(sample_producers)} "
                  f"severities={','.join(sorted(sample_severities))} deterministic=yes")

            fail_verdict_path = temp / "fail_verdict.json"
            write_json_atomic(fail_verdict_path, synthetic_verdict(
                cov_sample, 8, 8, 0,
                "There is no production caller; the unreachable route has no active capability."))
            before = len(active_amendments(state))
            failed = ingest_calibration(
                state, cov2, fail_verdict_path,
                "2026-08-15T00:00:00+03:00", test_state_path,
                cov_sample_path, emit=True)
            check(not failed["passed"] and failed["confirm_rate"] == 0.5,
                  "50% confirmation did not fail at the 70% gate")
            check(len(active_amendments(state)) == before + 1,
                  "recurring 50% refutations did not append an active amendment")
            check(active_amendments(state)[-1]["cause"] == "no-production-reachability",
                  "refutations were not diagnosed as reachability bias")
            cause_probes = [
                "No production caller reaches this unreachable route.",
                "The operation is guarded elsewhere by a service layer guard.",
                "This is intended behaviour and explicitly by design.",
                "The file is a dead code legacy duplicate.",
                "A compile-time flag is not set in production builds.",
                "The claim read the wrong model/column.",
            ]
            diagnosed = dict(diagnose_refutations([
                {"verdict": "refuted", "why": why} for why in cause_probes]))
            check(set(diagnosed) == set(REMEDIES)
                  and all(count == 1 for count in diagnosed.values()),
                  "starter cause mapping failed to classify every known refutation bias")
            print("PASS calibrate-ingest fail path: rate=50.0% refusal=yes amendment=1")

            r103_sample_path = temp / "r103_calibration_sample.json"
            r103_sample, _ = calibrate_round(
                state, r103, 10, test_state_path, r103_sample_path, emit=False)
            check(len({item["producer"] for item in r103_sample["sample"]}) == 10,
                  "r103 sample did not cover all ten producing agents")
            pass_verdict_path = temp / "pass_verdict.json"
            write_json_atomic(pass_verdict_path, synthetic_verdict(
                r103_sample, 9, 1, 0,
                "A single claim was contradicted by its exact production caller."))
            passed = ingest_calibration(
                state, r103, pass_verdict_path,
                "2026-08-15T00:01:00+03:00", test_state_path,
                r103_sample_path, emit=True)
            check(passed["passed"] and passed["confirm_rate"] == 0.9,
                  "90% confirmation did not pass the 70% gate")
            print("PASS calibrate-ingest pass path: r103 rate=90.0% pass=yes")

            rendered = render_common(state, "self-test green", "self-test")
            check("CALIBRATION REMEDIES" in rendered,
                  "render_common omitted the calibration section")
            check(REMEDIES["no-production-reachability"] in rendered,
                  "render_common omitted the appended reachability remedy")
            append_remedies(
                state, [("wrong-model-or-column", 2)], "self-test",
                "2026-08-15T00:02:00+03:00")
            rendered = render_common(state, "self-test green", "self-test")
            check(REMEDIES["wrong-model-or-column"] in rendered,
                  "render_common omitted the newest amendment")
            check(rendered.index(REMEDIES["wrong-model-or-column"])
                  < rendered.index(REMEDIES["no-production-reachability"]),
                  "render_common did not put the most recent amendment first")
            print("PASS render_common: amendments present, most recent first")

            zero_dir = temp / "r999"
            zero_dir.mkdir()
            real_zero = cov2 / "cov_125.json"
            zero_result = read_strict_json(real_zero)
            check(zero_result.get("findings") == [],
                  "real cov2 zero fixture unexpectedly contains findings")
            write_json_atomic(zero_dir / "c1.json", zero_result)
            reachable = read_strict_json(REACHABLE_FILES)
            check(len(reachable) > 0, "real reachable_files.json is empty")
            test_reachable = temp / "reachable_files.json"
            test_audited = temp / "audited_files.json"
            write_json_atomic(test_reachable, reachable)
            write_json_atomic(test_audited, reachable)
            state["round"] = 999
            state["consecutive_zero_rounds"] = 1
            save(state, test_state_path)
            learned = learn_round(
                state, zero_dir, test_state_path, test_reachable, test_audited,
                wave_reports=[], emit=True)
            check(learned["zero"] and not learned["counted"],
                  "uncalibrated zero round incorrectly counted")
            check(state["consecutive_zero_rounds"] == 0,
                  "false zero preserved or incremented the consecutive streak")
            check(any("no calibration exists" in reason
                      for reason in learned["refusal_reasons"]),
                  "uncalibrated refusal did not print the specific reason")
            check(not any("coverage" in reason
                          for reason in learned["refusal_reasons"]),
                  "100% self-test coverage incorrectly blocked learn")
            print("PASS learn honesty gate: uncalibrated zero refused and streak reset")

            state["calibration_history"].append({
                "round": 999,
                "round_dir": str(zero_dir.resolve()),
                "confirm_rate": 0.9,
                "passed": True,
            })
            state["consecutive_zero_rounds"] = 0
            save(state, test_state_path)
            qualified = learn_round(
                state, zero_dir, test_state_path, test_reachable, test_audited,
                wave_reports=[], emit=False)
            check(qualified["counted"] and state["consecutive_zero_rounds"] == 1,
                  "calibrated zero at 100% coverage did not increment the streak")
            print("PASS learn qualification path: calibrated full-coverage zero counted")

            metrics = status_metrics(state)
            for label in ("coverage:", "last_confirm_rate:",
                          "active_amendments:", "consecutive_zero_rounds:"):
                check(label in metrics, f"status omitted {label}")
            print("PASS status: all four masterpiece metrics present")
        print("SELF-TEST PASS: 7 checks over real cov2/r103 data")
        return True
    except Exception as error:
        print(f"SELF-TEST FAIL: {error}")
        return False


def build_parser():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true",
                        help="exercise calibration and honesty gates on real audit data")
    commands = parser.add_subparsers(dest="command")
    commands.add_parser("status", help="show loop state and convergence metrics")
    brief = commands.add_parser("brief", help="render the common agent brief")
    brief.add_argument("tests_line", nargs="?", default="tests green")
    calibrate = commands.add_parser("calibrate", help="sample findings for verification")
    calibrate.add_argument("round_dir")
    calibrate.add_argument("--n", type=int, default=16)
    ingest = commands.add_parser("calibrate-ingest", help="ingest verifier verdicts")
    ingest.add_argument("round_dir")
    ingest.add_argument("verdict_json")
    ingest.add_argument("--stamp", required=True,
                        help="caller-supplied timestamp; the loop never reads the clock")
    learn_parser = commands.add_parser("learn", help="fold a completed round into state")
    learn_parser.add_argument("round_dir")
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.self_test:
        return 0 if run_self_test() else 1
    command = args.command or "status"
    state = load()
    try:
        if command == "status":
            print(json.dumps({key: value for key, value in state.items()
                              if key != "fixed_titles"}, indent=2))
            print(f"fixed_titles: {len(state['fixed_titles'])}")
            print(status_metrics(state))
        elif command == "brief":
            commits = sh("git log --oneline origin/main..HEAD | wc -l").stdout.strip()
            print(render_common(state, args.tests_line, commits))
        elif command == "calibrate":
            calibrate_round(state, args.round_dir, args.n)
        elif command == "calibrate-ingest":
            entry = ingest_calibration(
                state, args.round_dir, args.verdict_json, args.stamp)
            return 0 if entry["passed"] else 2
        elif command == "learn":
            learn_round(state, args.round_dir)
        return 0
    except (OSError, ValueError, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
