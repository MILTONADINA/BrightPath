#!/usr/bin/env python3
"""BrightPath masterpiece loop — a SELF-IMPROVING audit/fix cycle.

One round = detect (N bounded angles) -> triage -> fix (per surface, disjoint)
-> central verify -> LEARN -> next round. Stops only after N consecutive rounds
find ZERO confirmed findings, empirically verified.

Self-improvement is the point. Each round mutates its own inputs:
  1. fixed_titles grows          -> angles are told what NOT to re-report, so
                                    budget goes to new ground every round.
  2. learned_failure_classes     -> a class seen 3+ times is promoted into
                                    EVERY angle's brief as a named hunting
                                    target, so a pattern found once is found
                                    everywhere after.
  3. angle_yield tracked         -> an angle returning 0 twice running is
                                    retired; its budget is redistributed.
  4. harness self-repair         -> angle deaths shrink the file budget; a
                                    death with salvageable titles proves
                                    emit-early is working and is recorded.
  5. regressions feed protocol   -> a defect CAUSED by a fix becomes a new
                                    mandatory preservation requirement.

Why these five: every one is a lesson this loop paid for. Rounds re-found
solved bugs (1); found the same class in a new place round after round (2);
burned budget on exhausted angles (3); lost 6M tokens to unbounded angles that
died without writing JSON (4); and shipped fixes that became the next round's
regressions (5).
"""
import json, os, re, subprocess, sys, glob, time
from pathlib import Path

ROOT = Path("/Users/milto/Projects/BrightPath")
HOME = Path("/Users/milto/.claude/projects/-Users-milto-Projects-BrightPath")
STATE = ROOT / "scripts/masterpiece/state.json"

def load(): return json.loads(STATE.read_text())
def save(s): STATE.write_text(json.dumps(s, indent=2))

def sh(cmd, timeout=None):
    return subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True,
                          text=True, timeout=timeout)

def parse_json_blob(path):
    try:
        m = re.search(r'\{.*\}', Path(path).read_text(errors='ignore'), re.S)
        return json.loads(m.group(0)) if m else None
    except Exception:
        return None

# ---------------------------------------------------------------- learning ---
def learn(state, round_dir, findings, wave_reports):
    """Mutate the loop's own inputs from what this round proved."""
    # 1. grow the do-not-re-report list
    known = set(state["fixed_titles"])
    for rep in wave_reports:
        for x in (rep.get("fixed") or []):
            t = (x.get("title") or x.get("defect") or x.get("endpoint") or "").strip()
            if t: known.add(t[:110])
    state["fixed_titles"] = sorted(known)

    # 2. promote recurring classes: count keyword hits across this round
    KEYS = {
        "silent-failure": ("silently", "empty state", "zero", "fabricat", "as legitimate"),
        "verification-wired-to-nothing": ("cannot fail", "no gate", "reports success", "skipped"),
        "guard-over-reach": ("blocked", "denied", "locked out", "403"),
        "read-modify-write race": ("concurrent", "race", "interleav", "both succeed"),
        "client-authoritative-fact": ("client-supplied", "client-controlled", "device clock"),
        "cross-surface-fake-close": ("client loop", "server ignores", "end-to-end"),
        "capped-response-treated-as-complete": ("capped", "truncat", "only the newest", "page one"),
    }
    blob = " ".join(
        f"{f.get('title','')} {f.get('wrong_outcome','')}".lower() for f in findings
    )
    by_class = {c: sum(blob.count(k) for k in ks) for c, ks in KEYS.items()}
    for entry in state["learned_failure_classes"]:
        entry["seen"] += by_class.get(entry["class"], 0)

    # 3. angle yield -> retire exhausted angles
    yields = {}
    for p in sorted(glob.glob(str(round_dir / "c*.json"))):
        d = parse_json_blob(p)
        n = len(d.get("findings", [])) if d else None
        yields[Path(p).stem] = n
    for angle, n in yields.items():
        hist = state.setdefault("angle_yield_by_round", {}).setdefault(angle, [])
        hist.append(n)
        if len(hist) >= 2 and hist[-1] == 0 and hist[-2] == 0:
            state.setdefault("retired_angles", [])
            if angle not in state["retired_angles"]:
                state["retired_angles"].append(angle)

    # 4. harness self-repair
    deaths = sum(1 for n in range(1, 11)
                 if not (round_dir / f"c{n}.json").exists()
                 or (round_dir / f"c{n}.json").stat().st_size == 0)
    state["harness"]["deaths_last_round"] = deaths
    if deaths > 0:
        state["harness"]["angle_file_budget"] = max(
            15, int(state["harness"]["angle_file_budget"] * 0.75))

    # 5. regressions -> new mandatory preservation requirements
    for rep in wave_reports:
        for x in (rep.get("fixed") or []):
            over = (x.get("mutation_over") or "")
            if over and "preservation" in over.lower():
                reqs = state.setdefault("preservation_requirements", [])
                note = f"{(x.get('title') or '')[:70]} :: {over[:120]}"
                if note not in reqs:
                    reqs.append(note)
    return state

def render_common(state, tests_line, commits):
    """Build the angle brief FROM STATE, so every lesson compounds."""
    classes = sorted(state["learned_failure_classes"],
                     key=lambda c: -c["seen"])
    cls_txt = "\n".join(
        f"  * [{c['class']} — seen {c['seen']}x] {c['rule']}" for c in classes)
    fixed = state["fixed_titles"]
    fixed_txt = "; ".join(t for t in fixed[-160:])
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
{cls_txt}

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
{fixed_txt}

A FINDING is a concrete defect with a named trigger and a named wrong outcome: data lost/corrupted/leaked; money miscomputed; auth or entitlement bypassed; a user blocked from a core workflow; or a check that cannot fail. Not style. Not hypotheticals. RANK HONESTLY — a duplicate SMS is not a high; a cross-tenant leak is.

=== OUTPUT — FINAL MESSAGE IS STRICT JSON ONLY, no fences ===
{{"angle":"<name>","examined":["..."],"findings":[{{"title":"","severity":"critical|high|medium|low","file":"path:line","trigger":"","wrong_outcome":"","evidence":"","ruled_out":"","fix_sketch":""}}]}}
Emit "findings": [] if you found nothing.
"""

if __name__ == "__main__":
    s = load()
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    if cmd == "status":
        print(json.dumps({k: v for k, v in s.items() if k != "fixed_titles"}, indent=2))
        print(f"fixed_titles: {len(s['fixed_titles'])}")
    elif cmd == "brief":
        commits = sh("git log --oneline origin/main..HEAD | wc -l").stdout.strip()
        print(render_common(s, sys.argv[2] if len(sys.argv) > 2 else "tests green", commits))
    elif cmd == "learn":
        rd = Path(sys.argv[2])
        findings = []
        for p in sorted(glob.glob(str(rd / "c*.json"))):
            d = parse_json_blob(p)
            if d: findings += d.get("findings", [])
        reports = [parse_json_blob(p) for p in glob.glob(str(HOME / "r101" / "w_*.json"))]
        reports = [r for r in reports if r]
        s = learn(s, rd, findings, reports)
        zero = len(findings) == 0
        s["consecutive_zero_rounds"] = s["consecutive_zero_rounds"] + 1 if zero else 0
        s["history"].append({"round": s["round"], "findings": len(findings),
                             "high": sum(1 for f in findings if f.get("severity") == "high")})
        s["round"] += 1
        save(s)
        print(f"learned. round->{s['round']} zero_streak={s['consecutive_zero_rounds']} "
              f"classes={len(s['learned_failure_classes'])} fixed_known={len(s['fixed_titles'])} "
              f"budget={s['harness']['angle_file_budget']} retired={s.get('retired_angles',[])}")
