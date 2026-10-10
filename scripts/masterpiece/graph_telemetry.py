#!/usr/bin/env python3
"""Read-only timing telemetry for BrightPath graph verification and recertification.

Reads, never writes: the attempts store (sqlite mode=ro&immutable=1) and the evidence files it references,
Graph A `.loop-graph/state.json`, Graph B runs and statuses (JSON file or GET-only `gh api`). Emits
schema_version 1 JSON (sorted keys) plus markdown. Every time is an input's own timestamp; `--as-of` (or the
newest input) is the only ageing reference, so identical inputs give identical bytes. Facts nobody recorded
are null and listed in `null_metrics` with a reason, never zero. Stdlib only.
"""
from __future__ import annotations
import argparse, collections, datetime as dt, json, math, os, re, sqlite3, statistics, subprocess
from pathlib import Path

SCHEMA_VERSION, P, R = 1, "GRAPH-PROJECTION", "GRAPH-RUNTIME"
CTX, WORKFLOW, REPO = "PR specification contract", "pr-spec-contract.yml", "MILTONADINA/BrightPath"
ORPHAN_AFTER_MIN, SLOW_S = 120, 60.0
OWNER_FIGURES_MIN = {"pair": 138, "renewals": 120, "change": 240}  # "about 2.3 h / 2 h / 4 h"
NON_PASS, TERMINAL = ("FAILED", "INDETERMINATE", "STALE", "RUNNING_ORPHAN"), ("success", "failure", "error")
_mark = lambda name: re.compile("^" + name + r" (\{.*\})\s*$", re.M)
DIAG, TIMING, VIEWER = _mark("GRAPH_RUNNER_DIAGNOSTIC"), _mark("GRAPH_CASE_TIMING"), _mark("GRAPH_VIEWER_COEXISTENCE")
FAILED_TEST = re.compile(r"^(?:FAIL|ERROR): \S+ \(([\w.]+)\)", re.M)
REQUEST_FILE = re.compile(r"^(?P<stem>.+?)\.request(?:\.(?P<tag>[^.]+))?\.json$")  # tag: a request kept under another name
BCATS = (("spending limit", "billing_or_spend_limit"), ("payments have failed", "billing_or_spend_limit"),
         ("identity is stale", "stale_pr_identity"), ("dependabot same-command", "dependabot_same_command_not_success"))
DEFINITIONS = {
    "wall": "attempt dir birth to output.log mtime (includes sleep); active = runner elapsed_seconds (excludes sleep)",
    "orphan": f"RUNNING, no terminal diagnostic, no log write for {ORPHAN_AFTER_MIN} min before as_of; never a pass",
    "module": "module-NN.log birth to module-NN.json mtime; name = first test_* segment of planned[0]",
    "slow_test": f"GRAPH_CASE_TIMING >= {SLOW_S:g} s; duplicate ids keep the maximum",
    "avoidable_tail": "active minutes minus (earliest failing module-NN.json mtime - attempt start)",
    "pair": "earliest Projection start at the binding to the end of its first PASSED Runtime",
    "renewal": "prepare = request.json birth..mtime; review_wait = request mtime..record birth; record = record.json birth..mtime",
    "abandoned_prepare": "a request kept under another name (<stem>.request.<tag>.json, or under superseded/) and never recorded: "
                         "its prepare counts as command time (cli_min), not waiting, and it is not a record of the round",
    "round_outcome": "ACCEPT when every recorded request of the round was accepted; abandoned prepares do not count against it",
    "critical_path": "pair start to the last record.json mtime of the binding's claude-reviews round",
    "rejection": "no response (NOT_RECORDED), findings (REJECTED_FINDING) or in_scope_limitations (REJECTED_LIMITATION)",
    "stale": "no later ACCEPTED record of the task at the binding; voided = pair start..rejection, else own prepare..decision; "
             "a request with no record file voids its own prepare only",
    "first_pass": "the first attempt at a binding PASSED; certification also needs every record ACCEPTED",
    "recertify": "end of a non-pass attempt (or a rejection) to the end of the next PASSED attempt (or accepted record)",
    "graph_b_groups": "heads = distinct head SHAs; prs groups by the PR number a run lists, else by head SHA",
}
PREPARE_ONLY = "prepare only: no record file was kept, so no review or decision time is known"
NOT_CAPTURED = ["timestamps in the store's own tables (file birth and mtime are the only clock)",
                "machine sleep and host load during renewals, reviews and CLI steps",
                "next, assign, rebind and scope install durations; independent review minutes; renewal timing for rounds run outside claude-reviews"]


def _times(path):
    """(birth, mtime) epoch seconds. The only file-time seam; tests replace it."""
    st = os.stat(path)
    return getattr(st, "st_birthtime", None), st.st_mtime


def _t(path):
    try:
        return _times(path)
    except OSError:
        return None, None


def _d(a, b):
    return None if a is None or b is None else b - a


def mins(seconds):
    return None if seconds is None else round(seconds / 60.0, 1)


def iso(t):
    return None if t is None else dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _epoch(text):
    d = dt.datetime.fromisoformat(text.replace("Z", "+00:00"))
    return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).timestamp()


def _loads(text):
    try:
        return json.loads(text)
    except (TypeError, ValueError):
        return None


def _json(path):
    try:
        return _loads(Path(path).read_text(errors="replace"))
    except OSError:
        return None


def _module_of(test_id):
    return next((s for s in test_id.split(".") if s.startswith("test_")), None)


def stat_block(values):
    v = sorted(x for x in values if x is not None)
    if not v:
        return {"n": 0}
    return {"n": len(v), "min": v[0], "median": round(statistics.median(v), 1), "mean": round(statistics.fmean(v), 1),
            "p90": v[math.ceil(0.9 * len(v)) - 1], "max": v[-1], "total": round(sum(v), 1)}


class Nulls:
    """Registry of metrics that could not be computed, with the reason."""

    def __init__(self):
        self.m = collections.defaultdict(set)

    def miss(self, metric, reason, item=None):
        self.m[(metric, reason)].update([] if item is None else [str(item)])

    def out(self):
        return [{"metric": k[0], "reason": k[1], "items": sorted(v)} for k, v in sorted(self.m.items())]


def open_ro(db):
    return sqlite3.connect(Path(db).resolve().as_uri() + "?mode=ro&immutable=1", uri=True)


# ---------------------------------------------------------------- loaders
def load_attempts(db, ev):
    con = open_ro(db)
    rows = con.execute("select rowid, id, task, binding, state from attempts order by rowid").fetchall()
    con.close()
    out = []
    for n, aid, task, binding, state in rows:
        d = Path(ev) / aid
        try:
            text = (d / "output.log").read_text(errors="replace")
        except OSError:
            text = ""
        found = lambda rx: _loads(rx.findall(text)[-1]) if rx.search(text) else None
        diag, res = found(DIAG), _json(d / "result.json") or {}
        a = {"n": n, "id": aid, "task": task, "binding": binding, "state": state, "start": _t(d)[0],
             "end": _t(d / "output.log")[1], "active_s": (diag or {}).get("elapsed_seconds"), "case_s": {}, "modules": [],
             "diag": {k: diag.get(k) for k in ("reason", "exception_type", "errno", "phase")} if diag else None,
             "planned": len(res["planned"]) if "planned" in res else None,
             "viewer": (found(VIEWER) or res.get("viewer_coexistence") or {}).get("state"),
             "failing": sorted(set(FAILED_TEST.findall(text)))}
        for raw in TIMING.findall(text):
            j = _loads(raw) or {}
            if "test" in j:
                a["case_s"][j["test"]] = max(j.get("elapsed_seconds", 0.0), a["case_s"].get(j["test"], 0.0))
        for jf in sorted(d.glob("module-*.json")):
            j = _json(jf) or {}
            a["modules"].append({"name": _module_of(j["planned"][0]) if j.get("planned") else None,
                                 "start": _t(jf.with_suffix(".log"))[0], "end": _t(jf)[1],
                                 "failed": (j.get("failures") or 0) + (j.get("errors") or 0) > 0})
        out.append(a)
    return out


def label_attempts(attempts, as_of):
    for a in attempts:
        last = a["end"] if a["end"] is not None else a["start"]
        live = a["diag"] is None and last is not None and (as_of - last) / 60.0 < ORPHAN_AFTER_MIN
        a["label"] = a["state"] if a["state"] != "RUNNING" else "RUNNING_LIVE" if live else "RUNNING_ORPHAN"
    return attempts


def load_records(db):
    con, out = open_ro(db), []
    for q in ("select rowid, id, task, request, response from graph_completion order by rowid",
              "select rowid, id, 'GRAPH-TASKS', request, response from graph_bootstrap order by rowid"):
        for n, rid, task, req, resp in con.execute(q):
            r, f = _loads(req) or {}, (_loads(resp) if resp else None) or {}
            out.append({"n": n, "id": rid, "task": task, "binding": r.get("binding") or "", "attempts": r.get("attempts") or {},
                        "outcome": "NOT_RECORDED" if resp is None else "REJECTED_FINDING" if f.get("findings") else
                                   "REJECTED_LIMITATION" if f.get("in_scope_limitations") else "ACCEPTED",
                        "tests": frozenset(t for ids in r["tests"].values() for t in ids) if "tests" in r else None})
    con.close()
    return out


def load_rounds(ev):
    out = []
    rds = [d for d in Path(ev, "claude-reviews").glob("r*") if d.is_dir() and re.fullmatch(r"r\d+", d.name)]
    for rd in sorted(rds, key=lambda d: int(d.name[1:])):
        reqs = []
        for f in sorted(rd.rglob("*.request*.json")):  # also `<stem>.request.<tag>.json` and superseded/ copies
            m = REQUEST_FILE.match(f.name)
            if not m:
                continue
            j = _json(f)
            q = j.get("request") if isinstance(j, dict) and isinstance(j.get("request"), dict) else j
            q, tag = q if isinstance(q, dict) else {}, m["tag"]
            suffix = f".{tag}" if tag else ""
            rec = f.with_name(m["stem"] + ".record" + suffix + ".json")
            reqs.append({"file": m["stem"] + suffix, "extra": bool(tag) or f.parent != rd, "id": q.get("id"),
                         "task": q.get("task"), "binding": q.get("binding"), "attempts": q.get("attempts") or {},
                         "malformed": not (q.get("id") and q.get("binding")),
                         "req_birth": _t(f)[0], "req_mtime": _t(f)[1], "rec_birth": _t(rec)[0], "rec_mtime": _t(rec)[1]})
        out.append({"name": rd.name, "requests": reqs})
    return out


# ---------------------------------------------------------------- metrics: checks
def check_metrics(attempts, nulls):
    rows = []
    for i, a in enumerate(attempts):
        lab, s, e, act = a["label"], a["start"], a["end"], a["active_s"]
        orphan = lab == "RUNNING_ORPHAN"
        wall = None if orphan else _d(s, e)
        row = {"n": a["n"], "id": a["id"], "task": a["task"], "binding": a["binding"][:8], "state": lab, "start": iso(s),
               "end": None if orphan else iso(e), "wall_min": mins(wall), "active_min": mins(act), "to_next_green_min": None,
               "suspended_min": mins(max(0.0, wall - act)) if None not in (wall, act) else None}
        if orphan:
            row["observed_min"] = mins(_d(s, e))
        if act is None:
            nulls.miss("checks.active_min", "not captured: no GRAPH_RUNNER_DIAGNOSTIC (never reached a terminal record)", a["id"][:8])
        if lab not in ("PASSED", "RUNNING_LIVE"):
            nxt = next((b for b in attempts[i + 1:] if b["task"] == a["task"] and b["label"] == "PASSED"), None)
            row["to_next_green_min"] = mins(_d(e, nxt["end"])) if nxt else None
            if row["to_next_green_min"] is None:
                nulls.miss("checks.to_next_green_min", "no later PASSED attempt of this check (still open)", a["id"][:8])
        rows.append(row)
    by_task, fp, rc = {}, {}, {}
    for t in sorted({a["task"] for a in attempts}):
        sub, first = [a for a in attempts if a["task"] == t], {}
        for a in sub:
            first.setdefault(a["binding"], a)
        decided = [a for a in first.values() if a["label"] != "RUNNING_LIVE"]
        ok = sum(a["label"] == "PASSED" for a in decided)
        act = lambda lab: stat_block([mins(a["active_s"]) for a in sub if a["label"] == lab])
        evs = [r for r in rows if r["task"] == t and r["state"] not in ("PASSED", "RUNNING_LIVE")]
        by_task[t] = {"attempts": len(sub), "by_state": dict(collections.Counter(a["label"] for a in sub)),
                      "passed_active_min": act("PASSED"), "failed_active_min": act("FAILED"),
                      "indeterminate_active_min": act("INDETERMINATE")}
        fp[t] = {"bindings": len(decided), "first_attempt_passed": ok, "rate": round(ok / len(decided), 3) if decided else None}
        rc[t] = {"events": len(evs), "open": sum(r["to_next_green_min"] is None for r in evs),
                 "min": stat_block([r["to_next_green_min"] for r in evs])}
    term = [a for a in attempts if a["label"] != "RUNNING_ORPHAN" and None not in (a["start"], a["end"])]
    totals = {"wall_min": mins(sum(a["end"] - a["start"] for a in term)),
              "active_min": mins(sum(a["active_s"] or 0 for a in attempts)),
              "non_pass_active_min": mins(sum(a["active_s"] or 0 for a in attempts if a["label"] in NON_PASS)),
              "suspended_min": mins(sum(max(0.0, a["end"] - a["start"] - a["active_s"]) for a in term if a["active_s"] is not None))}
    return {"rows": rows, "by_task": by_task, "totals": totals, "first_pass": fp, "time_to_recertify": rc}


def failure_metrics(attempts, nulls):
    runs = []
    for a in (x for x in attempts if x["task"] == R and x["label"] == "FAILED"):
        ff = min((m["end"] for m in a["modules"] if m["failed"] and m["end"] is not None), default=None)
        off, act = mins(_d(a["start"], ff)), mins(a["active_s"])
        if off is None:
            viewer_only = a["viewer"] == "FAILED" and not a["failing"]
            nulls.miss("failures.first_failure_min", "failure only in the viewer witness (no failing module)" if viewer_only
                       else "no per-module report (killed or single-module run)", a["id"][:8])
        runs.append({"n": a["n"], "id": a["id"], "first_failure_min": off, "active_min": act,
                     "avoidable_tail_min": max(0.0, round(act - off, 1)) if None not in (off, act) else None})
    total = round(sum(r["avoidable_tail_min"] or 0 for r in runs), 1)
    rt_active = mins(sum(a["active_s"] or 0 for a in attempts if a["task"] == R)) or 0
    ind, fsig, by_module, by_test = collections.defaultdict(list), collections.defaultdict(list), collections.Counter(), collections.Counter()
    for a in attempts:
        if a["label"] == "INDETERMINATE":
            d = a["diag"]
            ind["|".join(str(d.get(k)) for k in ("reason", "exception_type", "phase")) if d else "NO_DIAGNOSTIC"].append(a)
        if a["label"] == "FAILED":
            mods = sorted({_module_of(t) or "unknown" for t in a["failing"]})
            fsig["+".join(mods + (["viewer_witness"] if a["viewer"] == "FAILED" else [])) or "unattributed"].append(a)
            by_module.update(mods)
            by_test.update(a["failing"])
    sig = lambda grp: [{"signature": s, "count": len(v), "attempts": [x["n"] for x in v],
                        "active_min": mins(sum(x["active_s"] or 0 for x in v))}
                       for s, v in sorted(grp.items(), key=lambda kv: (-len(kv[1]), kv[0]))]
    orph = [a for a in attempts if a["label"] == "RUNNING_ORPHAN"]
    return {"avoidable_tail": {"runs": runs, "total_min": total,
                               "share_of_runtime_active_pct": round(100 * total / rt_active, 1) if rt_active else None},
            "indeterminate": sig(ind), "failed_signatures": sig(fsig),
            "orphans": {"count": len(orph), "observed_min": mins(sum(_d(a["start"], a["end"]) or 0 for a in orph))},
            "recurrence": {
                "by_module": dict(by_module), "viewer_witness_failed": sum(a["viewer"] == "FAILED" for g in fsig.values() for a in g),
                "by_test": [{"test": t, "failed_attempts": c}
                            for t, c in sorted(by_test.items(), key=lambda kv: (-kv[1], kv[0])) if c > 1],
                "same_signature": [{"kind": k, "signature": s, "count": len(v), "first": iso(v[0]["start"]), "last": iso(v[-1]["start"])}
                                   for k, g in (("INDETERMINATE", ind), ("FAILED", fsig)) for s, v in sorted(g.items()) if len(v) > 1]}}


def module_metrics(attempts):
    rt = [a for a in attempts if a["task"] == R and a["label"] in ("PASSED", "FAILED")]
    rt = [a for a in rt if len(a["modules"]) == max(len(x["modules"]) for x in rt)]  # current registry shape only
    by, cases = collections.defaultdict(list), collections.defaultdict(list)
    for a in rt:
        for m in a["modules"]:
            if m["name"] and None not in (m["start"], m["end"]):
                by[m["name"]].append(mins(m["end"] - m["start"]))
        for t, sec in a["case_s"].items():
            cases[t].append(sec)
    med = {k: statistics.median(v) for k, v in by.items()}
    mods = sorted(({"module": k, "runs": len(v), "median_min": round(med[k], 1), "max_min": max(v),
                    "share_pct": round(100 * med[k] / (sum(med.values()) or 1), 1)} for k, v in by.items()),
                  key=lambda m: (-m["median_min"], m["module"]))
    slow = sorted(({"test": t, "runs": len(v), "median_min": mins(statistics.median(v)), "max_min": mins(max(v))}
                   for t, v in cases.items() if max(v) >= SLOW_S), key=lambda x: (-x["median_min"], x["test"]))
    last = next((a for a in reversed(rt) if a["case_s"]), None)
    v = list((last or {"case_s": {}})["case_s"].values())
    summary = last and {"attempt": last["id"], "tests": len(v), "total_min": mins(sum(v)), "slow_tests": sum(x >= SLOW_S for x in v),
                        "slow_share_pct": round(100 * sum(x for x in v if x >= SLOW_S) / sum(v), 1) if sum(v) else None,
                        "under_1s": sum(x < 1 for x in v)}
    return {"modules": mods, "slow_tests": slow, "slow_summary": summary}


# ---------------------------------------------------------------- metrics: records and rounds
def record_metrics(records, nulls):
    by_out = collections.Counter(r["outcome"] for r in records)
    pairs, prev = collections.defaultdict(lambda: [0, 0]), {}
    for r in (x for x in records if x["tests"] is not None):
        if r["task"] in prev:
            pairs[r["task"]][0] += 1
            pairs[r["task"]][1] += prev[r["task"]] == r["tests"]
        prev[r["task"]] = r["tests"]
    n_pairs, n_same = sum(p for p, _ in pairs.values()), sum(i for _, i in pairs.values())
    return {"total": len(records), "by_outcome": dict(by_out), "not_accepted": sum(v for k, v in by_out.items() if k != "ACCEPTED"),
            "identical_test_sets": {
                "consecutive_pairs": n_pairs, "identical": n_same, "share": round(n_same / n_pairs, 3) if n_pairs else None,
                "by_task": {t: {"pairs": p, "identical": i} for t, (p, i) in sorted(pairs.items())}}}


def round_metrics(rounds, attempts, records, nulls):
    by_bind = collections.defaultdict(list)
    for a in attempts:
        by_bind[a["binding"]].append(a)
    pstart = {b: min((a["start"] for a in v if a["task"] == P and a["start"] is not None), default=None) for b, v in by_bind.items()}
    outcome, files, out, ends = {r["id"]: r["outcome"] for r in records}, {}, [], {}
    for rd in rounds:
        good = [q for q in rd["requests"] if not q["malformed"]]
        if not good:
            continue
        b = next((q for q in good if not q["extra"]), good[0])["binding"]
        green = min((a for a in by_bind[b] if a["task"] == R and a["label"] == "PASSED" and a["end"] is not None),
                    key=lambda a: a["n"], default=None)
        recs, abandoned, cli = [], [], 0.0
        for q in good:
            files[q["id"]] = (rd["name"], q)
            prep, rec = _d(q["req_birth"], q["req_mtime"]), _d(q["rec_birth"], q["rec_mtime"])
            cli += (prep or 0) + (rec or 0)
            if q["extra"]:  # kept under another name and never recorded: a prepare that ran, not a record of the round
                abandoned.append({"file": q["file"], "id": q["id"], "task": q["task"], "outcome": outcome.get(q["id"]),
                                  "prepare_min": mins(prep), "_t": q["req_birth"] or 0.0})
                continue
            recs.append({"file": q["file"], "id": q["id"], "task": q["task"], "outcome": outcome.get(q["id"]), "prepare_min": mins(prep),
                         "review_wait_min": mins(_d(q["req_mtime"], q["rec_birth"])), "record_min": mins(rec)})
        abandoned = [{k: v for k, v in x.items() if k != "_t"} for x in sorted(abandoned, key=lambda x: (x["_t"], x["file"]))]
        rs = min((q["req_birth"] for q in good if q["req_birth"] is not None), default=None)
        re_ = max((q["rec_mtime"] for q in good if q["rec_mtime"] is not None), default=None)
        wall, ends[rd["name"]] = mins(_d(rs, re_)), re_
        out.append({"round": rd["name"], "binding": b[:8], "pair_start": iso(pstart.get(b)), "renewal_start": iso(rs),
                    "pair_wall_to_first_green_min": mins(_d(pstart.get(b), green and green["end"])), "renewal_end": iso(re_),
                    "renewal_wall_min": wall, "critical_path_min": mins(_d(pstart.get(b), re_)), "cli_min": mins(cli),
                    "wait_min": None if wall is None else round(wall - mins(cli), 1), "records": recs,
                    "abandoned_prepares": abandoned,
                    "outcome": "ACCEPT" if recs and all(r["outcome"] == "ACCEPTED" for r in recs) else "NOT_ACCEPTED",
                    "refused_prepares": len(rd["requests"]) - len(good)})
    accepted_end = {int(o["round"][1:]): ends[o["round"]] for o in out if o["outcome"] == "ACCEPT"}
    rej = []
    for r in (x for x in records if x["outcome"] != "ACCEPTED"):
        later = sorted((x for x in records if x["task"] == r["task"] and x["binding"] == r["binding"] and x["n"] > r["n"]
                        and x["outcome"] == "ACCEPTED"), key=lambda x: x["n"])
        row = {"id": r["id"], "task": r["task"], "binding": r["binding"][:8], "kind": r["outcome"], "stale": not later, "round": None,
               "time_to_rejection_min": None, "voided_min": None, "voided_basis": None, "time_to_recertify_min": None}
        if r["id"] not in files:
            nulls.miss("rejections.voided_min", "not captured: no retained timestamps (request file absent or overwritten)", r["id"][:8])
        else:
            row["round"], q = files[r["id"]]
            succ = next((files[x["id"]][1] for x in later if x["id"] in files), None)
            if q["rec_mtime"] is None:  # prepared, no record file kept: only its own prepare is known
                dec = q["req_mtime"]
                row["voided_min"], row["voided_basis"] = mins(_d(q["req_birth"], dec)), PREPARE_ONLY
                row["time_to_recertify_min"] = mins(_d(dec, succ and (succ["rec_mtime"] or succ["req_mtime"])))
            else:
                dec = q["rec_mtime"]
                row["time_to_rejection_min"] = mins(_d(pstart.get(r["binding"]), dec))
                if row["stale"]:
                    row["voided_min"], row["voided_basis"] = row["time_to_rejection_min"], "pair start to rejection: the binding must change"
                    nxt = min((k for k in accepted_end if k > int(row["round"][1:])), default=None)
                    row["time_to_recertify_min"] = mins(_d(dec, accepted_end.get(nxt)))
                else:
                    row["voided_min"], row["voided_basis"] = mins(_d(q["req_birth"], dec)), "the record's own prepare-to-decision time"
                    row["time_to_recertify_min"] = mins(_d(dec, succ and (succ["rec_mtime"] or succ["req_mtime"])))
            if row["time_to_recertify_min"] is None:
                nulls.miss("rejections.time_to_recertify_min", "not recertified yet (no later accepted round or record)", r["id"][:8])
        rej.append(row)
    bind_recs = collections.defaultdict(list)
    for r in records:
        bind_recs[r["binding"]].append(r)
    have = {q["binding"] for rd in rounds for q in rd["requests"] if not q["malformed"]}
    missing = sorted(b[:8] for b in bind_recs if b not in have)
    for b in missing:
        nulls.miss("rounds.renewal_timestamps", "not captured: no timestamp columns in the store and no retained review files", b)
    clean = sum(all(next((a for a in by_bind[b] if a["task"] == t), {}).get("label") == "PASSED" for t in (P, R))
                and all(r["outcome"] == "ACCEPTED" for r in rs) for b, rs in bind_recs.items())
    ok, col = [r for r in out if r["outcome"] == "ACCEPT"], lambda rows, k: stat_block([r[k] for r in rows])
    return {"rounds": out, "rejections": sorted(rej, key=lambda x: x["id"]),
            "summary": {"rounds": len(out), "clean_rounds": len(ok), "pair_min": col(out, "pair_wall_to_first_green_min"),
                        "renewal_min": col(out, "renewal_wall_min"), "critical_path_min": col(out, "critical_path_min"),
                        "clean_critical_path_min": col(ok, "critical_path_min"), "review_rejections": len(rej),
                        "voided_min_total": round(sum(x["voided_min"] or 0 for x in rej), 1), "bindings_without_round": missing},
            "first_pass_certification": {"bindings": len(bind_recs), "clean": clean,
                                         "rate": round(clean / len(bind_recs), 3) if bind_recs else None}}


# ---------------------------------------------------------------- Graph A and Graph B
def graph_a_metrics(repo):
    p = Path(repo) / ".loop-graph" / "state.json"
    if not p.exists():
        return {"status": "never_run", "rounds": None, "reason": "no .loop-graph/state.json: no run was ever recorded here"}
    span = lambda x: mins(_d(_epoch(x["startedAt"]), _epoch(x["endedAt"]))) if x.get("startedAt") and x.get("endedAt") else None
    rounds = []
    for key, r in sorted(((_json(p) or {}).get("rounds") or {}).items(), key=lambda kv: int(kv[0])):
        nodes = [{"id": nid, "status": nd.get("status"), "wall_min": span(nd), "attempts": len(nd.get("attempts") or []),
                  "timed_out": bool(nd.get("timedOut")), "exit_code": nd.get("exitCode")}
                 for nid, nd in sorted((r.get("nodes") or {}).items())]
        rounds.append({"round": r.get("number", int(key)), "outcome": r.get("outcome"), "wall_min": span(r), "nodes": nodes,
                       "confirmed_findings": r.get("confirmedFindings"), "timed_out_nodes": sum(n["timed_out"] for n in nodes),
                       "retries": sum(max(0, n["attempts"] - 1) for n in nodes)})
    return {"status": "ran" if rounds else "no_rounds", "rounds": rounds,
            "summary": {"by_outcome": dict(collections.Counter(str(r["outcome"]) for r in rounds))}}


def _category(run, txt):
    c = run.get("conclusion")
    hit = next((name for key, name in BCATS if key in txt), None)
    if c == "success" or hit:
        return "success" if c == "success" else hit
    if c == "cancelled":
        return "cancelled_by_concurrency" if "higher priority" in txt else "cancelled_unannotated"
    if c == "failure" and any(j.get("fail_lines") is None and j.get("steps") for j in run.get("jobs") or []):
        return "validator_failure_log_not_provided"
    return f"other_{c}"


def graph_b_metrics(data, nulls):
    if data is None:
        return {"status": "not_provided", "reason": "no --graph-b-json or --fetch-graph-b given"}
    runs = data.get("runs") or []
    sts = sorted((s for s in data.get("statuses") or [] if s.get("context") == CTX), key=lambda s: s["created_at"])
    by_run, by_sha = collections.defaultdict(list), collections.defaultdict(list)
    for s in sts:
        m = re.search(r"/runs/(\d+)", s.get("target_url") or "")
        by_run[int(m.group(1)) if m else None].append(s)
        by_sha[s["sha"]].append(s)
    cats, pend, fin, job_s = collections.Counter(), [], [], []
    for r in runs:
        mine, jobs = by_run.get(r["id"], []), r.get("jobs") or []
        t0 = _epoch(r["created_at"]) if r.get("created_at") else None
        cats[_category(r, " ".join([a for j in jobs for a in (j.get("annotations") or []) + (j.get("fail_lines") or [])] +
                                   [s.get("description") or "" for s in mine]).lower())] += 1
        for lst, states in ((pend, ("pending",)), (fin, TERMINAL)):
            s = next((s for s in mine if s["state"] in states), None)
            if s and t0 is not None:
                lst.append(_epoch(s["created_at"]) - t0)
        job_s += [_epoch(j["completed_at"]) - _epoch(j["started_at"]) for j in jobs if j.get("started_at") and j.get("completed_at")]
    heads, first_run = collections.Counter(), {}
    for sha in {r["head_sha"] for r in runs}:
        term = [s["state"] for s in by_sha.get(sha, []) if s["state"] in TERMINAL]
        heads[term[-1] if term else "pending_only" if sha in by_sha else "no_status"] += 1
    for r in sorted(runs, key=lambda r: r.get("created_at") or ""):
        first_run.setdefault(r.get("pr") or "sha:" + r["head_sha"], r)
    firsts, wins = sum(r.get("conclusion") == "success" for r in first_run.values()), sum(r.get("conclusion") == "success" for r in runs)
    sha_pr, per_pr, deltas = {r["head_sha"]: r.get("pr") for r in runs}, collections.defaultdict(list), []
    for s in sts:
        if s["state"] in ("success", "failure") and sha_pr.get(s["sha"]) is not None:
            per_pr[sha_pr[s["sha"]]].append((_epoch(s["created_at"]), s["state"]))
    for evs in per_pr.values():
        f = next((t for t, st in evs if st == "failure"), None)
        ok = next((t for t, st in evs if st == "success" and f is not None and t > f), None)
        deltas += [ok - f] if None not in (f, ok) else []
    ttr = stat_block(deltas) if deltas else nulls.miss(
        "graph_b.time_to_recertify_s", f"never recertified: no rejected PR reached a later success ({wins} successful runs)")
    n_heads = sum(heads.values())
    return {"status": "ok", "runs": len(runs), "by_conclusion": dict(collections.Counter(str(r.get("conclusion")) for r in runs)),
            "pass": wins, "fail": sum(r.get("conclusion") == "failure" for r in runs), "categories": dict(cats), "heads": dict(heads),
            "time_to_status_s": {"pending": stat_block(pend), "final": stat_block(fin), "job_duration": stat_block(job_s)},
            "first_pass": {
                "heads": {"heads": n_heads, "success": heads["success"], "rate": round(heads["success"] / n_heads, 3) if n_heads else None},
                "prs": {"prs": len(first_run), "first_run_success": firsts,
                        "rate": round(firsts / len(first_run), 3) if first_run else None}},
            "time_to_recertify_s": ttr}


def fetch_graph_b(repo, run=subprocess.run):
    """GET-only: every call is `gh api <path>`; keeps no names, emails or logs beyond FAIL lines."""
    def get(path, text=False):
        out = run(["gh", "api", path], capture_output=True, text=True, check=True).stdout
        return out if text else json.loads(out)
    raw, page = [], 1
    while True:
        d = get(f"repos/{repo}/actions/workflows/{WORKFLOW}/runs?per_page=100&page={page}")
        raw += d["workflow_runs"]
        if not d["workflow_runs"] or len(raw) >= d["total_count"]:
            break
        page += 1
    runs, statuses = [], []
    for r in raw:
        jobs = []
        for j in get(f"repos/{repo}/actions/runs/{r['id']}/jobs?per_page=100").get("jobs", []):
            ann = [str(a.get("message", ""))[:240] for a in get(f"repos/{repo}/check-runs/{j['id']}/annotations?per_page=100")]
            fails = []
            if j.get("steps") and j.get("conclusion") == "failure":
                try:  # validator verdicts are `<timestamp> FAIL: ...`; echoed script text is not
                    lines = get(f"repos/{repo}/actions/jobs/{j['id']}/logs", True).splitlines()
                    plain = [re.sub(r"\x1b\[[\d;]*m", "", ln) for ln in lines]
                    fails = [m.group(1)[:240] for m in (re.match(r"(?:\S+\s+)?(FAIL: .*)", ln) for ln in plain) if m][:3]
                except (subprocess.CalledProcessError, OSError):
                    fails = None
            jobs.append({"id": j["id"], "conclusion": j.get("conclusion"), "started_at": j.get("started_at"),
                         "completed_at": j.get("completed_at"), "steps": len(j.get("steps") or []), "annotations": ann, "fail_lines": fails})
        runs.append({"id": r["id"], "event": r.get("event"), "status": r.get("status"), "conclusion": r.get("conclusion"),
                     "created_at": r.get("created_at"), "run_started_at": r.get("run_started_at"), "updated_at": r.get("updated_at"),
                     "head_sha": r["head_sha"], "pr": (r.get("pull_requests") or [{}])[0].get("number"), "jobs": jobs})
    for sha in sorted({r["head_sha"] for r in runs}):
        statuses += [{"sha": sha, "context": CTX, "state": s["state"], "created_at": s["created_at"],
                      "target_url": s.get("target_url") or "", "description": (s.get("description") or "")[:240]}
                     for s in get(f"repos/{repo}/commits/{sha}/statuses?per_page=100") if s.get("context") == CTX]
    return {"context": CTX, "repo": repo, "runs": runs, "statuses": statuses}


# ---------------------------------------------------------------- report
def build(db, ev=None, repo=None, graph_b=None, as_of=None):
    ev, nulls = Path(ev) if ev else Path(db).parent, Nulls()
    attempts, records, rounds = load_attempts(db, ev), load_records(db), load_rounds(ev)
    seen = [t for a in attempts for t in (a["start"], a["end"])] + [q[k] for rd in rounds for q in rd["requests"]
                                                                   for k in ("req_birth", "req_mtime", "rec_birth", "rec_mtime")]
    as_of_t = _epoch(as_of) if as_of else max((t for t in seen if t is not None), default=None)
    label_attempts(attempts, as_of_t)
    checks, fails, rd = check_metrics(attempts, nulls), failure_metrics(attempts, nulls), round_metrics(rounds, attempts, records, nulls)
    ga = graph_a_metrics(repo) if repo else {"status": "not_checked", "rounds": None, "reason": "no --repo given"}
    if ga["status"] == "never_run":
        nulls.miss("graph_a.rounds", "no run record: no .loop-graph/state.json (status never_run means no record, not zero)")
    bad = mins(sum(a["active_s"] or 0 for a in attempts if a["task"] == R and a["label"] in ("FAILED", "INDETERMINATE")))
    waste = sorted(({"key": k, "minutes": m, "note": n} for k, m, n in [
        ("runtime_non_pass_active", bad, "Runtime attempts that ended FAILED or INDETERMINATE"),
        ("avoidable_tail_after_first_failure", fails["avoidable_tail"]["total_min"],
         "inside runtime_non_pass_active: run after the first failing module landed"),
        ("rejection_voided", rd["summary"]["voided_min_total"], "work voided by rejected or unrecorded records"),
        ("renewal_waiting", round(sum(r["wait_min"] or 0 for r in rd["rounds"]), 1),
         "renewal time that was neither a prepare nor a record command (includes any sleep)"),
        ("suspended_machine_time", checks["totals"]["suspended_min"], "wall minus active across attempts"),
        ("orphan_runtime_observed", fails["orphans"]["observed_min"], "RUNNING rows that never reached a terminal record")]),
        key=lambda w: (-(w["minutes"] or 0), w["key"]))
    return {"schema_version": SCHEMA_VERSION, "as_of": iso(as_of_t), "as_of_source": "argument" if as_of else "max_input_timestamp",
            "inputs": {"attempts": len(attempts), "records": len(records), "round_dirs": len(rounds)}, "definitions": DEFINITIONS,
            "owner_figures_min": OWNER_FIGURES_MIN, "not_captured": NOT_CAPTURED, "checks": checks, "failures": fails,
            "modules": module_metrics(attempts), "records": record_metrics(records, nulls), "rounds": rd["rounds"],
            "rejections": rd["rejections"], "cycles": rd["summary"], "graph_a": ga, "waste": waste,
            "first_pass": {"checks": checks["first_pass"], "certification": rd["first_pass_certification"]},
            "graph_b": graph_b_metrics(graph_b, nulls), "null_metrics": nulls.out()}


def _tbl(head, rows):
    return ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)] + \
           ["| " + " | ".join("" if c is None else str(c) for c in r) + " |" for r in rows]


def render_md(rep):
    c, o, sb = rep["cycles"], rep["owner_figures_min"], lambda s: f"{s['median']} ({s['min']}-{s['max']})" if s.get("n") else "n/a"
    ck, fp, gb = rep["checks"], rep["first_pass"]["checks"], rep["graph_b"]
    ident, cert, sm = rep["records"]["identical_test_sets"], rep["first_pass"]["certification"], rep["modules"]["slow_summary"] or {}
    fph = (gb.get("first_pass") or {}).get("heads") or {}
    sections = [
        ("Owner figures against measured (median, range)", ["Measure", "Owner", "Measured"], [
            ["Pair: Projection start to first green Runtime", o["pair"], sb(c["pair_min"])],
            ["Renewals: first request to last record", o["renewals"], sb(c["renewal_min"])],
            ["One change: pair start to last record", o["change"], sb(c["critical_path_min"])],
            ["Same, rounds with every record accepted", o["change"], sb(c["clean_critical_path_min"])]]),
        ("Check attempts", ["Check", "Attempts", "By state", "Passed active median", "First attempt passed"], [
            [t, v["attempts"], json.dumps(v["by_state"], sort_keys=True), v["passed_active_min"].get("median"),
             f"{fp[t]['first_attempt_passed']}/{fp[t]['bindings']}"] for t, v in sorted(ck["by_task"].items())]),
        ("Change cycles", ["Round", "Binding", "Pair", "Renewals", "Critical path", "CLI", "Waiting", "Abandoned prepares", "Outcome"], [
            [r["round"], r["binding"], r["pair_wall_to_first_green_min"], r["renewal_wall_min"], r["critical_path_min"],
             r["cli_min"], r["wait_min"], len(r["abandoned_prepares"]), r["outcome"]] for r in rep["rounds"]]),
        ("Waste ranked (minutes; categories overlap)", ["Rank", "Item", "Minutes", "Note"],
         [[i + 1, w["key"], w["minutes"], w["note"]] for i, w in enumerate(rep["waste"])]),
        ("Other measures", ["Measure", "Value"], [
            ["Renewal records re-citing an identical test-id set", f"{ident['identical']}/{ident['consecutive_pairs']}"],
            ["Records not accepted; minutes voided by them", f"{rep['records']['not_accepted']}/{rep['records']['total']}; {c['voided_min_total']}"],
            ["First-pass certification (bindings with records)", f"{cert['clean']}/{cert['bindings']}"],
            ["Runtime non-pass to next green, minutes (median)", ck["time_to_recertify"].get(R, {}).get("min", {}).get("median")],
            ["Tests of 60 s or more; latest run: count, share of test time", f"{len(rep['modules']['slow_tests'])}; {sm.get('slow_tests')}, {sm.get('slow_share_pct')}%"],
            ["Graph B: runs passed; heads whose first run passed", f"{gb.get('pass')}/{gb.get('runs')}; {fph.get('success')}/{fph.get('heads')}"]]),
        ("Runtime modules (median minutes; max is wall-clock and can include sleep)", ["Module", "Runs", "Median", "Max", "Share %"],
         [[m["module"], m["runs"], m["median_min"], m["max_min"], m["share_pct"]] for m in rep["modules"]["modules"][:10]]),
        ("INDETERMINATE signatures", ["Signature", "Count", "Active min"],
         [[s["signature"], s["count"], s["active_min"]] for s in rep["failures"]["indeterminate"]]),
        ("Rejected or unrecorded records", ["Record", "Kind", "Round", "Stale", "To rejection", "Voided", "To recertify"],
         [[x["id"][:8], x["kind"], x["round"], x["stale"], x["time_to_rejection_min"], x["voided_min"], x["time_to_recertify_min"]]
          for x in rep["rejections"]]),
        ("Not captured", ["Metric", "Reason", "Items"], [[m["metric"], m["reason"], len(m["items"])] for m in rep["null_metrics"]])]
    L = ["# Graph verification and recertification baseline", "",
         f"As of {rep['as_of']} ({rep['as_of_source']}). Minutes unless stated; times UTC from file birth and mtime.",
         f"Avoidable tail after the first failing module: {rep['failures']['avoidable_tail']['total_min']} min."]
    for title, head, rows in sections:
        L += ["", f"## {title}", ""] + _tbl(head, rows)
    g = rep["graph_b"]
    L += ["", f"Graph A: {rep['graph_a']['status']}. {rep['graph_a'].get('reason', '')}", "",
          f"Graph B: {g['status']}. " + json.dumps({k: g.get(k) for k in ("runs", "pass", "fail", "categories", "heads")}, sort_keys=True), ""]
    return "\n".join(L + [f"- {x}" for x in rep["not_captured"]]) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--attempts-db", required=True)
    ap.add_argument("--evidence-dir")
    ap.add_argument("--repo", help="repo root whose .loop-graph/ is Graph A's state")
    ap.add_argument("--graph-b-json")
    ap.add_argument("--fetch-graph-b", nargs="?", const=REPO, metavar="OWNER/REPO", help="GET-only gh api")
    ap.add_argument("--save-graph-b")
    ap.add_argument("--as-of", help="ISO-8601 UTC; default is the newest input timestamp")
    ap.add_argument("--out-json", required=True)
    ap.add_argument("--out-md", required=True)
    a = ap.parse_args(argv)
    for out in (a.out_json, a.out_md, a.save_graph_b):
        if out and ".loop-graph" in Path(out).parts:
            ap.error(f"refusing to write under .loop-graph: {out}")
    gb = _json(a.graph_b_json) if a.graph_b_json else fetch_graph_b(a.fetch_graph_b) if a.fetch_graph_b else None
    if a.graph_b_json and gb is None:
        ap.error(f"cannot read {a.graph_b_json}")
    rep = build(a.attempts_db, a.evidence_dir, a.repo, gb, a.as_of)
    for out, text in ((a.save_graph_b, json.dumps(gb, sort_keys=True, indent=2) + "\n" if gb else None),
                      (a.out_json, json.dumps(rep, sort_keys=True, indent=2) + "\n"), (a.out_md, render_md(rep))):
        if out and text:
            Path(out).parent.mkdir(parents=True, exist_ok=True)
            Path(out).write_text(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
