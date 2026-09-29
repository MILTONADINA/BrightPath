"""Focused boundary tests for the BrightPath-to-GE candidate adapter."""
import hashlib
import json
import os
import sqlite3
from contextlib import nullcontext
from pathlib import Path
import tempfile
import unittest
import uuid
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller
from scripts.masterpiece import graph_ge_bridge as bridge


CLEAN_BASELINE = {"root": "/nonexistent", "files": {}, "dirty_paths": [],  # Real snapshot shape.
                  "git": {"head": "0" * 40, "object_format": "sha1"}}
CONFIG = {"projectId": "project-123",  # The fields every checked policy carries.
          "policy": {"excludedPaths": [], "exportPaths": [], "allowedHosts": ["api.typesafe.ai"]}}
NO_EXPORT = {"paths": [], "hosts": ["api.typesafe.ai"]}  # CONFIG's reviewed export scope.


def selection(worker):
    """A reviewed selection record whose first candidate is the given worker."""
    return worker, {"rule": "FIRST_ELIGIBLE_IN_POLICY_ORDER",
                    "candidates": [{"provider": worker["provider"], "kind": worker.get("kind"),
                                    "state": "ELIGIBLE"}],
                    "selected": worker["provider"]}


def worker_context(worker):
    chosen, record = selection(worker)
    return {"worker": chosen, "worker_selection": record, "export": NO_EXPORT}


class GraphEngineeringBridgeTests(unittest.TestCase):
    def request(self):
        return {"task": "GRAPH-AGENT-LAUNCH", "dispatch_id": "GRAPH-AGENT-LAUNCH/handoff-123/2",
                "task_kind": "engineering", "source_sha256": "a" * 64,
                "handoff": "handoff-123", "seq": 2, "workspace_sha256": "b" * 64,
                "acceptance": "reviewed acceptance",
                "acceptance_count": 1, "source_dirty": False, "text_only_coverage": False,
                "paths": ["scripts/masterpiece/graph_ge_bridge.py"]}

    def result(self):
        return {"ready": True, "ownerId": self.request()["dispatch_id"],
                "requestHash": "c" * 64, "policyVersion": "d" * 64,
                "binding": {"taskId": "GRAPH-AGENT-LAUNCH", "sourceSha256": "a" * 64},
                "observations": {
                    kind: {"provider": kind, "configuredModel": kind + "-model",
                           "observedModel": kind + "-model", "callId": kind + "-call",
                           "requestEndpoint": ("http://127.0.0.1:7337/v1/decide" if kind == "laya"
                                               else "https://api.typesafe.ai/v1/systemone"),
                           "choices": {"dispatch": "pause"}, "records": [{"id": kind}],
                           "usage": {"callId": kind + "-call"}, "valid": True,
                           "failure": None}
                    for kind in ("laya", "jev")}}

    def v2_request(self):
        request = {**self.request(), "title": "Selected graph worker task"}
        context = worker_context({"provider": "qwen", "model": "qwen-local"})
        request["decision_export"] = bridge._decision_export(request, context)
        request["launch_review_sha256"] = "e" * 64
        request["export_review_sha256"] = request["launch_review_sha256"]
        return request

    def v2_result(self, request=None):
        request = request or self.v2_request()
        result = self.result()
        result["version"] = "2.0.0"
        for kind in ("laya", "jev"):
            item = result["observations"][kind]
            item["choices"] = {"dispatch": "proceed", "context_profile": "graph",
                               "worker_suitability": "specialist_review"}
            item["usage"]["questionCount"] = 3
            item["records"] = [
                {"id": kind + "-" + question["id"], "provider": kind,
                 "category": question["category"],
                 "candidates": list(question["candidates"]),
                 "selected": item["choices"][question["id"]],
                 "baseline": question["baseline"], "modelVersion": item["observedModel"],
                 "policyVersion": result["policyVersion"], "mode": "shadow",
                 "evidence": {"callId": item["callId"], "questionId": question["id"]}}
                for question in request["decision_export"]["questions"]]
        return result

    def test_dual_request_exports_only_bounded_operational_state(self):
        request = self.request()
        value = bridge._dual_request(request)
        self.assertEqual(value["ownerId"], request["dispatch_id"])
        self.assertEqual(value["binding"]["taskId"], request["task"])
        self.assertEqual(value["state"]["taskBinding"], value["binding"])
        self.assertEqual(value["cloudState"]["taskBinding"], value["binding"])
        self.assertEqual(set(value["cloudState"]), {"taskBinding", "writePathCount",
                                                    "acceptanceCount", "sourceDirty", "textOnlyCoverage"})
        self.assertNotIn("paths", str(value["cloudState"]))
        self.assertNotIn("workspaceSha256", value["cloudState"])

    def test_v2_batch_exports_only_independently_reviewed_metadata(self):
        request = self.v2_request()
        request.update(paths=["private/learner-records.py"],
                       worker_brief_sha256="f" * 64,
                       acceptance="private acceptance text")
        packet = bridge._dual_request(request)
        self.assertEqual(packet["consultationVersion"], "2.0.0")
        self.assertEqual([item["id"] for item in packet["questions"]],
                         list(bridge.DECISION_QUESTION_IDS))
        self.assertEqual(packet["cloudState"]["exportReviewSha256"], "e" * 64)
        self.assertEqual(packet["cloudState"]["workerProfile"],
                         {"provider": "qwen", "model": "qwen-local", "efforts": []})
        self.assertEqual(packet["state"]["reviewedTaskSummary"],
                         packet["cloudState"]["reviewedTaskSummary"])
        self.assertNotIn("private/learner-records.py", json.dumps(packet))
        self.assertNotIn("private acceptance text", json.dumps(packet))
        self.assertNotIn("f" * 64, json.dumps(packet))
        with self.assertRaisesRegex(graph.GraphError, "reviewed metadata"):
            bridge._dual_request({**request, "export_review_sha256": "a" * 64})
        with self.assertRaisesRegex(graph.GraphError, "reviewed metadata"):
            bridge._dual_request({**request, "decision_export": {
                **request["decision_export"], "questions": bridge._dual_questions()[:1]}})

    def test_v2_requires_three_real_records_per_provider_and_only_dispatch_holds(self):
        request = self.v2_request()
        result = self.v2_result(request)
        self.assertIs(bridge.require_dual_proceed(result, request), result)
        self.assertEqual(len(bridge._decision_ids(result, request)), 6)
        for mutation in (
                lambda value: value["observations"]["jev"]["usage"].update(questionCount=1),
                lambda value: value["observations"]["jev"]["records"].pop(),
                lambda value: value["observations"]["jev"]["records"][0]["evidence"].update(
                    questionId="context_profile"),
                lambda value: value["observations"]["jev"]["choices"].pop("worker_suitability"),
                lambda value: value["observations"]["jev"]["records"][0].update(
                    id="laya-dispatch"),
                lambda value: value.update(version="1.0.0")):
            altered = self.v2_result(request)
            mutation(altered)
            with self.subTest(altered=altered), self.assertRaises(graph.GraphError):
                bridge.require_dual_proceed(altered, request)
        result["observations"]["jev"]["choices"]["dispatch"] = "pause"
        result["observations"]["jev"]["records"][0]["selected"] = "pause"
        with self.assertRaisesRegex(graph.GraphError, "advised pause"):
            bridge.require_dual_proceed(result, request)
        self.assertEqual(len(bridge._decision_ids(self.result(), self.request())), 2)

    def test_v2_feedback_retains_all_six_ids_without_routing_authority(self):
        request = self.v2_request()
        decisions = self.v2_result(request)
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            consultation_sha = bridge._write(directory, "graph-ge-dual-result.json", decisions)
            ledger = {"state": "CANDIDATE_REVIEW_REQUIRED", "process": None,
                      "request": request, "runtime_identity": {"pinned": True},
                      "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
                      "candidate_sha256": "a" * 64, "run_id": "run-123",
                      "scope_sha256": "b" * 64, "consultation_sha256": consultation_sha}
            bridge._write(directory, bridge.LEDGER, ledger)
            engine = {"identity": {"pinned": True}, "data_dir": directory,
                      "config": {"projectId": "project-123"}}
            class Captured(Exception):
                pass
            def invoke(_directory, _ledger, _engine, arguments):
                self.assertEqual(arguments[0], "outcome-record")
                raise Captured()
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth"),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_reviewed_outcome", return_value={"state": "REVIEW_REJECTED"}),
                  patch.object(bridge, "_candidate_provenance", return_value={
                      "workspace_snapshot_sha256": "c" * 64, "scope_id": "scope-123",
                      "scope_request_sha256": "d" * 64,
                      "completion_proof_sha256": "e" * 64}),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  self.assertRaises(Captured)):
                bridge.feedback(directory, None, None, None, None,
                                None, directory, directory)
            feedback = bridge._read(directory, "graph-ge-feedback.json")
            self.assertEqual(feedback["schema_version"], 2)
            self.assertEqual(feedback["decision_ids"], [
                kind + "-" + question_id for kind in bridge.DECISION_KINDS
                for question_id in bridge.DECISION_QUESTION_IDS])
            self.assertFalse(feedback["memory_accepted"])
            self.assertFalse(feedback["routing_promoted"])

    def test_ge_observed_cost_summary_stays_local_to_laya(self):
        summary = {"version": "1.0.0", "kind": "advisory-ge-run-observations",
                   "observedRuns": 1, "unverifiedClaims": 0,
                   "groups": [{"provider": "laya", "model": "laya-local", "choice": "proceed",
                               "observed": 1, "automatedPassed": 1, "failed": 0,
                               "cancelled": 0, "knownDecisionCostUsd": 0,
                               "unknownDecisionCost": 0}],
                   "localDecisionContextEligible": True, "routingEligible": False,
                   "promotionEligible": False, "completionAuthority": False}
        compact = bridge._bounded_outcome_summary(summary, self.request())
        dual = bridge._dual_request(self.request(), compact)
        self.assertEqual(dual["state"]["outcomeHistory"], compact)
        self.assertNotIn("outcomeHistory", dual["cloudState"])
        with self.assertRaises(graph.GraphError):
            bridge._bounded_outcome_summary({**summary, "routingEligible": True}, self.request())

    def test_two_distinct_real_typed_observations_are_required(self):
        result = self.result()
        self.assertIs(bridge.validate_dual(result, self.request()), result)
        for mutation in (lambda r: r["observations"].pop("jev"),
                         lambda r: r["observations"]["jev"].update(callId="laya-call"),
                         lambda r: r["observations"]["jev"].update(valid=False),
                         lambda r: r["observations"]["jev"].update(observedModel="different"),
                         lambda r: r["observations"]["jev"].update(usage={"callId": "other"}),
                         lambda r: r["observations"]["jev"].update(requestEndpoint="https://evil.example/v1"),
                         lambda r: r.update(binding={"taskId": "OTHER", "sourceSha256": "a" * 64})):
            altered = self.result()
            mutation(altered)
            with self.subTest(altered=altered), self.assertRaises(graph.GraphError):
                bridge.validate_dual(altered, self.request())
        with self.assertRaisesRegex(graph.GraphError, "advised pause"):
            bridge.require_dual_proceed(self.result(), self.request())
        result["observations"]["laya"]["choices"]["dispatch"] = "proceed"
        result["observations"]["jev"]["choices"]["dispatch"] = "proceed"
        self.assertIs(bridge.require_dual_proceed(result, self.request()), result)

    def test_dual_preflight_binds_exact_scope_without_exporting_paths(self):
        request = self.request()
        result = self.result()
        for kind in ("laya", "jev"):
            result["observations"][kind]["choices"]["dispatch"] = "proceed"
        preflight = bridge._dual_preflight(result, request)
        self.assertEqual(preflight["ownerId"], request["dispatch_id"])
        self.assertEqual(preflight["requestHash"], result["requestHash"])
        altered = {**request, "paths": ["other.py"]}
        self.assertNotEqual(bridge._scope_sha256(altered), preflight["scopeSha256"])
        self.assertNotIn("writePaths", preflight)

    def test_private_worker_brief_binds_selection_and_stays_out_of_jev(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64}
        instruction = "Add read-only observed worker status and absent/live/uncertain tests."
        brief = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                 "handoff": request["handoff"], "seq": request["seq"],
                 "handoff_head": request["handoff_head"],
                 "graph_sha256": request["graph_sha256"],
                 "source_sha256": request["source_sha256"],
                 "workspace_sha256": request["workspace_sha256"],
                 "paths": request["paths"], "instruction": instruction}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            self.assertEqual(bridge._worker_brief(directory, request, digest), instruction)
            self.assertIn(instruction, bridge._worker_objective(request, instruction))
            self.assertNotIn(instruction, json.dumps(bridge._dual_request(
                {**request, "worker_brief_sha256": digest})))
            self.assertNotIn(digest, json.dumps(bridge._dual_request(
                {**request, "worker_brief_sha256": digest})))
            self.assertNotEqual(bridge._scope_sha256(request), bridge._scope_sha256(
                {**request, "worker_brief_sha256": digest}))
            for key, altered in (("task", "OTHER"), ("handoff", "other"),
                                 ("seq", 3), ("handoff_head", "other-head"),
                                 ("graph_sha256", "e" * 64),
                                 ("source_sha256", "d" * 64),
                                 ("workspace_sha256", "e" * 64),
                                 ("paths", ["other.py"])):
                with self.subTest(key=key), self.assertRaisesRegex(
                        graph.GraphError, "does not bind"):
                    bridge._worker_brief(directory, {**request, key: altered}, digest)
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._worker_brief(directory, request, "f" * 64)
            path = directory / bridge.WORKER_BRIEF
            path.chmod(0o644)
            with self.assertRaises(graph.GraphError):
                bridge._worker_brief(directory, request, digest)
            path.chmod(0o600)
            path.unlink()
            path.symlink_to(directory / "target")
            with self.assertRaises((graph.GraphError, OSError)):
                bridge._worker_brief(directory, request, digest)
            path.unlink()
            path.write_bytes(b"x" * (bridge.MAX_WORKER_BRIEF + 1))
            path.chmod(0o600)
            with self.assertRaisesRegex(graph.GraphError, "private bounded"):
                bridge._worker_brief(directory, request, digest)

    def test_worker_instruction_bound_admits_a_specified_task_and_its_brief(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            path = directory / "instruction.txt"

            def instruction_file(raw):
                if path.exists():
                    path.unlink()
                descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                with os.fdopen(descriptor, "wb") as stream:
                    stream.write(raw)
                return bridge._instruction_file(path)

            # Worst case at the exact bound: every character escapes to two JSON bytes.
            worst = b'"\n' * (bridge.MAX_WORKER_INSTRUCTION // 2)
            self.assertEqual(len(worst), bridge.MAX_WORKER_INSTRUCTION)
            instruction = instruction_file(worst)
            brief = bridge._worker_brief_value(request, instruction)
            self.assertLessEqual(len(bridge._json_bytes(brief)), bridge.MAX_WORKER_BRIEF)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            self.assertEqual(bridge._worker_brief(directory, request, digest), instruction)
            with self.assertRaisesRegex(graph.GraphError, "private and bounded"):
                instruction_file(worst + b"x")
            real_fstat = os.fstat

            def grown_after_fstat(descriptor):  # The file grows between fstat and read.
                info = real_fstat(descriptor)
                return os.stat_result((*info[:6], 1, *info[7:10]))

            with (patch.object(bridge.os, "fstat", side_effect=grown_after_fstat),
                  self.assertRaisesRegex(graph.GraphError, "empty or contains controls")):
                instruction_file(worst + b"x")
            oversized = {**brief, "instruction": "x" * (bridge.MAX_WORKER_INSTRUCTION + 1)}
            digest = bridge._write(directory, bridge.WORKER_BRIEF, oversized)
            with self.assertRaisesRegex(graph.GraphError, "empty or unbounded"):
                bridge._worker_brief(directory, request, digest)

    def test_launch_sends_private_brief_to_worker_plan_only(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        instruction = "Make the selected read-only dashboard observation change."
        brief = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                 "handoff": request["handoff"], "seq": request["seq"],
                 "handoff_head": request["handoff_head"],
                 "graph_sha256": request["graph_sha256"],
                 "source_sha256": request["source_sha256"],
                 "workspace_sha256": request["workspace_sha256"],
                 "paths": request["paths"], "instruction": instruction}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            context = {"regular_identity": engine["identity"],
                       "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            decision_export = bridge._decision_export(request, context)
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest,
                 "decision_export": decision_export}, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": review_request["id"],
                        "request_sha256": request_sha, "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": [],
                        "decision_export_sha256": graph.digest(decision_export)}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                                        "request_id": review_request["id"],
                                        "request_sha256": request_sha,
                                        "response_sha256": response_sha,
                                        "worker_brief_sha256": digest,
                                        "reviewer": "reviewer", "decision": "APPROVE"})
            choices = self.v2_result({**request, "decision_export": decision_export})
            commands = []
            class PlanReached(Exception):
                pass
            def invoke(_directory, _ledger, _engine, arguments):
                commands.append(arguments)
                if arguments[0] == "dual-consult":
                    return choices
                raise PlanReached()
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth"),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_select_worker", return_value=selection(profile)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge, "ADVISORY_GE_OBSERVATIONS_ENABLED", False),
                  self.assertRaises(PlanReached)):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64,
                              None, directory, directory, digest, request_sha, response_sha,
                              record_sha)
            self.assertEqual([item[0] for item in commands], ["dual-consult", "plan"])
            self.assertIn(instruction, commands[1][1])
            self.assertNotIn(instruction, (directory / "graph-ge-dual-request.json").read_text())
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["request"]["worker_brief_sha256"], digest)
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["request"]["export_review_sha256"],
                             response_sha)

    def drift_after_planning(self, drifted_selection):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        instruction = "Make the selected read-only dashboard observation change."
        brief = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                 "handoff": request["handoff"], "seq": request["seq"],
                 "handoff_head": request["handoff_head"],
                 "graph_sha256": request["graph_sha256"],
                 "source_sha256": request["source_sha256"],
                 "workspace_sha256": request["workspace_sha256"],
                 "paths": request["paths"], "instruction": instruction}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            context = {"regular_identity": engine["identity"],
                       "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            decision_export = bridge._decision_export(request, context)
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest,
                 "decision_export": decision_export}, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": review_request["id"],
                        "request_sha256": request_sha, "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": [],
                        "decision_export_sha256": graph.digest(decision_export)}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                                        "request_id": review_request["id"],
                                        "request_sha256": request_sha,
                                        "response_sha256": response_sha,
                                        "worker_brief_sha256": digest,
                                        "reviewer": "reviewer", "decision": "APPROVE"})
            choices = self.v2_result({**request, "decision_export": decision_export})
            commands = []
            class PlanReached(Exception):
                pass
            def invoke(_directory, _ledger, _engine, arguments):
                commands.append(arguments)
                if arguments[0] == "dual-consult":
                    return choices
                if arguments[0] == "plan":
                    return {"id": "plan-12345678"}
                raise PlanReached()
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth"),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_select_worker",
                               side_effect=[selection(profile), drifted_selection(profile)]),
                  patch.object(bridge, "validate_plan", side_effect=lambda plan, *_args: plan),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge, "ADVISORY_GE_OBSERVATIONS_ENABLED", False),
                  self.assertRaisesRegex(graph.GraphError, "worker availability changed")):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64,
                              None, directory, directory, digest, request_sha, response_sha,
                              record_sha)
            self.assertEqual([item[0] for item in commands], ["dual-consult", "plan"])
            self.assertEqual(commands[1][commands[1].index("--provider") + 1], "qwen")
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["state"], "PLANNED")

    def test_launch_refuses_a_run_that_escalated_to_an_unreviewed_worker(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        instruction = "Make the selected read-only dashboard observation change."
        brief = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                 "handoff": request["handoff"], "seq": request["seq"],
                 "handoff_head": request["handoff_head"],
                 "graph_sha256": request["graph_sha256"],
                 "source_sha256": request["source_sha256"],
                 "workspace_sha256": request["workspace_sha256"],
                 "paths": request["paths"], "instruction": instruction}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            context = {"regular_identity": engine["identity"],
                       "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            decision_export = bridge._decision_export(request, context)
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest,
                 "decision_export": decision_export}, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": review_request["id"],
                        "request_sha256": request_sha, "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": [],
                        "decision_export_sha256": graph.digest(decision_export)}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                                        "request_id": review_request["id"],
                                        "request_sha256": request_sha,
                                        "response_sha256": response_sha,
                                        "worker_brief_sha256": digest,
                                        "reviewer": "reviewer", "decision": "APPROVE"})
            choices = self.v2_result({**request, "decision_export": decision_export})
            commands = []
            class PlanReached(Exception):
                pass
            def invoke(_directory, _ledger, _engine, arguments):
                commands.append(arguments)
                if arguments[0] == "dual-consult":
                    return choices
                if arguments[0] == "plan":
                    return {"id": "plan-12345678",
                            "steps": [{"kind": "worker", "providerId": "qwen"}]}
                if arguments[0] == "run":
                    return {"id": "run-12345678", "status": "succeeded"}
                if arguments[0] == "run-receipt":
                    return {"run": {"id": "run-12345678"}, "events": [
                        {"type": "attempt.started", "data": {"attempt": 1, "providerId": "qwen"}},
                        {"type": "attempt.started", "data": {"attempt": 3, "providerId": "claude"}}]}
                raise PlanReached()
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth"),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_select_worker", return_value=selection(profile)),
                  patch.object(bridge, "_assert_reviewed_engine", return_value=None),
                  patch.object(bridge, "validate_run_receipt", side_effect=lambda receipt, *_args: receipt),
                  patch.object(bridge, "_candidate", side_effect=AssertionError("captured foreign bytes")),
                  patch.object(bridge, "validate_plan", side_effect=lambda plan, *_args: plan),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge, "ADVISORY_GE_OBSERVATIONS_ENABLED", False),
                  self.assertRaisesRegex(bridge.WorkerProvenanceRefused, "claude")):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64,
                              None, directory, directory, digest, request_sha, response_sha,
                              record_sha)
            self.assertEqual([item[0] for item in commands], ["dual-consult", "plan", "run", "run-receipt"])
            self.assertIsNone(bridge._read(directory, bridge.LEDGER)["candidate_sha256"])
            self.assertFalse((directory / "graph-ge-candidate.json").exists())

    def test_launch_refuses_export_beyond_reviewed_paths_before_any_model_call(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        instruction = "Make the selected read-only dashboard observation change."
        brief = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                 "handoff": request["handoff"], "seq": request["seq"],
                 "handoff_head": request["handoff_head"],
                 "graph_sha256": request["graph_sha256"],
                 "source_sha256": request["source_sha256"],
                 "workspace_sha256": request["workspace_sha256"],
                 "paths": request["paths"], "instruction": instruction}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            context = {"regular_identity": engine["identity"],
                       "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            decision_export = bridge._decision_export(request, context)
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest,
                 "decision_export": decision_export}, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": review_request["id"],
                        "request_sha256": request_sha, "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": [],
                        "decision_export_sha256": graph.digest(decision_export)}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                                        "request_id": review_request["id"],
                                        "request_sha256": request_sha,
                                        "response_sha256": response_sha,
                                        "worker_brief_sha256": digest,
                                        "reviewer": "reviewer", "decision": "APPROVE"})
            choices = self.v2_result({**request, "decision_export": decision_export})
            commands = []
            class PlanReached(Exception):
                pass
            def invoke(_directory, _ledger, _engine, arguments):
                commands.append(arguments)
                if arguments[0] == "dual-consult":
                    return choices
                if arguments[0] == "plan":
                    return {"id": "plan-12345678"}
                raise PlanReached()
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth"),
                  patch.object(bridge, "_config", return_value={
                      **CONFIG, "policy": {**CONFIG["policy"], "exportPaths": ["README.md"],
                                           "allowedHosts": ["api.typesafe.ai", "api.anthropic.com"]}}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_select_worker",
                               return_value=selection({**profile, "provider": "claude", "kind": "claude"})),
                  patch.object(bridge, "validate_plan", side_effect=lambda plan, *_args: plan),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge, "ADVISORY_GE_OBSERVATIONS_ENABLED", False),
                  self.assertRaisesRegex(graph.GraphError, "export scope exceeds the reviewed task paths")):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64,
                              None, directory, directory, digest, request_sha, response_sha,
                              record_sha)
            self.assertEqual(commands, [])
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_worker_availability_drift_after_planning_prevents_run(self):
        self.drift_after_planning(lambda profile: selection({**profile, "provider": "claude",
                                                             "kind": "claude"}))

    def test_candidate_state_drift_with_same_worker_prevents_run(self):
        def drifted(profile):
            worker, record = selection(profile)
            return worker, {**record, "candidates": record["candidates"] + [
                {"provider": "claude", "kind": "claude", "state": "CLIENT_UNAVAILABLE"}]}
        self.drift_after_planning(drifted)

    def test_prepare_binds_and_exposes_the_installed_worker_export_scope(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        profile = {"provider": "claude", "kind": "claude", "model": "claude-sonnet-5",
                   "profile_version_sha256": "d" * 64, "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
        hosts = ["api.typesafe.ai", "api.anthropic.com", "claude.ai"]
        for exported, refused in ((request["paths"][:1], False), (request["paths"] + ["README.md"], True)):
            with self.subTest(exported=exported), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                instruction = directory / "instruction.txt"
                instruction.write_text("Add a read-only observed worker status.")
                instruction.chmod(0o600)
                engine = {"identity": {"regular": True}, "data_dir": directory,
                          "reviewed_manifest_sha256": "a" * 64}
                config = {**CONFIG, "policy": {**CONFIG["policy"], "exportPaths": exported,
                                               "allowedHosts": hosts}}
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_config", return_value=config),
                      patch.object(bridge, "_reviewed_engines", return_value=(engine, {"identity": {"dual": True}})),
                      patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                      patch.object(bridge, "_select_worker", return_value=selection(profile)),
                      patch.object(bridge, "_invoke", side_effect=AssertionError("prepare called a model"))):
                    call = lambda: bridge.prepare_launch_review(
                        directory, "owner", "reviewer", request["handoff"], request["seq"],
                        request["paths"], None, "a" * 64, None, "b" * 64,
                        None, directory, directory, instruction)
                    if refused:
                        with self.assertRaisesRegex(graph.GraphError, "export scope exceeds the reviewed task paths"):
                            call()
                        self.assertFalse((directory / bridge.LAUNCH_REVIEW_REQUEST).exists())
                        continue
                    call()
                reviewed = bridge._read(directory, bridge.LAUNCH_REVIEW_REQUEST)
                self.assertEqual(reviewed["runtime"]["export"], {"paths": sorted(exported), "hosts": sorted(hosts)})

    def test_prepared_launch_review_requires_distinct_exact_approval(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            instruction = directory / "instruction.txt"
            instruction.write_text("Add a read-only observed worker status.")
            instruction.chmod(0o600)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            config = CONFIG
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=config),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker", return_value=selection(profile)),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("prepare called a model"))):
                prepared = bridge.prepare_launch_review(
                    directory, "owner", "reviewer", request["handoff"], request["seq"],
                    request["paths"], None, "a" * 64, None, "b" * 64,
                    None, directory, directory, instruction)
                same = bridge.prepare_launch_review(
                    directory, "owner", "reviewer", request["handoff"], request["seq"],
                    request["paths"], None, "a" * 64, None, "b" * 64,
                    None, directory, directory, instruction)
            self.assertEqual(prepared["request_sha256"], same["request_sha256"])
            pinned = {**request, "worker_brief_sha256": prepared["worker_brief_sha256"]}
            reviewed = bridge._read(directory, bridge.LAUNCH_REVIEW_REQUEST)
            pinned["decision_export"] = reviewed["decision_export"]
            self.assertEqual(reviewed["id"], prepared["request_id"])
            self.assertEqual(reviewed["kind"], "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2")
            self.assertEqual(prepared["decision_export_sha256"],
                             graph.digest(reviewed["decision_export"]))
            self.assertEqual(reviewed["worker_brief_sha256"], pinned["worker_brief_sha256"])
            self.assertEqual(reviewed["paths"], request["paths"])
            self.assertEqual(reviewed["runtime"]["worker"], profile)
            self.assertEqual(bridge._worker_brief(
                directory, request, prepared["worker_brief_sha256"]), instruction.read_text())
            context = reviewed["runtime"]
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": reviewed["id"],
                        "request_sha256": prepared["request_sha256"], "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": [],
                        "decision_export_sha256": prepared["decision_export_sha256"]}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            with patch.object(bridge.runtime, "lease", return_value=nullcontext()):
                recorded = bridge.record_launch_review(directory, prepared["request_sha256"],
                                                       response_sha)
            self.assertEqual(recorded["decision"], "APPROVE")
            self.assertEqual(bridge._validate_launch_review(
                directory, pinned, context, prepared["request_sha256"], response_sha,
                record_sha256=recorded["record_sha256"]), response)
            wrong_export_sha = bridge._write(directory, bridge.LAUNCH_REVIEW,
                                              {**response, "decision_export_sha256": "f" * 64})
            with self.assertRaisesRegex(graph.GraphError, "invalid"):
                bridge._validate_launch_review(directory, pinned, context,
                                               prepared["request_sha256"], wrong_export_sha)
            bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._validate_launch_review(directory, pinned, context,
                                               prepared["request_sha256"], response_sha,
                                               record_sha256="f" * 64)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, {**pinned, "source_sha256": "f" * 64},
                                               context, prepared["request_sha256"], response_sha)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, pinned,
                                               {**context, "worker": {**profile, "model": "other"}},
                                               prepared["request_sha256"], response_sha)
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._validate_launch_review(directory, pinned, context,
                                               "e" * 64, response_sha)
            rejected_sha = bridge._write(directory, bridge.LAUNCH_REVIEW,
                                         {**response, "decision": "REJECT"})
            with self.assertRaisesRegex(graph.GraphError, "did not approve"):
                bridge._validate_launch_review(directory, pinned, context,
                                               prepared["request_sha256"], rejected_sha)
            self_request = bridge._launch_review_request(pinned, context, "owner", str(uuid.uuid4()))
            self_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, self_request)
            with self.assertRaisesRegex(graph.GraphError, "distinct independent reviewer"):
                bridge._validate_launch_review(directory, pinned, context, self_sha, rejected_sha)

    def test_launch_without_review_refuses_before_any_model_call(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            digest = bridge._write(directory, bridge.WORKER_BRIEF,
                                   bridge._worker_brief_value(request, "Read-only change."))
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {"identity": {"dual": True}})),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker",
                               return_value=selection({"provider": "qwen", "model": "qwen-code"})),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("model called")),
                  self.assertRaisesRegex(graph.GraphError, "exact SHA-256 pins")):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64,
                              None, directory, directory, digest)
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_launch_review_artifacts_survive_partial_archive(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            brief_sha = bridge._write(directory, bridge.WORKER_BRIEF, {"instruction": "bounded"})
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST,
                                        {"kind": "review-request"})
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW,
                                         {"kind": "review-response"})
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "review-record"})
            ledger = {"request": {"handoff": "handoff-123",
                                  "worker_brief_sha256": brief_sha,
                                  "launch_review_request_sha256": request_sha,
                                  "launch_review_sha256": response_sha,
                                  "launch_review_record_sha256": record_sha},
                      "state": "FEEDBACK_RECORDED", "launch_review_context": {}}
            ledger["archive_manifest"] = {bridge.WORKER_BRIEF: brief_sha,
                                          bridge.LAUNCH_REVIEW_REQUEST: request_sha,
                                          bridge.LAUNCH_REVIEW: response_sha,
                                          bridge.LAUNCH_REVIEW_RECORD: record_sha}
            bridge._write(directory, bridge.LEDGER, ledger)
            prefix = bridge._archive_prefix(ledger)
            os.replace(directory / bridge.LAUNCH_REVIEW_REQUEST,
                       directory / (prefix + bridge.LAUNCH_REVIEW_REQUEST))
            archive = Path(bridge._archive(directory, ledger))
            self.assertTrue(archive.is_file())
            for name in (bridge.WORKER_BRIEF, bridge.LAUNCH_REVIEW_REQUEST,
                         bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD):
                self.assertTrue((directory / (prefix + name)).is_file())
                self.assertFalse((directory / name).exists())
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._pinned_private_json(directory, prefix + bridge.LAUNCH_REVIEW,
                                            "f" * 64)

    def test_recorded_decisions_are_retained_before_explicit_fresh_retry(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            old_brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                          bridge._worker_brief_value(request, "Old instruction."))
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                       "endpoint": None, "profile_version_sha256": "d" * 64,
                       "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
            context = {"regular_identity": engine["identity"],
                       "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            old = bridge._launch_review_request({**request, "worker_brief_sha256": old_brief_sha},
                                                context, "reviewer", str(uuid.uuid4()))
            old_request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, old)
            rejection = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V1", "request_id": old["id"],
                         "request_sha256": old_request_sha, "reviewer": "reviewer",
                         "decision": "REJECT", "boundary": "Candidate only",
                         "evidence": "Instruction too broad", "falsifier": "Narrow the brief",
                         "unresolved_findings": ["instruction needs narrowing"]}
            old_response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, rejection)
            instruction = directory / "instruction.txt"
            instruction.write_text("Narrowed read-only dashboard status.")
            instruction.chmod(0o600)
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker", return_value=selection(profile))):
                recorded = bridge.record_launch_review(directory, old_request_sha,
                                                       old_response_sha)
                self.assertFalse(recorded["review_approved"])
                with self.assertRaisesRegex(graph.GraphError, "explicit retry"):
                    bridge.prepare_launch_review(
                        directory, "owner", "reviewer", request["handoff"], request["seq"],
                        request["paths"], None, "a" * 64, None, "b" * 64,
                        None, directory, directory, instruction)
                old_prefix = "graph-ge-retired-" + old["id"] + "-"
                os.replace(directory / bridge.WORKER_BRIEF,
                           directory / (old_prefix + bridge.WORKER_BRIEF))
                prepared = bridge.prepare_launch_review(
                    directory, "owner", "reviewer", request["handoff"], request["seq"],
                    request["paths"], None, "a" * 64, None, "b" * 64,
                    None, directory, directory, instruction, retry=True)
            self.assertNotEqual(prepared["request_id"], old["id"])
            self.assertNotEqual(prepared["worker_brief_sha256"], old_brief_sha)
            prefix = "graph-ge-retired-" + old["id"] + "-"
            for name in (bridge.WORKER_BRIEF, bridge.LAUNCH_REVIEW_REQUEST,
                         bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD):
                self.assertTrue((directory / (prefix + name)).is_file())
            self.assertFalse((directory / bridge.LAUNCH_REVIEW).exists())
            self.assertFalse((directory / bridge.LAUNCH_REVIEW_RECORD).exists())
            approval = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2",
                        "request_id": prepared["request_id"],
                        "request_sha256": prepared["request_sha256"],
                        "reviewer": "reviewer", "decision": "APPROVE",
                        "boundary": "Candidate only", "evidence": "Current scoped request",
                        "falsifier": "A changed source invalidates this review",
                        "unresolved_findings": [],
                        "decision_export_sha256": prepared["decision_export_sha256"]}
            approval_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, approval)
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker", return_value=selection(profile))):
                accepted = bridge.record_launch_review(directory, prepared["request_sha256"],
                                                       approval_sha)
                self.assertTrue(accepted["review_approved"])
                approved_prefix = "graph-ge-retired-" + prepared["request_id"] + "-"
                os.replace(directory / bridge.LAUNCH_REVIEW,
                           directory / (approved_prefix + bridge.LAUNCH_REVIEW))
                fresh = bridge.prepare_launch_review(
                    directory, "owner", "reviewer", request["handoff"], request["seq"],
                    request["paths"], None, "a" * 64, None, "b" * 64,
                    None, directory, directory, instruction, retry=True)
            self.assertNotEqual(fresh["request_id"], prepared["request_id"])
            for name in (bridge.WORKER_BRIEF, bridge.LAUNCH_REVIEW_REQUEST,
                         bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD):
                self.assertTrue((directory / (approved_prefix + name)).is_file())

    def test_retry_retires_brief_only_and_stale_pending_request(self):
        original = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                    "graph_sha256": "c" * 64, "owner": "owner"}
        for state in ("brief-only", "pending-v1", "pending-v2"):
            with self.subTest(state=state), tempfile.TemporaryDirectory(
                    dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                old_brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                              bridge._worker_brief_value(original, "Old instruction."))
                engine = {"identity": {"regular": True}, "data_dir": directory,
                          "reviewed_manifest_sha256": "a" * 64}
                dual_engine = {"identity": {"dual": True}}
                profile = {"provider": "qwen", "kind": "local", "model": "qwen-code",
                           "endpoint": None, "profile_version_sha256": "d" * 64,
                           "event_protocol": "GE_CLI_MANAGED_RUN_V1"}
                context = {"regular_identity": engine["identity"],
                           "dual_identity": dual_engine["identity"],
                           "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                           "project_id": "project-123", "ge_data_dir": str(directory),
                           **worker_context(profile)}
                pending = None
                if state.startswith("pending"):
                    pending_request = {**original, "worker_brief_sha256": old_brief_sha}
                    if state == "pending-v2":
                        pending_request["decision_export"] = bridge._decision_export(
                            pending_request, context)
                    pending = bridge._launch_review_request(
                        pending_request, context, "reviewer", str(uuid.uuid4()))
                    self.assertEqual(pending["kind"],
                                     "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2" if state == "pending-v2"
                                     else "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V1")
                    bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, pending)
                    prefix = "graph-ge-retired-" + pending["id"] + "-"
                    os.replace(directory / bridge.WORKER_BRIEF,
                               directory / (prefix + bridge.WORKER_BRIEF))
                current = {**original, "source_sha256": "f" * 64}
                instruction = directory / "instruction.txt"
                instruction.write_text("Current, narrower instruction.")
                instruction.chmod(0o600)
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_config", return_value=CONFIG),
                      patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                      patch.object(bridge, "_selected", return_value=(current, {}, {}, CLEAN_BASELINE, {})),
                      patch.object(bridge, "_select_worker", return_value=selection(profile))):
                    fresh = bridge.prepare_launch_review(
                        directory, "owner", "reviewer", current["handoff"], current["seq"],
                        current["paths"], None, "a" * 64, None, "b" * 64,
                        None, directory, directory, instruction, retry=True)
                self.assertNotEqual(fresh["worker_brief_sha256"], old_brief_sha)
                self.assertEqual(bridge._read(directory, bridge.LAUNCH_REVIEW_REQUEST)[
                    "source_sha256"], current["source_sha256"])
                if pending is None:
                    self.assertTrue((directory / (
                        f"graph-ge-orphan-{old_brief_sha[:16]}-0-" + bridge.WORKER_BRIEF)).is_file())
                else:
                    self.assertNotEqual(fresh["request_id"], pending["id"])
                    prefix = "graph-ge-retired-" + pending["id"] + "-"
                    self.assertTrue((directory / (prefix + bridge.WORKER_BRIEF)).is_file())
                    self.assertTrue((directory / (prefix + bridge.LAUNCH_REVIEW_REQUEST)).is_file())

    def test_retry_refuses_unrecorded_response(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            bridge._write(directory, bridge.LAUNCH_REVIEW, {"decision": "REJECT"})
            with self.assertRaisesRegex(graph.GraphError, "review-record"):
                bridge._retire_launch_review(directory)
            self.assertTrue((directory / bridge.LAUNCH_REVIEW).is_file())

    def test_selected_task_and_exact_paths_are_frozen(self):
        request = self.request()
        binding = {"source": "exact"}
        node = {"kind": "task", "authority": "engineering", "payload": {
            "title": "Bridge", "write_paths": request["paths"],
            "trace": {"acceptance": {"anchor": "bounded"}}}}
        value = {"graph": "value"}
        record = {"owner": "owner", "id": request["handoff"], "seq": 2,
                  "node": request["task"], "source_binding": binding, "head_sha": "head"}
        selected = {"action": "RESUME_HANDOFF", "node": request["task"],
                    "handoff": {"id": request["handoff"]}, "graph_sha256": graph.digest(value)}
        baseline = {"root": str(graph.ROOT), "files": {}, "dirty_paths": []}
        class Connection:
            def __enter__(self):
                return object()
            def __exit__(self, *_):
                return False
        with (patch.object(bridge.graph, "build", return_value=value),
              patch.object(bridge.graph, "validate", return_value=({request["task"]: node}, {}, [])),
              patch.object(bridge.graph_controller, "next_work", return_value=selected),
              patch.object(bridge.runtime, "connect", return_value=Connection()),
              patch.object(bridge.handoffs, "current_record", return_value=record),
              patch.object(bridge.runtime, "binding", return_value=binding),
              patch.object(bridge.product_tasks, "is_setup_task", return_value=True),
              patch.object(bridge.product_tasks, "is_development_task", return_value=False),
              patch.object(bridge.product_tasks, "is_reconciliation_task", return_value=False),
              patch.object(bridge.workspace, "snapshot", return_value=baseline)):
            frozen = bridge._selected(Path("/private/tmp"), "owner", request["handoff"], 2,
                                      request["paths"])[0]
            self.assertEqual(frozen["source_sha256"], graph.digest(binding))
            self.assertEqual(frozen["dispatch_id"], request["dispatch_id"])
            with self.assertRaises(graph.GraphError):
                bridge._selected(Path("/private/tmp"), "owner", request["handoff"], 2,
                                 ["scripts/masterpiece/not-declared.py"])
            with self.assertRaises(graph.GraphError):
                bridge._selected(Path("/private/tmp"), "wrong-owner", request["handoff"], 2,
                                 request["paths"])

    def test_reviewed_launcher_identity_is_required(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            os.chmod(root, 0o700)
            launcher = root / "launcher"
            launcher.write_bytes(b"#!/bin/sh\nexit 0\n")
            launcher.chmod(0o700)
            expected = hashlib.sha256(launcher.read_bytes()).hexdigest()
            with patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}):
                self.assertEqual(bridge._engine(launcher, expected, root, root,
                                                {"projectId": "project-123"})["launcher"], launcher)
            launcher.write_bytes(b"#!/bin/sh\nexit 1\n")
            with self.assertRaises(graph.GraphError):
                bridge._engine(launcher, expected, root, root, {"projectId": "project-123"})
            launcher.chmod(0o755)
            with self.assertRaises(graph.GraphError):
                bridge._engine(launcher, hashlib.sha256(launcher.read_bytes()).hexdigest(),
                               root, root, {"projectId": "project-123"})

    def test_plan_cannot_expand_worker_or_publication_scope(self):
        config = {"projectId": "project-123", "verification": [{"image": "node:24", "argv": ["node", "-v"]}]}
        objective = "Selected graph task. Candidate paths only: exact.py."
        plan = {"projectId": config["projectId"], "publication": "none",
                "objective": objective, "acceptance": ["Reviewed acceptance"],
                "verification": config["verification"], "snapshotId": "snapshot-123",
                "policyHash": "policy-123", "steps": [{"kind": "worker", "providerId": "qwen",
                    "dependsOn": [], "objective": objective + "\n\nWorkflow: implement"}]}
        self.assertIs(bridge.validate_plan(plan, config, objective, "Reviewed acceptance", "qwen"), plan)
        for change in ({"publication": "draft-pr"}, {"acceptance": []},
                       {"steps": plan["steps"] * 2}):
            altered = {**plan, **change}
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge.validate_plan(altered, config, objective, "Reviewed acceptance", "qwen")

    def test_out_of_scope_isolated_patch_never_becomes_brightpath_proposal(self):
        request = self.request()
        request.update(graph_sha256="g", workspace_sha256="w", owner="owner", seq=0)
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            run_id = "run-12345"
            run_workspace = data / "projects" / "project-123" / "workspaces" / run_id
            run_workspace.mkdir(parents=True)
            baseline = {"files": {"README.md": {"sha256": "a"}}}
            candidate = {"files": {"README.md": {"sha256": "b"}}}
            def git_result(_root, *args):
                return b"graph/run-12345\n" if args[0] == "symbolic-ref" else b"/same/common\n"
            run = {"id": run_id, "status": "succeeded", "workspace": str(run_workspace),
                   "branch": "graph/" + run_id, "plan": {}}
            for snapshot, changed in ((candidate, ["README.md"]), (baseline, [])):
                with (self.subTest(changed=changed),
                      patch.object(bridge.workspace, "git", side_effect=git_result),
                      patch.object(bridge.workspace, "snapshot", return_value=snapshot),
                      self.assertRaisesRegex(bridge.CandidateRefused, "empty or changed an undeclared path")
                      as refused):
                    bridge._candidate(request, {}, {}, baseline, {}, run, {}, data, "project-123")
                self.assertEqual(refused.exception.changed, changed)

    def test_capture_reads_materialized_links_as_their_git_entry(self):
        request = self.request()
        request.update(graph_sha256="g", workspace_sha256="w", owner="owner", seq=0)
        exact = request["paths"][0]
        link = {"kind": "symlink", "target": "../../.claude/skills/verify"}
        as_file = {"kind": "file", "mode": 0o644, "size": 27, "git_blob": "8869ff6",
                   "sha256": hashlib.sha256(b"../../.claude/skills/verify").hexdigest()}
        baseline = {"files": {".agents/skills/verify": link, exact: {"sha256": "a"}}}
        candidate = {"files": {".agents/skills/verify": as_file, exact: {"sha256": "b"}}}
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            run_id = "run-12345"
            run_workspace = data / "projects" / "project-123" / "workspaces" / run_id
            run_workspace.mkdir(parents=True)
            run = {"id": run_id, "status": "succeeded", "workspace": str(run_workspace),
                   "branch": "graph/" + run_id, "plan": {}}
            for setting, changed in ((b"false\n", None), (b"true\n", [".agents/skills/verify", exact])):
                def git_result(_root, *args):
                    return {"symbolic-ref": b"graph/run-12345\n", "config": setting}.get(args[0], b"/same/common\n")
                with (self.subTest(core_symlinks=setting),
                      patch.object(bridge.workspace, "git", side_effect=git_result),
                      patch.object(bridge.workspace, "snapshot", return_value=candidate),
                      self.assertRaises(graph.GraphError) as raised):
                    bridge._candidate(request, {}, {}, baseline, {}, run, {}, data, "project-123")
                if changed is None:  # Admitted: capture moves on to the source-drift check.
                    self.assertNotIsInstance(raised.exception, bridge.CandidateRefused)
                    self.assertIn("workspace changed during GE run", str(raised.exception))
                else:
                    self.assertIsInstance(raised.exception, bridge.CandidateRefused)
                    self.assertEqual(raised.exception.changed, changed)

    def test_store_receipt_binds_run_plan_branch_and_events(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            run_id = "run-12345"
            plan = {"id": "plan-123", "projectId": "project-123", "snapshotId": "snapshot-1",
                    "verification": [{"image": "node:24", "argv": ["node", "-v"]}]}
            run = {"id": run_id, "plan": plan, "status": "succeeded",
                   "branch": "graph/" + run_id,
                   "workspace": str(data / "projects/project-123/workspaces" / run_id),
                   "completion": {"automatedChecksPassed": True, "humanAcceptance": "pending"}}
            events = [{"id": str(i), "runId": run_id, "projectId": "project-123",
                       "type": kind, "data": payload}
                      for i, (kind, payload) in enumerate((
                          ("acceptance.pending_review", {}),
                          ("verification.completed", {"snapshotHash": "f" * 64,
                                                       "checks": [{"code": 0}]}),
                          ("publication.started", {"mode": "none", "snapshotHash": "f" * 64}),
                          ("run.succeeded", {})))]
            receipt = {"run": run, "events": events}
            self.assertIs(bridge.validate_run_receipt(receipt, run, plan, "project-123", data), receipt)
            self.assertEqual(bridge.validate_workspace_fingerprint(
                {"runId": run_id, "workspace": run["workspace"], "snapshotHash": "f" * 64},
                run, "f" * 64)["runId"], run_id)
            tampered = {"run": run, "events": [*events[:2],
                {**events[2], "data": {"mode": "none", "snapshotHash": "e" * 64}}, events[3]]}
            with self.assertRaisesRegex(graph.GraphError, "does not match passing verification"):
                bridge.validate_run_receipt(tampered, run, plan, "project-123", data)
            with self.assertRaisesRegex(graph.GraphError, "candidate bytes differ"):
                bridge.validate_workspace_fingerprint(
                    {"runId": run_id, "workspace": run["workspace"], "snapshotHash": "e" * 64},
                    run, "f" * 64)
            altered = {**run, "branch": "graph/another"}
            with self.assertRaisesRegex(graph.GraphError, "plan, branch, workspace"):
                bridge.validate_run_receipt({"run": altered, "events": events}, altered,
                                            plan, "project-123", data)
            with self.assertRaisesRegex(graph.GraphError, "successful unpublished"):
                bridge.validate_run_receipt({"run": run, "events": events[:-1]}, run,
                                            plan, "project-123", data)

    def test_stage_keeps_process_evidence_and_does_not_relaunch_same_log(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            launcher = directory / "launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf '{\"result\":true}\\n'\n")
            launcher.chmod(0o700)
            identity = hashlib.sha256(launcher.read_bytes()).hexdigest()
            ledger = {"state": "PREPARED", "process": None}
            engine = {"launcher": launcher, "launcher_sha256": identity,
                      "data_dir": directory, "ge_root": directory,
                      "config": {"projectId": "project-123"}, "identity": {"reviewed": True},
                      "reviewed_identity": {"reviewed": True}, "kind": "dual"}
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine["reviewed_manifest_path"] = manifest
            engine["reviewed_manifest_sha256"] = hashlib.sha256(manifest.read_bytes()).hexdigest()
            with (patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext())):
                output = bridge._invoke(directory, ledger, engine,
                                        ["dual-consult", "request.json"])
            self.assertEqual(output, {"result": True})
            self.assertIsNone(bridge._read(directory, bridge.LEDGER)["process"])
            self.assertEqual(ledger["last_process"]["exit_code"], 0)
            with (patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext())):
                with self.assertRaises(graph.GraphError):
                    bridge._invoke(directory, ledger, engine,
                                   ["dual-consult", "request.json"])

    def test_cooperative_cancel_is_retained_and_prevents_stage_spawn(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            ledger = {"state": "PLANNED", "process": None,
                      "controller": {"pid": os.getpid(), "birth": "owned"},
                      "request": self.request()}
            bridge._write(directory, bridge.LEDGER, ledger)
            with patch.object(runtime, "bridge_controller_alive", return_value=True):
                self.assertEqual(bridge.request_cancel(directory)["state"], "CANCEL_REQUESTED")
                self.assertTrue(bridge.request_cancel(directory)["reused"])
            with patch.object(bridge, "_assert_reviewed_engine", side_effect=AssertionError("spawned")):
                with patch.object(runtime, "lease", return_value=nullcontext()):
                    with self.assertRaisesRegex(graph.GraphError, "before stage dispatch"):
                        bridge._invoke(directory, ledger, {}, ["run", "plan-123"])
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["state"], "STAGE_CANCELLED")

    def test_owned_live_child_is_stopped_on_cancel_without_retry(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            launcher = directory / "regular-launcher"
            launcher.write_bytes(b"#!/bin/sh\nsleep 10\n")
            launcher.chmod(0o700)
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine = {"launcher": launcher,
                      "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "reviewed_manifest_path": manifest,
                      "reviewed_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest(),
                      "kind": "regular"}
            ledger = {"state": "PLANNED", "process": None, "request": self.request()}
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge, "_cancel_requested", side_effect=[False, True]),
                  patch.object(runtime, "lease", return_value=nullcontext())):
                with self.assertRaisesRegex(graph.GraphError, "stage was cancelled|stop was not proven"):
                    bridge._invoke(directory, ledger, engine, ["run", "plan-123"])
            self.assertIn(ledger["state"], {"STAGE_CANCELLED", "RECONCILE_REQUIRED"})
            if ledger["state"] == "STAGE_CANCELLED":
                self.assertIsNone(ledger["process"])
                self.assertTrue(ledger["process_history"][-1]["cancelled"])
            else:
                self.assertIsNotNone(ledger["process"])
                self.assertFalse(ledger.get("candidate_sha256"))

    def test_run_start_id_is_retained_before_terminal_acknowledgement(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            launcher = directory / "regular-launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf 'Run run-12345\\n' >&2\nprintf '{\"id\":\"run-12345\"}\\n'\n")
            launcher.chmod(0o700)
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine = {"launcher": launcher, "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "ge_root": directory, "config": {"projectId": "project-123"},
                      "identity": {"reviewed": True}, "reviewed_identity": {"reviewed": True},
                      "kind": "regular", "reviewed_manifest_path": manifest,
                      "reviewed_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest()}
            ledger = {"state": "PLANNED", "process": None}
            with (patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext())):
                bridge._invoke(directory, ledger, engine, ["run", "plan-123", "--scope-sha256", "a" * 64])
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["run_id_candidate"], "run-12345")

    def test_learning_requires_real_review_and_archive_preserves_history(self):
        from scripts.masterpiece import graph_completion
        from scripts.masterpiece import graph_scopes
        with (patch.object(graph_completion, "observe", return_value={"tasks": [], "binding": {}}),
              patch.object(graph_scopes, "observe", return_value={"state": "NO_OPEN_SCOPE"})):
            with self.assertRaisesRegex(graph.GraphError, "independent BrightPath review"):
                bridge._reviewed_outcome(Path("/private/tmp"), "GRAPH-AGENT-LAUNCH")
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            ledger = {"request": {"handoff": "handoff-123"}, "state": "FEEDBACK_RECORDED"}
            bridge._write(directory, bridge.LEDGER, ledger)
            bridge._write(directory, "graph-ge-feedback.json", {"outcome": "reviewed"})
            archived = Path(bridge._archive(directory, ledger))
            self.assertTrue(archived.is_file())
            self.assertFalse((directory / bridge.LEDGER).exists())
            self.assertTrue((directory / archived.name.replace(bridge.LEDGER, "graph-ge-feedback.json")).is_file())

    def test_interrupted_feedback_archive_replays_exact_manifest(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            consultation_sha = bridge._write(directory, "graph-ge-dual-result.json", {"ready": True})
            feedback = {"run_id": "run-12345", "candidate_sha256": "a" * 64,
                        "dispatch_id": "GRAPH-AGENT-LAUNCH/handoff-123/2",
                        "dual_consultation_sha256": consultation_sha,
                        "outcome": {"state": "REVIEW_REJECTED"}}
            feedback_sha = bridge._write(directory, "graph-ge-feedback.json", feedback)
            bridge._write(directory, "graph-ge-outcome-record.stdout", {"eventId": "event-123"})
            ledger = {"request": {"handoff": "handoff-123",
                                  "dispatch_id": feedback["dispatch_id"]},
                      "state": "FEEDBACK_RECORDED", "feedback_sha256": feedback_sha,
                      "consultation_sha256": consultation_sha,
                      "candidate_sha256": feedback["candidate_sha256"],
                      "run_id": feedback["run_id"], "runtime_identity": {"reviewed": True},
                      "process": None}
            bridge._write(directory, bridge.LEDGER, ledger)
            original = os.replace
            def interrupt(source, destination):
                if Path(source).name == "graph-ge-outcome-record.stdout":
                    raise OSError("interrupted after feedback was moved")
                return original(source, destination)
            with patch.object(bridge.os, "replace", side_effect=interrupt):
                with self.assertRaisesRegex(OSError, "interrupted after feedback"):
                    bridge._archive(directory, ledger)
            retained = bridge._read(directory, bridge.LEDGER)
            feedback_name = "graph-ge-feedback.json"
            self.assertFalse((directory / feedback_name).exists())
            self.assertEqual(bridge._retained_artifact(
                directory, retained, feedback_name, retained["archive_manifest"][feedback_name])[0],
                directory / (bridge._archive_prefix(retained) + feedback_name))
            event = {"id": "event-123", "data": {"status": "UNVERIFIED_EXTERNAL_CLAIM",
                                                   "feedback": feedback}}
            with (patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=({"identity": {"reviewed": True}}, {})),
                  patch.object(bridge, "_feedback_event", return_value=event),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("event must be reused")),
                  patch.object(bridge.runtime, "lease", side_effect=lambda *_args, **_kw: nullcontext())):
                result = bridge._recover_feedback(directory, retained, Path("/launcher"), "c" * 64,
                                                  Path("/dual"), "d" * 64, Path("/manifest"),
                                                  Path("/data"), Path("/ge"))
            archived = Path(result["archive"])
            self.assertTrue(archived.is_file())
            self.assertFalse((directory / bridge.LEDGER).exists())
            for name, digest in retained["archive_manifest"].items():
                self.assertEqual(bridge._hash_file(
                    directory / (bridge._archive_prefix(retained) + name)), digest)

    def test_feedback_intent_without_pid_recovers_through_idempotent_event(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            feedback = {"run_id": "run-12345", "candidate_sha256": "a" * 64,
                        "dispatch_id": "GRAPH-AGENT-LAUNCH/handoff-123/2",
                        "dual_consultation_sha256": "", "outcome": {"state": "REVIEW_REJECTED"}}
            consultation_sha = bridge._write(directory, "graph-ge-dual-result.json", {"ready": True})
            feedback["dual_consultation_sha256"] = consultation_sha
            feedback_sha = bridge._write(directory, "graph-ge-feedback.json", feedback)
            arguments = ["outcome-record", str(directory / "graph-ge-feedback.json"),
                         str(directory / "graph-ge-dual-result.json")]
            ledger = {"request": {"handoff": "handoff-123",
                                  "dispatch_id": feedback["dispatch_id"]},
                      "state": "DISPATCH_INTENT", "feedback_sha256": feedback_sha,
                      "consultation_sha256": consultation_sha,
                      "candidate_sha256": feedback["candidate_sha256"],
                      "run_id": feedback["run_id"], "runtime_identity": {"reviewed": True},
                      "process": {"stage": "outcome-record", "pid": None,
                                  "argv_sha256": graph.digest(arguments)}}
            bridge._write(directory, bridge.LEDGER, ledger)
            event = {"id": "event-123", "data": {"status": "UNVERIFIED_EXTERNAL_CLAIM",
                                                   "feedback": feedback}}
            response = {"eventId": event["id"], "status": "UNVERIFIED_EXTERNAL_CLAIM",
                        "feedbackCanonicalSha256": "b" * 64,
                        "routingEligible": False, "promotionEligible": False,
                        "completionAuthority": False}
            def invoke(_directory, current, _engine, actual, *, recovery=False):
                self.assertTrue(recovery)
                self.assertEqual(actual, arguments)
                current.update(state="STAGE_COMPLETED", process=None)
                bridge._write(directory, bridge.LEDGER, current)
                return response
            with (patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=({"identity": {"reviewed": True}}, {})),
                  patch.object(bridge, "_feedback_event", side_effect=[None, event]),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge.runtime, "lease", side_effect=lambda *_args, **_kw: nullcontext()),
                  patch.object(bridge.runtime, "process_birth", return_value="birth")):
                result = bridge._recover_feedback(directory, ledger, Path("/launcher"), "c" * 64,
                                                  Path("/dual"), "d" * 64, Path("/manifest"),
                                                  Path("/data"), Path("/ge"))
            self.assertEqual(result["event_id"], event["id"])
            self.assertTrue(Path(result["archive"]).is_file())

    def test_feedback_intent_without_pid_and_with_logs_retains_fence(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            consultation_sha = bridge._write(directory, "graph-ge-dual-result.json", {"ready": True})
            feedback = {"run_id": "run-12345", "candidate_sha256": "a" * 64,
                        "dispatch_id": "GRAPH-AGENT-LAUNCH/handoff-123/2",
                        "dual_consultation_sha256": consultation_sha,
                        "outcome": {"state": "REVIEW_REJECTED"}}
            feedback_sha = bridge._write(directory, "graph-ge-feedback.json", feedback)
            (directory / "graph-ge-outcome-record.stdout").write_bytes(b"")
            (directory / "graph-ge-outcome-record.stdout").chmod(0o600)
            arguments = ["outcome-record", str(directory / "graph-ge-feedback.json"),
                         str(directory / "graph-ge-dual-result.json")]
            ledger = {"request": {"handoff": "handoff-123",
                                  "dispatch_id": feedback["dispatch_id"]},
                      "state": "DISPATCH_INTENT", "feedback_sha256": feedback_sha,
                      "consultation_sha256": consultation_sha,
                      "candidate_sha256": feedback["candidate_sha256"],
                      "run_id": feedback["run_id"], "runtime_identity": {"reviewed": True},
                      "process": {"stage": "outcome-record", "pid": None,
                                  "argv_sha256": graph.digest(arguments)}}
            bridge._write(directory, bridge.LEDGER, ledger)
            for event in (None, {"id": "event-123"}):
                with self.subTest(event_present=event is not None):
                    with (patch.object(bridge, "_config", return_value=CONFIG),
                          patch.object(bridge, "_reviewed_engines", return_value=({"identity": {"reviewed": True}}, {})),
                          patch.object(bridge, "_feedback_event", return_value=event),
                          patch.object(bridge, "_invoke", side_effect=AssertionError("must not retry unknown child")),
                          patch.object(bridge.runtime, "lease", side_effect=lambda *_args, **_kw: nullcontext())):
                        with self.assertRaisesRegex(graph.GraphError, "untracked"):
                            bridge._recover_feedback(directory, ledger, Path("/launcher"), "c" * 64,
                                                     Path("/dual"), "d" * 64, Path("/manifest"),
                                                     Path("/data"), Path("/ge"))
            self.assertEqual(bridge._read(directory, bridge.LEDGER), ledger)

    def test_completion_proof_requires_store_and_recovery(self):
        from scripts.masterpiece import graph_scopes
        class Connection:
            def __enter__(self):
                return object()
            def __exit__(self, *_):
                return False
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            candidate = {"task": "GRAPH-AGENT-LAUNCH", "handoff": "handoff-123"}
            decisions = self.result()
            run = {"id": "run-12345", "status": "succeeded"}
            candidate_sha = bridge._write(directory, "graph-ge-candidate.json", candidate)
            decisions_sha = bridge._write(directory, "graph-ge-dual-result.json", decisions)
            dual_stdout_sha = bridge._write(directory, "graph-ge-dual-consult.stdout", decisions)
            run_sha = bridge._write(directory, "graph-ge-run.stdout", run)
            ledger = {"state": "CANDIDATE_REVIEW_REQUIRED", "request": self.request(),
                      "process": None, "candidate_sha256": candidate_sha,
                      "consultation_sha256": decisions_sha, "run_id": run["id"],
                      "fingerprint_stdout_kind": "original",
                      "launcher_sha256": "c" * 64,
                      "runtime_identity": {"launcher_sha256": "c" * 64},
                      "process_history": [{"stage": "dual-consult", "exit_code": 0,
                                           "stdout_sha256": dual_stdout_sha},
                                          {"stage": "run", "exit_code": 0, "stdout_sha256": run_sha}]}
            bridge._write(directory, bridge.LEDGER, ledger)
            scope = {"id": "scope-123", "request_sha": "d" * 64,
                     "request": json.dumps({"proposal": candidate})}
            applied = [{"id": scope["id"], "request_sha256": scope["request_sha"],
                        "purpose": "IMPLEMENTATION", "application": "MATCHES_PROPOSAL",
                        "reconciliations": []}]
            with (patch.object(bridge.runtime, "connect", return_value=Connection()),
                  patch.object(graph_scopes, "rows", return_value=[scope]),
                  patch.object(bridge, "MANAGED_DISPATCH_ENABLED", True)):
                with self.assertRaisesRegex(graph.GraphError, "missing retained evidence"):
                    bridge.completion_proof(directory, "GRAPH-AGENT-LAUNCH", applied)
                (directory / "graph-ge-run.stdout").write_text('{"status":"failed"}')
                with self.assertRaisesRegex(graph.GraphError, "missing retained evidence"):
                    bridge.completion_proof(directory, "GRAPH-AGENT-LAUNCH", applied)

    def test_live_dispatch_refuses_unpinned_runtime_before_creating_a_record(self):
        self.assertTrue(bridge.MANAGED_DISPATCH_ENABLED)
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  self.assertRaisesRegex(graph.GraphError, "reviewed GE launcher path")):
                bridge.launch(directory, "owner", "handoff", 0, [], Path("/missing"), "a" * 64,
                              Path("/missing-dual"), "b" * 64, Path("/missing-manifest"),
                              Path("/private/tmp"), Path("/private/tmp"))
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_retained_bridge_fences_graph_writer_and_selects_recovery(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            (directory / "execution.lock").touch(mode=0o600)
            bridge._write(directory, bridge.LEDGER,
                          {"state": "RUNNING", "request": {"task": "GRAPH-AGENT-LAUNCH"},
                           "controller": {"pid": 999999, "birth": "old"},
                           "process": {"stage": "run", "pid": 999998}})
            selected = graph_controller.select_work(directory, {}, {})
            self.assertEqual(selected["action"], "RECONCILE_GE_BRIDGE")
            self.assertFalse(selected["automatic_retry"])
            with (patch.object(runtime, "rows", return_value=[]),
                  patch.object(runtime, "storage_growth"),
                  self.assertRaisesRegex(graph.GraphError, "GE bridge has retained work")):
                with runtime.lease(directory):
                    pass

    def test_reviewed_manifest_pin_rejects_profile_drift(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            manifest = directory / "reviewed-ge.json"
            identity = {"launcher_sha256": "a" * 64}
            bridge._write(directory, manifest.name,
                          {"schema_version": 1, "review_state": "REVIEWED",
                           "regular_identity": identity, "dual_identity": identity,
                           "ge_data_dir": str(directory)})
            with patch.object(bridge, "_engine", side_effect=[
                    {"launcher": Path("/regular"), "identity": identity},
                    {"launcher": Path("/dual"), "identity": {"launcher_sha256": "b" * 64}}]):
                with self.assertRaisesRegex(graph.GraphError, "differs from reviewed manifest"):
                    bridge._reviewed_engines(directory, Path("/regular"), "a" * 64,
                                             Path("/dual"), "b" * 64,
                                             directory, directory, {}, manifest)
            with patch.object(bridge, "_engine", side_effect=[
                    {"launcher": Path("/regular"), "identity": identity},
                    {"launcher": Path("/dual"), "identity": identity}]):
                with self.assertRaisesRegex(graph.GraphError, "source pin"):
                    bridge._reviewed_engines(directory, Path("/regular"), "a" * 64,
                                             Path("/dual"), "b" * 64,
                                             directory, directory, {}, manifest)

    def test_readonly_store_discovery_is_project_and_plan_bound(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            store = data / "projects/project-123/runs.sqlite"
            store.parent.mkdir(parents=True)
            with sqlite3.connect(store) as db:
                db.execute("CREATE TABLE runs(id TEXT,project_id TEXT,json TEXT)")
                db.execute("CREATE TABLE run_events(project_id TEXT,run_id TEXT,seq INTEGER,json TEXT)")
                item = {"id": "run-12345", "plan": {"id": "plan-123"}}
                db.execute("INSERT INTO runs VALUES(?,?,?)",
                           (item["id"], "project-123", json.dumps(item)))
                db.execute("INSERT INTO run_events VALUES(?,?,?,?)",
                           ("project-123", item["id"], 1,
                            json.dumps({"id": "event-1", "runId": item["id"]})))
                db.execute("INSERT INTO runs VALUES(?,?,?)",
                           ("other", "other-project", json.dumps({"plan": {"id": "plan-123"}})))
            db.close()
            self.assertEqual(len(bridge._stored_runs(data, "project-123", "plan-123")), 1)
            self.assertEqual(bridge._stored_runs(data, "project-123", "another-plan"), [])

    def test_terminal_recovery_replays_v1_and_v2_reviews_before_consultation(self):
        for version in ("v1", "v2"):
            with self.subTest(version=version), tempfile.TemporaryDirectory(
                    dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                selected = {**self.request(), "owner": "owner", "title": "Selected task",
                            "handoff_head": "head-123", "graph_sha256": "c" * 64}
                brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                          bridge._worker_brief_value(selected, "Bounded work."))
                profile = {"provider": "qwen", "model": "qwen-code"}
                context = {"regular_identity": {"pinned": "regular"},
                           "dual_identity": {"pinned": "dual"},
                           "reviewed_manifest_sha256": "d" * 64,
                           "project_id": "project-123", "ge_data_dir": str(directory),
                           **worker_context(profile)}
                request = {**selected, "worker_brief_sha256": brief_sha}
                if version == "v2":
                    request["decision_export"] = bridge._decision_export(request, context)
                reviewed = bridge._launch_review_request(
                    request, context, "reviewer", str(uuid.uuid4()))
                review_request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, reviewed)
                response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2" if version == "v2"
                            else "GRAPH_GE_LAUNCH_REVIEW_V1",
                            "request_id": reviewed["id"], "request_sha256": review_request_sha,
                            "reviewer": "reviewer", "decision": "APPROVE",
                            "boundary": "Candidate only", "evidence": "Exact export inspected",
                            "falsifier": "Changed source or metadata", "unresolved_findings": [],
                            **({"decision_export_sha256": graph.digest(request["decision_export"])}
                               if version == "v2" else {})}
                review_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
                record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                    {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1", "request_id": reviewed["id"],
                     "request_sha256": review_request_sha, "response_sha256": review_sha,
                     "worker_brief_sha256": brief_sha, "reviewer": "reviewer",
                     "decision": "APPROVE"})
                request.update(launch_review_request_sha256=review_request_sha,
                               launch_review_sha256=review_sha,
                               launch_review_record_sha256=record_sha)
                if version == "v2":
                    request["export_review_sha256"] = review_sha
                ledger = {"state": "RECONCILE_REQUIRED", "process": None,
                          "request": request, "launch_review_context": context,
                          "plan_id": "plan-123", "runtime_identity": context["regular_identity"],
                          "ge_data_dir": str(directory), "brightpath_project_id": "project-123"}
                bridge._write(directory, bridge.LEDGER, ledger)
                bridge._write(directory, "graph-ge-dual-result.json", {})
                receipt = {"run": {"id": "run-123", "plan": {"id": "plan-123"},
                                   "status": "failed"}, "events": []}
                engine = {"identity": context["regular_identity"], "data_dir": directory,
                          "reviewed_manifest_sha256": context["reviewed_manifest_sha256"]}
                dual_engine = {"identity": context["dual_identity"]}
                class ConsultationReached(Exception):
                    pass
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_config", return_value=CONFIG),
                      patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                      patch.object(bridge, "_select_worker",
                                   side_effect=AssertionError("recovery re-probed a worker")),
                      patch.object(bridge, "_stored_runs", return_value=[receipt]),
                      patch.object(bridge, "_selected", return_value=(dict(selected), {}, {}, CLEAN_BASELINE, {})),
                      patch.object(bridge, "require_dual_proceed", side_effect=ConsultationReached),
                      self.assertRaises(ConsultationReached)):
                    bridge.reconcile(directory, None, None, None, None,
                                     None, directory, directory)
                self.assertEqual(bridge._read(directory, bridge.LEDGER), ledger)

    def test_run_recovery_selection_replay_holds_recovery_authority(self):
        for version in ("v2",):
            with self.subTest(version=version), tempfile.TemporaryDirectory(
                    dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                runtime.initialize(directory)
                selected = {**self.request(), "owner": "owner", "title": "Selected task",
                            "handoff_head": "head-123", "graph_sha256": "c" * 64}
                brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                          bridge._worker_brief_value(selected, "Bounded work."))
                profile = {"provider": "qwen", "model": "qwen-code"}
                context = {"regular_identity": {"pinned": "regular"},
                           "dual_identity": {"pinned": "dual"},
                           "reviewed_manifest_sha256": "d" * 64,
                           "project_id": "project-123", "ge_data_dir": str(directory),
                           **worker_context(profile)}
                request = {**selected, "worker_brief_sha256": brief_sha}
                if version == "v2":
                    request["decision_export"] = bridge._decision_export(request, context)
                reviewed = bridge._launch_review_request(
                    request, context, "reviewer", str(uuid.uuid4()))
                review_request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, reviewed)
                response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V2" if version == "v2"
                            else "GRAPH_GE_LAUNCH_REVIEW_V1",
                            "request_id": reviewed["id"], "request_sha256": review_request_sha,
                            "reviewer": "reviewer", "decision": "APPROVE",
                            "boundary": "Candidate only", "evidence": "Exact export inspected",
                            "falsifier": "Changed source or metadata", "unresolved_findings": [],
                            **({"decision_export_sha256": graph.digest(request["decision_export"])}
                               if version == "v2" else {})}
                review_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
                record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                    {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1", "request_id": reviewed["id"],
                     "request_sha256": review_request_sha, "response_sha256": review_sha,
                     "worker_brief_sha256": brief_sha, "reviewer": "reviewer",
                     "decision": "APPROVE"})
                request.update(launch_review_request_sha256=review_request_sha,
                               launch_review_sha256=review_sha,
                               launch_review_record_sha256=record_sha)
                if version == "v2":
                    request["export_review_sha256"] = review_sha
                ledger = {"state": "RECONCILE_REQUIRED", "process": None,
                          "request": request, "launch_review_context": context,
                          "plan_id": "plan-123", "runtime_identity": context["regular_identity"],
                          "ge_data_dir": str(directory), "brightpath_project_id": "project-123"}
                bridge._write(directory, bridge.LEDGER, ledger)
                bridge._write(directory, "graph-ge-dual-result.json", {})
                receipt = {"run": {"id": "run-123", "plan": {"id": "plan-123"},
                                   "status": "failed"}, "events": []}
                engine = {"identity": context["regular_identity"], "data_dir": directory,
                          "reviewed_manifest_sha256": context["reviewed_manifest_sha256"]}
                dual_engine = {"identity": context["dual_identity"]}
                class ConsultationReached(Exception):
                    pass
                authorities = []

                def replay(*_args):  # Real nested lease under the dead controller's fenced ledger.
                    with runtime.lease(directory, admit_work=False):
                        pass
                    authorities.append(runtime._BRIDGE_AUTHORITY.get())
                    return dict(selected), {}, {}, CLEAN_BASELINE, {}

                with (patch.object(bridge, "_config", return_value=CONFIG),
                      patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                      patch.object(bridge, "_select_worker",
                                   side_effect=AssertionError("recovery re-probed a worker")),
                      patch.object(bridge, "_stored_runs", return_value=[receipt]),
                      patch.object(bridge, "_selected", side_effect=replay),
                      patch.object(bridge, "require_dual_proceed", side_effect=ConsultationReached),
                      self.assertRaises(ConsultationReached)):
                    bridge.reconcile(directory, None, None, None, None,
                                     None, directory, directory)
                self.assertEqual(bridge._read(directory, bridge.LEDGER), ledger)
                self.assertEqual(authorities, ["recovery"])

    def test_reconcile_archives_only_a_dispatch_without_managed_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            ledger = {"state": "PREPARED", "request": {"task": "GRAPH-AGENT-LAUNCH",
                      "handoff": "handoff-123", "dispatch_id": "dispatch-123"},
                      "process": None, "plan_id": None, "runtime_identity": {"pinned": True},
                      "ge_data_dir": str(directory), "brightpath_project_id": "project-123"}
            bridge._write(directory, bridge.LEDGER, ledger)
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[])):
                result = bridge.reconcile(directory, None, None, None, None,
                                          None, directory, directory)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertFalse((directory / bridge.LEDGER).exists())
            self.assertTrue(Path(result["archive"]).is_file())

    def test_pidless_stage_logs_retain_uncertain_child_fence(self):
        for stage, stem, suffix in (("dual-consult", "graph-ge-", ".stdout"),
                                    ("plan", "graph-ge-", ".stderr"),
                                    ("run", "graph-ge-", ".stdout"),
                                    ("run-receipt", "graph-ge-recovery-", ".stderr"),
                                    ("workspace-fingerprint", "graph-ge-", ".stdout")):
            with self.subTest(stage=stage), tempfile.TemporaryDirectory(
                    dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                ledger = {"state": "DISPATCH_INTENT", "request": {"task": "GRAPH-AGENT-LAUNCH"},
                          "process": {"stage": stage, "pid": None}, "plan_id": "plan-123"}
                bridge._write(directory, bridge.LEDGER, ledger)
                log = directory / (stem + stage + suffix)
                log.write_bytes(b"")
                log.chmod(0o600)
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_stored_runs", side_effect=AssertionError(
                          "must not infer child status from GE run store")),
                      self.assertRaisesRegex(graph.GraphError, "untracked")):
                    bridge.reconcile(directory, None, None, None, None,
                                     None, directory, directory)
                self.assertEqual(bridge._read(directory, bridge.LEDGER), ledger)
                self.assertFalse((directory / "graph-ge-reconciliation.json").exists())

    def test_pidless_stage_without_logs_can_abort_before_spawn(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            ledger = {"state": "DISPATCH_INTENT", "request": {"task": "GRAPH-AGENT-LAUNCH",
                      "handoff": "handoff-123", "dispatch_id": "dispatch-123"},
                      "process": {"stage": "plan", "pid": None}, "plan_id": None,
                      "runtime_identity": {"pinned": True}, "ge_data_dir": str(directory),
                      "brightpath_project_id": "project-123"}
            bridge._write(directory, bridge.LEDGER, ledger)
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[])):
                result = bridge.reconcile(directory, None, None, None, None,
                                          None, directory, directory)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertTrue(Path(result["archive"]).is_file())

    def test_terminal_failure_disposition_requires_no_publication(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run = {"id": "run-12345", "plan": plan, "status": "failed",
                   "workspace": str(data / "projects/project-123/workspaces/run-12345"),
                   "branch": "graph/run-12345"}
            managed = Path(run["workspace"])
            managed.mkdir(parents=True)
            event = {"id": "stop", "runId": run["id"], "projectId": "project-123",
                     "type": "run.stopped", "data": {"status": "failed"}}
            receipt = {"run": run, "events": [event]}
            def git_identity(_root, *args):
                return b"graph/run-12345\n" if args[0] == "symbolic-ref" else b"/same/common\n"
            with patch.object(bridge.workspace, "git", side_effect=git_identity):
                disposition = bridge._terminal_failure_disposition(
                    receipt, run, plan, data, "project-123")
            self.assertFalse(disposition["automatic_retry"])
            self.assertFalse(disposition["brightpath_scope_imported"])
            self.assertTrue(disposition["workspace_retained"])
            with (patch.object(bridge.workspace, "git", return_value=b"wrong\n"),
                  self.assertRaisesRegex(graph.GraphError, "branch or repository changed")):
                bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")
            with self.assertRaisesRegex(graph.GraphError, "uncertain side effects"):
                bridge._terminal_failure_disposition(
                    {"run": run, "events": [event, {**event, "type": "publication.started"}]},
                    run, plan, data, "project-123")
            with self.assertRaisesRegex(graph.GraphError, "uncommitted"):
                bridge._terminal_failure_disposition(
                    receipt, {**run, "commit": "unexpected"}, plan, data, "project-123")
            managed.rmdir()
            with self.assertRaisesRegex(graph.GraphError, "not retained"):
                bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")
            self.assertFalse(bridge._terminal_failure_disposition(
                receipt, {**run, "workspace": None}, plan, data,
                "project-123")["workspace_retained"])
            managed.symlink_to(data)
            with self.assertRaisesRegex(graph.GraphError, "not retained"):
                bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")

    def test_failed_run_reconciliation_archives_exact_disposition(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            request = {**self.request(), "owner": "owner", "title": "Selected task"}
            snapshot = {"files": {}, "git": {"head": "0" * 40}}
            request["workspace_sha256"] = graph.digest(snapshot)
            decisions = self.result()
            for kind in ("laya", "jev"):
                decisions["observations"][kind]["choices"]["dispatch"] = "proceed"
            preflight = bridge._dual_preflight(decisions, request)
            bridge._write(directory, "graph-ge-dual-result.json", decisions)
            preflight_sha = bridge._write(directory, "graph-ge-preflight.json", preflight)
            ledger = {"state": "RECONCILE_REQUIRED", "request": request, "process": None,
                      "plan_id": "plan-123", "runtime_identity": {"pinned": True},
                      "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
                      "preflight_sha256": preflight_sha}
            bridge._write(directory, bridge.LEDGER, ledger)
            plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run = {"id": "run-12345", "plan": plan, "status": "failed",
                   "workspace": str(directory / "projects/project-123/workspaces/run-12345"),
                   "branch": "graph/run-12345"}
            Path(run["workspace"]).mkdir(parents=True)
            receipt = {"run": run, "events": [{"id": "stop", "runId": run["id"],
                       "projectId": "project-123", "type": "run.stopped",
                       "data": {"status": "failed"}}]}
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[receipt]),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, snapshot, {})),
                  patch.object(bridge, "validate_plan", return_value=plan),
                  patch.object(bridge.workspace, "git", side_effect=lambda _root, *args:
                      b"graph/run-12345\n" if args[0] == "symbolic-ref" else b"/same/common\n"),
                  patch.object(bridge.workspace, "snapshot", return_value=snapshot)):
                result = bridge.reconcile(directory, None, None, None, None,
                                          None, directory, directory)
            self.assertEqual(result["state"], "TERMINAL_FAILURE_DISPOSED")
            self.assertFalse(result["automatic_retry"])
            self.assertFalse((directory / bridge.LEDGER).exists())
            self.assertTrue(Path(result["archive"]).is_file())

    def test_failed_run_reconciliation_hands_the_dispatch_head_to_disposition(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            request = {**self.request(), "owner": "owner", "title": "Selected task"}
            snapshot = {"files": {}, "git": {"head": "a1" * 20}}
            request["workspace_sha256"] = graph.digest(snapshot)
            decisions = self.result()
            for kind in ("laya", "jev"):
                decisions["observations"][kind]["choices"]["dispatch"] = "proceed"
            preflight = bridge._dual_preflight(decisions, request)
            bridge._write(directory, "graph-ge-dual-result.json", decisions)
            preflight_sha = bridge._write(directory, "graph-ge-preflight.json", preflight)
            bridge._write(directory, bridge.LEDGER, {
                "state": "RECONCILE_REQUIRED", "request": request, "process": None,
                "plan_id": "plan-123", "runtime_identity": {"pinned": True},
                "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
                "preflight_sha256": preflight_sha})
            plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run = {"id": "run-12345", "plan": plan, "status": "failed", "workspace": None}
            receipt = {"run": run, "events": []}
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            seen = []

            def disposition(*args, **kwargs):
                seen.append(kwargs.get("expected_head"))
                return {"kind": "GE_TERMINAL_FAILURE_DISPOSITION_V1", "run": run["id"]}

            with (patch.object(runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[receipt]),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, snapshot, {})),
                  patch.object(bridge, "validate_plan", return_value=plan),
                  patch.object(bridge, "_terminal_failure_disposition", side_effect=disposition),
                  patch.object(bridge.workspace, "snapshot", return_value=snapshot)):
                result = bridge.reconcile(directory, None, None, None, None, None, directory, directory)
            self.assertEqual(result["state"], "TERMINAL_FAILURE_DISPOSED")
            self.assertEqual(seen, ["a1" * 20])

    def test_success_recovery_reuses_retained_verified_fingerprint(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            request = {**self.request(), "owner": "owner", "title": "Selected task"}
            snapshot = {"files": {}}
            request["workspace_sha256"] = graph.digest(snapshot)
            decisions = self.result()
            for kind in ("laya", "jev"):
                decisions["observations"][kind]["choices"]["dispatch"] = "proceed"
            preflight = bridge._dual_preflight(decisions, request)
            bridge._write(directory, "graph-ge-dual-result.json", decisions)
            preflight_sha = bridge._write(directory, "graph-ge-preflight.json", preflight)
            run_id = "run-12345"
            run_workspace = str(directory / "projects/project-123/workspaces" / run_id)
            fingerprint = {"runId": run_id, "workspace": run_workspace,
                           "snapshotHash": "f" * 64}
            stdout_sha = bridge._write(directory, "graph-ge-workspace-fingerprint.stdout", fingerprint)
            ledger = {"state": "RECONCILE_REQUIRED", "request": request, "process": None,
                      "plan_id": "plan-123", "runtime_identity": {"pinned": True},
                      "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
                      "preflight_sha256": preflight_sha,
                      "process_history": [{"stage": "workspace-fingerprint", "exit_code": 0,
                                           "stdout_sha256": stdout_sha}]}
            bridge._write(directory, bridge.LEDGER, ledger)
            plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run = {"id": run_id, "status": "succeeded", "plan": plan,
                   "workspace": run_workspace, "branch": "graph/" + run_id}
            receipt = {"run": run, "events": []}
            proposal = {"task": request["task"], "handoff": request["handoff"]}
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(runtime, "lease", return_value=nullcontext()),
                  patch.object(runtime, "process_birth", return_value="live"),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[receipt]),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, snapshot, {})),
                  patch.object(bridge, "validate_plan", return_value=plan),
                  patch.object(bridge, "validate_run_receipt", return_value=receipt),
                  patch.object(bridge, "_verified_snapshot_hash", return_value="f" * 64),
                  patch.object(bridge, "_candidate", return_value=proposal),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("reran GE")),
                  patch.object(bridge.workspace, "snapshot", return_value=snapshot)):
                result = bridge.reconcile(directory, None, None, None, None,
                                          None, directory, directory)
            self.assertEqual(result["state"], "CANDIDATE_REVIEW_REQUIRED")
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["fingerprint_stdout_kind"],
                             "original")
            self.assertEqual(bridge._read(directory, "graph-ge-workspace-fingerprint.json"),
                             fingerprint)


    def reconcile_candidate(self, directory, capture_effect, events=()):
        """Reconcile a succeeded run whose candidate capture raises capture_effect."""
        request = {**self.request(), "owner": "owner", "title": "Selected task"}
        snapshot = {"files": {}}
        request["workspace_sha256"] = graph.digest(snapshot)
        decisions = self.result()
        for kind in ("laya", "jev"):
            decisions["observations"][kind]["choices"]["dispatch"] = "proceed"
        preflight = bridge._dual_preflight(decisions, request)
        bridge._write(directory, "graph-ge-dual-result.json", decisions)
        preflight_sha = bridge._write(directory, "graph-ge-preflight.json", preflight)
        run_id = "run-12345"
        run_workspace = str(directory / "projects/project-123/workspaces" / run_id)
        bridge._write(directory, bridge.LEDGER, {
            "state": "RECONCILE_REQUIRED", "request": request, "process": None,
            "plan_id": "plan-123", "runtime_identity": {"pinned": True},
            "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
            "preflight_sha256": preflight_sha, "process_history": []})
        plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
        run = {"id": run_id, "status": "succeeded", "plan": plan,
               "workspace": run_workspace, "branch": "graph/" + run_id}
        receipt = {"run": run, "events": list(events)}
        engine = {"identity": {"pinned": True}, "data_dir": directory}
        with (patch.object(runtime, "lease", return_value=nullcontext()),
              patch.object(runtime, "process_birth", return_value="live"),
              patch.object(bridge, "_config", return_value=CONFIG),
              patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
              patch.object(bridge, "_stored_runs", return_value=[receipt]),
              patch.object(bridge, "_selected", return_value=(request, {}, {}, snapshot, {})),
              patch.object(bridge, "validate_plan", return_value=plan),
              patch.object(bridge, "validate_run_receipt", return_value=receipt),
              patch.object(bridge, "_candidate", side_effect=capture_effect),
              patch.object(bridge, "_invoke", side_effect=AssertionError("reran GE")),
              patch.object(bridge.workspace, "snapshot", return_value=snapshot)):
            return bridge.reconcile(directory, None, None, None, None, None, directory, directory)

    def test_run_without_admissible_candidate_is_disposed_not_stranded(self):
        for changed in (["README.md", "scripts/masterpiece/graph_ge_bridge.py"], []):
            with self.subTest(changed=changed), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                result = self.reconcile_candidate(directory, bridge.CandidateRefused(changed))
                self.assertEqual(result["state"], "CANDIDATE_REFUSED_DISPOSED")
                self.assertFalse((directory / bridge.LEDGER).exists())
                prefix = Path(result["archive"]).name[:-len(bridge.LEDGER)]
                self.assertEqual(bridge._read(directory, Path(result["archive"]).name)["state"],
                                 "CANDIDATE_REFUSED_DISPOSED")
                finding = bridge._read(directory, prefix + "graph-ge-reconciliation.json")
                self.assertEqual((finding["kind"], finding["changed_paths"], finding["undeclared_paths"],
                                  finding["brightpath_scope_imported"], finding["automatic_retry"]),
                                 ("GE_RUN_WITHOUT_ADMISSIBLE_CANDIDATE_V1", changed,
                                  [path for path in changed if path != "scripts/masterpiece/graph_ge_bridge.py"],
                                  False, False))
                self.assertFalse(any(directory.glob("*graph-ge-candidate.json")))

    def test_generic_capture_error_keeps_the_recovery_fence(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            with self.assertRaisesRegex(graph.GraphError, "workspace changed during GE run"):
                self.reconcile_candidate(directory, graph.GraphError("BrightPath workspace changed during GE run"))
            self.assertTrue((directory / bridge.LEDGER).exists())  # Never disposed or archived.
            self.assertFalse(any(directory.glob("graph-ge-archived-*")))



QWEN = {"id": "qwen", "kind": "local", "model": "qwen-local",
        "endpoint": "http://127.0.0.1:1234/v1", "inputCostPerMillion": 0, "outputCostPerMillion": 0}
CLAUDE = {"id": "claude", "kind": "claude", "model": "claude-opus-5-5"}
CODEX = {"id": "codex", "kind": "codex", "model": "gpt-5-codex"}
CURSOR = {"id": "cursor", "kind": "cursor", "model": "composer-2"}
SERVED = {"http://127.0.0.1:1234/v1": {"qwen-local"}}


def client(kind, **override):
    return {"kind": kind, "executable": kind, "installed": True, "version": "2.1.283",
            "available": True, "authentication": "native-login", "supportsSubscription": True,
            "mode": "proposal-only", "reason": None, "limits": [], **override}


class WorkerExportAndProvenanceTests(unittest.TestCase):
    """An owner-authorized installed worker may see only reviewed paths, and only it may produce a candidate."""

    def policy(self, **changes):
        policy = {"publication": "none", "maxWorkers": 1, "requireDualBeforeWorker": True,
                  "providers": ["claude", "laya", "jev"], "decisionMode": "shadow",
                  "exportPaths": [], "allowedHosts": ["api.typesafe.ai"], **changes}
        return {"projectId": "project-123", "policy": policy,
                "verification": [{"image": "node:24", "argv": ["node", "-v"]}]}

    def test_policy_accepts_only_a_closed_egress_set_that_keeps_jev(self):
        for hosts in (["api.typesafe.ai"], ["api.typesafe.ai", "api.anthropic.com", "claude.ai"],
                      ["claude.ai", "api.typesafe.ai"]):
            with self.subTest(hosts=hosts):
                self.assertEqual(bridge._checked_config(self.policy(allowedHosts=hosts))["policy"]["allowedHosts"],
                                 hosts)
        for hosts in (["api.anthropic.com"], ["api.typesafe.ai", "evil.example"],
                      ["api.typesafe.ai", "api.typesafe.ai"], ["api.typesafe.ai", {"host": "claude.ai"}],
                      "api.typesafe.ai", None, []):
            with self.subTest(hosts=hosts), self.assertRaisesRegex(graph.GraphError, "single-writer"):
                bridge._checked_config(self.policy(allowedHosts=hosts))

    def test_policy_exports_only_exact_repository_files(self):
        exact = ["scripts/masterpiece/graph_dashboard.py", "scripts/masterpiece/test_graph_dashboard.py"]
        for paths in ([], exact, ["README.md"]):
            with self.subTest(paths=paths):
                self.assertEqual(bridge._checked_config(self.policy(exportPaths=paths))["policy"]["exportPaths"],
                                 paths)
        refused = (["scripts/*.py"], ["scripts/**"], ["../secret"], ["/etc/passwd"], ["scripts//x.py"],
                   ["./README.md"], ["scripts/x.py/"], ["a\\b.py"], ["README.md", "README.md"], [""],
                   [7], "README.md", None, ["f%d.py" % index for index in range(bridge.MAX_EXPORT_PATHS + 1)],
                   ["scripts/[ab].py"], ["{a,b}.py"], ["!README.md"])
        for paths in refused:
            with self.subTest(paths=paths), self.assertRaisesRegex(graph.GraphError, "single-writer"):
                bridge._checked_config(self.policy(exportPaths=paths))

    def test_launch_review_context_shows_exactly_what_may_leave_this_machine(self):
        config = self.policy(exportPaths=["b.py", "a.py"],
                             allowedHosts=["claude.ai", "api.typesafe.ai", "api.anthropic.com"])
        worker, record = selection({"provider": "claude", "kind": "claude", "model": "claude-sonnet-5"})
        context = bridge._launch_review_context({"identity": {"regular": 1}, "reviewed_manifest_sha256": "a" * 64,
                                                 "data_dir": Path("/data")},
                                                {"identity": {"dual": 1}}, config, (worker, record))
        self.assertEqual(context["export"], {"paths": ["a.py", "b.py"],
                                             "hosts": ["api.anthropic.com", "api.typesafe.ai", "claude.ai"]})

    def test_non_local_worker_export_stays_inside_the_reviewed_task_paths(self):
        request = {"paths": ["scripts/masterpiece/graph_dashboard.py", "scripts/masterpiece/test_graph_dashboard.py"]}
        claude = {"provider": "claude", "kind": "claude"}
        inside = {"worker": claude, "export": {"paths": request["paths"][:1], "hosts": []}}
        bridge._refuse_export_beyond_paths(request, inside)
        bridge._refuse_export_beyond_paths(request, {**inside, "export": {"paths": [], "hosts": []}})
        beyond = {"worker": claude, "export": {"paths": request["paths"] + ["README.md"], "hosts": []}}
        with self.assertRaisesRegex(graph.GraphError, "export scope exceeds the reviewed task paths"):
            bridge._refuse_export_beyond_paths(request, beyond)
        with self.assertRaisesRegex(graph.GraphError, "export scope exceeds the reviewed task paths"):
            bridge._refuse_export_beyond_paths(request, {**beyond, "worker": {"provider": "unknown"}})
        # A local worker sends nothing off the machine, whatever the list says.
        bridge._refuse_export_beyond_paths(request, {**beyond, "worker": {"provider": "qwen", "kind": "local"}})

    def test_only_the_reviewed_worker_may_produce_a_candidate(self):
        plan = {"steps": [{"kind": "worker", "providerId": "claude"}]}
        own = [{"type": "attempt.started", "data": {"attempt": 1, "providerId": "claude"}},
               {"type": "worker.dispatched", "data": {"provider": "claude", "model": "claude-sonnet-5"}}]
        bridge._assert_reviewed_worker({"events": own}, plan)
        bridge._assert_reviewed_worker({"events": [{"type": "solution.cache_hit", "data": {}}]}, plan)
        for foreign in ([{"type": "attempt.started", "data": {"attempt": 3, "providerId": "qwen"}}],
                        [{"type": "worker.dispatched", "data": {"provider": "qwen"}}],
                        [{"type": "worker.dispatched", "data": {}}]):
            with self.subTest(foreign=foreign), self.assertRaises(bridge.WorkerProvenanceRefused) as raised:
                bridge._assert_reviewed_worker({"events": own + foreign}, plan)
            self.assertIsInstance(raised.exception, bridge.CandidateRefused)
            self.assertEqual(raised.exception.changed, [])

    def test_escalated_worker_run_is_disposed_without_capturing_bytes(self):
        tests = GraphEngineeringBridgeTests()
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            events = [{"type": "attempt.started", "data": {"attempt": 1, "providerId": "qwen"}},
                      {"type": "attempt.started", "data": {"attempt": 3, "providerId": "claude"}}]
            result = tests.reconcile_candidate(directory, AssertionError("captured foreign bytes"), events)
            self.assertEqual(result["state"], "CANDIDATE_REFUSED_DISPOSED")
            prefix = Path(result["archive"]).name[:-len(bridge.LEDGER)]
            finding = bridge._read(directory, prefix + "graph-ge-reconciliation.json")
            self.assertIn("claude", finding["refusal"])
            self.assertEqual((finding["changed_paths"], finding["brightpath_scope_imported"]), ([], False))
            self.assertFalse(any(directory.glob("*graph-ge-candidate.json")))


class WorkerSelectionTests(unittest.TestCase):
    """Owner-authorized workers are chosen by availability, never by a fixed name."""

    def select(self, providers, workers, *, policy=None, served=SERVED, clients=None,
               decisions=("laya", "jev"), probes=None):
        probes = {"local": [], "installed": 0} if probes is None else probes
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            folder = data / "projects" / "project-123"
            folder.mkdir(parents=True)
            (folder / "providers.json").write_text(json.dumps(workers))
            (folder / "decisions.json").write_text(json.dumps([{"id": item} for item in decisions]))
            config = {"projectId": "project-123",
                      "policy": {"providers": providers, "inference": "allowlisted",
                                 "network": "allowlisted", "maxCostUsd": None, **(policy or {})}}

            def local(endpoint):
                probes["local"].append(endpoint)
                return served.get(endpoint)

            def installed(_engine):
                probes["installed"] += 1
                return clients

            with (patch.object(bridge, "_probe_local_models", side_effect=local),
                  patch.object(bridge, "_probe_installed_workers", side_effect=installed)):
                return bridge._select_worker({"data_dir": data}, config)

    def test_each_single_available_worker_is_selected_alone(self):
        for profile, capability in ((QWEN, None), (CLAUDE, client("claude")),
                                    (CODEX, client("codex", version="0.157.0", mode="restricted-read")),
                                    (CURSOR, client("cursor", version="1.0.32", authentication="api-key"))):
            with self.subTest(worker=profile["id"]):
                worker, record = self.select([profile["id"], "laya", "jev"], [profile],
                                             clients=[capability] if capability else None)
                self.assertEqual(worker["provider"], profile["id"])
                self.assertEqual((worker["kind"], worker["model"]), (profile["kind"], profile["model"]))
                self.assertEqual(worker["profile_version_sha256"], graph.digest(profile))
                self.assertEqual(worker["client"], None if capability is None else
                                 {key: capability[key] for key in ("version", "mode", "authentication")})
                self.assertEqual(record, {"rule": "FIRST_ELIGIBLE_IN_POLICY_ORDER", "selected": profile["id"],
                                          "candidates": [{"provider": profile["id"], "kind": profile["kind"],
                                                          "state": "ELIGIBLE"}]})

    def test_owner_order_skips_unavailable_workers_and_stops_at_first_eligible(self):
        probes = {"local": [], "installed": 0}
        worker, record = self.select(
            ["claude", "codex", "qwen", "cursor", "laya", "jev"], [CLAUDE, CODEX, QWEN, CURSOR],
            clients=[client("claude", available=False, reason="throttled"), client("cursor")],
            probes=probes)
        self.assertEqual(worker["provider"], "qwen")
        self.assertEqual([(item["provider"], item["state"]) for item in record["candidates"]],
                         [("claude", "CLIENT_UNAVAILABLE"), ("codex", "CAPABILITY_UNKNOWN"),
                          ("qwen", "ELIGIBLE"), ("cursor", "NOT_EVALUATED")])
        self.assertEqual(probes["installed"], 1)  # One read-only probe serves every client.

    def test_first_available_local_worker_spawns_no_client_probe(self):
        probes = {"local": [], "installed": 0}
        worker, record = self.select(["qwen", "claude", "laya", "jev"], [QWEN, CLAUDE],
                                     clients=[client("claude")], probes=probes)
        self.assertEqual(worker["provider"], "qwen")
        self.assertEqual(record["candidates"][1]["state"], "NOT_EVALUATED")
        self.assertEqual(probes, {"local": ["http://127.0.0.1:1234/v1"], "installed": 0})

    def test_cost_cap_excludes_clients_without_a_hard_ceiling_before_probing(self):
        probes = {"local": [], "installed": 0}
        worker, record = self.select(["claude", "qwen"], [CLAUDE, QWEN], policy={"maxCostUsd": 0.1},
                                     clients=[client("claude")], probes=probes)
        self.assertEqual(worker["provider"], "qwen")
        self.assertEqual(record["candidates"][0]["state"], "COST_CAP_UNSUPPORTED")
        self.assertEqual(probes["installed"], 0)
        unpriced = {key: value for key, value in QWEN.items() if key != "outputCostPerMillion"}
        with self.assertRaisesRegex(graph.GraphError, "qwen=COST_CAP_UNSUPPORTED"):
            self.select(["qwen"], [unpriced], policy={"maxCostUsd": 0.1})

    def test_no_available_authorized_worker_refuses_with_every_state(self):
        with self.assertRaisesRegex(graph.GraphError,
                                    "no owner-authorized worker is available: "
                                    "qwen=ENDPOINT_UNAVAILABLE, claude=CLIENT_UNAVAILABLE"):
            self.select(["qwen", "claude", "laya", "jev"], [QWEN, CLAUDE], served={},
                        clients=[client("claude", available=False)])
        with self.assertRaisesRegex(graph.GraphError, "none authorized"):
            self.select(["laya", "jev"], [QWEN])

    def test_configured_but_unauthorized_worker_is_never_selected(self):
        with self.assertRaisesRegex(graph.GraphError, "available: qwen=ENDPOINT_UNAVAILABLE$"):
            self.select(["qwen", "laya", "jev"], [CLAUDE, QWEN], served={}, clients=[client("claude")])
        with self.assertRaisesRegex(graph.GraphError, "laya=ENDPOINT_UNAVAILABLE"):
            # A decision id is excluded only when it is really a decision profile.
            self.select(["laya"], [{**QWEN, "id": "laya"}], served={}, decisions=("jev",))

    def test_unknown_capabilities_and_unsupported_settings_are_refused(self):
        cases = [
            ({**CLAUDE, "kind": "openai"}, None, None, "UNSUPPORTED_KIND"),
            ({**CLAUDE, "kind": "gemini"}, None, None, "UNSUPPORTED_KIND"),
            ({**CLAUDE, "efforts": ["low"], "defaultEffort": "high"}, [client("claude")], None,
             "UNSUPPORTED_SETTING"),
            ({**CLAUDE, "defaultEffort": "high"}, [client("claude")], None, "UNSUPPORTED_SETTING"),
            ({**CLAUDE, "model": "bad model!"}, [client("claude")], None, "UNSUPPORTED_SETTING"),
            ({**CLAUDE, "efforts": ["x"] * 9}, [client("claude")], None, "UNSUPPORTED_SETTING"),
            (CLAUDE, [client("claude")], {"network": "deny"}, "NETWORK_POLICY_DENIES"),
            (CLAUDE, [client("claude")], {"inference": "local"}, "NETWORK_POLICY_DENIES"),
            (CLAUDE, None, None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude"), client("claude")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude", version=None)], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude", mode="full-access")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude", authentication="unavailable")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, ["not-a-record", client("claude", installed=False)], None, "CLIENT_UNAVAILABLE"),
            ({**QWEN, "endpoint": "http://10.0.0.5:1234/v1"}, None, None, "ENDPOINT_NOT_LOOPBACK"),
            ({**QWEN, "endpoint": "http://user:pw@127.0.0.1:1234/v1"}, None, None, "ENDPOINT_NOT_LOOPBACK"),
            ({**QWEN, "model": "qwen-other"}, None, None, "MODEL_NOT_SERVED"),
        ]
        for profile, clients, policy, state in cases:
            with self.subTest(state=state, profile=profile, clients=clients):
                probes = {"local": [], "installed": 0}
                with self.assertRaisesRegex(graph.GraphError, "=" + state + "$"):
                    self.select([profile["id"]], [profile], clients=clients, policy=policy,
                                probes=probes)
                if state == "ENDPOINT_NOT_LOOPBACK":
                    self.assertEqual(probes["local"], [])
        with self.assertRaisesRegex(graph.GraphError, "qwen=AMBIGUOUS_PROFILE"):
            self.select(["qwen"], [QWEN, QWEN])
        with self.assertRaisesRegex(graph.GraphError, "qwen=NOT_CONFIGURED"):
            self.select(["qwen"], [])

    def test_pinned_effort_and_worker_reach_export_plan_and_dual_packet(self):
        profile = {**CLAUDE, "efforts": ["low", "high"], "defaultEffort": "high"}
        worker, record = self.select(["claude"], [profile], clients=[client("claude")])
        self.assertEqual(worker["effort"], "high")
        request = {**GraphEngineeringBridgeTests.request(self), "title": "Selected graph worker task"}
        context = {"worker": worker, "worker_selection": record}
        request["decision_export"] = bridge._decision_export(request, context)
        self.assertEqual(request["decision_export"]["cloudState"]["workerProfile"],
                         {"provider": "claude", "model": "claude-opus-5-5", "efforts": ["high"]})
        request["launch_review_sha256"] = request["export_review_sha256"] = "e" * 64
        packet = bridge._dual_request(request)
        self.assertEqual(packet["cloudState"]["workerProfile"]["provider"], "claude")
        for tampered in ({"provider": "bad id!"}, {"efforts": ["low", "high"]}, {"model": ""}):
            altered = json.loads(json.dumps(request))
            altered["decision_export"]["cloudState"]["workerProfile"].update(tampered)
            with self.subTest(tampered=tampered), self.assertRaisesRegex(graph.GraphError, "reviewed metadata"):
                bridge._dual_request(altered)
        with self.assertRaisesRegex(graph.GraphError, "worker identity is unavailable"):
            bridge._decision_export(request, {"worker": {**worker, "provider": "bad id!"}})

    def test_oversized_selection_packet_refuses_before_review_request(self):
        request = {**GraphEngineeringBridgeTests.request(self), "title": "Selected task",
                   "handoff_head": "head-123", "graph_sha256": "c" * 64, "owner": "owner"}
        worker, record = selection({"provider": "qwen", "kind": "local", "model": "qwen-local"})
        record["candidates"] += [{"provider": f"worker-{index:03d}", "kind": None, "state": "NOT_CONFIGURED"}
                                 for index in range(300)]
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            instruction = directory / "instruction.txt"
            instruction.write_text("Add a read-only observed worker status.")
            instruction.chmod(0o600)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {"identity": {"dual": True}})),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker", return_value=(worker, record)),
                  self.assertRaisesRegex(graph.GraphError, "exceeds its bound")):
                bridge.prepare_launch_review(directory, "owner", "reviewer", request["handoff"],
                                             request["seq"], request["paths"], None, "a" * 64,
                                             None, "b" * 64, None, directory, directory, instruction)
            self.assertFalse((directory / bridge.LAUNCH_REVIEW_REQUEST).exists())

    def test_private_profiles_refuse_symlinked_oversized_or_malformed_lists(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            folder = data / "projects" / "project-123"
            folder.mkdir(parents=True)
            real = data / "elsewhere.json"
            real.write_text(json.dumps([QWEN]))
            (folder / "providers.json").symlink_to(real)
            with self.assertRaisesRegex(graph.GraphError, "worker profile is unavailable"):
                bridge._private_profiles(data, "project-123", "providers.json")
            (folder / "providers.json").unlink()
            for content, message in ((b" " * (1024 * 1024 + 1), "unavailable"),
                                     (b'{"id": "qwen"}', "malformed"), (b'["qwen"]', "malformed")):
                (folder / "providers.json").write_bytes(content)
                with self.subTest(message=message, size=len(content)), \
                        self.assertRaisesRegex(graph.GraphError, message):
                    bridge._private_profiles(data, "project-123", "providers.json")
            (folder / "providers.json").write_text(json.dumps([QWEN]))
            (folder / "decisions.json").symlink_to(real)
            with self.assertRaisesRegex(graph.GraphError, "worker profile is unavailable"):
                bridge._select_worker({"data_dir": data}, {"projectId": "project-123",
                                                           "policy": {"providers": ["qwen"]}})

    def test_installed_probe_revalidates_the_reviewed_runtime_before_spawning(self):
        engine = {"launcher": Path("/nonexistent/launcher"), "launcher_sha256": "a" * 64,
                  "data_dir": Path("/nonexistent")}
        with (patch.object(bridge, "_assert_reviewed_engine",
                           side_effect=graph.GraphError("GE runtime changed after independent review")) as check,
              patch.object(bridge.subprocess, "run", side_effect=AssertionError("spawned")),
              self.assertRaisesRegex(graph.GraphError, "changed after independent review")):
            bridge._probe_installed_workers(engine)
        check.assert_called_once_with(engine)

    def test_policy_excluded_dirty_paths_refuse_before_review_or_spend(self):
        policy = json.loads((graph.ROOT / ".graph/project.json").read_text())["policy"]
        config = {**CONFIG, "policy": {"excludedPaths": policy["excludedPaths"]}}
        refused = [".env", "backend/.env.local", "certs/server.pem", "id.key", ".graph/project.json",
                   "a/b/credentials.json", "config/secrets.yaml"]
        allowed = ["scripts/masterpiece/graph_dashboard.py", "docs/environment.md", ".cursorrules",
                   "backend/src/ai/ai.service.ts", ".graphignore"]
        bridge._refuse_uncapturable_paths({**CLEAN_BASELINE, "dirty_paths": allowed}, config)
        for path in refused:
            with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, "cannot reproduce in its workspace"):
                bridge._refuse_uncapturable_paths({**CLEAN_BASELINE, "dirty_paths": allowed + [path]}, config)
        request = {**GraphEngineeringBridgeTests.request(self), "title": "Selected task",
                   "handoff_head": "head-123", "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            instruction = directory / "instruction.txt"
            instruction.write_text("Add a read-only observed worker status.")
            instruction.chmod(0o600)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=config),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {"identity": {"dual": True}})),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {**CLEAN_BASELINE, "dirty_paths": [".env"]}, {})),
                  patch.object(bridge, "_select_worker", side_effect=AssertionError("probed a worker")),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("spent a model call"))):
                with self.assertRaisesRegex(graph.GraphError, "cannot reproduce in its workspace"):
                    bridge.prepare_launch_review(directory, "owner", "reviewer", request["handoff"],
                                                 request["seq"], request["paths"], None, "a" * 64,
                                                 None, "b" * 64, None, directory, directory, instruction)
                with self.assertRaisesRegex(graph.GraphError, "cannot reproduce in its workspace"):
                    bridge.launch(directory, "owner", request["handoff"], request["seq"], request["paths"],
                                  None, "b" * 64, None, "c" * 64, None, directory, directory,
                                  "d" * 64, "e" * 64, "f" * 64, "0" * 64)
            self.assertFalse((directory / bridge.LAUNCH_REVIEW_REQUEST).exists())
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_plan_must_name_the_selected_worker(self):
        config = {"projectId": "project-123", "verification": [{"image": "node:24", "argv": ["node", "-v"]}]}
        objective = "Selected graph task. Candidate paths only: exact.py."
        plan = {"projectId": config["projectId"], "publication": "none",
                "objective": objective, "acceptance": ["Reviewed acceptance"],
                "verification": config["verification"], "snapshotId": "snapshot-123",
                "policyHash": "policy-123", "steps": [{"kind": "worker", "providerId": "claude",
                    "dependsOn": [], "objective": objective + "\n\nWorkflow: implement"}]}
        self.assertIs(bridge.validate_plan(plan, config, objective, "Reviewed acceptance", "claude"), plan)
        for provider in ("qwen", None):
            with self.subTest(provider=provider), self.assertRaisesRegex(graph.GraphError, "expanded"):
                bridge.validate_plan(plan, config, objective, "Reviewed acceptance", provider)

    def test_review_is_stale_when_any_candidate_state_changes(self):
        request = {**GraphEngineeringBridgeTests.request(self), "title": "Selected task",
                   "handoff_head": "head-123", "graph_sha256": "c" * 64, "owner": "owner",
                   "worker_brief_sha256": "b" * 64}
        worker, record = self.select(["qwen", "claude"], [QWEN, CLAUDE], clients=[client("claude")])
        context = {"regular_identity": {}, "dual_identity": {}, "reviewed_manifest_sha256": "a" * 64,
                   "project_id": "project-123", "ge_data_dir": "/data", "worker": worker,
                   "worker_selection": record}
        request["decision_export"] = bridge._decision_export(request, context)
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            reviewed = bridge._launch_review_request(request, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, reviewed)
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {
                "kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": reviewed["id"],
                "request_sha256": request_sha, "reviewer": "reviewer", "decision": "APPROVE",
                "boundary": "Candidate only", "evidence": "Exact worker selection inspected",
                "falsifier": "Changed availability", "unresolved_findings": [],
                "decision_export_sha256": graph.digest(request["decision_export"])})
            bridge._validate_launch_review(directory, request, context, request_sha, response_sha)
            lower = json.loads(json.dumps(context))
            lower["worker_selection"]["candidates"][1]["state"] = "ELIGIBLE"
            client_drift = json.loads(json.dumps(context))
            client_drift["worker"]["profile_version_sha256"] = "f" * 64
            for changed in (lower, client_drift):
                with self.assertRaisesRegex(graph.GraphError, "stale"):
                    bridge._validate_launch_review(directory, request, changed, request_sha, response_sha)

    def test_local_probe_is_loopback_bounded_proxy_free_and_refuses_redirects(self):
        import http.server
        import socket
        import threading

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path == "/v1/models":
                    body = json.dumps({"data": [{"id": "qwen-local"}, {"object": "x"}]}).encode()
                elif self.path == "/big/models":
                    body = b"{" + b" " * (bridge.MAX_PROBE_OUTPUT + 8) + b"}"
                else:
                    self.send_response(302)
                    # A followed redirect would succeed, so only refusal returns None.
                    self.send_header("Location", f"http://127.0.0.1:{self.server.server_port}/v1/models")
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{server.server_port}"
            with patch.dict(os.environ, {"http_proxy": "http://127.0.0.1:9", "HTTP_PROXY": "http://127.0.0.1:9",
                                         "no_proxy": "", "NO_PROXY": ""}):
                self.assertEqual(bridge._probe_local_models(base + "/v1"), {"qwen-local"})
                self.assertIsNone(bridge._probe_local_models(base + "/redirect"))
                self.assertIsNone(bridge._probe_local_models(base + "/big"))
            self.assertIsNone(bridge._probe_local_models("http://127.0.0.1:9/v1"))
        finally:
            server.shutdown()
            server.server_close()
        for reply in (b"NOT HTTP\r\n\r\n",  # A non-HTTP service now owns the port.
                      b"HTTP/1.1 200 OK\r\nContent-Length: 999\r\n\r\n{\"data\": ["):  # Truncated body.
            listener = socket.socket()
            listener.bind(("127.0.0.1", 0))
            listener.listen(1)

            def answer(listener=listener, reply=reply):
                connection, _ = listener.accept()
                with connection:
                    connection.recv(65536)
                    connection.sendall(reply)

            responder = threading.Thread(target=answer, daemon=True)
            responder.start()
            try:
                with self.subTest(reply=reply):
                    self.assertIsNone(bridge._probe_local_models(
                        f"http://127.0.0.1:{listener.getsockname()[1]}/v1"))
            finally:
                responder.join(timeout=5)
                listener.close()
        for endpoint in ("http://10.1.2.3:1234/v1", "https://api.typesafe.ai/v1", "file:///etc/hosts"):
            with self.subTest(endpoint=endpoint), self.assertRaisesRegex(graph.GraphError, "loopback"):
                bridge._probe_local_models(endpoint)

    def test_installed_probe_failures_are_unknown_not_available(self):
        with tempfile.TemporaryDirectory() as temporary:
            launcher = Path(temporary) / "launcher"
            launcher.write_text("#!/bin/sh\n")
            engine = {"launcher": launcher, "data_dir": Path(temporary),
                      "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest()}
            completed = lambda code, out: type("Done", (), {"returncode": code, "stdout": out})()
            for outcome in (completed(1, b"[]"), completed(0, b"not json"), completed(0, b'{"kind": "x"}'),
                            completed(0, b"[" + b" " * bridge.MAX_PROBE_OUTPUT + b"]"),
                            bridge.subprocess.TimeoutExpired("launcher", 60), OSError("spawn")):
                with (self.subTest(outcome=outcome),
                      patch.object(bridge, "_assert_reviewed_engine"),
                      patch.object(bridge.subprocess, "run", side_effect=[outcome]
                                   if isinstance(outcome, BaseException) else None,
                                   return_value=outcome)):
                    self.assertIsNone(bridge._probe_installed_workers(engine))
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.subprocess, "run",
                               return_value=completed(0, json.dumps([client("claude")]).encode())) as run):
                self.assertEqual(bridge._probe_installed_workers(engine), [client("claude")])
            self.assertEqual(run.call_args.args[0], [str(launcher), "capabilities"])
            self.assertEqual(set(run.call_args.kwargs["env"]) - {"HOME", "USER", "LANG", "LC_ALL", "PATH"},
                             {"GRAPH_ENGINE_DATA_DIR", "NO_COLOR"})
            launcher.write_text("#!/bin/sh\necho changed\n")
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.subprocess, "run", side_effect=AssertionError("spawned")),
                  self.assertRaisesRegex(graph.GraphError, "launcher changed")):
                bridge._probe_installed_workers(engine)



class BridgeFenceRecoveryTests(unittest.TestCase):
    """Real leases and archives: paths that mocked leases once concealed."""

    def evidence(self, temporary):
        directory = Path(temporary)
        directory.chmod(0o700)
        runtime.initialize(directory)
        return directory

    def fenced(self, directory, controller_pid=None, state="PLANNED"):
        pid = os.getpid() if controller_pid is None else controller_pid
        birth = runtime.process_birth(pid) or "not-running"
        ledger = {"state": state, "request": {"task": "GRAPH-AGENT-LAUNCH"}, "process": None,
                  "controller": {"pid": pid, "birth": birth}}
        bridge._write(directory, bridge.LEDGER, ledger)
        return ledger

    def test_bridge_authority_admits_only_the_fenced_ledgers_own_controller(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            self.fenced(directory)
            with self.assertRaisesRegex(graph.GraphError, "retained work"):
                with runtime.lease(directory, admit_work=False):
                    pass
            with runtime.bridge_authority("operation"):
                with runtime.lease(directory, admit_work=False):
                    pass
                runtime.observe(directory)  # The nested read that select_work performs.
            with runtime.bridge_authority("recovery"), \
                    self.assertRaisesRegex(graph.GraphError, "controller remains live"):
                with runtime.lease(directory, admit_work=False):
                    pass
            with self.assertRaisesRegex(graph.GraphError, "retained work"):  # Authority is scoped.
                with runtime.lease(directory, admit_work=False):
                    pass
            self.fenced(directory, controller_pid=999999)  # A dead controller.
            with runtime.bridge_authority("operation"), \
                    self.assertRaisesRegex(graph.GraphError, "retained controller identity"):
                with runtime.lease(directory, admit_work=False):
                    pass
            with runtime.bridge_authority("recovery"):
                with runtime.lease(directory, admit_work=False):
                    pass
            with self.assertRaisesRegex(graph.GraphError, "unknown GE bridge lease authority"):
                with runtime.bridge_authority("writer"):
                    pass

    def test_foreign_stage_logs_refuse_without_fencing_a_stage_that_never_ran(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            launcher = directory / "launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf '{}\\n'\n")
            launcher.chmod(0o700)
            engine = {"launcher": launcher, "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "ge_root": directory, "config": {"projectId": "project-123"},
                      "identity": {"reviewed": True}, "reviewed_identity": {"reviewed": True},
                      "kind": "regular"}
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine.update(reviewed_manifest_path=manifest,
                          reviewed_manifest_sha256=hashlib.sha256(manifest.read_bytes()).hexdigest())
            ledger = {"state": "PREPARED", "process": None}
            bridge._write(directory, bridge.LEDGER, ledger)
            before = (directory / bridge.LEDGER).read_bytes()
            bridge._write(directory, "graph-ge-outcome-summary.stdout", {"previous": "dispatch"})
            with (patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.subprocess, "Popen", side_effect=AssertionError("spawned")),
                  self.assertRaisesRegex(graph.GraphError, "logs already exist")):
                bridge._invoke(directory, dict(ledger), engine, ["outcome-summary"])
            self.assertEqual((directory / bridge.LEDGER).read_bytes(), before)

    def reconcile_without_run(self, directory, handoff, review_sha):
        request = {"task": "GRAPH-AGENT-LAUNCH", "handoff": handoff, "dispatch_id": handoff + "/1"}
        if review_sha is not None:
            request["launch_review_request_sha256"] = review_sha
        bridge._write(directory, bridge.LEDGER, {
            "state": "PLANNED", "request": request, "process": None, "plan_id": "plan-12345678",
            "runtime_identity": {"pinned": True}, "ge_data_dir": str(directory),
            "brightpath_project_id": "project-123",
            "process_history": [{"stage": "outcome-summary", "exit_code": 0}]})
        for suffix in (".stdout", ".stderr"):
            bridge._write(directory, "graph-ge-outcome-summary" + suffix, {"dispatch": review_sha})
        engine = {"identity": {"pinned": True}, "data_dir": directory}
        with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
              patch.object(bridge, "_config", return_value=CONFIG),
              patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
              patch.object(bridge, "_stored_runs", return_value=[])):
            return bridge.reconcile(directory, None, None, None, None, None, directory, directory)

    def test_each_dispatch_archives_its_stage_logs_under_its_own_namespace(self):
        handoff = "handoff-123"
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            archives = []
            for review_sha in ("a" * 64, "b" * 64, None):
                result = self.reconcile_without_run(directory, handoff, review_sha)
                self.assertEqual(result["state"], "ABORTED_RECONCILED")
                archives.append(Path(result["archive"]).name)
                self.assertFalse(any(directory.glob("graph-ge-outcome-summary.*")))
                identity = handoff + (":" + review_sha if review_sha else "")
                prefix = "graph-ge-archived-" + hashlib.sha256(identity.encode()).hexdigest() + "-"
                self.assertEqual(archives[-1], prefix + bridge.LEDGER)
                self.assertEqual(bridge._read(directory, prefix + "graph-ge-outcome-summary.stdout"),
                                 {"dispatch": review_sha})
            self.assertEqual(len(set(archives)), 3)

    def test_post_planning_selection_replay_holds_its_own_operation_authority(self):
        base = GraphEngineeringBridgeTests()
        request = {**base.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            brief = bridge._worker_brief_value(request, "Bounded read-only dashboard change.")
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            engine = {"identity": {"regular": True}, "data_dir": directory,
                      "reviewed_manifest_sha256": "a" * 64}
            dual_engine = {"identity": {"dual": True}}
            profile = {"provider": "qwen", "kind": "local", "model": "qwen-code"}
            context = {"regular_identity": engine["identity"], "dual_identity": dual_engine["identity"],
                       "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                       "project_id": "project-123", "ge_data_dir": str(directory),
                       **worker_context(profile)}
            decision_export = bridge._decision_export(request, context)
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest, "decision_export": decision_export},
                context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {
                "kind": "GRAPH_GE_LAUNCH_REVIEW_V2", "request_id": review_request["id"],
                "request_sha256": request_sha, "reviewer": "reviewer", "decision": "APPROVE",
                "boundary": "Candidate only", "evidence": "Exact packet inspected",
                "falsifier": "Changed packet", "unresolved_findings": [],
                "decision_export_sha256": graph.digest(decision_export)})
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD, {
                "kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1", "request_id": review_request["id"],
                "request_sha256": request_sha, "response_sha256": response_sha,
                "worker_brief_sha256": digest, "reviewer": "reviewer", "decision": "APPROVE"})
            choices = base.v2_result({**request, "decision_export": decision_export})
            commands, selections = [], []

            class RunReached(Exception):
                pass

            def selected(*_args):
                if selections:  # The replay after planning runs under the fenced ledger.
                    with runtime.lease(directory, admit_work=False):
                        pass
                selections.append(runtime._BRIDGE_AUTHORITY.get())
                return dict(request), {}, {}, CLEAN_BASELINE, {}

            def invoke(_directory, _ledger, _engine, arguments):
                commands.append(arguments[0])
                return {"dual-consult": choices, "plan": {"id": "plan-12345678"}}.get(
                    arguments[0]) or (_ for _ in ()).throw(RunReached())

            with (patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_select_worker", return_value=selection(profile)),
                  patch.object(bridge, "_selected", side_effect=selected),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(bridge, "validate_plan", side_effect=lambda plan, *_args: plan),
                  patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge, "ADVISORY_GE_OBSERVATIONS_ENABLED", False),
                  self.assertRaises(RunReached)):
                bridge.launch(directory, "owner", request["handoff"], request["seq"],
                              request["paths"], None, "b" * 64, None, "c" * 64, None,
                              directory, directory, digest, request_sha, response_sha, record_sha)
            self.assertEqual(commands, ["dual-consult", "plan", "run"])
            self.assertEqual(selections, [None, "operation"])
            self.assertIsNone(runtime._BRIDGE_AUTHORITY.get())



def git_repo(root):
    """A real throwaway repository with one tracked symlink under .agents/skills."""
    import subprocess as sp
    run = lambda *args: sp.run(["git", "-C", str(root), *args], check=True, capture_output=True)
    run("init", "-q", "-b", "main")
    run("config", "user.email", "t@example.invalid")
    run("config", "user.name", "t")
    (root / "real").mkdir()
    (root / "real/x.md").write_text("skill\n")
    (root / ".agents/skills").mkdir(parents=True)
    (root / ".agents/skills/x").symlink_to("../../real")
    (root / "README.md").write_text("repo\n")
    run("add", "-A")
    run("commit", "-q", "-m", "init")
    return run


class GeWorkspaceCaptureTests(unittest.TestCase):
    """GE rejects symlinks it copies and leaves unreported worktrees on early failure."""

    def config(self, *patterns):
        return {"projectId": "project-123", "policy": {"excludedPaths": list(patterns)}}

    def test_symlinks_are_refused_unless_excluded_and_head_identical(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()
            git_repo(root)
            baseline = bridge.workspace.snapshot(root)
            self.assertIn(".agents/skills/x", baseline["dirty_paths"])  # Snapshots mark every symlink dirty.
            bridge._refuse_uncapturable_paths(baseline, self.config(".agents/**"))
            bridge._refuse_uncapturable_paths(baseline, self.config(".agents/skills/x"))
            for patterns in ((), (".agents/*",), ("**/skills/**",)):  # Unexcluded or merely glob-matched.
                with self.subTest(patterns=patterns), self.assertRaisesRegex(graph.GraphError, r"\.agents/skills/x"):
                    bridge._refuse_uncapturable_paths(baseline, self.config(*patterns))
            (root / ".agents/skills/x").unlink()
            (root / ".agents/skills/x").symlink_to("../../README.md")  # Retargeted: GE reproduces HEAD's link.
            with self.assertRaisesRegex(graph.GraphError, r"\.agents/skills/x"):
                bridge._refuse_uncapturable_paths(bridge.workspace.snapshot(root), self.config(".agents/**"))
            (root / ".agents/skills/x").unlink()
            (root / ".agents/skills/x").symlink_to("../../real")
            (root / ".agents/skills/y").symlink_to("../../real")  # Untracked: absent from GE's worktree.
            with self.assertRaisesRegex(graph.GraphError, r"\.agents/skills/y"):
                bridge._refuse_uncapturable_paths(bridge.workspace.snapshot(root), self.config(".agents/**"))

    def run_worktree(self, temporary, setting, links=()):
        """A real GE-shaped worktree of a fresh repository, checked out under `setting`."""
        base = Path(temporary).resolve()
        root = base / "repo"
        root.mkdir()
        run = git_repo(root)
        for name, target in links:
            (root / name).symlink_to(target)
        if links:
            run("add", "-A")
            run("commit", "-q", "-m", "links")
        if setting is not None:
            run("config", "core.symlinks", setting)
        workspace_root = base / "projects/project-123/workspaces/run-12345"
        run("worktree", "add", "-q", "-b", "graph/run-12345", str(workspace_root), "HEAD")
        return root, workspace_root

    def changes(self, root, workspace_root, paths):
        return bridge._candidate_changes(paths, bridge.workspace.snapshot(root)["files"],
                                         bridge.workspace.snapshot(workspace_root)["files"],
                                         bridge._materialized_links(workspace_root))

    def test_links_git_writes_as_files_are_not_worker_changes(self):
        for setting in ("false", None, "true"):
            with self.subTest(core_symlinks=setting), tempfile.TemporaryDirectory() as temporary:
                root, workspace_root = self.run_worktree(temporary, setting)
                self.assertEqual((workspace_root / ".agents/skills/x").is_symlink(), setting != "false")
                self.assertEqual(bridge._materialized_links(workspace_root), setting == "false")
                (workspace_root / "README.md").write_text("candidate\n")
                self.assertEqual(self.changes(root, workspace_root, ["README.md"]), ["README.md"])

    def test_materialized_link_equivalence_is_exact(self):
        with tempfile.TemporaryDirectory() as temporary:
            root, workspace_root = self.run_worktree(
                temporary, "false", links=((".agents/skills/u", "../../réal"),))
            link, unicode_link = workspace_root / ".agents/skills/x", workspace_root / ".agents/skills/u"
            self.assertEqual(unicode_link.read_bytes(), "../../réal".encode("utf-8"))
            self.assertEqual(self.changes(root, workspace_root, ["README.md"]), [])
            self.assertEqual(self.changes(root, workspace_root, [".agents/skills/x"]), [".agents/skills/x"])
            link.chmod(0o755)
            self.assertEqual(self.changes(root, workspace_root, ["README.md"]), [".agents/skills/x"])
            link.chmod(0o644)
            for written in (b"../../real\n", b"../../README.md", b""):
                link.write_bytes(written)
                with self.subTest(written=written):
                    self.assertEqual(self.changes(root, workspace_root, ["README.md"]), [".agents/skills/x"])
            link.unlink()
            self.assertEqual(self.changes(root, workspace_root, ["README.md"]), [".agents/skills/x"])
            link.write_bytes(b"../../real")
            (workspace_root / "real/x.md").write_text("edited\n")  # Ordinary files never get the link rule.
            self.assertEqual(self.changes(root, workspace_root, ["README.md"]), ["real/x.md"])
        with tempfile.TemporaryDirectory() as temporary:  # A real link setting admits only real links.
            root, workspace_root = self.run_worktree(temporary, None)
            link = workspace_root / ".agents/skills/x"
            link.unlink()
            link.write_bytes(b"../../real")
            self.assertEqual(self.changes(root, workspace_root, ["README.md"]), [".agents/skills/x"])

    def test_this_repository_needs_its_agent_symlinks_excluded(self):
        tracked = {}
        for record in bridge.workspace.git(graph.ROOT, "ls-files", "-s", "-z").split(b"\0"):
            if record:
                header, name = record.split(b"\t", 1)
                tracked[name.decode()] = header.split()[0].decode()
        links = sorted(name for name, mode in tracked.items() if mode == "120000")
        self.assertTrue(links)
        self.assertTrue(all(name.startswith(".agents/") for name in links), links)
        snapshot = bridge.workspace.snapshot(graph.ROOT)
        baseline = {**snapshot, "dirty_paths": [],  # Tracked symlink rule only; local installs vary.
                    "files": {name: item for name, item in snapshot["files"].items() if name in tracked}}
        policy = json.loads((graph.ROOT / ".graph/project.json").read_text())["policy"]
        bridge._refuse_uncapturable_paths(baseline, {"policy": policy})
        without = [pattern for pattern in policy["excludedPaths"] if pattern != ".agents/**"]
        with self.assertRaisesRegex(graph.GraphError, r"\.agents/skills/"):
            bridge._refuse_uncapturable_paths(baseline, {"policy": {**policy, "excludedPaths": without}})

    def test_unreported_worktree_is_disposed_only_when_provably_untouched(self):
        import subprocess as sp
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve() / "repo"
            root.mkdir()
            run = git_repo(root)
            head = sp.run(["git", "-C", str(root), "rev-parse", "HEAD"], check=True,
                          capture_output=True).stdout.decode().strip()
            data = Path(temporary).resolve() / "data"
            expected = data / "projects/project-123/workspaces/run-12345"
            expected.parent.mkdir(parents=True)
            run("worktree", "add", "-q", "-b", "graph/run-12345", str(expected), "HEAD")
            plan = {"id": "plan-123", "publication": "none",  # One reviewed worker step.
                    "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run_record = {"id": "run-12345", "plan": plan, "status": "failed", "workspace": None}
            events = [{"id": "start", "runId": "run-12345", "projectId": "project-123",
                       "type": "run.started", "data": {}},
                      {"id": "stop", "runId": "run-12345", "projectId": "project-123",
                       "type": "run.stopped", "data": {"status": "failed"}}]
            receipt = {"run": run_record, "events": events}
            dispose = lambda **changes: bridge._terminal_failure_disposition(
                changes.get("receipt", receipt), run_record, plan, data, "project-123",
                **({} if changes.get("head") == "omit" else {"expected_head": changes.get("head", head)}))
            with patch.object(bridge.graph, "ROOT", root):
                disposition = dispose()
                self.assertEqual((disposition["workspace"], disposition["workspace_retained"],
                                  disposition["workspace_reported"]), (str(expected), True, False))
                refusals = [lambda: dispose(head="omit"), lambda: dispose(head="f" * 40),
                            lambda: dispose(receipt={**receipt, "events": events[:1] + [
                                {**events[0], "id": "check", "type": "verification.completed"}] + events[1:]})]
                for attempt in refusals:
                    with self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                        attempt()
                for change, undo in (
                        (lambda: (expected / "README.md").write_text("edited\n"),
                         lambda: sp.run(["git", "-C", str(expected), "checkout", "--", "README.md"], check=True)),
                        (lambda: (expected / "new.txt").write_text("worker output\n"),
                         lambda: (expected / "new.txt").unlink()),
                        (lambda: sp.run(["git", "-C", str(expected), "checkout", "-q", "-b", "other"], check=True),
                         lambda: sp.run(["git", "-C", str(expected), "checkout", "-q", "graph/run-12345"], check=True))):
                    change()
                    with self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                        dispose()
                    undo()
                self.assertEqual(dispose()["workspace_reported"], False)  # Restored state is accepted again.
                parked = expected.with_name("run-12345.parked")
                expected.rename(parked)  # A symlinked workspace is never trusted, even to a pristine tree.
                expected.symlink_to(parked, target_is_directory=True)
                with self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                    dispose()
                expected.unlink()
                parked.rename(expected)
                other = Path(temporary).resolve() / "other"  # A pristine worktree of another repository.
                other.mkdir()
                git_repo(other)
            with patch.object(bridge.graph, "ROOT", other), \
                    self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                dispose()


if __name__ == "__main__":
    unittest.main()
