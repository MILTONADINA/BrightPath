#!/usr/bin/env python3
"""BrightPath masterpiece loop — a SELF-IMPROVING audit/fix cycle.

One round = detect (bounded tasks) -> calibrate -> classify/specify -> fix (per
surface, disjoint) -> central verify -> record/learn -> next round. Mutable
learning establishes a complete zero anchor; code convergence then requires
exactly two fresh-process, fully-covered repeats of that frozen contract to find
zero actionable defects on the unchanged tree.

Self-improvement is the point. Each round mutates its own inputs:
  1. fixed_titles grows          -> history is retained for later triage only.
  2. learned_failure_classes     -> recurring defect classes reach every brief.
  3. angle_yield tracked         -> detector power is measured, never retired.
  4. harness self-repair         -> complete rounds restore a reduced budget.
  5. regressions feed protocol   -> preservation requirements compound.
  6. calibration refutations    -> recurring audit biases become mandatory
                                    remedies in every later brief.
"""
import argparse
import base64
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

def _env_path(name, default):
    """Env seam with a default; mirrors run-round.sh so both read one root."""
    value = os.environ.get(name)
    return Path(value).expanduser().resolve() if value else default


# INV-VERIFY-010 — the loop's ledger MUST live in the checkout that is being
# audited. ROOT was pinned to one host path, so `loop.py` invoked from a
# worktree read and REWROTE the round counter, retired angles, angle-yield
# history and harness budgets of a tree nobody was auditing. Derive it from the
# script's own location (scripts/masterpiece/loop.py -> repo root) and let the
# same env seam run-round.sh already exposes override it.
ROOT = _env_path("MASTERPIECE_ROOT", Path(__file__).resolve().parents[2])
HOME = _env_path(
    "MASTERPIECE_ROUNDS_DIR",
    Path("~/.claude/projects/-Users-milto-Projects-BrightPath").expanduser())
MASTERPIECE = ROOT / "scripts/masterpiece"
STATE = MASTERPIECE / "state.json"
REACHABLE_FILES = MASTERPIECE / "reachable_files.json"
AUDITED_FILES = MASTERPIECE / "audited_files.json"
MUTABLE_CONTROL_OUTPUTS = frozenset(
    {
        "scripts/masterpiece/state.json",
        "scripts/masterpiece/state.json.bak",
        "scripts/masterpiece/audited_files.json",
    }
)
DISPATCH_RECORD = "_dispatch.json"
QUALIFICATION_RECORD = "_qualification.json"
ANGLE_COUNT = int(os.environ.get("MASTERPIECE_ANGLE_COUNT") or 10)
AUDIT_LEDGER_VERSION = 2
DISPATCH_SCHEMA_VERSION = 2
QUALIFICATION_SCHEMA_VERSION = 1
SHA256_RE = re.compile(r"[0-9a-f]{64}")

CAUSE_RULES = {
    "no-production-reachability": (
        "no production caller", "no production call", "unreachable route",
        "not production reachable", "cannot be reached", "cannot reach",
        "no active capability", "no capability can", "not mounted",
        "never mounted", "no route exposes", "no live caller", "not routed",
        "unreferenced", "no import or caller", "not production-wired",
        "not production wired", "no production wiring", "no role owning",
        "cannot occur through the production", "cannot occur through production",
        "no bypassing production caller",
        "not reachable from a production route", "hard-disabled", "hard disabled",
        "unrouted", "no production importer", "has no production importer",
        "no backend network resource exists", "unconditionally returns an empty array",
        "never renders",
    ),
    "guarded-elsewhere": (
        "guarded elsewhere", "already guarded", "upstream guard",
        "service layer guard", "controller guard", "mandatory guard",
        "authorization is enforced", "authorisation is enforced",
        "globally registered", "global filter", "safe 409", "http 409",
        "returns http 409", "unique constraint still arbitrates",
        "fails closed", "already catches", "already converts to a conflict",
        "later chronological production migration", "no subsequent migration recreates",
        "replaces the unrestricted", "platform-admin-only select policy",
        "not the operative contract-verification battery", "canonical gates regenerate",
        "explicitly execute", "trigger is rejected by", "mandatory tenant-scoped lookup",
        "before the id-only update", "no production invocation bypassing",
        "later applied migration", "revokes authenticated execution",
        "function was dropped", "never recreated", "cannot execute",
        "authenticated callers cannot execute", "current generated",
        "serializer/deserializer includes", "callers can construct and serialize",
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
        "column belongs to", "model does not have", "physical production schema",
        "physical schema", "unique index", "applied migration",
        "schema.prisma omits",
    ),
}

REMEDIES = {
    "no-production-reachability":
        "REMEDY — PROVE BOTH REACHABILITY AXES BEFORE REPORTING: First name "
        "the current production entry point, route/screen/job, caller chain, "
        "and active role/capability, or state that current live impact is "
        "contained. Then prove whether the exact code is compiled, mounted, "
        "catalogued, or otherwise admitted for a claimed or intended release "
        "profile. A temporary/global deny may refute present user impact; it "
        "does not refute an activation blocker in dormant product code. Only "
        "code proven dead, removed, or authoritatively out of scope may be "
        "dismissed on reachability alone. Classify the outcome accurately. "
        "The original current-impact check moved an independent sample from "
        "31% to 88% confirmed; this refinement prevents containment from "
        "laundering dormant defects.",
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
    harness = state.setdefault("harness", {})
    harness.setdefault("angle_file_budget", 40)
    # The budget only ever SHRANK: one death ratcheted it 40 -> 15 with no way
    # back, and the resulting "zero" measured the budget, not the codebase.
    harness.setdefault(
        "angle_file_budget_ceiling", max(40, harness["angle_file_budget"]))
    # Retirement used to be permanent: two zeros deleted an angle's territory
    # from every future round forever. It is now a cooldown, not a deletion.
    state.setdefault("retire_cooldown_rounds", 3)
    state.setdefault("angle_retirement", {})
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
def collect_result_findings(round_dir, *, collection=None, root=None):
    """Return findings annotated with their producing result and angle."""
    records = []
    collection = collection or collect_round_artifacts(round_dir, root=root)
    if collection["outcome"] != "COMPLETE":
        raise ValueError(
            "round is INDETERMINATE: " + "; ".join(collection["reasons"]))
    for artifact in collection["artifacts"]:
        path = artifact["path"]
        data = artifact["data"]
        producer = artifact["task"]["id"]
        angle = data["angle"]
        for index, finding in enumerate(data["findings"], 1):
            severity = str(finding.get("severity") or "unknown").strip().lower()
            records.append({
                "producer": producer,
                "angle": angle,
                "result_file": Path(path).name,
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


def build_calibration_sample(collection, round_dir, n, seed):
    """Rebuild the exact deterministic sample from validated task results."""
    round_dir = Path(round_dir).resolve()
    records = collect_result_findings(
        round_dir, collection=collection
    )
    if isinstance(n, bool) or not isinstance(n, int) or n <= 0:
        raise ValueError("--n must be greater than zero")
    if len(records) < n:
        raise ValueError(
            f"requested {n} calibration findings, but only {len(records)} exist"
        )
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
    return {
        "round": round_identity(round_dir),
        "round_dir": str(round_dir),
        "seed": seed,
        "dispatch_sha256": collection.get("dispatch_sha256")
        or file_digest(round_dir / DISPATCH_RECORD),
        "source_fingerprint": collection["source_fingerprint"],
        "matrix_fingerprint": collection["matrix_fingerprint"],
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


def verifier_command(sample_path, verdict_path):
    sample_path = Path(sample_path).resolve()
    verdict_path = Path(verdict_path).resolve()
    # Keep the entire verifier brief as one shell argument even when it grows
    # apostrophes, quotes, or other shell-significant text. Embedding
    # shlex.quote(brief) inside the surrounding double-quoted command
    # substitution can terminate that outer argument before Codex receives it.
    brief_b64 = base64.b64encode(VERIFIER_BRIEF.encode("utf-8")).decode("ascii")
    return (
        f"codex exec --sandbox read-only -o {shlex.quote(str(verdict_path))} \"$(\n"
        "  python3 -c 'import base64,sys;sys.stdout.buffer.write(base64.b64decode(sys.argv[1]))' "
        f"{brief_b64}\n"
        "  printf '\\n\\n'\n"
        f"  cat {shlex.quote(str(sample_path))}\n"
        ")\" < /dev/null"
    )


def calibrate_round(state, round_dir, n=16, state_path=STATE,
                    sample_path=None, emit=True, root=None):
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    collection = collect_round_artifacts(
        round_dir,
        root=root,
        control_state=state,
        state_path=state_path,
    )
    if collection["outcome"] != "COMPLETE":
        raise ValueError(
            "round is INDETERMINATE: " + "; ".join(collection["reasons"]))
    seed = seed_for_round(state, round_dir)
    sample = build_calibration_sample(collection, round_dir, n, seed)
    save(state, state_path)
    sample_path = (
        Path(sample_path).expanduser().resolve()
        if sample_path
        else round_dir / "_calibration_sample.json"
    )
    write_json_atomic(sample_path, sample)
    command = verifier_command(
        sample_path, round_dir / "_calibration_verdict.json")
    if emit:
        numbered = sample["sample"]
        producers = len({item["producer"] for item in numbered})
        severities = ", ".join(sorted({item["severity"] for item in numbered}))
        print(f"calibration sample: {len(numbered)}/{sample['population']['findings']} findings; "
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


def read_strict_json_receipt(path):
    """Parse and hash the same retained receipt bytes in one read."""
    path = Path(path)
    payload = path.read_bytes()
    try:
        value = json.loads(payload)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(f"{path} is not strict JSON: {error}") from error
    return value, hashlib.sha256(payload).hexdigest()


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
                       sample_path=None, emit=True, root=None):
    if not isinstance(stamp, str) or not stamp.strip():
        raise ValueError("--stamp must be a non-empty caller-supplied timestamp")
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    sample_path = (
        Path(sample_path).expanduser().resolve()
        if sample_path
        else round_dir / "_calibration_sample.json"
    )
    sample, sample_digest = read_strict_json_receipt(sample_path)
    if not isinstance(sample, dict):
        raise ValueError("calibration sample must be a JSON object")
    if sample.get("round_dir") != str(round_dir):
        raise ValueError("calibration sample belongs to a different round directory")
    if sample.get("seed") != seed_for_round(state, round_dir):
        raise ValueError("calibration sample seed does not match the seed recorded in state")
    collection = collect_round_artifacts(
        round_dir,
        root=root,
        control_state=state,
        state_path=state_path,
    )
    if collection["outcome"] != "COMPLETE":
        raise ValueError(
            "round is INDETERMINATE: " + "; ".join(collection["reasons"]))
    expected_sample = build_calibration_sample(
        collection,
        round_dir,
        sample.get("requested_n"),
        sample.get("seed"),
    )
    if sample != expected_sample:
        raise ValueError(
            "calibration sample is not the exact deterministic dispatch sample"
        )
    dispatch_digest = collection.get("dispatch_sha256") or file_digest(
        round_dir / DISPATCH_RECORD
    )
    if sample.get("dispatch_sha256") != dispatch_digest:
        raise ValueError("calibration sample belongs to a different dispatch record")
    if sample.get("source_fingerprint") != collection["source_fingerprint"]:
        raise ValueError("calibration sample belongs to a different source fingerprint")
    if sample.get("matrix_fingerprint") != collection["matrix_fingerprint"]:
        raise ValueError("calibration sample belongs to a different matrix fingerprint")
    verdict_path = Path(verdict_path).expanduser().resolve()
    verdict_data, verdict_digest = read_strict_json_receipt(verdict_path)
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
        "sample_sha256": sample_digest,
        "verdict_path": str(verdict_path),
        "verdict_sha256": verdict_digest,
        "dispatch_sha256": dispatch_digest,
        "source_fingerprint": collection["source_fingerprint"],
        "matrix_fingerprint": collection["matrix_fingerprint"],
        "timestamp": stamp,
        "sample_path": str(sample_path),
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
def learn(state, round_dir, findings, wave_reports, collection=None):
    """Mutate the loop's own inputs from what this round proved."""
    if not collection or collection.get("outcome") != "COMPLETE":
        raise ValueError(
            "learning requires the complete, dispatch-bound artifact matrix")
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

    yields = {
        artifact["task"]["id"]: len(artifact["data"]["findings"])
        for artifact in collection["artifacts"]
    }
    for angle, count in yields.items():
        history = state.setdefault("angle_yield_by_round", {}).setdefault(angle, [])
        history.append(count)

    # INV-VERIFY-015: every frozen repeat sweep must preserve the complete
    # manifest matrix. Two zero-yield executions do not make an angle
    # permanently incapable of finding a regression, and a task omitted by
    # retirement is not coverage. Keep historical yields for calibration but
    # actively retire the obsolete retirement state.
    state["retired_angles"] = []

    # `learn` is reachable only after strict matrix completion. A missing,
    # malformed or nonzero task was previously guessed from c1..c10 filenames,
    # conflating undispatched/retired tasks with process deaths and shrinking a
    # budget that never recovered. The collector now owns that fail-closed
    # decision; a completed round is positive evidence and restores one file of
    # any earlier reduction up to the configured ceiling.
    state["harness"]["deaths_last_round"] = 0
    ceiling = state["harness"].setdefault(
        "angle_file_budget_ceiling", state["harness"]["angle_file_budget"])
    state["harness"]["angle_file_budget"] = min(
        ceiling, state["harness"]["angle_file_budget"] + 1)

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


def render_common(state, _tests_line, _commits):
    """Build the shared brief without accepting caller-authored truth claims."""
    classes = sorted(state["learned_failure_classes"],
                     key=lambda item: -item["seen"])
    classes_text = "\n".join(
        f"  * [{item['class']} — seen {item['seen']}x] {item['rule']}"
        for item in classes)
    return f"""AUTHORIZED pre-launch defensive-security and correctness audit of our OWN codebase. Review the exact source-bound BrightPath checkout and assignment supplied by the control plane. READ-ONLY — you cannot write files; do not try.

=== FROZEN WHOLE-PLATFORM CONFORMANCE AUDIT ===
The lifecycle mode, round number, streak, and prior outcome are intentionally
absent. They are receipt state, not evidence about the bytes under review.

=== PERMANENT SPECIFICATION-INTEGRITY QUESTION ===
What objective evidence shows that the proposed specification is the correct,
current, complete-enough expression of the approved user and operational
outcome—and what evidence would prove that specification wrong?

=== PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION ===
What objective evidence proves this change satisfies the approved specification
in the real target environment—and how will we detect, contain, and reverse it
if it is wrong?

For each candidate, distinguish verified facts from assumptions and identify
the violated clause (or NEW-CLAUSE), observable acceptance failure, real trigger
and wrong outcome, independent executable proof, production detection signal,
and containment/rollback/forward-recovery control. Do not use this detector's
own conclusion as its proof. A material ambiguity in product behaviour,
architecture, data, security, privacy, compliance, compatibility, cost,
production access, or irreversible work is INDETERMINATE rather than permission
to guess.

=== FAILURE CLASSES THIS CODEBASE HAS ACTUALLY PRODUCED — HUNT THESE FIRST ===
{classes_text}

=== CALIBRATION REMEDIES — MANDATORY FOR DETECTION AND FIX AGENTS ===
These are empirical corrections from adversarially refuted findings. Most recent first.
{render_amendments(state)}

=== REACHABILITY HAS TWO INDEPENDENT AXES ===
For every candidate, prove both (1) current-impact reachability under the exact
active production profile and (2) activation reachability under any claimed or
intended profile that admits this compiled, mounted, catalogued, or otherwise
shipped code. A temporary release guard, disabled profile, kill switch, or
global deny can contain present risk and lower current-impact severity. It
CANNOT prove the dormant implementation conforms, erase an activation blocker,
or make code intended for later enablement dead. If current impact is contained
but activation would expose the defect, report it explicitly as an activation
blocker. Reachability refutes the candidate only when the exact code is proven
dead/removed or authoritatively out of scope, not merely disabled by temporary
containment.

=== CLOSED ASSIGNMENT CONTRACT ===
 * Review every assigned path and byte. Do not self-select a smaller sample.
 * If any assigned input cannot be reviewed or any context, tool, time, or output
   limit is reached, report incomplete coverage; that execution cannot be clean.
 * Preserve every candidate finding in the execution event stream and return the
   complete set in the final JSON.

=== DEFAULT TO REFUTING YOUR OWN CANDIDATE ===
Quote the code that proves it. Three real findings beat twenty speculative ones. A prior scan produced NINE hard-delete claims and an adversarial verifier REFUTED ALL NINE with quoted lines — the service layer already guarded every path. An empty list qualifies only when the control plane independently proves complete admitted coverage and detector power.

=== INVARIANTS THAT DECIDE MOST FINDINGS ===
- Backend Prisma runs as service_role and BYPASSES RLS; explicit tenant_id in every WHERE is the ONLY backend isolation. A migration-level RLS gap does NOT by itself leak through the backend — judge which client can actually reach the table.
- supabase-js resolves with {{ error }} and NEVER throws; an unchecked write matters only if losing it corrupts money/auth/entitlement/delivery.
- @db.Decimal serialises to a STRING; verify the column on the CORRECT model (monthly_price vs price_monthly are different columns on different models).
- invoices.currency = KES; subscription_invoices/credit_notes = USD BY DESIGN.
- Student soft-delete retains financial/academic history BY DESIGN.
- ABSENCE OF EVIDENCE IS NOT EVIDENCE OF A DEFECT. apps/flutter/android/app/google-services.json is REAL and gitignored — a past round DELETED it reasoning from its absence in git. Name the innocent explanation you ruled out.

=== HISTORY IS NEVER A SKIP LIST ===
Historical findings may be used only after detection for deduplication and regression
classification. If an assigned path exhibits a previously fixed defect, detect it again and classify it as a regression. Never suppress a candidate because it looks familiar.

A FINDING is a concrete defect with a named trigger and a named wrong outcome: data lost/corrupted/leaked; money miscomputed; auth or entitlement bypassed; a user blocked from a core workflow; or a check that cannot fail. Not style. Not hypotheticals. RANK HONESTLY — a duplicate SMS is not a high; a cross-tenant leak is.

=== OUTPUT — FINAL MESSAGE IS STRICT JSON ONLY, no fences ===
Use the exact canonical output schema and execution/assignment values supplied
by the runner. Include every required field; this shared brief intentionally
does not duplicate the schema. Emit "findings": [] only if you found nothing,
and report coverage honestly even when the findings list is empty.
"""


# --------------------------------------------------------------- convergence ---
def read_path_set(path):
    data = read_strict_json(path)
    if not isinstance(data, list) or not all(isinstance(item, str) for item in data):
        raise ValueError(f"{path} must contain a JSON array of file paths")
    return set(data)


def canonical_sha256(value):
    encoded = json.dumps(
        value, sort_keys=True, separators=(",", ":"),
        ensure_ascii=False).encode()
    return hashlib.sha256(encoded).hexdigest()


def is_sha256(value):
    return isinstance(value, str) and SHA256_RE.fullmatch(value) is not None


def file_digest(path):
    """sha256 of a file's bytes, or None when it is gone."""
    try:
        path = Path(path)
        content = (os.readlink(path).encode() if path.is_symlink()
                   else path.read_bytes())
        return hashlib.sha256(content).hexdigest()
    except OSError:
        return None


def safe_relative_path(value, label):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{label} must be a non-empty relative path")
    if value != value.strip() or "\\" in value:
        raise ValueError(f"{label} must be a canonical POSIX relative path")
    path = Path(value)
    if path.is_absolute() or value.startswith("./") or ".." in path.parts:
        raise ValueError(f"{label} must remain inside its declared root")
    return value


def resolve_bound_path(base, value, label):
    relative = safe_relative_path(value, label)
    base = Path(base).resolve()
    resolved = (base / relative).resolve()
    try:
        resolved.relative_to(base)
    except ValueError as error:
        raise ValueError(f"{label} escapes its declared root") from error
    return resolved


def manifest_fingerprint(files):
    canonical = sorted(
        ({"path": item["path"], "sha256": item["sha256"]}
         for item in files), key=lambda item: item["path"])
    return canonical_sha256(canonical)


def source_fingerprint(head, files):
    canonical = sorted(
        ({"path": item["path"], "sha256": item["sha256"]}
         for item in files), key=lambda item: item["path"])
    return canonical_sha256({"head": head, "files": canonical})


def _status_without_mutable_outputs(raw):
    """Remove only audit-ledger status records from a NUL-delimited status."""
    fields = raw.split(b"\0")
    kept = []
    index = 0
    while index < len(fields):
        record = fields[index]
        if not record:
            index += 1
            continue
        path_field = record[3:] if len(record) >= 3 and record[2:3] == b" " else record
        paths = [path_field.decode("utf-8", "surrogateescape")]
        has_original = (
            len(record) >= 2
            and (record[:1] in {b"R", b"C"} or record[1:2] in {b"R", b"C"})
            and index + 1 < len(fields)
            and fields[index + 1]
        )
        if has_original:
            paths.append(fields[index + 1].decode("utf-8", "surrogateescape"))
        if any(path not in MUTABLE_CONTROL_OUTPUTS for path in paths):
            kept.append(record)
            if has_original:
                kept.append(fields[index + 1])
        index += 2 if has_original else 1
    return b"\0".join(kept) + (b"\0" if kept else b"")


def _git(root, *args):
    result = subprocess.run(
        ["git", "-C", str(root), *args], capture_output=True)
    if result.returncode != 0:
        detail = result.stderr.decode(errors="replace").strip()
        raise ValueError(f"git {' '.join(args)} failed: {detail}")
    return result.stdout


def current_source_snapshot(root=None, extra_paths=None):
    """Fingerprint tracked bytes plus explicitly bound generated inputs.

    The index need not be separately trusted: a porcelain-clean checkout means
    HEAD, index and worktree agree, while the manifest binds every tracked path
    and byte.  A frozen audit matrix may also bind an ignored generated runtime
    input; those paths are added explicitly so collection hashes the same
    source set that dispatch hashed.  Non-ignored untracked files make
    ``clean`` false.
    """
    root = Path(root or ROOT).resolve()
    status = _status_without_mutable_outputs(
        _git(root, "status", "--porcelain=v1", "-z", "--untracked-files=all")
    )
    head = _git(root, "rev-parse", "HEAD").decode().strip()
    names = _git(root, "ls-files", "-z").decode(errors="surrogateescape")
    paths = {
        item for item in names.split("\0")
        if item and item not in MUTABLE_CONTROL_OUTPUTS
    }
    for relative in extra_paths or ():
        try:
            normalized = safe_relative_path(relative, "explicit source path")
            if normalized not in MUTABLE_CONTROL_OUTPUTS:
                paths.add(normalized)
        except ValueError as error:
            raise ValueError(str(error)) from error
    paths = sorted(paths)
    files = []
    for relative in paths:
        digest = file_digest(root / relative)
        if digest is None:
            raise ValueError(f"tracked source path disappeared: {relative}")
        files.append({"path": relative, "sha256": digest})
    return {
        "clean": not status,
        "status": status.decode(errors="replace"),
        "head": head,
        "manifest": files,
        "fingerprint": source_fingerprint(head, files),
    }


def matrix_payload(dispatch):
    tasks = []
    raw_tasks = [item for item in dispatch.get("tasks", [])
                 if isinstance(item, dict)]
    for task in sorted(raw_tasks, key=lambda item: item.get("id", "")):
        assignments = sorted(
            ({"path": item.get("path"), "sha256": item.get("sha256")}
             for item in task.get("assigned_files", [])),
            key=lambda item: str(item["path"]))
        tasks.append({
            "id": task.get("id"),
            "angle_id": task.get("angle_id"),
            "shard": task.get("shard"),
            "angle_scope_sha256": task.get("angle_scope_sha256"),
            "kind": task.get("kind"),
            "pinned_ref": task.get("pinned_ref"),
            "brief_path": task.get("brief_path"),
            "brief_sha256": task.get("brief_sha256"),
            "prompt_sha256": task.get("prompt_sha256"),
            "assigned_files": assignments,
        })
    return {
        "mode": dispatch.get("mode"),
        "matrix_contract": dispatch.get("matrix_contract"),
        "tasks": tasks,
    }


def expected_matrix_fingerprint(dispatch):
    return canonical_sha256(matrix_payload(dispatch))


def _valid_bool(value):
    return isinstance(value, bool)


def _valid_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _validate_finding(finding, label, reasons):
    required = {
        "title", "severity", "file", "trigger", "wrong_outcome",
        "evidence", "ruled_out", "fix_sketch",
    }
    if not isinstance(finding, dict):
        reasons.append(f"{label} is not an object")
        return
    missing = sorted(required - set(finding))
    if missing:
        reasons.append(f"{label} missing fields: {', '.join(missing)}")
    for key in required:
        if key in finding and (not isinstance(finding[key], str)
                               or not finding[key].strip()):
            reasons.append(f"{label}.{key} must be a non-empty string")
    if (isinstance(finding.get("severity"), str)
            and finding["severity"].lower() not in
            {"critical", "high", "medium", "low"}):
        reasons.append(f"{label}.severity is invalid")


def _read_exit_status(path, label, reasons):
    try:
        text = Path(path).read_text()
    except OSError as error:
        reasons.append(f"{label} missing: {error}")
        return None
    match = re.fullmatch(r"exit ([0-9]+)\n?", text)
    if match is None:
        reasons.append(f"{label} malformed; expected exact `exit N`")
        return None
    code = int(match.group(1))
    if code != 0:
        reasons.append(f"{label} records nonzero exit {code}")
    return code


def collect_round_artifacts(
    round_dir, root=None, *, control_state=None, state_path=None
):
    """Strictly collect the exact task set declared by ``_dispatch.json``.

    Nothing is inferred from a filename glob. Missing, duplicate, malformed,
    stale, nonzero or unbound evidence makes the whole round INDETERMINATE and
    no subset of its findings or coverage may be learned.
    """
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    reasons = []
    artifacts = []
    dispatch_path = round_dir / DISPATCH_RECORD
    try:
        dispatch = read_strict_json(dispatch_path)
    except (OSError, ValueError) as error:
        return {
            "outcome": "INDETERMINATE", "reasons": [str(error)],
            "dispatch": None, "artifacts": [], "source_fingerprint": None,
            "matrix_fingerprint": None,
        }
    if not isinstance(dispatch, dict):
        reasons.append("_dispatch.json must be an object")
        dispatch = {}
    if (control_state is None) != (state_path is None):
        return {
            "outcome": "INDETERMINATE",
            "reasons": [
                "mutable control-state validation requires both state and state_path"
            ],
            "dispatch": dispatch,
            "artifacts": [],
            "source_fingerprint": None,
            "matrix_fingerprint": None,
        }

    # Schema-v4 bounded rounds are owned by the control plane.  Do not grow a
    # second, inevitably drifting validator here: learning may consume their
    # artifacts only after the same receipt graph used by anchor/repeat
    # qualification has accepted the dispatch.  The legacy schema-v2 parser
    # below remains solely for historical diagnostic fixtures.
    try:
        from scripts.masterpiece import control_plane
    except ImportError:
        try:
            import control_plane
        except ImportError:
            control_plane = None
    if (
        control_plane is not None
        and dispatch.get("schema_version")
        == control_plane.PARTITION_DISPATCH_VERSION
    ):
        canonical_reachable = root / control_plane.CANONICAL_REACHABLE_PATH
        try:
            validated = control_plane.validate_partition_dispatch(
                dispatch_path,
                canonical_reachable,
                round_dir,
                expected_root=root,
                allow_mutable_control_state=control_state is not None,
            )
            if control_state is not None:
                validate_calibration_handoff_state(
                    control_state,
                    validated["dispatch_state"],
                    round_dir,
                    state_path,
                    validated,
                    root=root,
                    control_plane=control_plane,
                )
            validated_results = {
                artifact["task_id"]: artifact["result"]
                for artifact in validated["artifacts"]
            }
            if len(validated_results) != len(validated["artifacts"]):
                raise ValueError("validated bounded artifacts duplicate a task id")
            artifacts = []
            for task in validated["dispatch"]["tasks"]:
                result_path = round_dir / task["artifact_path"]
                if task["id"] not in validated_results:
                    raise ValueError(
                        f"validated bounded artifact is missing task {task['id']}"
                    )
                result = validated_results.pop(task["id"])
                assigned = {}
                for segment in task["assigned_files"]:
                    relative = segment["path"]
                    digest = segment["file_sha256"]
                    prior = assigned.get(relative)
                    if prior is not None and prior != digest:
                        raise ValueError(
                            f"task {task['id']} has conflicting source digests "
                            f"for {relative}"
                        )
                    assigned[relative] = digest
                artifacts.append(
                    {
                        "task": task,
                        "path": result_path,
                        "data": result,
                        "assigned_files": assigned,
                    }
                )
            if validated_results:
                raise ValueError("validated bounded artifacts contain extra task ids")
        except (control_plane.ContractError, OSError, ValueError, KeyError) as error:
            return {
                "outcome": "INDETERMINATE",
                "reasons": [f"bounded dispatch is invalid: {error}"],
                "dispatch": dispatch,
                "artifacts": [],
                "source_fingerprint": None,
                "matrix_fingerprint": None,
            }
        return {
            "outcome": "COMPLETE",
            "reasons": [],
            "dispatch": validated["dispatch"],
            "artifacts": artifacts,
            "source_fingerprint": validated["dispatch"]["source"][
                "pre_tree_fingerprint"
            ],
            "matrix_fingerprint": validated["dispatch"]["matrix_fingerprint"],
            "dispatch_sha256": validated["dispatch_sha256"],
        }

    if dispatch.get("schema_version") != DISPATCH_SCHEMA_VERSION:
        reasons.append(
            f"dispatch schema_version must be {DISPATCH_SCHEMA_VERSION}")
    if dispatch.get("outcome") != "COMPLETE":
        reasons.append("dispatch outcome is not COMPLETE")
    if dispatch.get("round_dir") != str(round_dir):
        reasons.append("dispatch round_dir does not match its exact directory")
    identity = round_identity(round_dir)
    if dispatch.get("round") != identity:
        reasons.append("dispatch round does not match the round directory")
    if dispatch.get("mode") not in {
            "repeat_sweep", "fresh_sweep", "regression_hunt"}:
        reasons.append("dispatch mode is not a supported audit mode")
    if not isinstance(dispatch.get("raw_mode"), str):
        reasons.append("dispatch raw_mode must be a string")

    eligibility = dispatch.get("qualification")
    if not isinstance(eligibility, dict):
        reasons.append("dispatch qualification must be an object")
        eligibility = {}
    for key in ("eligible", "recovery", "preconditions_met", "clean_source",
                "retirement_forbidden"):
        if not _valid_bool(eligibility.get(key)):
            reasons.append(f"dispatch qualification.{key} must be boolean")
    if not _valid_int(eligibility.get("active_writers_declared")):
        reasons.append("ACTIVE_WRITERS attestation must be an integer")
    if (not isinstance(eligibility.get("reasons"), list)
            or any(not isinstance(item, str) for item in eligibility.get("reasons", []))):
        reasons.append("dispatch qualification.reasons must be a string list")
    lock = eligibility.get("exclusive_lock")
    if (not isinstance(lock, dict) or lock.get("held") is not True
            or not isinstance(lock.get("owner"), str) or not lock["owner"].strip()
            or not isinstance(lock.get("token"), str) or not lock["token"].strip()):
        reasons.append("dispatch must attest a held, owned exclusive lock")

    source = dispatch.get("source")
    if not isinstance(source, dict):
        reasons.append("dispatch source must be an object")
        source = {}
    manifest = source.get("manifest")
    source_paths = {}
    validated_manifest = []
    if not isinstance(manifest, list) or not manifest:
        reasons.append("dispatch source.manifest must be a non-empty list")
        manifest = []
    for index, item in enumerate(manifest):
        label = f"source.manifest[{index}]"
        if not isinstance(item, dict):
            reasons.append(f"{label} must be an object")
            continue
        try:
            relative = safe_relative_path(item.get("path"), f"{label}.path")
        except ValueError as error:
            reasons.append(str(error))
            continue
        digest = item.get("sha256")
        if not is_sha256(digest):
            reasons.append(f"{label}.sha256 must be lowercase sha256")
            continue
        if relative in source_paths:
            reasons.append(f"duplicate source manifest path: {relative}")
        source_paths[relative] = digest
        validated_manifest.append({"path": relative, "sha256": digest})
    head = source.get("head")
    declared_source = (source_fingerprint(head, validated_manifest)
                       if isinstance(head, str) else None)
    pre_source = source.get("pre_tree_fingerprint")
    post_source = source.get("post_tree_fingerprint")
    if not is_sha256(pre_source) or pre_source != declared_source:
        reasons.append("source pre_tree_fingerprint does not match its manifest")
    if post_source != pre_source:
        reasons.append("source pre/post fingerprints differ")
    if source.get("moved") is not False:
        reasons.append("source.moved must be false")
    if source.get("repo_root") != str(root):
        reasons.append("source.repo_root does not match the audited checkout")
    try:
        # run-round.sh includes explicitly assigned ignored generated inputs
        # in the immutable source manifest; collect against that same set.
        current = current_source_snapshot(root, extra_paths=source_paths)
        if not current["clean"]:
            reasons.append("qualifying source is not git-clean")
        if current["head"] != head:
            reasons.append("source HEAD changed after dispatch")
        if current["manifest"] != sorted(
                validated_manifest, key=lambda item: item["path"]):
            reasons.append("source manifest does not match current tracked bytes")
        if current["fingerprint"] != pre_source:
            reasons.append("source fingerprint does not match current checkout")
    except ValueError as error:
        reasons.append(f"source validation unavailable: {error}")

    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        reasons.append("dispatch tasks must be a non-empty list")
        tasks = []
    task_ids = []
    referenced_results = set()
    referenced_statuses = set()
    assigned_union = defaultdict(set)
    assigned_digests = {}
    for index, task in enumerate(tasks):
        label = f"tasks[{index}]"
        if not isinstance(task, dict):
            reasons.append(f"{label} must be an object")
            continue
        task_id = task.get("id")
        if (not isinstance(task_id, str) or not task_id.strip()
                or re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", task_id) is None):
            reasons.append(f"{label}.id is invalid")
            continue
        if task_id in task_ids:
            reasons.append(f"duplicate task id: {task_id}")
        task_ids.append(task_id)
        kind = task.get("kind")
        if kind not in {"sweep", "self_review"}:
            reasons.append(f"{label}.kind must be sweep or self_review")
        if (kind == "self_review" and
                (not isinstance(task.get("pinned_ref"), str)
                 or not task["pinned_ref"].strip())):
            reasons.append(f"{label}.pinned_ref is required for self_review")
        try:
            brief_path = safe_relative_path(
                task.get("brief_path"), f"{label}.brief_path")
        except ValueError as error:
            reasons.append(str(error))
            brief_path = None
        if not is_sha256(task.get("brief_sha256")):
            reasons.append(f"{label}.brief_sha256 is invalid")
        elif brief_path and file_digest(root / brief_path) != task["brief_sha256"]:
            reasons.append(f"{label} brief bytes changed")
        if not is_sha256(task.get("prompt_sha256")):
            reasons.append(f"{label}.prompt_sha256 is invalid")
        if task.get("source_fingerprint") != pre_source:
            reasons.append(f"{label} source fingerprint is not the round source")
        if task.get("status") != "completed":
            reasons.append(f"{label}.status is not completed")
        if not _valid_int(task.get("exit_code")) or task.get("exit_code") != 0:
            reasons.append(f"{label}.exit_code is missing or nonzero")
        if task.get("artifact_valid") is not True:
            reasons.append(f"{label}.artifact_valid must be true")
        if task.get("artifact_error") not in (None, ""):
            reasons.append(f"{label}.artifact_error must be empty")
        if not _valid_bool(task.get("resumed")):
            reasons.append(f"{label}.resumed must be boolean")

        assignments = task.get("assigned_files")
        assigned = {}
        if not isinstance(assignments, list) or not assignments:
            reasons.append(f"{label}.assigned_files must be non-empty")
            assignments = []
        for file_index, item in enumerate(assignments):
            file_label = f"{label}.assigned_files[{file_index}]"
            if not isinstance(item, dict):
                reasons.append(f"{file_label} must be an object")
                continue
            try:
                relative = safe_relative_path(item.get("path"), f"{file_label}.path")
            except ValueError as error:
                reasons.append(str(error))
                continue
            digest = item.get("sha256")
            if relative in assigned:
                reasons.append(f"{label} assigns {relative} more than once")
            if not is_sha256(digest):
                reasons.append(f"{file_label}.sha256 is invalid")
                continue
            assigned[relative] = digest
            assigned_union[relative].add(task_id)
            if relative in assigned_digests and assigned_digests[relative] != digest:
                reasons.append(f"assigned digest conflicts for {relative}")
            assigned_digests[relative] = digest
            if source_paths.get(relative) != digest:
                reasons.append(f"{file_label} is not bound to source.manifest")
            if file_digest(root / relative) != digest:
                reasons.append(f"{file_label} is stale against current content")

        try:
            result_path = resolve_bound_path(
                round_dir, task.get("artifact_path"), f"{label}.artifact_path")
            result_relative = str(result_path.relative_to(round_dir))
            if result_relative in referenced_results:
                reasons.append(f"duplicate result artifact: {result_relative}")
            referenced_results.add(result_relative)
        except ValueError as error:
            reasons.append(str(error))
            result_path = None
        try:
            status_path = resolve_bound_path(
                round_dir, task.get("status_file"), f"{label}.status_file")
            status_relative = str(status_path.relative_to(round_dir))
            if status_relative in referenced_statuses:
                reasons.append(f"duplicate status artifact: {status_relative}")
            referenced_statuses.add(status_relative)
        except ValueError as error:
            reasons.append(str(error))
            status_path = None
        if status_path is not None:
            status_code = _read_exit_status(status_path, f"{label} status file", reasons)
            if status_code is not None and status_code != task.get("exit_code"):
                reasons.append(f"{label} status file disagrees with exit_code")
        if result_path is None:
            continue
        if file_digest(result_path) != task.get("artifact_sha256"):
            reasons.append(f"{label} artifact digest is missing or stale")
            continue
        try:
            result = read_strict_json(result_path)
        except (OSError, ValueError) as error:
            reasons.append(f"{label} artifact is malformed: {error}")
            continue
        if not isinstance(result, dict):
            reasons.append(f"{label} artifact must be an object")
            continue
        if result.get("angle") != task_id:
            reasons.append(f"{label} artifact angle must equal its task id")
        examined = result.get("examined")
        examined_paths = set()
        if not isinstance(examined, list) or not examined:
            reasons.append(f"{label} artifact examined must be non-empty")
        else:
            for examined_index, entry in enumerate(examined):
                relative = normalise_examined(entry, root)
                if relative is None:
                    reasons.append(
                        f"{label}.examined[{examined_index}] is not a repo path")
                else:
                    examined_paths.add(relative)
            omitted = sorted(set(assigned) - examined_paths)
            if omitted:
                reasons.append(
                    f"{label} did not attest examining {len(omitted)} assigned "
                    f"files (e.g. {omitted[0]})")
        findings = result.get("findings")
        if not isinstance(findings, list):
            reasons.append(f"{label} artifact findings must be a list")
            continue
        for finding_index, finding in enumerate(findings):
            _validate_finding(
                finding, f"{label}.findings[{finding_index}]", reasons)
        artifacts.append({
            "task": task, "path": result_path, "data": result,
            "assigned_files": assigned,
        })

    if dispatch.get("task_count") != len(tasks):
        reasons.append("dispatch task_count does not match tasks")
    if dispatch.get("expected_tasks") != task_ids:
        reasons.append("dispatch expected_tasks does not exactly match task order")
    if dispatch.get("completed_tasks") != task_ids:
        reasons.append("dispatch completed_tasks does not exactly match task order")
    if dispatch.get("incomplete_tasks") != []:
        reasons.append("dispatch incomplete_tasks must be empty")
    top_assignments = dispatch.get("assigned_files")
    expected_assignments = [
        {"path": path, "sha256": assigned_digests[path],
         "tasks": sorted(assigned_union[path])}
        for path in sorted(assigned_union)
    ]
    if top_assignments != expected_assignments:
        reasons.append("dispatch assigned_files is not the exact task assignment union")
    declared_matrix = dispatch.get("matrix_fingerprint")
    if not is_sha256(declared_matrix):
        reasons.append("dispatch matrix_fingerprint is invalid")
    elif declared_matrix != expected_matrix_fingerprint(dispatch):
        reasons.append("dispatch matrix_fingerprint does not match its task matrix")

    return {
        "outcome": "INDETERMINATE" if reasons else "COMPLETE",
        "reasons": reasons,
        "dispatch": dispatch,
        "artifacts": artifacts if not reasons else [],
        "source_fingerprint": pre_source,
        "matrix_fingerprint": declared_matrix,
    }


def read_audit_ledger(path):
    """Audited files WITH the content they were audited at.

    INV-VERIFY-010/015 — the old `audited_files.json` was a bare path list that
    nothing on the machine wrote. The "fully covered round" leg of the zero gate
    intersected two frozen committed arrays: it could not rise because a round
    audited something and could not fall because a round audited nothing, so it
    reported the same 98.61% for a round where all ten angles died as for one
    where all ten completed. A provenance-free list is refused outright.
    """
    data = read_strict_json(path)
    if isinstance(data, list):
        raise ValueError(
            f"{path} is a provenance-free list of {len(data)} paths: it records "
            "no content digest, so it cannot say whether those files are still "
            "the files that were audited. Rebuild it only with "
            "`control_plane.py bootstrap-ledger` from a complete bounded "
            "zero-finding dispatch.")
    if not isinstance(data, dict):
        raise ValueError(f"{path} must be an audit ledger object")
    if data.get("version") != AUDIT_LEDGER_VERSION:
        raise ValueError(
            f"{path} has audit ledger version {data.get('version')!r}, "
            f"expected {AUDIT_LEDGER_VERSION}")
    audited = data.get("audited")
    if not isinstance(audited, dict):
        raise ValueError(f"{path} must carry an 'audited' object")
    for key, value in audited.items():
        if not isinstance(value, dict) or not isinstance(value.get("digest"), str):
            raise ValueError(f"{path}: audited entry {key!r} has no digest")
    return data


def validate_ledger_bootstrap_provenance(ledger, root=None):
    """Replay the one supported zero origin in this exact checkout."""
    try:
        from scripts.masterpiece import control_plane
    except ImportError:
        try:
            import control_plane
        except ImportError as error:
            raise ValueError(
                "cannot load the shared audit-ledger bootstrap contract"
            ) from error
    try:
        return control_plane.validate_audit_ledger_bootstrap(
            ledger, expected_root=Path(root or ROOT).resolve()
        )
    except control_plane.ContractError as error:
        raise ValueError(f"audit ledger has no valid zero-bootstrap provenance: {error}") from error


def validate_learnable_dispatch(
    round_dir,
    reachable_path,
    root=None,
    *,
    control_state=None,
    state_path=None,
):
    """Require the shared exact bounded-matrix contract before learning."""
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    canonical_reachable = root / "scripts/masterpiece/reachable_files.json"
    if Path(reachable_path).expanduser().resolve() != canonical_reachable:
        return ["learn requires the canonical reachable inventory in the audited checkout"]
    if (control_state is None) != (state_path is None):
        return ["learnable dispatch requires both mutable state and state_path"]
    try:
        dispatch = read_strict_json(round_dir / DISPATCH_RECORD)
    except (OSError, ValueError) as error:
        return [f"learnable dispatch is unavailable: {error}"]
    if not isinstance(dispatch, dict) or dispatch.get("bounded_partition") is not True:
        return [
            "legacy unbounded dispatches cannot advance learning; rerun the exact "
            "control-plane bounded partition"
        ]
    try:
        from scripts.masterpiece import control_plane
    except ImportError:
        try:
            import control_plane
        except ImportError as error:
            return [f"cannot load the shared partition contract: {error}"]
    try:
        validated = control_plane.validate_partition_dispatch(
            round_dir / DISPATCH_RECORD,
            canonical_reachable,
            round_dir,
            expected_root=root,
            allow_mutable_control_state=True,
        )
        if control_state is not None:
            validate_calibration_handoff_state(
                control_state,
                validated["dispatch_state"],
                round_dir,
                state_path,
                validated,
                root=root,
                control_plane=control_plane,
            )
    except (control_plane.ContractError, OSError, ValueError, KeyError) as error:
        return [f"learnable bounded dispatch is invalid: {error}"]
    return []


def normalise_examined(entry, root=None):
    """Repo-relative path from an agent's free-text `examined` entry."""
    root = Path(root or ROOT)
    if not isinstance(entry, str):
        return None
    text = entry.strip().split("::")[0].strip().strip('"').strip("'")
    text = re.sub(r":\d+(?:-\d+)?$", "", text)
    if not text:
        return None
    candidate = Path(text)
    if candidate.is_absolute():
        try:
            text = str(candidate.resolve().relative_to(root.resolve()))
        except (ValueError, OSError):
            return None
    while text.startswith("./"):
        text = text[2:]
    return text or None


def projected_audit_ledger(collection, audited_path, round_number, root=None,
                           ledger=None):
    """Validate a completed legacy round without advancing durable coverage.

    The v2 ledger is the exact, replay-derived zero-bootstrap map. Legacy
    finding rounds may still update detector-learning state, but cannot replace
    or add audited digests without durable, replayable advancement receipts.
    """
    root = Path(root or ROOT)
    if ledger is None:
        ledger = read_audit_ledger(audited_path)
    validate_ledger_bootstrap_provenance(ledger, root=root)
    ledger = json.loads(json.dumps(ledger))
    if collection.get("outcome") != "COMPLETE":
        raise ValueError("INDETERMINATE round cannot advance audited coverage")
    for artifact in collection["artifacts"]:
        for relative, assigned_digest in artifact["assigned_files"].items():
            digest = file_digest(root / relative)
            if digest != assigned_digest:
                raise ValueError(f"assigned file moved before ledger update: {relative}")
    return ledger, 0


def record_audited(round_dir, audited_path, round_number, root=None,
                   ledger=None, collection=None):
    """Validate one legacy round; persistent ledger advancement is retired."""
    collection = collection or collect_round_artifacts(round_dir, root=root)
    ledger, added = projected_audit_ledger(
        collection, audited_path, round_number, root=root, ledger=ledger)
    return added


def coverage_stats(reachable_path=REACHABLE_FILES, audited_path=AUDITED_FILES,
                   root=None, ledger=None):
    """Coverage measured against the CURRENT content of the reachable tree.

    A file counts as audited only while its bytes are the bytes that were
    audited, so the number falls when the tree moves under the ledger instead of
    sitting frozen at a figure measured days earlier.
    """
    root = Path(root or ROOT)
    reachable = read_path_set(reachable_path)
    ledger = ledger if ledger is not None else read_audit_ledger(audited_path)
    validate_ledger_bootstrap_provenance(ledger, root=root)
    audited = ledger.get("audited", {})
    vanished = sorted(item for item in reachable if not (root / item).exists())
    if vanished:
        raise ValueError(
            f"{reachable_path} is stale: {len(vanished)} listed files no longer "
            f"exist (e.g. {vanished[0]}). Regenerate it with "
            "`python3 scripts/masterpiece/reachability.py` before claiming "
            "coverage over this tree.")
    covered = set()
    restale = 0
    for item in reachable:
        record = audited.get(item)
        if not record:
            continue
        if record.get("digest") == file_digest(root / item):
            covered.add(item)
        else:
            restale += 1
    percent = (100.0 * len(covered) / len(reachable)) if reachable else 0.0
    return {
        "audited_reachable": len(covered),
        "total_reachable": len(reachable),
        "changed_since_audit": restale,
        "percent": percent,
        "complete": bool(reachable) and len(covered) == len(reachable),
        "provenance": "IMMUTABLE_ZERO_BOOTSTRAP",
    }


def prebootstrap_status_coverage(state, reachable_path=REACHABLE_FILES,
                                 audited_path=AUDITED_FILES, root=None):
    """Render an exact empty migration marker as zero evidence, never coverage."""
    root = Path(root or ROOT).resolve()
    reachable_path = Path(reachable_path).expanduser().resolve()
    audited_path = Path(audited_path).expanduser().resolve()
    if (reachable_path != root / "scripts/masterpiece/reachable_files.json"
            or audited_path != root / "scripts/masterpiece/audited_files.json"):
        raise ValueError("pre-bootstrap status requires canonical checkout inputs")
    plan = state.get("next_round_plan") or {}
    if (state.get("masterpiece_control") is not None
            or state.get("consecutive_zero_rounds") != 0
            or plan.get("mode") != "fresh_sweep"
            or plan.get("status") != "READY"
            or any(plan.get(key) for key in (
                "anchor_path", "anchor_id", "question_fingerprint"))):
        raise ValueError("pre-bootstrap status is incompatible with the current state")
    ledger = read_strict_json(audited_path)
    if not isinstance(ledger, dict) or set(ledger) != {"version", "audited", "migration"}:
        raise ValueError("pre-bootstrap audit ledger marker is not exact")
    migration = ledger.get("migration")
    if (ledger.get("version") != AUDIT_LEDGER_VERSION
            or ledger.get("audited") != {}
            or not isinstance(migration, dict)
            or set(migration) != {"from", "legacy_sha256", "reason"}
            or migration.get("from") != "legacy_provenance_free_path_list"
            or not is_sha256(migration.get("legacy_sha256"))
            or not isinstance(migration.get("reason"), str)
            or not migration["reason"].strip()):
        raise ValueError("pre-bootstrap audit ledger marker is malformed")
    reachable = read_path_set(reachable_path)
    vanished = sorted(item for item in reachable if not (root / item).exists())
    if vanished:
        raise ValueError(
            f"{reachable_path} is stale before bootstrap: {vanished[0]} is missing")
    return {
        "audited_reachable": 0,
        "total_reachable": len(reachable),
        "changed_since_audit": 0,
        "percent": 0.0,
        "complete": False,
        "provenance": "PREBOOTSTRAP_NO_EVIDENCE",
    }


def _validate_inventory(block, label, base, reasons):
    """Re-hash a receipt inventory; return its validated canonical entries."""
    if not isinstance(block, dict):
        reasons.append(f"{label} must be an object")
        return []
    files = block.get("files")
    if not isinstance(files, list) or not files:
        reasons.append(f"{label}.files must be a non-empty list")
        return []
    validated = []
    seen = set()
    for index, item in enumerate(files):
        item_label = f"{label}.files[{index}]"
        if not isinstance(item, dict):
            reasons.append(f"{item_label} must be an object")
            continue
        try:
            path = resolve_bound_path(base, item.get("path"), f"{item_label}.path")
            relative = str(path.relative_to(Path(base).resolve()))
        except ValueError as error:
            reasons.append(str(error))
            continue
        digest = item.get("sha256")
        if not is_sha256(digest):
            reasons.append(f"{item_label}.sha256 is invalid")
            continue
        if relative in seen:
            reasons.append(f"{label} contains duplicate path {relative}")
        seen.add(relative)
        if file_digest(path) != digest:
            reasons.append(f"{item_label} is missing or changed")
        validated.append({"path": relative, "sha256": digest})
    fingerprint = manifest_fingerprint(validated)
    if block.get("fingerprint") != fingerprint:
        reasons.append(f"{label}.fingerprint does not match its files")
    return sorted(validated, key=lambda item: item["path"])


def _require_inventory_paths(files, required, label, reasons):
    present = {item["path"] for item in files}
    missing = sorted(set(required) - present)
    if missing:
        reasons.append(
            f"{label} inventory omits required inputs: {', '.join(missing)}")


def validate_qualification(round_dir, collection, coverage, root=None):
    """Re-derive every leg of a zero-round qualification receipt."""
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    reasons = []
    path = round_dir / QUALIFICATION_RECORD
    try:
        receipt = read_strict_json(path)
    except (OSError, ValueError) as error:
        return [f"qualification receipt unavailable: {error}"]
    if not isinstance(receipt, dict):
        return ["qualification receipt must be an object"]
    dispatch = collection.get("dispatch") or {}
    if receipt.get("schema_version") != QUALIFICATION_SCHEMA_VERSION:
        reasons.append(
            f"qualification schema_version must be {QUALIFICATION_SCHEMA_VERSION}")
    if receipt.get("outcome") != "QUALIFIED":
        reasons.append("qualification outcome must be QUALIFIED")
    if receipt.get("round") != dispatch.get("round"):
        reasons.append("qualification round does not match dispatch")
    if receipt.get("round_dir") != str(round_dir):
        reasons.append("qualification round_dir is not this exact directory")
    if receipt.get("mode") != "repeat_sweep":
        reasons.append("qualification mode must be repeat_sweep")
    if receipt.get("source_fingerprint") != collection.get("source_fingerprint"):
        reasons.append("qualification source fingerprint does not match dispatch")
    if receipt.get("matrix_fingerprint") != collection.get("matrix_fingerprint"):
        reasons.append("qualification matrix fingerprint does not match dispatch")
    dispatch_digest = file_digest(round_dir / DISPATCH_RECORD)
    if receipt.get("dispatch_sha256") != dispatch_digest:
        reasons.append("qualification dispatch digest is stale")
    if receipt.get("clean_source") is not True:
        reasons.append("qualification clean_source must be true")
    if receipt.get("dispatch_complete") is not True:
        reasons.append("qualification dispatch_complete must be true")
    eligibility = dispatch.get("qualification") or {}
    for key in ("eligible", "preconditions_met", "clean_source",
                "retirement_forbidden"):
        if eligibility.get(key) is not True:
            reasons.append(f"dispatch qualification.{key} must be true")
    if eligibility.get("recovery") is not False:
        reasons.append("dispatch qualification.recovery must be false")
    if eligibility.get("active_writers_declared") != 0:
        reasons.append("ACTIVE_WRITERS attestation must be exactly zero")
    if eligibility.get("reasons") != []:
        reasons.append("dispatch qualification.reasons must be empty")
    lock = receipt.get("exclusive_lock")
    dispatch_lock = eligibility.get("exclusive_lock")
    if lock != dispatch_lock:
        reasons.append("qualification exclusive lock does not match dispatch")
    if (not isinstance(lock, dict) or lock.get("held") is not True
            or not lock.get("owner") or not lock.get("token")):
        reasons.append("qualification lacks the held exclusive lock proof")
    for key in ("pre_source_fingerprint", "post_source_fingerprint"):
        if receipt.get(key) != collection.get("source_fingerprint"):
            reasons.append(f"qualification {key} does not match the source")

    actual_findings = sum(
        len(artifact["data"]["findings"])
        for artifact in collection.get("artifacts", []))
    if receipt.get("confirmed_findings") != 0 or actual_findings != 0:
        reasons.append("qualification requires exactly zero confirmed findings")

    coverage_receipt = receipt.get("digest_coverage")
    if not isinstance(coverage_receipt, dict):
        reasons.append("qualification digest_coverage must be an object")
    else:
        expected_coverage = {
            "passed": True,
            "audited_reachable": coverage["audited_reachable"],
            "total_reachable": coverage["total_reachable"],
            "changed_since_audit": coverage["changed_since_audit"],
            "percent": coverage["percent"],
        }
        if coverage_receipt != expected_coverage:
            reasons.append("qualification digest_coverage is not the derived coverage")
        if not coverage["complete"] or coverage["percent"] != 100.0:
            reasons.append("digest coverage is below 100%")

    inputs = receipt.get("inputs")
    if not isinstance(inputs, dict):
        reasons.append("qualification inputs must be an object")
        inputs = {}
    spec_files = _validate_inventory(inputs.get("spec"), "inputs.spec", root, reasons)
    harness_files = _validate_inventory(
        inputs.get("harness"), "inputs.harness", root, reasons)
    gate_files = _validate_inventory(inputs.get("gates"), "inputs.gates", root, reasons)
    _require_inventory_paths(
        spec_files,
        ["docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"],
        "spec", reasons)
    brief_paths = [task.get("brief_path") for task in dispatch.get("tasks", [])
                   if isinstance(task, dict) and isinstance(task.get("brief_path"), str)]
    _require_inventory_paths(
        harness_files,
        ["scripts/masterpiece/loop.py", "scripts/masterpiece/run-round.sh",
         "scripts/masterpiece/reachable_files.json", *brief_paths],
        "harness", reasons)
    _require_inventory_paths(
        gate_files,
        ["scripts/ci-local-gates.sh",
         "scripts/canonical-backend-verification.mjs",
         "docs/audit/VERIFICATION.md"],
        "gates", reasons)
    for name in ("spec", "harness", "gates"):
        block = inputs.get(name)
        top_name = "gate_fingerprint" if name == "gates" else f"{name}_fingerprint"
        if not isinstance(block, dict) or receipt.get(top_name) != block.get("fingerprint"):
            reasons.append(f"qualification {top_name} does not match its inventory")

    power = receipt.get("power")
    if not isinstance(power, dict):
        reasons.append("qualification power must be an object")
        power = {}
    if power.get("passed") is not True:
        reasons.append("power/canary proof did not pass")
    expected_clusters = power.get("expected_clusters")
    clusters = power.get("clusters")
    if (not isinstance(expected_clusters, list) or not expected_clusters
            or any(not isinstance(item, str) or not item.strip()
                   for item in expected_clusters)
            or len(set(expected_clusters)) != len(expected_clusters)):
        reasons.append("power.expected_clusters must be unique and non-empty")
        expected_clusters = []
    cluster_names = []
    if not isinstance(clusters, list) or not clusters:
        reasons.append("power.clusters must be a non-empty list")
        clusters = []
    for index, cluster in enumerate(clusters):
        label = f"power.clusters[{index}]"
        if not isinstance(cluster, dict):
            reasons.append(f"{label} must be an object")
            continue
        name = cluster.get("name")
        cluster_names.append(name)
        seeded = cluster.get("seeded")
        detected = cluster.get("detected")
        if (not isinstance(name, str) or not name.strip()
                or not _valid_int(seeded) or seeded < 2
                or detected != seeded or cluster.get("passed") is not True):
            reasons.append(
                f"{label} must pass and detect at least two seeded defects")
    if cluster_names != expected_clusters:
        reasons.append("power clusters do not exactly match expected_clusters")
    power_evidence = _validate_inventory(
        power.get("evidence"), "power.evidence", round_dir, reasons)
    expected_power_fingerprint = canonical_sha256({
        "clusters": clusters,
        "evidence_fingerprint": manifest_fingerprint(power_evidence),
    })
    if power.get("fingerprint") != expected_power_fingerprint:
        reasons.append("power fingerprint does not match clusters and evidence")

    verification = receipt.get("central_verification")
    if not isinstance(verification, dict):
        reasons.append("qualification central_verification must be an object")
        verification = {}
    if verification.get("passed") is not True:
        reasons.append("central verification did not pass")
    for key in ("source_fingerprint", "pre_source_fingerprint",
                "post_source_fingerprint"):
        if verification.get(key) != collection.get("source_fingerprint"):
            reasons.append(f"central verification {key} is stale")
    total = verification.get("checks_total")
    passed = verification.get("checks_passed")
    if not _valid_int(total) or total < 1 or passed != total:
        reasons.append("central verification did not pass every declared check")
    verification_evidence = _validate_inventory(
        verification.get("evidence"), "central_verification.evidence",
        round_dir, reasons)
    expected_verification_fingerprint = canonical_sha256({
        "source_fingerprint": collection.get("source_fingerprint"),
        "checks_total": total,
        "checks_passed": passed,
        "evidence_fingerprint": manifest_fingerprint(verification_evidence),
    })
    if verification.get("fingerprint") != expected_verification_fingerprint:
        reasons.append("central verification fingerprint is invalid")

    artifacts = receipt.get("artifacts")
    if not isinstance(artifacts, dict):
        reasons.append("qualification artifacts must be an object")
        artifacts = {}
    if artifacts.get("passed") is not True:
        reasons.append("required build artifacts did not pass")
    artifact_files = _validate_inventory(
        artifacts, "artifacts", round_dir, reasons)
    artifact_fingerprint = manifest_fingerprint(artifact_files)
    if receipt.get("artifact_fingerprint") != artifact_fingerprint:
        reasons.append("qualification artifact_fingerprint is invalid")

    review = receipt.get("self_review")
    if not isinstance(review, dict):
        reasons.append("qualification self_review must be an object")
        review = {}
    review_task = next((task for task in dispatch.get("tasks", [])
                        if isinstance(task, dict)
                        and task.get("id") == review.get("task_id")), None)
    if review.get("passed") is not True:
        reasons.append("pinned self-review did not pass")
    if (not review_task or review_task.get("kind") != "self_review"
            or review.get("pinned_ref") != review_task.get("pinned_ref")
            or review.get("artifact_sha256") != review_task.get("artifact_sha256")):
        reasons.append("self-review is not bound to the pinned dispatch task")

    return reasons


def validate_calibration_handoff_state(
    state,
    dispatch_state,
    round_dir,
    state_path,
    validated_dispatch,
    *,
    root,
    control_plane,
):
    """Accept only the calibration delta authorized after this dispatch.

    The immutable baseline is read from the dispatch's source commit by the
    control plane.  This validator then binds the exact live state bytes to the
    caller and permits only the deterministic round seed plus one replayable
    calibration receipt/remedy transition.  Product and harness inputs remain
    governed by the dispatch source manifest and cannot use this exception.
    """
    root = Path(root).resolve()
    round_dir = Path(round_dir).resolve()
    canonical_state = root / "scripts/masterpiece/state.json"
    if Path(state_path).expanduser().resolve() != canonical_state:
        raise ValueError(
            "schema-v4 calibration handoff requires the canonical checkout state"
        )
    if not isinstance(state, dict) or not isinstance(dispatch_state, dict):
        raise ValueError("calibration handoff state and dispatch baseline must be objects")

    with control_plane.RetainedFileCapture(
        canonical_state, "calibration handoff state"
    ) as state_capture:
        live_state = state_capture.json()
        if live_state != state:
            raise ValueError(
                "calibration handoff state differs from its atomic on-disk input"
            )
        state_capture.assert_unchanged()

    mutable_keys = {"calibration", "calibration_history", "brief_amendments"}
    if set(live_state) != set(dispatch_state):
        raise ValueError(
            "calibration handoff added or removed a canonical state field"
        )
    changed_outside_handoff = sorted(
        key
        for key in live_state
        if key not in mutable_keys and live_state[key] != dispatch_state[key]
    )
    if changed_outside_handoff:
        raise ValueError(
            "calibration handoff changed non-calibration state: "
            + ", ".join(changed_outside_handoff)
        )

    baseline_calibration = dispatch_state.get("calibration")
    live_calibration = live_state.get("calibration")
    if not isinstance(baseline_calibration, dict) or not isinstance(
        live_calibration, dict
    ):
        raise ValueError("calibration handoff requires object calibration state")
    if set(live_calibration) != set(baseline_calibration):
        raise ValueError("calibration handoff changed the calibration schema")
    for key in baseline_calibration:
        if key != "round_seeds" and live_calibration[key] != baseline_calibration[key]:
            raise ValueError(f"calibration handoff changed calibration.{key}")

    baseline_seeds = baseline_calibration.get("round_seeds")
    live_seeds = live_calibration.get("round_seeds")
    if not isinstance(baseline_seeds, dict) or not isinstance(live_seeds, dict):
        raise ValueError("calibration round_seeds must be objects")
    for key, value in baseline_seeds.items():
        if live_seeds.get(key) != value:
            raise ValueError("calibration handoff changed a committed round seed")
    round_key = str(round_dir)
    added_seed_keys = set(live_seeds) - set(baseline_seeds)
    if added_seed_keys - {round_key}:
        raise ValueError("calibration handoff added a seed for another round")
    if round_key in live_seeds:
        master_seed = baseline_calibration.get("master_seed")
        if isinstance(master_seed, bool) or not isinstance(master_seed, int):
            raise ValueError("calibration master_seed must be an integer")
        expected_seed = int.from_bytes(
            hashlib.sha256(f"{master_seed}::{round_key}".encode()).digest()[:8],
            "big",
        )
        if live_seeds[round_key] != expected_seed:
            raise ValueError("calibration handoff round seed is not deterministic")

    baseline_history = dispatch_state.get("calibration_history")
    live_history = live_state.get("calibration_history")
    if not isinstance(baseline_history, list) or not isinstance(live_history, list):
        raise ValueError("calibration_history must be an array")
    if live_history[: len(baseline_history)] != baseline_history:
        raise ValueError("calibration handoff changed committed calibration history")
    added_history = live_history[len(baseline_history) :]
    if len(added_history) > 1:
        raise ValueError("calibration handoff added more than one receipt")

    baseline_amendments = dispatch_state.get("brief_amendments")
    live_amendments = live_state.get("brief_amendments")
    if not isinstance(baseline_amendments, list) or not isinstance(
        live_amendments, list
    ):
        raise ValueError("brief_amendments must be arrays")
    if not added_history:
        if live_amendments != baseline_amendments:
            raise ValueError("calibration handoff changed remedies without a receipt")
        return

    entry = added_history[0]
    entry_keys = {
        "round",
        "round_dir",
        "n",
        "counts",
        "rates",
        "confirm_rate",
        "passed",
        "threshold",
        "seed",
        "sample_path",
        "sample_sha256",
        "verdict_path",
        "verdict_sha256",
        "dispatch_sha256",
        "source_fingerprint",
        "matrix_fingerprint",
        "timestamp",
        "causes",
        "amendments_added",
    }
    if not isinstance(entry, dict) or set(entry) != entry_keys:
        raise ValueError("calibration handoff receipt schema is not exact")
    for key in ("sample_path", "verdict_path", "timestamp"):
        if not isinstance(entry[key], str) or not entry[key].strip():
            raise ValueError(f"calibration handoff receipt {key} is invalid")
    for key in ("sample_sha256", "verdict_sha256"):
        if not is_sha256(entry[key]):
            raise ValueError(f"calibration handoff receipt {key} is invalid")
    sample_path = Path(entry["sample_path"]).expanduser().resolve()
    verdict_path = Path(entry["verdict_path"]).expanduser().resolve()
    with control_plane.RetainedFileCapture(
        sample_path,
        "calibration handoff sample",
        entry["sample_sha256"],
    ) as sample_capture:
        sample = sample_capture.json()
        sample_capture.assert_unchanged()
    with control_plane.RetainedFileCapture(
        verdict_path,
        "calibration handoff verdict",
        entry["verdict_sha256"],
    ) as verdict_capture:
        verdict_data = verdict_capture.json()
        verdict_capture.assert_unchanged()

    dispatch = validated_dispatch["dispatch"]
    dispatch_digest = validated_dispatch["dispatch_sha256"]
    if (
        sample.get("round") != round_identity(round_dir)
        or sample.get("round_dir") != round_key
        or sample.get("seed") != live_seeds.get(round_key)
        or sample.get("dispatch_sha256") != dispatch_digest
        or sample.get("source_fingerprint")
        != dispatch["source"]["pre_tree_fingerprint"]
        or sample.get("matrix_fingerprint") != dispatch["matrix_fingerprint"]
    ):
        raise ValueError("calibration handoff sample binding is stale")
    tasks = {task["id"]: task for task in dispatch["tasks"]}
    sample_collection = {
        "outcome": "COMPLETE",
        "dispatch_sha256": dispatch_digest,
        "source_fingerprint": dispatch["source"]["pre_tree_fingerprint"],
        "matrix_fingerprint": dispatch["matrix_fingerprint"],
        "artifacts": [
            {
                "task": tasks[artifact["task_id"]],
                "path": round_dir / tasks[artifact["task_id"]]["artifact_path"],
                "data": artifact["result"],
            }
            for artifact in validated_dispatch["artifacts"]
        ],
    }
    expected_sample = build_calibration_sample(
        sample_collection, round_dir, sample.get("requested_n"), sample["seed"]
    )
    if sample != expected_sample:
        raise ValueError(
            "calibration handoff sample is not the exact deterministic dispatch sample"
        )
    verdicts, counts = validate_verdicts(sample, verdict_data)
    count_values = {
        name: counts[name] for name in ("confirmed", "refuted", "uncertain")
    }
    rates = {name: count_values[name] / len(verdicts) for name in count_values}
    threshold = baseline_calibration.get("pass_threshold")
    if (
        isinstance(threshold, bool)
        or not isinstance(threshold, (int, float))
        or not 0 <= threshold <= 1
    ):
        raise ValueError("calibration pass_threshold must be a number from zero to one")
    passed = rates["confirmed"] >= threshold
    causes = diagnose_refutations(verdicts)
    cause_values = [{"cause": cause, "count": count} for cause, count in causes]
    expected_entry = {
        "round": round_identity(round_dir),
        "round_dir": round_key,
        "n": len(verdicts),
        "counts": count_values,
        "rates": rates,
        "confirm_rate": rates["confirmed"],
        "passed": passed,
        "threshold": threshold,
        "seed": sample["seed"],
        "sample_path": str(sample_path),
        "sample_sha256": sample_capture.sha256,
        "verdict_path": str(verdict_path),
        "verdict_sha256": verdict_capture.sha256,
        "dispatch_sha256": dispatch_digest,
        "source_fingerprint": dispatch["source"]["pre_tree_fingerprint"],
        "matrix_fingerprint": dispatch["matrix_fingerprint"],
        "timestamp": entry["timestamp"],
        "causes": cause_values,
        "amendments_added": entry["amendments_added"],
    }
    if entry != expected_entry:
        raise ValueError("calibration handoff receipt does not replay exactly")

    replay_state = json.loads(json.dumps(dispatch_state))
    replay_added = append_remedies(
        replay_state, causes, round_identity(round_dir), entry["timestamp"]
    )
    if (
        entry["amendments_added"] != replay_added
        or live_amendments != replay_state["brief_amendments"]
    ):
        raise ValueError("calibration handoff remedy transition does not replay exactly")


def mechanical_calibration_entry(entry):
    """True only for entries `ingest_calibration` itself wrote."""
    return (isinstance(entry, dict)
            and isinstance(entry.get("n"), int)
            and not isinstance(entry.get("n"), bool)
            and entry["n"] >= 1
            and isinstance(entry.get("counts"), dict)
            and isinstance(entry.get("timestamp"), str)
            and bool(entry["timestamp"].strip())
            and isinstance(entry.get("sample_path", "legacy"), str)
            and bool(entry.get("sample_path", "legacy").strip())
            and is_sha256(entry.get("sample_sha256"))
            and isinstance(entry.get("verdict_path", "legacy"), str)
            and bool(entry.get("verdict_path", "legacy").strip())
            and ("verdict_sha256" not in entry
                 or is_sha256(entry.get("verdict_sha256")))
            and is_sha256(entry.get("dispatch_sha256"))
            and is_sha256(entry.get("source_fingerprint"))
            and is_sha256(entry.get("matrix_fingerprint")))


def latest_calibration_for_round(state, round_dir, collection=None):
    """The verdict record for THIS round directory, or None.

    Matching on the round NUMBER when an entry omitted `round_dir` let one
    hand-appended `{"round": 122, "passed": true}` qualify every later run of a
    directory named r122 — including the re-run of a round that was killed. The
    round directory is now the only key, and an entry that does not carry the
    shape `ingest_calibration` produces does not qualify at all.
    """
    resolved = str(Path(round_dir).expanduser().resolve())
    for entry in reversed(state.get("calibration_history", [])):
        if isinstance(entry, dict) and entry.get("round_dir") == resolved:
            if not mechanical_calibration_entry(entry):
                return None
            if collection is not None:
                if entry.get("dispatch_sha256") != file_digest(
                        Path(round_dir) / DISPATCH_RECORD):
                    return None
                if entry.get("source_fingerprint") != collection.get(
                        "source_fingerprint"):
                    return None
                if entry.get("matrix_fingerprint") != collection.get(
                        "matrix_fingerprint"):
                    return None
            return entry
    return None


SUPPORTED_ROUND_MODES = {
    "repeat_sweep",
    "repeat_sweep_plus_self_review",
    "fresh_sweep",
    "regression_hunt",
}


def validate_state_plan(state):
    """Reject a checked-in plan that the runner cannot execute.

    The state file is a control input, not descriptive prose. R123 recorded
    ``clause_complete_sweep`` even though run-round.sh has never supported that
    mode; every later launch therefore failed before dispatch. Keep this
    validator independent of the shell parser and exercise both in CI.
    """
    current = state.get("round")
    if (isinstance(current, bool) or not isinstance(current, int)
            or current < 1):
        raise ValueError("state.round must be a positive integer")
    plan = state.get("next_round_plan")
    if not isinstance(plan, dict):
        raise ValueError("next_round_plan must be an object")
    planned = plan.get("round")
    if (isinstance(planned, bool) or not isinstance(planned, int)
            or planned not in {current, current + 1}):
        raise ValueError(
            "next_round_plan.round must equal state.round or its immediate successor")
    mode = plan.get("mode")
    if mode not in SUPPORTED_ROUND_MODES:
        raise ValueError(f"unsupported round mode {mode!r}")
    if mode in {"repeat_sweep", "repeat_sweep_plus_self_review"}:
        for key in ("anchor_path", "anchor_id", "question_fingerprint"):
            value = plan.get(key)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"repeat plan requires next_round_plan.{key}")
    return plan


def status_metrics(state, reachable_path=REACHABLE_FILES,
                   audited_path=AUDITED_FILES, state_path=STATE, root=ROOT):
    root = Path(root).resolve()
    validate_state_plan(state)
    if state.get("masterpiece_control") is not None:
        # INV-VERIFY-033 — status is a claim about durable receipts, not the
        # integer cached in state.json. Re-run the control-plane evidence chain
        # whenever an anchor is active, and require both receipts for COMPLETE.
        try:
            from . import control_plane
        except ImportError:  # direct `python scripts/masterpiece/loop.py`
            import control_plane
        on_disk = control_plane.read_json(state_path)
        if on_disk != state:
            raise ValueError("status state differs from its atomic on-disk input")
        control_plane.validate_masterpiece_state(
            state_path,
            root,
            require_complete=(state.get("next_round_plan", {}).get("status") == "COMPLETE"),
        )
    try:
        coverage = coverage_stats(reachable_path, audited_path, root=root)
    except ValueError as error:
        if "zero-bootstrap provenance" not in str(error):
            raise
        coverage = prebootstrap_status_coverage(
            state, reachable_path, audited_path, root=root)
    history = state.get("calibration_history", [])
    latest = history[-1] if history else {}
    confirm_rate = latest.get(
        "confirm_rate", latest.get("rates", {}).get("confirmed"))
    last_rate = "n/a" if confirm_rate is None else f"{confirm_rate:.1%}"
    return (
        f"coverage: {coverage['percent']:.2f}% "
        f"({coverage['audited_reachable']}/{coverage['total_reachable']} reachable files audited)\n"
        f"coverage_provenance: {coverage.get('provenance', 'UNKNOWN')}\n"
        f"last_confirm_rate: {last_rate}\n"
        f"active_amendments: {len(active_amendments(state))}\n"
        f"consecutive_zero_rounds: {state['consecutive_zero_rounds']}"
    )


def findings_from_collection(collection):
    return [finding
            for artifact in collection.get("artifacts", [])
            for finding in artifact["data"]["findings"]]


def collect_round_findings(round_dir, root=None):
    collection = collect_round_artifacts(round_dir, root=root)
    if collection["outcome"] != "COMPLETE":
        raise ValueError(
            "round is INDETERMINATE: " + "; ".join(collection["reasons"]))
    return findings_from_collection(collection)


def default_wave_reports(round_dir):
    """Strict legacy wave reports co-located with this exact round.

    The old default always read ``HOME/r101``. Invoking R122 from a different
    rounds root therefore either learned stale fixes from another run or, when
    that one host directory was absent, silently discarded every report. Wave
    reports are optional, but any report that exists is evidence and must parse
    as an object rather than disappearing on a read/JSON error.
    """
    reports = []
    for path in sorted(Path(round_dir).glob("w_*.json")):
        report = read_strict_json(path)
        if not isinstance(report, dict):
            raise ValueError(f"wave report must be an object: {path}")
        reports.append(report)
    return reports


def learn_round(state, round_dir, state_path=STATE,
                reachable_path=REACHABLE_FILES, audited_path=AUDITED_FILES,
                wave_reports=None, emit=True, root=None):
    root = Path(root or ROOT).resolve()
    round_dir = Path(round_dir).expanduser().resolve()
    canonical_state_path = root / "scripts/masterpiece/state.json"
    uses_canonical_state = (
        Path(state_path).expanduser().resolve() == canonical_state_path
    )
    collection = collect_round_artifacts(
        round_dir,
        root=root,
        control_state=state if uses_canonical_state else None,
        state_path=state_path if uses_canonical_state else None,
    )
    refusal_reasons = []
    if collection["outcome"] != "COMPLETE":
        refusal_reasons.extend(collection["reasons"])
    dispatch = collection.get("dispatch") or {}
    if dispatch.get("round") != state.get("round"):
        refusal_reasons.append(
            "dispatch round does not match the current state round")
    if collection["outcome"] == "COMPLETE":
        refusal_reasons.extend(
            validate_learnable_dispatch(
                round_dir,
                reachable_path,
                root=root,
                control_state=state if uses_canonical_state else None,
                state_path=state_path if uses_canonical_state else None,
            )
        )
    findings = (findings_from_collection(collection)
                if collection["outcome"] == "COMPLETE" else [])
    zero = collection["outcome"] == "COMPLETE" and len(findings) == 0
    projected_ledger = None
    coverage = None
    if collection["outcome"] == "COMPLETE":
        try:
            projected_ledger, _ = projected_audit_ledger(
                collection, audited_path, dispatch.get("round"), root=root)
            coverage = coverage_stats(
                reachable_path, audited_path, root=root,
                ledger=projected_ledger)
        except (OSError, ValueError) as error:
            refusal_reasons.append(f"coverage unavailable: {error}")

    counted = False
    if collection["outcome"] == "COMPLETE" and findings:
        # Finding calibration remains the empirical >=70% confirmation gate.
        # Zero rounds have no findings to sample and are powered by canaries in
        # the qualification receipt instead.
        state["consecutive_zero_rounds"] = 0
        calibration = latest_calibration_for_round(
            state, round_dir, collection=collection)
        if calibration is None:
            refusal_reasons.append("no dispatch-bound finding calibration exists")
        else:
            confirm_rate = calibration.get(
                "confirm_rate", calibration.get("rates", {}).get("confirmed", 0.0))
            if (calibration.get("passed") is not True
                    or not isinstance(confirm_rate, (int, float))
                    or isinstance(confirm_rate, bool) or confirm_rate < 0.70):
                refusal_reasons.append(
                    "finding calibration failed the 70% confirmation floor "
                    f"(confirm_rate={confirm_rate:.1%})")
    elif zero and coverage is not None:
        refusal_reasons.extend(validate_qualification(
            round_dir, collection, coverage, root=root))
        # INV-VERIFY-026: schema-v1 receipts were handwritten after the runner
        # had already released its lock and could advance state without a
        # frozen anchor, R122 lane reduction, or centrally executed evidence.
        # Zero transitions now have one supported writer/validator:
        # control_plane.py qualify + advance-round.  Keep this legacy parser
        # for diagnostics and mutation fixtures, but never let it publish a
        # clean sweep.
        refusal_reasons.append(
            "zero rounds must be finalized with control_plane.py qualify and "
            "advance-round under the frozen schema-v3 contract")
    else:
        state["consecutive_zero_rounds"] = 0

    if refusal_reasons:
        state["consecutive_zero_rounds"] = 0
        state.setdefault("history", []).append({
            "round": state.get("round"),
            "findings": len(findings),
            "high": sum(1 for finding in findings
                        if finding.get("severity") == "high"),
            "outcome": "INDETERMINATE",
            "advanced": False,
            "zero_streak_counted": False,
            "zero_streak_refusal": refusal_reasons,
        })
        save(state, state_path)
        if emit:
            for reason in refusal_reasons:
                print(f"ROUND INDETERMINATE: {reason}")
            print(f"not learned. round remains {state.get('round')} "
                  "zero_streak=0")
        return {
            "outcome": "INDETERMINATE",
            "zero": zero,
            "counted": False,
            "advanced": False,
            "refusal_reasons": refusal_reasons,
            "findings": len(findings),
        }

    try:
        reports = (default_wave_reports(round_dir)
                   if wave_reports is None else wave_reports)
    except (OSError, ValueError) as error:
        refusal_reasons.append(f"wave-report evidence unavailable: {error}")
        state["consecutive_zero_rounds"] = 0
        state.setdefault("history", []).append({
            "round": state.get("round"),
            "findings": len(findings),
            "high": sum(1 for finding in findings
                        if finding.get("severity") == "high"),
            "outcome": "INDETERMINATE",
            "advanced": False,
            "zero_streak_counted": False,
            "zero_streak_refusal": refusal_reasons,
        })
        save(state, state_path)
        if emit:
            print(f"ROUND INDETERMINATE: {refusal_reasons[-1]}")
        return {
            "outcome": "INDETERMINATE", "zero": zero, "counted": False,
            "advanced": False, "refusal_reasons": refusal_reasons,
            "findings": len(findings),
        }
    learn(state, round_dir, findings, reports, collection=collection)
    if zero:
        state["consecutive_zero_rounds"] += 1
        counted = True
    else:
        state["consecutive_zero_rounds"] = 0
    if projected_ledger is None:
        raise AssertionError("accepted round has no projected audit ledger")
    # Persistent coverage changes require replayable control-plane receipts.
    # The legacy learner deliberately leaves the bootstrap ledger byte-stable.
    state.setdefault("history", []).append({
        "round": state["round"],
        "findings": len(findings),
        "high": sum(1 for finding in findings
                    if finding.get("severity") == "high"),
        "outcome": "QUALIFIED" if zero else "FINDINGS_ACCEPTED",
        "advanced": True,
        "zero_streak_counted": counted,
        "zero_streak_refusal": [],
    })
    state["round"] += 1
    save(state, state_path)
    if emit:
        print(f"learned. round->{state['round']} "
              f"zero_streak={state['consecutive_zero_rounds']} "
              f"classes={len(state['learned_failure_classes'])} "
              f"fixed_known={len(state['fixed_titles'])} "
              f"budget={state['harness']['angle_file_budget']} "
              f"retired={state.get('retired_angles', [])}")
    return {
        "outcome": "QUALIFIED" if zero else "FINDINGS_ACCEPTED",
        "zero": zero,
        "counted": counted,
        "advanced": True,
        "refusal_reasons": [],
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


def _fixture_inventory(base, paths):
    files = [{"path": path, "sha256": file_digest(Path(base) / path)}
             for path in paths]
    return {"fingerprint": manifest_fingerprint(files), "files": files}


def _qualification_fixture(parent, mode="repeat_sweep", findings=None):
    """Legacy diagnostic receipts over a genuinely process-verified bootstrap.

    Handwritten schema-v1 qualification is intentionally retained below only
    to prove the legacy learner cannot publish clean-sweep credit. The ledger
    origin must instead come from today's complete calibrated detector graph.
    """
    from unittest.mock import patch
    try:
        from scripts.masterpiece import test_control_plane as fixtures
    except ImportError:
        import test_control_plane as fixtures

    case = Path(tempfile.mkdtemp(prefix="case-", dir=parent)).resolve()
    legacy_inputs = {
        "docs/audit/VERIFICATION.md": "diagnostic verification fixture\n",
        "scripts/masterpiece/loop.py": "# diagnostic harness fixture\n",
        "scripts/masterpiece/run-round.sh": "#!/bin/sh\n",
        "scripts/ci-local-gates.sh": "#!/bin/sh\n",
        "scripts/canonical-backend-verification.mjs": "// diagnostic fixture\n",
        "src/a.py": "A = 1\n",
        "src/b.py": "B = 2\n",
    }
    # This affects only fixture setup inside the self-test process. Every input
    # is admitted before the corpus is sealed and the detector is executed.
    with patch.dict(fixtures.MANDATORY_FIXTURE_FILES, legacy_inputs):
        partition = fixtures.PartitionFixture(case, bind_repeat=False)
    root = partition.root
    reachable = partition.reachable
    audited = partition.ledger_path
    fixtures.control.bootstrap_ledger(
        partition.dispatch_path, reachable, audited, expected_root=root,
    )
    fixtures.publish_bootstrap_ledger(root)
    round_dir = case / "legacy-rounds" / "r900"
    round_dir.mkdir(parents=True)
    snapshot = current_source_snapshot(root)
    by_path = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    finding_list = findings or []
    definitions = [
        ("c1", "sweep", None, "scripts/masterpiece/angles/c1.txt", "src/a.py",
         finding_list),
        ("c2", "self_review", snapshot["head"],
         "scripts/masterpiece/angles/c2.txt", "src/b.py", []),
    ]
    tasks = []
    for task_id, kind, pinned_ref, brief, assigned, task_findings in definitions:
        artifact_name = f"{task_id}.json"
        status_name = f"{task_id}.status"
        write_json_atomic(round_dir / artifact_name, {
            "angle": task_id,
            "examined": [assigned],
            "findings": task_findings,
        })
        (round_dir / status_name).write_text("exit 0\n")
        task = {
            "id": task_id,
            "kind": kind,
            "brief_path": brief,
            "brief_sha256": by_path[brief],
            "prompt_sha256": hashlib.sha256(
                f"prompt:{task_id}".encode()).hexdigest(),
            "assigned_files": [
                {"path": assigned, "sha256": by_path[assigned]}],
            "source_fingerprint": snapshot["fingerprint"],
            "status": "completed",
            "exit_code": 0,
            "status_file": status_name,
            "artifact_path": artifact_name,
            "artifact_sha256": file_digest(round_dir / artifact_name),
            "artifact_valid": True,
            "artifact_error": None,
            "resumed": False,
        }
        if pinned_ref is not None:
            task["pinned_ref"] = pinned_ref
        tasks.append(task)
    task_ids = [task["id"] for task in tasks]
    lock = {"held": True, "owner": "self-test", "token": "lock-900"}
    dispatch = {
        "schema_version": DISPATCH_SCHEMA_VERSION,
        "outcome": "COMPLETE",
        "round": 900,
        "round_dir": str(round_dir.resolve()),
        "raw_mode": mode,
        "mode": mode,
        "qualification": {
            "eligible": True,
            "recovery": False,
            "preconditions_met": True,
            "clean_source": True,
            "active_writers_declared": 0,
            "exclusive_lock": lock,
            "retirement_forbidden": True,
            "reasons": [],
        },
        "source": {
            "repo_root": str(root.resolve()),
            "head": snapshot["head"],
            "base_tree": snapshot["head"],
            "pre_tree_fingerprint": snapshot["fingerprint"],
            "post_tree_fingerprint": snapshot["fingerprint"],
            "moved": False,
            "manifest": snapshot["manifest"],
        },
        "tasks": tasks,
        "task_count": len(tasks),
        "expected_tasks": task_ids,
        "completed_tasks": task_ids,
        "incomplete_tasks": [],
        "assigned_files": [
            {"path": "src/a.py", "sha256": by_path["src/a.py"], "tasks": ["c1"]},
            {"path": "src/b.py", "sha256": by_path["src/b.py"], "tasks": ["c2"]},
        ],
    }
    dispatch["matrix_fingerprint"] = expected_matrix_fingerprint(dispatch)
    write_json_atomic(round_dir / DISPATCH_RECORD, dispatch)
    collection = collect_round_artifacts(round_dir, root=root)
    if collection["outcome"] == "COMPLETE":
        ledger, _ = projected_audit_ledger(
            collection, audited, 900, root=root)
        coverage = coverage_stats(
            reachable, audited, root=root, ledger=ledger)
        (round_dir / "power.log").write_text("2/2 canaries detected\n")
        (round_dir / "verification.log").write_text("all checks passed\n")
        (round_dir / "android.aab").write_bytes(b"fresh aab")
        power_evidence = _fixture_inventory(round_dir, ["power.log"])
        clusters = [{
            "name": "tenant-detector", "seeded": 2,
            "detected": 2, "passed": True,
        }]
        power = {
            "passed": True,
            "expected_clusters": ["tenant-detector"],
            "clusters": clusters,
            "evidence": power_evidence,
            "fingerprint": canonical_sha256({
                "clusters": clusters,
                "evidence_fingerprint": power_evidence["fingerprint"],
            }),
        }
        verification_evidence = _fixture_inventory(
            round_dir, ["verification.log"])
        verification = {
            "passed": True,
            "source_fingerprint": snapshot["fingerprint"],
            "pre_source_fingerprint": snapshot["fingerprint"],
            "post_source_fingerprint": snapshot["fingerprint"],
            "checks_total": 1,
            "checks_passed": 1,
            "evidence": verification_evidence,
        }
        verification["fingerprint"] = canonical_sha256({
            "source_fingerprint": snapshot["fingerprint"],
            "checks_total": 1,
            "checks_passed": 1,
            "evidence_fingerprint": verification_evidence["fingerprint"],
        })
        artifacts = _fixture_inventory(round_dir, ["android.aab"])
        artifacts["passed"] = True
        spec = _fixture_inventory(
            root, ["docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"])
        harness = _fixture_inventory(root, [
            "scripts/masterpiece/loop.py",
            "scripts/masterpiece/run-round.sh",
            "scripts/masterpiece/reachable_files.json",
            "scripts/masterpiece/angles/c1.txt",
            "scripts/masterpiece/angles/c2.txt",
        ])
        gates = _fixture_inventory(root, [
            "scripts/ci-local-gates.sh",
            "scripts/canonical-backend-verification.mjs",
            "docs/audit/VERIFICATION.md",
        ])
        receipt = {
            "schema_version": QUALIFICATION_SCHEMA_VERSION,
            "outcome": "QUALIFIED",
            "round": 900,
            "round_dir": str(round_dir.resolve()),
            "mode": mode,
            "source_fingerprint": snapshot["fingerprint"],
            "matrix_fingerprint": dispatch["matrix_fingerprint"],
            "dispatch_sha256": file_digest(round_dir / DISPATCH_RECORD),
            "clean_source": True,
            "dispatch_complete": True,
            "exclusive_lock": lock,
            "pre_source_fingerprint": snapshot["fingerprint"],
            "post_source_fingerprint": snapshot["fingerprint"],
            "confirmed_findings": 0,
            "digest_coverage": {
                "passed": True,
                "audited_reachable": coverage["audited_reachable"],
                "total_reachable": coverage["total_reachable"],
                "changed_since_audit": coverage["changed_since_audit"],
                "percent": coverage["percent"],
            },
            "inputs": {"spec": spec, "harness": harness, "gates": gates},
            "spec_fingerprint": spec["fingerprint"],
            "harness_fingerprint": harness["fingerprint"],
            "gate_fingerprint": gates["fingerprint"],
            "power": power,
            "central_verification": verification,
            "artifacts": artifacts,
            "artifact_fingerprint": artifacts["fingerprint"],
            "self_review": {
                "passed": True,
                "task_id": "c2",
                "pinned_ref": snapshot["head"],
                "artifact_sha256": tasks[1]["artifact_sha256"],
            },
        }
        write_json_atomic(round_dir / QUALIFICATION_RECORD, receipt)
    return {
        "case": case, "root": root, "round_dir": round_dir,
        "reachable": reachable, "audited": audited,
    }


def _test_state(round_number=900, streak=1):
    return ensure_state_defaults({
        "round": round_number,
        "consecutive_zero_rounds": streak,
        "history": [],
        "calibration_history": [],
        "retired_angles": [],
    })


def run_self_test():
    try:
        with tempfile.TemporaryDirectory(prefix="loop-self-test-") as temp_name:
            temp = Path(temp_name)

            fresh = _qualification_fixture(temp, mode="fresh_sweep")
            fresh_collection = collect_round_artifacts(
                fresh["round_dir"], root=fresh["root"])
            check(fresh_collection["outcome"] == "COMPLETE",
                  "a complete fresh audit was mistaken for a dead dispatch")
            fresh_state = _test_state(streak=1)
            fresh_state_path = fresh["case"] / "state.json"
            save(fresh_state, fresh_state_path)
            fresh_learned = learn_round(
                fresh_state, fresh["round_dir"], fresh_state_path,
                fresh["reachable"], fresh["audited"], wave_reports=[],
                emit=False, root=fresh["root"])
            check(not fresh_learned["counted"]
                  and fresh_state["consecutive_zero_rounds"] == 0
                  and any("mode must be repeat_sweep" in reason
                          for reason in fresh_learned["refusal_reasons"]),
                  "a fresh zero was eligible for the repeat-sweep streak")
            print("PASS fresh zero: completed audit refused for zero streak")

            partial = _qualification_fixture(temp)
            partial_dispatch = read_strict_json(
                partial["round_dir"] / DISPATCH_RECORD)
            partial_dispatch["outcome"] = "INDETERMINATE"
            partial_dispatch["completed_tasks"] = ["c1"]
            partial_dispatch["incomplete_tasks"] = ["c2"]
            partial_dispatch["tasks"][1]["status"] = "failed"
            partial_dispatch["tasks"][1]["exit_code"] = 9
            (partial["round_dir"] / "c2.status").write_text("exit 9\n")
            write_json_atomic(partial["round_dir"] / DISPATCH_RECORD, partial_dispatch)
            partial_result = collect_round_artifacts(
                partial["round_dir"], root=partial["root"])
            check(partial_result["outcome"] == "INDETERMINATE"
                  and any("nonzero" in reason for reason in partial_result["reasons"]),
                  "partial/nonzero dispatch was accepted")
            print("PASS partial dispatch: missing/nonzero task makes round indeterminate")

            malformed = _qualification_fixture(temp)
            (malformed["round_dir"] / "c1.status").write_text("running\n")
            malformed_result = collect_round_artifacts(
                malformed["round_dir"], root=malformed["root"])
            check(any("malformed" in reason for reason in malformed_result["reasons"]),
                  "malformed status was accepted")
            print("PASS status schema: malformed completion proof refused")

            duplicate = _qualification_fixture(temp)
            duplicate_dispatch = read_strict_json(
                duplicate["round_dir"] / DISPATCH_RECORD)
            duplicate_dispatch["tasks"][1]["id"] = "c1"
            write_json_atomic(duplicate["round_dir"] / DISPATCH_RECORD,
                              duplicate_dispatch)
            duplicate_result = collect_round_artifacts(
                duplicate["round_dir"], root=duplicate["root"])
            check(any("duplicate task id" in reason
                      for reason in duplicate_result["reasons"]),
                  "duplicate expected artifact identity was accepted")
            print("PASS dispatch schema: duplicate task identity refused")

            stale = _qualification_fixture(temp)
            (stale["root"] / "src/a.py").write_text("A = 999\n")
            stale_result = collect_round_artifacts(
                stale["round_dir"], root=stale["root"])
            check(stale_result["outcome"] == "INDETERMINATE"
                  and any("stale" in reason or "changed" in reason
                          or "not git-clean" in reason
                          for reason in stale_result["reasons"]),
                  "stale assigned digest was accepted")
            print("PASS digest binding: changed source invalidates coverage")

            valid = _qualification_fixture(temp)
            collection = collect_round_artifacts(
                valid["round_dir"], root=valid["root"])
            check(collection["outcome"] == "COMPLETE",
                  "; ".join(collection["reasons"]))
            original_ledger = read_audit_ledger(valid["audited"])
            ledger, added = projected_audit_ledger(
                collection, valid["audited"], 900, root=valid["root"])
            coverage = coverage_stats(
                valid["reachable"], valid["audited"], root=valid["root"],
                ledger=ledger)
            check(added == 0 and ledger == original_ledger and coverage["complete"],
                  "legacy projection changed the immutable bootstrap ledger")
            print("PASS immutable ledger: bounded learning preserves bootstrap coverage")
            original_receipt = read_strict_json(
                valid["round_dir"] / QUALIFICATION_RECORD)
            for missing_key, expected in (
                ("power", "power"),
                ("central_verification", "central_verification"),
                ("artifacts", "artifacts"),
            ):
                broken = json.loads(json.dumps(original_receipt))
                broken.pop(missing_key)
                write_json_atomic(valid["round_dir"] / QUALIFICATION_RECORD, broken)
                reasons = validate_qualification(
                    valid["round_dir"], collection, coverage, root=valid["root"])
                check(any(expected in reason for reason in reasons),
                      f"missing {missing_key} proof was accepted")
            print("PASS qualification legs: missing power/verification/artifact refused")

            mismatch = json.loads(json.dumps(original_receipt))
            mismatch["matrix_fingerprint"] = "0" * 64
            write_json_atomic(valid["round_dir"] / QUALIFICATION_RECORD, mismatch)
            mismatch_reasons = validate_qualification(
                valid["round_dir"], collection, coverage, root=valid["root"])
            check(any("matrix fingerprint" in reason
                      for reason in mismatch_reasons),
                  "mismatched receipt fingerprint was accepted")
            print("PASS fingerprint binding: stale matrix receipt refused")

            write_json_atomic(
                valid["round_dir"] / QUALIFICATION_RECORD, original_receipt)
            check(validate_qualification(
                valid["round_dir"], collection, coverage,
                root=valid["root"]) == [],
                "valid qualification receipt did not revalidate")
            state = _test_state(streak=0)
            state_path = valid["case"] / "state.json"
            save(state, state_path)
            original_ledger = read_audit_ledger(valid["audited"])
            qualified = learn_round(
                state, valid["round_dir"], state_path, valid["reachable"],
                valid["audited"], wave_reports=[], emit=False,
                root=valid["root"])
            check(not qualified["counted"] and not qualified["advanced"]
                  and state["consecutive_zero_rounds"] == 0
                  and any("control_plane.py" in reason
                          for reason in qualified["refusal_reasons"]),
                  "legacy handwritten qualification advanced the streak")
            recorded = read_audit_ledger(valid["audited"])
            check(recorded == original_ledger,
                  "refused legacy qualification changed the audit ledger")
            print("PASS legacy zero: diagnosed but refused; schema-v3 finalizer required")

            finding = {
                "title": "Concrete defect", "severity": "high",
                "file": "src/a.py:1", "trigger": "Run A",
                "wrong_outcome": "A corrupts data", "evidence": "A = 1",
                "ruled_out": "Production caller proven", "fix_sketch": "Fix A",
            }
            for rate in (0.69, 0.70):
                finding_case = _qualification_fixture(
                    temp, findings=[finding])
                finding_collection = collect_round_artifacts(
                    finding_case["round_dir"], root=finding_case["root"])
                state = _test_state(streak=1)
                state["calibration_history"] = [{
                    "round": 900,
                    "round_dir": str(finding_case["round_dir"].resolve()),
                    "n": 100,
                    "counts": {"confirmed": int(rate * 100),
                               "refuted": 100 - int(rate * 100), "uncertain": 0},
                    "timestamp": "2026-08-22T00:00:00Z",
                    "sample_sha256": "1" * 64,
                    "dispatch_sha256": file_digest(
                        finding_case["round_dir"] / DISPATCH_RECORD),
                    "source_fingerprint": finding_collection["source_fingerprint"],
                    "matrix_fingerprint": finding_collection["matrix_fingerprint"],
                    "confirm_rate": rate,
                    "passed": True,
                }]
                state_path = finding_case["case"] / "state.json"
                save(state, state_path)
                learned = learn_round(
                    state, finding_case["round_dir"], state_path,
                    finding_case["reachable"], finding_case["audited"],
                    wave_reports=[], emit=False, root=finding_case["root"])
                check(not learned["advanced"]
                      and state["consecutive_zero_rounds"] == 0
                      and any("unbounded" in reason
                              for reason in learned["refusal_reasons"]),
                      f"legacy unbounded finding round {rate:.0%} advanced")
            print("PASS legacy findings: calibrated unbounded rounds cannot advance")

        print("SELF-TEST PASS: 10 qualification/ledger checks")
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
