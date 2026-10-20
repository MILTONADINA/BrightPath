"""GE candidate protocol and reservation transport boundary tests.

Historical V6 protocol fixtures explicitly bypass only the retired-entry guard
inside this test process; all existing identity, approval, receipt and refusal
assertions remain intact. They do not claim that canonical/no-dual dispatch is
available. ReservationManagedTransportTests independently tests the unpatched
entry refusal and new isolated consumer boundaries without providers or models.
"""
import hashlib
import base64
import copy
import inspect
import io
import json
import os
import sqlite3
from contextlib import nullcontext, redirect_stdout
from pathlib import Path
import tempfile
import unittest
import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece.graph_dashboard import node_executable
from scripts.masterpiece import graph_ge_bridge as bridge


CLEAN_BASELINE = {"root": "/nonexistent", "files": {}, "dirty_paths": [],  # Real snapshot shape.
                  "git": {"head": "0" * 40, "object_format": "sha1"}}
EXPORT = ["scripts/masterpiece/**", *sorted(bridge.REQUIRED_EXPORT_EXCLUSIONS)]
HOSTS = ["api.anthropic.com", "claude.ai"]
POLICY = {"version": "1.0.0", "inference": "allowlisted", "providers": ["qwen"],
          "network": "allowlisted", "allowedHosts": HOSTS, "exportPaths": EXPORT,
          "excludedPaths": [".env", ".env.*", "*.pem", "*.key", "**/credentials*", "**/secrets*",
                            ".graph/**", ".agents/**"],
          "publication": "none", "maxWorkers": 1, "maxAttempts": 3, "maxContextTokens": 196608,
          "maxOutputTokens": 128000, "maxTurns": 12, "timeoutSeconds": 3600,
          "installedWorkerTimeoutSeconds": None, "maxCostUsd": None,
          "decisionMode": "shadow", "promotedCategories": [], "requirePlanApproval": True,
          "requireInstalledWorkerIdentity": True}
VERIFICATION = [{"image": "node:24", "argv": ["node", "-v"]}]
CONFIG = {"version": "1.0.0", "projectId": "project-123", "name": "test", "policy": POLICY,
          "verification": VERIFICATION}
TESTER = {"providerId": "qwen", "writes": ["scripts/masterpiece/test_*.py"]}
PROFILE = {"provider": "qwen", "kind": "local", "model": "qwen-code", "endpoint": None,
           "effort": None, "profile_version_sha256": "d" * 64, "client": None,
           "event_protocol": "GE_CLI_MANAGED_RUN_V1", "installed_identity": None,
           "provider_profile_sha256": None}
RUN_ID = "run-12345678"
PLAN_ID = "plan-12345678"


def selection(worker):
    """A reviewed selection record whose first candidate is the given worker."""
    return worker, {"rule": "FIRST_ELIGIBLE_IN_POLICY_ORDER",
                    "candidates": [{"provider": worker["provider"], "kind": worker.get("kind"),
                                    "state": "ELIGIBLE"}],
                    "selected": worker["provider"]}


def context_for(engine, config, worker, check_ids=None):
    return bridge._launch_review_context(engine, config, selection(worker), check_ids=check_ids)


def dev_implementation(objective, provider="qwen"):
    return {"id": "implement", "kind": "worker", "objective": objective,
            "dependsOn": [], "providerId": provider, "writes": ["scripts/masterpiece/graph_ge_bridge.py"]}


def dev_plan(objective, acceptance, provider="qwen", tester=None):
    """Released GE plan shape; the harness adds optional selector bindings."""
    steps = [{**dev_implementation(objective, provider), "dependsOn": ["tester"] if tester else []}]
    if tester:
        steps.insert(0, {"id": "tester", "kind": "worker",
                         "objective": "Act as the team's tester.\n\nAcceptance criteria:\n- " + acceptance,
                         "dependsOn": [], "providerId": provider, "writes": tester["writes"]})
    return {"version": "1.0.0", "id": PLAN_ID, "projectId": "project-123",
            "snapshotId": "1" * 64, "policyHash": "2" * 64, "createdAt": "2026-09-30T04:50:12.332Z",
            "objective": objective, "acceptance": [acceptance], "steps": steps,
            "routing": {"workflow": "bug-fix", "contextBudgetTokens": 11200, "decisionIds": []},
            "verification": VERIFICATION, "publication": "none", "cloudAuthored": False,
            "installedWorkers": []}


def dev_shown(plan):
    """What `plan-approve <id>` prints without --yes."""
    return {"planId": plan["id"], "objective": plan["objective"], "acceptance": plan["acceptance"],
            "steps": [{"id": s["id"], "kind": s["kind"], "objective": s["objective"],
                       "dependsOn": s["dependsOn"], "providerId": s["providerId"], "effort": None,
                       "templateId": None, "generatorId": None, "inputs": None, "writes": s.get("writes")}
                      for s in plan["steps"]],
            "verification": plan["verification"], "publication": plan["publication"],
            "routing": plan["routing"], "spec": None, "planSha256": "b" * 64,
            "generators": plan.get("generators", []), "installedWorkers": plan.get("installedWorkers", []),
            **({"verificationSelection": plan["verificationSelection"]} if "verificationSelection" in plan else {}),
            "next": f"Review the plan above, then run graph-engine plan-approve {plan['id']} --yes"}


def dev_status(plan, approved=True):
    approval = {"planId": plan["id"], "planSha256": "b" * 64,
                "approvedAt": "2026-09-30T04:50:18.240Z", "approvedVia": "terminal"}
    return {"planId": plan["id"], "planSha256": "b" * 64, "approved": approved,
            "approval": approval if approved else None, "approvalMatchesPlan": approved}


def dev_run(plan, data_dir, status="succeeded"):
    run = {"id": RUN_ID, "plan": plan, "status": status, "createdAt": "2026-09-30T04:52:31.503Z",
           "updatedAt": "2026-09-30T04:52:32.648Z",
           "usage": {"inputTokens": 200, "outputTokens": 100, "cachedTokens": None,
                     "costUsd": 0, "estimated": True},
           "workspace": str(Path(data_dir) / "projects/project-123/workspaces" / RUN_ID),
           "branch": "graph/" + RUN_ID, "baseCommit": "0" * 40}
    if status == "succeeded":
        run["completion"] = {"automatedChecksPassed": True, "humanAcceptance": "pending",
                             "reviewScope": "normal"}
    return run


def dev_receipt(run, provider="qwen"):
    kinds = [("plan.approval_used", None, {key: dev_status(run["plan"])["approval"][key]
                                                   for key in ("planSha256", "approvedAt", "approvedVia")}),
             ("run.started", None, {"resuming": False}),
             ("decision.retrieval", None, {"selections": {}, "callUsage": [], "decisionIds": []}),
             ("dag.step.started", "implement", {"providerId": provider, "templateId": None}),
             ("worker.completed", "implement", {"model": "qwen-code", "usage": {}}),
             ("verification.completed", "dag", {"checks": [{"code": 0, "stdout": "", "stderr": "",
                 "image": check["image"], "argv": check["argv"],
                 **({"checkId": check["id"]} if "id" in check else {})} for check in run["plan"]["verification"]],
                                                "snapshotHash": "f" * 64}),
             ("acceptance.pending_review", None, {"automatedChecksPassed": True, "reviewScope": "normal"}),
             ("decision.completion", None, {"selections": {}, "callUsage": [], "decisionIds": []}),
             ("publication.started", None, {"mode": "none", "snapshotHash": "f" * 64}),
             ("publication.completed", None, {"commit": None, "pullRequest": None}),
             ("run.succeeded", None, {"usage": run["usage"]})]
    if run["plan"].get("installedWorkers"):
        binding = run["plan"]["installedWorkers"][0]
        kinds.insert(4, ("worker.identity_used", "implement", {
            "planSha256": "b" * 64, **binding, "version": "2.1.283"}))
    events = []
    for index, (kind, step, data) in enumerate(kinds):
        event = {"version": "1.0.0", "id": f"event-{index}", "runId": run["id"],
                 "projectId": "project-123", "at": "2026-09-30T04:52:32.000Z", "type": kind, "data": data}
        if step:
            event["stepId"] = step
        events.append(event)
    return {"run": run, "events": events}


FAKE_GE = r'''#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
here = Path(__file__).resolve().parent
with open(here / "calls.jsonl", "a") as log:
    log.write(json.dumps({"argv": sys.argv[1:], "data_dir": os.environ.get("GRAPH_ENGINE_DATA_DIR"),
                          "no_feedback": os.environ.get("GRAPH_ENGINE_NO_FEEDBACK")}) + "\n")
command = sys.argv[1] if len(sys.argv) > 1 else ""
def emit(name):
    sys.stdout.write((here / name).read_text())
if command == "plan":
    emit("plan.json")
elif command == "plan-approve" and "--yes" in sys.argv:
    sys.stderr.write("bridge must never approve a plan")
    sys.exit(99)
elif command == "plan-approve":
    emit("shown.json")
elif command == "plan-status":
    emit("status.json")
elif command == "run":
    sys.stderr.write("Run " + json.loads((here / "run.json").read_text())["id"] + "\n")
    emit("run.json")
elif command == "run-receipt":
    emit("receipt.json")
elif command == "capabilities":
    sys.stdout.write("[]\n")
else:
    sys.stderr.write("unknown command " + command + "\n")
    sys.exit(2)
'''


class ManagedRunHarness:
    """A launch through the real _invoke against the fake dev-GE CLI."""

    def __init__(self, case, directory, config=None, provider="qwen", *, worker=None, check_ids=None):
        self.case, self.directory = case, directory
        self.config = config if config is not None else {**CONFIG, "tester": {
            "providerId": provider, "writes": ["scripts/masterpiece/test_ge_rehearsal_new.py"]}}
        self.request = {**GraphEngineeringBridgeTests.request(case), "title": "Selected task",
                        "handoff_head": "head-123", "graph_sha256": "c" * 64, "owner": "owner",
                        "workspace_sha256": graph.digest(CLEAN_BASELINE)}
        self.request["paths"] = [*self.request["paths"], "scripts/masterpiece/test_ge_rehearsal_new.py"]
        self.instruction = "Make the selected read-only dashboard observation change."
        fake = tempfile.TemporaryDirectory(dir="/private/tmp")
        case.addCleanup(fake.cleanup)
        self.fake = Path(fake.name)
        self.launcher = self.fake / "launcher"
        self.launcher.write_text(FAKE_GE)
        self.launcher.chmod(0o700)
        self.launcher_sha = hashlib.sha256(self.launcher.read_bytes()).hexdigest()
        self.brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                       bridge._worker_brief_value(self.request, self.instruction))
        self.engine = {"launcher": self.launcher, "launcher_sha256": self.launcher_sha,
                       "data_dir": directory, "ge_root": directory, "config": self.config,
                       "identity": {"regular": True, "launcher_sha256": self.launcher_sha,
                                    "ge_revision": "96cf8b2" * 5 + "96cf8"},
                       "reviewed_identity": {"regular": True}, "reviewed_manifest_sha256": "a" * 64,
                       "reviewed_manifest_path": directory / "reviewed.json"}
        self.profile = worker if worker is not None else {**PROFILE, "provider": provider}
        self.check_ids = check_ids
        with patch.object(bridge, "_trusted_json_sha256", side_effect=lambda value, engine, **kw: graph.digest(value)):
            self.context = context_for(self.engine, self.config, self.profile, check_ids)
        reviewed = {**self.request, "worker_brief_sha256": self.brief_sha}
        review_request = bridge._launch_review_request(reviewed, self.context, "reviewer", str(uuid.uuid4()))
        self.request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, review_request)
        self.response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {
            "kind": "GRAPH_GE_LAUNCH_REVIEW_V3", "request_id": review_request["id"],
            "request_sha256": self.request_sha, "reviewer": "reviewer", "decision": "APPROVE",
            "boundary": "Candidate only", "evidence": "Exact source and profile inspected",
            "falsifier": "Changed source or profile", "unresolved_findings": []})
        self.record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD, {
            "kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1", "request_id": review_request["id"],
            "request_sha256": self.request_sha, "response_sha256": self.response_sha,
            "worker_brief_sha256": self.brief_sha, "reviewer": "reviewer", "decision": "APPROVE"})
        self.objective = bridge._worker_objective(self.request, self.instruction)
        self.plan = dev_plan(self.objective, self.request["acceptance"], provider, self.config.get("tester"))
        verification = self.context["verification"]
        self.plan["verification"] = verification["resolved_checks"]
        if verification["catalogue_sha256"] is not None:
            self.plan["verificationSelection"] = {"catalogueSha256": verification["catalogue_sha256"],
                                                  "checkIds": check_ids}
        if self.profile["kind"] in bridge.INSTALLED_WORKER_KINDS:
            self.plan["installedWorkers"] = [{"providerId": provider,
                "providerProfileSha256": self.profile["provider_profile_sha256"],
                "identity": self.profile["installed_identity"]}]
        self.run = dev_run(self.plan, directory)
        self.receipt = dev_receipt(self.run, provider)
        self.candidate = {"task": self.request["task"], "handoff": self.request["handoff"]}
        self.fingerprint = {"kind": "GRAPH_GE_WORKSPACE_SNAPSHOT_V1", "runId": RUN_ID,
                            "workspace": self.run["workspace"], "snapshot_sha256": "e" * 64, "head": "0" * 40}
        self.fixtures(plan=self.plan, shown=dev_shown(self.plan), run=self.run, receipt=self.receipt,
                      status=dev_status(self.plan))

    def fixtures(self, **files):
        for name, value in files.items():
            (self.fake / (name + ".json")).write_text(json.dumps(value, indent=2) + "\n")

    def calls(self):
        log = self.fake / "calls.jsonl"
        return [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []

    def patches(self, *extra):
        return (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                patch.object(bridge.runtime, "process_birth", return_value="birth"),
                patch.object(bridge, "_config", return_value=self.config),
                patch.object(bridge, "_reviewed_engine", return_value=self.engine),
                patch.object(bridge, "_select_worker", return_value=selection(self.profile)),
                patch.object(bridge, "_assert_reviewed_engine", return_value=None),
                patch.object(bridge, "_plan_content_sha256", return_value="b" * 64),
                patch.object(bridge, "_trusted_json_sha256", side_effect=lambda value, engine, **kw: graph.digest(value)),
                patch.object(bridge, "_selected", return_value=(dict(self.request), {}, {}, CLEAN_BASELINE, {})),
                *extra)

    def launch(self):
        with self.stack(self.patches()):
            return bridge.launch(self.directory, "owner", self.request["handoff"], self.request["seq"],
                                 self.request["paths"], self.launcher, self.launcher_sha, None,
                                 self.directory, self.directory, self.brief_sha, self.request_sha,
                                 self.response_sha, self.record_sha, check_ids=self.check_ids)

    def approve(self):
        with self.stack(self.patches()):
            return bridge.owner_approve(self.directory, "owner", self.launcher, self.launcher_sha,
                                        None, self.directory, self.directory)

    def dispatch(self, *extra):
        extra = extra or (patch.object(bridge, "_candidate", return_value=(self.candidate, self.fingerprint)),)
        with self.stack(self.patches(*extra)):
            return bridge.run(self.directory, self.launcher, self.launcher_sha, None,
                              self.directory, self.directory)

    @staticmethod
    def stack(patches):
        from contextlib import ExitStack
        stack = ExitStack()
        for item in patches:
            stack.enter_context(item)
        return stack


class RetiredCanonicalProtocolFixture:
    """Test-only route seam for unchanged historical subordinate proof coverage."""
    def setUp(self):
        super().setUp()
        seam = patch.object(bridge, '_require_reservation_route')
        seam.start()
        self.addCleanup(seam.stop)


class GraphEngineeringBridgeTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
    def request(self):
        return {"task": "GRAPH-AGENT-LAUNCH", "dispatch_id": "GRAPH-AGENT-LAUNCH/handoff-123/2",
                "task_kind": "engineering", "source_sha256": "a" * 64,
                "handoff": "handoff-123", "seq": 2, "workspace_sha256": "b" * 64,
                "acceptance": "reviewed acceptance",
                "acceptance_count": 1, "source_dirty": False, "text_only_coverage": False,
                "paths": ["scripts/masterpiece/graph_ge_bridge.py"]}

    def evidence(self, temporary):
        directory = Path(temporary)
        directory.chmod(0o700)
        return directory

    # -- launch, owner gate and run -------------------------------------------------

    def test_launch_plans_captures_plan_text_and_stops_for_the_owner(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            result = harness.launch()
            self.assertEqual(result["state"], "OWNER_APPROVAL_REQUIRED")
            self.assertEqual(result["plan"], PLAN_ID)
            calls = harness.calls()
            self.assertEqual([call["argv"][0] for call in calls], ["plan", "plan-approve"])
            self.assertEqual(calls[1]["argv"], ["plan-approve", PLAN_ID])
            self.assertNotIn("--yes", calls[1]["argv"])
            self.assertIn(harness.instruction, calls[0]["argv"][1])
            self.assertTrue(all(call["data_dir"] == str(directory) and call["no_feedback"] == "1"
                                for call in calls))
            ledger = bridge._read(directory, bridge.LEDGER)
            self.assertEqual((ledger["state"], ledger["schema_version"]), ("PLANNED", 2))
            self.assertEqual(ledger["reviewed_manifest_name"], harness.engine["reviewed_manifest_path"].name)
            self.assertEqual(ledger["plan_text_sha256"],
                             hashlib.sha256((directory / "graph-ge-plan-approve.stdout").read_bytes()).hexdigest())
            self.assertIsNone(ledger["owner_approval_sha256"])
            self.assertIsNone(ledger["launch_review_context"]["consult"])
            self.assertEqual(bridge.status(directory)["owner_approval"], "REQUIRED")
            self.assertFalse((directory / bridge.OWNER_APPROVAL).exists())

    def test_launch_binds_exact_implementation_steps_excluding_tester_files(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            manifest = directory / bridge.STEP_MANIFEST
            steps = json.loads(manifest.read_bytes())
            self.assertEqual(steps, [dev_implementation(harness.objective)])
            self.assertFalse(set(steps[0]["writes"]) & set(harness.config["tester"]["writes"]))
            args = harness.calls()[0]["argv"]
            self.assertEqual(args[args.index("--steps") + 1], str(manifest))
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["steps_sha256"],
                             hashlib.sha256(manifest.read_bytes()).hexdigest())

    def test_launch_refuses_widened_implementation_step_before_approval(self):
        for writes in (None, ["scripts/masterpiece/**"], ["scripts/masterpiece/test_ge_rehearsal_new.py"]):
            with self.subTest(writes=writes), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                harness = ManagedRunHarness(self, self.evidence(temporary))
                plan = json.loads(json.dumps(harness.plan))
                plan["steps"][-1]["writes"] = writes
                harness.fixtures(plan=plan)
                with self.assertRaisesRegex(graph.GraphError, "expanded the selected single-worker task"):
                    harness.launch()
                self.assertEqual([call["argv"][0] for call in harness.calls()], ["plan"])

    def test_run_is_refused_without_an_owner_record_and_spends_nothing(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            before = len(harness.calls())
            with self.assertRaisesRegex(graph.GraphError, "no owner approval record"):
                harness.dispatch()
            self.assertEqual(len(harness.calls()), before)  # Not even the recapture ran.
            self.assertFalse(any("run" == call["argv"][0] for call in harness.calls()))
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["state"], "PLANNED")

    def test_owner_approval_records_existing_status_without_second_approval(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            result = harness.approve()
            self.assertEqual(result["state"], "OWNER_APPROVED")
            record = bridge._read(directory, bridge.OWNER_APPROVAL)
            self.assertEqual(record["kind"], "GRAPH_GE_OWNER_APPROVAL_V2")
            self.assertEqual(record["ge_plan_sha256"], "b" * 64)
            self.assertEqual(record["ge_approval"], dev_status(harness.plan)["approval"])
            self.assertNotIn("terminal", record)
            self.assertNotIn("confirmation_length", record)
            self.assertEqual(harness.calls()[-1]["argv"], ["plan-status", PLAN_ID])
            self.assertFalse(any("--yes" in call["argv"] for call in harness.calls()))
            self.assertEqual(bridge.status(directory)["owner_approval"], "RECORDED")
            with self.assertRaisesRegex(graph.GraphError, "already recorded"):
                harness.approve()

    def test_launch_requires_tester_with_exact_new_reviewed_paths(self):
        for change in ("missing", "wrong-worker", "broad", "outside-scope", "existing"):
            with self.subTest(change=change), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                harness = ManagedRunHarness(self, self.evidence(temporary))
                config = json.loads(json.dumps(harness.config))
                baseline = json.loads(json.dumps(CLEAN_BASELINE))
                if change == "missing":
                    del config["tester"]
                elif change == "wrong-worker":
                    config["tester"]["providerId"] = "unreviewed"
                elif change == "broad":
                    config["tester"]["writes"] = ["scripts/masterpiece/test_*.py"]
                elif change == "outside-scope":
                    config["tester"]["writes"] = ["scripts/masterpiece/test_not_reviewed.py"]
                else:
                    baseline["files"][config["tester"]["writes"][0]] = {"kind": "file"}
                with self.assertRaises(graph.GraphError):
                    bridge._require_tester_scope(harness.request, config, baseline, harness.profile)
                if change == "missing":
                    harness.config = config
                    with self.assertRaisesRegex(graph.GraphError, "configured tester"):
                        harness.launch()
                    self.assertEqual(harness.calls(), [])
                self.assertEqual(harness.calls(), [])

    def test_run_with_a_matching_owner_record_captures_the_candidate_and_never_consults(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            harness.approve()
            result = harness.dispatch()
            self.assertEqual(result["state"], "CANDIDATE_REVIEW_REQUIRED")
            self.assertEqual(result["run"], RUN_ID)
            argv = [call["argv"] for call in harness.calls()]
            self.assertEqual([item[0] for item in argv],
                             ["plan", "plan-approve", "plan-status", "plan-status", "run", "run-receipt"])
            self.assertEqual(argv[-3], ["plan-status", PLAN_ID])  # Read-only stored approval check.
            self.assertEqual(argv[-2], ["run", PLAN_ID])
            self.assertFalse({"dual-consult", "outcome-record", "workspace-fingerprint", "outcome-summary"}
                             & {item[0] for item in argv})
            self.assertTrue(all(call["data_dir"] == str(directory) for call in harness.calls()))
            ledger = bridge._read(directory, bridge.LEDGER)
            self.assertEqual(ledger["run_id"], RUN_ID)
            self.assertEqual(bridge._read(directory, bridge.WORKSPACE_SNAPSHOT), harness.fingerprint)
            self.assertEqual(bridge._read(directory, "graph-ge-candidate.json"), harness.candidate)
            stages = [item["stage"] for item in ledger["process_history"]]
            self.assertEqual(stages, ["plan", "plan-approve", "plan-status-owner-view",
                                      "plan-status-before-run", "run", "run-receipt"])
            self.assertEqual(json.loads((directory / "graph-ge-plan-status-before-run.stdout").read_bytes())["planSha256"],
                             bridge._read(directory, bridge.OWNER_APPROVAL)["ge_plan_sha256"])

    def test_run_is_refused_when_the_stored_plan_or_approval_changed(self):
        for change in ("changed-plan", "approval-removed", "approval-replaced"):
            with self.subTest(change=change), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                harness = ManagedRunHarness(self, directory)
                harness.launch()
                harness.approve()
                status = dev_status(harness.plan)
                if change == "changed-plan":
                    status["planSha256"] = "9" * 64
                    expected = "matching stored owner approval"
                elif change == "approval-removed":
                    status = dev_status(harness.plan, approved=False)
                    expected = "matching stored owner approval"
                else:
                    status["approval"]["approvedAt"] = "2026-10-01T00:00:00Z"
                    expected = "stored approval changed"
                harness.fixtures(status=status)
                with self.assertRaisesRegex(graph.GraphError, expected):
                    harness.dispatch()
                self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))
                with self.assertRaisesRegex(graph.GraphError, "not awaiting this stage|logs already exist"):
                    harness.dispatch()

    def test_display_formatting_does_not_replace_stored_plan_identity(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            harness = ManagedRunHarness(self, self.evidence(temporary))
            harness.launch()
            harness.approve()
            harness.fixtures(shown={**dev_shown(harness.plan), "next": "Display wording changed"})
            self.assertEqual(harness.dispatch()["state"], "CANDIDATE_REVIEW_REQUIRED")
            self.assertFalse(any("--yes" in call["argv"] for call in harness.calls()))

    def test_owner_record_requires_existing_ge_approval_and_never_approves(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            harness.fixtures(status=dev_status(harness.plan, approved=False))
            with self.assertRaisesRegex(graph.GraphError, "matching stored owner approval"):
                harness.approve()
            self.assertFalse((directory / bridge.OWNER_APPROVAL).exists())
            self.assertFalse(any("--yes" in call["argv"] for call in harness.calls()))

    def test_receipt_requires_the_recorded_approval_used_by_the_run(self):
        for change in ("missing", "reordered", "wrong-hash", "wrong-date", "wrong-channel"):
            with self.subTest(change=change), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                harness = ManagedRunHarness(self, directory)
                harness.launch()
                harness.approve()
                receipt = json.loads(json.dumps(harness.receipt))
                event = next(event for event in receipt["events"] if event["type"] == "plan.approval_used")
                if change == "missing":
                    receipt["events"].remove(event)
                elif change == "reordered":
                    receipt["events"][0], receipt["events"][1] = receipt["events"][1], receipt["events"][0]
                else:
                    key = {"wrong-hash": "planSha256", "wrong-date": "approvedAt", "wrong-channel": "approvedVia"}[change]
                    event["data"][key] = "other"
                harness.fixtures(receipt=receipt)
                with self.assertRaisesRegex(graph.GraphError, "plan.approval_used"):
                    harness.dispatch()
                self.assertFalse((directory / "graph-ge-candidate.json").exists())

    def test_approval_used_malformed_evidence_refuses_cleanly(self):
        approval = {"ge_approval": dev_status(dev_plan("Fix", "acc"))["approval"]}
        for receipt in (None, {}, {"events": None}, {"events": {}}, {"events": [None]},
                        {"events": [{"type": "plan.approval_used", "data": None}]}):
            with self.subTest(receipt=receipt), self.assertRaises(graph.GraphError):
                bridge._assert_approval_used(receipt, approval)
        for owner in (None, {}, {"ge_approval": None}, {"ge_approval": []}):
            with self.subTest(owner=owner), self.assertRaises(graph.GraphError):
                bridge._assert_approval_used({"events": []}, owner)

    def repeated_receipt(self):
        plan = dev_plan("Fix", "acc")
        run = dev_run(plan, Path("/private/tmp/receipt-fixture"))
        receipt = dev_receipt(run)
        approval, start = receipt["events"][:2]
        acknowledgement = {**approval, "id": "recovery", "type": "recovery.acknowledged", "data": {}}
        resumed_approval = {**approval, "id": "resumed-approval", "data": dict(approval["data"])}
        resumed_start = {**start, "id": "resumed-start", "data": {"resuming": True}}
        receipt["events"][2:2] = [acknowledgement, resumed_approval, resumed_start]
        return receipt, {"ge_approval": dev_status(plan)["approval"]}

    def test_approval_consumption_tracks_each_actual_start(self):
        receipt, owner = self.repeated_receipt()
        bridge._assert_approval_used(receipt, owner)  # Same human approval may authorize separate starts.
        historical = json.loads(json.dumps(receipt))
        historical["events"][0]["data"]["approvedAt"] = "2026-09-29T04:50:18.240Z"
        bridge._assert_approval_used(historical, owner)  # Only the latest consumed record equals today's record.
        abandoned = json.loads(json.dumps(receipt))
        del abandoned["events"][1]  # Initial process died after approval but before run.started.
        bridge._assert_approval_used(abandoned, owner)
        intervening = json.loads(json.dumps(receipt))
        intervening["events"].insert(1, {**receipt["events"][0], "id": "database-warning",
                                        "type": "security.database_missing", "data": {}})
        bridge._assert_approval_used(intervening, owner)  # Consumption need not be adjacent to start.
        for change in ("missing", "reordered", "stale-resume", "missing-ack", "late-ack",
                       "duplicate-id", "wrong-run", "no-start", "late-approval", "old-plan",
                       "missing-resuming", "string-resuming", "second-initial", "missing-version",
                       "extra-step", "missing-time"):
            changed = json.loads(json.dumps(receipt))
            events = changed["events"]
            if change == "missing":
                del events[0]
            elif change == "reordered":
                events[0], events[1] = events[1], events[0]
            elif change == "stale-resume":
                del events[3]
            elif change == "missing-ack":
                del events[2]
            elif change == "late-ack":
                events[2], events[3] = events[3], events[2]
            elif change == "duplicate-id":
                events[3]["id"] = events[0]["id"]
            elif change == "wrong-run":
                events[3]["runId"] = "foreign-run"
            elif change == "no-start":
                changed["events"] = [event for event in events if event["type"] != "run.started"]
            elif change == "late-approval":
                events.append(events.pop(3))
            elif change == "old-plan":
                events[0]["data"]["planSha256"] = "c" * 64
            elif change == "missing-resuming":
                del events[4]["data"]["resuming"]
            elif change == "string-resuming":
                events[4]["data"]["resuming"] = "true"
            elif change == "second-initial":
                events[4]["data"]["resuming"] = False
            elif change == "missing-version":
                del events[3]["version"]
            elif change == "extra-step":
                events[3]["stepId"] = "implement"
            else:
                del events[3]["at"]
            with self.subTest(change=change), self.assertRaisesRegex(graph.GraphError, "plan.approval_used"):
                bridge._assert_approval_used(changed, owner)

    def test_success_receipt_requires_latest_start_evidence(self):
        receipt, owner = self.repeated_receipt()
        run, plan = receipt["run"], receipt["run"]["plan"]
        data = Path("/private/tmp/receipt-fixture")
        self.assertIs(bridge.validate_run_receipt(receipt, run, plan, "project-123", data), receipt)
        for change in ("old-success", "pending-recovery", "pending-approval", "old-verification",
                       "old-acceptance", "early-acceptance", "late-acceptance", "early-success",
                       "old-stop", "second-publication", "interrupted"):
            changed = json.loads(json.dumps(receipt))
            events = changed["events"]
            if change in ("old-success", "pending-recovery", "pending-approval"):
                original = dev_receipt(changed["run"])
                suffix = events[2:5] if change == "old-success" else [events[2 if change == "pending-recovery" else 3]]
                changed["events"] = original["events"] + suffix
            elif change in ("old-verification", "old-acceptance"):
                kind = "verification.completed" if change == "old-verification" else "acceptance.pending_review"
                event = next(event for event in events if event["type"] == kind)
                events.remove(event)
                events.insert(2, event)
            elif change in ("early-acceptance", "late-acceptance"):
                event = next(event for event in events if event["type"] == "acceptance.pending_review")
                events.remove(event)
                if change == "early-acceptance":
                    events.insert(5, event)
                else:
                    events.append(event)
            elif change == "early-success":
                event = events.pop()
                events.insert(5, event)
            elif change == "old-stop":
                events.insert(2, {**events[1], "id": "old-stop", "type": "run.stopped", "data": {"status": "failed"}})
            elif change == "second-publication":
                event = next(event for event in events if event["type"] == "publication.started")
                events.append({**event, "id": "another-publication"})
            else:
                changed["run"]["status"] = "needs_reconciliation"
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge.validate_run_receipt(changed, changed["run"], changed["run"]["plan"], "project-123", data)

    def test_full_plan_hash_uses_reviewed_node_json_semantics(self):
        node = node_executable()
        self.assertIsNotNone(node, "The graph runtime requires Node for GE plan hashing")
        # This fixture explicitly reviews the located executable bytes; production
        # takes its expected identity only from the source-pinned private manifest.
        identity = {"node": {**bridge._node_file_identity(node), "version": "v24.0.0"}}
        raw = b'{"fraction":1e-7,"negativeZero":-0,"astral":"\\ud83d\\ude00","numericKeys":{"10":1,"2":2}}'
        canonical = '{"fraction":1e-7,"negativeZero":0,"astral":"😀","numericKeys":{"2":2,"10":1}}'
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            manifest = directory / "reviewed.json"
            pin = bridge._write(directory, manifest.name, {"schema_version": 2, "review_state": "REVIEWED",
                                "identity": identity, "ge_data_dir": str(directory)})
            with patch.object(bridge, "REVIEWED_MANIFEST_SHA256", pin):
                self.assertEqual(bridge._plan_content_sha256(raw, identity, directory=directory,
                                                            manifest_name=manifest.name),
                                 hashlib.sha256(canonical.encode()).hexdigest())
                invalid = {"node": {**identity["node"], "sha256": "0" * 64}}
                with self.assertRaisesRegex(graph.GraphError, "reviewed Node identity"):
                    bridge._plan_content_sha256(raw, invalid, directory=directory, manifest_name=manifest.name)


    def test_launch_refuses_display_hash_of_a_different_full_plan(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            harness = ManagedRunHarness(self, self.evidence(temporary))
            # Displayed objectives/steps can match while a hidden snapshot or policy
            # field differs: GE's full stored hash must still match the first plan.
            harness.fixtures(shown={**dev_shown(harness.plan), "planSha256": "e" * 64})
            with self.assertRaisesRegex(graph.GraphError, "complete retained plan"):
                harness.launch()
            self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))

    def test_policy_requires_generic_approval_even_without_publication(self):
        for value in (None, False, 1):
            config = json.loads(json.dumps(CONFIG))
            if value is None:
                del config["policy"]["requirePlanApproval"]
            else:
                config["policy"]["requirePlanApproval"] = value
            with self.subTest(value=value), self.assertRaises(graph.GraphError):
                bridge._checked_config(config)

    def test_run_is_refused_when_the_owner_record_binds_another_plan(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            harness.approve()
            record = bridge._read(directory, bridge.OWNER_APPROVAL)
            for key, value in (("plan_id", "plan-other"), ("plan_text_sha256", "9" * 64),
                               ("owner", "someone-else"), ("scope_sha256", "9" * 64)):
                ledger = bridge._read(directory, bridge.LEDGER)
                ledger["owner_approval_sha256"] = bridge._write(directory, bridge.OWNER_APPROVAL, {**record, key: value})
                bridge._write(directory, bridge.LEDGER, ledger)
                with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, "does not bind this plan"):
                    harness.dispatch()
            self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))

    def test_run_is_refused_without_the_dedicated_data_dir(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            harness.approve()
            harness.engine["data_dir"] = None
            with self.assertRaisesRegex(graph.GraphError, "GRAPH_ENGINE_DATA_DIR"):
                harness.dispatch()
            self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))
            with self.assertRaisesRegex(graph.GraphError, "GRAPH_ENGINE_DATA_DIR"):
                bridge._engine(harness.launcher, harness.launcher_sha, None, directory, CONFIG)

    def test_run_disposes_a_run_that_escalated_to_an_unreviewed_worker(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.receipt["events"].insert(3, {**harness.receipt["events"][3], "id": "foreign",
                                                 "data": {"providerId": "claude", "templateId": None}})
            harness.fixtures(receipt=harness.receipt)
            harness.launch()
            harness.approve()
            with self.assertRaises(bridge.WorkerProvenanceRefused):
                harness.dispatch(patch.object(bridge, "_candidate", side_effect=AssertionError("captured foreign bytes")))
            self.assertFalse((directory / "graph-ge-candidate.json").exists())

    def test_a_decision_consult_in_the_receipt_refuses_the_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.receipt["events"][2]["data"]["decisionIds"] = ["decision-1"]
            harness.fixtures(receipt=harness.receipt)
            harness.launch()
            harness.approve()
            with self.assertRaisesRegex(graph.GraphError, "decision consult"):
                harness.dispatch()

    def test_worker_availability_drift_after_planning_prevents_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            harness.approve()
            drifted = {**harness.profile, "profile_version_sha256": "f" * 64}
            with self.assertRaisesRegex(graph.GraphError, "worker availability or export policy changed"):
                harness.dispatch(patch.object(bridge, "_select_worker", return_value=selection(drifted)),
                                 patch.object(bridge, "_candidate", side_effect=AssertionError("ran")))
            self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))

    def test_launch_without_review_refuses_before_any_model_call(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            with (harness.stack(harness.patches(patch.object(bridge, "_invoke", side_effect=AssertionError("model called")))),
                  self.assertRaisesRegex(graph.GraphError, "exact SHA-256 pins")):
                bridge.launch(directory, "owner", harness.request["handoff"], harness.request["seq"],
                              harness.request["paths"], harness.launcher, harness.launcher_sha, None,
                              directory, directory, harness.brief_sha)
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_launch_refuses_unexportable_paths_before_any_model_call(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory, provider="claude")
            harness.profile["kind"] = "claude"
            config = {**CONFIG, "policy": {**POLICY, "providers": ["claude"],
                                           "exportPaths": ["backend/src/**", *sorted(bridge.REQUIRED_EXPORT_EXCLUSIONS)]}}
            harness.config = config
            with (harness.stack(harness.patches(patch.object(bridge, "_invoke", side_effect=AssertionError("model called")))),
                  self.assertRaisesRegex(graph.GraphError, "outside the export allowlist")):
                bridge.launch(directory, "owner", harness.request["handoff"], harness.request["seq"],
                              harness.request["paths"], harness.launcher, harness.launcher_sha, None,
                              directory, directory, harness.brief_sha, harness.request_sha,
                              harness.response_sha, harness.record_sha)
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_live_dispatch_refuses_unpinned_runtime_before_creating_a_record(self):
        self.assertTrue(bridge.MANAGED_DISPATCH_ENABLED)
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            # Manifest authority precedes launcher inspection and any Git/Node probe.
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_engine", side_effect=AssertionError("unreviewed runtime probed")) as inspect_engine,
                  self.assertRaisesRegex(graph.GraphError,
                      r"^reviewed GE runtime manifest must be retained in evidence directory$")):
                bridge.launch(directory, "owner", "handoff", 0, [], Path("/missing"), "a" * 64,
                              Path("/missing-manifest"), Path("/private/tmp"), Path("/private/tmp"))
            inspect_engine.assert_not_called()
            self.assertFalse((directory / bridge.LEDGER).exists())

    # -- brief and review ----------------------------------------------------------

    def test_private_worker_brief_binds_selection(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64}
        instruction = "Add read-only observed worker status and absent/live/uncertain tests."
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, bridge._worker_brief_value(request, instruction))
            self.assertEqual(bridge._worker_brief(directory, request, digest), instruction)
            self.assertIn(instruction, bridge._worker_objective(request, instruction))
            for key, altered in (("task", "OTHER"), ("handoff", "other"), ("seq", 3),
                                 ("handoff_head", "other-head"), ("graph_sha256", "e" * 64),
                                 ("source_sha256", "d" * 64), ("workspace_sha256", "e" * 64),
                                 ("paths", ["other.py"])):
                with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, "does not bind"):
                    bridge._worker_brief(directory, {**request, key: altered}, digest)
            with self.assertRaisesRegex(graph.GraphError, "pinned digest"):
                bridge._worker_brief(directory, request, "f" * 64)
            path = directory / bridge.WORKER_BRIEF
            path.chmod(0o644)
            with self.assertRaises(graph.GraphError):
                bridge._worker_brief(directory, request, digest)
            path.chmod(0o600)
            path.unlink()
            path.write_bytes(b"x" * (bridge.MAX_WORKER_BRIEF + 1))
            path.chmod(0o600)
            with self.assertRaisesRegex(graph.GraphError, "private bounded"):
                bridge._worker_brief(directory, request, digest)

    def test_worker_instruction_bound_admits_a_specified_task_and_its_brief(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            path = directory / "instruction.txt"

            def instruction_file(raw):
                if path.exists():
                    path.unlink()
                descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                with os.fdopen(descriptor, "wb") as stream:
                    stream.write(raw)
                return bridge._instruction_file(path)

            worst = b'"\n' * (bridge.MAX_WORKER_INSTRUCTION // 2)
            instruction = instruction_file(worst)
            brief = bridge._worker_brief_value(request, instruction)
            self.assertLessEqual(len(bridge._json_bytes(brief)), bridge.MAX_WORKER_BRIEF)
            digest = bridge._write(directory, bridge.WORKER_BRIEF, brief)
            self.assertEqual(bridge._worker_brief(directory, request, digest), instruction)
            with self.assertRaisesRegex(graph.GraphError, "private and bounded"):
                instruction_file(worst + b"x")
            oversized = {**brief, "instruction": "x" * (bridge.MAX_WORKER_INSTRUCTION + 1)}
            digest = bridge._write(directory, bridge.WORKER_BRIEF, oversized)
            with self.assertRaisesRegex(graph.GraphError, "empty or unbounded"):
                bridge._worker_brief(directory, request, digest)

    def prepare(self, directory, harness_request, config, worker, instruction, **kwargs):
        engine = {"identity": {"regular": True}, "data_dir": directory, "reviewed_manifest_sha256": "a" * 64}
        with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
              patch.object(bridge, "_config", return_value=config),
              patch.object(bridge, "_reviewed_engine", return_value=engine),
              patch.object(bridge, "_selected", return_value=(harness_request, {}, {}, CLEAN_BASELINE, {})),
              patch.object(bridge, "_select_worker", return_value=selection(worker)),
              patch.object(bridge, "_invoke", side_effect=AssertionError("prepare called a model"))):
            return bridge.prepare_launch_review(
                directory, "owner", "reviewer", harness_request["handoff"], harness_request["seq"],
                harness_request["paths"], None, "a" * 64, None, directory, directory, instruction, **kwargs)

    def test_prepare_binds_and_exposes_the_installed_worker_export_scope(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        profile = {**PROFILE, "provider": "claude", "kind": "claude", "model": "claude-sonnet-5"}
        allowed = ["scripts/masterpiece/**", *sorted(bridge.REQUIRED_EXPORT_EXCLUSIONS)]
        refused_list = ["backend/src/**", *sorted(bridge.REQUIRED_EXPORT_EXCLUSIONS)]
        for exported, refused in ((allowed, False), (refused_list, True)):
            with self.subTest(exported=exported), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                instruction = directory / "instruction.txt"
                instruction.write_text("Add a read-only observed worker status.")
                instruction.chmod(0o600)
                config = {**CONFIG, "policy": {**POLICY, "providers": ["claude"], "exportPaths": exported}}
                if refused:
                    with self.assertRaisesRegex(graph.GraphError, "outside the export allowlist"):
                        self.prepare(directory, request, config, profile, instruction)
                    self.assertFalse((directory / bridge.LAUNCH_REVIEW_REQUEST).exists())
                    continue
                self.prepare(directory, request, config, profile, instruction)
                reviewed = bridge._read(directory, bridge.LAUNCH_REVIEW_REQUEST)
                self.assertEqual(reviewed["runtime"]["export"], {"patterns": exported, "hosts": sorted(HOSTS)})
                self.assertIsNone(reviewed["runtime"]["consult"])
                self.assertEqual(reviewed["runtime"]["owner_gate"]["kind"], "GRAPH_GE_OWNER_APPROVAL_V2")
                self.assertIn("decision_consult", reviewed["exclusions"])

    def test_prepared_launch_review_requires_distinct_exact_approval(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            instruction = directory / "instruction.txt"
            instruction.write_text("Add a read-only observed worker status.")
            instruction.chmod(0o600)
            prepared = self.prepare(directory, request, CONFIG, PROFILE, instruction)
            same = self.prepare(directory, request, CONFIG, PROFILE, instruction)
            self.assertEqual(prepared["request_sha256"], same["request_sha256"])
            pinned = {**request, "worker_brief_sha256": prepared["worker_brief_sha256"]}
            reviewed = bridge._read(directory, bridge.LAUNCH_REVIEW_REQUEST)
            self.assertEqual(reviewed["kind"], "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V3")
            self.assertEqual(reviewed["runtime"]["worker"], PROFILE)
            context = reviewed["runtime"]
            response = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V3", "request_id": reviewed["id"],
                        "request_sha256": prepared["request_sha256"], "reviewer": "reviewer",
                        "decision": "APPROVE", "boundary": "Candidate only",
                        "evidence": "Exact source and profile inspected",
                        "falsifier": "Changed source or profile", "unresolved_findings": []}
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            with patch.object(bridge.runtime, "lease", return_value=nullcontext()):
                recorded = bridge.record_launch_review(directory, prepared["request_sha256"], response_sha)
            self.assertEqual(recorded["decision"], "APPROVE")
            self.assertEqual(bridge._validate_launch_review(
                directory, pinned, context, prepared["request_sha256"], response_sha,
                record_sha256=recorded["record_sha256"]), response)
            old_kind_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {**response, "kind": "GRAPH_GE_LAUNCH_REVIEW_V2"})
            with self.assertRaisesRegex(graph.GraphError, "invalid"):
                bridge._validate_launch_review(directory, pinned, context, prepared["request_sha256"], old_kind_sha)
            bridge._write(directory, bridge.LAUNCH_REVIEW, response)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, {**pinned, "source_sha256": "f" * 64},
                                               context, prepared["request_sha256"], response_sha)
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                bridge._validate_launch_review(directory, pinned, {**context, "consult": {"laya": True}},
                                               prepared["request_sha256"], response_sha)
            rejected_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {**response, "decision": "REJECT"})
            with self.assertRaisesRegex(graph.GraphError, "did not approve"):
                bridge._validate_launch_review(directory, pinned, context, prepared["request_sha256"], rejected_sha)
            self_request = bridge._launch_review_request(pinned, context, "owner", str(uuid.uuid4()))
            self_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, self_request)
            with self.assertRaisesRegex(graph.GraphError, "distinct independent reviewer"):
                bridge._validate_launch_review(directory, pinned, context, self_sha, rejected_sha)

    def test_recorded_decisions_are_retained_before_explicit_fresh_retry(self):
        request = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                   "graph_sha256": "c" * 64, "owner": "owner"}
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            old_brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                          bridge._worker_brief_value(request, "Old instruction."))
            engine = {"identity": {"regular": True}, "data_dir": directory, "reviewed_manifest_sha256": "a" * 64}
            context = context_for(engine, CONFIG, PROFILE)
            old = bridge._launch_review_request({**request, "worker_brief_sha256": old_brief_sha},
                                                context, "reviewer", str(uuid.uuid4()))
            old_request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, old)
            rejection = {"kind": "GRAPH_GE_LAUNCH_REVIEW_V3", "request_id": old["id"],
                         "request_sha256": old_request_sha, "reviewer": "reviewer",
                         "decision": "REJECT", "boundary": "Candidate only",
                         "evidence": "Instruction too broad", "falsifier": "Narrow the brief",
                         "unresolved_findings": ["instruction needs narrowing"]}
            old_response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, rejection)
            instruction = directory / "instruction.txt"
            instruction.write_text("Narrowed read-only dashboard status.")
            instruction.chmod(0o600)
            with patch.object(bridge.runtime, "lease", return_value=nullcontext()):
                recorded = bridge.record_launch_review(directory, old_request_sha, old_response_sha)
            self.assertFalse(recorded["review_approved"])
            with self.assertRaisesRegex(graph.GraphError, "explicit retry"):
                self.prepare(directory, request, CONFIG, PROFILE, instruction)
            old_prefix = "graph-ge-retired-" + old["id"] + "-"
            os.replace(directory / bridge.WORKER_BRIEF, directory / (old_prefix + bridge.WORKER_BRIEF))
            prepared = self.prepare(directory, request, CONFIG, PROFILE, instruction, retry=True)
            self.assertNotEqual(prepared["request_id"], old["id"])
            for name in (bridge.WORKER_BRIEF, bridge.LAUNCH_REVIEW_REQUEST, bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD):
                self.assertTrue((directory / (old_prefix + name)).is_file())
            self.assertFalse((directory / bridge.LAUNCH_REVIEW).exists())

    def test_retry_retires_brief_only_and_stale_pending_request(self):
        original = {**self.request(), "title": "Selected task", "handoff_head": "head-123",
                    "graph_sha256": "c" * 64, "owner": "owner"}
        for state in ("brief-only", "pending"):
            with self.subTest(state=state), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                old_brief_sha = bridge._write(directory, bridge.WORKER_BRIEF,
                                              bridge._worker_brief_value(original, "Old instruction."))
                engine = {"identity": {"regular": True}, "data_dir": directory, "reviewed_manifest_sha256": "a" * 64}
                context = context_for(engine, CONFIG, PROFILE)
                pending = None
                if state == "pending":
                    pending = bridge._launch_review_request({**original, "worker_brief_sha256": old_brief_sha},
                                                            context, "reviewer", str(uuid.uuid4()))
                    bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, pending)
                    prefix = "graph-ge-retired-" + pending["id"] + "-"
                    os.replace(directory / bridge.WORKER_BRIEF, directory / (prefix + bridge.WORKER_BRIEF))
                current = {**original, "source_sha256": "f" * 64}
                instruction = directory / "instruction.txt"
                instruction.write_text("Current, narrower instruction.")
                instruction.chmod(0o600)
                fresh = self.prepare(directory, current, CONFIG, PROFILE, instruction, retry=True)
                self.assertNotEqual(fresh["worker_brief_sha256"], old_brief_sha)
                if pending is None:
                    self.assertTrue((directory / (f"graph-ge-orphan-{old_brief_sha[:16]}-0-" + bridge.WORKER_BRIEF)).is_file())
                else:
                    self.assertNotEqual(fresh["request_id"], pending["id"])
                    self.assertTrue((directory / (prefix + bridge.LAUNCH_REVIEW_REQUEST)).is_file())

    def test_retry_refuses_unrecorded_response(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            bridge._write(directory, bridge.LAUNCH_REVIEW, {"decision": "REJECT"})
            with self.assertRaisesRegex(graph.GraphError, "review-record"):
                bridge._retire_launch_review(directory)
            self.assertTrue((directory / bridge.LAUNCH_REVIEW).is_file())

    def test_launch_review_artifacts_survive_partial_archive(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            brief_sha = bridge._write(directory, bridge.WORKER_BRIEF, {"instruction": "bounded"})
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, {"kind": "review-request"})
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {"kind": "review-response"})
            record_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_RECORD, {"kind": "review-record"})
            ledger = {"request": {"handoff": "handoff-123", "worker_brief_sha256": brief_sha,
                                  "launch_review_request_sha256": request_sha,
                                  "launch_review_sha256": response_sha,
                                  "launch_review_record_sha256": record_sha},
                      "state": "ABORTED_RECONCILED", "launch_review_context": {}}
            ledger["archive_manifest"] = {bridge.WORKER_BRIEF: brief_sha, bridge.LAUNCH_REVIEW_REQUEST: request_sha,
                                          bridge.LAUNCH_REVIEW: response_sha, bridge.LAUNCH_REVIEW_RECORD: record_sha}
            bridge._write(directory, bridge.LEDGER, ledger)
            prefix = bridge._archive_prefix(ledger)
            os.replace(directory / bridge.LAUNCH_REVIEW_REQUEST, directory / (prefix + bridge.LAUNCH_REVIEW_REQUEST))
            archive = Path(bridge._archive(directory, ledger))
            self.assertTrue(archive.is_file())
            for name in (bridge.WORKER_BRIEF, bridge.LAUNCH_REVIEW_REQUEST, bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD):
                self.assertTrue((directory / (prefix + name)).is_file())
                self.assertFalse((directory / name).exists())

    # -- selection, plans, receipts, capture ---------------------------------------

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
            frozen = bridge._selected(Path("/private/tmp"), "owner", request["handoff"], 2, request["paths"])[0]
            self.assertEqual(frozen["source_sha256"], graph.digest(binding))
            self.assertEqual(frozen["dispatch_id"], request["dispatch_id"])
            with self.assertRaises(graph.GraphError):
                bridge._selected(Path("/private/tmp"), "owner", request["handoff"], 2,
                                 ["scripts/masterpiece/not-declared.py"])
            with self.assertRaises(graph.GraphError):
                bridge._selected(Path("/private/tmp"), "wrong-owner", request["handoff"], 2, request["paths"])

    def test_reviewed_launcher_identity_is_required(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            os.chmod(root, 0o700)
            launcher = root / "launcher"
            launcher.write_text(f'#!/usr/bin/env python3\nNODE = "/usr/bin/false"\nGRAPH_ENGINE_DATA_DIR = "{root}"\n')
            launcher.chmod(0o700)
            expected = hashlib.sha256(launcher.read_bytes()).hexdigest()
            with patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}):
                self.assertEqual(bridge._engine(launcher, expected, root, root, CONFIG)["launcher"], launcher)
                launcher.write_text(f'#!/usr/bin/env python3\nNODE = "/usr/bin/false"\nGRAPH_ENGINE_DATA_DIR = "{root}/other"\n')
                with self.assertRaisesRegex(graph.GraphError, "pins a different GRAPH_ENGINE_DATA_DIR"):
                    bridge._engine(launcher, hashlib.sha256(launcher.read_bytes()).hexdigest(), root, root, CONFIG)
                launcher.write_text("#!/bin/sh\nexit 1\n")
                with self.assertRaises(graph.GraphError):
                    bridge._engine(launcher, expected, root, root, CONFIG)
                with self.assertRaisesRegex(graph.GraphError, "pin its node runtime"):
                    bridge._engine(launcher, hashlib.sha256(launcher.read_bytes()).hexdigest(), root, root, CONFIG)
                launcher.chmod(0o755)
                with self.assertRaises(graph.GraphError):
                    bridge._engine(launcher, hashlib.sha256(launcher.read_bytes()).hexdigest(), root, root, CONFIG)

    def test_engine_refuses_a_decisions_profile(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            os.chmod(root, 0o700)
            launcher = root / "launcher"
            launcher.write_text(f'#!/usr/bin/env python3\nNODE = "/usr/bin/false"\nGRAPH_ENGINE_DATA_DIR = "{root}"\n')
            launcher.chmod(0o700)
            (root / "projects/project-123").mkdir(parents=True)
            (root / "projects/project-123/decisions.json").write_text("[]")
            with (patch.object(bridge, "_runtime_identity", return_value={"reviewed": True}),
                  self.assertRaisesRegex(graph.GraphError, "no consult is permitted")):
                bridge._engine(launcher, hashlib.sha256(launcher.read_bytes()).hexdigest(), root, root, CONFIG)

    def test_plan_cannot_expand_worker_or_publication_scope(self):
        objective = "Selected graph task. Candidate paths only: exact.py."
        plan = dev_plan(objective, "Reviewed acceptance")
        self.assertIs(bridge.validate_plan(plan, CONFIG, objective, "Reviewed acceptance", PROFILE, dev_implementation(objective)), plan)
        with_tester = {**CONFIG, "tester": TESTER}
        tester_plan = dev_plan(objective, "Reviewed acceptance", tester=TESTER)
        self.assertIs(bridge.validate_plan(tester_plan, with_tester, objective, "Reviewed acceptance", PROFILE, dev_implementation(objective)), tester_plan)
        for change in ({"publication": "draft-pr"}, {"acceptance": []}, {"steps": plan["steps"] * 2},
                       {"cloudAuthored": True}, {"routing": {**plan["routing"], "decisionIds": ["d1"]}},
                       {"steps": tester_plan["steps"]}):
            altered = {**plan, **change}
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge.validate_plan(altered, CONFIG, objective, "Reviewed acceptance", PROFILE, dev_implementation(objective))
        with self.assertRaises(graph.GraphError):  # A configured tester must be planned.
            bridge.validate_plan(plan, with_tester, objective, "Reviewed acceptance", PROFILE, dev_implementation(objective))
        foreign_tester = json.loads(json.dumps(tester_plan))
        foreign_tester["steps"][0]["providerId"] = "claude"
        with self.assertRaises(graph.GraphError):
            bridge.validate_plan(foreign_tester, with_tester, objective, "Reviewed acceptance", PROFILE, dev_implementation(objective))

    def test_out_of_scope_isolated_patch_never_becomes_brightpath_proposal(self):
        request = self.request()
        request.update(graph_sha256="g", workspace_sha256="w", owner="owner", seq=0)
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            run_workspace = data / "projects" / "project-123" / "workspaces" / "run-12345"
            run_workspace.mkdir(parents=True)
            baseline = {"files": {"README.md": {"sha256": "a"}}, "git": {"head": "0" * 40}}
            candidate = {"files": {"README.md": {"sha256": "b"}}, "git": {"head": "0" * 40}}

            def git_result(_root, *args):
                return b"graph/run-12345\n" if args[0] == "symbolic-ref" else b"/same/common\n"
            run = {"id": "run-12345", "status": "succeeded", "workspace": str(run_workspace),
                   "branch": "graph/run-12345", "plan": {}, "baseCommit": "0" * 40}
            for snapshot, changed in ((candidate, ["README.md"]), (baseline, [])):
                with (self.subTest(changed=changed),
                      patch.object(bridge.workspace, "git", side_effect=git_result),
                      patch.object(bridge.workspace, "snapshot", return_value=snapshot),
                      self.assertRaisesRegex(bridge.CandidateRefused, "empty or changed an undeclared path") as refused):
                    bridge._candidate(request, {}, {}, baseline, {}, run, {}, data, "project-123")
                self.assertEqual(refused.exception.changed, changed)
            with (patch.object(bridge.workspace, "git", side_effect=git_result),
                  patch.object(bridge.workspace, "snapshot", return_value=candidate),
                  self.assertRaisesRegex(graph.GraphError, "not based on the dispatch HEAD")):
                bridge._candidate(request, {}, {}, baseline, {}, {**run, "baseCommit": "1" * 40}, {}, data, "project-123")

    def test_capture_reads_materialized_links_as_their_git_entry(self):
        request = self.request()
        request.update(graph_sha256="g", workspace_sha256="w", owner="owner", seq=0)
        exact = request["paths"][0]
        link = {"kind": "symlink", "target": "../../.claude/skills/verify"}
        as_file = {"kind": "file", "mode": 0o644, "size": 27, "git_blob": "8869ff6",
                   "sha256": hashlib.sha256(b"../../.claude/skills/verify").hexdigest()}
        baseline = {"files": {".agents/skills/verify": link, exact: {"sha256": "a"}}, "git": {"head": "0" * 40}}
        candidate = {"files": {".agents/skills/verify": as_file, exact: {"sha256": "b"}}, "git": {"head": "0" * 40}}
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            run_workspace = data / "projects" / "project-123" / "workspaces" / "run-12345"
            run_workspace.mkdir(parents=True)
            run = {"id": "run-12345", "status": "succeeded", "workspace": str(run_workspace),
                   "branch": "graph/run-12345", "plan": {}}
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

    def test_capture_retains_brightpath_workspace_snapshot_not_a_ge_fingerprint(self):
        run = {"id": RUN_ID, "workspace": "/data/projects/p/workspaces/" + RUN_ID}
        snapshot = {"files": {"a.py": {"sha256": "1"}}, "git": {"head": "0" * 40}}
        fingerprint = bridge._workspace_fingerprint(run, snapshot)
        self.assertEqual(fingerprint, {"kind": "GRAPH_GE_WORKSPACE_SNAPSHOT_V1", "runId": RUN_ID,
                                       "workspace": run["workspace"], "snapshot_sha256": graph.digest(snapshot),
                                       "head": "0" * 40})
        self.assertNotIn("workspace-fingerprint", bridge.STAGES)

    def test_store_receipt_binds_run_plan_branch_and_events(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            plan = dev_plan("Fix", "acc")
            run = dev_run(plan, data)
            receipt = dev_receipt(run)
            self.assertIs(bridge.validate_run_receipt(receipt, run, plan, "project-123", data), receipt)
            events = receipt["events"]
            boundary = next(index for index, event in enumerate(events) if event["type"] == "publication.started")
            tampered = json.loads(json.dumps(receipt))
            tampered["events"][boundary]["data"]["snapshotHash"] = "e" * 64
            with self.assertRaisesRegex(graph.GraphError, "does not match passing verification"):
                bridge.validate_run_receipt(tampered, run, plan, "project-123", data)
            altered = {**run, "branch": "graph/another"}
            with self.assertRaisesRegex(graph.GraphError, "plan, branch, workspace"):
                bridge.validate_run_receipt({"run": altered, "events": events}, altered, plan, "project-123", data)
            with self.assertRaisesRegex(graph.GraphError, "successful unpublished"):
                bridge.validate_run_receipt({"run": run, "events": events[:-1]}, run, plan, "project-123", data)
            with self.assertRaisesRegex(graph.GraphError, "plan, branch, workspace"):
                bridge.validate_run_receipt({"run": {**run, "commit": "abc"}, "events": events},
                                            {**run, "commit": "abc"}, plan, "project-123", data)

    def test_stage_keeps_process_evidence_and_does_not_relaunch_same_log(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            launcher = directory / "launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf '{\"result\":true}\\n'\n")
            launcher.chmod(0o700)
            identity = hashlib.sha256(launcher.read_bytes()).hexdigest()
            ledger = {"state": "PREPARED", "process": None}
            engine = {"launcher": launcher, "launcher_sha256": identity, "data_dir": directory,
                      "ge_root": directory, "config": {"projectId": "project-123"},
                      "identity": {"reviewed": True}, "reviewed_identity": {"reviewed": True}}
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine["reviewed_manifest_path"] = manifest
            engine["reviewed_manifest_sha256"] = hashlib.sha256(manifest.read_bytes()).hexdigest()
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext())):
                output = bridge._invoke(directory, ledger, engine, ["plan-status", "plan-1"], label="plan-status-owner-view")
                self.assertEqual(output, {"result": True})
                self.assertEqual(ledger["last_process"]["stage"], "plan-status-owner-view")
                self.assertTrue((directory / "graph-ge-plan-status-owner-view.stdout").is_file())
                with self.assertRaisesRegex(graph.GraphError, "logs already exist"):
                    bridge._invoke(directory, ledger, engine, ["plan-status", "plan-1"], label="plan-status-owner-view")
                with self.assertRaisesRegex(graph.GraphError, "not part of the reviewed launch sequence"):
                    bridge._invoke(directory, ledger, engine, ["dual-consult", "request.json"])
                with self.assertRaisesRegex(graph.GraphError, "not part of the reviewed launch sequence"):
                    bridge._invoke(directory, ledger, engine, ["outcome-record", "x"])
                with self.assertRaisesRegex(graph.GraphError, "not part of the reviewed launch sequence"):
                    bridge._invoke(directory, ledger, engine, ["plan-approve", "plan-1", "--yes"])
                with self.assertRaisesRegex(graph.GraphError, "GRAPH_ENGINE_DATA_DIR"):
                    bridge._invoke(directory, ledger, {**engine, "data_dir": None}, ["plan", "x"])
            self.assertFalse((directory / "graph-ge-dual-consult.stdout").exists())

    def test_cooperative_cancel_is_retained_and_prevents_stage_spawn(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            ledger = {"state": "PLANNED", "process": None,
                      "controller": {"pid": os.getpid(), "birth": "owned"}, "request": self.request()}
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
            directory = self.evidence(temporary)
            launcher = directory / "regular-launcher"
            launcher.write_bytes(b"#!/bin/sh\nsleep 10\n")
            launcher.chmod(0o700)
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine = {"launcher": launcher, "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "reviewed_manifest_path": manifest,
                      "reviewed_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest()}
            ledger = {"state": "PLANNED", "process": None, "request": self.request()}
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge, "_cancel_requested", side_effect=[False, True]),
                  patch.object(runtime, "lease", return_value=nullcontext())):
                with self.assertRaisesRegex(graph.GraphError, "stage was cancelled|stop was not proven"):
                    bridge._invoke(directory, ledger, engine, ["run", "plan-123"])
            self.assertIn(ledger["state"], {"STAGE_CANCELLED", "RECONCILE_REQUIRED"})

    def test_run_start_id_is_retained_before_terminal_acknowledgement(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            launcher = directory / "regular-launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf 'Run run-12345\\n' >&2\nprintf '{\"id\":\"run-12345\"}\\n'\n")
            launcher.chmod(0o700)
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine = {"launcher": launcher, "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "ge_root": directory, "config": {"projectId": "project-123"},
                      "identity": {"reviewed": True}, "reviewed_identity": {"reviewed": True},
                      "reviewed_manifest_path": manifest,
                      "reviewed_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest()}
            ledger = {"state": "PLANNED", "process": None}
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext())):
                bridge._invoke(directory, ledger, engine, ["run", "plan-123"])
            self.assertEqual(bridge._read(directory, bridge.LEDGER)["run_id_candidate"], "run-12345")

    # -- completion proof ------------------------------------------------------------

    def prove(self, directory, harness):
        from scripts.masterpiece import graph_scopes

        class Connection:
            def __enter__(self):
                return object()

            def __exit__(self, *_):
                return False
        scope = {"id": "scope-123", "request_sha": "d" * 64, "request": json.dumps({"proposal": harness.candidate})}
        applied = [{"id": scope["id"], "request_sha256": scope["request_sha"], "purpose": "IMPLEMENTATION",
                    "application": "MATCHES_PROPOSAL", "reconciliations": []}]
        with (patch.object(bridge.runtime, "connect", return_value=Connection()),
              patch.object(graph_scopes, "rows", return_value=[scope]),
              patch.object(bridge, "_stored_runs", return_value=[harness.receipt]),
              patch.object(bridge, "_plan_content_sha256", return_value="b" * 64)):
            return bridge.completion_proof(directory, "GRAPH-AGENT-LAUNCH", applied)

    def captured(self, directory):
        harness = ManagedRunHarness(self, directory)
        harness.launch()
        harness.approve()
        harness.dispatch()
        return harness

    def test_completion_proof_replays_the_owner_approved_dev_ge_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.captured(directory)
            proof = self.prove(directory, harness)
            ledger = bridge._read(directory, bridge.LEDGER)
            self.assertEqual(proof["kind"], "GRAPH_GE_MANAGED_CANDIDATE_V2")
            self.assertEqual((proof["run"], proof["plan"], proof["scope"]), (RUN_ID, PLAN_ID, "scope-123"))
            self.assertEqual(proof["plan_text_sha256"], ledger["plan_text_sha256"])
            self.assertEqual(proof["owner_approval_sha256"], ledger["owner_approval_sha256"])
            self.assertEqual(proof["workspace_snapshot_sha256"], ledger["workspace_snapshot_sha256"])
            self.assertIsNone(proof["consult"])
            self.assertFalse(proof["completion_authority"])
            self.assertEqual(proof["ge_revision"], harness.engine["identity"]["ge_revision"])

    def test_completion_proof_binds_the_raw_receipt_stdout_to_its_process(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.captured(directory)
            stdout = directory / "graph-ge-run-receipt.stdout"
            original = stdout.read_bytes()
            stdout.write_bytes(bridge._json_bytes(harness.receipt))  # Equal JSON, different bytes.
            with self.assertRaisesRegex(graph.GraphError, "lacks its retained process receipt: run-receipt"):
                self.prove(directory, harness)
            stdout.unlink()
            with self.assertRaisesRegex(graph.GraphError, "missing retained evidence: run-receipt"):
                self.prove(directory, harness)
            stdout.write_bytes(original)
            stdout.chmod(0o600)
            retained = directory / "graph-ge-run-receipt.json"
            retained.write_bytes(bridge._json_bytes({**harness.receipt, "events": harness.receipt["events"][:-1]}))
            with self.assertRaisesRegex(graph.GraphError, "proof artifact changed"):
                self.prove(directory, harness)

    def test_completion_proof_refuses_a_run_whose_text_differs_from_the_owner_approval(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.captured(directory)
            ledger = bridge._read(directory, bridge.LEDGER)
            record = bridge._read(directory, bridge.OWNER_APPROVAL)
            ledger["owner_approval_sha256"] = bridge._write(directory, bridge.OWNER_APPROVAL,
                                                            {**record, "plan_text_sha256": "9" * 64})
            ledger["plan_text_sha256"] = "9" * 64
            bridge._write(directory, bridge.LEDGER, ledger)
            with self.assertRaisesRegex(graph.GraphError, "owner|plan text"):
                self.prove(directory, harness)
            ledger = bridge._read(directory, bridge.LEDGER)
            ledger["owner_approval_sha256"] = None
            bridge._write(directory, bridge.LEDGER, ledger)
            (directory / bridge.OWNER_APPROVAL).unlink()
            with self.assertRaisesRegex(graph.GraphError, "no owner approval record"):
                self.prove(directory, harness)

    def test_completion_proof_skips_retired_schema_one_ledgers(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.captured(directory)
            old = {"schema_version": 1, "state": "CANDIDATE_REVIEW_REQUIRED", "process": None,
                   "request": {"task": "GRAPH-AGENT-LAUNCH", "handoff": "handoff-old"},
                   "consultation_sha256": "c" * 64}
            bridge._write(directory, "graph-ge-archived-" + "0" * 64 + "-" + bridge.LEDGER, old)
            self.assertEqual(self.prove(directory, harness)["run"], RUN_ID)
            current = bridge._read(directory, bridge.LEDGER)
            bridge._write(directory, bridge.LEDGER, {**current, "schema_version": 1})
            with self.assertRaisesRegex(graph.GraphError, "no retained GE candidate matches"):
                self.prove(directory, harness)

    def test_completion_proof_requires_retained_evidence(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.captured(directory)
            for name in ("graph-ge-plan.stdout", "graph-ge-plan-approve.stdout",
                         "graph-ge-plan-status-before-run.stdout", "graph-ge-plan-status-owner-view.stdout",
                         "graph-ge-run.stdout", bridge.WORKSPACE_SNAPSHOT, "graph-ge-candidate.json"):
                path = directory / name
                original = path.read_bytes()
                path.unlink()
                with self.subTest(missing=name), self.assertRaisesRegex(graph.GraphError, "missing retained evidence"):
                    self.prove(directory, harness)
                path.write_bytes(original)
                path.chmod(0o600)
            self.assertEqual(self.prove(directory, harness)["run"], RUN_ID)

    # -- recovery ---------------------------------------------------------------------

    def test_retained_bridge_fences_graph_writer_and_selects_recovery(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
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

    def trusted_runtime_fixture(self, directory):
        ge = directory / "ge"
        data = directory / "data"
        data.mkdir(mode=0o700)
        for name in ("package.json", "package-lock.json", "packages/engine/package.json",
                     "packages/contracts/package.json", "create-graph-app/package.json",
                     "node_modules/.package-lock.json", "packages/engine/dist/cli.js"):
            path = ge / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("{}")
        (ge / "create-graph-app/dist").mkdir()
        (ge / "packages/contracts/dist").mkdir()
        (ge / "packages/engine/dist/build-source.json").write_text(json.dumps(
            {"algorithm": "sha256", "files": 1, "hash": "1" * 64}))
        node = directory / "node"
        node.write_text("#!/bin/sh\nprintf 'v24.0.0\\n'\n")
        node.chmod(0o700)
        launcher = directory / "launcher"
        launcher.write_text(f'#!/usr/bin/env python3\nNODE = "{node}"\nGRAPH_ENGINE_DATA_DIR = "{data}"\n')
        launcher.chmod(0o700)
        launcher_sha = hashlib.sha256(launcher.read_bytes()).hexdigest()
        # Inventory is intentionally incapable of starting the supplied executable.
        with patch.object(bridge.subprocess, "run", side_effect=AssertionError("inventory executed")):
            engine = bridge._engine(launcher, launcher_sha, data, ge, CONFIG)
        identity = {**engine["identity"], "ge_revision": "1" * 40,
                    "node": {**engine["identity"]["node"], "version": "v24.0.0"}}
        manifest = directory / "reviewed.json"
        pin = bridge._write(directory, manifest.name, {"schema_version": 2, "review_state": "REVIEWED",
                            "identity": identity, "ge_data_dir": str(data)})
        engine.update(identity=identity, reviewed_identity=identity,
                      reviewed_manifest_path=manifest, reviewed_manifest_sha256=pin)
        return engine

    @staticmethod
    def trusted_probe(command, **_):
        if command[0] == "/usr/bin/git":
            return SimpleNamespace(returncode=0, stdout=("1" * 40 + "\n").encode())
        if command[1:] == ["--version"]:
            return SimpleNamespace(returncode=0, stdout=b"v24.0.0\n")
        raise AssertionError("unexpected execution: " + repr(command))

    # Tiny fixture tree: this test covers identity inventory execution, not the dependency floor.
    @patch.object(bridge, "MIN_DEP_ENTRIES", 0)
    def test_identity_inventory_never_executes_unreviewed_inputs(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            engine = self.trusted_runtime_fixture(directory)
            output = io.StringIO()
            with (patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge.subprocess, "run", side_effect=AssertionError("executed")),
                  patch.object(bridge.subprocess, "Popen", side_effect=AssertionError("executed")),
                  redirect_stdout(output)):
                status = bridge.main(["identity", "--evidence-dir", str(directory),
                                      "--launcher", str(engine["launcher"]),
                                      "--launcher-sha256", engine["launcher_sha256"],
                                      "--ge-data-dir", str(engine["data_dir"]), "--ge-root", str(engine["ge_root"])])
            self.assertEqual(status, 0)
            result = json.loads(output.getvalue())
            self.assertEqual(result["review_state"], "UNREVIEWED_INPUT_ONLY")
            self.assertEqual(result["unprobed"], ["ge_revision", "node.version"])
            self.assertIsNone(result["identity"]["node"]["version"])
            self.assertIsNone(result["identity"]["ge_revision"])
            self.assertEqual(result["identity"]["node"]["sha256"], engine["identity"]["node"]["sha256"])

    def test_installed_dependency_tree_identity_refuses_an_empty_tree(self):
        # INV-VERIFY-002: a walk over the installed tree must prove it read something.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ("node_modules", "create-graph-app/dist"):
                (root / name).mkdir(parents=True)
            with self.assertRaisesRegex(graph.GraphError, "installed dependency tree is empty"):
                bridge._dependency_tree_identity(root)
            (root / "node_modules/.package-lock.json").write_text("{}")
            # Tiny fixture tree: this part covers identity change, not the dependency floor.
            with patch.object(bridge, "MIN_DEP_ENTRIES", 0):
                identity = bridge._dependency_tree_identity(root)
                (root / "node_modules/.package-lock.json").write_text('{"changed": true}')
                self.assertNotEqual(bridge._dependency_tree_identity(root), identity)

    def test_installed_dependency_tree_below_floor_is_refused_and_exactly_floor_passes(self):
        self.assertEqual(bridge.MIN_DEP_ENTRIES, 500)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ("node_modules", "create-graph-app/dist"):
                (root / name).mkdir(parents=True)
            for index in range(bridge.MIN_DEP_ENTRIES - 1):
                (root / f"node_modules/f{index}.js").write_text(str(index))
            with self.assertRaisesRegex(graph.GraphError, "has 499 entries, floor 500"):
                bridge._dependency_tree_identity(root)
            (root / "node_modules/f499.js").write_text("499")
            self.assertRegex(bridge._dependency_tree_identity(root), "^[0-9a-f]{64}$")

    # Tiny fixture tree: this test covers manifest pin drift, not the dependency floor.
    @patch.object(bridge, "MIN_DEP_ENTRIES", 0)
    def test_reviewed_manifest_pin_rejects_profile_drift(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            engine = self.trusted_runtime_fixture(directory)
            args = (directory, engine["launcher"], engine["launcher_sha256"], engine["data_dir"],
                    engine["ge_root"], CONFIG, engine["reviewed_manifest_path"])
            with patch.object(bridge.subprocess, "run", side_effect=AssertionError("unreviewed probe executed")):
                with self.assertRaisesRegex(graph.GraphError, "source pin"):
                    bridge._reviewed_engine(*args)
                with patch.object(bridge, "REVIEWED_MANIFEST_SHA256", engine["reviewed_manifest_sha256"]):
                    with self.assertRaisesRegex(graph.GraphError, "differs from reviewed manifest"):
                        bridge._reviewed_engine(directory, engine["launcher"], engine["launcher_sha256"], directory,
                                                engine["ge_root"], CONFIG, engine["reviewed_manifest_path"])
            with (patch.object(bridge, "REVIEWED_MANIFEST_SHA256", engine["reviewed_manifest_sha256"]),
                  patch.object(bridge.subprocess, "run", side_effect=self.trusted_probe) as probe):
                observed = bridge._reviewed_engine(*args)
                self.assertEqual(observed["reviewed_identity"], engine["identity"])
                bridge._assert_reviewed_engine(observed)
                self.assertEqual([call.args[0][1:] for call in probe.call_args_list if call.args[0][0] != "/usr/bin/git"],
                                 [["--version"], ["--version"]])
                drift = {**engine["identity"], "ge_revision": "2" * 40}
                with patch.object(bridge, "_runtime_identity", return_value=drift):
                    with self.assertRaisesRegex(graph.GraphError, "differs from reviewed manifest"):
                        bridge._reviewed_engine(*args)

    # Tiny fixture tree: this test covers replaced inputs, not the dependency floor.
    @patch.object(bridge, "MIN_DEP_ENTRIES", 0)
    def test_reviewed_runtime_refuses_replaced_inputs_before_any_probe(self):
        for target in ("manifest", "launcher", "node"):
            for repeat in (False, True):
                with self.subTest(target=target, repeat=repeat), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                    directory = self.evidence(temporary)
                    engine = self.trusted_runtime_fixture(directory)
                    changed = {"manifest": engine["reviewed_manifest_path"], "launcher": engine["launcher"],
                               "node": Path(engine["identity"]["node"]["path"])}[target]
                    changed.write_bytes(changed.read_bytes() + b"\n# replaced\n")
                    with (patch.object(bridge, "REVIEWED_MANIFEST_SHA256", engine["reviewed_manifest_sha256"]),
                          patch.object(bridge.subprocess, "run", side_effect=AssertionError("replaced input executed")),
                          patch.object(bridge.subprocess, "Popen", side_effect=AssertionError("replaced input executed")),
                          self.assertRaises(graph.GraphError)):
                        if repeat:
                            bridge._assert_reviewed_engine(engine)
                        else:
                            bridge._reviewed_engine(directory, engine["launcher"], engine["launcher_sha256"],
                                                    engine["data_dir"], engine["ge_root"], CONFIG,
                                                    engine["reviewed_manifest_path"])

    # Tiny fixture tree: this test covers node/manifest replacement, not the dependency floor.
    @patch.object(bridge, "MIN_DEP_ENTRIES", 0)
    def test_full_plan_hash_refuses_untrusted_or_replaced_node_without_execution(self):
        for target in ("manifest", "ledger", "node", "missing-manifest", "escaping-manifest"):
            with self.subTest(target=target), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                engine = self.trusted_runtime_fixture(directory)
                manifest = engine["reviewed_manifest_path"]
                identity = engine["identity"]
                name = manifest.name
                if target == "manifest":
                    manifest.write_bytes(manifest.read_bytes() + b"\n")
                elif target == "ledger":
                    rogue = directory / "rogue-node"
                    rogue.write_text("unreviewed")
                    identity = {**identity, "node": {**bridge._node_file_identity(rogue), "version": "v24.0.0"}}
                elif target == "node":
                    Path(identity["node"]["path"]).write_text("replaced")
                else:
                    name = None if target == "missing-manifest" else "../reviewed.json"
                with (patch.object(bridge, "REVIEWED_MANIFEST_SHA256", engine["reviewed_manifest_sha256"]),
                      patch.object(bridge.subprocess, "run", side_effect=AssertionError("untrusted hash helper executed")),
                      self.assertRaises(graph.GraphError)):
                    bridge._plan_content_sha256(b"{}", identity, directory=directory, manifest_name=name)

    # Tiny fixture tree: this test covers node replacement detection, not the dependency floor.
    @patch.object(bridge, "MIN_DEP_ENTRIES", 0)
    def test_node_replacement_during_probe_or_hash_is_detected_without_reexecution(self):
        for operation in ("version", "hash"):
            with self.subTest(operation=operation), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                engine = self.trusted_runtime_fixture(directory)
                identity = engine["identity"]
                def replace_after_start(command, **_):
                    self.assertEqual(command[0], identity["node"]["path"])
                    Path(command[0]).write_text("replaced while process ran")
                    return SimpleNamespace(returncode=0, stdout=b"v24.0.0\n" if operation == "version" else b"a" * 64)
                with (patch.object(bridge, "REVIEWED_MANIFEST_SHA256", engine["reviewed_manifest_sha256"]),
                      patch.object(bridge.subprocess, "run", side_effect=replace_after_start) as probe,
                      self.assertRaisesRegex(graph.GraphError, "reviewed Node identity")):
                    if operation == "version":
                        bridge._node_identity(identity["node"]["path"], identity["node"])
                    else:
                        bridge._plan_content_sha256(b"{}", identity, directory=directory,
                                                    manifest_name=engine["reviewed_manifest_path"].name)
                self.assertEqual(probe.call_count, 1)


    def test_readonly_store_discovery_is_project_and_plan_bound(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            store = data / "projects/project-123/runs.sqlite"
            store.parent.mkdir(parents=True)
            with sqlite3.connect(store) as db:
                db.execute("CREATE TABLE runs(id TEXT,project_id TEXT,json TEXT)")
                db.execute("CREATE TABLE run_events(project_id TEXT,run_id TEXT,seq INTEGER,json TEXT)")
                item = {"id": "run-12345", "plan": {"id": "plan-123"}}
                db.execute("INSERT INTO runs VALUES(?,?,?)", (item["id"], "project-123", json.dumps(item)))
                db.execute("INSERT INTO run_events VALUES(?,?,?,?)",
                           ("project-123", item["id"], 1, json.dumps({"id": "event-1", "runId": item["id"]})))
                db.execute("INSERT INTO runs VALUES(?,?,?)",
                           ("other", "other-project", json.dumps({"plan": {"id": "plan-123"}})))
            db.close()
            self.assertEqual(len(bridge._stored_runs(data, "project-123", "plan-123")), 1)
            self.assertEqual(bridge._stored_runs(data, "project-123", "another-plan"), [])

    def recovery_ledger(self, directory, state="RECONCILE_REQUIRED", **extra):
        """A retained dev-GE ledger whose controller has died, ready for reconcile."""
        harness = ManagedRunHarness(self, directory)
        harness.launch()
        harness.approve()
        ledger = bridge._read(directory, bridge.LEDGER)
        ledger.update(state=state, process=None, **extra)
        bridge._write(directory, bridge.LEDGER, ledger)
        return harness

    def reconcile(self, harness, stored, *extra, cancel=False):
        with harness.stack(harness.patches(patch.object(bridge, "_stored_runs", return_value=stored), *extra)):
            return bridge.reconcile(harness.directory, harness.launcher, harness.launcher_sha, None,
                                    harness.directory, harness.directory, cancel=cancel)

    def test_parked_dispatch_survives_reconcile_until_the_owner_cancels(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(self, directory)
            harness.launch()
            for approved in (False, True):
                if approved:
                    harness.approve()
                with self.subTest(approved=approved), self.assertRaisesRegex(graph.GraphError, "parked at the owner gate"):
                    self.reconcile(harness, [])
                self.assertEqual(bridge._read(directory, bridge.LEDGER)["state"], "PLANNED")
                self.assertTrue((directory / "graph-ge-plan.stdout").is_file())
            result = self.reconcile(harness, [], cancel=True)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_reconcile_archives_only_a_dispatch_without_managed_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.recovery_ledger(directory)
            result = self.reconcile(harness, [], cancel=True)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertFalse((directory / bridge.LEDGER).exists())
            prefix = Path(result["archive"]).name[:-len(bridge.LEDGER)]
            finding = bridge._read(directory, prefix + "graph-ge-reconciliation.json")
            self.assertEqual(finding["kind"], "GE_BRIDGE_ABORTED_WITHOUT_MANAGED_RUN_V1")
            self.assertTrue(finding["owner_approval_recorded"])
            for name in (bridge.OWNER_APPROVAL, "graph-ge-plan-status-owner-view.stdout", "graph-ge-plan.stdout"):
                self.assertTrue((directory / (prefix + name)).is_file())
                self.assertFalse((directory / name).exists())

    def test_schema_one_ledger_is_never_reconciled_by_the_dev_bridge(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            bridge._write(directory, bridge.LEDGER, {"schema_version": 1, "state": "PLANNED", "process": None,
                                                     "request": {"task": "GRAPH-AGENT-LAUNCH"}})
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  self.assertRaisesRegex(graph.GraphError, "predates the dev-GE contract")):
                bridge.reconcile(directory, None, None, None, directory, directory)

    def test_pidless_stage_logs_retain_uncertain_child_fence(self):
        for stage, stem, suffix in (("plan-status-owner-view", "graph-ge-", ".stdout"), ("plan", "graph-ge-", ".stderr"),
                                    ("run", "graph-ge-", ".stdout"), ("run-receipt", "graph-ge-recovery-", ".stderr")):
            with self.subTest(stage=stage), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                ledger = {"schema_version": 2, "state": "DISPATCH_INTENT", "request": {"task": "GRAPH-AGENT-LAUNCH"},
                          "process": {"stage": stage, "pid": None}, "plan_id": "plan-123"}
                bridge._write(directory, bridge.LEDGER, ledger)
                log = directory / (stem + stage + suffix)
                log.write_bytes(b"")
                log.chmod(0o600)
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_stored_runs", side_effect=AssertionError("must not infer child status")),
                      self.assertRaisesRegex(graph.GraphError, "untracked")):
                    bridge.reconcile(directory, None, None, None, directory, directory)
                self.assertEqual(bridge._read(directory, bridge.LEDGER), ledger)

    def test_pidless_stage_without_logs_can_abort_before_spawn(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.recovery_ledger(directory, state="DISPATCH_INTENT")
            ledger = bridge._read(directory, bridge.LEDGER)
            ledger["process"] = {"stage": "run", "pid": None}
            bridge._write(directory, bridge.LEDGER, ledger)
            result = self.reconcile(harness, [], cancel=True)
            self.assertEqual(result["state"], "ABORTED_RECONCILED")
            self.assertTrue(Path(result["archive"]).is_file())

    def test_terminal_failure_disposition_requires_no_publication(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            data = Path(temporary)
            plan = {"id": "plan-123", "publication": "none", "steps": [{"kind": "worker", "providerId": "qwen"}]}
            run = {"id": "run-12345", "plan": plan, "status": "failed",
                   "workspace": str(data / "projects/project-123/workspaces/run-12345"), "branch": "graph/run-12345"}
            managed = Path(run["workspace"])
            managed.mkdir(parents=True)
            event = {"id": "stop", "runId": run["id"], "projectId": "project-123",
                     "type": "run.stopped", "data": {"status": "failed"}}
            receipt = {"run": run, "events": [event]}

            def git_identity(_root, *args):
                return b"graph/run-12345\n" if args[0] == "symbolic-ref" else b"/same/common\n"
            with patch.object(bridge.workspace, "git", side_effect=git_identity):
                disposition = bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")
            self.assertFalse(disposition["automatic_retry"])
            self.assertFalse(disposition["brightpath_scope_imported"])
            self.assertTrue(disposition["workspace_retained"])
            with (patch.object(bridge.workspace, "git", return_value=b"wrong\n"),
                  self.assertRaisesRegex(graph.GraphError, "branch or repository changed")):
                bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")
            with self.assertRaisesRegex(graph.GraphError, "uncertain side effects"):
                bridge._terminal_failure_disposition(
                    {"run": run, "events": [event, {**event, "type": "publication.started"}]}, run, plan, data, "project-123")
            with self.assertRaisesRegex(graph.GraphError, "uncommitted"):
                bridge._terminal_failure_disposition(receipt, {**run, "commit": "unexpected"}, plan, data, "project-123")
            managed.rmdir()
            with self.assertRaisesRegex(graph.GraphError, "not retained"):
                bridge._terminal_failure_disposition(receipt, run, plan, data, "project-123")
            self.assertFalse(bridge._terminal_failure_disposition(
                receipt, {**run, "workspace": None}, plan, data, "project-123")["workspace_retained"])

    def failed_receipt(self, harness):
        run = dev_run(harness.plan, harness.directory, status="failed")
        run["error"] = "connect ECONNREFUSED 127.0.0.1:1"
        Path(run["workspace"]).mkdir(parents=True, exist_ok=True)
        events = [dev_receipt(run)["events"][0],
                  {"version": "1.0.0", "id": "start", "runId": RUN_ID, "projectId": "project-123",
                   "at": "t", "type": "run.started", "data": {"resuming": False}},
                  {"version": "1.0.0", "id": "stop", "runId": RUN_ID, "projectId": "project-123",
                   "at": "t", "type": "run.stopped", "data": {"status": "failed", "error": run["error"]}}]
        return {"run": run, "events": events}

    def test_failed_run_reconciliation_archives_exact_disposition(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.recovery_ledger(directory)
            # The run phase got as far as the pre-run recapture before the controller died.
            with harness.stack(harness.patches()):
                ledger = bridge._read(directory, bridge.LEDGER)
                bridge._invoke(directory, ledger, harness.engine, ["plan-status", PLAN_ID], label="plan-status-before-run")
                ledger.update(state="RECONCILE_REQUIRED", process=None, run_id_candidate=RUN_ID)
                bridge._write(directory, bridge.LEDGER, ledger)
            receipt = self.failed_receipt(harness)
            reordered = json.loads(json.dumps(receipt))
            reordered["events"][0], reordered["events"][1] = reordered["events"][1], reordered["events"][0]
            with self.assertRaisesRegex(graph.GraphError, "plan.approval_used"):
                self.reconcile(harness, [reordered])
            self.assertTrue((directory / bridge.LEDGER).exists())
            result = self.reconcile(harness, [receipt],
                                    patch.object(bridge.workspace, "git", side_effect=lambda _root, *args:
                                                 b"graph/run-12345678\n" if args[0] == "symbolic-ref" else b"/same/common\n"),
                                    patch.object(bridge.workspace, "snapshot", return_value=CLEAN_BASELINE))
            self.assertEqual(result["state"], "TERMINAL_FAILURE_DISPOSED")
            self.assertFalse((directory / bridge.LEDGER).exists())
            prefix = Path(result["archive"]).name[:-len(bridge.LEDGER)]
            finding = bridge._read(directory, prefix + "graph-ge-reconciliation.json")
            self.assertEqual((finding["kind"], finding["scope_sha256"]),
                             ("GE_TERMINAL_FAILURE_DISPOSITION_V1", harness.context and bridge._read(
                                 directory, prefix + bridge.OWNER_APPROVAL)["scope_sha256"]))

    def test_failed_run_reconciliation_needs_the_owner_gate_to_have_run(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = self.recovery_ledger(directory)  # Approved, but the recapture never ran.
            receipt = self.failed_receipt(harness)
            with self.assertRaisesRegex(graph.GraphError, "missing retained evidence: plan-status-before-run"):
                self.reconcile(harness, [receipt])
            self.assertTrue((directory / bridge.LEDGER).exists())

    def success_recovery(self, directory, capture):
        harness = self.recovery_ledger(directory)
        with harness.stack(harness.patches()):
            ledger = bridge._read(directory, bridge.LEDGER)
            bridge._invoke(directory, ledger, harness.engine, ["plan-status", PLAN_ID], label="plan-status-before-run")
            ledger.update(state="RECONCILE_REQUIRED", process=None, run_id_candidate=RUN_ID)
            bridge._write(directory, bridge.LEDGER, ledger)
        return harness, self.reconcile(harness, [harness.receipt],
                                       patch.object(bridge, "_candidate", side_effect=capture),
                                       patch.object(bridge, "_invoke", side_effect=AssertionError("reran GE")),
                                       patch.object(bridge.workspace, "snapshot", return_value=CLEAN_BASELINE))

    def test_success_recovery_captures_without_rerunning_ge(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            candidate = {"task": "GRAPH-AGENT-LAUNCH", "handoff": "handoff-123"}
            fingerprint = {"kind": "GRAPH_GE_WORKSPACE_SNAPSHOT_V1", "runId": RUN_ID,
                           "workspace": str(directory / "projects/project-123/workspaces" / RUN_ID),
                           "snapshot_sha256": "e" * 64, "head": "0" * 40}
            harness, result = self.success_recovery(directory, lambda *_: (candidate, fingerprint))
            self.assertEqual(result["state"], "CANDIDATE_REVIEW_REQUIRED")
            self.assertEqual(bridge._read(directory, bridge.WORKSPACE_SNAPSHOT), fingerprint)
            recovery = bridge._read(directory, "graph-ge-reconciliation.json")
            self.assertEqual(recovery["kind"], "GE_STORE_TERMINAL_RECOVERY_V1")
            harness.candidate = candidate
            self.assertEqual(self.prove(directory, harness)["run"], RUN_ID)

    def test_run_without_admissible_candidate_is_disposed_not_stranded(self):
        for changed in (["README.md", "scripts/masterpiece/graph_ge_bridge.py"], []):
            with self.subTest(changed=changed), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = self.evidence(temporary)
                _, result = self.success_recovery(directory, bridge.CandidateRefused(changed))
                self.assertEqual(result["state"], "CANDIDATE_REFUSED_DISPOSED")
                self.assertFalse((directory / bridge.LEDGER).exists())
                prefix = Path(result["archive"]).name[:-len(bridge.LEDGER)]
                finding = bridge._read(directory, prefix + "graph-ge-reconciliation.json")
                self.assertEqual((finding["changed_paths"], finding["undeclared_paths"], finding["brightpath_scope_imported"]),
                                 (changed, [p for p in changed if p != "scripts/masterpiece/graph_ge_bridge.py"], False))
                self.assertFalse(any(directory.glob("*graph-ge-candidate.json")))

    def test_generic_capture_error_keeps_the_recovery_fence(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            with self.assertRaisesRegex(graph.GraphError, "workspace changed during GE run"):
                self.success_recovery(directory, graph.GraphError("BrightPath workspace changed during GE run"))
            self.assertTrue((directory / bridge.LEDGER).exists())
            self.assertFalse(any(directory.glob("graph-ge-archived-*")))


QWEN = {"id": "qwen", "kind": "local", "model": "qwen-local",
        "endpoint": "http://127.0.0.1:1234/v1", "inputCostPerMillion": 0, "outputCostPerMillion": 0}
CLAUDE_IDENTITY = {"realpath": "/reviewed/bin/claude", "sha256": "a" * 64}
CLAUDE = {"id": "claude", "kind": "claude", "model": "claude-opus-5-5",
          "installedIdentity": CLAUDE_IDENTITY}
CODEX = {"id": "codex", "kind": "codex", "model": "gpt-5-codex",
         "installedIdentity": {"realpath": "/reviewed/bin/codex", "sha256": "a" * 64}}
CURSOR = {"id": "cursor", "kind": "cursor", "model": "composer-2"}
SERVED = {"http://127.0.0.1:1234/v1": {"qwen-local"}}


def client(kind, **override):
    identity = {"realpath": "/reviewed/bin/" + kind, "sha256": "a" * 64}
    return {"kind": kind, "providerId": kind, "identity": identity,
            "executable": identity["realpath"], "installed": True, "version": "2.1.283",
            "available": True, "authentication": "native-login", "supportsSubscription": True,
            "mode": "proposal-only", "reason": None, "limits": [], **override}


class WorkerExportAndProvenanceTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
    """The dev-GE policy admits one reviewed worker, exports only an allowlist, and never consults."""

    def policy(self, **changes):
        return {**CONFIG, "policy": {**POLICY, **changes}}

    def test_checked_in_policy_is_the_reviewed_dev_ge_contract(self):
        config = json.loads((graph.ROOT / ".graph/project.json").read_text())
        checked = bridge._checked_config(config)
        policy = checked["policy"]
        self.assertEqual(policy["providers"], ["claude"])
        self.assertEqual(policy["allowedHosts"], ["api.anthropic.com", "claude.ai",
                                                  "osv-vulnerabilities.storage.googleapis.com"])
        self.assertEqual((policy["publication"], policy["maxCostUsd"], policy["decisionMode"]), ("none", None, "shadow"))
        self.assertIsNone(policy["installedWorkerTimeoutSeconds"])
        self.assertIs(policy["requireInstalledWorkerIdentity"], True)
        self.assertEqual(policy["timeoutSeconds"], 3600)
        self.assertNotIn("requireDualBeforeWorker", policy)
        self.assertTrue(bridge.REQUIRED_EXPORT_EXCLUSIONS <= set(policy["exportPaths"]))
        self.assertEqual(checked["tester"], {
            "providerId": "claude", "writes": ["scripts/masterpiece/test_graph_agent_execution.py"]})
        catalogue = json.loads((graph.ROOT / "scripts/masterpiece/engineering-graph.json").read_text())
        task = next(item for item in catalogue["tasks"] if item["id"] == "GRAPH-AGENT-LAUNCH")
        self.assertTrue(set(checked["tester"]["writes"]) <= set(task["write_paths"]))
        expected_ids = ["qual-backend-node24-jest-types", "qual-portal-vitest-types", "qual-edge-deno-locked",
                        "graph-agent-execution-tests", "graph-observed-worker-tests", "graph-agent-registry-tests"]
        self.assertEqual([item["id"] for item in checked["verification"]], expected_ids)
        for item in checked["verification"]:
            self.assertRegex(item["image"], r"^(?:[^@]+@)?sha256:[0-9a-f]{64}$")
            self.assertIs(item["optional"], True)
        self.assertEqual([item["argv"] for item in checked["verification"][-3:]], [
            ["python3", "-B", "-m", "unittest", "-v", "scripts.masterpiece.test_graph_agent_execution"],
            ["python3", "-B", "-m", "unittest", "-k", "*observed_worker*", "scripts.masterpiece.test_graph_dashboard"],
            ["python3", "-B", "-m", "unittest", "-v",
             "scripts.masterpiece.test_graph_ge_bridge.RegistryTests.test_every_registered_agent_launch_case_loads"],
        ])
        includes, excludes = bridge._export_allowlist(policy["exportPaths"])
        self.assertEqual(includes, ["backend/src", "backend/test", "apps/portal/src", "supabase/functions", "scripts/masterpiece"])
        for path in ("scripts/masterpiece/state.json", "scripts/masterpiece/campaign/waves.json",
                     "backend/src/.env.local", "supabase/config.toml", "backend/src/x/credentials.ts"):
            self.assertFalse(bridge._exportable(path, includes, excludes), path)
        self.assertTrue(bridge._exportable("scripts/masterpiece/graph_ge_bridge.py", includes, excludes))

    def test_policy_accepts_only_the_dev_schema_with_one_worker_and_a_closed_egress_set(self):
        self.assertEqual(bridge._checked_config(self.policy())["policy"]["providers"], ["qwen"])
        refusals = (
            {"allowedHosts": ["api.anthropic.com", "evil.example"]}, {"allowedHosts": ["api.typesafe.ai"]},
            {"allowedHosts": []}, {"allowedHosts": ["claude.ai", "claude.ai"]},
            {"providers": ["qwen", "claude"]}, {"providers": []}, {"providers": ["laya", "jev"]},
            {"publication": "commit"}, {"maxWorkers": 2}, {"maxCostUsd": 0}, {"decisionMode": "promoted"},
            {"promotedCategories": ["worker"]}, {"requireDualBeforeWorker": True}, {"workingSet": ["backend"]},
            {"inference": "local"}, {"network": "deny"}, {"requireInstalledWorkerIdentity": False},
            {"excludedPaths": [pattern for pattern in POLICY["excludedPaths"] if pattern != ".agents/**"]},
            {"exportPaths": ["scripts/masterpiece/**"]}, {"exportPaths": []},
        )
        for changes in refusals:
            with self.subTest(changes=changes), self.assertRaisesRegex(graph.GraphError, "single-writer|exclusions|includes|bounded"):
                bridge._checked_config(self.policy(**changes))
        missing_timeout = self.policy()
        del missing_timeout["policy"]["installedWorkerTimeoutSeconds"]
        with self.assertRaisesRegex(graph.GraphError, "single-writer"):
            bridge._checked_config(missing_timeout)
        for value in (0, 1, 3600, 86400, False, True, "null", [], {}):
            with self.subTest(installedWorkerTimeoutSeconds=value), self.assertRaisesRegex(graph.GraphError, "single-writer"):
                bridge._checked_config(self.policy(installedWorkerTimeoutSeconds=value))
        for value in (None, 0, 3600.0, False, True, "3600"):
            with self.subTest(timeoutSeconds=value), self.assertRaisesRegex(graph.GraphError, "single-writer"):
                bridge._checked_config(self.policy(timeoutSeconds=value))
        for extra in ({"review": {"providerId": "qwen"}}, {"github": {"repository": "a/b", "baseBranch": "dev", "remote": "origin"}},
                      {"security": {"liveTargets": []}}, {"verification": []},
                      {"tester": {"providerId": "claude", "writes": ["x"]}}, {"tester": {"providerId": "qwen", "writes": []}}):
            with self.subTest(extra=extra), self.assertRaisesRegex(graph.GraphError, "unreviewed keys|single-writer"):
                bridge._checked_config({**self.policy(), **extra})
        self.assertEqual(bridge._checked_config({**self.policy(), "tester": TESTER})["tester"], TESTER)

    def test_export_allowlist_uses_a_closed_grammar_and_required_exclusions(self):
        includes, excludes = bridge._export_allowlist(EXPORT + ["!scripts/masterpiece/state.json",
                                                                "!scripts/masterpiece/campaign/**", "!*.sqlite", "!**/Secrets*"])
        self.assertEqual(includes, ["scripts/masterpiece"])
        cases = {"scripts/masterpiece/graph_ge_bridge.py": True, "scripts/masterpiece/a/b.py": True,
                 "scripts/other.py": False, "README.md": False, "scripts/masterpiece/.env.local": False,
                 "scripts/masterpiece/x/credentials.json": False, "scripts/masterpiece/x/CREDENTIALS.json": False,
                 "scripts/masterpiece/state.json": False, "scripts/masterpiece/STATE.json": False,
                 "scripts/masterpiece/campaign/waves.json": False, "scripts/masterpiece/foo.sqlite": False,
                 "scripts/masterpiece/secrets.py": False, "scripts/masterpiece/key.pem": False,
                 "scripts/masterpiece/../x.py": False, "/scripts/masterpiece/x.py": False}
        for path, expected in cases.items():
            self.assertEqual(bridge._exportable(path, includes, excludes), expected, path)
        for patterns in (["scripts/masterpiece/*.py", *EXPORT[1:]], ["scripts/**/x", *EXPORT[1:]],
                         ["scripts/masterpiece", *EXPORT[1:]], ["!", *EXPORT], ["!!x", *EXPORT],
                         ["!scripts/*/x.py", *EXPORT], ["!scripts/[ab]/**", *EXPORT], [*EXPORT, EXPORT[0]],
                         ["../x/**", *EXPORT[1:]], EXPORT + ["x" * 5] * 60, EXPORT[1:]):
            with self.subTest(patterns=patterns), self.assertRaises(graph.GraphError):
                bridge._export_allowlist(patterns)

    def test_reviewed_paths_must_be_exportable_for_a_non_local_worker(self):
        request = {"paths": ["scripts/masterpiece/graph_dashboard.py", "scripts/masterpiece/test_graph_dashboard.py"]}
        bridge._refuse_unexportable_paths(request, CONFIG, {"kind": "claude"})
        beyond = {"paths": request["paths"] + ["README.md"]}
        with self.assertRaisesRegex(graph.GraphError, "outside the export allowlist: README.md"):
            bridge._refuse_unexportable_paths(beyond, CONFIG, {"kind": "claude"})
        with self.assertRaisesRegex(graph.GraphError, "outside the export allowlist"):
            bridge._refuse_unexportable_paths({"paths": ["scripts/masterpiece/secrets.py"]}, CONFIG, {"provider": "unknown"})
        bridge._refuse_unexportable_paths(beyond, CONFIG, {"provider": "qwen", "kind": "local"})  # Nothing leaves.

    def test_launch_review_context_shows_exactly_what_may_leave_this_machine(self):
        config = self.policy(allowedHosts=["claude.ai", "api.anthropic.com"])
        worker = {"provider": "claude", "kind": "claude", "model": "claude-sonnet-5"}
        context = context_for({"identity": {"regular": 1}, "reviewed_manifest_sha256": "a" * 64, "data_dir": Path("/data")},
                              {**config, "tester": {"providerId": "claude", "writes": ["x"]}}, worker)
        self.assertEqual(context["export"], {"patterns": EXPORT, "hosts": ["api.anthropic.com", "claude.ai"]})
        self.assertIsNone(context["consult"])
        self.assertEqual(context["tester"], {"providerId": "claude", "writes": ["x"]})
        self.assertEqual(context["owner_gate"]["kind"], "GRAPH_GE_OWNER_APPROVAL_V2")

    def test_only_the_reviewed_worker_may_produce_a_candidate(self):
        plan = {"steps": [{"kind": "worker", "providerId": "claude"}]}
        own = [{"type": "dag.step.started", "stepId": "implement", "data": {"providerId": "claude", "templateId": None}},
               {"type": "worker.dispatched", "data": {"provider": "claude", "model": "claude-sonnet-5"}},
               {"type": "attempt.started", "data": {"attempt": 1, "providerId": "claude"}}]
        bridge._assert_reviewed_worker({"events": own}, plan)
        bridge._assert_reviewed_worker({"events": [{"type": "solution.cache_hit", "data": {}}]}, plan)
        for foreign in ([{"type": "dag.step.started", "stepId": "tester", "data": {"providerId": "qwen"}}],
                        [{"type": "attempt.started", "data": {"attempt": 3, "providerId": "qwen"}}],
                        [{"type": "worker.dispatched", "data": {"provider": "qwen"}}],
                        [{"type": "worker.dispatched", "data": {}}]):
            with self.subTest(foreign=foreign), self.assertRaises(bridge.WorkerProvenanceRefused) as raised:
                bridge._assert_reviewed_worker({"events": own + foreign}, plan)
            self.assertIsInstance(raised.exception, bridge.CandidateRefused)
            self.assertEqual(raised.exception.changed, [])


class WorkerSelectionTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
    """Owner-authorized workers are chosen by availability, never by a fixed name."""

    def select(self, providers, workers, *, policy=None, served=SERVED, clients=None, probes=None, decisions=False):
        probes = {"local": [], "installed": 0} if probes is None else probes
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            folder = data / "projects" / "project-123"
            folder.mkdir(parents=True)
            (folder / "providers.json").write_text(json.dumps(workers))
            if decisions:
                (folder / "decisions.json").write_text("[]")
            config = {"projectId": "project-123",
                      "policy": {"providers": providers, "inference": "allowlisted",
                                 "network": "allowlisted", "maxCostUsd": None, **(policy or {})}}

            def local(endpoint):
                probes["local"].append(endpoint)
                return served.get(endpoint)

            def installed(_engine, provider):
                probes["installed"] += 1
                return ([item for item in clients if not isinstance(item, dict)
                         or item.get("providerId") == provider] if clients is not None else None)

            with (patch.object(bridge, "_probe_local_models", side_effect=local),
                  patch.object(bridge, "_probe_installed_workers", side_effect=installed),
                  patch.object(bridge, "_trusted_json_sha256", side_effect=lambda value, engine, **kw: graph.digest(value))):
                return bridge._select_worker({"data_dir": data}, config)

    def test_each_single_available_worker_is_selected_alone(self):
        for profile, capability in ((QWEN, None), (CLAUDE, client("claude")),
                                    (CODEX, client("codex", version="0.157.0", mode="restricted-read"))):
            with self.subTest(worker=profile["id"]):
                worker, record = self.select([profile["id"]], [profile], clients=[capability] if capability else None)
                self.assertEqual(worker["provider"], profile["id"])
                self.assertEqual((worker["kind"], worker["model"]), (profile["kind"], profile["model"]))
                self.assertEqual(worker["profile_version_sha256"], graph.digest(profile))
                self.assertEqual(record["candidates"], [{"provider": profile["id"], "kind": profile["kind"], "state": "ELIGIBLE"}])

    def test_decisions_profile_refuses_selection_before_any_probe(self):
        probes = {"local": [], "installed": 0}
        with self.assertRaisesRegex(graph.GraphError, "no consult is permitted"):
            self.select(["qwen"], [QWEN], probes=probes, decisions=True)
        self.assertEqual(probes, {"local": [], "installed": 0})

    def test_owner_order_skips_unavailable_workers_and_stops_at_first_eligible(self):
        probes = {"local": [], "installed": 0}
        worker, record = self.select(["claude", "codex", "qwen", "cursor"], [CLAUDE, CODEX, QWEN, CURSOR],
                                     clients=[client("claude", available=False, reason="throttled"), client("cursor")],
                                     probes=probes)
        self.assertEqual(worker["provider"], "qwen")
        self.assertEqual([(item["provider"], item["state"]) for item in record["candidates"]],
                         [("claude", "CLIENT_UNAVAILABLE"), ("codex", "CAPABILITY_UNKNOWN"),
                          ("qwen", "ELIGIBLE"), ("cursor", "NOT_EVALUATED")])
        self.assertEqual(probes["installed"], 2)

    def test_first_available_local_worker_spawns_no_client_probe(self):
        probes = {"local": [], "installed": 0}
        worker, record = self.select(["qwen", "claude"], [QWEN, CLAUDE], clients=[client("claude")], probes=probes)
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

    def test_no_available_authorized_worker_refuses_with_every_state(self):
        with self.assertRaisesRegex(graph.GraphError, "no owner-authorized worker is available: "
                                                      "qwen=ENDPOINT_UNAVAILABLE, claude=CLIENT_UNAVAILABLE"):
            self.select(["qwen", "claude"], [QWEN, CLAUDE], served={}, clients=[client("claude", available=False)])
        with self.assertRaisesRegex(graph.GraphError, "none authorized"):
            self.select([], [QWEN])

    def test_configured_but_unauthorized_worker_is_never_selected(self):
        with self.assertRaisesRegex(graph.GraphError, "available: qwen=ENDPOINT_UNAVAILABLE$"):
            self.select(["qwen"], [CLAUDE, QWEN], served={}, clients=[client("claude")])

    def test_unknown_capabilities_and_unsupported_settings_are_refused(self):
        cases = [
            ({**CLAUDE, "kind": "openai"}, None, None, "UNSUPPORTED_KIND"),
            ({**CLAUDE, "efforts": ["low"], "defaultEffort": "high"}, [client("claude")], None, "UNSUPPORTED_SETTING"),
            ({**CLAUDE, "model": "bad model!"}, [client("claude")], None, "UNSUPPORTED_SETTING"),
            (CLAUDE, [client("claude")], {"network": "deny"}, "NETWORK_POLICY_DENIES"),
            (CLAUDE, [client("claude")], {"inference": "local"}, "NETWORK_POLICY_DENIES"),
            (CLAUDE, None, None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude"), client("claude")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude", mode="full-access")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, [client("claude", authentication="unavailable")], None, "CAPABILITY_UNKNOWN"),
            (CLAUDE, ["not-a-record", client("claude", installed=False)], None, "CAPABILITY_UNKNOWN"),
            (CURSOR, [client("cursor")], None, "UNSUPPORTED_KIND"),
            ({**QWEN, "endpoint": "http://10.0.0.5:1234/v1"}, None, None, "ENDPOINT_NOT_LOOPBACK"),
            ({**QWEN, "model": "qwen-other"}, None, None, "MODEL_NOT_SERVED"),
        ]
        for profile, clients, policy, state in cases:
            with self.subTest(state=state, profile=profile):
                with self.assertRaisesRegex(graph.GraphError, "=" + state + "$"):
                    self.select([profile["id"]], [profile], clients=clients, policy=policy)
        with self.assertRaisesRegex(graph.GraphError, "qwen=AMBIGUOUS_PROFILE"):
            self.select(["qwen"], [QWEN, QWEN])
        with self.assertRaisesRegex(graph.GraphError, "qwen=NOT_CONFIGURED"):
            self.select(["qwen"], [])

    def test_pinned_effort_and_worker_reach_the_review_packet(self):
        profile = {**CLAUDE, "efforts": ["low", "high"], "defaultEffort": "high"}
        worker, record = self.select(["claude"], [profile], clients=[client("claude")])
        self.assertEqual(worker["effort"], "high")
        context = context_for({"identity": {}, "reviewed_manifest_sha256": "a" * 64, "data_dir": Path("/data")},
                              CONFIG, worker)
        self.assertEqual(context["worker"]["effort"], "high")
        self.assertEqual(context["worker_selection"], record)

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
            engine = {"identity": {"regular": True}, "data_dir": directory, "reviewed_manifest_sha256": "a" * 64}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=CONFIG),
                  patch.object(bridge, "_reviewed_engine", return_value=engine),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, CLEAN_BASELINE, {})),
                  patch.object(bridge, "_select_worker", return_value=(worker, record)),
                  self.assertRaisesRegex(graph.GraphError, "exceeds its bound")):
                bridge.prepare_launch_review(directory, "owner", "reviewer", request["handoff"], request["seq"],
                                             request["paths"], None, "a" * 64, None, directory, directory, instruction)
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
                with self.subTest(message=message), self.assertRaisesRegex(graph.GraphError, message):
                    bridge._private_profiles(data, "project-123", "providers.json")

    def test_installed_probe_revalidates_the_reviewed_runtime_before_spawning(self):
        engine = {"launcher": Path("/nonexistent/launcher"), "launcher_sha256": "a" * 64, "data_dir": Path("/nonexistent")}
        with (patch.object(bridge, "_assert_reviewed_engine",
                           side_effect=graph.GraphError("GE runtime changed after independent review")) as check,
              patch.object(bridge.subprocess, "run", side_effect=AssertionError("spawned")),
              self.assertRaisesRegex(graph.GraphError, "changed after independent review")):
            bridge._probe_installed_workers(engine, "claude")
        check.assert_called_once_with(engine)

    def test_policy_excluded_dirty_paths_refuse_before_review_or_spend(self):
        policy = json.loads((graph.ROOT / ".graph/project.json").read_text())["policy"]
        config = {**CONFIG, "policy": {**POLICY, "excludedPaths": policy["excludedPaths"]}}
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
            engine = {"identity": {"regular": True}, "data_dir": directory, "reviewed_manifest_sha256": "a" * 64}
            with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge, "_config", return_value=config),
                  patch.object(bridge, "_reviewed_engine", return_value=engine),
                  patch.object(bridge, "_selected", return_value=(request, {}, {}, {**CLEAN_BASELINE, "dirty_paths": [".env"]}, {})),
                  patch.object(bridge, "_select_worker", side_effect=AssertionError("probed a worker")),
                  patch.object(bridge, "_invoke", side_effect=AssertionError("spent a model call"))):
                with self.assertRaisesRegex(graph.GraphError, "cannot reproduce in its workspace"):
                    bridge.prepare_launch_review(directory, "owner", "reviewer", request["handoff"], request["seq"],
                                                 request["paths"], None, "a" * 64, None, directory, directory, instruction)
                with self.assertRaisesRegex(graph.GraphError, "cannot reproduce in its workspace"):
                    bridge.launch(directory, "owner", request["handoff"], request["seq"], request["paths"],
                                  None, "b" * 64, None, directory, directory, "d" * 64, "e" * 64, "f" * 64, "0" * 64)
            self.assertFalse((directory / bridge.LEDGER).exists())

    def test_plan_must_name_the_selected_worker(self):
        objective = "Selected graph task. Candidate paths only: exact.py."
        plan = dev_plan(objective, "Reviewed acceptance", provider="claude")
        config = self.policy(providers=["claude"]) if hasattr(self, "policy") else {**CONFIG, "policy": {**POLICY, "providers": ["claude"]}}
        self.assertIs(bridge.validate_plan(plan, config, objective, "Reviewed acceptance", {**PROFILE, "provider": "claude"}, dev_implementation(objective, "claude")), plan)
        for provider in ("qwen", None):
            with self.subTest(provider=provider), self.assertRaisesRegex(graph.GraphError, "expanded"):
                bridge.validate_plan(plan, config, objective, "Reviewed acceptance", {**PROFILE, "provider": provider}, dev_implementation(objective, "claude"))

    def test_review_is_stale_when_any_candidate_state_changes(self):
        request = {**GraphEngineeringBridgeTests.request(self), "title": "Selected task",
                   "handoff_head": "head-123", "graph_sha256": "c" * 64, "owner": "owner",
                   "worker_brief_sha256": "b" * 64}
        worker, record = self.select(["qwen", "claude"], [QWEN, CLAUDE], clients=[client("claude")])
        context = context_for({"identity": {}, "reviewed_manifest_sha256": "a" * 64, "data_dir": Path("/data")}, CONFIG, worker)
        context["worker_selection"] = record
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            reviewed = bridge._launch_review_request(request, context, "reviewer", str(uuid.uuid4()))
            request_sha = bridge._write(directory, bridge.LAUNCH_REVIEW_REQUEST, reviewed)
            response_sha = bridge._write(directory, bridge.LAUNCH_REVIEW, {
                "kind": "GRAPH_GE_LAUNCH_REVIEW_V3", "request_id": reviewed["id"],
                "request_sha256": request_sha, "reviewer": "reviewer", "decision": "APPROVE",
                "boundary": "Candidate only", "evidence": "Exact worker selection inspected",
                "falsifier": "Changed availability", "unresolved_findings": []})
            bridge._validate_launch_review(directory, request, context, request_sha, response_sha)
            lower = json.loads(json.dumps(context))
            lower["worker_selection"]["candidates"][1]["state"] = "ELIGIBLE"
            drift = json.loads(json.dumps(context))
            drift["worker"]["profile_version_sha256"] = "f" * 64
            export = json.loads(json.dumps(context))
            export["export"]["patterns"].append("docs/**")
            for changed in (lower, drift, export):
                with self.assertRaisesRegex(graph.GraphError, "stale"):
                    bridge._validate_launch_review(directory, request, changed, request_sha, response_sha)

    def test_local_probe_is_loopback_bounded_proxy_free_and_refuses_redirects(self):
        import http.server
        import threading

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path == "/v1/models":
                    body = json.dumps({"data": [{"id": "qwen-local"}, {"object": "x"}]}).encode()
                elif self.path == "/big/models":
                    body = b"{" + b" " * (bridge.MAX_PROBE_OUTPUT + 8) + b"}"
                else:
                    self.send_response(302)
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
            with patch.dict(os.environ, {"http_proxy": "http://127.0.0.1:9", "HTTP_PROXY": "http://127.0.0.1:9"}):
                self.assertEqual(bridge._probe_local_models(base + "/v1"), {"qwen-local"})
                self.assertIsNone(bridge._probe_local_models(base + "/redirect"))
                self.assertIsNone(bridge._probe_local_models(base + "/big"))
            self.assertIsNone(bridge._probe_local_models("http://127.0.0.1:9/v1"))
        finally:
            server.shutdown()
            server.server_close()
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
                            bridge.subprocess.TimeoutExpired("launcher", 60), OSError("spawn")):
                with (self.subTest(outcome=outcome), patch.object(bridge, "_assert_reviewed_engine"),
                      patch.object(bridge.subprocess, "run",
                                   side_effect=[outcome] if isinstance(outcome, BaseException) else None,
                                   return_value=outcome)):
                    self.assertIsNone(bridge._probe_installed_workers(engine, "claude"))
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.subprocess, "run", return_value=completed(0, json.dumps([client("claude")]).encode())) as run):
                self.assertEqual(bridge._probe_installed_workers(engine, "claude"), [client("claude")])
            self.assertEqual(run.call_args.args[0], [str(launcher), "capabilities", "claude"])
            env = run.call_args.kwargs["env"]
            self.assertEqual(set(env) - {"HOME", "USER", "LANG", "LC_ALL", "PATH"},
                             {"GRAPH_ENGINE_DATA_DIR", "NO_COLOR", "GRAPH_ENGINE_NO_FEEDBACK"})
            self.assertEqual(env["GRAPH_ENGINE_DATA_DIR"], temporary)
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  self.assertRaisesRegex(graph.GraphError, "GRAPH_ENGINE_DATA_DIR")):
                bridge._probe_installed_workers({**engine, "data_dir": None}, "claude")


class InstalledIdentityAndCheckSelectionTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
    """Released identity and provisionally agreed selection; all invocations are fixtures."""

    def worker(self):
        return {**PROFILE, "provider": "claude", "kind": "claude", "model": CLAUDE["model"],
                "installed_identity": CLAUDE_IDENTITY, "provider_profile_sha256": "d" * 64,
                "client": {key: client("claude")[key] for key in
                           ("providerId", "identity", "executable", "version", "mode", "authentication")}}

    def config(self):
        checks = [{"id": name, "optional": True, "image": "sha256:" + "e" * 64,
                   "argv": ["python3", name]} for name in ("qual-runtime", "task-a", "task-b")]
        return {**CONFIG, "verification": checks}

    def selected(self, config=None, ids=None):
        # Stand-in only for control-flow tests; separate test below uses actual Node semantics.
        with patch.object(bridge, "_trusted_json_sha256", side_effect=lambda value, engine, **kw: graph.digest(value)):
            return bridge._verification_context(config or self.config(), {}, ids or ["task-b", "task-a"])

    def test_strict_policy_and_native_profile_identity_are_required(self):
        for value in (None, False, 1, "true"):
            config = {**CONFIG, "policy": {**POLICY, "requireInstalledWorkerIdentity": value}}
            with self.subTest(value=value), self.assertRaises(graph.GraphError):
                bridge._checked_config(config)
        missing = {key: value for key, value in CLAUDE.items() if key != "installedIdentity"}
        for profile, state in ((missing, "IDENTITY_REQUIRED"),
                               ({**CLAUDE, "installedIdentity": {**CLAUDE_IDENTITY, "extra": True}}, "IDENTITY_REQUIRED"),
                               (CURSOR, "UNSUPPORTED_KIND"),
                               ({**QWEN, "installedIdentity": CLAUDE_IDENTITY}, "IDENTITY_UNSUPPORTED")):
            probes = {"local": [], "installed": 0}
            with self.subTest(state=state), self.assertRaisesRegex(graph.GraphError, state):
                WorkerSelectionTests.select(self, [profile["id"]], [profile], clients=[client(profile["kind"])], probes=probes)
            self.assertEqual(probes, {"local": [], "installed": 0})

    def test_provider_specific_capability_and_same_version_binary_drift(self):
        alternate = {**CLAUDE, "id": "claude-other"}
        worker, _ = WorkerSelectionTests.select(self, ["claude-other"], [CLAUDE, alternate],
            clients=[client("claude"), client("claude", providerId="claude-other")])
        self.assertEqual(worker["client"]["providerId"], "claude-other")
        for capability in (client("claude", identity={**CLAUDE_IDENTITY, "sha256": "c" * 64}),
                           client("claude", executable="/different/claude"),
                           client("claude", identity=None)):
            with self.subTest(capability=capability), self.assertRaisesRegex(graph.GraphError, "IDENTITY_MISMATCH"):
                WorkerSelectionTests.select(self, ["claude"], [CLAUDE], clients=[capability])
        with self.assertRaisesRegex(graph.GraphError, "CAPABILITY_UNKNOWN"):
            WorkerSelectionTests.select(self, ["claude-other"], [alternate], clients=[client("claude")])

    def test_plan_rejects_missing_duplicate_or_changed_installed_binding(self):
        worker = self.worker()
        plan = dev_plan("Fix", "acc", "claude")
        binding = {"providerId": "claude", "providerProfileSha256": "d" * 64, "identity": CLAUDE_IDENTITY}
        plan["installedWorkers"] = [binding]
        bridge._assert_installed_plan(plan, worker)
        for value in (None, [], [binding, binding], [{**binding, "providerId": "other"}],
                      [{**binding, "providerProfileSha256": "e" * 64}],
                      [{**binding, "identity": {**CLAUDE_IDENTITY, "sha256": "f" * 64}}]):
            with self.subTest(value=value), self.assertRaisesRegex(graph.GraphError, "binding"):
                bridge._assert_installed_plan({**plan, "installedWorkers": value}, worker)

    def identity_fixture(self):
        plan = dev_plan("Fix", "acc", "claude")
        plan["installedWorkers"] = [{"providerId": "claude", "providerProfileSha256": "d" * 64,
                                     "identity": CLAUDE_IDENTITY}]
        return plan, dev_receipt(dev_run(plan, Path("/private/tmp/identity-fixture")), "claude")

    def test_identity_receipt_accepts_released_dag_and_serial_event_shapes(self):
        plan, receipt = self.identity_fixture()
        bridge._assert_worker_identities(receipt, plan, self.worker(), "b" * 64)
        serial = json.loads(json.dumps(receipt))
        index = next(i for i, e in enumerate(serial["events"]) if e["type"] == "worker.identity_used")
        serial["events"].insert(index, {"type": "worker.dispatched", "stepId": "implement", "data": {"provider": "claude"}})
        bridge._assert_worker_identities(serial, plan, self.worker(), "b" * 64)
        # A failed pre-command reservation produces no identity/output and may precede later success.
        serial["events"].insert(2, {"type": "worker.dispatched", "stepId": "implement", "data": {"provider": "claude"}})
        bridge._assert_worker_identities(serial, plan, self.worker(), "b" * 64)
        cache = {"events": [receipt["events"][1], {"type": "solution.cache_hit", "stepId": "implement", "data": {}}]}
        bridge._assert_worker_identities(cache, plan, self.worker(), "b" * 64)
        cache["events"].insert(1, {"type": "worker.dispatched", "stepId": "implement", "data": {"provider": "claude"}})
        bridge._assert_worker_identities(cache, plan, self.worker(), "b" * 64)

    def test_identity_receipt_refuses_stale_reordered_foreign_or_reused_identity(self):
        plan, receipt = self.identity_fixture()
        for mutation in ("missing", "late", "previous-start", "previous-attempt", "reused", "step",
                         "planSha256", "providerId", "providerProfileSha256", "identity", "version"):
            changed = json.loads(json.dumps(receipt))
            events = changed["events"]
            index = next(i for i, event in enumerate(events) if event["type"] == "worker.identity_used")
            identity = events[index]
            if mutation == "missing":
                del events[index]
            elif mutation == "late":
                events[index], events[index + 1] = events[index + 1], events[index]
            elif mutation in {"previous-start", "previous-attempt"}:
                events.insert(index + 1, {"type": "run.started" if mutation == "previous-start" else "attempt.started",
                                          "stepId": "implement", "data": {"providerId": "claude"}})
            elif mutation == "reused":
                events.insert(index + 2, dict(events[index + 1]))
            elif mutation == "step":
                identity["stepId"] = "unplanned"
            else:
                identity["data"][mutation] = {**CLAUDE_IDENTITY, "sha256": "f" * 64} if mutation == "identity" else "different"
            with self.subTest(mutation=mutation), self.assertRaises(graph.GraphError):
                bridge._assert_worker_identities(changed, plan, self.worker(), "b" * 64)

    def test_reviewed_node_hashes_exact_provider_and_catalogue_semantics(self):
        node = node_executable()
        self.assertIsNotNone(node)
        engine = {"identity": {"node": {**bridge._node_file_identity(node), "version": "v24.0.0"}}}
        profile = {"z": 1e-7, "a": -0.0, "efforts": ["high", "low"], "apiKeyEnv": "KEY_NAME"}
        expected = '{"a":0,"apiKeyEnv":"KEY_NAME","efforts":["high","low"],"z":1e-7}'
        with patch.object(bridge, "_assert_reviewed_engine"):
            digest = bridge._trusted_json_sha256(profile, engine, canonical=True)
            self.assertEqual(digest, hashlib.sha256(expected.encode()).hexdigest())
            self.assertEqual(digest, bridge._trusted_json_sha256(dict(reversed(list(profile.items()))), engine, canonical=True))
            for changed in ({**profile, "efforts": ["low", "high"]}, {**profile, "apiKeyEnv": "OTHER_KEY"}):
                self.assertNotEqual(digest, bridge._trusted_json_sha256(changed, engine, canonical=True))
            config = self.config()
            selection = bridge._verification_context(config, engine, ["task-b", "task-a"])
            tagged = [[True, check["id"], True, True, check["image"], check["argv"]] for check in config["verification"]]
            self.assertEqual(selection["catalogue_sha256"], hashlib.sha256(json.dumps(tagged, separators=(",", ":")).encode()).hexdigest())
        with (patch.object(bridge, "_assert_reviewed_engine", side_effect=graph.GraphError("unreviewed runtime")),
              patch.object(bridge.subprocess, "run", side_effect=AssertionError("spawned untrusted helper")),
              self.assertRaisesRegex(graph.GraphError, "unreviewed runtime")):
            bridge._trusted_json_sha256(profile, engine, canonical=True)

    def test_selection_requires_known_unique_ids_all_mandatory_and_task_checks(self):
        config = self.config()
        for ids in (None, [], ["task-a", "task-a"], ["unknown"], ["qual-runtime"]):
            with self.subTest(ids=ids), self.assertRaises(graph.GraphError):
                bridge._verification_context(config, {}, ids)
        mandatory = json.loads(json.dumps(config))
        mandatory["verification"][2]["optional"] = False
        with self.assertRaisesRegex(graph.GraphError, "mandatory"):
            bridge._verification_context(mandatory, {}, ["task-a"])
        unnamed = json.loads(json.dumps(config))
        del unnamed["verification"][0]["id"]
        unnamed["verification"][0].pop("optional")
        with self.assertRaisesRegex(graph.GraphError, "named verification"):
            bridge._verification_context(unnamed, {}, ["task-a"])

        for argv in ([""], ["python3", ""]):
            malformed = [{"image": "sha256:" + "e" * 64, "argv": argv}]
            with self.subTest(argv=argv), self.assertRaises(graph.GraphError):
                bridge._checked_catalogue(malformed)
        whitespace = [{"image": "sha256:" + "e" * 64, "argv": [" "]}]
        self.assertEqual(bridge._checked_catalogue(whitespace), whitespace)  # GE minLength:1 does not trim.
        many = {**CONFIG, "verification": [
            {"id": f"task-{index:04d}", "optional": True, "image": "sha256:" + "e" * 64,
             "argv": ["python3", f"task-{index:04d}"]} for index in range(1001)]}
        identifiers = [check["id"] for check in many["verification"]]
        with patch.object(bridge, "_trusted_json_sha256", return_value="e" * 64) as hasher:
            accepted = bridge._verification_context(many, {}, identifiers[:1000])
            self.assertEqual(accepted["required_check_ids"], identifiers[:1000])
            self.assertEqual(len(accepted["resolved_checks"]), 1000)
            hasher.reset_mock()
            with self.assertRaises(graph.GraphError):
                bridge._verification_context(many, {}, identifiers)
            hasher.assert_not_called()

    def test_selection_preserves_requested_ids_and_resolves_catalogue_order(self):
        selected = self.selected()
        self.assertEqual(selected["required_check_ids"], ["task-b", "task-a"])
        self.assertEqual([check["id"] for check in selected["resolved_checks"]], ["task-a", "task-b"])
        plan = {"verification": selected["resolved_checks"], "verificationSelection": {
            "catalogueSha256": selected["catalogue_sha256"], "checkIds": selected["required_check_ids"]}}
        bridge._validate_verification_plan(plan, selected)
        for changed in ({**plan, "verification": [selected["resolved_checks"][0]]},
                        {**plan, "verificationSelection": {**plan["verificationSelection"], "checkIds": ["task-a"]}},
                        {**plan, "verificationSelection": {**plan["verificationSelection"], "checkIds": ["task-a", "task-b"]}},
                        {"verification": selected["resolved_checks"]}):
            with self.subTest(changed=changed), self.assertRaises(graph.GraphError):
                bridge._validate_verification_plan(changed, selected)
        for mutation in ("unselected", "catalogue-order", "argv-order", "optional-presence"):
            config = self.config()
            if mutation == "unselected":
                config["verification"][0]["image"] = "sha256:" + "f" * 64
            elif mutation == "catalogue-order":
                config["verification"].reverse()
            elif mutation == "argv-order":
                config["verification"][0]["argv"].reverse()
            else:
                del config["verification"][0]["optional"]
            with self.subTest(mutation=mutation):
                self.assertNotEqual(self.selected(config, ["qual-runtime", "task-b", "task-a"])["catalogue_sha256"], selected["catalogue_sha256"])
        false_config = self.config()
        false_config["verification"][0]["optional"] = False
        absent_config = json.loads(json.dumps(false_config))
        del absent_config["verification"][0]["optional"]
        ids = ["qual-runtime", "task-a", "task-b"]
        self.assertNotEqual(self.selected(false_config, ids)["catalogue_sha256"], self.selected(absent_config, ids)["catalogue_sha256"])

    def test_launch_binds_selection_and_rejects_post_review_subset_before_planning(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            config = {**self.config(), "tester": {"providerId": "qwen", "writes": ["scripts/masterpiece/test_ge_rehearsal_new.py"]}}
            harness = ManagedRunHarness(self, directory, config, check_ids=["task-b", "task-a"])
            harness.check_ids = ["task-a"]  # GE-valid but omits the independently reviewed task-b.
            with self.assertRaises(graph.GraphError):
                harness.launch()
            self.assertEqual(harness.calls(), [])
            harness.check_ids = ["task-b", "task-a"]
            harness.launch()
            plan_call = next(call["argv"] for call in harness.calls() if call["argv"][0] == "plan")
            self.assertEqual(plan_call[-4:], ["--check", "task-b", "--check", "task-a"])
            harness.approve()
            harness.dispatch()
            self.assertTrue((directory / "graph-ge-candidate.json").is_file())

    def test_installed_run_requires_identity_before_candidate_capture(self):
        for mutation in (None, "missing", "binary"):
            with self.subTest(mutation=mutation), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                config = {**CONFIG, "policy": {**POLICY, "providers": ["claude"]},
                          "tester": {"providerId": "claude", "writes": ["scripts/masterpiece/test_ge_rehearsal_new.py"]}}
                harness = ManagedRunHarness(self, directory, config, provider="claude", worker=self.worker())
                if mutation == "missing":
                    harness.receipt["events"] = [event for event in harness.receipt["events"]
                                                 if event["type"] != "worker.identity_used"]
                elif mutation == "binary":
                    event = next(event for event in harness.receipt["events"] if event["type"] == "worker.identity_used")
                    event["data"]["identity"] = {**CLAUDE_IDENTITY, "sha256": "f" * 64}
                harness.fixtures(receipt=harness.receipt)
                harness.launch()
                harness.approve()
                if mutation is None:
                    self.assertEqual(harness.dispatch()["state"], "CANDIDATE_REVIEW_REQUIRED")
                else:
                    with self.assertRaises(graph.GraphError):
                        harness.dispatch()
                    self.assertFalse((directory / "graph-ge-candidate.json").exists())

    def test_run_refuses_unselected_catalogue_or_worker_pin_drift(self):
        for mutation in ("catalogue", "identity", "profile"):
            with self.subTest(mutation=mutation), tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
                directory = Path(temporary)
                directory.chmod(0o700)
                config = {**self.config(), "policy": {**POLICY, "providers": ["claude"]},
                          "tester": {"providerId": "claude", "writes": ["scripts/masterpiece/test_ge_rehearsal_new.py"]}}
                harness = ManagedRunHarness(self, directory, config, provider="claude", worker=self.worker(), check_ids=["task-a", "task-b"])
                harness.launch()
                harness.approve()
                if mutation == "catalogue":
                    harness.config["verification"][0]["argv"] = ["changed"]
                elif mutation == "identity":
                    harness.profile["installed_identity"] = {**CLAUDE_IDENTITY, "sha256": "f" * 64}
                else:
                    harness.profile["provider_profile_sha256"] = "f" * 64
                with self.assertRaises(graph.GraphError):
                    harness.dispatch()
                self.assertFalse(any(call["argv"][0] == "run" for call in harness.calls()))

    def test_successful_checks_must_match_frozen_descriptors_and_order(self):
        selected = self.selected()
        plan = dev_plan("Fix", "acc")
        plan["verification"] = selected["resolved_checks"]
        receipt = dev_receipt(dev_run(plan, Path("/private/tmp/check-fixture")))
        bridge._verified_snapshot_hash(receipt, plan)
        for mutation in ("swap", "duplicate", "argv", "image", "checkId", "boolean-code"):
            changed = json.loads(json.dumps(receipt))
            checks = next(event["data"]["checks"] for event in changed["events"] if event["type"] == "verification.completed")
            if mutation == "swap":
                checks.reverse()
            elif mutation == "duplicate":
                checks[1] = checks[0]
            elif mutation == "boolean-code":
                checks[0]["code"] = False
            else:
                checks[0][mutation] = ["wrong"] if mutation == "argv" else "wrong"
            with self.subTest(mutation=mutation), self.assertRaises(graph.GraphError):
                bridge._verified_snapshot_hash(changed, plan)


class BridgeFenceRecoveryTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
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
            self.fenced(directory, controller_pid=999999)  # A dead controller.
            with runtime.bridge_authority("operation"), \
                    self.assertRaisesRegex(graph.GraphError, "retained controller identity"):
                with runtime.lease(directory, admit_work=False):
                    pass
            with runtime.bridge_authority("recovery"):
                with runtime.lease(directory, admit_work=False):
                    pass

    def test_owner_and_run_phases_adopt_only_a_dead_launch_controller(self):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            self.fenced(directory)  # The launching controller is this live process.
            bridge._write(directory, bridge.LEDGER, {**bridge._read(directory, bridge.LEDGER), "schema_version": 2})
            with (patch.object(runtime, "rows", return_value=[]), patch.object(runtime, "storage_growth"),
                  self.assertRaisesRegex(graph.GraphError, "controller remains live")):
                bridge._take_over_controller(directory, "PLANNED")
            self.fenced(directory, controller_pid=999999)
            bridge._write(directory, bridge.LEDGER, {**bridge._read(directory, bridge.LEDGER), "schema_version": 2})
            with patch.object(runtime, "rows", return_value=[]), patch.object(runtime, "storage_growth"):
                ledger = bridge._take_over_controller(directory, "PLANNED")
                self.assertEqual(ledger["controller"]["pid"], os.getpid())
                with self.assertRaisesRegex(graph.GraphError, "controller remains live"):
                    bridge._take_over_controller(directory, "PREPARED")  # Now this process holds it.
            self.fenced(directory, controller_pid=999999, state="PREPARED")
            bridge._write(directory, bridge.LEDGER, {**bridge._read(directory, bridge.LEDGER), "schema_version": 2})
            with (patch.object(runtime, "rows", return_value=[]), patch.object(runtime, "storage_growth"),
                  self.assertRaisesRegex(graph.GraphError, "not awaiting this stage")):
                bridge._take_over_controller(directory, "PLANNED")

    def test_foreign_stage_logs_refuse_without_fencing_a_stage_that_never_ran(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            os.chmod(directory, 0o700)
            launcher = directory / "launcher"
            launcher.write_bytes(b"#!/bin/sh\nprintf '{}\\n'\n")
            launcher.chmod(0o700)
            engine = {"launcher": launcher, "launcher_sha256": hashlib.sha256(launcher.read_bytes()).hexdigest(),
                      "data_dir": directory, "ge_root": directory, "config": {"projectId": "project-123"},
                      "identity": {"reviewed": True}, "reviewed_identity": {"reviewed": True}}
            manifest = directory / "reviewed.json"
            manifest.write_text("{}")
            engine.update(reviewed_manifest_path=manifest,
                          reviewed_manifest_sha256=hashlib.sha256(manifest.read_bytes()).hexdigest())
            ledger = {"state": "PREPARED", "process": None}
            bridge._write(directory, bridge.LEDGER, ledger)
            before = (directory / bridge.LEDGER).read_bytes()
            bridge._write(directory, "graph-ge-plan.stdout", {"previous": "dispatch"})
            with (patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                  patch.object(bridge.subprocess, "Popen", side_effect=AssertionError("spawned")),
                  self.assertRaisesRegex(graph.GraphError, "logs already exist")):
                bridge._invoke(directory, dict(ledger), engine, ["plan", "objective"])
            self.assertEqual((directory / bridge.LEDGER).read_bytes(), before)

    def test_each_dispatch_archives_its_stage_logs_under_its_own_namespace(self):
        handoff = "handoff-123"
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = Path(temporary)
            directory.chmod(0o700)
            archives = []
            for review_sha in ("a" * 64, "b" * 64):
                pins = {name: bridge._write(directory, name, {"review": review_sha, "name": name})
                        for name in (bridge.LAUNCH_REVIEW_REQUEST, bridge.LAUNCH_REVIEW, bridge.LAUNCH_REVIEW_RECORD)}
                request = {"task": "GRAPH-AGENT-LAUNCH", "handoff": handoff, "dispatch_id": handoff + "/1",
                           "launch_review_request_sha256": pins[bridge.LAUNCH_REVIEW_REQUEST],
                           "launch_review_sha256": pins[bridge.LAUNCH_REVIEW],
                           "launch_review_record_sha256": pins[bridge.LAUNCH_REVIEW_RECORD]}
                ledger = {"schema_version": 2, "state": "PLANNED", "request": request, "process": None,
                          "plan_id": "plan-12345678", "runtime_identity": {"pinned": True},
                          "ge_data_dir": str(directory), "brightpath_project_id": "project-123",
                          "launch_review_context": {"retained": review_sha, "verification": {"required_check_ids": None}},
                          "process_history": [{"stage": "plan", "exit_code": 0}]}
                bridge._write(directory, bridge.LEDGER, ledger)
                for suffix in (".stdout", ".stderr"):
                    bridge._write(directory, "graph-ge-plan" + suffix, {"dispatch": review_sha})
                engine = {"identity": {"pinned": True}, "data_dir": directory}
                with (patch.object(bridge.runtime, "lease", return_value=nullcontext()),
                      patch.object(bridge, "_config", return_value=CONFIG),
                      patch.object(bridge, "_reviewed_engine", return_value=engine),
                      patch.object(bridge, "_launch_review_context", return_value={"retained": review_sha, "verification": {"required_check_ids": None}}),
                      patch.object(bridge, "_replay_launch_review", return_value=True),
                      patch.object(bridge, "_stored_runs", return_value=[])):
                    result = bridge.reconcile(directory, None, None, None, directory, directory, cancel=True)
                self.assertEqual(result["state"], "ABORTED_RECONCILED")
                archives.append(Path(result["archive"]).name)
                self.assertFalse(any(directory.glob("graph-ge-plan.*")))
                prefix = "graph-ge-archived-" + hashlib.sha256(
                    (handoff + ":" + pins[bridge.LAUNCH_REVIEW_REQUEST]).encode()).hexdigest() + "-"
                self.assertEqual(archives[-1], prefix + bridge.LEDGER)
                self.assertEqual(bridge._read(directory, prefix + "graph-ge-plan.stdout"), {"dispatch": review_sha})
            self.assertEqual(len(set(archives)), 2)

    def test_run_selection_replay_holds_its_own_operation_authority(self):
        base = GraphEngineeringBridgeTests()
        with tempfile.TemporaryDirectory(dir="/private/tmp") as temporary:
            directory = self.evidence(temporary)
            harness = ManagedRunHarness(base, directory)
            harness.launch()
            harness.approve()
            selections = []

            def selected(*_args):
                with runtime.lease(directory, admit_work=False):  # Under the fenced ledger.
                    pass
                selections.append(runtime._BRIDGE_AUTHORITY.get())
                return dict(harness.request), {}, {}, CLEAN_BASELINE, {}

            class RunReached(Exception):
                pass

            real_invoke = bridge._invoke

            def invoke(directory_, ledger, engine, arguments, **kwargs):
                if arguments[0] == "run":
                    raise RunReached()
                return real_invoke(directory_, ledger, engine, arguments, **kwargs)

            with (patch.object(bridge, "_config", return_value=harness.config),
                  patch.object(bridge, "_reviewed_engine", return_value=harness.engine),
                  patch.object(bridge, "_select_worker", return_value=selection(harness.profile)),
                  patch.object(bridge, "_assert_reviewed_engine"),
                  patch.object(bridge, "_selected", side_effect=selected),
                  patch.object(bridge, "_invoke", side_effect=invoke),
                  patch.object(runtime, "rows", return_value=[]), patch.object(runtime, "storage_growth"),
                  self.assertRaises(RunReached)):
                bridge.run(directory, harness.launcher, harness.launcher_sha, None, directory, directory)
            self.assertEqual(selections, ["operation"])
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


class GeWorkspaceCaptureTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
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
        baseline = {**snapshot, "dirty_paths": [],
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
            head = sp.run(["git", "-C", str(root), "rev-parse", "HEAD"], check=True, capture_output=True).stdout.decode().strip()
            data = Path(temporary).resolve() / "data"
            expected = data / "projects/project-123/workspaces/run-12345"
            expected.parent.mkdir(parents=True)
            run("worktree", "add", "-q", "-b", "graph/run-12345", str(expected), "HEAD")
            plan = dev_plan("Fix", "acc")
            run_record = {"id": "run-12345", "plan": plan, "status": "failed", "workspace": None}
            envelope = {"version": "1.0.0", "runId": "run-12345", "projectId": "project-123",
                        "at": "2026-09-30T04:52:32.000Z"}
            events = [{**envelope, "id": "approval", "type": "plan.approval_used",
                       "data": {key: dev_status(plan)["approval"][key]
                                for key in ("planSha256", "approvedAt", "approvedVia")}},
                      {**envelope, "id": "start", "type": "run.started", "data": {"resuming": False}},
                      {**envelope, "id": "stop", "type": "run.stopped", "data": {"status": "failed"}}]
            receipt = {"run": run_record, "events": events}
            dispose = lambda **changes: bridge._terminal_failure_disposition(
                changes.get("receipt", receipt), run_record, plan, data, "project-123",
                **({} if changes.get("head") == "omit" else {"expected_head": changes.get("head", head)}))
            with patch.object(bridge.graph, "ROOT", root):
                bridge._assert_approval_used(receipt, {"ge_approval": dev_status(plan)["approval"]})
                disposition = dispose()
                self.assertEqual((disposition["workspace"], disposition["workspace_retained"], disposition["workspace_reported"]),
                                 (str(expected), True, False))
                for attempt in (lambda: dispose(head="omit"), lambda: dispose(head="f" * 40)):
                    with self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                        attempt()
                (expected / "new.txt").write_text("worker output\n")
                with self.assertRaisesRegex(graph.GraphError, "unreported workspace"):
                    dispose()
                (expected / "new.txt").unlink()
                self.assertEqual(dispose()["workspace_reported"], False)
                for kind in ("worker.dispatched", "tool.started", "security.database_missing", "publication.started"):
                    unexpected = {**envelope, "id": "unexpected", "type": kind, "data": {}}
                    with self.subTest(kind=kind), self.assertRaisesRegex(graph.GraphError, "unreported workspace|uncertain side effects"):
                        dispose(receipt={"run": run_record, "events": events[:-1] + [unexpected, events[-1]]})
                with self.assertRaisesRegex(graph.GraphError, "plan.approval_used"):
                    dispose(receipt={"run": run_record, "events": events[1:]})


class RegistryTests(RetiredCanonicalProtocolFixture, unittest.TestCase):
    def test_every_registered_agent_launch_case_loads(self):
        from scripts.masterpiece import graph_completion
        loader = unittest.defaultTestLoader
        groups = graph_completion.HANDLERS["GRAPH-AGENT-LAUNCH"]
        self.assertEqual(len(groups), len(graph_completion.criteria("GRAPH-AGENT-LAUNCH")))
        for group in groups:
            for case in group:
                suite = loader.loadTestsFromName("scripts.masterpiece." + case)
                loaded = list(suite)
                self.assertEqual(len(loaded), 1, case)
                self.assertFalse(isinstance(loaded[0], unittest.loader._FailedTest), case)



class ReservationManagedTransportTests(unittest.TestCase):
    """Transport boundary fixtures are synthetic; no GE/model/service is called.

    The independently passed core22 supplies real disposable Git/capsule evidence.
    These cases cover consumer routing, exact copy/dual/approval identities and
    refusal before side effects. Historical V6 harness coverage remains separate.
    """

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(dir='/private/tmp')
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.directory.chmod(0o700)
        self.reservation = str(uuid.uuid4()); self.dispatch = str(uuid.uuid4())

    def index(self):
        bridge._write(self.directory, bridge._transport_index(self.reservation), {
            'kind': 'GE_RESERVATION_TRANSPORT_INDEX_V1', 'reservation_id': self.reservation,
            'dispatch_uuid': self.dispatch, 'request_sha256': 'a' * 64, 'generation': 1})

    def dual_fixture(self):
        request = {'task': 'GRAPH-AGENT', 'source_sha256': 'a' * 64, 'dispatch_id': self.reservation + '/a/' + self.dispatch,
            'task_kind': 'engineering', 'paths': ['scripts/masterpiece/graph_agent_execution.py'],
            'acceptance_count': 1, 'source_dirty': True, 'text_only_coverage': False,
            'title': 'Reviewed exact candidate transport task'}
        context = {'worker': {'provider': 'claude', 'model': 'claude-opus-4-6', 'effort': None}}
        export = bridge._decision_export(request, context)
        ledger = {'request': request, 'envelope_sha256': 'b' * 64, 'review_pins': {'response_sha256': 'c' * 64},
            'launch_review_context': {'consult': {'decision_export': export}}}
        subject = {'dispatch_id': request['dispatch_id'], 'generation': 1, 'ge_project_id': 'bp-' + self.dispatch,
            'selection': {'task': request['task'], 'source_binding': request['source_sha256']}}
        engine = {'transport_dual_runtime': {'policy': {'publication': 'none', 'decisionMode': 'shadow'},
            'binding': {'profiles_sha256': 'd' * 64}}}
        dual = bridge._transport_dual_request(ledger, subject, engine)
        result = {'kind': 'BRIGHTPATH_DUAL_DISPATCH_RESULT_V1', 'version': '2.0.0',
            'request_sha256': graph.digest(dual), 'manifest_sha256': bridge.DUAL_MANIFEST_SHA256,
            'requestHash': graph.digest(dual), 'subject_sha256': graph.digest(subject),
            'approved_envelope_sha256': 'b' * 64, 'ownerId': request['dispatch_id'], 'generation': 1,
            'projectId': subject['ge_project_id'], 'binding': dual['binding'],
            'policyVersion': graph.digest(dual['policy']), 'profiles_sha256': 'd' * 64,
            'inputs_unchanged': True, 'ready': True, 'proceed': True, 'observations': {},
            'implementation_authority': False, 'completion_authority': False, 'promotion_authority': False}
        for kind in bridge.DECISION_KINDS:
            choices = {'dispatch': 'proceed', 'context_profile': 'hybrid', 'worker_suitability': 'current_worker'}
            records = [{'id': kind + '-' + q['id'], 'provider': kind, 'category': q['category'],
                'selected': choices[q['id']], 'candidates': list(q['candidates']), 'baseline': q['baseline'],
                'modelVersion': kind + '-model', 'policyVersion': result['policyVersion'], 'mode': 'shadow',
                'evidence': {'callId': kind + '-call', 'questionId': q['id']}} for q in bridge._dual_questions()]
            result['observations'][kind] = {'provider': kind, 'valid': True, 'failure': None,
                'configuredModel': kind + '-model', 'observedModel': kind + '-model', 'callId': kind + '-call',
                'requestEndpoint': 'https://api.typesafe.ai/v1/systemone' if kind == 'jev' else 'http://127.0.0.1:7337/v1/decide',
                'records': records, 'usage': {'callId': kind + '-call', 'questionCount': 3}, 'choices': choices}
        for observation in result['observations'].values():
            for record in observation['records']:
                record.update(version='1.0.0', projectId=subject['ge_project_id'], confidence=0.5,
                              createdAt='2026-10-01T00:00:00.000Z')
                record['evidence'].update(stateHash='e' * 64, promotionVersion=None, promotionAuthority='unverified')
                if record['evidence']['questionId'] == bridge.DECISION_QUESTION_IDS[0]:
                    record['evidence']['usage'] = {**observation['usage'], 'model': observation['observedModel']}
        return ledger, subject, engine, dual, result

    def test_transport_request_derives_product_acceptance_from_exact_case_map(self):
        # INV-VERIFY-052: a typed product declaration has no setup acceptance
        # trace; the managed request binds its exact per-AC executed-case map.
        value = graph.build()
        nodes = graph.validate(value)[0]
        product = next(n for _, n in sorted(nodes.items()) if bridge.product_tasks.is_development_task(n))
        self.assertNotIn('acceptance', product['payload']['trace'])
        setup = nodes['GRAPH-AGENT-LAUNCH']

        def request(node, workstream, source=value):
            projection = {'claim': {'reservation_id': self.reservation, 'request_sha256': 'a' * 64,
                'selection': {'node': node['id'], 'graph_sha256': graph.digest(source), 'workstream': workstream,
                              'source_binding': 'b' * 64,
                              'integration_handoff': {'id': 'synthetic-handoff', 'seq': 0, 'head_sha': 'c' * 64}}},
                'write_paths': list(node['payload']['write_paths'])}
            with patch.object(graph, 'build', return_value=source):
                return bridge._transport_request(projection, {'dirty_paths': []}, self.dispatch, 'synthetic-owner')
        built = request(product, 'product')
        ac_map = product['payload']['ac_map']
        self.assertEqual(built['acceptance_count'], len(ac_map))
        self.assertEqual(built['acceptance'], '; '.join(
            item['acceptance_id'] + ': ' + item['verification']['anchor'] for item in ac_map))
        self.assertNotIn('\n', built['acceptance'])
        self.assertEqual((built['task'], built['task_kind']), (product['id'], 'product'))
        # Setup requests keep their reviewed acceptance anchor and count.
        engineering = request(setup, 'graph')
        self.assertEqual(engineering['acceptance'], setup['payload']['trace']['acceptance']['anchor'])
        self.assertEqual((engineering['acceptance_count'], engineering['task_kind']), (1, 'engineering'))
        # A setup task with several reviewed acceptance ids counts each of them; anything but a
        # nonempty list of ids (absent, empty, a bare string) counts as one.
        for ids, count in ((['AC-1', 'AC-2'], 2), (['AC-1'], 1), ([], 1), ('AC-1', 1), (None, 1)):
            altered = copy.deepcopy(value)
            next(n for n in altered['nodes'] if n['id'] == setup['id'])['payload']['acceptance_ids'] = ids
            counted = request(setup, 'graph', altered)
            with self.subTest(acceptance_ids=ids):
                self.assertEqual((counted['acceptance_count'], counted['acceptance']),
                                 (count, setup['payload']['trace']['acceptance']['anchor']))
        # Only a typed product declaration takes its acceptance from the per-AC case map.
        altered = copy.deepcopy(value)
        next(n for n in altered['nodes'] if n['id'] == setup['id'])['payload']['ac_map'] = copy.deepcopy(ac_map)
        kept = request(setup, 'graph', altered)
        self.assertEqual((kept['acceptance_count'], kept['acceptance']),
                         (1, setup['payload']['trace']['acceptance']['anchor']))

    def test_absent_transport_observer_is_read_only(self):
        missing = self.directory / 'absent'
        self.assertEqual(bridge.transport_control_snapshot(missing), [])
        self.assertFalse(missing.exists())
        self.assertEqual(bridge.transport_status(missing, self.reservation)['state'], 'NO_TRANSPORT_RECORD')
        self.assertFalse(missing.exists())

    def test_namespace_keeps_global_runtime_manifest_and_reservation_control_separate(self):
        self.index()
        with bridge._transport_session(self.directory, self.reservation):
            ledger = bridge._private_file(self.directory, bridge.LEDGER)
            manifest = bridge._private_file(self.directory, 'graph-ge-runtime-reviewed-104accacf0c4.json')
            self.assertEqual(ledger.name, 'ge-transport-' + self.dispatch + '-' + bridge.LEDGER)
            self.assertEqual(manifest.name, 'graph-ge-runtime-reviewed-104accacf0c4.json')
            with self.assertRaisesRegex(graph.GraphError, 'escaped'):
                bridge._private_file(self.directory / 'other', bridge.LEDGER)
        self.assertEqual(bridge._private_file(self.directory, bridge.LEDGER).name, bridge.LEDGER)

    def test_namespace_rejects_altered_generation_or_alias(self):
        self.index()
        index = bridge._read(self.directory, bridge._transport_index(self.reservation))
        for key, value in [('generation', 2), ('reservation_id', str(uuid.uuid4())), ('dispatch_uuid', '../escape')]:
            bridge._write(self.directory, bridge._transport_index(self.reservation), {**index, key: value})
            with self.subTest(key=key), self.assertRaises(graph.GraphError):
                with bridge._transport_session(self.directory, self.reservation):
                    self.fail('malformed index admitted')

    def test_observer_binds_actual_ledger_bytes_without_opening_runtime(self):
        self.index()
        with bridge._transport_session(self.directory, self.reservation):
            bridge._write(self.directory, bridge.LEDGER, {'state': 'PREPARATION_INTENT'})
        before = bridge.transport_control_snapshot(self.directory)
        with bridge._transport_session(self.directory, self.reservation):
            bridge._write(self.directory, bridge.LEDGER, {'state': 'LAUNCH_REVIEW_REQUIRED'})
        with bridge._transport_session(self.directory, self.reservation):
            after = bridge.transport_control_snapshot(self.directory)
            self.assertEqual(bridge.TRANSPORT_CONTEXT.get()['dispatch_uuid'], self.dispatch)
        self.assertEqual(before[0]['index_sha256'], after[0]['index_sha256'])
        self.assertNotEqual(before[0]['ledger_sha256'], after[0]['ledger_sha256'])

    def test_partial_preparation_never_becomes_a_fresh_dispatch(self):
        self.index()
        with bridge._transport_session(self.directory, self.reservation):
            bridge._write(self.directory, bridge.LEDGER, {'state': 'PREPARATION_INTENT'})
        state = bridge.transport_status(self.directory, self.reservation)
        self.assertEqual(state['state'], 'RECONCILE_REQUIRED')
        self.assertIs(state['automatic_retry'], False)

    def test_transport_mutation_uses_only_reservation_control_lease(self):
        self.index()
        with bridge._transport_session(self.directory, self.reservation), patch.object(runtime, 'lease', return_value=nullcontext()) as lease:
            with bridge._bridge_lease(self.directory):
                pass
        lease.assert_called_once_with(self.directory, reservation_operation=True)

    def test_bound_artifact_rejects_raw_byte_drift_even_equal_json(self):
        value = {'bound': True}
        digest = bridge._write(self.directory, 'proof.json', value)
        self.assertEqual(bridge._transport_bound(self.directory, 'proof.json', digest), value)
        (self.directory / 'proof.json').write_text('{ "bound" : true }')
        with self.assertRaisesRegex(graph.GraphError, 'changed'):
            bridge._transport_bound(self.directory, 'proof.json', digest)

    def test_legacy_fresh_dispatch_is_refused_before_runtime_or_scope(self):
        with patch.object(bridge, '_reviewed_engine') as engine, patch.object(bridge, '_selected') as selected:
            message = 'requires the reservation transport; legacy dev-GE launch and run stay retired'
            with self.assertRaisesRegex(graph.GraphError, message):
                bridge.launch(None, None, None, None, None, None, None, None, None, None)
            with self.assertRaisesRegex(graph.GraphError, message):
                bridge.run(None, None, None, None, None, None)
        engine.assert_not_called(); selected.assert_not_called()

    def test_104_capability_refuses_even_explicit_nulls(self):
        engine = {'identity': {'ge_revision': '104accacf0c4389699bfab3f32140095e13654fa'},
                  'transport_dual_runtime': {'policy': {'decisionTimeoutSeconds': None}}}
        with self.assertRaisesRegex(graph.GraphError, 'completion-driven'):
            bridge._transport_verification_capability(engine, {'policy': {'verificationTimeoutSeconds': None}})

    def test_future_capability_requires_both_explicit_null_fields(self):
        # Synthetic reviewed revision exercises shape only; it is not a source pin.
        engine = {'identity': {'ge_revision': 'test-reviewed'}, 'transport_dual_runtime': {'policy': {'decisionTimeoutSeconds': None}}}
        with patch.object(bridge, 'COMPLETION_DRIVEN_REVISIONS', frozenset({'test-reviewed'})):
            bridge._transport_verification_capability(engine, {'policy': {'verificationTimeoutSeconds': None}})
            for policy in ({}, {'verificationTimeoutSeconds': 3600}, {'verificationTimeoutSeconds': False}):
                with self.subTest(policy=policy), self.assertRaises(graph.GraphError):
                    bridge._transport_verification_capability(engine, {'policy': policy})
            for decision in ({}, {'decisionTimeoutSeconds': 10}, {'decisionTimeoutSeconds': False}):
                with self.subTest(decision=decision), self.assertRaises(graph.GraphError):
                    bridge._transport_verification_capability({**engine, 'transport_dual_runtime': {'policy': decision}},
                                                              {'policy': {'verificationTimeoutSeconds': None}})

    def test_unsupported_launch_cannot_consult_or_plan(self):
        ledger = {'state': 'REVIEWED'}
        engine = {'identity': {'ge_revision': '104accacf0c4389699bfab3f32140095e13654fa'},
                  'transport_derived_config': {'policy': {}}}
        with (patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_transport_takeover', return_value=(ledger, {}, {})),
              patch.object(bridge, '_transport_current', return_value=engine),
              patch.object(bridge, '_transport_service_status') as service,
              patch.object(bridge, '_invoke') as invoke):
            with self.assertRaisesRegex(graph.GraphError, 'completion-driven'):
                bridge.transport_launch(self.directory, 'owner', self.reservation)
        service.assert_not_called(); invoke.assert_not_called()

    def test_dual_request_excludes_source_paths_private_acceptance_and_brief(self):
        ledger, subject, engine, request, result = self.dual_fixture()
        ledger['request'].update(acceptance='PRIVATE ACCEPTANCE', worker_brief_sha256='f' * 64)
        value = bridge._transport_dual_request(ledger, subject, engine)
        raw = json.dumps(value)
        self.assertNotIn('scripts/masterpiece/graph_agent_execution.py', raw)
        self.assertNotIn('PRIVATE ACCEPTANCE', raw)
        self.assertNotIn('f' * 64, raw)
        self.assertEqual(value['state'], {**value['cloud_state'], 'outcomeHistory': None})
        self.assertEqual(value['binding']['sourceSha256'], subject['selection']['source_binding'])
        self.assertEqual(value['approved_envelope_sha256'], ledger['envelope_sha256'])

    def test_exact_dual_result_requires_two_calls_and_six_records(self):
        ledger, subject, engine, request, result = self.dual_fixture()
        self.assertIs(bridge._transport_dual_result(result, request, ledger), result)
        for mutation in (lambda v: v['observations'].pop('jev'),
                         lambda v: v['observations']['jev']['records'].pop(),
                         lambda v: v['observations']['jev'].update(callId='laya-call'),
                         lambda v: v['observations']['jev']['records'][0].update(id='laya-dispatch')):
            changed = json.loads(json.dumps(result)); mutation(changed)
            with self.subTest(changed=changed), self.assertRaises(graph.GraphError):
                bridge._transport_dual_result(changed, request, ledger)

    def test_dual_terminal_binds_generation_subject_envelope_and_no_authority(self):
        ledger, subject, engine, request, result = self.dual_fixture()
        for key, value in [('generation', 2), ('subject_sha256', '0' * 64), ('approved_envelope_sha256', '0' * 64),
                           ('profiles_sha256', '0' * 64), ('implementation_authority', True), ('unreviewed', True)]:
            with self.subTest(key=key), self.assertRaises(graph.GraphError):
                bridge._transport_dual_result({**result, key: value}, request, ledger)

    def test_provider_pause_blocks_even_structurally_valid_terminal_result(self):
        ledger, subject, engine, request, result = self.dual_fixture()
        result['observations']['jev']['choices']['dispatch'] = 'pause'
        result['observations']['jev']['records'][0]['selected'] = 'pause'
        with self.assertRaisesRegex(graph.GraphError, 'advised pause'):
            bridge._transport_dual_result(result, request, ledger)

    def test_service_replay_compares_exact_reviewed_receipt_and_process(self):
        binding = {'directory': str(self.directory), 'receipt_sha256': 'a' * 64,
            'producer_path': str(bridge.LAYA_SERVICE_PRODUCER), 'producer_sha256': bridge.LAYA_SERVICE_PRODUCER_SHA256,
            'process': {'pid': 123, 'uid': 501, 'started': 'start', 'host': 'test'}, 'model_identity_sha256': 'b' * 64}
        result = {'state': 'CURRENT', 'receipt_path': str(self.directory / 'READY.json'),
                  'receipt_sha256': 'a' * 64, 'process': binding['process'], 'model_identity_sha256': 'b' * 64}
        with (patch.object(bridge, '_transport_private_bytes', return_value=b'{}'),
              patch.object(bridge, '_hash_file', return_value=bridge.DUAL_PYTHON_SHA256),
              patch.object(Path, 'resolve', lambda value, **kw: value),
              patch.object(bridge.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout=json.dumps(result).encode(), stderr=b'')) as process):
            self.assertEqual(bridge._transport_service_status(binding), result)
            self.assertEqual(process.call_args.args[0][-2:], ['status', str(self.directory)])
            self.assertNotIn('HOME', process.call_args.kwargs['env'])
            for key, value in [('receipt_sha256', 'c' * 64), ('process', {**result['process'], 'started': 'other'})]:
                process.return_value.stdout = json.dumps({**result, key: value}).encode()
                with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'reviewed receipt'):
                    bridge._transport_service_status(binding)

    def test_ge_command_uses_fixed_reviewed_runtime_and_seed_only(self):
        engine = {'identity': {'node': {'path': '/fixed/node'}}, 'ge_root': Path('/fixed/ge'),
            'transport_seed': {'root': '/private/transport/seed'}, 'transport_subject': {'launcher_sha256': 'a' * 64}}
        with patch.object(bridge, '_hash_file', return_value='a' * 64):
            command = bridge._transport_command(engine, ['run', RUN_ID], 'run')
            self.assertEqual(command, ['/fixed/node', '/fixed/ge/packages/engine/dist/cli.js', '-C', '/private/transport/seed', 'run', RUN_ID])
            for args in (['plan-approve', PLAN_ID, '--yes'], ['status'], ['publish', RUN_ID]):
                with self.subTest(args=args), self.assertRaises(graph.GraphError):
                    bridge._transport_command(engine, args, args[0])
        with patch.object(bridge, '_hash_file', return_value='b' * 64), self.assertRaisesRegex(graph.GraphError, 'adapter changed'):
            bridge._transport_command(engine, ['run', RUN_ID], 'run')

    def test_regular_transport_environment_has_no_decision_secrets_or_git_config(self):
        engine = {'data_dir': self.directory, 'transport_seed': {'root': '/private/seed'}}
        with patch.dict(os.environ, {'GRAPH_LAYA_TOKEN': 'NEVER', 'TYPESAFE_API_KEY': 'NEVER', 'NODE_OPTIONS': 'NEVER', 'GIT_CONFIG_GLOBAL': '/foreign'}, clear=False):
            environment = bridge._ge_environment(engine)
        self.assertNotIn('GRAPH_LAYA_TOKEN', environment); self.assertNotIn('TYPESAFE_API_KEY', environment)
        self.assertNotIn('NODE_OPTIONS', environment)
        self.assertEqual(environment['GIT_CONFIG_GLOBAL'], '/dev/null')
        self.assertEqual(environment['GIT_CONFIG_NOSYSTEM'], '1')

    def test_dual_command_refuses_path_substitution_and_arbitrary_argv(self):
        self.index()
        with bridge._transport_session(self.directory, self.reservation):
            engine = {'transport_subject': {'launcher_sha256': 'a' * 64}, 'transport_seed': {},
                'transport_directory': self.directory, 'dual_request_sha256': 'b' * 64,
                'dual_attempt_directory': str(self.directory / 'attempt')}
            expected = ['consult', str(bridge._private_file(self.directory, 'graph-ge-dual-request.json')), 'b' * 64,
                str(bridge.DUAL_RUNTIME_DIRECTORY / 'dual-runtime-manifest.json'), bridge.DUAL_MANIFEST_SHA256, str(self.directory / 'attempt')]
            with patch.object(bridge, '_hash_file', return_value='a' * 64), patch.object(bridge, '_transport_dual_runtime'):
                command = bridge._transport_command(engine, expected, 'dual-consult')
                self.assertEqual(command[:2], [str(bridge.DUAL_PYTHON), str(bridge.DUAL_RUNTIME_DIRECTORY / 'launch-dual.py')])
                for index in (1, 2, 3, 4, 5):
                    changed = list(expected); changed[index] = 'foreign'
                    with self.subTest(index=index), self.assertRaises(graph.GraphError):
                        bridge._transport_command(engine, changed, 'dual-consult')

    def test_transport_prepare_refuses_supplied_laya_service_before_any_effect(self):
        for service in ({'service_directory': self.directory}, {'service_receipt_sha256': 'a' * 64}):
            with (self.subTest(service=sorted(service)), patch.object(runtime, 'lease') as lease,
                  patch.object(bridge.transport, 'capture_projection') as projection,
                  self.assertRaisesRegex(graph.GraphError, 'no Laya/Jev consultation')):
                bridge.transport_prepare(self.directory, 'owner', 'reviewer', self.reservation, 'a' * 64,
                    ['src/a.py'], ['src/a.py'], [], None, None, None, None, None, None, **service)
            lease.assert_not_called(); projection.assert_not_called()
        self.assertEqual(list(self.directory.iterdir()), [])

    def prepare_seam(self):
        """Every boundary of transport_prepare is an explicit double: no GE, Git, provider or service runs."""
        from contextlib import ExitStack
        stack = ExitStack(); self.addCleanup(stack.close)
        self.history = {'kind': 'reviewed-local-history-fixture'}
        self.retained = {}; self.written = []
        projection = {'omitted': [], 'verification_inputs': ['scripts/masterpiece/test_fixture.py'],
                      'write_paths': ['src/a.py']}
        seed = {'kind': 'GE_SOURCE_SEED_V1', 'project_id': 'bp-fixture', 'projection': projection}
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'decision_profile_sha256': bridge.DUAL_PROFILE_BINDING_SHA256}
        request = {'task': 'GRAPH-AGENT', 'owner': 'owner', 'handoff': 'h', 'seq': 0, 'handoff_head': 'x',
                   'graph_sha256': 'g', 'source_sha256': 's', 'workspace_sha256': 'w', 'paths': ['src/a.py'],
                   'acceptance': 'approved anchor'}
        launch = {'worker': {**PROFILE, 'kind': 'claude'}, 'verification': {'required_check_ids': None}, 'tester': None}
        engine = {'identity': {'ge_revision': 'a' * 40}, 'data_dir': Path('/private/ge-data'),
                  'reviewed_manifest_sha256': 'e' * 64}
        def retain(directory, name, value):
            self.retained[name] = copy.deepcopy(value)
            return hashlib.sha256(bridge._json_bytes(value)).hexdigest()
        doubles = {
            '_private_file': self.directory / 'absent', '_config': {'projectId': 'bp'},
            '_transport_task_project': (None, {'effective': True}, None), '_reviewed_engine': engine,
            '_launch_review_context': launch, '_learning_history': self.history,
            '_learning_worker_instruction': 'bounded instruction', '_instruction_file': 'instruction',
            '_transport_session': nullcontext(self.directory), '_transport_request': request,
            '_refuse_unexportable_paths': None, '_require_tester_scope': None,
            '_transport_providers': 'b' * 64, '_hash_file': 'a' * 64,
            # The scope digest indexes launch-review pins that the transport request does not carry before
            # its review. It is outside the D5 change, so it is doubled here and not asserted.
            '_scope_sha256': 'd' * 64}
        for name, value in doubles.items():
            stack.enter_context(patch.object(bridge, name, return_value=copy.deepcopy(value)))
        stack.enter_context(patch.object(bridge, '_write', side_effect=lambda d, name, value: self.written.append((name, copy.deepcopy(value)))))
        stack.enter_context(patch.object(bridge, '_retain_exact', side_effect=retain))
        stack.enter_context(patch.object(runtime, 'lease', return_value=nullcontext()))
        stack.enter_context(patch.object(runtime, 'process_birth', return_value='birth'))
        stack.enter_context(patch.object(bridge.transport, 'capture_projection', return_value=projection))
        stack.enter_context(patch.object(bridge.transport, 'create_seed', return_value=seed))
        stack.enter_context(patch.object(bridge.transport, '_accepted', return_value=(None, {'dirty_paths': []})))
        stack.enter_context(patch.object(bridge.transport, 'source_subject', return_value=subject))
        stack.enter_context(patch.object(bridge.transport, 'replay_projection'))
        forbidden = ('_transport_dual_runtime', '_transport_service_profile', '_transport_service_status',
                     '_transport_dual_request', '_transport_dual_replay', '_decision_export')
        for name in forbidden:
            stack.enter_context(patch.object(bridge, name, side_effect=AssertionError(name + ' must not run')))
        return projection, subject

    def prepare(self):
        return bridge.transport_prepare(self.directory, 'owner', 'reviewer', self.reservation, 'a' * 64,
            ['src/a.py'], ['src/a.py'], ['scripts/masterpiece/test_fixture.py'], 'instruction-path', '/launcher', 'b' * 64,
            '/manifest', '/data', '/ge')

    def test_prepare_binds_reviewed_history_and_plans_no_consultation(self):
        projection, subject = self.prepare_seam()
        with patch.object(bridge, '_transport_review_context', wraps=bridge._transport_review_context) as review_context:
            result = self.prepare()
        self.assertEqual(result['state'], 'LAUNCH_REVIEW_REQUIRED')
        bound = inspect.signature(bridge._transport_review_context).bind(*review_context.call_args.args,
                                                                         **review_context.call_args.kwargs)
        bound.apply_defaults()
        self.assertEqual((bound.arguments['subject'], bound.arguments['projection'], bound.arguments['history']),
                         (subject, projection, self.history))
        ledger = next(value for name, value in reversed(self.written) if name == bridge.LEDGER)
        self.assertEqual(ledger['state'], 'LAUNCH_REVIEW_REQUIRED')
        context = ledger['launch_review_context']
        self.assertIsNone(context['consult']); self.assertEqual(context['local_outcome_history'], self.history)
        self.assertEqual(bridge._transport_history(context), self.history)
        self.assertEqual(context['reservation_transport']['subject'], subject)
        self.assertFalse([key for key in ledger if key.startswith('dual_')])
        review = self.retained[bridge.LAUNCH_REVIEW_REQUEST]
        self.assertEqual((review['runtime']['consult'], review['runtime']['local_outcome_history']), (None, self.history))
        self.assertIn('decision_consult', review['exclusions'])
        self.assertEqual(review['worker_brief_sha256'], ledger['request']['worker_brief_sha256'])

    def test_fresh_review_context_binds_history_and_shows_no_consultation(self):
        projection = {'omitted': [], 'verification_inputs': ['scripts/masterpiece/test_fixture.py']}
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'decision_profile_sha256': bridge.DUAL_PROFILE_BINDING_SHA256}
        history = {'kind': 'reviewed-local-history-fixture'}
        context = bridge._transport_review_context({'worker': PROFILE}, subject, projection, history)
        self.assertIsNone(context['consult']); self.assertEqual(context['local_outcome_history'], history)
        self.assertEqual(bridge._transport_history(context), history)
        self.assertEqual(bridge._transport_history({'consult': {'local_outcome_history': history}}), history)
        request = {'task': 'GRAPH-AGENT', 'owner': 'owner', 'handoff': 'h', 'seq': 0, 'handoff_head': 'x',
                   'graph_sha256': 'g', 'source_sha256': 's', 'workspace_sha256': 'w', 'paths': [], 'worker_brief_sha256': 'b'}
        review = bridge._launch_review_request(request, context, 'reviewer', str(uuid.uuid4()))
        self.assertIn('decision_consult', review['exclusions'])
        retired = bridge._launch_review_request(request, {**context, 'consult': {'required': ['laya', 'jev']}},
                                                'reviewer', review['id'])
        self.assertNotIn('decision_consult', retired['exclusions'])

    def test_retired_consultation_transport_cannot_progress_fresh_stages(self):
        ledger = {'launch_review_context': {'consult': {'required': ['laya', 'jev']}}, 'request': {}, 'engine_arguments': {}}
        with (patch.object(bridge, '_config', side_effect=AssertionError('refused before any runtime read')),
              self.assertRaisesRegex(graph.GraphError, 'retired mandatory')):
            bridge._transport_current(self.directory, ledger, {}, {})

    def test_capability_without_decision_runtime_checks_only_verification(self):
        with patch.object(bridge, 'COMPLETION_DRIVEN_REVISIONS', frozenset({'test-reviewed'})):
            for engine in ({'identity': {'ge_revision': 'test-reviewed'}},
                           {'identity': {'ge_revision': 'test-reviewed'}, 'transport_dual_runtime': None}):
                bridge._transport_verification_capability(engine, {'policy': {'verificationTimeoutSeconds': None}})
                for policy in ({}, {'verificationTimeoutSeconds': 3600}, {'verificationTimeoutSeconds': False}):
                    with self.subTest(policy=policy), self.assertRaises(graph.GraphError):
                        bridge._transport_verification_capability(engine, {'policy': policy})
        with self.assertRaisesRegex(graph.GraphError, 'completion-driven'):
            bridge._transport_verification_capability({'identity': {'ge_revision': '104accacf0c4389699bfab3f32140095e13654fa'}},
                                                      {'policy': {'verificationTimeoutSeconds': None}})

    def test_launch_plans_with_no_consultation_stage_or_provider_runtime(self):
        request = {'owner': 'owner', 'task': 'GRAPH-AGENT', 'title': 'Exact managed task', 'paths': ['src/a.py'],
                   'acceptance': 'approved anchor', 'worker_brief_sha256': 'a' * 64}
        ledger = {'state': 'REVIEWED', 'request': request, 'envelope_sha256': 'b' * 64, 'process': None,
                  'process_history': [], 'launch_review_context': {'worker': PROFILE, 'tester': None,
                  'verification': {'required_check_ids': None}, 'consult': None, 'local_outcome_history': None}}
        engine = {'transport_derived_config': {'policy': {}}, 'identity': {'node': {'path': '/fixed/node'}},
                  'ge_root': Path('/fixed/ge')}
        stages = []
        def invoke(directory, value, runtime_engine, args, **kwargs):
            stages.append(kwargs.get('label', args[0]))
            return {'id': PLAN_ID} if args[0] == 'plan' else {}
        forbidden = {name: AssertionError(name + ' must not run') for name in (
            '_transport_dual_runtime', '_transport_service_status',
            '_transport_dual_request', '_transport_dual_replay', '_transport_dual_status')}
        with (patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_transport_takeover', return_value=(ledger, {'root': '/private/seed'}, {})),
              patch.object(bridge, '_transport_current', return_value=engine) as current,
              patch.object(bridge, '_transport_verification_capability') as capability,
              patch.object(bridge, '_worker_brief', return_value='bounded instruction'),
              patch.object(bridge, '_implementation_step', return_value={}),
              patch.object(bridge, '_retain_exact', return_value='c' * 64),
              patch.object(bridge, '_checkpoint'), patch.object(bridge, 'validate_plan'),
              patch.object(bridge, '_plan_id', return_value=PLAN_ID),
              patch.object(bridge, '_plan_text', return_value=(b'{"planSha256":"' + b'd' * 64 + b'"}', 'e' * 64)),
              patch.object(bridge, '_ge_environment', return_value={}),
              patch.object(bridge, '_invoke', side_effect=invoke)):
            for name, error in forbidden.items():
                self.enterContext(patch.object(bridge, name, side_effect=error))
            result = bridge.transport_launch(self.directory, 'owner', self.reservation)
        self.assertEqual(stages, ['plan', 'plan-approve'])
        self.assertEqual(result['state'], 'OWNER_APPROVAL_REQUIRED'); capability.assert_called_once()
        self.assertGreaterEqual(current.call_count, 2)
        self.assertFalse([key for key in ledger if key.startswith('dual_')])

    def test_current_replay_of_a_fresh_transport_reads_no_decision_runtime_or_service(self):
        identity = {'ge_revision': 'synthetic-reviewed'}
        projection = {'omitted': [], 'verification_inputs': []}
        seed = {'kind': 'GE_SOURCE_SEED_V1', 'root': '/private/seed', 'project_id': 'bp-fixture', 'projection': projection}
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'runtime_identity_sha256': graph.digest(identity),
                   'launcher_sha256': 'a' * 64, 'providers_sha256': 'b' * 64,
                   'config_sha256': hashlib.sha256(b'{}').hexdigest()}
        launch = {'worker': PROFILE, 'verification': {'required_check_ids': None}}
        request = {'owner': 'owner', 'task': 'GRAPH-AGENT', 'worker_brief_sha256': 'c' * 64}
        ledger = {'request': request, 'runtime_identity': identity, 'dispatch_uuid': self.dispatch,
                  'reservation_id': self.reservation, 'request_sha256': 'd' * 64, 'run_id': None,
                  'engine_arguments': {key: '/synthetic' for key in ('launcher_path', 'launcher_sha256', 'data_dir', 'ge_root', 'manifest_path')},
                  'launch_review_context': bridge._transport_review_context(dict(launch), subject, projection, None)}
        forbidden = {name: AssertionError(name + ' must not run') for name in (
            '_transport_dual_runtime', '_transport_service_profile', '_transport_service_status')}
        doubles = {'_config': {'projectId': 'brightpath'}, '_reviewed_engine': {'identity': identity, 'data_dir': Path('/private/ge-data')},
                   '_hash_file': 'a' * 64, '_transport_providers': 'b' * 64, '_checked_config': {'projectId': 'bp-fixture'},
                   '_task_project_current_config': {'projectId': 'brightpath'}, '_launch_review_context': dict(launch),
                   '_learning_replay_history': None, '_learning_brief_history': None, '_transport_seed_replay': None,
                   '_transport_request': {key: value for key, value in request.items() if key != 'worker_brief_sha256'},
                   '_read': ledger}
        for name, value in doubles.items():
            self.enterContext(patch.object(bridge, name, return_value=copy.deepcopy(value)))
        for name, error in forbidden.items():
            self.enterContext(patch.object(bridge, name, side_effect=error))
        self.enterContext(patch.object(bridge.transport, '_regular', return_value=(b'{}', None)))
        self.enterContext(patch.object(bridge.transport, 'source_subject', return_value=copy.deepcopy(subject)))
        self.enterContext(patch.object(bridge.transport, '_accepted', return_value=(None, {'synthetic': 'baseline'})))
        self.enterContext(patch.object(bridge.transport, 'replay_projection'))
        engine = bridge._transport_current(self.directory, ledger, seed, subject)
        self.assertIsNone(engine['transport_dual_runtime'])
        self.assertIsNone(ledger['launch_review_context']['consult'])

    def test_takeover_cannot_replace_an_owned_live_controller(self):
        ledger = {'state': 'REVIEWED', 'process': None, 'controller': {'pid': os.getpid() + 100, 'birth': 'alive'}}
        with (patch.object(bridge, '_bridge_lease', return_value=nullcontext()),
              patch.object(bridge, '_transport_load', return_value=(ledger, {}, {})),
              patch.object(runtime, 'bridge_controller_alive', return_value=True),
              patch.object(bridge, '_write') as write,
              self.assertRaisesRegex(graph.GraphError, 'owned live controller')):
            bridge._transport_takeover(self.directory, 'owner', 'REVIEWED')
        write.assert_not_called()

    def test_unknown_process_reconciliation_does_not_infer_terminal_or_retry(self):
        ledger = {'process': {'stage': 'run', 'pid': None}, 'state': 'DISPATCH_INTENT'}
        with (patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_transport_load', return_value=(ledger, {}, {})),
              patch.object(bridge, '_invoke') as invoke):
            result = bridge.transport_reconcile(self.directory, 'owner', self.reservation)
        self.assertEqual(result['state'], 'RECONCILE_REQUIRED')
        self.assertIs(result['release_authority'], False); invoke.assert_not_called()

    def test_terminal_reconcile_refuses_tampered_registered_log(self):
        ledger = {'process': None, 'process_history': [{'stage': 'run', 'exit_code': 1,
            'stdout_sha256': 'a' * 64, 'stderr_sha256': 'b' * 64}], 'state': 'STAGE_FAILED'}
        (self.directory / 'graph-ge-run.stdout').write_bytes(b'altered')
        (self.directory / 'graph-ge-run.stdout').chmod(0o600)
        with (patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_transport_load', return_value=(ledger, {}, {})),
              patch.object(bridge.transport, 'replay_projection') as replay,
              self.assertRaisesRegex(graph.GraphError, 'log changed')):
            bridge.transport_reconcile(self.directory, 'owner', self.reservation)
        replay.assert_not_called()

    def run_seam(self):
        # Only orchestration boundaries are under test here. Primary authority,
        # stored GE receipt and future release capability are explicit doubles.
        from contextlib import ExitStack
        stack = ExitStack(); self.addCleanup(stack.close)
        request = {'owner': 'owner', 'task': 'GRAPH-AGENT', 'title': 'Exact managed task',
            'paths': ['src/a.py'], 'acceptance': 'approved anchor', 'worker_brief_sha256': 'a' * 64}
        ledger = {'state': 'PLANNED', 'run_id': None, 'plan_id': PLAN_ID, 'request': request,
            'launch_review_context': {'worker': PROFILE, 'verification': {}, 'tester': None},
            'process': None, 'process_history': []}
        seed = {'project_id': 'project-123', 'root': str(self.directory / 'seed')}
        engine = {'transport_derived_config': {}, 'data_dir': self.directory}
        for name, value in [('_transport_session', nullcontext(self.directory)),
            ('_transport_takeover', (ledger, seed, {})), ('_transport_current', engine),
            ('_transport_verification_capability', None), ('_transport_dual_replay', None),
            ('_ledger_plan', {}), ('_worker_brief', 'bounded instruction'), ('_retained_steps', {}),
            ('validate_plan', None), ('_checkpoint', None), ('_plan_approval_status', None),
            ('_assert_approval_used', None), ('validate_run_receipt', None), ('_assert_reviewed_worker', None)]:
            stack.enter_context(patch.object(bridge, name, return_value=value))
        run = {'id': RUN_ID, 'workspace': str(self.directory / 'projects' / 'project-123' / 'workspaces' / RUN_ID)}
        def invoke(directory, value, runtime_engine, args, **kwargs):
            if args[0] == 'run': return run
            if args[0] == 'run-receipt': return {'events': []}
            if args[0] == 'workspace-fingerprint': return {'workspace': run['workspace'], 'snapshotHash': 'f' * 64}
            return {}
        calls = stack.enter_context(patch.object(bridge, '_invoke', side_effect=invoke))
        capture = stack.enter_context(patch.object(bridge.transport, 'capture_capsule'))
        return stack, ledger, calls, capture

    def test_run_refuses_missing_actual_owner_record_before_managed_command(self):
        stack, ledger, invoke, capture = self.run_seam()
        with self.assertRaisesRegex(graph.GraphError, 'no owner approval'):
            bridge.transport_run(self.directory, 'owner', self.reservation)
        invoke.assert_not_called(); capture.assert_not_called()

    def test_run_identity_refusal_precedes_any_candidate_capture(self):
        stack, ledger, invoke, capture = self.run_seam()
        stack.enter_context(patch.object(bridge, '_owner_record', return_value={'ge_plan_sha256': 'b' * 64}))
        identity = stack.enter_context(patch.object(bridge, '_assert_worker_identities', side_effect=graph.GraphError('worker identity refused')))
        with self.assertRaisesRegex(graph.GraphError, 'worker identity refused'):
            bridge.transport_run(self.directory, 'owner', self.reservation)
        identity.assert_called_once(); capture.assert_not_called()
        self.assertEqual([c.args[3][0] for c in invoke.call_args_list], ['plan-status', 'run', 'run-receipt'])

    def test_verified_workspace_hash_mismatch_refuses_candidate_capture(self):
        stack, ledger, invoke, capture = self.run_seam()
        stack.enter_context(patch.object(bridge, '_owner_record', return_value={'ge_plan_sha256': 'b' * 64}))
        stack.enter_context(patch.object(bridge, '_assert_worker_identities'))
        stack.enter_context(patch.object(bridge, '_verified_snapshot_hash', return_value='e' * 64))
        with self.assertRaisesRegex(graph.GraphError, 'verified snapshot'):
            bridge.transport_run(self.directory, 'owner', self.reservation)
        capture.assert_not_called()
        self.assertEqual([c.args[3][0] for c in invoke.call_args_list], ['plan-status', 'run', 'run-receipt', 'workspace-fingerprint'])

    def test_owner_approval_and_run_never_replay_a_consultation(self):
        stack, ledger, invoke, capture = self.run_seam()
        stack.enter_context(patch.object(bridge, '_transport_dual_replay', side_effect=AssertionError('no consultation replay')))
        with self.assertRaisesRegex(graph.GraphError, 'no owner approval'):
            bridge.transport_run(self.directory, 'owner', self.reservation)
        stack.enter_context(patch.object(bridge, '_plan_text', side_effect=graph.GraphError('reached owner plan display')))
        with self.assertRaisesRegex(graph.GraphError, 'reached owner plan display'):
            bridge.transport_owner_approve(self.directory, 'owner', self.reservation)
        invoke.assert_not_called(); capture.assert_not_called()

    def test_run_retains_a_candidate_that_binds_no_advice_and_replays_no_consultation(self):
        # Owner D5: the run stage never consults, so the candidate it retains binds an absent
        # advice digest whatever the ledger carries, and no consultation is replayed after capture.
        for smuggled in (False, True):
            with self.subTest(stray_dual_result=smuggled):
                stack, ledger, invoke, capture = self.run_seam()
                ledger.update(envelope_sha256='b' * 64, owner_approval_sha256='c' * 64)
                if smuggled:
                    ledger['dual_result_sha256'] = 'f' * 64  # A stray key on a fresh ledger.
                capture.return_value = {'kind': 'GE_RESERVATION_UNREVIEWED_BYTES_V1', 'workspace_sha256': 'a' * 64,
                                        'capsule': {'changes': []}}
                retained = {}
                def retain(directory, name, value):
                    retained[name] = copy.deepcopy(value)
                    return hashlib.sha256(bridge._json_bytes(value)).hexdigest()
                for name, value in [('_owner_record', {'ge_plan_sha256': 'b' * 64}), ('_assert_worker_identities', None),
                                    ('_verified_snapshot_hash', 'f' * 64), ('_bridge_lease', nullcontext()),
                                    ('_write', None), ('_private_file', self.directory / 'graph-ge-candidate.json')]:
                    stack.enter_context(patch.object(bridge, name, return_value=value))
                stack.enter_context(patch.object(bridge, '_retain_exact', side_effect=retain))
                stack.enter_context(patch.object(bridge, '_transport_dual_replay',
                                                 side_effect=AssertionError('no consultation replay')))
                result = bridge.transport_run(self.directory, 'owner', self.reservation)
                self.assertEqual(result['state'], 'CANDIDATE_REVIEW_REQUIRED')
                candidate = retained['graph-ge-candidate.json']
                self.assertIsNone(candidate['dual_result_sha256'])
                self.assertIs(candidate['ge_receipt_authenticated'], True)
                self.assertEqual(candidate['owner_approval_sha256'], 'c' * 64)
                self.assertEqual([call.args[3][0] for call in invoke.call_args_list],
                                 ['plan-status', 'run', 'run-receipt', 'workspace-fingerprint', 'workspace-fingerprint'])

    def test_prepare_cli_requires_exact_pins_but_no_service_inputs(self):
        identity = [('--owner', 'owner'), ('--reservation', self.reservation)]
        pins = [('--reviewer', 'reviewer'), ('--reservation-request-sha256', 'a' * 64), ('--path', 'src/a.py'),
                ('--source-path', 'src/a.py'), ('--verification-input', 'scripts/masterpiece/test_fixture.py'),
                ('--worker-instruction-file', '/synthetic-instruction'), ('--launcher', '/synthetic-launcher'),
                ('--launcher-sha256', 'b' * 64), ('--reviewed-manifest', '/synthetic-manifest'),
                ('--ge-data-dir', '/synthetic-data'), ('--ge-root', '/synthetic-root')]
        def run(*pairs):
            argv = ['transport-prepare', '--evidence-dir', str(self.directory), *(part for pair in pairs for part in pair)]
            with redirect_stdout(io.StringIO()) as printed:
                return bridge.main(argv), printed.getvalue()
        with patch.object(bridge, 'transport_prepare', return_value={'state': 'LAUNCH_REVIEW_REQUIRED'}) as prepare:
            code, _ = run(*identity, *pins)
            self.assertEqual(code, 0)  # Neither Laya service argument is required.
            self.assertEqual((prepare.call_args.kwargs['service_directory'], prepare.call_args.kwargs['service_receipt_sha256']),
                             (None, None))
            for missing in pins:  # Every exact source, check and runtime pin is still required.
                with self.subTest(missing=missing[0]):
                    code, printed = run(*identity, *(pin for pin in pins if pin != missing))
                    self.assertEqual(code, 1)
                    self.assertIn('transport preparation requires exact sources, checks and runtime pins', printed)
            prepare.assert_called_once()
        # A supplied service input reaches the refusing transport; it is never silently dropped.
        with patch.object(runtime, 'lease') as lease:
            code, printed = run(*identity, *pins, ('--laya-service-directory', str(self.directory)))
        self.assertEqual(code, 1); self.assertIn('no Laya/Jev consultation', printed)
        lease.assert_not_called()

    def test_service_receipt_endpoint_port_and_model_match_pinned_profile(self):
        binding = {'directory': str(self.directory), 'receipt_sha256': 'a' * 64, 'model_identity_sha256': 'b' * 64}
        dual = {'binding': {'model_identity_sha256': 'b' * 64}, 'profiles': [
            {'id': 'laya', 'endpoint': 'http://127.0.0.1:7338/v1/decide'}, {'id': 'jev'}]}
        receipt = {'endpoint': 'http://127.0.0.1:7338/v1/decide', 'ready': {'port': 7338}, 'model_identity_sha256': 'b' * 64}
        with patch.object(bridge, '_transport_private_bytes', return_value=json.dumps(receipt).encode()) as read:
            self.assertEqual(bridge._transport_service_profile(binding, dual), receipt['endpoint'])
            for changed in [dict(receipt, endpoint='http://127.0.0.1:7337/v1/decide'),
                            dict(receipt, ready={'port': 7337}), dict(receipt, model_identity_sha256='c' * 64)]:
                read.return_value = json.dumps(changed).encode()
                with self.subTest(changed=changed), self.assertRaisesRegex(graph.GraphError, 'endpoint/port/model'):
                    bridge._transport_service_profile(binding, dual)

    def test_dual_status_is_fixed_read_only_and_replays_runtime_after_refusal(self):
        ledger = {'dual_request_sha256': 'a' * 64, 'dual_attempt_directory': str(self.directory / 'attempt')}
        engine = {'transport_subject': {'launcher_sha256': 'b' * 64}, 'transport_seed': {}}
        terminal = {'kind': 'synthetic-terminal-for-status-orchestration'}
        with (patch.object(bridge, '_assert_reviewed_engine') as identity,
              patch.object(bridge, '_transport_dual_runtime'),
              patch.object(bridge, '_hash_file', return_value='b' * 64),
              patch.object(bridge.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout=json.dumps(terminal).encode(), stderr=b'')) as child):
            self.assertEqual(bridge._transport_dual_status(ledger, engine), terminal)
            self.assertEqual(child.call_args.args[0], [str(bridge.DUAL_PYTHON), '-B',
                str(bridge.DUAL_RUNTIME_DIRECTORY / 'launch-dual.py'), 'status', ledger['dual_attempt_directory'],
                ledger['dual_request_sha256'], bridge.DUAL_MANIFEST_SHA256])
            self.assertEqual(identity.call_count, 2)
            self.assertNotIn('HOME', child.call_args.kwargs['env'])
            self.assertNotIn('GRAPH_LAYA_TOKEN', child.call_args.kwargs['env'])
            self.assertNotIn('TYPESAFE_API_KEY', child.call_args.kwargs['env'])
            child.return_value.returncode = 1
            with self.assertRaisesRegex(graph.GraphError, 'accounting status refused'):
                bridge._transport_dual_status(ledger, engine)
            self.assertEqual(identity.call_count, 4)
            fixed = {**engine, **ledger}
            with self.assertRaisesRegex(graph.GraphError, 'exact retained generation'):
                bridge._transport_command(fixed, ['status', '/foreign', 'a' * 64, bridge.DUAL_MANIFEST_SHA256], 'dual-status')

    def test_dual_replay_requires_status_accounting_even_with_unchanged_terminal(self):
        self.index()
        ledger, subject, engine, request, result = self.dual_fixture()
        seed = self.directory / 'seed'; seed.mkdir(mode=0o700)
        attempt = self.directory / 'dual-attempt'; attempt.mkdir(mode=0o700)
        engine['transport_seed'] = {'root': str(seed)}
        ledger.update(dual_request_sha256=graph.digest(request), dual_result_sha256=graph.digest(result),
                      dual_attempt_directory=str(attempt))
        raw = bridge._json_bytes(result)
        for name, value in [('RESULT.json', result), ('COMMITTED.json', {
                'kind': 'BRIGHTPATH_DUAL_TERMINAL_V1', 'result_sha256': hashlib.sha256(raw).hexdigest(),
                'request_sha256': graph.digest(request), 'manifest_sha256': bridge.DUAL_MANIFEST_SHA256})]:
            path = attempt / name; path.write_bytes(bridge._json_bytes(value)); path.chmod(0o600)
        with (bridge._transport_session(self.directory, self.reservation),
              patch.object(bridge, '_stage_stdout', return_value=raw),
              patch.object(bridge, '_transport_dual_status', return_value=result) as status):
            bridge._write(self.directory, 'graph-ge-dual-request.json', request)
            bridge._retain_original_bytes(self.directory, 'graph-ge-dual-result.json', raw)
            self.assertEqual(bridge._transport_dual_replay(self.directory, ledger, subject, engine), result)
            status.assert_called_once_with(ledger, engine)
            # The accepted adapter is the exact accounting replay boundary. This
            # orchestration double represents its missing/tampered settlement refusal.
            status.side_effect = graph.GraphError('retained settlement is missing')
            with self.assertRaisesRegex(graph.GraphError, 'settlement is missing'):
                bridge._transport_dual_replay(self.directory, ledger, subject, engine)
            status.side_effect = None; status.return_value = {**result, 'ready': False}
            with self.assertRaisesRegex(graph.GraphError, 'status differs'):
                bridge._transport_dual_replay(self.directory, ledger, subject, engine)


class ReservationCompletionJoinTests(unittest.TestCase):
    """Canonical join units: real byte/capsule checks, explicitly synthetic auth.

    These do not qualify a real GE launch, selector, materializer process or review.
    Existing producer suites own those boundaries; this class checks their join.
    """
    def setUp(self):
        from scripts.masterpiece import graph_reservations as reservations
        self.reservations = reservations
        self.temp = tempfile.TemporaryDirectory(dir='/private/tmp'); self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name); self.directory.chmod(0o700)
        self.reservation = str(uuid.uuid4()); self.scope_id = str(uuid.uuid4())
        self.path = 'src/provenance.py'
        before = workspace.after_identity(b'before\n', None, 'sha1')
        after = workspace.after_identity(b'after\n', before, 'sha1')
        self.baseline = {'root': '/private/disposed-reserved-clone', 'files': {self.path: before},
                         'dirty_paths': [], 'git': {'object_format': 'sha1'}}
        self.capsule = {'schema_version': 1, 'baseline_sha256': graph.digest(self.baseline), 'changes': [{
            'path': self.path, 'before': before, 'after': after, 'before_base64': base64.b64encode(b'before\n').decode(),
            'after_base64': base64.b64encode(b'after\n').decode(), 'dirty_preservation_review_required': False}],
            'implementation_authority': False, 'completion_authority': False}
        self.selection = {'node': 'GRAPH-AGENT-LAUNCH', 'source_binding': 'a' * 64, 'integration_handoff': {'id': 'old-reservation-cursor'}}
        self.request = {'id': self.reservation, 'owner': 'writer', 'reviewer': 'independent',
            'selection': self.selection, 'canonical_baseline': {'synthetic': 'canonical'}, 'workspace_baseline': self.baseline,
            'write_paths': [self.path], 'before_images': {self.path: self.capsule['changes'][0]['before_base64']}}
        review = {'decision': 'ACCEPT', 'reviewer': 'independent'}
        invocation = self.private('review-evidence.json', {'explicitly_synthetic': True})
        process = {'kind': 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1', 'reviewer': 'independent',
            'invocation_id': 'synthetic-join-unit', 'request_id': self.reservation, 'request_sha256': 'b' * 64,
            'subject_sha256': 'b' * 64, 'response_body_sha256': graph.digest(review),
            'terminal_state': 'COMPLETED', 'evidence': [invocation]}
        review['review_process'] = self.private('review-process.json', process)
        self.claim = {'id': self.reservation, 'request_sha': 'b' * 64, 'request_value': self.request,
            'response': {'response': review, 'response_sha256': 'c' * 64}, 'release': {'retained': True},
            'events': [{'kind': 'CREATED', 'sha': '0' * 64}, {'kind': 'REVIEW', 'sha': 'd' * 64}]}
        self.seed = {'projection': {'claim': {'reservation_id': self.reservation, 'request_sha256': 'b' * 64,
            'selection': self.selection, 'canonical_snapshot_sha256': graph.digest(self.request['canonical_baseline']),
            'reserved_workspace_snapshot_sha256': graph.digest(self.baseline), 'review_sha256': 'c' * 64,
            'review_process_sha256': review['review_process']['sha256'], 'event_head_sha256': 'd' * 64}}}
        self.ledger = {'reservation_id': self.reservation, 'request_sha256': 'b' * 64,
            'request': {'task': 'GRAPH-AGENT-LAUNCH', 'owner': 'writer', 'source_sha256': 'a' * 64}}
        self.candidate = {'capsule': self.capsule}
        terminal = {'exit_code': 0, 'log_sha256': 'e' * 64, 'quiescent': True}
        self.worker = {'reservation': self.reservation, 'claim': self.claim, 'terminal': terminal,
            'plan': {'capsule': self.capsule, 'dispatch': str(uuid.uuid4())}, 'plan_sha': 'f' * 64,
            'head': '1' * 64, 'group': {'pid': 999999, 'birth': 'original-worker-birth'}, 'intent': None, 'published': 1, 'result_sha': '2' * 64}
        observed = {'kind': 'RESERVATION_WORKER_OBSERVATION_V1', 'reservation_id': self.reservation,
            'request_sha256': 'b' * 64, 'workspace_root': self.baseline['root'], 'state': 'TERMINAL',
            'evidence': {'plan_sha256': 'f' * 64, 'head_sha256': '1' * 64, 'dispatch': self.worker['plan']['dispatch'],
                        'outcome': 'MATERIALIZED_EXACT_CANDIDATE', 'log_sha256': 'e' * 64}}
        self.claim['candidate'] = {'kind': 'ISOLATED_CANDIDATE_V1', 'reservation_id': self.reservation,
            'request_sha256': 'b' * 64, 'review_sha256': 'c' * 64, 'workspace_sha256': '2' * 64,
            'capsule': self.capsule, 'worker': observed, 'exclusions': reservations.EXCLUSIONS}
        # Existing actual reservation rows have already validated event history.
        # This fixture explicitly supplies that validated history boundary.
        self.alive = patch.object(runtime, 'group_alive', return_value=False); self.alive.start(); self.addCleanup(self.alive.stop)
        self.log = patch('scripts.masterpiece.graph_execution.log_identity', return_value={'sha256': 'e' * 64, 'size': 10})
        self.log_mock = self.log.start(); self.addCleanup(self.log.stop)

    def private(self, name, value):
        raw = bridge._json_bytes(value); path = self.directory / name; path.write_bytes(raw); path.chmod(0o600)
        return {'path': str(path), 'sha256': hashlib.sha256(raw).hexdigest()}

    def materialized(self):
        return bridge._transport_materialized(self.directory, self.ledger, self.seed, self.candidate, self.claim, self.worker)

    def scope_fixture(self):
        proposal = {'task': 'GRAPH-AGENT-LAUNCH', 'handoff': 'renewed-canonical-cursor', 'capsule': copy.deepcopy(self.capsule)}
        proposal['capsule']['baseline_sha256'] = '3' * 64
        request = {'proposal': proposal}; response = {'synthetic_scope_review': True}; closure = {'application': {'state': 'MATCHES_PROPOSAL'}}
        row = {'id': self.scope_id, 'request': json.dumps(request), 'request_sha': '4' * 64,
            'response': json.dumps(response), 'response_sha': '5' * 64, 'closure': json.dumps(closure), 'closure_sha': '6' * 64}
        descriptor = {'id': self.scope_id, 'request_sha256': '4' * 64, 'review_sha256': '5' * 64,
            'closure_sha256': '6' * 64, 'handoff': 'renewed-canonical-cursor', 'purpose': 'IMPLEMENTATION',
            'application': 'MATCHES_PROPOSAL', 'reconciliations': []}
        return descriptor, row

    def test_exact_terminal_and_capture_survive_disposed_reserved_workspace(self):
        with patch.object(workspace, 'snapshot', side_effect=AssertionError('historical join must not inspect W')):
            proof = self.materialized()
        self.assertEqual(proof['captured_candidate_sha256'], graph.digest(self.claim['candidate']))
        self.assertEqual(proof['materializer_log_sha256'], 'e' * 64)
        with patch.object(runtime, 'group_alive', return_value=True), patch.object(runtime, 'process_birth', return_value='unrelated-later-birth'):
            self.assertEqual(self.materialized(), proof)
        for birth in (None, 'original-worker-birth'):
            with (patch.object(runtime, 'group_alive', return_value=True), patch.object(runtime, 'process_birth', return_value=birth),
                  self.subTest(birth=birth), self.assertRaisesRegex(graph.GraphError, 'quiescent')):
                self.materialized()

    def test_unmaterialized_or_uncaptured_ge_bytes_do_not_prove_completion(self):
        with self.assertRaisesRegex(graph.GraphError, 'actual materializer'):
            bridge._transport_materialized(self.directory, self.ledger, self.seed, self.candidate, self.claim, None)
        self.claim['candidate'] = None
        with self.assertRaisesRegex(graph.GraphError, 'retained captured candidate'):
            self.materialized()

    def test_changed_materializer_capsule_cannot_borrow_ge_candidate(self):
        self.worker['plan']['capsule'] = copy.deepcopy(self.capsule)
        self.worker['plan']['capsule']['changes'][0]['after_base64'] = base64.b64encode(b'foreign').decode()
        with self.assertRaisesRegex(graph.GraphError, 'terminal/capture chain'):
            self.materialized()

    def test_failed_partial_or_live_materializer_has_no_completion_proof(self):
        for key, value in [('terminal', {'exit_code': 1, 'log_sha256': 'e' * 64, 'quiescent': True}),
                           ('intent', 0), ('published', 0), ('result_sha', '9' * 64)]:
            old = self.worker[key]; self.worker[key] = value
            with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'terminal/capture chain'):
                self.materialized()
            self.worker[key] = old
        with (patch.object(runtime, 'group_alive', return_value=True),
              patch.object(runtime, 'process_birth', return_value='original-worker-birth'),
              self.assertRaisesRegex(graph.GraphError, 'quiescent')):
            self.materialized()

    def test_tampered_terminal_log_and_captured_worker_identity_refuse(self):
        self.log_mock.return_value = {'sha256': '0' * 64}
        with self.assertRaisesRegex(graph.GraphError, 'terminal log changed'):
            self.materialized()
        self.log_mock.return_value = {'sha256': 'e' * 64}
        self.claim['candidate']['worker']['evidence']['head_sha256'] = '0' * 64
        with self.assertRaisesRegex(graph.GraphError, 'different materializer'):
            self.materialized()

    def test_primary_review_source_or_original_event_head_drift_refuses(self):
        expected = self.seed['projection']['claim']
        for key in ('canonical_snapshot_sha256', 'review_sha256', 'review_process_sha256', 'event_head_sha256'):
            original = expected[key]; expected[key] = '0' * 64
            with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'accepted primary reservation'):
                self.materialized()
            expected[key] = original

    def test_fresh_canonical_handoff_can_apply_the_exact_reserved_bytes(self):
        descriptor, row = self.scope_fixture()
        with patch('scripts.masterpiece.graph_scopes.policy.review', return_value=True):
            self.assertTrue(bridge._transport_scope_match('GRAPH-AGENT-LAUNCH', self.candidate, descriptor, row))
        self.assertNotEqual(descriptor['handoff'], self.selection['integration_handoff']['id'])

    def test_canonical_extra_path_preimage_mode_or_unreviewed_scope_refuses(self):
        descriptor, row = self.scope_fixture()
        with patch('scripts.masterpiece.graph_scopes.policy.review', return_value=True) as reviewed:
            for field, value in [('before_base64', base64.b64encode(b'foreign').decode()), ('after', {'kind': 'file', 'mode': '100755'})]:
                changed = copy.deepcopy(row); request = json.loads(changed['request'])
                request['proposal']['capsule']['changes'][0][field] = value; changed['request'] = json.dumps(request)
                with self.subTest(field=field):
                    self.assertFalse(bridge._transport_scope_match('GRAPH-AGENT-LAUNCH', self.candidate, descriptor, changed))
            changed = copy.deepcopy(row); request = json.loads(changed['request'])
            request['proposal']['capsule']['changes'].append(copy.deepcopy(request['proposal']['capsule']['changes'][0]))
            changed['request'] = json.dumps(request)
            self.assertFalse(bridge._transport_scope_match('GRAPH-AGENT-LAUNCH', self.candidate, descriptor, changed))
            reviewed.return_value = False
            self.assertFalse(bridge._transport_scope_match('GRAPH-AGENT-LAUNCH', self.candidate, descriptor, row))
        self.assertFalse(bridge._transport_scope_match('GRAPH-AGENT-LAUNCH', self.candidate, {**descriptor, 'reconciliations': ['recovery']}, row))

    def proof_fixture(self):
        return {**{name: 'a' * 64 for name in bridge.RESERVATION_PROOF_HASHES},
            'kind': bridge.RESERVATION_COMPLETION_KIND, 'task': 'GRAPH-AGENT-LAUNCH', 'scope': self.scope_id,
            'reservation_id': self.reservation, 'run': RUN_ID, 'plan': PLAN_ID, 'ge_revision': 'a' * 40,
            'completion_authority': False}

    def test_new_completion_shape_never_grants_authority_or_accepts_missing_link(self):
        value = self.proof_fixture()
        self.assertEqual(bridge.validate_reservation_completion_proof(value, value['task']), value)
        for changed in [dict(value, completion_authority=True), {k: v for k, v in value.items() if k != 'materializer_head_sha256'},
                        dict(value, captured_candidate_sha256='bad'), dict(value, task='OTHER')]:
            with self.subTest(changed=changed), self.assertRaises(graph.GraphError):
                bridge.validate_reservation_completion_proof(changed, value['task'])

    def test_completion_proof_accepts_absent_advice_but_not_a_malformed_digest(self):
        value = {**self.proof_fixture(), 'dual_result_sha256': None}
        self.assertEqual(bridge.validate_reservation_completion_proof(value, value['task']), value)
        for bad in ('bad', '', 0, 'A' * 64):
            with self.subTest(bad=bad), self.assertRaises(graph.GraphError):
                bridge.validate_reservation_completion_proof({**value, 'dual_result_sha256': bad}, value['task'])

    def test_advisory_free_retained_run_refuses_smuggled_consultation_evidence(self):
        subject = {'kind': 'synthetic-subject'}
        context = {'runtime_identity': 'r', 'reviewed_manifest_sha256': 'm', 'ge_data_dir': '/d', 'consult': None,
                   'local_outcome_history': None,
                   'reservation_transport': {'subject': subject, 'subject_sha256': graph.digest(subject)}}
        ledger = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'process': None, 'request': {}, 'launch_review_context': context,
                  'runtime_identity': 'r', 'reviewed_manifest_sha256': 'm', 'ge_data_dir': '/d', 'engine_arguments': {},
                  'review_pins': {'request_sha256': 'a' * 64, 'response_sha256': 'b' * 64, 'record_sha256': 'c' * 64}}
        with (patch.object(bridge, '_learning_replay_history', return_value=None),
              patch.object(bridge, '_learning_brief_history'),
              patch.object(bridge, '_validate_launch_review', side_effect=graph.GraphError('reached retained launch review'))):
            with self.assertRaisesRegex(graph.GraphError, 'reached retained launch review'):
                bridge._transport_retained_run(self.directory, ledger, {'projection': {}}, subject)
            for key in ('dual_request_sha256', 'dual_attempt_directory', 'dual_result_sha256'):
                with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'launch/source context changed'):
                    bridge._transport_retained_run(self.directory, {**ledger, key: 'a' * 64}, {'projection': {}}, subject)

    def test_history_change_during_retained_run_replay_refuses(self):
        descriptor, row = self.scope_fixture(); ledger = {**self.ledger, 'state': 'CANDIDATE_REVIEW_REQUIRED',
            **{name: 'a' * 64 for name in ('candidate_sha256', 'subject_sha256', 'envelope_sha256', 'dual_result_sha256',
                'run_receipt_sha256', 'ge_plan_sha256', 'owner_approval_sha256', 'seed_sha256')},
            'run_id': RUN_ID, 'plan_id': PLAN_ID, 'runtime_identity': {'ge_revision': 'a' * 40},
            'review_pins': {'response_sha256': 'b' * 64, 'record_sha256': 'c' * 64}}
        self.candidate['workspace_sha256'] = 'd' * 64
        captured = ([self.claim], [self.worker], [row]); changed = ([], [self.worker], [row])
        observation = [{'reservation_id': self.reservation, 'index_sha256': 'a' * 64, 'ledger_sha256': 'b' * 64}]
        with (patch.object(bridge, 'transport_control_snapshot', return_value=observation),
              patch.object(bridge, '_transport_completion_rows', side_effect=[captured, changed]),
              patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_read', return_value=ledger), patch.object(bridge, '_transport_load', return_value=(ledger, self.seed, {})),
              patch.object(bridge, '_transport_bound', return_value=self.candidate),
              patch.object(bridge, '_transport_scope_match', return_value=True),
              patch.object(bridge, '_transport_retained_run', return_value=(self.candidate, {}, {})) as replay,
              self.assertRaisesRegex(graph.GraphError, 'history changed')):
            bridge._transport_completion_proof(self.directory, 'GRAPH-AGENT-LAUNCH', [descriptor])
        replay.assert_called_once()

    def test_actual_check_envelope_replays_report_and_log_bytes(self):
        attempt = str(uuid.uuid4()); run = self.directory / attempt; run.mkdir(mode=0o700)
        row = {'id': attempt, 'state': 'PASSED', 'exit_code': 0}
        for name, field in [('result.json', 'report_sha'), ('output.log', 'log_sha')]:
            path = run / name; path.write_bytes(name.encode()); path.chmod(0o644)  # Actual canonical producer under022.
            row[field] = hashlib.sha256(path.read_bytes()).hexdigest()
        with patch.object(runtime, 'rows', return_value=[row]):
            actual = bridge._transport_check_records(self.directory, {'GRAPH-RUNTIME': attempt})
            self.assertEqual(actual[0]['artifacts']['result.json']['sha256'], row['report_sha'])
            self.assertEqual((run / 'result.json').stat().st_mode & 0o777, 0o644)
            with self.assertRaisesRegex(graph.GraphError, 'unsafe custody'):
                bridge._transport_private_bytes(run / 'result.json', row['report_sha'])
            run.chmod(0o755)
            with self.assertRaisesRegex(graph.GraphError, 'private'):
                bridge._transport_check_records(self.directory, {'GRAPH-RUNTIME': attempt})
            run.chmod(0o700)
            (run / 'output.log').write_bytes(b'changed')
            with self.assertRaisesRegex(graph.GraphError, 'changed from exact binding'):
                bridge._transport_check_records(self.directory, {'GRAPH-RUNTIME': attempt})
            row['state'] = 'FAILED'
            with self.assertRaisesRegex(graph.GraphError, 'not passed'):
                bridge._transport_check_records(self.directory, {'GRAPH-RUNTIME': attempt})

    def test_node_fractional_result_uses_original_bytes_and_refuses_whitespace_rewrite(self):
        request = {'synthetic': 'raw-result-custody-unit'}
        original = b'{"usage":{"chargedUsd":1e-7}}'
        result = json.loads(original)
        self.assertNotEqual(bridge._json_bytes(result), original)
        self.private('COMMITTED.json', {'kind': 'BRIGHTPATH_DUAL_TERMINAL_V1',
            'result_sha256': hashlib.sha256(original).hexdigest(), 'request_sha256': graph.digest(request),
            'manifest_sha256': bridge.DUAL_MANIFEST_SHA256})
        target = self.directory / 'RESULT.json'; target.write_bytes(original); target.chmod(0o600)
        self.assertEqual(bridge._transport_dual_terminal(self.directory, request, result), original)
        digest = bridge._retain_original_bytes(self.directory, 'graph-ge-dual-result.json', original)
        self.assertEqual(digest, hashlib.sha256(original).hexdigest())
        self.assertNotEqual(digest, graph.digest(result))
        for changed in (original + b'\n', bridge._json_bytes(result)):
            target.write_bytes(changed)
            with self.subTest(changed=changed), self.assertRaisesRegex(graph.GraphError, 'original Node result bytes'):
                bridge._transport_dual_terminal(self.directory, request, result)

    def test_full_original_records_are_required_without_synthetic_metadata(self):
        self.dispatch = str(uuid.uuid4())
        ledger, subject, engine, request, result = ReservationManagedTransportTests.dual_fixture(self)
        self.assertIs(bridge._transport_original_records(result, request), result)
        original = copy.deepcopy(result)
        for field in ('createdAt', 'version', 'projectId'):
            changed = copy.deepcopy(original); del changed['observations']['laya']['records'][0][field]
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'original shadow'):
                bridge._transport_original_records(changed, request)
        changed = copy.deepcopy(original)
        changed['observations']['jev']['records'][0]['evidence']['usage']['questionCount'] = 2
        with self.assertRaisesRegex(graph.GraphError, 'original shadow'):
            bridge._transport_original_records(changed, request)

    def outcome_seam(self, kind, *, advised=True):
        from contextlib import ExitStack
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_scopes
        stack = ExitStack(); self.addCleanup(stack.close)
        proof = self.proof_fixture(); task = proof['task']; binding = {'synthetic_current_source': 'source-after'}
        descriptor, scope = self.scope_fixture()
        request = {'id': str(uuid.uuid4()), 'kind': kind, 'task': task, 'binding': binding,
                   'scopes': [descriptor], 'attempts': {'check': str(uuid.uuid4())}, 'tests': ['actual-case-reference']}
        if kind == completion.AGENT_KIND: request['agent_evidence'] = proof
        elif kind is None: request.pop('kind')
        else: request['product_evidence'] = {'kind': 'synthetic-product-proof', 'check': {'attempt': request['attempts']['check']}}
        row = {'id': request['id'], 'task': task, 'request': json.dumps(request), 'request_sha': graph.digest(request),
               'response': '{}', 'response_sha': 'f' * 64}
        observed = {'binding': binding, 'tasks': [{'id': task, 'state': 'CURRENT_ENGINEERING_COMPLETION',
            'request_id': row['id'], 'request_sha256': row['request_sha'], 'review_sha256': row['response_sha']}]}
        ledger = {**self.ledger, 'subject_sha256': 'a' * 64, 'envelope_sha256': 'b' * 64}
        if advised:  # A ledger created under the retired mandatory consultation retains its advice evidence.
            ledger.update(dual_attempt_directory='/private/dual', dual_request_sha256='c' * 64, dual_result_sha256='d' * 64)
        subject = {'dispatch_id': 'synthetic-dispatch', 'generation': 1, 'ge_project_id': 'bp-synthetic'}
        for owner, name, value in [(bridge, '_transport_session', nullcontext(self.directory)),
                (bridge, '_transport_load', (ledger, {}, subject)), (graph_controller, 'control_snapshot', {}),
                (runtime, 'connect', nullcontext(object())), (completion, 'observe', observed),
                (completion, 'rows', [row]), (graph_scopes, 'rows', [scope]),
                (completion, 'validate_request', None), (completion, 'validate_response', None),
                (bridge, '_transport_completion_proof', proof), (bridge, '_transport_check_records', [{'actual_fixture_check': True}])]:
            stack.enter_context(patch.object(owner, name, return_value=value))
        return completion, request, row, observed, proof

    def test_generic_product_and_agent_outcomes_preserve_actual_review_kind(self):
        from scripts.masterpiece import graph_completion as completion
        for kind in (completion.AGENT_KIND, 'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1', None):
            with self.subTest(kind=kind):
                module, request, row, observed, proof = self.outcome_seam(kind)
                result = bridge.transport_completion_provenance(self.directory, self.reservation)
                self.assertEqual(result['completion']['kind'], kind or 'BRIGHTPATH_COMPLETION_REVIEW')
                self.assertEqual(result['completion']['request_sha256'], row['request_sha'])
                self.assertFalse(result['completion_authority']); self.assertFalse(result['label_authority'])
                observed['tasks'][0]['state'] = 'REVIEW_REJECTED'
                rejected = bridge.transport_completion_provenance(self.directory, self.reservation)
                self.assertEqual(rejected['completion']['state'], 'REVIEW_REJECTED')
                # Each loop installs its own explicit synthetic C boundary.

    def test_outcome_reports_advice_evidence_only_when_the_ledger_retained_it(self):
        for advised in (True, False):
            with self.subTest(advised=advised):
                self.outcome_seam('PRODUCT_COMPLETION_V1', advised=advised)
                result = bridge.transport_completion_provenance(self.directory, self.reservation)
                if advised:
                    self.assertEqual(result['dual'], {'directory': '/private/dual', 'request_sha256': 'c' * 64,
                        'manifest_path': str(bridge.DUAL_RUNTIME_DIRECTORY / 'dual-runtime-manifest.json'),
                        'manifest_sha256': bridge.DUAL_MANIFEST_SHA256, 'result_sha256': 'd' * 64})
                else:
                    self.assertIsNone(result['dual'])  # Advice is never required, so none is invented.
                self.assertFalse(result['completion_authority'])

    def test_completion_proof_binds_the_advice_digest_only_when_the_ledger_retained_it(self):
        descriptor, row = self.scope_fixture()
        digests = ('candidate_sha256', 'subject_sha256', 'envelope_sha256', 'run_receipt_sha256', 'ge_plan_sha256',
                   'owner_approval_sha256', 'seed_sha256')
        base = {**self.ledger, 'state': 'CANDIDATE_REVIEW_REQUIRED', **{name: 'a' * 64 for name in digests},
                'run_id': RUN_ID, 'plan_id': PLAN_ID, 'runtime_identity': {'ge_revision': 'a' * 40},
                'review_pins': {'response_sha256': 'b' * 64, 'record_sha256': 'c' * 64}}
        self.candidate['workspace_sha256'] = 'd' * 64
        captured = ([self.claim], [self.worker], [row])
        observation = [{'reservation_id': self.reservation, 'index_sha256': 'a' * 64, 'ledger_sha256': 'b' * 64}]
        for advised in (False, True):
            ledger = {**base, **({'dual_result_sha256': 'e' * 64} if advised else {})}
            with self.subTest(advised=advised):
                with (patch.object(bridge, 'transport_control_snapshot', return_value=observation),
                      patch.object(bridge, '_transport_completion_rows', side_effect=[captured, captured]),
                      patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
                      patch.object(bridge, '_read', return_value=ledger),
                      patch.object(bridge, '_transport_load', return_value=(ledger, self.seed, {})),
                      patch.object(bridge, '_transport_bound', return_value=self.candidate),
                      patch.object(bridge, '_transport_scope_match', return_value=True),
                      patch.object(bridge, '_transport_retained_run', return_value=(self.candidate, {}, {}))):
                    proof = bridge._transport_completion_proof(self.directory, 'GRAPH-AGENT-LAUNCH', [descriptor])
                self.assertEqual(proof['dual_result_sha256'], 'e' * 64 if advised else None)
                self.assertIs(proof['completion_authority'], False)

    def test_outcome_requires_current_review_exact_proof_and_terminal_source_fence(self):
        module, request, row, observed, proof = self.outcome_seam('PRODUCT_COMPLETION_V1')
        observed['tasks'][0]['state'] = 'REVIEW_PENDING'
        with self.assertRaisesRegex(graph.GraphError, 'current independent completion'):
            bridge.transport_completion_provenance(self.directory, self.reservation)
        observed['tasks'][0]['state'] = 'CURRENT_ENGINEERING_COMPLETION'
        with patch.object(bridge, '_transport_completion_proof', return_value=None), self.assertRaisesRegex(graph.GraphError, 'applied-scope provenance'):
            bridge.transport_completion_provenance(self.directory, self.reservation)
        changed = copy.deepcopy(observed); changed['binding'] = {'changed': True}
        with patch.object(module, 'observe', side_effect=[observed, changed]), self.assertRaisesRegex(graph.GraphError, 'changed during outcome'):
            bridge.transport_completion_provenance(self.directory, self.reservation)

    def test_final_check_artifact_read_cannot_stale_the_returned_current_source(self):
        module, request, row, observed, proof = self.outcome_seam('PRODUCT_COMPLETION_V1')
        actual = copy.deepcopy(observed); calls = []
        def check_read(*args):
            calls.append(True)
            if len(calls) == 2:
                actual['binding'] = {'new_canonical_source': True}
            return [{'actual_fixture_check': True}]
        with (patch.object(module, 'observe', side_effect=lambda *args: copy.deepcopy(actual)),
              patch.object(bridge, '_transport_check_records', side_effect=check_read),
              self.assertRaisesRegex(graph.GraphError, 'changed during outcome')):
            bridge.transport_completion_provenance(self.directory, self.reservation)
        self.assertEqual(len(calls), 2)


class RetainedRunConsultationTests(unittest.TestCase):
    """_transport_retained_run over explicit doubles for every custody boundary.

    No GE, Git, provider or service runs. What is exercised is the control flow owner
    decision D5 changed: a ledger that planned no consultation replays none and binds an
    absent advice digest, while a ledger created under the retired mandatory consultation
    keeps its original decision-runtime replay, profile binding and advice digest.
    """
    WORKSPACE = '/private/ge-data/projects/bp/workspaces/' + RUN_ID

    def retained_run(self, *, consult, dual_keys, candidate_dual, consult_profile=None):
        identity = {'ge_revision': 'a' * 40}
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'generation': 1,
                   'runtime_identity_sha256': graph.digest(identity), 'launcher_sha256': 'a' * 64,
                   'ge_data_root': '/private/ge-data', 'providers_sha256': 'b' * 64,
                   'decision_profile_sha256': 'c' * 64, 'verification_selection_sha256': 'd' * 64,
                   'worker_brief_sha256': 'e' * 64}
        self.history = {'kind': 'retained-' + ('fresh' if consult is None else 'retired') + '-history'}
        context = {'runtime_identity': identity, 'reviewed_manifest_sha256': 'f' * 64, 'ge_data_dir': '/private/ge-data',
                   'project_id': 'bp', 'tester': None, 'worker': {'kind': 'claude'}, 'verification': {'required_check_ids': None},
                   'local_outcome_history': self.history, 'consult': None,
                   'reservation_transport': {'subject': subject, 'subject_sha256': graph.digest(subject)}}
        if consult is not None:  # The retired shape keeps its history and decision profile inside consult.
            del context['local_outcome_history']
            context['consult'] = {**consult, 'local_outcome_history': self.history,
                                  'decision_profile_sha256': consult_profile or subject['decision_profile_sha256']}
        seed = self.seed = {'project_id': 'bp', 'projection': {'claim': {'reservation_id': 'r'}}}
        ledger = {'request': {'worker_brief_sha256': 'e' * 64, 'acceptance': 'accept'}, 'launch_review_context': context,
                  'state': 'CANDIDATE_REVIEW_REQUIRED', 'process': None, 'runtime_identity': identity,
                  'reviewed_manifest_sha256': 'f' * 64, 'ge_data_dir': '/private/ge-data', 'envelope_sha256': '1' * 64,
                  'plan_text_sha256': '2' * 64, 'run_id': RUN_ID, 'run_receipt_sha256': '3' * 64,
                  'candidate_sha256': '4' * 64, 'owner_approval_sha256': '5' * 64,
                  'review_pins': {'request_sha256': '6' * 64, 'response_sha256': '7' * 64, 'record_sha256': '8' * 64},
                  'engine_arguments': {'launcher_path': '/l', 'launcher_sha256': 'a' * 64, 'data_dir': '/d',
                                       'ge_root': '/g', 'manifest_path': '/m'}}
        if dual_keys:
            ledger.update(dual_request_sha256='9' * 64, dual_attempt_directory='/private/dual', dual_result_sha256='1' * 64)
        envelope, receipt = {'envelope': True}, {'receipt': True, 'id': RUN_ID}
        candidate = {'kind': 'GE_RESERVATION_UNREVIEWED_BYTES_V1', 'projection_sha256': graph.digest(seed['projection']),
                     'seed_sha256': graph.digest(seed), 'run_id': RUN_ID, 'workspace': self.WORKSPACE,
                     'ge_receipt_authenticated': True, 'independent_capsule_review_required': True,
                     'implementation_authority': False, 'completion_authority': False,
                     'subject_sha256': graph.digest(subject), 'envelope_sha256': ledger['envelope_sha256'],
                     'owner_approval_sha256': ledger['owner_approval_sha256'], 'dual_result_sha256': candidate_dual,
                     'run_receipt_sha256': ledger['run_receipt_sha256'], 'workspace_sha256': 'a' * 64, 'capsule': {'changes': []}}
        expected = {'workspace': self.WORKSPACE, 'snapshotHash': 'snap'}
        stage = {'run': {'id': RUN_ID, 'workspace': self.WORKSPACE}, 'run-receipt': receipt,
                 'workspace-fingerprint-before': expected, 'workspace-fingerprint-after': expected}
        bound = {'graph-ge-envelope.json': envelope, 'graph-ge-run-receipt.json': receipt, 'graph-ge-candidate.json': candidate}
        engine = {'config': {'projectId': 'bp'}, 'identity': identity, 'data_dir': Path('/private/ge-data')}
        self.runtime_double = {'policy': {'decision': 'runtime'}}
        self.dual_runtime = MagicMock(return_value=self.runtime_double)
        self.dual_replay = MagicMock(return_value={'replayed': True})
        self.replay_history = MagicMock(return_value=None)
        doubles = {
            '_learning_replay_history': self.replay_history, '_learning_brief_history': MagicMock(),
            '_validate_launch_review': MagicMock(), '_config': MagicMock(return_value={}),
            '_transport_bound': MagicMock(side_effect=lambda directory, name, sha: bound[name]),
            '_reviewed_engine': MagicMock(return_value=engine), '_hash_file': MagicMock(return_value='a' * 64),
            '_task_project_retained_context': MagicMock(), '_transport_dual_runtime': self.dual_runtime,
            '_transport_dual_replay': self.dual_replay, '_worker_brief': MagicMock(return_value='brief'),
            '_worker_objective': MagicMock(return_value='objective'), '_retained_steps': MagicMock(return_value={}),
            '_ledger_plan': MagicMock(return_value={'id': PLAN_ID}), 'validate_plan': MagicMock(),
            '_plan_text': MagicMock(return_value=(b'{"planSha256":"pppp"}', ledger['plan_text_sha256'])),
            '_owner_record': MagicMock(return_value={'ge_plan_sha256': 'pppp'}), '_plan_approval_status': MagicMock(),
            '_stage_stdout': MagicMock(side_effect=lambda directory, led, name: json.dumps(stage[name]).encode()),
            '_assert_approval_used': MagicMock(), 'validate_run_receipt': MagicMock(), '_assert_reviewed_worker': MagicMock(),
            '_assert_worker_identities': MagicMock(), '_verified_snapshot_hash': MagicMock(return_value='snap'),
            '_stored_runs': MagicMock(return_value=[receipt]), '_assert_reviewed_engine': MagicMock()}
        with patch.multiple(bridge, **doubles), \
                patch.object(bridge.transport, 'reviewed_envelope', return_value=envelope), \
                patch.object(bridge.transport, 'source_subject', return_value=subject):
            result = bridge._transport_retained_run(Path('/private/evidence'), ledger, seed, subject)
        return result, candidate, engine

    def test_advisory_free_ledger_replays_neither_a_decision_runtime_nor_a_consultation(self):
        result, candidate, engine = self.retained_run(consult=None, dual_keys=False, candidate_dual=None)
        self.assertEqual((result[0], result[1], result[2]), (candidate, {'receipt': True, 'id': RUN_ID}, None))
        self.assertIsNone(engine['transport_dual_runtime'])
        self.dual_runtime.assert_not_called(); self.dual_replay.assert_not_called()
        # Its reviewed local history is replayed as retained custody, not as current authority.
        self.replay_history.assert_called_once_with(Path('/private/evidence'), self.history, self.seed['projection'], current=False)

    def test_advisory_free_candidate_must_bind_an_absent_advice_digest(self):
        with self.assertRaisesRegex(graph.GraphError, 'capsule/proof binding changed'):
            self.retained_run(consult=None, dual_keys=False, candidate_dual='f' * 64)

    def test_retired_consultation_ledger_replays_its_decision_runtime_and_binds_its_advice_digest(self):
        retired = {'required': ['laya', 'jev']}
        result, candidate, engine = self.retained_run(consult=retired, dual_keys=True, candidate_dual='1' * 64)
        self.assertEqual((result[0], result[2]), (candidate, {'replayed': True}))
        self.assertIs(engine['transport_dual_runtime'], self.runtime_double)
        self.dual_runtime.assert_called_once(); self.dual_replay.assert_called_once()
        self.replay_history.assert_called_once_with(Path('/private/evidence'), self.history, self.seed['projection'], current=False)
        with self.assertRaisesRegex(graph.GraphError, 'capsule/proof binding changed'):
            self.retained_run(consult=retired, dual_keys=True, candidate_dual=None)  # Its own digest is still bound.

    def test_retired_consultation_ledger_bound_to_another_decision_profile_is_refused(self):
        with self.assertRaisesRegex(graph.GraphError, 'launch/source context changed'):
            self.retained_run(consult={'required': ['laya', 'jev']}, dual_keys=True, candidate_dual='1' * 64,
                              consult_profile='0' * 64)


class ReservationLearningCallerTests(unittest.TestCase):
    """Synthetic canonical/producer seams; no Node, model, provider or CLI runs."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir='/private/tmp'); self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name); self.directory.chmod(0o700)
        self.reservation = str(uuid.uuid4()); self.dispatch = str(uuid.uuid4())

    def private(self, name, raw):
        path = self.directory / name; path.write_bytes(raw); path.chmod(0o600)
        return hashlib.sha256(raw).hexdigest()

    def request_fixture(self):
        reservation_request = {'task': 'GRAPH-AGENT-LAUNCH', 'source_sha256': 'a' * 64, 'owner': 'writer'}
        ledger = {'request': reservation_request, 'dispatch_uuid': self.dispatch,
            'run_receipt_sha256': self.private('graph-ge-run-receipt.json', b'{"actual_run_fixture":true}'),
            'candidate_sha256': self.private('graph-ge-candidate.json', b'{"actual_candidate_fixture":true}')}
        fields = {'dispatch_id': 'synthetic-dispatch', 'generation': 1, 'project_id': 'bp-synthetic',
            'task_id': 'GRAPH-AGENT-LAUNCH', 'subject_sha256': 'a' * 64, 'approved_envelope_sha256': 'b' * 64,
            'source_before_sha256': 'c' * 64, 'source_after_sha256': 'd' * 64, 'run_id': RUN_ID,
            'candidate_sha256': ledger['candidate_sha256'], 'completion': {'kind': 'BRIGHTPATH_COMPLETION_REVIEW',
            'evidence_sha256': 'e' * 64, 'state': 'REVIEW_REJECTED', 'request_id': str(uuid.uuid4()),
            'request_sha256': 'f' * 64, 'review_sha256': '0' * 64},
            'dual': {'directory': '/private/dual', 'request_sha256': 'a' * 64, 'manifest_path': '/private/manifest',
                     'manifest_sha256': 'b' * 64, 'result_sha256': 'c' * 64}}
        provenance = {**fields, 'source': {'canonical': 'source'}, 'checks': {'attempts': {'check': 'actual'}, 'actual_report_sha256': 'd' * 64},
            'proof': {'actual_fixture_proof': True}, 'scope_row': {'request': '{ "scope" : 1 }', 'response': '{ "review" : 2 }', 'closure': '{ "closed" : 3 }'},
            'completion_row': {'request': '{ "completion" : 4 }', 'response': '{ "review" : 5 }'}}
        return ledger, provenance

    def test_learning_request_retains_original_sql_bytes_and_actual_check_envelope(self):
        ledger, provenance = self.request_fixture()
        request, path, digest = bridge._transport_learning_request(self.directory, ledger, provenance)
        self.assertEqual(len(request['artifacts']), 10)
        roles = {item['role']: item for item in request['artifacts']}
        self.assertEqual(Path(roles['scope_request']['path']).read_bytes(), provenance['scope_row']['request'].encode())
        self.assertEqual(Path(roles['completion_response']['path']).read_bytes(), provenance['completion_row']['response'].encode())
        self.assertEqual(json.loads(Path(roles['checks']['path']).read_bytes()), provenance['checks'])
        self.assertEqual(hashlib.sha256(Path(path).read_bytes()).hexdigest(), digest)
        self.assertEqual(request['completion']['state'], 'REVIEW_REJECTED')
        self.assertNotIn('label', request)
        self.assertEqual(bridge._transport_learning_request(self.directory, ledger, provenance), (request, path, digest))
        changed = copy.deepcopy(provenance); changed['scope_row']['request'] += ' '
        with self.assertRaisesRegex(graph.GraphError, 'original artifact bytes changed'):
            bridge._transport_learning_request(self.directory, ledger, changed)

    def test_learning_command_is_fixed_and_has_no_provider_or_node_injection_environment(self):
        engine = {'identity': {'node': {'path': '/reviewed/node'}}}; manifest = {'producer': {'path': '/reviewed/producer.mjs'}}
        with patch.dict(os.environ, {'TYPESAFE_API_KEY': 'forbidden', 'GRAPH_LAYA_TOKEN': 'forbidden', 'NODE_OPTIONS': 'forbidden'}):
            command, environment = bridge._transport_learning_command(engine, '/private/request.json', 'a' * 64, self.directory, manifest)
        self.assertEqual(command, ['/reviewed/node', '/reviewed/producer.mjs', 'record', '/private/request.json', 'a' * 64,
            str(bridge.LEARNING_RUNTIME_DIRECTORY / 'producer-manifest.json'), bridge.LEARNING_MANIFEST_SHA256, str(self.directory)])
        self.assertEqual(set(environment), {'PATH', 'LANG', 'LC_ALL', 'NO_COLOR'})

    def test_unknown_registered_learning_process_cannot_launch_again(self):
        # Existing INTENT, missing birth and exceptional child I/O are recovery
        # holds, never an inferred terminal or permission for another exporter.
        for state in ('INTENT', 'RUNNING', 'RECONCILE_REQUIRED'):
            ledger = {'learning': {'a' * 64: {'state': state,
                      'process': None if state == 'INTENT' else {'pid': 999999, 'group': 999999, 'birth': None}}}}
            with self.subTest(state=state):
                with patch.object(bridge.subprocess, 'Popen') as launch, self.assertRaisesRegex(graph.GraphError, 'overlapping child'):
                    bridge._transport_learning_invoke(self.directory, ledger, {}, '/private/request', 'b' * 64, {})
                launch.assert_not_called()
                pending = bridge._transport_learning_history(self.directory, ledger)
                self.assertEqual(pending[0]['retained_state'], state)
                self.assertEqual(pending[0]['state'], 'RECONCILE_REQUIRED')
                self.private(bridge._transport_index(self.reservation), b'synthetic-index')
                with (patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
                      patch.object(bridge, '_transport_load', return_value=(ledger, {}, {})),
                      patch.object(bridge, '_read', return_value=ledger),
                      patch.object(bridge, 'status') as old_status,
                      patch.object(bridge.transport, 'replay_projection') as workspace_replay):
                    for result in (bridge.transport_status(self.directory, self.reservation),
                                   bridge.transport_reconcile(self.directory, 'writer', self.reservation)):
                        self.assertEqual(result['state'], 'RECONCILE_REQUIRED')
                        self.assertEqual(result['phase'], 'learning')
                        self.assertFalse(result['automatic_retry']); self.assertFalse(result['release_authority'])
                    old_status.assert_not_called(); workspace_replay.assert_not_called()
        # Synthetic Popen only in these failure variants. Actual child/log custody
        # is exercised by the separate real disposable shell handshake method.
        for fault in ('missing-birth', 'checkpoint', 'selector'):
            with self.subTest(fault=fault):
                directory = self.directory / fault; directory.mkdir(mode=0o700)
                ledger = {'dispatch_uuid': str(uuid.uuid4()), 'request': {'dispatch_id': fault, 'task': 'GRAPH-AGENT-LAUNCH'},
                          'state': 'CANDIDATE_REVIEW_REQUIRED', 'controller': {'pid': os.getpid(), 'birth': 'prior-self'}}
                bridge._write(directory, bridge.LEDGER, ledger)
                child = SimpleNamespace(pid=999999, stdout=io.BytesIO(), stderr=io.BytesIO())
                checkpoint = bridge._checkpoint
                failed = []
                def guarded_checkpoint(path, value):
                    if fault == 'checkpoint' and not failed:
                        failed.append(True)
                        raise OSError('fixture checkpoint failure')
                    return checkpoint(path, value)
                def birth(pid):
                    return None if pid == child.pid and fault == 'missing-birth' else 'fixture-birth'
                with (patch.object(bridge, '_transport_learning_command', return_value=(['synthetic-only'], {})),
                      patch.object(bridge, '_transport_learning_runtime', return_value={}), patch.object(bridge, '_assert_reviewed_engine'),
                      patch.object(bridge, '_bridge_lease', return_value=nullcontext()),
                      patch.object(bridge.subprocess, 'Popen', return_value=child) as launch,
                      patch.object(runtime, 'process_birth', side_effect=birth),
                      patch.object(bridge, '_checkpoint', side_effect=guarded_checkpoint),
                      patch.object(bridge.selectors, 'DefaultSelector') as selector):
                    selector.return_value.register.side_effect = OSError('fixture selector failure')
                    error = graph.GraphError if fault == 'missing-birth' else OSError
                    with self.assertRaisesRegex(error, 'birth unavailable|fixture checkpoint|fixture selector'):
                        bridge._transport_learning_invoke(directory, ledger, {}, '/private/request', 'a' * 64, {})
                    launch.assert_called_once()
                retained = bridge._read(directory, bridge.LEDGER)['learning']['a' * 64]
                self.assertEqual(retained['state'], 'RECONCILE_REQUIRED')
                self.assertEqual(retained['process']['pid'], child.pid)
                self.assertEqual(retained['process']['birth'], None if fault == 'missing-birth' else 'fixture-birth')
                self.assertNotIn('terminal_process', retained)
                self.assertNotIn('exit_code', retained)
                self.assertEqual(bridge._transport_learning_history(directory, ledger)[0]['state'], 'RECONCILE_REQUIRED')
                with patch.object(bridge.subprocess, 'Popen') as again, self.assertRaisesRegex(graph.GraphError, 'overlapping child'):
                    bridge._transport_learning_invoke(directory, ledger, {}, '/private/request', 'b' * 64, {})
                again.assert_not_called()

    def event_fixture(self):
        self.dispatch = str(uuid.uuid4())
        ledger, subject, engine, dual_request, dual = ReservationManagedTransportTests.dual_fixture(self)
        ledger['dispatch_uuid'] = self.dispatch
        ledger['dual_result_sha256'] = self.private('graph-ge-dual-result.json', bridge._json_bytes(dual))
        request = {'synthetic_canonical_join_fixture': True}; request_sha = graph.digest(request)
        identifier = graph.digest({'request_sha256': request_sha, 'producer_manifest_sha256': bridge.LEARNING_MANIFEST_SHA256})
        output = self.directory / ('ge-learning-' + self.dispatch); output.mkdir(mode=0o700)
        event = {'type': 'learning.external-claim-unverified', 'event_id': identifier, 'status': 'UNVERIFIED_EXTERNAL_CLAIM',
            'request_sha256': request_sha, 'producer_manifest_sha256': bridge.LEARNING_MANIFEST_SHA256, 'provenance': request,
            'records': [record for provider in bridge.DECISION_KINDS for record in dual['observations'][provider]['records']],
            'evaluation_draft': {'observations': [{} for _ in range(6)]}, 'memory_accepted': False,
            'routing_promoted': False, 'completion_authority': False, 'label_authority': False,
            'canonical_join_authority': 'bridge-current-independent-review'}
        path = output / ('learning-' + identifier + '.json'); path.write_bytes(bridge._json_bytes(event)); path.chmod(0o600)
        result = {'event_id': identifier, 'event_path': str(path), 'event_sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'type': event['type'], 'status': event['status'], 'observation_count': 6, 'memory_accepted': False,
            'routing_promoted': False, 'completion_authority': False, 'label_authority': False}
        return ledger, request, request_sha, event, path, result

    def test_learning_event_preserves_original_records_without_label_authority(self):
        ledger, request, digest, event, path, result = self.event_fixture()
        self.assertEqual(bridge._transport_learning_result(self.directory, ledger, request, digest, result), result)
        for key in ('memory_accepted', 'routing_promoted', 'completion_authority', 'label_authority'):
            with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'observation-only authority'):
                bridge._transport_learning_result(self.directory, ledger, request, digest, {**result, key: True})
        event['records'][0]['createdAt'] = '2026-10-02T00:00:00.000Z'
        path.write_bytes(bridge._json_bytes(event)); result['event_sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
        with self.assertRaisesRegex(graph.GraphError, 'original dual DecisionRecords'):
            bridge._transport_learning_result(self.directory, ledger, request, digest, result)

    def test_feedback_without_retained_advice_refuses_before_any_artifact(self):
        provenance = {'dual': None, 'completion': {'request_sha256': 'a' * 64}}
        with self.assertRaisesRegex(graph.GraphError, 'no advisory consultation'):
            bridge._transport_learning_request(self.directory, {}, provenance)
        self.assertEqual(list(self.directory.iterdir()), [])

    def test_missing_current_independent_outcome_refuses_before_exporter_or_artifacts(self):
        with (patch.object(bridge, 'transport_completion_provenance', side_effect=graph.GraphError('current review missing')),
              patch.object(bridge, '_transport_learning_request') as artifacts,
              patch.object(bridge, '_transport_learning_invoke') as exporter,
              self.assertRaisesRegex(graph.GraphError, 'current review missing')):
            bridge.transport_feedback(self.directory, 'writer', self.reservation)
        artifacts.assert_not_called(); exporter.assert_not_called()

    def test_read_only_exporter_keeps_actual_child_and_log_receipts(self):
        # Real disposable /bin/sh child; runtime/policy/producer authorization is
        # explicitly synthetic. This does not execute Node or a GE/model command.
        ledger = {'dispatch_uuid': self.dispatch, 'request': {'dispatch_id': 'unit-child', 'task': 'GRAPH-AGENT-LAUNCH'},
                  'state': 'CANDIDATE_REVIEW_REQUIRED', 'controller': {'pid': os.getpid(), 'birth': 'unused-prior-self'}}
        bridge._write(self.directory, bridge.LEDGER, ledger)
        command = ['/bin/sh', '-c', 'while ! /usr/bin/grep -q RUNNING \"$1\"; do /bin/sleep 0.01; done; printf \'{"fixture":true}\\n\'', 'fixture', str(self.directory / bridge.LEDGER)]
        with (patch.object(bridge, '_transport_learning_command', return_value=(command, {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C'})),
              patch.object(bridge, '_transport_learning_runtime', return_value={}), patch.object(bridge, '_assert_reviewed_engine'),
              patch.object(bridge, '_bridge_lease', return_value=nullcontext())):
            result = bridge._transport_learning_invoke(self.directory, ledger, {}, '/unused/request', 'a' * 64, {})
        self.assertEqual(result, {'fixture': True})
        terminal = ledger['learning']['a' * 64]
        self.assertEqual(terminal['state'], 'TERMINAL'); self.assertEqual(terminal['exit_code'], 0)
        self.assertTrue(terminal['terminal_process']['quiescent'])
        self.assertGreater(terminal['terminal_process']['pid'], 1)
        raw = (self.directory / ('graph-ge-learning-' + 'a' * 64 + '.stdout')).read_bytes()
        self.assertEqual(terminal['stdout_sha256'], hashlib.sha256(raw).hexdigest())
        self.assertEqual(bridge._read(self.directory, bridge.LEDGER)['learning']['a' * 64], terminal)

    def test_terminal_feedback_replays_without_another_export_or_canonical_authority(self):
        request_sha = 'a' * 64; result = {'explicit_synthetic_producer_terminal': True}
        stdout = self.private('graph-ge-learning-' + request_sha + '.stdout', bridge._json_bytes(result))
        stderr = self.private('graph-ge-learning-' + request_sha + '.stderr', b'')
        entry = {'state': 'TERMINAL', 'exit_code': 0, 'process': None, 'stdout_sha256': stdout, 'stderr_sha256': stderr,
                 'terminal_process': {'pid': 999999, 'group': 999999, 'birth': 'retained-fixture-birth', 'exit_code': 0, 'quiescent': True}}
        ledger = {'engine_arguments': {key: '/synthetic' for key in ('launcher_path', 'launcher_sha256', 'data_dir', 'ge_root', 'manifest_path')},
                  'learning': {request_sha: entry}}
        provenance = {'explicit_synthetic_current_join': True}
        with (patch.object(bridge, 'transport_completion_provenance', return_value=provenance) as current,
              patch.object(bridge, '_transport_session', return_value=nullcontext(self.directory)),
              patch.object(bridge, '_transport_load', return_value=(ledger, {}, {})),
              patch.object(bridge, '_reviewed_engine', return_value={}), patch.object(bridge, '_config', return_value={}),
              patch.object(bridge, '_transport_learning_runtime', return_value={}), patch.object(bridge, '_assert_reviewed_engine'),
              patch.object(bridge, '_transport_learning_request', return_value=({}, '/synthetic/request', request_sha)),
              patch.object(bridge, '_transport_learning_result', return_value=result),
              patch.object(bridge, '_transport_learning_invoke') as invoke,
              patch.object(runtime, 'group_alive', return_value=False),
              patch.object(runtime, 'lease', return_value=nullcontext()), patch.object(bridge, '_read', return_value=ledger),
              patch.object(bridge, '_write') as write):
            replay = bridge.transport_feedback(self.directory, 'writer', self.reservation)
            self.assertFalse(replay['canonical_completion_authority'])
            self.assertEqual(current.call_count, 3); invoke.assert_not_called(); write.assert_called_once()
            current.side_effect = [provenance, provenance, {'changed': True}]
            write.reset_mock()
            with self.assertRaisesRegex(graph.GraphError, 'changed during learning export'):
                bridge.transport_feedback(self.directory, 'writer', self.reservation)
            invoke.assert_not_called(); write.assert_not_called()

if __name__ == "__main__":
    unittest.main()


class TaskProjectVariantTests(unittest.TestCase):
    """Synthetic authority inputs; no GE, installed worker, provider or service calls.

    Pure derivation and private-file custody are real. Node catalogue hashing is
    replaced only with a deterministic reviewed-hash seam in replay assertions.
    The transport companion exercises the real disposable seed/Git boundary.
    """

    def fixture(self):
        base = copy.deepcopy(CONFIG)
        base['tester'] = {'providerId': 'qwen', 'writes': ['scripts/masterpiece/old_test.py']}
        base['verification'] = [{'id': 'base-required', 'image': 'sha256:' + '1' * 64,
                                 'argv': ['python3', '-B', 'scripts/masterpiece/check.py']}]
        test = 'scripts/masterpiece/new_test.py'
        variant = {'kind': 'GE_TASK_PROJECT_VARIANT_V1', 'tester_writes': [test],
                   'added_checks': [{'id': 'task-cases', 'optional': True,
                                     'image': 'sha256:' + '1' * 64, 'argv': ['python3', '-B', test]}],
                   'check_ids': ['base-required', 'task-cases']}
        projection = {'kind':'GE_SOURCE_PROJECTION_REQUEST_V1', 'write_paths': ['scripts/masterpiece/change.py', test], 'absent': [test]}
        return base, variant, projection

    def test_task_variant_preserves_invariant_policy_and_legacy_template(self):
        base, variant, projection = self.fixture(); original = copy.deepcopy(base)
        effective = bridge._task_project_config(base, variant, projection)
        self.assertEqual(base, original)
        self.assertEqual({k: effective[k] for k in effective if k not in {'tester', 'verification'}},
                         {k: base[k] for k in base if k not in {'tester', 'verification'}})
        self.assertEqual(effective['tester'], {'providerId': 'qwen', 'writes': variant['tester_writes']})
        self.assertEqual(effective['verification'], base['verification'] + variant['added_checks'])
        with patch.object(bridge, '_config', return_value=base):
            self.assertEqual(bridge._transport_task_project(projection, None, None, ['base-required']),
                             (None, base, ['base-required']))
        self.assertEqual(graph.digest(base), graph.digest(original))

    def test_task_variant_rejects_authority_path_and_check_expansion(self):
        base, variant, projection = self.fixture()
        bad = [dict(variant, task='OTHER'), dict(variant, policy={}), dict(variant, providerId='other'),
               dict(variant, tester_writes=['scripts/masterpiece/existing_test.py']),
               dict(variant, tester_writes=['scripts/masterpiece/*.py']),
               dict(variant, tester_writes=['scripts/masterpiece/../escape.py']),
               dict(variant, check_ids=['task-cases']), dict(variant, check_ids=['unknown']),
               dict(variant, check_ids=['base-required', 'base-required']),
               dict(variant, added_checks=[dict(variant['added_checks'][0], id='base-required')]),
               dict(variant, added_checks=[dict(variant['added_checks'][0], image='foreign:image')]),
               dict(variant, added_checks=[dict(variant['added_checks'][0], optional=False)]),
               dict(variant, added_checks=[dict(variant['added_checks'][0], argv=[''])])]
        for candidate in bad:
            with self.subTest(candidate=candidate), self.assertRaises(graph.GraphError):
                bridge._task_project_config(base, candidate, projection)
        with self.assertRaisesRegex(graph.GraphError, 'absent'):
            bridge._task_project_config(base, variant, dict(projection, absent=[]))
        qualification = dict(variant, added_checks=[], check_ids=['qual-only'])
        with self.assertRaisesRegex(graph.GraphError, 'substantive'):
            bridge._task_project_config(dict(base, verification=[{'id':'qual-only', 'optional':True,
                'image':'sha256:' + '1' * 64, 'argv':['python3','-V']}]), qualification, projection)

    def test_private_variant_hash_and_single_selection_are_enforced(self):
        base, variant, projection = self.fixture()
        raw = json.dumps(variant, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False).encode()
        template = json.dumps(base).encode(); projection['project_template_sha256'] = hashlib.sha256(template).hexdigest()
        with tempfile.TemporaryDirectory(dir='/private/tmp') as home:
            path = Path(home) / 'variant.json'; path.write_bytes(raw); path.chmod(0o600)
            with patch.object(bridge.transport, '_regular', return_value=(template, {})):
                binding, effective, selected = bridge._transport_task_project(projection, path,
                    hashlib.sha256(raw).hexdigest(), None)
                self.assertEqual(binding['variant'], variant)
                self.assertEqual(effective, bridge._task_project_config(base, variant, projection))
                self.assertEqual(selected, variant['check_ids'])
                with self.assertRaisesRegex(graph.GraphError, 'CLI check'):
                    bridge._transport_task_project(projection, path, hashlib.sha256(raw).hexdigest(), ['base-required'])
                with self.assertRaises(graph.GraphError):
                    bridge._transport_task_project(projection, path, '0' * 64, None)
                path.write_bytes(raw + b'\n')
                with self.assertRaisesRegex(graph.GraphError, 'canonical JSON'):
                    bridge._transport_task_project(projection, path, hashlib.sha256(raw + b'\n').hexdigest(), None)
            with self.assertRaisesRegex(graph.GraphError, 'together'):
                bridge._transport_task_project(projection, path, None, None)

    def test_task_review_context_and_historical_replay_bind_full_variant(self):
        base, variant, projection = self.fixture()
        raw = json.dumps(base).encode(); projection['project_template_sha256'] = hashlib.sha256(raw).hexdigest()
        binding = bridge.transport.task_project_binding(raw, variant, projection)
        effective = bridge._task_project_config(base, variant, projection)
        seed = {'kind': 'GE_SOURCE_SEED_V2', 'task_project': binding, 'projection': projection,
                'controls': {'.graph/project.json': 'a' * 64}}
        # Real V2 seed/config custody is in the disjoint transport fixture. Here
        # only that custody boundary and Node hashing are declared doubles.
        with patch.object(bridge.transport, 'task_project_seed_config', return_value=effective), \
             patch.object(bridge, '_trusted_json_sha256', side_effect=lambda value, engine: graph.digest(value)):
            context = bridge._task_project_review_context({'tester':effective['tester'],
                'project_id':effective['projectId'],
                'export':{'patterns':list(effective['policy']['exportPaths']),
                          'hosts':sorted(effective['policy']['allowedHosts'])},
                'verification':bridge._verification_context(effective, {}, variant['check_ids'])}, seed)
            identity = {'brightpath_policy_sha256':graph.digest({key:base.get(key) for key in ('projectId','policy','tester')})}
            subject = {'config_sha256':'a' * 64}
            bridge._task_project_retained_context(seed, subject, context, identity, {})
            with patch.object(bridge.transport, '_regular', return_value=(raw, {})):
                self.assertEqual(bridge._task_project_current_config(base, seed, effective), effective)
            with patch.object(bridge.transport, '_regular', return_value=(raw + b' ', {})):
                with self.assertRaisesRegex(graph.GraphError, 'canonical template changed'):
                    bridge._task_project_current_config(base, seed, effective)
            for change in ('tester','checks','command','template','identity','context'):
                altered = copy.deepcopy(context); candidate = copy.deepcopy(seed); pin = copy.deepcopy(identity)
                if change == 'tester': altered['tester']['writes'] = ['scripts/masterpiece/other.py']
                elif change == 'checks': altered['verification']['required_check_ids'] = ['base-required']
                elif change == 'command': altered['verification']['catalogue'][-1]['argv'] = ['different']
                elif change == 'template': candidate['task_project']['project_template_sha256'] = '0' * 64
                elif change == 'identity': pin['brightpath_policy_sha256'] = '0' * 64
                else: altered['task_project']['variant']['check_ids'] = ['base-required']
                with self.subTest(change=change), self.assertRaises(graph.GraphError):
                    bridge._task_project_retained_context(candidate, subject, altered, pin, {})
            with self.assertRaisesRegex(graph.GraphError, 'legacy'):
                bridge._task_project_retained_context({'kind':'GE_SOURCE_SEED_V1'}, subject, context, identity, {})

    def test_task_variant_flags_are_prepare_only_and_preserve_required_plan_checks(self):
        with patch.object(bridge, 'transport_status') as status, redirect_stdout(io.StringIO()):
            self.assertEqual(bridge.main(['transport-status','--evidence-dir','/synthetic-evidence',
                '--reservation',str(uuid.uuid4()),'--task-project-file','/synthetic-variant',
                '--task-project-sha256','a' * 64]), 1)
            status.assert_not_called()
        base, variant, projection = self.fixture()
        effective = bridge._task_project_config(base, variant, projection)
        with patch.object(bridge, '_trusted_json_sha256', side_effect=lambda value, engine: graph.digest(value)):
            verification = bridge._verification_context(effective, {}, variant['check_ids'])
        plan = {'verification':verification['resolved_checks'], 'verificationSelection':{
            'catalogueSha256':verification['catalogue_sha256'],'checkIds':variant['check_ids']}}
        bridge._validate_verification_plan(plan, verification)
        for name in ('selection', 'command'):
            changed = copy.deepcopy(plan)
            if name == 'selection': changed['verificationSelection']['checkIds'] = ['base-required']
            else: changed['verification'][-1]['argv'] = ['different']
            with self.subTest(name=name), self.assertRaises(graph.GraphError):
                bridge._validate_verification_plan(changed, verification)

class ReviewedLocalHistoryTests(unittest.TestCase):
    """Real private bytes, action chain and context derivation; no providers.

    The graph-wide lease and already-authorized controller liveness are explicit
    fixture seams. These cases do not manufacture a reservation/semantic/scope
    approval or claim real model consultation. Existing production current/run
    checks remain mandatory around the new history consumer.
    """
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        os.chmod(self.directory, 0o700)
        self.reservation = str(uuid.uuid4()); self.dispatch = str(uuid.uuid4())
        self.owner = 'fixture-owner'; self.reviewer = 'fixture-independent'
        self.target = 'PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT'
        self.prefix = 'ge-transport-' + self.dispatch + '-'
        self.index = {'kind': 'GE_RESERVATION_TRANSPORT_INDEX_V1', 'reservation_id': self.reservation,
            'dispatch_uuid': self.dispatch, 'request_sha256': '1' * 64, 'generation': 1}
        self.save(bridge._transport_index(self.reservation), self.index)
        seed = {'dispatch_uuid': self.dispatch}
        subject = {'reservation': {'id': self.reservation, 'request_sha256': '1' * 64}, 'dispatch_id': 'fixture/dispatch'}
        seed_sha = self.save(self.prefix + 'graph-ge-seed.json', seed)
        subject_sha = self.save(self.prefix + 'graph-ge-subject.json', subject)
        stdout = self.save_raw(self.prefix + 'graph-ge-run.stdout', b'{"status":"failed"}')
        stderr = self.save_raw(self.prefix + 'graph-ge-run.stderr', b'actual fixture error\n')
        terminal = {'stage': 'run', 'pid': 999999, 'exit_code': 1, 'stdout_sha256': stdout, 'stderr_sha256': stderr}
        self.ledger = {'schema_version': bridge.LEDGER_SCHEMA, 'transport_kind': 'GE_RESERVATION_TRANSPORT_V1',
            'state': 'STAGE_FAILED', 'reservation_id': self.reservation, 'dispatch_uuid': self.dispatch,
            'request_sha256': '1' * 64, 'generation': 1, 'process': None, 'controller': None,
            'seed_sha256': seed_sha, 'subject_sha256': subject_sha, 'last_process': terminal,
            'process_history': [terminal], 'request': {'owner': self.owner, 'dispatch_id': 'fixture/dispatch',
                'task': 'PRODUCT-D3-OLD', 'source_sha256': '2' * 64}}
        self.save(self.prefix + bridge.LEDGER, self.ledger)
        self.proposal = {'kind': 'GE_LOCAL_LESSON_PROPOSAL_V1', 'action': 'REUSE',
            'reason': 'Observed exact failed stage; advisory review only.',
            'local_lesson': 'PRIVATE historical detail retained only for Laya.',
            'worker_guidance': 'Check the declared SDK API before editing.',
            'applicability': {'task_ids': [self.target], 'source_inputs': {'apps/portal/src/lib/errors/reporter.ts': '3' * 64}}}
        self.projection = {'claim': {'selection': {'node': self.target}},
            'files': {'apps/portal/src/lib/errors/reporter.ts': {'sha256': '3' * 64}}}
        for patcher in (patch.object(runtime, 'lease', side_effect=lambda *a, **k: nullcontext()),
                        patch.object(runtime, 'bridge_controller_alive', return_value=False),
                        patch.object(runtime, 'group_alive', return_value=False)):
            patcher.start(); self.addCleanup(patcher.stop)

    def save_raw(self, name, raw):
        path = self.directory / name
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'wb') as stream:
            stream.write(raw)
        os.chmod(path, 0o600)
        return hashlib.sha256(raw).hexdigest()

    def save(self, name, value):
        return self.save_raw(name, bridge._json_bytes(value))

    def load_ledger(self):
        return json.loads((self.directory / (self.prefix + bridge.LEDGER)).read_bytes())

    def begin(self, proposal=None, mode='terminal'):
        name = 'proposal-' + str(uuid.uuid4()) + '.json'
        sha = self.save(name, proposal or self.proposal)
        return bridge.transport_learning_prepare(self.directory, self.owner, self.reviewer, self.reservation,
            self.directory / name, sha, mode)

    def respond(self, prepared, decision='ACCEPT', mutate=None):
        request = json.loads(Path(prepared['request_path']).read_bytes())
        response = {'kind': 'GE_LOCAL_LESSON_REVIEW_V1', 'request_id': request['id'],
            'request_sha256': prepared['request_sha256'], 'reviewer': self.reviewer,
            'decision': decision, 'evidence': 'Inspected the exact fixture exit/logs and applicability.',
            'limitations': 'Advisory reuse only; no real provider or canonical approval.'}
        if mutate:
            mutate(response)
        name = 'response-' + str(uuid.uuid4()) + '.json'
        sha = self.save(name, response)
        return bridge.transport_learning_record(self.directory, self.owner, self.reservation,
            request['id'], self.directory / name, sha), (request, self.directory / name, sha)

    def accepted(self):
        return self.respond(self.begin())[0]['reference']

    def test_terminal_observation_preserves_failure_and_refuses_unknown_live_or_mutated_logs(self):
        value = bridge._learning_outcome(self.directory, self.reservation, 'terminal')
        self.assertEqual(value['state'], 'STAGE_FAILED')
        self.assertIsNone(value['completion'])
        self.assertEqual(value['process_history'][0]['exit_code'], 1)
        self.assertFalse(value['label_authority'])
        for change in ({'process': {'pid': 999999}}, {'state': 'RECONCILE_REQUIRED'},
                       {'state': 'STAGE_COMPLETED'}, {'last_process': {}}):
            with self.subTest(change=change):
                self.save(self.prefix + bridge.LEDGER, {**self.ledger, **change})
                with self.assertRaises(graph.GraphError):
                    bridge._learning_outcome(self.directory, self.reservation, 'terminal')
        self.save(self.prefix + bridge.LEDGER, self.ledger)
        with patch.object(runtime, 'group_alive', return_value=True), self.assertRaisesRegex(graph.GraphError, 'live'):
            bridge._learning_outcome(self.directory, self.reservation, 'terminal')
        self.save_raw(self.prefix + 'graph-ge-run.stderr', b'replaced')
        with self.assertRaisesRegex(graph.GraphError, 'changed'):
            bridge._learning_outcome_replay(self.directory, value)

    def test_independent_action_and_lost_ack_reuse_do_not_repeat_or_grant_authority(self):
        prepared = self.begin(); same = self.begin()
        self.assertEqual(prepared, same)
        recorded, (request, path, sha) = self.respond(prepared)
        repeated = bridge.transport_learning_record(self.directory, self.owner, self.reservation, request['id'], path, sha)
        self.assertEqual(recorded, repeated)
        ledger = self.load_ledger()
        self.assertEqual(len(ledger['local_learning_reviews']), 1)
        self.assertNotIn('local_learning_pending', ledger)
        self.assertTrue(recorded['advisory_only'])
        self.assertEqual(ledger['state'], 'STAGE_FAILED')
        history = bridge._learning_history(self.directory, [recorded['reference']], self.projection)
        self.assertEqual(history['entries'][0]['observed_state'], 'STAGE_FAILED')
        self.assertEqual(history['entries'][0]['local_lesson'], self.proposal['local_lesson'])

    def test_review_requires_exact_independent_binding_and_unchanged_outcome(self):
        prepared = self.begin()
        for change in ({'reviewer': self.owner}, {'request_sha256': 'f' * 64}, {'decision': 'PROMOTE'},
                       {'completion_authority': True}):
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                self.respond(prepared, mutate=lambda response: response.update(change))
        self.assertNotIn('local_learning_reviews', self.load_ledger())
        self.save_raw(self.prefix + 'graph-ge-run.stdout', b'changed during review')
        with self.assertRaisesRegex(graph.GraphError, 'changed'):
            self.respond(prepared)
        self.assertNotIn('local_learning_reviews', self.load_ledger())

    def test_supersession_revocation_and_rejection_preserve_historical_snapshots(self):
        first = self.accepted()
        original = bridge._learning_history(self.directory, [first], self.projection)
        proposal = copy.deepcopy(self.proposal); proposal['local_lesson'] = 'Replacement local advice.'
        pending = self.begin(proposal, 'retained')
        with self.assertRaisesRegex(graph.GraphError, 'awaits review'):
            bridge._learning_history(self.directory, [first], self.projection)
        self.respond(pending, 'REJECT')
        self.assertEqual(bridge._learning_history(self.directory, [first], self.projection), original)
        second = self.respond(self.begin(proposal, 'retained'))[0]['reference']
        with self.assertRaisesRegex(graph.GraphError, 'superseded'):
            bridge._learning_replay_history(self.directory, original, self.projection)
        self.assertEqual(bridge._learning_replay_history(self.directory, original, self.projection, current=False), original)
        revoke = {'kind': 'GE_LOCAL_LESSON_PROPOSAL_V1', 'action': 'REVOKE', 'reason': 'The reviewed advice is withdrawn.',
            'local_lesson': '', 'worker_guidance': '', 'applicability': {}}
        self.respond(self.begin(revoke, 'retained'))
        with self.assertRaisesRegex(graph.GraphError, 'revoked'):
            bridge._learning_history(self.directory, [second], self.projection)
        self.assertEqual(bridge._learning_replay_history(self.directory, original, self.projection, current=False), original)
        self.assertEqual(len(self.load_ledger()['local_learning_reviews']), 4)

    def test_applicability_chain_and_selected_reference_cannot_be_substituted(self):
        ref = self.accepted()
        for projection in ({'claim': {'selection': {'node': 'PRODUCT-OTHER'}}, 'files': self.projection['files']},
                           {'claim': self.projection['claim'], 'files': {}},
                           {'claim': self.projection['claim'], 'files': {'apps/portal/src/lib/errors/reporter.ts': {'sha256': '4' * 64}}}):
            with self.subTest(projection=projection), self.assertRaisesRegex(graph.GraphError, 'does not apply'):
                bridge._learning_history(self.directory, [ref], projection)
        for refs in ([], [ref, ref], [{**ref, 'record_sha256': 'f' * 64}]):
            with self.subTest(refs=refs), self.assertRaises(graph.GraphError):
                bridge._learning_history(self.directory, refs, self.projection)
        with patch.object(bridge, 'LOCAL_LEARNING_LIMIT', 2), self.assertRaisesRegex(graph.GraphError, 'reserved for revocation'):
            self.begin(self.proposal, 'retained')
        with patch.object(bridge, 'LOCAL_LEARNING_LIMIT', 1), self.assertRaisesRegex(graph.GraphError, 'revoked'):
            bridge._learning_history(self.directory, [ref], self.projection)
        ledger = self.load_ledger(); ledger['local_learning_reviews'].append(ref)
        self.save(self.prefix + bridge.LEDGER, ledger)
        with self.assertRaisesRegex(graph.GraphError, 'chain changed'):
            bridge._learning_history(self.directory, [ref], self.projection)

    def test_laya_history_and_worker_guidance_are_bound_but_jev_and_null_stay_unchanged(self):
        ref = self.accepted(); history = bridge._learning_history(self.directory, [ref], self.projection)
        instruction = bridge._learning_worker_instruction('Implement only the selected task.', history)
        self.assertIn(self.proposal['worker_guidance'], instruction)
        self.assertNotIn('PRIVATE', instruction)
        self.assertNotIn('process_history', instruction)
        self.assertEqual(bridge._learning_worker_instruction('original', None), 'original')
        context = {'consult': {'decision_export': {'cloudState': {'taskBinding': 'existing reviewed export'}, 'questions': []},
                              'local_outcome_history': None}}
        ledger = {'launch_review_context': context, 'review_pins': {'response_sha256': '5' * 64}, 'envelope_sha256': '6' * 64}
        subject = {'dispatch_id': 'd', 'generation': 1, 'ge_project_id': 'p',
                   'selection': {'task': self.target, 'source_binding': '7' * 64}}
        engine = {'transport_dual_runtime': {'policy': {'decisionTimeoutSeconds': None}, 'binding': {'profiles_sha256': '8' * 64}}}
        legacy = bridge._transport_dual_request(ledger, subject, engine)
        self.assertIsNone(legacy['state']['outcomeHistory'])
        context['consult']['local_outcome_history'] = history
        actual = bridge._transport_dual_request(ledger, subject, engine)
        self.assertEqual(actual['cloud_state'], legacy['cloud_state'])
        self.assertEqual(actual['state'], {**legacy['state'], 'outcomeHistory': history})
        self.assertNotEqual(graph.digest(actual), graph.digest(legacy))
        request = {'task': self.target, 'handoff': str(uuid.uuid4()), 'seq': 0, 'handoff_head': 'a' * 64,
            'graph_sha256': 'b' * 64, 'source_sha256': 'c' * 64, 'workspace_sha256': 'd' * 64, 'paths': ['apps/portal/src/lib/errors/reporter.ts']}
        request['worker_brief_sha256'] = self.save(bridge.WORKER_BRIEF, bridge._worker_brief_value(request, instruction))
        self.assertEqual(bridge._learning_brief_history(self.directory, request, history), instruction)
        request['worker_brief_sha256'] = self.save(bridge.WORKER_BRIEF, bridge._worker_brief_value(request, 'without reviewed guidance'))
        with self.assertRaisesRegex(graph.GraphError, 'lost exact'):
            bridge._learning_brief_history(self.directory, request, history)

    def test_canonical_observation_reuses_actual_feedback_and_preserves_rejected_label(self):
        # Explicit seam: existing canonical observer/export producer have their
        # own real-join cases. This tests the new consumer of their exact result.
        artifact_name = 'canonical-fixture.json'; artifact_sha = self.save(artifact_name, {'retained': 'proof'})
        ref = {'path': str(self.directory / artifact_name), 'sha256': artifact_sha}
        request = {'artifacts': [ref]}
        provenance = {'completion': {'state': 'REVIEW_REJECTED', 'request_sha256': 'a' * 64},
                      'checks': {'retained_attempts': []}}
        result = {'event_path': ref['path'], 'event_sha256': artifact_sha}
        ledger = self.load_ledger(); ledger['state'] = 'CANDIDATE_REVIEW_REQUIRED'
        ledger['learning'] = {'a' * 64: {'state': 'TERMINAL', 'exit_code': 0, 'result': result}}
        self.save(self.prefix + bridge.LEDGER, ledger)
        with patch.object(bridge, 'transport_completion_provenance', return_value=provenance), \
             patch.object(bridge, '_transport_learning_request', return_value=(request, ref['path'], 'a' * 64)), \
             patch.object(bridge, '_transport_learning_result', return_value=result) as exporter, \
             patch.object(bridge, '_transport_learning_history', return_value=[]):
            # The request raw digest is an explicit synthetic producer fixture.
            with patch.object(bridge, '_learning_artifact', return_value=b'fixture'):
                outcome = bridge._learning_outcome(self.directory, self.reservation, 'canonical')
            self.assertEqual(outcome['state'], 'REVIEW_REJECTED')
            self.assertEqual(outcome['completion'], provenance['completion'])
            self.assertFalse(outcome['label_authority']); exporter.assert_called_once()
            ledger['learning'] = {}; self.save(self.prefix + bridge.LEDGER, ledger)
            with self.assertRaisesRegex(graph.GraphError, 'completed feedback export'):
                bridge._learning_outcome(self.directory, self.reservation, 'canonical')

    def test_learning_flags_are_closed_and_cannot_replace_task_runtime_or_approval(self):
        ref = self.accepted()
        text = '/'.join((ref['reservation_id'], ref['request_id'], ref['record_sha256']))
        self.assertEqual(bridge._learning_reference(text), ref)
        for command in ('identity', 'transport-run', 'transport-learning-record'):
            output = io.StringIO()
            with redirect_stdout(output):
                code = bridge.main([command, '--evidence-dir', str(self.directory), '--owner', self.owner,
                    '--reservation', self.reservation, '--learning-ref', text])
            self.assertEqual(code, 1)
            self.assertEqual(json.loads(output.getvalue())['state'], 'BRIDGE_REFUSED')
        for change in ({'action': 'PROMOTE'}, {'routing_authority': True},
                       {'applicability': {'task_ids': ['*'], 'source_inputs': {'a.py': '3' * 64}}},
                       {'worker_guidance': 'x' * 701}):
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge._learning_proposal({**self.proposal, **change})

    def test_current_history_and_dispatch_intent_share_one_lease_before_any_child(self):
        # Lock-interval double only; no child, provider, runtime or launcher call.
        from contextlib import contextmanager
        held = []; observations = []
        @contextmanager
        def lease(_directory):
            self.assertFalse(held); held.append(True)
            try:
                yield
            finally:
                held.pop()
        def current(*args, **kwargs):
            self.assertTrue(held); observations.append('current')
        def write(*args, **kwargs):
            self.assertTrue(held); observations.append('intent')
            self.assertEqual(args[2]['state'], 'DISPATCH_INTENT')
        launcher = self.directory / 'fixture-launcher'; self.save_raw(launcher.name, b'never executed')
        engine = {'transport_seed': {'root': str(self.directory)}, 'transport_subject': {},
                  'launcher': launcher, 'launcher_sha256': 'f' * 64}
        ledger = {'process': None}
        with patch.object(bridge, '_bridge_lease', lease), patch.object(bridge, '_ge_environment', return_value={}), \
             patch.object(bridge, '_assert_reviewed_engine'), patch.object(bridge, '_cancel_requested', return_value=False), \
             patch.object(bridge, '_transport_current', side_effect=current), patch.object(bridge, '_write', side_effect=write), \
             patch.object(bridge, '_checkpoint') as checkpoint, patch.object(bridge.subprocess, 'Popen') as child:
            with self.assertRaisesRegex(graph.GraphError, 'launcher changed'):
                bridge._invoke(self.directory, ledger, engine, ['run', 'fixture-plan'])
            self.assertEqual(observations, ['current', 'intent'])
            checkpoint.assert_not_called(); child.assert_not_called()
            ledger = {'process': None}; observations.clear()
            with patch.object(bridge, '_transport_current', side_effect=graph.GraphError('lesson revoked')):
                with self.assertRaisesRegex(graph.GraphError, 'lesson revoked'):
                    bridge._invoke(self.directory, ledger, engine, ['run', 'fixture-plan'])
            self.assertEqual(observations, []); child.assert_not_called()


class NativeDualReplayTests(unittest.TestCase):
    """Real local byte/pin custody; fixed Node status/accounting is a declared double.

    No providers, credentials, GE ledger, service or canonical evidence are used.
    These cases test the consumer, not genuine consultation/accounting outcomes.
    """

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir='/private/tmp')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name); self.root.chmod(0o700)
        self.attempt = self.root / 'attempt'; self.attempt.mkdir(mode=0o700)
        self.reservation = str(uuid.uuid4()); self.dispatch = str(uuid.uuid4())
        self.ledger, _, _, self.request, self.result = ReservationManagedTransportTests.dual_fixture(self)
        self.files = {}
        for name in ('node', 'python', 'adapter.mjs'):
            path = self.root / name
            path.write_bytes(('synthetic ' + name).encode()); path.chmod(0o700)
            self.files[name] = path.read_bytes()
        launcher = ("NODE = " + repr(str(self.root / 'node')) + "\nADAPTER = "
                    + repr(str(self.root / 'adapter.mjs')) + "\n")
        self.write(self.root / 'launch-dual.py', launcher.encode(), mode=0o700)
        manifest = {'kind':'BRIGHTPATH_DUAL_RUNTIME_MANIFEST_V1',
            'node':{'realpath':str(self.root / 'node'), 'sha256':hashlib.sha256(self.files['node']).hexdigest()},
            'adapter_sha256':hashlib.sha256(self.files['adapter.mjs']).hexdigest(),
            'runtime_identity_sha256':'a' * 64, 'runtime_root':'/synthetic-unused-historical-runtime',
            'runtime_files':[], 'profiles_path':'/synthetic-unused-retained-profile',
            'profiles_sha256':self.request['profiles_sha256'],
            'policy_sha256':graph.digest(self.request['policy']), 'model_identity_sha256':'e' * 64}
        manifest_sha = self.write(self.root / 'dual-runtime-manifest.json', bridge._json_bytes(manifest))
        binding = {key:manifest[key] for key in ('policy_sha256','profiles_sha256','model_identity_sha256')}
        binding['manifest_sha256'] = manifest_sha
        binding_sha = self.write(self.root / 'decision-profile-binding.json', bridge._json_bytes(binding))
        pins = {'DUAL_RUNTIME_DIRECTORY':self.root, 'DUAL_MANIFEST_SHA256':manifest_sha,
            'DUAL_PROFILE_BINDING_SHA256':binding_sha,
            'DUAL_LAUNCHER_SHA256':hashlib.sha256(launcher.encode()).hexdigest(),
            'DUAL_PYTHON':self.root / 'python',
            'DUAL_PYTHON_SHA256':hashlib.sha256(self.files['python']).hexdigest()}
        for name, value in pins.items(): self.enterContext(patch.object(bridge, name, value))
        self.result['manifest_sha256'] = manifest_sha
        self.result['observations']['laya']['records'][0]['confidence'] = 1e-7
        self.request_sha = graph.digest(self.request)
        self.intent = {'kind':'BRIGHTPATH_DUAL_INTENT_V1', 'request':self.request,
            'request_sha256':self.request_sha, 'manifest_sha256':manifest_sha}
        self.intent_raw = bridge._json_bytes(self.intent)
        self.write(self.attempt / 'INTENT.json', self.intent_raw)
        self.result_sha = self.terminal(self.result)
        self.status = self.enterContext(patch.object(bridge.subprocess, 'run',
            return_value=SimpleNamespace(returncode=0, stdout=bridge._json_bytes(self.result), stderr=b'')))
        for name in ('_engine','_transport_service_status','_transport_session'):
            self.enterContext(patch.object(bridge, name, side_effect=AssertionError('no live service/GE ledger allowed')))

    @staticmethod
    def write(path, raw, mode=0o600):
        path.write_bytes(raw); path.chmod(mode)
        return hashlib.sha256(raw).hexdigest()

    def terminal(self, result):
        raw = bridge._json_bytes(result).replace(b'1e-07', b'1e-7')
        digest = self.write(self.attempt / 'RESULT.json', raw)
        self.write(self.attempt / 'COMMITTED.json', bridge._json_bytes({
            'kind':'BRIGHTPATH_DUAL_TERMINAL_V1', 'result_sha256':digest,
            'request_sha256':self.request_sha, 'manifest_sha256':bridge.DUAL_MANIFEST_SHA256}))
        return digest

    def replay(self, **changes):
        return bridge.native_dual_replay(self.attempt, self.request,
            **{'expected_request_sha256':self.request_sha,
               'expected_result_sha256':self.result_sha, **changes})

    def test_native_replay_uses_only_fixed_status_and_original_result_bytes(self):
        self.assertEqual(self.replay(), self.result)
        self.assertNotEqual(self.result_sha, graph.digest(self.result))
        args, kwargs = self.status.call_args
        self.assertEqual(args[0], [str(self.root / 'python'), '-I', '-B', str(self.root / 'launch-dual.py'),
            'status', str(self.attempt), self.request_sha, bridge.DUAL_MANIFEST_SHA256])
        self.assertEqual(set(kwargs['env']), {'PATH','LANG','LC_ALL','NO_COLOR','PYTHONDONTWRITEBYTECODE'})
        self.assertNotIn('timeout', kwargs)
        self.assertEqual(self.replay(), self.result)  # Lost acknowledgement reads; no consultation.
        self.assertEqual(self.status.call_count, 2)

    def test_native_request_or_intent_substitution_refuses_before_status(self):
        with self.assertRaises(graph.GraphError): self.replay(expected_request_sha256='0' * 64)
        changed = copy.deepcopy(self.intent); changed['request']['generation'] = 2
        self.write(self.attempt / 'INTENT.json', bridge._json_bytes(changed))
        with self.assertRaisesRegex(graph.GraphError, 'intent'): self.replay()
        self.status.assert_not_called()

    def test_native_status_pins_and_private_attempt_custody_refuse_drift(self):
        for name in ('node', 'python', 'adapter.mjs', 'launch-dual.py', 'dual-runtime-manifest.json'):
            path = self.root / name; raw = path.read_bytes()
            path.write_bytes(raw + b'changed')
            with self.subTest(name=name), self.assertRaises(graph.GraphError): self.replay()
            path.write_bytes(raw)
        self.attempt.chmod(0o755)
        with self.assertRaisesRegex(graph.GraphError, 'private exact'): self.replay()
        self.status.assert_not_called()

    def test_native_status_failure_uncertainty_or_incomplete_both_refuses(self):
        self.status.return_value = SimpleNamespace(returncode=1, stdout=b'', stderr=b'synthetic failure')
        with self.assertRaisesRegex(graph.GraphError, 'accounting replay refused'): self.replay()
        self.status.return_value = SimpleNamespace(returncode=0, stdout=b'{"ready":false,"state":"UNCERTAIN"}', stderr=b'')
        with self.assertRaises(graph.GraphError): self.replay()
        for alteration in ('provider', 'record', 'pause', 'generation', 'subject', 'profile'):
            result = copy.deepcopy(self.result)
            if alteration == 'provider': del result['observations']['jev']
            elif alteration == 'record': result['observations']['laya']['records'].pop()
            elif alteration == 'pause': result['observations']['jev']['choices']['dispatch'] = 'pause'
            elif alteration == 'generation': result['generation'] += 1
            elif alteration == 'subject': result['subject_sha256'] = '0' * 64
            else: result['profiles_sha256'] = '0' * 64
            self.status.return_value = SimpleNamespace(returncode=0, stdout=bridge._json_bytes(result), stderr=b'')
            with self.subTest(alteration=alteration), self.assertRaises(graph.GraphError): self.replay()

    def test_native_original_result_hash_and_post_status_input_are_rechecked(self):
        with self.assertRaisesRegex(graph.GraphError, 'original result changed'):
            self.replay(expected_result_sha256='0' * 64)
        target = self.attempt / 'RESULT.json'; raw = target.read_bytes(); target.write_bytes(raw + b'\n')
        with self.assertRaisesRegex(graph.GraphError, 'original Node result bytes'): self.replay()
        target.write_bytes(raw)
        def mutate(*args, **kwargs):
            self.write(self.attempt / 'INTENT.json', self.intent_raw + b'\n')
            return SimpleNamespace(returncode=0, stdout=bridge._json_bytes(self.result), stderr=b'')
        self.status.side_effect = mutate
        with self.assertRaisesRegex(graph.GraphError, 'retained input'): self.replay()

    def test_native_status_executable_is_rechecked_after_process_returns(self):
        def mutate(*args, **kwargs):
            (self.root / 'node').write_bytes(b'changed during status')
            return SimpleNamespace(returncode=0, stdout=bridge._json_bytes(self.result), stderr=b'')
        self.status.side_effect = mutate
        with self.assertRaisesRegex(graph.GraphError, 'executable changed'): self.replay()

    def test_advisory_replay_retains_complete_pause_and_refuses_incomplete_evidence(self):
        self.assertEqual(self.replay(advisory=True), self.result)
        pause = copy.deepcopy(self.result); pause['proceed'] = False
        pause['observations']['jev']['choices']['dispatch'] = 'pause'
        pause['observations']['jev']['records'][0]['selected'] = 'pause'
        self.result_sha = self.terminal(pause)
        self.status.return_value = SimpleNamespace(returncode=1, stdout=bridge._json_bytes(pause), stderr=b'')
        self.assertEqual(self.replay(advisory=True), pause)  # Pinned status exits 1 for a complete pause.
        for code in (2, 3, 127, -9):  # Any other non-zero exit is a failure, whatever its output.
            self.status.return_value = SimpleNamespace(returncode=code, stdout=bridge._json_bytes(pause), stderr=b'')
            with self.subTest(returncode=code), self.assertRaisesRegex(graph.GraphError, 'accounting replay refused'):
                self.replay(advisory=True)
        self.status.return_value = SimpleNamespace(returncode=1, stdout=bridge._json_bytes(pause), stderr=b'')
        with self.assertRaisesRegex(graph.GraphError, 'accounting replay refused'):
            self.replay()  # Historical mandatory replay is unchanged.
        self.status.return_value = SimpleNamespace(returncode=0, stdout=bridge._json_bytes(pause), stderr=b'')
        with self.assertRaisesRegex(graph.GraphError, 'exit differs'): self.replay(advisory=True)
        inconsistent = {**copy.deepcopy(pause), 'proceed': True}
        self.status.return_value = SimpleNamespace(returncode=1, stdout=bridge._json_bytes(inconsistent), stderr=b'')
        with self.assertRaisesRegex(graph.GraphError, 'advice differs'): self.replay(advisory=True)
        refused = b'{"state":"DUAL_CONSULTATION_REFUSED","automatic_retry":false}\n'
        for stdout in (b'', b'{"state":"UNCERTAIN","ready":false,"proceed":false}', bridge._json_bytes({**pause, 'ready': False})):
            self.status.return_value = SimpleNamespace(returncode=1, stdout=stdout, stderr=refused)
            with self.subTest(stdout=stdout[:32]), self.assertRaises(graph.GraphError): self.replay(advisory=True)
        for alteration in ('provider', 'record', 'generation', 'subject', 'profile'):
            changed = copy.deepcopy(pause)
            if alteration == 'provider': del changed['observations']['laya']
            elif alteration == 'record': changed['observations']['laya']['records'].pop()
            elif alteration == 'generation': changed['generation'] += 1
            elif alteration == 'subject': changed['subject_sha256'] = '0' * 64
            else: changed['profiles_sha256'] = '0' * 64
            self.status.return_value = SimpleNamespace(returncode=1, stdout=bridge._json_bytes(changed), stderr=b'')
            with self.subTest(alteration=alteration), self.assertRaises(graph.GraphError): self.replay(advisory=True)

    def pausing(self, *providers, proceed=False):
        """A complete terminal result in which each provider named advises pause, retained as the original RESULT bytes."""
        pause = copy.deepcopy(self.result); pause['proceed'] = proceed
        for provider in providers:
            pause['observations'][provider]['choices']['dispatch'] = 'pause'
            pause['observations'][provider]['records'][0]['selected'] = 'pause'
        self.result_sha = self.terminal(pause)
        return pause

    def exits(self, code, body):
        self.status.return_value = SimpleNamespace(returncode=code, stdout=bridge._json_bytes(body), stderr=b'')

    def test_advisory_replay_refuses_a_proceed_result_under_the_pause_exit(self):
        # INV-VERIFY-052 (D5): the pinned status exits 1 only for a complete pause, so the exit and the retained
        # verdict must agree in both directions. A consistent all-proceed result under exit 1 is not retained advice.
        self.exits(1, self.result)
        with self.assertRaisesRegex(graph.GraphError, 'exit differs'): self.replay(advisory=True)
        self.exits(0, self.result)
        self.assertEqual(self.replay(advisory=True), self.result)  # The same body under its own exit is retained.
        pause = self.pausing('laya')
        self.exits(0, pause)
        with self.assertRaisesRegex(graph.GraphError, 'exit differs'): self.replay(advisory=True)
        self.exits(1, pause)
        self.assertEqual(self.replay(advisory=True), pause)

    def test_advisory_replay_retains_a_laya_pause_and_refuses_it_claimed_as_proceed(self):
        # INV-VERIFY-052 (D5): the retained verdict must equal BOTH observations' dispatch choices, so a pause by
        # either provider, or by both, is retained as a pause and can never be reported as proceed (or the reverse).
        for providers in (('laya',), ('jev',), ('laya', 'jev')):
            with self.subTest(pausing=providers):
                pause = self.pausing(*providers)
                self.exits(1, pause)
                self.assertEqual(self.replay(advisory=True), pause)
                claimed = self.pausing(*providers, proceed=True)
                for code in (0, 1):
                    self.exits(code, claimed)
                    with self.subTest(claimed_proceed_exit=code), self.assertRaisesRegex(graph.GraphError, 'advice differs'):
                        self.replay(advisory=True)
        liar = self.pausing(proceed=False)  # Both providers advise proceed; the verdict claims a pause.
        for code in (0, 1):
            self.exits(code, liar)
            with self.subTest(claimed_pause_exit=code), self.assertRaisesRegex(graph.GraphError, 'advice differs'):
                self.replay(advisory=True)

    def test_advisory_replay_requires_the_retained_verdict_to_be_a_real_boolean(self):
        # INV-VERIFY-052 (D5): the verdict is compared by identity, so a truthy or falsy non-boolean is refused
        # whether it would have agreed with the observations (1 over all-proceed) or with the exit (0 over a pause).
        for verdict, providers, code in ((1, (), 0), ('true', (), 0), (1.0, (), 0),
                                         (0, ('jev',), 1), (None, ('jev',), 1), ('', ('laya',), 1)):
            with self.subTest(verdict=verdict, pausing=providers):
                odd = self.pausing(*providers, proceed=verdict)
                self.exits(code, odd)
                with self.assertRaisesRegex(graph.GraphError, 'advice differs'): self.replay(advisory=True)

    def test_advisory_replay_requires_exactly_the_closed_result_fields_including_the_verdict(self):
        # INV-VERIFY-052 (D5): the retained result has exactly the closed field set plus the verdict, so a result
        # that omits the verdict, or carries a field outside the set, is unbound evidence and refuses with the graph
        # error: never read as a default verdict and never as a KeyError.
        for alteration in ('verdict omitted', 'unknown field'):
            body = copy.deepcopy(self.result)
            if alteration == 'verdict omitted': del body['proceed']
            else: body['unreviewed'] = True
            self.result_sha = self.terminal(body)
            self.exits(0, body)
            with self.subTest(alteration=alteration), self.assertRaisesRegex(graph.GraphError, 'does not bind exact'):
                self.replay(advisory=True)

    def test_non_advisory_replay_still_refuses_a_complete_pause(self):
        # INV-VERIFY-052 (D5): a grant retained under the retired mandatory consultation keeps its original replay,
        # which demands the proceed verdict; only advice may retain a pause. The default replay therefore refuses
        # a complete pause at each of its own layers: the pinned pause exit, the result binding that requires the
        # proceed verdict under a plain success exit, and the provider choices behind a verdict that claims proceed.
        pause = self.pausing('jev')
        for code, message in ((1, 'accounting replay refused'), (0, 'does not bind exact')):
            self.exits(code, pause)
            with self.subTest(exit=code), self.assertRaisesRegex(graph.GraphError, message):
                self.replay()
        claimed = self.pausing('laya', proceed=True)  # The verdict says proceed; the provider's own choice is pause.
        self.exits(0, claimed)
        with self.assertRaisesRegex(graph.GraphError, 'advised pause'): self.replay()
        pause = self.pausing('jev')  # The identical complete pause is retained as advice, never as a replay.
        self.exits(1, pause)
        self.assertEqual(self.replay(advisory=True), pause)

    def test_shared_result_validation_preserves_managed_ledger_task_binding(self):
        self.assertIs(bridge._transport_dual_result(self.result, self.request, self.ledger), self.result)
        altered = copy.deepcopy(self.ledger); altered['request']['task'] = 'OTHER-TASK'
        with self.assertRaisesRegex(graph.GraphError, 'bound decision consultations'):
            bridge._transport_dual_result(self.result, self.request, altered)


class ManagedCandidateAuthorizationTests(unittest.TestCase):
    """Real wrapper/capsule validation, explicit authenticated-run/claim seams.

    Existing retained-run and primary independent-review proof validators are
    exercised elsewhere. These fixtures supply their facts, never a real claim
    of GE/model activity, and do not bypass this new authorization function.
    """
    def fixture(self):
        from contextlib import ExitStack, nullcontext
        from scripts.masterpiece import graph_reservations as reservations
        directory = Path('/synthetic-private-managed-evidence')
        key, sha = '00000000-0000-4000-8000-000000000009', '9' * 64
        path = 'scripts/masterpiece/fixture_task.py'
        original, changed = b'original\n', b'candidate\n'
        before = workspace.after_identity(original, None, 'sha1')
        after = workspace.after_identity(changed, before, 'sha1')
        baseline = {'schema_version': 1, 'root': '/disposed/reserved-workspace',
            'git': {'object_format': 'sha1'}, 'files': {path: before}, 'dirty_paths': [path], 'ignore_inputs': {}}
        capsule = {'schema_version': 1, 'baseline_sha256': graph.digest(baseline),
            'changes': [{'path': path, 'before': before, 'after': after,
                'before_base64': base64.b64encode(original).decode(),
                'after_base64': base64.b64encode(changed).decode(), 'dirty_preservation_review_required': True}],
            'implementation_authority': False, 'completion_authority': False}
        claim = {'id': key, 'request_sha': sha, 'state': 'ACTIVE',
            'response': {'response': {'decision': 'ACCEPT'}},
            'request_value': {'owner': 'synthetic-writer', 'selection': {'node': 'GRAPH-ADMISSION'},
                'write_paths': [path], 'workspace_baseline': baseline,
                'before_images': {path: base64.b64encode(original).decode()}}}
        ledger = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'request_sha256': sha, 'candidate_sha256': 'c' * 64}
        candidate = {'capsule': copy.deepcopy(capsule)}
        subject = {'selection': {'task': 'GRAPH-ADMISSION'}}
        context = ExitStack(); self.addCleanup(context.close)
        for mocked in (patch.object(bridge.runtime, 'safe_directory', return_value=directory),
            patch.object(bridge.runtime, 'connect', side_effect=lambda *a, **k: nullcontext(object())),
            patch.object(reservations, 'rows', side_effect=lambda *a: [copy.deepcopy(claim)]),
            patch.object(bridge, 'transport_control_snapshot', return_value=[]),
            patch.object(bridge, '_transport_session', side_effect=lambda *a: nullcontext(directory)),
            patch.object(bridge, '_transport_load', side_effect=lambda *a: (copy.deepcopy(ledger), {}, copy.deepcopy(subject))),
            patch.object(bridge, '_read', side_effect=lambda *a: copy.deepcopy(ledger)),
            patch.object(workspace, 'snapshot', side_effect=AssertionError('historical authorization must not read a disposed clone'))):
            context.enter_context(mocked)
        proof = context.enter_context(patch.object(reservations, 'process_proof', return_value={'fixture': 'accepted independent review'}))
        retained = context.enter_context(patch.object(bridge, '_transport_retained_run', side_effect=lambda *a: (copy.deepcopy(candidate), {}, {})))
        return directory, key, sha, capsule, claim, ledger, candidate, subject, proof, retained

    def test_managed_materializer_authenticates_exact_actual_candidate_not_route_flag(self):
        directory, key, sha, capsule, claim, ledger, candidate, subject, proof, retained = self.fixture()
        expected = {'kind': 'GE_MANAGED_CANDIDATE_AUTHORIZATION_V1', 'reservation_id': key,
                    'request_sha256': sha, 'candidate_sha256': ledger['candidate_sha256']}
        self.assertEqual(bridge.managed_candidate_authorization(directory, key, sha, capsule), expected)
        retained.assert_called_once(); self.assertEqual(proof.call_count, 2)
        # Released/captured historical claims retain the same proof; ACTIVE and
        # current workspace are enforced by the fresh materializer, not faked here.
        for state in ('CANDIDATE_READY', 'RELEASED'):
            claim['state'] = state
            self.assertEqual(bridge.managed_candidate_authorization(directory, key, sha, capsule), expected)
        with self.assertRaisesRegex(graph.GraphError, 'bytes differ'):
            bridge.managed_candidate_authorization(directory, key, sha, {'managed': True})
        for change in ('baseline', 'preimage', 'after-bytes', 'mode', 'dirty', 'authority', 'path'):
            bad = copy.deepcopy(capsule)
            if change == 'baseline': bad['baseline_sha256'] = 'f' * 64
            elif change == 'preimage': bad['changes'][0]['before_base64'] = base64.b64encode(b'other').decode()
            elif change == 'after-bytes': bad['changes'][0]['after_base64'] = base64.b64encode(b'other').decode()
            elif change == 'mode': bad['changes'][0]['after']['mode'] = 0o755
            elif change == 'dirty': bad['changes'][0]['dirty_preservation_review_required'] = False
            elif change == 'authority': bad['implementation_authority'] = True
            else: bad['changes'][0]['path'] = 'outside/other.py'
            # Even if both supplied capsules agree, retained baseline/bytes must
            # pass the real reservation capsule validator, not route matching.
            candidate['capsule'] = bad
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                bridge.managed_candidate_authorization(directory, key, sha, bad)
        candidate['capsule'] = copy.deepcopy(capsule)
        for fault in ('request', 'task', 'state', 'review'):
            saved = copy.deepcopy((claim, ledger, subject))
            if fault == 'request': ledger['request_sha256'] = 'a' * 64
            elif fault == 'task': subject['selection']['task'] = 'GRAPH-OTHER'
            elif fault == 'state': ledger['state'] = 'REVIEWED'
            else: claim['response']['response']['decision'] = 'REJECT'
            with self.subTest(fault=fault), self.assertRaises(graph.GraphError):
                bridge.managed_candidate_authorization(directory, key, sha, capsule)
            for target, original in zip((claim, ledger, subject), saved): target.clear(); target.update(original)

    def test_managed_materializer_rejects_terminal_control_drift(self):
        from scripts.masterpiece import graph_reservations as reservations
        directory, key, sha, capsule, claim, ledger, candidate, subject, proof, retained = self.fixture()
        for fault in ('control', 'claim', 'ledger', 'review-artifact', 'run-custody'):
            with self.subTest(fault=fault):
                if fault == 'control':
                    double = patch.object(bridge, 'transport_control_snapshot', side_effect=[[], [{'changed': True}]])
                elif fault == 'claim':
                    changed = copy.deepcopy(claim); changed['head_sha'] = 'f' * 64
                    double = patch.object(reservations, 'rows', side_effect=[[copy.deepcopy(claim)], [changed]])
                elif fault == 'ledger':
                    double = patch.object(bridge, '_read', return_value={**ledger, 'candidate_sha256': 'd' * 64})
                elif fault == 'review-artifact':
                    double = patch.object(reservations, 'process_proof', side_effect=[{}, graph.GraphError('review artifact changed')])
                else:
                    double = patch.object(bridge, '_transport_retained_run', side_effect=graph.GraphError('run custody changed'))
                with double, self.assertRaises(graph.GraphError):
                    bridge.managed_candidate_authorization(directory, key, sha, capsule)
