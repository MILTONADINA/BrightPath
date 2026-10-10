# BRIGHTPATH-GRAPH-PROOF-TEST: graph telemetry baseline
"""Proof of scripts/masterpiece/graph_telemetry.py on small synthetic stores.

Nothing here reads the real attempts store. Birth times cannot be set from the
stdlib, so every file time comes from a fake seam (`graph_telemetry._times`).

Mutants proven killed (apply, watch this file fail, revert, watch it pass):
  M1 avoidable-tail computation dropped      -> test_failed_runs_first_failure_and_avoidable_tail
  M2 minute rounding wrong (no tenth digit)  -> test_minutes_rounding, test_check_rows_and_states
  M3 orphan RUNNING counted as PASSED        -> test_check_rows_and_states, test_first_pass_and_recertify
  M4 slow-test threshold ">" instead of ">=" -> test_modules_and_slow_tests
  M5 missing Graph A reported as zero rounds -> test_graph_a_never_run_is_not_zero
  M14-M21 kept or superseded requests (loader ignores them, counted as records, left out of command
          time, void more than their prepare, time to rejection, wrong round binding, outcome of a
          round with no recorded request, order) -> RetainedRequestTests, 8 of 8 killed
"""
import hashlib
import json
import sqlite3
import subprocess
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

from scripts.masterpiece import graph_telemetry as gt

SCHEMA = """
create table attempts (id text primary key, task text not null, binding text not null,
  state text not null, exit_code integer, report_sha text, log_sha text, process_group integer);
create table graph_completion (id text primary key, task text not null, request text not null,
  request_sha text not null, response text, response_sha text);
create table graph_bootstrap (id text primary key, request text not null, request_sha text not null,
  response text, response_sha text);
"""
P, R = "GRAPH-PROJECTION", "GRAPH-RUNTIME"
T0 = 1_790_000_000.0  # 2026-09-21T14:13:20Z
AS_OF = T0 + 200_000  # 2026-09-23T21:46:40Z
B1, B2, B3, B4, B5, B6 = (f"b{i}" + "0" * 62 for i in range(1, 7))
ALPHA_X = "scripts.masterpiece.test_alpha.A.test_x"
GAMMA_Y = "scripts.masterpiece.test_gamma.G.test_y"
BETA_SLOW = "scripts.masterpiece.test_beta.B.test_slow"
DIAG_OK = {"reason": "PASSED", "state": "PASSED", "phase": "FINISHED"}
DIAG_FAIL = {"reason": "CHECK_FAILED", "state": "FAILED", "phase": "FINISHED"}
DIAG_INT = {"reason": "INTERRUPTED", "exception_type": "KeyboardInterrupt", "errno": None,
            "phase": "WORKER", "state": "INDETERMINATE"}


class Store:
    """A synthetic evidence tree: sqlite store, attempt dirs, claude-reviews, fake times."""

    def __init__(self, root):
        self.root = Path(root)
        self.ev = self.root / "ev"
        self.ev.mkdir()
        self.db = self.ev / "attempts.sqlite3"
        self.t = {}
        con = sqlite3.connect(self.db)
        con.executescript(SCHEMA)
        con.commit()
        con.close()

    def times(self, path):
        try:
            return self.t[str(path)]
        except KeyError:
            raise FileNotFoundError(path) from None

    def patched(self):
        return mock.patch.object(gt, "_times", self.times)

    def sql(self, sql, args):
        con = sqlite3.connect(self.db)
        con.execute(sql, args)
        con.commit()
        con.close()

    def attempt(self, aid, task, binding, state, start, end=None, elapsed=None, diag=None,
                output="", result=None, modules=(), viewer=None):
        self.sql("insert into attempts(id,task,binding,state) values(?,?,?,?)",
                 (aid, task, binding, state))
        d = self.ev / aid
        d.mkdir()
        lines = [output]
        if viewer:
            lines.append("GRAPH_VIEWER_COEXISTENCE " + json.dumps({"state": viewer}))
        if diag is not None:
            lines.append("GRAPH_RUNNER_DIAGNOSTIC " + json.dumps(
                {"attempt": aid, "elapsed_seconds": elapsed, **diag}))
        log = d / "output.log"
        log.write_text("\n".join(lines) + "\n")
        self.t[str(d)] = (start, start)
        self.t[str(log)] = (start, end)
        if result is not None:
            (d / "result.json").write_text(json.dumps(result))
        for idx, (tests, mstart, mend, fails) in enumerate(modules):
            js, lg = d / f"module-{idx:02d}.json", d / f"module-{idx:02d}.log"
            js.write_text(json.dumps({"planned": tests, "failures": fails, "errors": 0,
                                      "successes": [], "tests_run": len(tests)}))
            lg.write_text("")
            self.t[str(lg)] = (mstart, mstart)
            self.t[str(js)] = (mend, mend)

    def record(self, table, rid, task, binding, p, r, response, tests=None):
        q = {"id": rid, "task": task, "binding": binding, "attempts": {P: p, R: r}}
        if tests is not None:
            q["tests"] = tests
        resp = None if response is None else json.dumps(
            {"findings": response.get("findings", []),
             "in_scope_limitations": response.get("limits", [])})
        if table == "graph_completion":
            self.sql("insert into graph_completion(id,task,request,request_sha,response) "
                     "values(?,?,?,?,?)", (rid, task, json.dumps(q), "x", resp))
        else:
            self.sql("insert into graph_bootstrap(id,request,request_sha,response) "
                     "values(?,?,?,?)", (rid, json.dumps(q), "x", resp))
        return q

    def round_file(self, rnd, stem, payload, req_times, rec_times=None):
        d = self.ev / "claude-reviews" / rnd
        d.mkdir(parents=True, exist_ok=True)
        f = d / f"{stem}.request.json"
        f.write_text(json.dumps(payload))
        self.t[str(f)] = req_times
        if rec_times:
            g = d / f"{stem}.record.json"
            g.write_text("{}")
            self.t[str(g)] = rec_times

    def kept_request(self, rnd, rel, payload, req_times):
        """A prepared request kept under another name (`<stem>.request.<tag>.json`, or in a subfolder)."""
        f = self.ev / "claude-reviews" / rnd / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(payload))
        self.t[str(f)] = req_times


def checks_store(root):
    s = Store(root)
    a = s.attempt
    a("p1", P, B1, "PASSED", T0, T0 + 360, 354.0, DIAG_OK)
    a("r1", R, B1, "FAILED", T0 + 400, T0 + 8900, 8476.6, DIAG_FAIL,
      output=f"FAIL: test_x ({ALPHA_X})",
      modules=[([ALPHA_X], T0 + 410, T0 + 400 + 2460, 1), ([BETA_SLOW], T0 + 410, T0 + 8800, 0)])
    a("r2", R, B1, "INDETERMINATE", T0 + 9000, T0 + 9745, 744.6, DIAG_INT)
    a("r3", R, B1, "INDETERMINATE", T0 + 10000, T0 + 10425, 424.6, DIAG_INT)
    a("r4", R, B1, "PASSED", T0 + 11000, T0 + 19200, 8100.0, DIAG_OK)
    a("p2", P, B2, "FAILED", T0 + 30000, T0 + 30350, 350.0, DIAG_FAIL,
      output="FAIL: test_decl (scripts.masterpiece.test_engineering_graph.Decl.test_decl)")
    a("p3", P, B2, "PASSED", T0 + 30500, T0 + 30860, 354.0, DIAG_OK)
    a("r5", R, B2, "FAILED", T0 + 31000, T0 + 38300, 7200.0, DIAG_FAIL, viewer="FAILED",
      modules=[([ALPHA_X], T0 + 31010, T0 + 36000, 0)])
    a("r6", R, B2, "FAILED", T0 + 39000, T0 + 46300, 7200.0, DIAG_FAIL,
      output=f"FAIL: test_x ({ALPHA_X})\nERROR: test_y ({GAMMA_Y})",
      modules=[([ALPHA_X], T0 + 39010, T0 + 39000 + 1800, 1),
               ([GAMMA_Y], T0 + 39010, T0 + 45000, 1)])
    a("r7", R, B2, "PASSED", T0 + 47000, T0 + 55100, 8100.0, DIAG_OK)
    a("r8", R, B3, "RUNNING", T0 + 60000, T0 + 61000)
    a("r9", R, B4, "RUNNING", AS_OF - 3000, AS_OF - 600)
    a("p4", P, B5, "PASSED", T0 + 65000, T0 + 65360, 354.0, DIAG_OK)
    a("r10", R, B5, "PASSED", T0 + 65400, T0 + 73500, 8100.0, DIAG_OK)
    a("r11", R, B6, "FAILED", T0 + 80000, T0 + 80500, 500.0, DIAG_FAIL)
    return s


def modules_store(root):
    s = Store(root)
    t1 = (f"GRAPH_CASE_TIMING {json.dumps({'elapsed_seconds': 120.0, 'test': BETA_SLOW})}\n"
          f"GRAPH_CASE_TIMING {json.dumps({'elapsed_seconds': 90.0, 'test': BETA_SLOW})}\n"
          f"GRAPH_CASE_TIMING {json.dumps({'elapsed_seconds': 0.5, 'test': ALPHA_X})}")
    t2 = "\n".join(f"GRAPH_CASE_TIMING {json.dumps({'elapsed_seconds': sec, 'test': name})}"
                   for sec, name in [(180.0, BETA_SLOW), (60.0, "scripts.masterpiece.test_beta.B.test_edge"),
                                     (59.9, "scripts.masterpiece.test_beta.B.test_mid"), (0.5, ALPHA_X)])
    s.attempt("m1", R, B1, "PASSED", T0, T0 + 3700, 3600.0, DIAG_OK, output=t1,
              modules=[([ALPHA_X], T0 + 10, T0 + 610, 0), ([BETA_SLOW], T0 + 10, T0 + 3010, 0)])
    s.attempt("m2", R, B2, "PASSED", T0 + 10000, T0 + 14000, 3900.0, DIAG_OK, output=t2,
              modules=[([ALPHA_X], T0 + 10010, T0 + 10850, 0), ([BETA_SLOW], T0 + 10010, T0 + 14210, 0)])
    return s


def req(rid, task, b, n, wrapped=False):
    q = {"id": rid, "task": task, "binding": b, "attempts": {P: f"cp{n}", R: f"cr{n}"}}
    return {"request": q, "request_sha256": "x", "reused": False} if wrapped else q


def cycles_store(root):
    """Three bindings with pairs, three round dirs, and DB records incl. rejections."""
    s = Store(root)
    for n, b, ps, rs, re in [(1, B1, T0, T0 + 400, T0 + 8530), (2, B2, T0 + 20000, T0 + 20400, T0 + 28900),
                             (3, B3, T0 + 40000, T0 + 40400, T0 + 48500)]:
        s.attempt(f"cp{n}", P, b, "PASSED", ps, ps + 360, 354.0, DIAG_OK)
        s.attempt(f"cr{n}", R, b, "PASSED", rs, re, re - rs - 30, DIAG_OK)

    ok, rej_lim, rej_find = {}, {"limits": ["l"]}, {"findings": ["f"]}
    rs1, rs2, rs3 = T0 + 9000, T0 + 30000, T0 + 50000
    s.record("graph_bootstrap", "t1", "GRAPH-TASKS", B1, "cp1", "cr1", ok)
    s.round_file("r2", "bootstrap-GRAPH-TASKS", req("t1", "GRAPH-TASKS", B1, 1),
                 (rs1, rs1 + 120), (rs1 + 600, rs1 + 900))
    s.record("graph_completion", "d1", "GRAPH-DASHBOARD", B1, "cp1", "cr1", rej_lim)
    s.round_file("r2", "completion-GRAPH-DASHBOARD", req("d1", "GRAPH-DASHBOARD", B1, 1, True),
                 (rs1 + 900, rs1 + 1500), (rs1 + 3000, rs1 + 3600))
    s.record("graph_completion", "d2", "GRAPH-DASHBOARD", B1, "cp1", "cr1", ok)
    s.round_file("r2", "completion-GRAPH-DASHBOARD-v2", req("d2", "GRAPH-DASHBOARD", B1, 1),
                 (rs1 + 3600, rs1 + 3900), (rs1 + 4200, rs1 + 4500))
    s.record("graph_completion", "c0", "GRAPH-COMPLETION", B1, "cp1", "cr1", None)
    s.record("graph_bootstrap", "t2", "GRAPH-TASKS", B2, "cp2", "cr2", ok)
    s.round_file("r3", "bootstrap-GRAPH-TASKS", req("t2", "GRAPH-TASKS", B2, 2),
                 (rs2, rs2 + 60), (rs2 + 120, rs2 + 180))
    s.record("graph_completion", "tp2", "GRAPH-TOOL-PARITY", B2, "cp2", "cr2", rej_find)
    s.round_file("r3", "completion-GRAPH-TOOL-PARITY", req("tp2", "GRAPH-TOOL-PARITY", B2, 2),
                 (rs2 + 200, rs2 + 800), (rs2 + 2000, rs2 + 2100))
    s.round_file("r3", "completion-GRAPH-AGENT-LAUNCH",
                 {"error": "GE plan lacks provenance", "execution": "REFUSED"},
                 (rs2 + 2200, rs2 + 2500))
    s.record("graph_bootstrap", "t3", "GRAPH-TASKS", B3, "cp3", "cr3", ok)
    s.round_file("r4", "bootstrap-GRAPH-TASKS", req("t3", "GRAPH-TASKS", B3, 3),
                 (rs3, rs3 + 60), (rs3 + 120, rs3 + 180))
    return s


GB_URL = "https://github.com/o/r/actions/runs/"
GB_CTX = "PR specification contract"


def graph_b_fixture():
    def job(i, concl, s, e, steps, ann=(), fails=()):
        return {"id": i, "conclusion": concl, "started_at": s, "completed_at": e, "steps": steps,
                "annotations": list(ann), "fail_lines": list(fails)}
    bill = "The job was not started because recent account payments have failed or your spending limit needs to be increased."
    conc = "Canceling since a higher priority waiting request for pr-spec-contract-246 exists"
    runs = [
        {"id": 1, "conclusion": "failure", "created_at": "2026-10-05T09:49:12Z", "head_sha": "S1", "pr": 274,
         "jobs": [job(11, "failure", "2026-10-05T09:49:17Z", "2026-10-05T09:49:46Z", 9, fails=[
             "FAIL: Event pull-request identity is stale or does not match the canonical API."])]},
        {"id": 2, "conclusion": "failure", "created_at": "2026-09-25T10:00:00Z", "head_sha": "S2", "pr": 245,
         "jobs": [job(21, "failure", "2026-09-25T10:00:05Z", "2026-09-25T10:00:09Z", 0, ann=[bill])]},
        {"id": 3, "conclusion": "cancelled", "created_at": "2026-09-26T10:00:00Z", "head_sha": "S3", "pr": 246,
         "jobs": [job(31, "cancelled", "2026-09-26T10:00:01Z", "2026-09-26T10:00:03Z", 2, ann=[conc])]},
        {"id": 4, "conclusion": "cancelled", "created_at": "2026-09-26T10:01:00Z", "head_sha": "S3", "pr": 246,
         "jobs": []},
        {"id": 5, "conclusion": "success", "created_at": "2026-10-06T10:00:00Z", "head_sha": "S5", "pr": 300,
         "jobs": [job(51, "success", "2026-10-06T10:00:05Z", "2026-10-06T10:00:33Z", 9)]},
        {"id": 6, "conclusion": "failure", "created_at": "2026-09-24T16:47:41Z", "head_sha": "S6", "pr": 245,
         "jobs": [job(61, "failure", "2026-09-24T16:47:46Z", "2026-09-24T16:48:18Z", 7, fails=[
             "FAIL: Latest Dependabot same-command run is not a successful exact current-PR execution."])]},
    ]

    def st(sha, state, at, run):
        return {"sha": sha, "context": GB_CTX, "state": state, "created_at": at,
                "target_url": GB_URL + str(run), "description": ""}
    statuses = [st("S5", "pending", "2026-10-06T10:00:10Z", 5), st("S5", "success", "2026-10-06T10:00:34Z", 5),
                st("S6", "pending", "2026-09-24T16:47:52Z", 6), st("S6", "failure", "2026-09-24T16:48:19Z", 6),
                st("S1", "pending", "2026-10-05T09:49:22Z", 1),
                {"sha": "S9", "context": "other", "state": "success", "created_at": "2026-10-06T10:00:00Z",
                 "target_url": "", "description": ""}]
    return {"runs": runs, "statuses": statuses}


class MinutesTests(unittest.TestCase):
    def test_minutes_rounding(self):
        self.assertEqual(gt.mins(8476.6), 141.3)  # round(x, 1); round(x) and int(x) both give 141
        self.assertEqual(gt.mins(8500), 141.7)    # int(x) gives 141, round(x) gives 142
        self.assertEqual(gt.mins(90), 1.5)
        self.assertEqual(gt.mins(0), 0.0)
        self.assertIsNone(gt.mins(None))
        self.assertEqual(gt.iso(T0), "2026-09-21T14:13:20Z")
        self.assertIsNone(gt.iso(None))

    def test_db_opened_read_only_and_immutable(self):
        with tempfile.TemporaryDirectory() as tmp:
            s = checks_store(tmp)
            before = hashlib.sha256(s.db.read_bytes()).hexdigest()
            con = gt.open_ro(s.db)
            self.assertEqual(con.execute("select count(*) from attempts").fetchone()[0], 15)
            with self.assertRaises(sqlite3.OperationalError):
                con.execute("create table zz(x)")
            with self.assertRaises(sqlite3.OperationalError):
                con.execute("insert into attempts(id,task,binding,state) values('z','z','z','z')")
            con.close()
            with s.patched():
                gt.build(s.db, as_of="2026-09-23T21:46:40Z")
            self.assertEqual(hashlib.sha256(s.db.read_bytes()).hexdigest(), before)
            self.assertEqual(sorted(p.name for p in s.ev.glob("attempts.sqlite3*")), ["attempts.sqlite3"])


class CheckTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.s = checks_store(self.tmp.name)
        with self.s.patched():
            self.atts = gt.label_attempts(gt.load_attempts(self.s.db, self.s.ev), AS_OF)
        self.nulls = gt.Nulls()

    def test_loader_observations(self):
        r1 = next(a for a in self.atts if a["id"] == "r1")
        self.assertEqual((r1["n"], r1["task"], r1["state"]), (2, R, "FAILED"))
        self.assertEqual((r1["start"], r1["end"], r1["active_s"]), (T0 + 400, T0 + 8900, 8476.6))
        self.assertEqual(r1["failing"], [ALPHA_X])
        self.assertEqual(sorted(m["name"] for m in r1["modules"]), ["test_alpha", "test_beta"])
        self.assertEqual(next(a for a in self.atts if a["id"] == "r2")["diag"],
                         {"reason": "INTERRUPTED", "exception_type": "KeyboardInterrupt",
                          "errno": None, "phase": "WORKER"})

    def test_check_rows_and_states(self):
        res = gt.check_metrics(self.atts, self.nulls)
        rt, pj = res["by_task"][R], res["by_task"][P]
        self.assertEqual(rt["by_state"], {"PASSED": 3, "FAILED": 4, "INDETERMINATE": 2,
                                          "RUNNING_ORPHAN": 1, "RUNNING_LIVE": 1})
        self.assertEqual(pj["by_state"], {"PASSED": 3, "FAILED": 1})
        row = next(r for r in res["rows"] if r["id"] == "r1")
        self.assertEqual((row["active_min"], row["wall_min"], row["suspended_min"]), (141.3, 141.7, 0.4))
        self.assertEqual(row["start"], "2026-09-21T14:20:00Z")
        orphan = next(r for r in res["rows"] if r["id"] == "r8")
        self.assertEqual(orphan["state"], "RUNNING_ORPHAN")
        self.assertIsNone(orphan["active_min"])
        self.assertIsNone(orphan["wall_min"])
        self.assertEqual(orphan["observed_min"], round(1000 / 60, 1))
        self.assertEqual(rt["passed_active_min"]["n"], 3)
        self.assertEqual(rt["failed_active_min"]["median"], 120.0)
        self.assertEqual(res["totals"]["non_pass_active_min"], round(
            (8476.6 + 744.6 + 424.6 + 7200 + 7200 + 500 + 350) / 60, 1))
        self.assertTrue(any(m["metric"] == "checks.active_min" for m in self.nulls.out()))

    def test_first_pass_and_recertify(self):
        res = gt.check_metrics(self.atts, self.nulls)
        fp = res["first_pass"]
        self.assertEqual((fp[R]["bindings"], fp[R]["first_attempt_passed"]), (5, 1))  # orphan is not a pass
        self.assertAlmostEqual(fp[R]["rate"], 0.2, places=3)
        self.assertEqual((fp[P]["bindings"], fp[P]["first_attempt_passed"]), (3, 2))
        rows = {r["id"]: r for r in res["rows"]}
        self.assertEqual(rows["r1"]["to_next_green_min"], round(10300 / 60, 1))
        self.assertEqual(rows["r8"]["to_next_green_min"], round((73500 - 61000) / 60, 1))
        self.assertIsNone(rows["r11"]["to_next_green_min"])
        self.assertIsNone(rows["r4"]["to_next_green_min"])
        rc = res["time_to_recertify"][R]
        self.assertEqual((rc["events"], rc["open"]), (7, 1))

    def test_failed_runs_first_failure_and_avoidable_tail(self):
        res = gt.failure_metrics(self.atts, self.nulls)
        runs = {r["id"]: r for r in res["avoidable_tail"]["runs"]}
        self.assertEqual((runs["r1"]["first_failure_min"], runs["r1"]["avoidable_tail_min"]), (41.0, 100.3))
        self.assertEqual((runs["r6"]["first_failure_min"], runs["r6"]["avoidable_tail_min"]), (30.0, 90.0))
        self.assertIsNone(runs["r5"]["first_failure_min"])   # viewer witness only
        self.assertIsNone(runs["r11"]["first_failure_min"])  # no per-module report
        self.assertEqual(res["avoidable_tail"]["total_min"], 190.3)
        reasons = {m["reason"] for m in self.nulls.out() if m["metric"] == "failures.first_failure_min"}
        self.assertTrue(any("viewer" in r for r in reasons) and any("per-module" in r for r in reasons))

    def test_signatures_and_recurrence(self):
        res = gt.failure_metrics(self.atts, self.nulls)
        ind = res["indeterminate"]
        self.assertEqual([(i["signature"], i["count"]) for i in ind],
                         [("INTERRUPTED|KeyboardInterrupt|WORKER", 2)])
        self.assertEqual(ind[0]["active_min"], round((744.6 + 424.6) / 60, 1))
        self.assertEqual(res["orphans"]["count"], 1)
        rec = res["recurrence"]
        self.assertEqual(rec["by_module"]["test_alpha"], 2)
        self.assertEqual(rec["by_module"]["test_gamma"], 1)
        self.assertEqual(rec["by_test"], [{"test": ALPHA_X, "failed_attempts": 2}])
        self.assertEqual(rec["viewer_witness_failed"], 1)
        self.assertIn(("INDETERMINATE", "INTERRUPTED|KeyboardInterrupt|WORKER", 2),
                      [(x["kind"], x["signature"], x["count"]) for x in rec["same_signature"]])
        sigs = {x["signature"] for x in res["failed_signatures"]}
        self.assertTrue({"test_alpha", "viewer_witness", "test_alpha+test_gamma", "unattributed"} <= sigs)


class ModuleTests(unittest.TestCase):
    def test_modules_and_slow_tests(self):
        with tempfile.TemporaryDirectory() as tmp:
            s = modules_store(tmp)
            with s.patched():
                atts = gt.label_attempts(gt.load_attempts(s.db, s.ev), AS_OF)
        res = gt.module_metrics(atts)
        mods = res["modules"]
        self.assertEqual([m["module"] for m in mods], ["test_beta", "test_alpha"])
        self.assertEqual((mods[0]["runs"], mods[0]["median_min"], mods[0]["max_min"]), (2, 60.0, 70.0))
        self.assertEqual((mods[1]["median_min"], mods[1]["share_pct"]), (12.0, 16.7))
        self.assertEqual(mods[0]["share_pct"], 83.3)
        slow = res["slow_tests"]
        self.assertEqual([t["test"] for t in slow],
                         [BETA_SLOW, "scripts.masterpiece.test_beta.B.test_edge"])  # 60.0 counts, 59.9 does not
        self.assertEqual((slow[0]["runs"], slow[0]["median_min"], slow[0]["max_min"]), (2, 2.5, 3.0))
        self.assertEqual(slow[1]["median_min"], 1.0)
        sm = res["slow_summary"]
        self.assertEqual((sm["attempt"], sm["tests"], sm["slow_tests"], sm["slow_share_pct"], sm["under_1s"]),
                         ("m2", 4, 2, 79.9, 1))


class RecordTests(unittest.TestCase):
    def test_outcomes_and_identical_test_sets(self):
        with tempfile.TemporaryDirectory() as tmp:
            s = Store(tmp)
            plan = [("d1", "GRAPH-DASHBOARD", {}, {"C1": ["a", "b"], "C2": ["c"]}),
                    ("d2", "GRAPH-DASHBOARD", {}, {"C1": ["b", "a"], "C2": ["c"]}),
                    ("d3", "GRAPH-DASHBOARD", {}, {"C1": ["a"]}),
                    ("c1", "GRAPH-COMPLETION", None, {"C1": ["a"]}),
                    ("tp", "GRAPH-TOOL-PARITY", {"findings": ["f"]}, {"C1": ["a"]}),
                    ("ad", "GRAPH-ADMISSION", {"limits": ["l"]}, {"C1": ["a"]})]
            for rid, task, resp, tests in plan:
                s.record("graph_completion", rid, task, B1, "p", "r", resp, tests)
            s.record("graph_bootstrap", "t1", "GRAPH-TASKS", B1, "p", "r", {})
            recs = gt.load_records(s.db)
        res = gt.record_metrics(recs, gt.Nulls())
        self.assertEqual(res["total"], 7)
        self.assertEqual(res["by_outcome"], {"ACCEPTED": 4, "NOT_RECORDED": 1,
                                             "REJECTED_FINDING": 1, "REJECTED_LIMITATION": 1})
        self.assertEqual(res["not_accepted"], 3)
        ident = res["identical_test_sets"]
        self.assertEqual((ident["consecutive_pairs"], ident["identical"], ident["share"]), (2, 1, 0.5))
        self.assertEqual(ident["by_task"], {"GRAPH-DASHBOARD": {"pairs": 2, "identical": 1}})


class CycleTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.s = cycles_store(self.tmp.name)
        with self.s.patched():
            self.atts = gt.label_attempts(gt.load_attempts(self.s.db, self.s.ev), AS_OF)
            self.rounds = gt.load_rounds(self.s.ev)
        self.recs = gt.load_records(self.s.db)
        self.nulls = gt.Nulls()
        self.res = gt.round_metrics(self.rounds, self.atts, self.recs, self.nulls)

    def test_round_loader_handles_three_request_shapes(self):
        r3 = next(r for r in self.rounds if r["name"] == "r3")
        shapes = {q["file"]: q["malformed"] for q in r3["requests"]}
        self.assertEqual(shapes, {"bootstrap-GRAPH-TASKS": False, "completion-GRAPH-TOOL-PARITY": False,
                                  "completion-GRAPH-AGENT-LAUNCH": True})
        r2 = next(r for r in self.rounds if r["name"] == "r2")
        self.assertEqual(next(q for q in r2["requests"] if q["file"] == "completion-GRAPH-DASHBOARD")["id"], "d1")

    def test_pair_renewal_and_critical_path(self):
        rd = {r["round"]: r for r in self.res["rounds"]}
        r2 = rd["r2"]
        self.assertEqual(r2["binding"], "b1000000")
        self.assertEqual(r2["pair_wall_to_first_green_min"], round(8530 / 60, 1))
        self.assertEqual(r2["renewal_wall_min"], 75.0)
        self.assertEqual(r2["critical_path_min"], 225.0)
        self.assertEqual(r2["outcome"], "NOT_ACCEPTED")
        tasks = {x["file"]: x for x in r2["records"]}
        d1 = tasks["completion-GRAPH-DASHBOARD"]
        self.assertEqual((d1["prepare_min"], d1["review_wait_min"], d1["record_min"]), (10.0, 25.0, 10.0))
        self.assertEqual(r2["cli_min"], round((120 + 300 + 600 + 600 + 300 + 300) / 60, 1))
        self.assertEqual(r2["wait_min"], round(75.0 - r2["cli_min"], 1))
        self.assertEqual(rd["r3"]["critical_path_min"], round(12100 / 60, 1))
        self.assertEqual(rd["r3"]["refused_prepares"], 1)
        self.assertEqual(rd["r4"]["outcome"], "ACCEPT")
        self.assertEqual(rd["r4"]["critical_path_min"], round(10180 / 60, 1))

    def test_rejections_voided_minutes_and_recertify(self):
        rej = {x["id"]: x for x in self.res["rejections"]}
        self.assertEqual(sorted(rej), ["c0", "d1", "tp2"])
        d1 = rej["d1"]  # redone at the same binding: only its own effort is voided
        self.assertEqual((d1["kind"], d1["stale"], d1["voided_min"], d1["time_to_recertify_min"]),
                         ("REJECTED_LIMITATION", False, 45.0, 15.0))
        tp = rej["tp2"]  # no accepted successor at the binding: the binding is stale
        self.assertEqual((tp["kind"], tp["stale"], tp["round"]), ("REJECTED_FINDING", True, "r3"))
        self.assertEqual(tp["voided_min"], round(12100 / 60, 1))
        self.assertEqual(tp["time_to_rejection_min"], tp["voided_min"])
        self.assertEqual(tp["time_to_recertify_min"], round((50180 - 32100) / 60, 1))
        c0 = rej["c0"]
        self.assertEqual((c0["kind"], c0["round"], c0["voided_min"]), ("NOT_RECORDED", None, None))
        sm = self.res["summary"]
        self.assertEqual(sm["review_rejections"], 3)
        self.assertEqual(sm["voided_min_total"], round(45.0 + 12100 / 60, 1))

    def test_summary_cycles_and_null_registry(self):
        sm = self.res["summary"]
        self.assertEqual((sm["rounds"], sm["clean_rounds"]), (3, 1))
        self.assertEqual(sm["critical_path_min"]["median"], round(12100 / 60, 1))
        self.assertEqual(sm["clean_critical_path_min"]["median"], round(10180 / 60, 1))
        self.assertEqual(sm["bindings_without_round"], [])
        fp = self.res["first_pass_certification"]
        self.assertEqual((fp["bindings"], fp["clean"]), (3, 1))  # only B3 had every record accepted first time
        # a binding with records but no retained round dir is a null, with a reason, not a zero
        self.s.record("graph_bootstrap", "tx", "GRAPH-TASKS", B4, "cp1", "cr1", {})
        nulls = gt.Nulls()
        res = gt.round_metrics(self.rounds, self.atts, gt.load_records(self.s.db), nulls)
        self.assertEqual(res["summary"]["bindings_without_round"], ["b4000000"])
        miss = [m for m in nulls.out() if m["metric"] == "rounds.renewal_timestamps"]
        self.assertTrue(miss and miss[0]["reason"].startswith("not captured") and miss[0]["items"] == ["b4000000"])


class RetainedRequestTests(unittest.TestCase):
    """A request prepared and never recorded stays on disk as `<stem>.request.<tag>.json`, or under
    `superseded/`. It is a command that ran (prepare time, not waiting) and it is not a record of the round."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        s = self.s = cycles_store(self.tmp.name)
        r = T0 + 50000  # r4 starts here: TASKS prepare r..r+60, record r+120..r+180
        s.record("graph_completion", "x1", "GRAPH-COMPLETION", B3, "cp3", "cr3", None)
        s.record("graph_completion", "x2", "GRAPH-ADMISSION", B3, "cp3", "cr3", None)
        s.record("graph_completion", "c1", "GRAPH-COMPLETION", B3, "cp3", "cr3", {})  # x1 redone and accepted
        s.round_file("r4", "completion-GRAPH-COMPLETION", req("c1", "GRAPH-COMPLETION", B3, 3),
                     (r + 1200, r + 1800), (r + 2400, r + 2700))
        s.kept_request("r4", "superseded/completion-GRAPH-COMPLETION.request.x1.json",
                       req("x1", "GRAPH-COMPLETION", B3, 3), (r + 200, r + 800))
        s.kept_request("r4", "completion-GRAPH-ADMISSION.request.try1.json",
                       req("x2", "GRAPH-ADMISSION", B3, 3, True), (r + 900, r + 1200))
        with s.patched():
            self.atts = gt.label_attempts(gt.load_attempts(s.db, s.ev), AS_OF)
            self.rounds = gt.load_rounds(s.ev)
        self.nulls = gt.Nulls()
        self.res = gt.round_metrics(self.rounds, self.atts, gt.load_records(s.db), self.nulls)

    def test_loader_keeps_renamed_requests_and_marks_them(self):
        r4 = next(r for r in self.rounds if r["name"] == "r4")
        self.assertEqual({q["file"]: (q["id"], q["extra"], q["malformed"]) for q in r4["requests"]}, {
            "bootstrap-GRAPH-TASKS": ("t3", False, False),
            "completion-GRAPH-COMPLETION": ("c1", False, False),
            "completion-GRAPH-COMPLETION.x1": ("x1", True, False),
            "completion-GRAPH-ADMISSION.try1": ("x2", True, False)})
        for rd in self.rounds:  # the three other rounds hold only ordinary requests
            if rd["name"] != "r4":
                self.assertFalse(any(q["extra"] for q in rd["requests"]))

    def test_abandoned_prepares_are_command_time_and_leave_the_round_outcome_alone(self):
        r4 = next(r for r in self.res["rounds"] if r["round"] == "r4")
        self.assertEqual(r4["renewal_wall_min"], 45.0)
        self.assertEqual(r4["cli_min"], 32.0)   # TASKS 2 + c1 15 + abandoned prepares 10 and 5, in minutes
        self.assertEqual(r4["wait_min"], 13.0)  # 45 - 32; the abandoned prepares are not waiting
        self.assertEqual(r4["outcome"], "ACCEPT")
        self.assertEqual({x["file"] for x in r4["records"]}, {"bootstrap-GRAPH-TASKS", "completion-GRAPH-COMPLETION"})
        self.assertEqual([(x["file"], x["id"], x["outcome"], x["prepare_min"]) for x in r4["abandoned_prepares"]], [
            ("completion-GRAPH-COMPLETION.x1", "x1", "NOT_RECORDED", 10.0),
            ("completion-GRAPH-ADMISSION.try1", "x2", "NOT_RECORDED", 5.0)])
        self.assertEqual(r4["refused_prepares"], 0)

    def test_unrecorded_requests_void_their_own_prepare_only(self):
        rej = {x["id"]: x for x in self.res["rejections"]}
        x1, x2 = rej["x1"], rej["x2"]
        self.assertEqual((x1["kind"], x1["round"], x1["stale"], x1["time_to_rejection_min"], x1["voided_min"]),
                         ("NOT_RECORDED", "r4", False, None, 10.0))
        self.assertIn("prepare only", x1["voided_basis"])
        self.assertEqual(x1["time_to_recertify_min"], round((2700 - 800) / 60, 1))  # to the redo's record
        self.assertEqual((x2["round"], x2["voided_min"], x2["time_to_recertify_min"]), ("r4", 5.0, None))
        self.assertTrue(x2["stale"])  # no accepted ADMISSION followed at this binding
        sm = self.res["summary"]
        self.assertEqual(sm["voided_min_total"], round(45.0 + 12100 / 60 + 10.0 + 5.0, 1))
        self.assertEqual(sm["review_rejections"], 5)
        missing = [m["items"] for m in self.nulls.out() if m["metric"] == "rejections.voided_min"]
        self.assertEqual(missing, [["c0"]])  # only the record with no kept request file at all

    def test_a_kept_request_of_an_older_binding_does_not_pick_the_round_binding(self):
        r = T0 + 50000
        self.s.record("graph_completion", "x3", "GRAPH-EXECUTION", B2, "cp2", "cr2", None)
        self.s.kept_request("r4", "superseded/completion-GRAPH-EXECUTION.request.x3.json",
                            req("x3", "GRAPH-EXECUTION", B2, 2), (r + 100, r + 400))
        with self.s.patched():
            rounds = gt.load_rounds(self.s.ev)
        res = gt.round_metrics(rounds, self.atts, gt.load_records(self.s.db), gt.Nulls())
        r4 = next(x for x in res["rounds"] if x["round"] == "r4")
        self.assertEqual((r4["binding"], r4["critical_path_min"]), ("b3000000", round(12700 / 60, 1)))
        self.assertEqual(len(r4["abandoned_prepares"]), 3)

    def test_a_round_holding_only_kept_requests_has_no_recorded_request_to_accept(self):
        self.s.record("graph_completion", "x4", "GRAPH-COMPLETION", B3, "cp3", "cr3", None)
        self.s.kept_request("r5", "completion-GRAPH-COMPLETION.request.old.json",
                            req("x4", "GRAPH-COMPLETION", B3, 3), (T0 + 60000, T0 + 60300))
        with self.s.patched():
            rounds = gt.load_rounds(self.s.ev)
        res = gt.round_metrics(rounds, self.atts, gt.load_records(self.s.db), gt.Nulls())
        r5 = next(x for x in res["rounds"] if x["round"] == "r5")
        self.assertEqual((r5["outcome"], r5["records"], len(r5["abandoned_prepares"])), ("NOT_ACCEPTED", [], 1))
        self.assertEqual((r5["renewal_wall_min"], r5["cli_min"]), (None, 5.0))


class GraphATests(unittest.TestCase):
    def test_graph_a_never_run_is_not_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            res = gt.graph_a_metrics(tmp)
        self.assertEqual(res["status"], "never_run")
        self.assertIsNone(res["rounds"])
        self.assertIn("state.json", res["reason"])

    def test_graph_a_parses_rounds_nodes_attempts(self):
        def node(status, s, e, timed_out=False, attempts=1):
            return {"status": status, "startedAt": s, "endedAt": e, "timedOut": timed_out, "exitCode": 0,
                    "attempts": [{"attempt": i + 1, "startedAt": s, "endedAt": e, "timedOut": timed_out}
                                 for i in range(attempts)]}
        state = {"version": 1, "currentRound": 1, "consecutiveZeroRounds": 0, "zeroStreakFingerprint": None,
                 "rounds": {"1": {"number": 1, "scopes": ["backend"], "startedAt": "2026-10-01T00:00:00Z",
                                  "endedAt": "2026-10-01T02:00:00Z", "outcome": "INDETERMINATE",
                                  "confirmedFindings": None,
                                  "nodes": {"detect:backend": node("SUCCEEDED", "2026-10-01T00:00:10Z",
                                                                   "2026-10-01T00:30:10Z", attempts=2),
                                            "gate:local": node("FAILED", "2026-10-01T01:00:00Z",
                                                               "2026-10-01T01:45:00Z", True)}}}}
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / ".loop-graph" / "round-1").mkdir(parents=True)
            (Path(tmp) / ".loop-graph" / "state.json").write_text(json.dumps(state))
            res = gt.graph_a_metrics(tmp)
        self.assertEqual(res["status"], "ran")
        rd = res["rounds"][0]
        self.assertEqual((rd["round"], rd["outcome"], rd["wall_min"]), (1, "INDETERMINATE", 120.0))
        self.assertEqual((rd["timed_out_nodes"], rd["retries"]), (1, 1))
        nodes = {n["id"]: n for n in rd["nodes"]}
        self.assertEqual((nodes["detect:backend"]["wall_min"], nodes["gate:local"]["wall_min"]), (30.0, 45.0))
        self.assertEqual(res["summary"]["by_outcome"], {"INDETERMINATE": 1})


class GraphBTests(unittest.TestCase):
    def test_graph_b_metrics(self):
        res = gt.graph_b_metrics(graph_b_fixture(), gt.Nulls())
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["runs"], 6)
        self.assertEqual(res["by_conclusion"], {"cancelled": 2, "failure": 3, "success": 1})
        self.assertEqual((res["pass"], res["fail"]), (1, 3))
        self.assertEqual(res["categories"], {
            "billing_or_spend_limit": 1, "cancelled_by_concurrency": 1, "cancelled_unannotated": 1,
            "dependabot_same_command_not_success": 1, "stale_pr_identity": 1, "success": 1})
        self.assertEqual(res["heads"], {"failure": 1, "no_status": 2, "pending_only": 1, "success": 1})
        tts = res["time_to_status_s"]
        self.assertEqual((tts["pending"]["n"], tts["pending"]["median"]), (3, 10.0))
        self.assertEqual((tts["final"]["n"], tts["final"]["median"]), (2, 36.0))
        self.assertEqual(res["first_pass"]["heads"], {"heads": 5, "success": 1, "rate": 0.2})
        self.assertEqual(res["first_pass"]["prs"], {"prs": 4, "first_run_success": 1, "rate": 0.25})

    def test_graph_b_never_recertified_is_null_with_reason(self):
        data = graph_b_fixture()
        data["runs"] = [r for r in data["runs"] if r["conclusion"] != "success"]
        nulls = gt.Nulls()
        res = gt.graph_b_metrics(data, nulls)
        self.assertEqual((res["pass"], res["fail"]), (0, 3))
        self.assertIsNone(res["time_to_recertify_s"])
        self.assertTrue(any(m["metric"] == "graph_b.time_to_recertify_s" and "never" in m["reason"]
                            for m in nulls.out()))
        self.assertEqual(gt.graph_b_metrics(None, gt.Nulls())["status"], "not_provided")

    def test_fetch_is_get_only_and_drops_personal_data(self):
        raw_run = {"id": 7, "event": "pull_request_target", "status": "completed", "conclusion": "failure",
                   "created_at": "2026-10-05T09:49:12Z", "run_started_at": "2026-10-05T09:49:12Z",
                   "head_sha": "S7", "pull_requests": [{"number": 274}],
                   "actor": {"login": "someone"}, "head_commit": {"author": {"email": "e@example.org"}}}
        raw_job = {"id": 71, "conclusion": "failure", "started_at": "2026-10-05T09:49:17Z",
                   "completed_at": "2026-10-05T09:49:46Z", "steps": [{"name": "a"}, {"name": "b"}]}
        calls = []

        def fake(argv, **kw):
            calls.append(list(argv))
            path = argv[2]
            if "/logs" in path:
                return types.SimpleNamespace(stdout="noise\nFAIL: Event pull-request identity is stale\nmore\n")
            body = ({"total_count": 1, "workflow_runs": [raw_run]} if "/actions/workflows/" in path else
                    {"jobs": [raw_job]} if "/jobs" in path else
                    [{"message": "Process completed with exit code 1."}] if "/annotations" in path else
                    [{"context": GB_CTX, "state": "failure", "created_at": "2026-10-05T09:49:50Z",
                      "target_url": GB_URL + "7", "description": "rejected", "creator": {"login": "bot"}}])
            return types.SimpleNamespace(stdout=json.dumps(body))
        data = gt.fetch_graph_b("o/r", run=fake)
        self.assertTrue(calls)
        for argv in calls:
            self.assertEqual(argv[:2], ["gh", "api"])
            self.assertEqual(len(argv), 3)  # a bare path: no -X/--method/-f/-F/--input flags
            self.assertFalse(argv[2].startswith("-"))
        blob = json.dumps(data)
        for private in ("someone", "e@example.org", "creator", "bot"):
            self.assertNotIn(private, blob)
        run = data["runs"][0]
        self.assertEqual((run["id"], run["pr"], run["head_sha"]), (7, 274, "S7"))
        self.assertEqual(run["jobs"][0]["fail_lines"], ["FAIL: Event pull-request identity is stale"])
        self.assertEqual((run["jobs"][0]["steps"], run["jobs"][0]["annotations"]),
                         (2, ["Process completed with exit code 1."]))
        self.assertEqual(data["statuses"][0]["sha"], "S7")

    def test_fetch_survives_missing_logs(self):
        def fake(argv, **kw):
            path = argv[2]
            if "/logs" in path:
                raise subprocess.CalledProcessError(1, argv)
            body = ({"total_count": 1, "workflow_runs": [{"id": 8, "conclusion": "failure", "created_at": "2026-10-05T09:49:12Z",
                                                          "head_sha": "S8", "pull_requests": []}]}
                    if "/actions/workflows/" in path else
                    {"jobs": [{"id": 81, "conclusion": "failure", "steps": [{"n": 1}]}]} if "/jobs" in path else [])
            return types.SimpleNamespace(stdout=json.dumps(body))
        data = gt.fetch_graph_b("o/r", run=fake)
        self.assertIsNone(data["runs"][0]["jobs"][0]["fail_lines"])
        res = gt.graph_b_metrics(data, gt.Nulls())
        self.assertEqual(res["categories"], {"validator_failure_log_not_provided": 1})


class BuildTests(unittest.TestCase):
    def build_cycles(self, **kw):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        s = cycles_store(tmp.name)
        with s.patched():
            return s, gt.build(s.db, repo=tmp.name, as_of="2026-09-23T21:46:40Z", **kw)

    def test_report_shape_and_headline_numbers(self):
        s, rep = self.build_cycles(graph_b=graph_b_fixture())
        self.assertEqual(rep["schema_version"], 1)
        self.assertEqual((rep["as_of"], rep["as_of_source"]), ("2026-09-23T21:46:40Z", "argument"))
        self.assertEqual(rep["graph_a"]["status"], "never_run")
        ga_null = next(m for m in rep["null_metrics"] if m["metric"] == "graph_a.rounds")
        self.assertTrue(ga_null["reason"].startswith("no run record"))  # absence of a record, not proof of no run
        self.assertEqual(rep["graph_b"]["status"], "ok")
        self.assertEqual(rep["cycles"]["rounds"], 3)
        self.assertTrue({"checks", "failures", "modules", "records", "rounds", "waste", "definitions",
                         "null_metrics", "owner_figures_min"} <= set(rep))
        self.assertEqual([w["minutes"] for w in rep["waste"]], sorted((w["minutes"] for w in rep["waste"]), reverse=True))
        md = gt.render_md(rep)
        self.assertIn("never_run", md)
        self.assertIn("| r2 |", md)
        self.assertIn("## Not captured", md)

    def test_default_as_of_is_latest_input_timestamp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        s = cycles_store(tmp.name)
        with s.patched():
            rep = gt.build(s.db, repo=tmp.name)
        self.assertEqual(rep["as_of_source"], "max_input_timestamp")
        self.assertEqual(rep["as_of"], gt.iso(T0 + 50000 + 180))

    def test_output_is_deterministic_and_never_reads_the_clock(self):
        _, a = self.build_cycles()
        _, b = self.build_cycles()
        self.assertEqual(a["schema_version"], 1)  # an empty report must not pass as "deterministic"
        self.assertEqual([r["round"] for r in a["rounds"]], ["r2", "r3", "r4"])
        dump = lambda x: json.dumps(x, sort_keys=True, indent=2)
        self.assertEqual(dump(a), dump(b))
        self.assertEqual(gt.render_md(a), gt.render_md(b))
        src = Path(gt.__file__).read_text()
        for banned in ("datetime.now", "utcnow", "time.time(", ".today(", "time.monotonic"):
            self.assertNotIn(banned, src)

    def test_cli_writes_sorted_json_and_markdown_and_refuses_loop_graph(self):
        with tempfile.TemporaryDirectory() as tmp:
            s = cycles_store(tmp)
            out = Path(tmp) / "out"
            out.mkdir()
            argv = ["--attempts-db", str(s.db), "--repo", tmp, "--as-of", "2026-09-23T21:46:40Z"]
            with s.patched():
                self.assertEqual(gt.main(argv + ["--out-json", str(out / "a.json"), "--out-md", str(out / "a.md")]), 0)
                gt.main(argv + ["--out-json", str(out / "b.json"), "--out-md", str(out / "b.md")])
                with self.assertRaises(SystemExit):
                    gt.main(argv + ["--out-json", str(Path(tmp) / ".loop-graph" / "x.json"),
                                    "--out-md", str(out / "c.md")])
            self.assertEqual((out / "a.json").read_bytes(), (out / "b.json").read_bytes())
            self.assertEqual((out / "a.md").read_bytes(), (out / "b.md").read_bytes())
            text = (out / "a.json").read_text()
            data = json.loads(text)
            self.assertEqual(text, json.dumps(data, sort_keys=True, indent=2) + "\n")
            self.assertEqual(data["schema_version"], 1)
            self.assertFalse((Path(tmp) / ".loop-graph").exists())


if __name__ == "__main__":
    unittest.main()
