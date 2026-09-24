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
                       "qwen_profile": profile}
            review_request = bridge._launch_review_request(
                {**request, "worker_brief_sha256": digest}, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V1", "request_id": review_request["id"],
                        "request_sha256": request_sha, "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": []}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD,
                                       {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                                        "request_id": review_request["id"],
                                        "request_sha256": request_sha,
                                        "response_sha256": response_sha,
                                        "worker_brief_sha256": digest,
                                        "reviewer": "reviewer", "decision": "APPROVE"})
            choices = self.result()
            for kind in ("laya", "jev"):
                choices["observations"][kind]["choices"]["dispatch"] = "proceed"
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
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_qwen_profile", return_value=profile),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {}, {})),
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
            config = {"projectId": "project-123"}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=config),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {}, {})),
                  patch.object(bridge, "_qwen_profile", return_value=profile),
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
            self.assertEqual(reviewed["id"], prepared["request_id"])
            self.assertEqual(reviewed["worker_brief_sha256"], pinned["worker_brief_sha256"])
            self.assertEqual(reviewed["paths"], request["paths"])
            self.assertEqual(reviewed["runtime"]["qwen_profile"], profile)
            self.assertEqual(bridge._worker_brief(
                directory, request, prepared["worker_brief_sha256"]), instruction.read_text())
            context = reviewed["runtime"]
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V1", "request_id": reviewed["id"],
                        "request_sha256": prepared["request_sha256"], "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": []}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            with patch.object(bridge.runtime, "lease", return_value=nullcontext()):
                recorded = bridge.record_launch_review(directory, prepared["request_sha256"],
                                                       response_sha)
            self.assertEqual(recorded["decision"], "APPROVE")
            self.assertEqual(bridge._validate_launch_review(
                directory, pinned, context, prepared["request_sha256"], response_sha,
                record_sha256=recorded["record_sha256"]), response)
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._validate_launch_review(directory, pinned, context,
                                               prepared["request_sha256"], response_sha,
                                               record_sha256="f" * 64)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, {**pinned, "source_sha256": "f" * 64},
                                               context, prepared["request_sha256"], response_sha)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, pinned,
                                               {**context, "qwen_profile": {**profile, "model": "other"}},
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
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {"identity": {"dual": True}})),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {}, {})),
                  patch.object(bridge, "_qwen_profile", return_value={"model": "qwen-code"}),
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
                       "qwen_profile": profile}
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
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {}, {})),
                  patch.object(bridge, "_qwen_profile", return_value=profile)):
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
            approval = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V1",
                        "request_id": prepared["request_id"],
                        "request_sha256": prepared["request_sha256"],
                        "reviewer": "reviewer", "decision": "APPROVE",
                        "boundary": "Candidate only", "evidence": "Current scoped request",
                        "falsifier": "A changed source invalidates this review",
                        "unresolved_findings": []}
            approval_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, approval)
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {}, {})),
                  patch.object(bridge, "_qwen_profile", return_value=profile)):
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
        for state in ("brief-only", "pending"):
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
                           "qwen_profile": profile}
                pending = None
                if state == "pending":
                    pending = bridge._launch_review_request(
                        {**original, "worker_brief_sha256": old_brief_sha},
                        context, "reviewer", str(uuid.uuid4()))
                    bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, pending)
                    prefix = "graph-ge-retired-" + pending["id"] + "-"
                    os.replace(directory / bridge.WORKER_BRIEF,
                               directory / (prefix + bridge.WORKER_BRIEF))
                current = {**original, "source_sha256": "f" * 64}
                instruction = directory / "instruction.txt"
                instruction.write_text("Current, narrower instruction.")
                instruction.chmod(0o600)
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                      patch.object(bridge, "_reviewed_engines", return_value=(engine, dual_engine)),
                      patch.object(bridge, "_selected", return_value=(current, {}, {}, {}, {})),
                      patch.object(bridge, "_qwen_profile", return_value=profile)):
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
        self.assertIs(bridge.validate_plan(plan, config, objective, "Reviewed acceptance"), plan)
        for change in ({"publication": "draft-pr"}, {"acceptance": []},
                       {"steps": plan["steps"] * 2}):
            altered = {**plan, **change}
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge.validate_plan(altered, config, objective, "Reviewed acceptance")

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
            with (patch.object(bridge.workspace, "git", side_effect=git_result),
                  patch.object(bridge.workspace, "snapshot", return_value=candidate)):
                with self.assertRaisesRegex(graph.GraphError, "undeclared path"):
                    bridge._candidate(request, {}, {}, baseline, {},
                                      {"id": run_id, "status": "succeeded",
                                       "workspace": str(run_workspace), "branch": "graph/" + run_id,
                                       "plan": {}}, {}, data, "project-123")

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
            with (patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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
            with (patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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
                    with (patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
                  patch.object(bridge, "_reviewed_engines", return_value=(engine, {})),
                  patch.object(bridge, "_stored_runs", return_value=[])):
                result = bridge.reconcile(directory, None, None, None, None,
                                          None, directory, directory)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertTrue(Path(result["archive"]).is_file())

    def test_terminal_failure_disposition_requires_no_publication(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            plan = {"id": "plan-123", "publication": "none"}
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
            snapshot = {"files": {}}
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
            plan = {"id": "plan-123", "publication": "none"}
            run = {"id": "run-12345", "plan": plan, "status": "failed",
                   "workspace": str(directory / "projects/project-123/workspaces/run-12345"),
                   "branch": "graph/run-12345"}
            Path(run["workspace"]).mkdir(parents=True)
            receipt = {"run": run, "events": [{"id": "stop", "runId": run["id"],
                       "projectId": "project-123", "type": "run.stopped",
                       "data": {"status": "failed"}}]}
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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
            plan = {"id": "plan-123", "publication": "none"}
            run = {"id": run_id, "status": "succeeded", "plan": plan,
                   "workspace": run_workspace, "branch": "graph/" + run_id}
            receipt = {"run": run, "events": []}
            proposal = {"task": request["task"], "handoff": request["handoff"]}
            engine = {"identity": {"pinned": True}, "data_dir": directory}
            with (patch.object(runtime, "lease", return_value=nullcontext()),
                  patch.object(runtime, "process_birth", return_value="live"),
                  patch.object(bridge, "_config", return_value={"projectId": "project-123"}),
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


if __name__ == "__main__":
    unittest.main()
