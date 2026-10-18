"""Hostile bootstrap fixtures are not real independent review or check evidence."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece.test_graph_admission import reproject_fixture


class BootstrapTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-bootstrap-test-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        self.binding = runtime.binding(self.value)
        self.attempts = {"GRAPH-PROJECTION": "fixture-projection", "GRAPH-RUNTIME": "fixture-runtime"}
        self.mock_checks = patch.object(bootstrap, "checks", return_value=(self.binding, self.attempts)).start()
        self.addCleanup(patch.stopall)
        self.assign("GRAPH-TASKS")

    def assign(self, node):
        selection = {"action": "REVIEW_OR_DECOMPOSE", "node": node, "graph_sha256": graph.digest(self.value),
                     "source_binding": self.binding, "implementation_approval": False, "completion_authority": False}
        with patch.object(controller, "next_work", return_value=selection):
            self.active = handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))["active"]

    def prepare(self, *, seq=0, retry=False, reviewer="independent-reviewer"):
        return bootstrap.prepare(self.directory, "codex-main", reviewer, self.active["id"], seq, retry=retry)

    def response(self, prepared):
        request = prepared["request"]
        return {"request_id": request["id"], "request_sha256": prepared["request_sha256"],
                "reviewer": request["reviewer"], "binding": request["binding"],
                "criteria": [{"id": key, "boundary": "Synthetic inspected boundary",
                              "evidence": "Synthetic fixture only", "falsifier": "A named hostile fixture"}
                             for key in bootstrap.CRITERIA], "findings": [], "in_scope_limitations": [],
                "exclusions": bootstrap.EXCLUSIONS}

    def submit(self, prepared, response=None, digest=None):
        path = self.directory / "review.json"
        raw = json.dumps(response if response is not None else self.response(prepared)).encode()
        path.write_bytes(raw)
        return bootstrap.record_review(self.directory, prepared["request"]["id"], prepared["request_sha256"],
                                       digest or hashlib.sha256(raw).hexdigest(), path)

    def checkpoint(self, seq=0):
        return handoffs.append(self.directory, self.active["id"], "codex-main", seq, "CHECKPOINT",
                               {"summary": "New checkpoint", "next_action": "Re-review the changed evidence",
                                "findings": [{"id": "NEW-FINDING", "clause": "INV-VERIFY-052", "detail": "A newer observation"}]})

    def test_preparation_is_retained_and_pending_is_not_completion(self):
        first = self.prepare()
        repeated = self.prepare()
        self.assertTrue(repeated["reused"])
        self.assertEqual(first["request"], repeated["request"])
        pending = bootstrap.observe(self.directory)
        self.assertEqual(pending["state"], "REVIEW_PENDING")
        self.assertNotIn("id", pending)

    def test_self_review_and_stale_owner_sequence_are_refused(self):
        for kwargs in ({"reviewer": "codex-main"}, {"seq": 1}, {"seq": True}):
            with self.assertRaises(graph.GraphError):
                self.prepare(**kwargs)

    def test_product_handoff_cannot_borrow_bootstrap_authority(self):
        handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "fixture transfer"})
        self.assign("D1")
        with self.assertRaisesRegex(graph.GraphError, "product or owner"):
            self.prepare()

    def test_preparation_requires_actual_check_adapter_success(self):
        self.mock_checks.side_effect = graph.GraphError("checks not current")
        with self.assertRaisesRegex(graph.GraphError, "checks not current"):
            self.prepare()

    def test_response_cannot_substitute_request_reviewer_or_source(self):
        prepared = self.prepare()
        for field in ("request_id", "request_sha256", "reviewer", "binding"):
            response = self.response(prepared)
            response[field] = "substituted"
            with self.assertRaisesRegex(graph.GraphError, "mismatch"):
                self.submit(prepared, response)

    def test_criteria_must_be_complete_unique_and_exact(self):
        prepared = self.prepare()
        original = self.response(prepared)
        for criteria in ([], original["criteria"][:-1], original["criteria"] + original["criteria"][:1],
                         list(reversed(original["criteria"]))):
            with self.assertRaisesRegex(graph.GraphError, "review criteria"):
                self.submit(prepared, {**original, "criteria": criteria})

    def test_empty_reasoning_or_pass_flag_is_not_a_review(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response["criteria"][0]["evidence"] = " "
        with self.assertRaises(graph.GraphError):
            self.submit(prepared, response)
        with self.assertRaisesRegex(graph.GraphError, "review fields"):
            self.submit(prepared, {**self.response(prepared), "PASS": True})

    def test_positive_response_retains_scope_exclusions(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response["exclusions"] = []
        with self.assertRaisesRegex(graph.GraphError, "scope mismatch"):
            self.submit(prepared, response)

    def test_in_scope_findings_are_retained_but_not_admitted(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response["findings"] = ["Concrete in-scope defect"]
        result = self.submit(prepared, response)
        self.assertEqual(result["state"], "REVIEW_REJECTED")
        self.assertEqual(result["findings"], response["findings"])
        with self.assertRaisesRegex(graph.GraphError, "already retained"):
            self.submit(prepared)

    def test_in_scope_limitations_are_retained_but_not_admitted(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response["in_scope_limitations"] = ["Required boundary not inspected"]
        self.assertEqual(self.submit(prepared, response)["state"], "REVIEW_REJECTED")

    def test_pinned_artifact_digest_cannot_be_replaced(self):
        with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
            self.submit(self.prepare(), digest="not-the-returned-artifact")

    def test_substituted_attempts_cannot_reuse_a_review(self):
        prepared = self.prepare()
        self.mock_checks.return_value = (self.binding, {**self.attempts, "GRAPH-RUNTIME": "other-attempt"})
        with self.assertRaisesRegex(graph.GraphError, "exact check attempts"):
            self.submit(prepared)

    def test_changed_source_revokes_review_admission(self):
        prepared = self.prepare()
        self.submit(prepared)
        self.mock_checks.return_value = ("changed-source", self.attempts)
        self.assertEqual(bootstrap.observe(self.directory)["state"], "NOT_ADMITTED")

    def test_new_checkpoint_cannot_be_bypassed_by_older_clean_review(self):
        prepared = self.prepare()
        self.checkpoint()
        with self.assertRaisesRegex(graph.GraphError, "older than|findings changed"):
            self.submit(prepared)

    def test_later_checkpoint_revokes_previously_admitted_review(self):
        self.submit(self.prepare())
        self.checkpoint()
        self.assertEqual(bootstrap.observe(self.directory)["state"], "NOT_ADMITTED")

    def test_terminal_binding_checkpoint_revokes_bootstrap(self):
        self.submit(self.prepare())
        binding = runtime.binding

        def checkpoint_during_binding(value):
            current = binding(value)
            self.checkpoint()
            return current

        with patch.object(runtime, "binding", side_effect=checkpoint_during_binding):
            result = bootstrap.observe(self.directory)
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)
        self.assertEqual(result["state"], "NOT_ADMITTED")
        self.assertIn("history changed", result["reason"])

    def test_new_successor_finding_revokes_released_predecessor_evidence(self):
        self.submit(self.prepare())
        handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "Successor review"})
        self.assign("GRAPH-ADMISSION")
        self.checkpoint()
        result = bootstrap.observe(self.directory)
        self.assertEqual(result["state"], "NOT_ADMITTED")
        self.assertIn("findings changed", result["reason"])

    def test_explicit_retry_keeps_prior_request_and_refuses_its_late_response(self):
        first = self.prepare()
        second = self.prepare(retry=True)
        self.assertNotEqual(first["request"]["id"], second["request"]["id"])
        with self.assertRaisesRegex(graph.GraphError, "request changed"):
            self.submit(first)
        with runtime.connect(self.directory) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM graph_bootstrap").fetchone()[0], 2)

    def test_exact_review_and_checks_admit_only_named_engineering_task(self):
        result = self.submit(self.prepare())
        self.assertEqual(result["state"], "CURRENT_ENGINEERING_EVIDENCE")
        self.assertEqual(result["id"], "GRAPH-TASKS")
        self.assertEqual(result["exclusions"], bootstrap.EXCLUSIONS)
        self.assertIn("operator-attested", result["authority"])

    def test_release_preserves_evidence_and_history_without_completing_package(self):
        self.submit(self.prepare())
        released = handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "Scoped evidence admitted; free coordination"})
        self.assertFalse(released["task_complete"])
        self.assertEqual(bootstrap.observe(self.directory)["state"], "CURRENT_ENGINEERING_EVIDENCE")

    def test_read_only_admission_never_modifies_database(self):
        self.submit(self.prepare())
        path = self.directory / "attempts.sqlite3"
        before = path.read_bytes()
        bootstrap.observe(self.directory)
        self.assertEqual(path.read_bytes(), before)

    def test_successor_can_renew_prerequisite_without_losing_ownership(self):
        self.submit(self.prepare())
        handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "Graph-selected successor"})
        self.assign("GRAPH-ADMISSION")
        successor = self.active["id"]
        self.value = copy.deepcopy(self.value)
        next(node for node in self.value["nodes"] if node["id"] == "source:controller")["payload"]["sha256"] = "changed"
        reproject_fixture(self.value)
        self.binding = runtime.binding(self.value)
        self.mock_checks.return_value = (self.binding, self.attempts)
        with patch.object(graph, "build", return_value=self.value):
            renewed = self.prepare(retry=True)
            self.assertEqual(renewed["request"]["handoff"], successor)
            self.assertEqual(self.submit(renewed)["state"], "CURRENT_ENGINEERING_EVIDENCE")
            self.assertEqual(handoffs.observe(self.directory)["active"]["id"], successor)
            selection = {"action": "REVIEW_OR_DECOMPOSE", "node": "GRAPH-ADMISSION",
                         "graph_sha256": graph.digest(self.value), "source_binding": self.binding}
            with patch.object(controller, "next_work", return_value=selection):
                handoffs.rebind(self.directory, successor, "codex-main", 0,
                                expected_graph=graph.digest(self.value), reason="Renewed prerequisite evidence; same task")
            self.assertEqual(bootstrap.observe(self.directory)["state"], "CURRENT_ENGINEERING_EVIDENCE")
            local = {"binding": self.binding, "live_process_attempts": [],
                     "checks": [{"id": key, "state": "VERIFIED_LOCAL_CHECK"} for key in runtime.TASKS]}
            authority = {"graph_sha256": graph.digest(self.value), "authority_evidence": [], "blockers": []}
            with patch.object(runtime, "observe", return_value=local), patch.object(controller.graph_authorities, "status", return_value=authority):
                resumed = controller.next_work(self.directory)
            self.assertEqual(resumed["action"], "RESUME_HANDOFF")
            self.assertEqual(resumed["handoff"]["id"], successor)
            handoffs.append(self.directory, successor, "codex-main", 1, "CHECKPOINT",
                            {"summary": "Later work", "next_action": "Re-review even without an added finding", "findings": []})
            self.assertEqual(bootstrap.observe(self.directory)["state"], "NOT_ADMITTED")

    def test_rebind_to_unreviewed_binding_cannot_preserve_admission(self):
        self.submit(self.prepare())
        with runtime.connect(self.directory, writable=True) as db:
            record = handoffs.current_record(db)
            handoffs.write_event(db, record, "REBOUND", {"graph": handoffs.pack_snapshot(self.value), "source_binding": "unreviewed-binding",
                                 "selection": record["selection"], "reason": "Controlled substituted binding"})
        result = bootstrap.observe(self.directory)
        self.assertEqual(result["state"], "NOT_ADMITTED")
        self.assertIn("rebind differs", result["reason"])

    def test_terminal_closure_change_cannot_hide_behind_unchanged_graph_bytes(self):
        prepared = self.prepare()
        with patch.object(runtime, "binding", return_value="changed-python-closure"):
            with self.assertRaisesRegex(graph.GraphError, "source changed"):
                self.submit(prepared)


class BlueprintRenewalBoundaryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.value = graph.build()

    def test_real_blueprint_descendant_can_renew_only_bootstrap_prerequisite(self):
        before = copy.deepcopy(self.value)
        record = {'node': 'BP-RECON-001', 'released': False}
        bootstrap.permitted_handoff(record, self.value)
        self.assertEqual(self.value, before)
        self.assertIn('blueprint-approval', bootstrap.EXCLUSIONS)
        self.assertIn('implementation-permission', bootstrap.EXCLUSIONS)

    def test_released_owner_and_unrelated_handoffs_remain_refused(self):
        records = [None, {'node': 'BP-RECON-001', 'released': True},
                   {'node': 'D1', 'released': False}, {'node': 'R1', 'released': False}]
        for record in records:
            with self.subTest(record=record), self.assertRaises(graph.GraphError):
                bootstrap.permitted_handoff(record, self.value)

    def test_blueprint_classification_or_real_ancestry_cannot_be_forged(self):
        for mutation in ('authority', 'kind', 'work_kind', 'write_paths', 'ancestry'):
            value = copy.deepcopy(self.value)
            node = next(item for item in value['nodes'] if item['id'] == 'BP-RECON-001')
            if mutation == 'authority':
                node['authority'] = 'owner'
            elif mutation == 'kind':
                node['kind'] = 'requirement'
            elif mutation == 'work_kind':
                node['payload']['work_kind'] = 'PRODUCT_IMPLEMENTATION'
            elif mutation == 'write_paths':
                node['payload']['write_paths'] = ['backend/src/main.ts']
            else:
                value['edges'] = [edge for edge in value['edges']
                                  if not (edge['from'] == node['id'] and edge['type'] == 'requires')]
            with self.subTest(mutation=mutation), self.assertRaises(graph.GraphError):
                bootstrap.permitted_handoff({'node': node['id'], 'released': False}, value)


if __name__ == "__main__":
    unittest.main()
