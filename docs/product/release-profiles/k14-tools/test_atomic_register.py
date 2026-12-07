"""Unit tests for atomic_register.py.

Run: python3 -B -m unittest docs/product/release-profiles/k14-tools/test_atomic_register.py

Each rule has a fixture that must fail it and a clean fixture that must not. The mutation
tests replace one rule by a function that never fires and assert that the detection
assertion then goes red (i.e. the failing-fixture test is sensitive to that rule).
"""
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest import mock

_spec = importlib.util.spec_from_file_location(
    "atomic_register", Path(__file__).resolve().parent / "atomic_register.py")
ar = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ar)

GOOD = "A replayed provisioning request leaves exactly one tenant with no orphan topology"
PROFILE = """### A. Proposed ENABLED (2)

| # | Row | Outcome |
| --- | --- | --- |
| 1 | `BP-ONE-001` | one |

### B. OWNER-DECISION candidates (1)

| Rows | Packet |
| --- | --- |
| `BP-TWO-001` | x |

### C. Disabled in this profile (1)

`BP-THREE-001`.

### Control prerequisites referenced, never enabled

`BP-CTRL-001`

## 4. Surface

`BP-LATER-001`
"""
MATRIX = ('| 1 | BP-ONE-001 (:30) | none | `apps/portal/e2e/x.spec.ts:5` "title one" | COVERED | |\n'
          '| 2 | BP-TWO-001 (:31) | none | NONE | NONE | |\n')


def row(**kw):
    base = {"requirement_id": "BP-ONE-001", "ac_id": "BP-ONE-AC-001", "outcome": GOOD, "evidence": None}
    base.update(kw)
    return base


def ctx(rows=(), root=Path("/nonexistent")):
    seen = {}
    for r in rows:
        k = (r["requirement_id"], r["ac_id"])
        seen[k] = seen.get(k, 0) + 1
    return {"seen": seen, "root": root}


def fails(r, rule, rows=None, root=Path("/nonexistent")):
    return rule in ar.failures(r, ctx(rows if rows is not None else [r], root))


def inputs(ac_text=GOOD, ac_id="BP-ONE-AC-001", rid="BP-ONE-001"):
    rec = {"rows": [{"id": rid, "reconciled_verdict": "ACCEPT"}], "controls": []}
    review = {"ac_fit_list_a": [{"requirement_id": rid, "ac_id": ac_id, "text": ac_text,
                                  "fit": "FIT", "own": True}], "ac_fit_controls": []}
    return rec, review


class RuleFixtures(unittest.TestCase):
    def test_clean_row_passes_every_rule(self):
        self.assertEqual(ar.failures(row(), ctx([row()])), [])

    def test_no_id(self):
        self.assertTrue(fails(row(ac_id=None), "AC-NO-ID"))
        self.assertTrue(fails(row(requirement_id=""), "AC-NO-ID"))
        self.assertFalse(fails(row(), "AC-NO-ID"))

    def test_family_id(self):
        self.assertTrue(fails(row(requirement_id="BP-RELEASE-*"), "AC-FAMILY-ID"))
        self.assertTrue(fails(row(requirement_id="BP-ONE"), "AC-FAMILY-ID"))
        self.assertTrue(fails(row(ac_id="BP-ONE-AC-*"), "AC-FAMILY-ID"))
        self.assertTrue(fails(row(ac_id="BP-ONE-001"), "AC-FAMILY-ID"))
        self.assertFalse(fails(row(), "AC-FAMILY-ID"))

    def test_empty_outcome(self):
        self.assertTrue(fails(row(outcome="Does it"), "AC-EMPTY-OUTCOME"))
        self.assertFalse(fails(row(), "AC-EMPTY-OUTCOME"))

    def test_multi_must(self):
        o = "The system MUST reject a replay and the caller must see the same outcome"
        self.assertTrue(fails(row(outcome=o), "AC-MULTI-MUST"))
        self.assertFalse(fails(row(outcome="The system MUST reject a replayed request here"), "AC-MULTI-MUST"))

    def test_needs_review_flag(self):
        for o in ("A replay creates no duplicate row; recovery returns the same outcome",
                  "A replay creates no duplicate row. Recovery returns the same outcome",
                  "A replay creates no duplicate row and then returns the same outcome",
                  "A replay creates no duplicate row and returns the same outcome",
                  "A replay creates no duplicate row as well as the audit entry"):
            r = row(outcome=o)
            self.assertIn("NEEDS-ATOMICITY-REVIEW", ar.review_flags(r, ctx([r])), o)
            self.assertEqual(ar.failures(r, ctx([r])), [], "a flag is not a failure: " + o)
        self.assertEqual(ar.review_flags(row(), ctx([row()])), [])
        lst = row(outcome="Replayed, lost-response, and swapped cases create one row")
        self.assertEqual(ar.review_flags(lst, ctx([lst])), [])

    def test_duplicate_row(self):
        a = row()
        self.assertTrue(fails(a, "AC-DUPLICATE-ROW", rows=[a, dict(a)]))
        self.assertFalse(fails(a, "AC-DUPLICATE-ROW", rows=[a]))

    def test_evidence_unverified(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "x.spec.ts"
            f.write_text("test('title one', ...)")
            ev = {"test_file": "x.spec.ts", "title": "title one"}
            self.assertFalse(fails(row(evidence=ev), "AC-EVIDENCE-UNVERIFIED", root=Path(d)))
            self.assertTrue(fails(row(evidence=dict(ev, title="other")), "AC-EVIDENCE-UNVERIFIED", root=Path(d)))
            self.assertTrue(fails(row(evidence=dict(ev, test_file="gone.ts")), "AC-EVIDENCE-UNVERIFIED", root=Path(d)))


class Derivation(unittest.TestCase):
    def test_activation_sections(self):
        m = ar.activation_map(PROFILE)
        self.assertEqual(m, {"BP-ONE-001": "PROPOSED_ENABLED",
                             "BP-TWO-001": "OWNER_DECISION_DISABLED_UNLESS_ENABLED",
                             "BP-THREE-001": "DISABLED",
                             "BP-CTRL-001": "CONTROL_PREREQUISITE_NEVER_ENABLED"})

    def test_evidence_only_for_covered(self):
        self.assertEqual(ar.evidence_map(MATRIX),
                         {"BP-ONE-001": {"test_file": "apps/portal/e2e/x.spec.ts", "line": 5,
                                         "title": "title one", "scope": "REQUIREMENT_LEVEL_NOT_PER_AC"}})

    def test_requirement_without_ac_is_one_failing_row(self):
        rec, review = inputs()
        review["ac_fit_list_a"] = []
        reg = ar.derive(rec, review, PROFILE, MATRIX)
        self.assertEqual(len(reg["rows"]), 1)
        self.assertIn("AC-NO-ID", reg["rows"][0]["rule_failures"])

    def test_register_is_sorted_deterministic_and_draft(self):
        rec, review = inputs()
        rec["rows"].insert(0, {"id": "BP-TWO-001", "reconciled_verdict": "ACCEPT"})
        review["ac_fit_list_a"].append({"requirement_id": "BP-TWO-001", "ac_id": "BP-TWO-AC-001",
                                        "text": GOOD, "fit": "FIT", "own": True})
        a = ar.render(ar.derive(rec, review, PROFILE, MATRIX, root=Path("/nonexistent")))
        b = ar.render(ar.derive(rec, review, PROFILE, MATRIX, root=Path("/nonexistent")))
        self.assertEqual(a, b)
        reg = ar.derive(rec, review, PROFILE, MATRIX)
        self.assertEqual([r["requirement_id"] for r in reg["rows"]], ["BP-ONE-001", "BP-TWO-001"])
        self.assertEqual(reg["status"], "DRAFT, unapproved")
        self.assertEqual(reg["approves"], [])
        self.assertTrue(reg["owner_signature"].startswith("NOT SIGNED"))

    def test_owner_prefix_stripped(self):
        rec, review = inputs(ac_text="BP-ONE-AC-001 (owner BP-ONE-001): " + GOOD)
        self.assertEqual(ar.derive(rec, review, PROFILE, MATRIX)["rows"][0]["outcome"], GOOD)


class Check(unittest.TestCase):
    def reg(self, text=GOOD):
        rec, review = inputs(ac_text=text)
        return ar.derive(rec, review, PROFILE, "", root=Path("/nonexistent"))

    def test_fresh_clean_register_passes(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            reg = self.reg()
            out.write_text(ar.render(reg))
            self.assertEqual(ar.check(reg, out)[0], 0)

    def test_stale_register_fails(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            out.write_text(ar.render(self.reg()))
            code, msgs = ar.check(self.reg(GOOD + " and nothing leaks"), out)
            self.assertEqual(code, 1)
            self.assertIn("STALE", msgs[0])

    def test_missing_register_fails(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(ar.check(self.reg(), Path(d) / "none.json")[0], 1)

    def test_flagged_row_is_counted_listed_and_does_not_fail(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            reg = self.reg("A replay creates no duplicate row; recovery returns the same outcome")
            out.write_text(ar.render(reg))
            self.assertEqual(reg["counts"]["flagged_for_review"], 1)
            self.assertEqual(reg["counts"]["rows_failing_a_rule"], 0)
            self.assertEqual(reg["rows"][0]["review_flags"], ["NEEDS-ATOMICITY-REVIEW"])
            self.assertEqual(ar.check(reg, out)[0], 0)

    def test_hard_failure_fails_even_when_fresh(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            reg = self.reg("It MUST reject a replay and it must log the replay too")
            out.write_text(ar.render(reg))
            code, msgs = ar.check(reg, out)
            self.assertEqual(code, 1)
            self.assertIn("AC-MULTI-MUST", msgs[0])


class DirectBehaviours(unittest.TestCase):
    """Behaviours asserted on a small fixture register through derive/check/main."""

    MULTI = "It MUST reject a replay and it must log the replay too"
    FLAGGED = "A replay creates no duplicate row; recovery returns the same outcome"

    def reg(self, text):
        rec, review = inputs(ac_text=text)
        return ar.derive(rec, review, PROFILE, "", root=Path("/nonexistent"))

    def run_main_check(self, reg):
        """Write reg as the on-disk register, run main(['--check']) against it, return its exit code."""
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            out.write_text(ar.render(reg))
            with mock.patch.object(ar, "load_and_derive", lambda: reg), \
                    mock.patch.object(ar, "OUT_PATH", out), \
                    mock.patch("builtins.print"):
                return ar.main(["--check"])

    def test_multi_must_row_is_a_hard_failure(self):
        reg = self.reg(self.MULTI)
        row0 = reg["rows"][0]
        self.assertEqual(row0["rule_failures"], ["AC-MULTI-MUST"])
        self.assertEqual(reg["counts"]["rows_failing_a_rule"], 1)
        self.assertEqual(reg["counts"]["failures_by_rule"]["AC-MULTI-MUST"], 1)

    def test_check_exits_nonzero_on_a_hard_failure(self):
        self.assertEqual(self.run_main_check(self.reg(self.MULTI)), 1)

    def test_check_exits_nonzero_on_each_hard_failure_kind(self):
        for text, kw in ((self.MULTI, {}), ("Does it", {}), (GOOD, {"ac_id": "BP-ONE-001"}),
                         (GOOD, {"ac_id": ""})):
            rec, review = inputs(ac_text=text, **kw)
            reg = ar.derive(rec, review, PROFILE, "", root=Path("/nonexistent"))
            self.assertTrue(reg["rows"][0]["rule_failures"], text)
            self.assertEqual(self.run_main_check(reg), 1, text)

    def test_check_exits_zero_on_clean_register(self):
        self.assertEqual(self.run_main_check(self.reg(GOOD)), 0)

    def test_flagged_only_row_does_not_fail_check(self):
        reg = self.reg(self.FLAGGED)
        self.assertEqual(reg["rows"][0]["rule_failures"], [])
        self.assertEqual(reg["rows"][0]["review_flags"], ["NEEDS-ATOMICITY-REVIEW"])
        self.assertEqual(reg["counts"]["rows_failing_a_rule"], 0)
        self.assertEqual(reg["counts"]["flagged_for_review"], 1)
        self.assertEqual(self.run_main_check(reg), 0)
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            out.write_text(ar.render(reg))
            code, msgs = ar.check(reg, out)
            self.assertEqual((code, msgs), (0, []))


class Mutations(unittest.TestCase):
    """Disable one rule; the fixture assertion for that rule must then fail."""

    CASES = {
        "AC-NO-ID": (row(ac_id=None), None),
        "AC-FAMILY-ID": (row(requirement_id="BP-RELEASE-*"), None),
        "AC-EMPTY-OUTCOME": (row(outcome="Does it"), None),
        "AC-MULTI-MUST": (row(outcome="It MUST reject a replay and it must log it"), None),
        "AC-DUPLICATE-ROW": (row(), "dup"),
    }

    def test_each_rule_mutation_turns_detection_red(self):
        for name, (r, mode) in self.CASES.items():
            rows = [r, dict(r)] if mode == "dup" else [r]
            self.assertIn(name, ar.failures(r, ctx(rows)), f"baseline detects {name}")
            patched = [(n, (lambda *_: False) if n == name else fn) for n, fn in ar.RULES]
            with mock.patch.object(ar, "RULES", patched):
                self.assertNotIn(name, ar.failures(r, ctx(rows)), f"mutation of {name} must be visible")

    def test_flag_mutation_turns_detection_red(self):
        r = row(outcome="No duplicate row; same outcome on recovery")
        self.assertEqual(ar.review_flags(r, ctx([r])), ["NEEDS-ATOMICITY-REVIEW"])
        with mock.patch.object(ar, "FLAGS", [("NEEDS-ATOMICITY-REVIEW", lambda *_: False)]):
            self.assertEqual(ar.review_flags(r, ctx([r])), [])

    def test_flag_never_fails_check_mutation(self):
        """If flags were treated as failures, the flagged-row check test would go red."""
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            reg = Check.reg(self, "No duplicate row; same outcome on recovery")
            out.write_text(ar.render(reg))
            self.assertEqual(ar.check(reg, out)[0], 0)
            with mock.patch.object(ar, "RULES", ar.RULES + ar.FLAGS):
                reg2 = Check.reg(self, "No duplicate row; same outcome on recovery")
                out.write_text(ar.render(reg2))
                self.assertEqual(ar.check(reg2, out)[0], 1)

    def test_stale_check_mutation(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            rec, review = inputs()
            out.write_text(ar.render(ar.derive(rec, review, PROFILE, "")))
            rec2, review2 = inputs(ac_text=GOOD + " and nothing else")
            fresh = ar.derive(rec2, review2, PROFILE, "")
            self.assertEqual(ar.check(fresh, out)[0], 1)
            with mock.patch.object(ar, "render", lambda reg: out.read_text()):
                self.assertNotEqual(ar.check(fresh, out)[0], 1)


if __name__ == "__main__":
    unittest.main()
