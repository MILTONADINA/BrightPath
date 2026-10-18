"""Hostile publication tests use only private local Git and fake GitHub state."""
import base64
from contextlib import ExitStack, nullcontext, contextmanager
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import graph_git_publication as publication
from scripts.masterpiece import engineering_graph as graph


BASE = "a" * 40
RED = "b" * 40
GREEN = "c" * 40
ATTEST = "d" * 40
PROOF = "apps/portal/src/change.test.ts"
SOURCE = "apps/portal/src/change.ts"


def pr(branch, head, marker, *, owner=True, draft=True):
    return {"number": 17, "html_url": "https://github.com/MILTONADINA/BrightPath/pull/17",
            "updated_at": "2026-09-23T12:00:00Z",
            "user": {"id": 42, "login": "fixture"},
            "base": {"ref": "dev", "sha": BASE, "repo": {"id": publication.REPOSITORY_ID}},
            "head": {"ref": branch, "sha": head,
                     "repo": {"id": publication.REPOSITORY_ID if owner else 1}},
            "draft": draft, "state": "open", "body": "BRIGHTPATH-GRAPH-PUBLICATION:" + marker}


class FakeGit:
    def __init__(self, root):
        self.root = root
        self.sha = BASE
        self.name = "dev"
        self.paths = []
        self.pushes = 0
        self.fail_push = None
        self.fail_local = None
        self.hub = None
        self.manifest_before = None
        self.manifest_before_blob = None
        self.resets = 0
        self.switches = 0
        self.index_tree_sha = "1" * 40
        self.index_tree_override = None

    def clean_index(self):
        return True

    def dirty(self):
        if self.sha == BASE and self.name == "dev":
            return self.paths
        if self.sha == BASE:
            return self.paths
        if self.sha == RED:
            return [SOURCE]
        if self.sha == GREEN:
            path = self.root / publication.MANIFEST
            return [publication.MANIFEST] if path.exists() and path.read_bytes() != self.manifest_before else []
        return []

    def origin(self):
        return "https://github.com/MILTONADINA/BrightPath.git"

    def fetch_dev(self):
        return BASE

    def head(self):
        return self.sha

    def tree(self, commit="HEAD"):
        return {BASE: "1" * 40, RED: "2" * 40, GREEN: "3" * 40,
                ATTEST: "4" * 40}[self.sha if commit == "HEAD" else commit]

    def index_tree(self):
        return self.index_tree_override or self.index_tree_sha

    def branch(self):
        return self.name

    def switch_new(self, branch, base):
        assert base == BASE
        self.switches += 1
        if self.fail_local == "switch_before":
            raise graph.GraphError("lost before local switch")
        self.name = branch
        if self.fail_local == "switch_after":
            raise graph.GraphError("lost local switch acknowledgement")

    def local_ref(self, branch):
        return self.sha if self.name == branch else None

    def run(self, *args):
        if args[:2] != ("reset", "--mixed"):
            raise AssertionError(args)
        self.resets += 1
        self.index_tree_sha = self.tree()
        return ""

    def prepare_commit(self, directory, paths, message):
        target = {BASE: RED, RED: GREEN, GREEN: ATTEST}[self.sha]
        return {"parent": self.sha, "head": target,
                "tree": {RED: "2" * 40, GREEN: "3" * 40, ATTEST: "4" * 40}[target],
                "paths": sorted(paths)}

    def preview_tree(self, directory, parent, paths):
        return "2" * 40 if parent == BASE else "3" * 40

    def tree_entries(self, tree):
        files = {
            publication.WORKFLOW: {"path": publication.WORKFLOW, "mode": "100644", "type": "blob", "sha": "5" * 40},
            PROOF: {"path": PROOF, "mode": "100644", "type": "blob", "sha": "6" * 40},
            SOURCE: {"path": SOURCE, "mode": "100644", "type": "blob",
                     "sha": "7" * 40 if tree == "2" * 40 else "8" * 40},
        }
        if self.manifest_before_blob is not None:
            files[publication.MANIFEST] = {"path": publication.MANIFEST, "mode": "100644",
                                           "type": "blob", "sha": self.manifest_before_blob}
        return files

    def install_commit(self, branch, intent):
        assert branch == self.name and self.sha == intent["parent"]
        if self.fail_local == "commit_before":
            raise graph.GraphError("lost before local commit")
        self.index_tree_sha = self.tree()
        self.sha = intent["head"]
        if self.fail_local == "commit_after":
            raise graph.GraphError("lost local commit acknowledgement")

    def ancestor(self, older, newer):
        if older not in (BASE, RED, GREEN) or newer not in (RED, GREEN, ATTEST):
            raise graph.GraphError("bad ancestry")
        return True

    def push(self, branch, sha, expected):
        self.pushes += 1
        if self.fail_push == "before":
            raise graph.GraphError("lost before remote write")
        if self.hub.head != expected:
            raise graph.GraphError("expected remote ref lease failed")
        self.hub.head = sha
        if self.hub.open_pr:
            self.hub.open_pr["head"]["sha"] = sha
        if self.fail_push == "after":
            raise graph.GraphError("lost acknowledgement")


class FakeHub:
    def __init__(self):
        self.dev = BASE
        self.head = None
        self.open_pr = None
        self.fail_create = None
        self.creates = 0

    def repository(self):
        return {"full_name": publication.REPOSITORY, "id": publication.REPOSITORY_ID}

    def actor(self):
        return {"id": 42, "login": "fixture"}

    def branch(self, name):
        if name == "dev":
            return {"name": "dev", "commit": {"sha": self.dev}, "protected": True}
        return {"name": name, "commit": {"sha": self.head}} if self.head else None

    def pulls(self, branch):
        return [self.open_pr] if self.open_pr else []

    def create_pr(self, branch, title, marker):
        self.creates += 1
        if self.fail_create == "before":
            raise graph.GraphError("lost before create")
        self.open_pr = pr(branch, self.head, marker.split(":", 1)[1])
        if self.fail_create == "after":
            raise graph.GraphError("lost create acknowledgement")
        return self.open_pr

    def hosted(self, run_id, head, base, number, branch, outcome, workflow_id, expected_line, opposite_line):
        if (self.head != head or self.open_pr is None or number != 17 or workflow_id != 1
                or not expected_line.startswith("BRIGHTPATH-CONFORMANCE/v3 ") or expected_line == opposite_line):
            raise graph.GraphError("wrong hosted run identity")
        return {"run_id": run_id, "job_id": run_id + 1, "check_suite_id": run_id + 2,
                "head_sha": head, "base_sha": base, "conclusion": outcome, "workflow_id": 1}

    def final_checks(self, head, base, branch, number):
        if self.head != head or number != 17:
            raise graph.GraphError("final checks do not match PR head")
        return [{"name": name, "head_sha": head, "conclusion": "success"}
                for name in sorted(publication.FINAL_CHECKS)]

    def attestation_status(self, head, pull):
        if head != self.head or pull["head"]["sha"] != head:
            raise graph.GraphError("wrong attestation status head")
        return {"context": publication.PR_STATUS, "app_id": 999, "head_sha": head,
                "state": "success", "status_id": 333, "run_id": 444}


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="brightpath-publication-", dir="/private/tmp")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "repo"
        self.root.mkdir()
        self.evidence = Path(self.temp.name) / "evidence"
        self.evidence.mkdir(mode=0o700)
        self.git = FakeGit(self.root)
        self.hub = FakeHub()
        self.git.hub = self.hub
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        self.stack.enter_context(patch.object(publication.runtime, "lease", lambda directory: nullcontext()))
        self.stack.enter_context(patch.object(publication, "_owned_handoff", return_value={"head_sha": "h" * 64}))
        self.stack.enter_context(patch.object(publication.handoffs, "current_record", return_value={
            "id": "handoff", "owner": "owner", "seq": 0, "head_sha": "h" * 64, "node": "TASK"}))
        self.stack.enter_context(patch.object(publication.graph, "build", return_value={"nodes": []}))
        self.stack.enter_context(patch.object(publication.graph, "validate", return_value=(
            {"TASK": {"kind": "task", "payload": {"write_paths": [PROOF, SOURCE]}}}, {}, [])))
        self.stack.enter_context(patch.object(publication.runtime, "binding", return_value="source"))
        self.stack.enter_context(patch.object(publication, "effect_evidence", side_effect=self._effect))
        self.stack.enter_context(patch.object(publication, "validate_manifest", return_value={}))
        self.stack.enter_context(patch.object(publication, "manifest_scope", side_effect=self._manifest_scope))
        self.stack.enter_context(patch.object(publication.workspace, "snapshot", side_effect=self._snapshot))
        self.stack.enter_context(patch.object(publication.runtime, "connect", return_value=nullcontext(None)))
        self.stack.enter_context(patch.object(publication.repairs, "recovery_epoch", return_value="generation"))
        self.publisher = publication.Publisher(self.evidence, root=self.root, git=self.git, github=self.hub)
        self.review_closed = False

    def _manifest_scope(self, directory, root, item, scope_id, manifest_bytes, *, applied):
        if scope_id != "manifest-scope" or applied and not self.review_closed:
            raise graph.GraphError("manifest scope is not closed")
        return {"scope": scope_id, "request_sha256": "r" * 64,
                "review_sha256": "v" * 64, "closure_sha256": "c" * 64 if applied else None}

    def _effect(self, directory, task, scope, reservation):
        return {"task": task, "scope": scope, "graph_sha256": graph.digest({"nodes": []}),
                "generation": "generation", "source_binding": "source", "changes": [
                    {"path": PROOF, "before": {"git_blob": "9" * 40, "sha256": "9" * 64},
                     "after": {"git_blob": "6" * 40, "sha256": "6" * 64}},
                    {"path": SOURCE, "before": {"git_blob": "7" * 40, "sha256": "7" * 64},
                     "after": {"git_blob": "8" * 40, "sha256": "8" * 64}}]}

    def _snapshot(self, root):
        return {"files": {PROOF: {"git_blob": "6" * 40, "sha256": "6" * 64},
                          SOURCE: {"git_blob": "8" * 40, "sha256": "8" * 64}}}

    def _plan(self):
        files = [{"path": SOURCE, "status": "modified", "before_git_sha": "7" * 40,
                  "before_sha256": "7" * 64, "after_git_sha": "8" * 40,
                  "after_sha256": "8" * 64}]
        red_entries = self.git.tree_entries("2" * 40)
        green_entries = self.git.tree_entries("3" * 40)
        unchanged = [red_entries[path] for path in sorted(set(red_entries) | set(green_entries))
                     if red_entries.get(path) == green_entries.get(path)]
        closure = "".join(f"{entry['path']}\x00{entry['mode']}\x00{entry['type']}\x00{entry['sha']}\n"
                          for entry in unchanged)
        return {"clauses": ["INV-VERIFY-050"],
                "proof": {"test_path": PROOF, "test_name": "known-failing-test",
                          "test_blob_sha": "6" * 40, "expected_failure_sha256": "a" * 64},
                "source": {"repository": publication.REPOSITORY, "repository_id": publication.REPOSITORY_ID,
                           "workflow_id": 1, "workflow_path": publication.WORKFLOW,
                           "workflow_blob_sha": "5" * 40, "job_id": "local-gates-mirror",
                           "job_name": publication.JOB_NAME, "step_name": publication.STEP_NAME,
                           "command_sha256": hashlib.sha256(publication.SOURCE_COMMAND.encode()).hexdigest(),
                           "input_closure_sha256": hashlib.sha256(closure.encode()).hexdigest(),
                           "input_count": len(unchanged)},
                "mutation": {"red_tree_sha": "2" * 40, "green_tree_sha": "3" * 40,
                             "files": files, "digest": hashlib.sha256(publication.encoded(files)).hexdigest()}}

    def reserve_and_bind(self):
        record = self.publisher.reserve("TASK", "owner", "handoff", 0, "Publication test")
        self.git.paths = [PROOF, SOURCE]
        self.publisher.bind_effect("scope", PROOF, self._plan())
        return record

    def red_pushed(self):
        item = self.reserve_and_bind()
        self.publisher.commit_red()
        self.assertEqual(self.publisher.push("red")["state"], "PUSH_RECONCILED")
        return item

    def test_protected_branch_dirty_and_stale_dev_refuse_before_reservation(self):
        self.git.paths = ["unreviewed.txt"]
        with self.assertRaisesRegex(graph.GraphError, "clean index/worktree"):
            self.publisher.reserve("TASK", "owner", "handoff", 0, "A title")
        self.git.paths = []
        self.hub.dev = "e" * 40
        with self.assertRaisesRegex(graph.GraphError, "remote dev"):
            self.publisher.reserve("TASK", "owner", "handoff", 0, "A title")
        self.hub.dev = BASE
        self.git.name = "main"
        self.git.sha = "f" * 40
        with self.assertRaisesRegex(graph.GraphError, "exact current dev"):
            self.publisher.reserve("TASK", "owner", "handoff", 0, "A title")

    def test_reserve_rejects_retired_branch_classes(self):
        for retired in ("fix", "chore", "release", "hotfix"):
            with self.subTest(kind=retired), self.assertRaisesRegex(graph.GraphError, "branch class"):
                self.publisher.reserve("TASK", "owner", "handoff", 0, "Publication test", kind=retired)

    def test_out_of_scope_and_changed_reviewed_bytes_refuse_before_commit(self):
        self.reserve_and_bind()
        self.git.paths.append("other.py")
        with self.assertRaisesRegex(graph.GraphError, "out-of-scope"):
            self.publisher.commit_red()
        self.git.paths.remove("other.py")
        self.stack.enter_context(patch.object(publication.workspace, "snapshot", return_value={
            "files": {PROOF: {"sha256": "changed"}, SOURCE: {"git_blob": "8" * 40, "sha256": "8" * 64}}}))
        with self.assertRaisesRegex(graph.GraphError, "reviewed effect bytes"):
            self.publisher.commit_red()

    def test_lost_push_ack_requires_read_reconciliation_and_never_repushes(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        self.git.fail_push = "after"
        self.assertEqual(self.publisher.push("red")["state"], "REMOTE_RECONCILIATION_REQUIRED")
        with self.assertRaisesRegex(graph.GraphError, "uncertain publication write"):
            self.publisher.push("red")
        self.assertEqual(self.git.pushes, 1)
        self.assertEqual(self.publisher.reconcile()["state"], "PUSH_RECONCILED")
        self.assertEqual(self.git.pushes, 1)
        self.assertEqual(self.publisher.push("red")["state"], "PUSH_REUSED")
        self.assertEqual(self.git.pushes, 1)

    def test_lost_local_reservation_and_commit_ack_reconcile_exact_ref(self):
        self.git.fail_local = "switch_after"
        with self.assertRaisesRegex(graph.GraphError, "switch acknowledgement"):
            self.publisher.reserve("TASK", "owner", "handoff", 0, "Publication test")
        self.git.fail_local = None
        self.assertEqual(self.publisher.reconcile()["state"], "BRANCH_RECONCILED")
        self.git.paths = [PROOF, SOURCE]
        self.publisher.bind_effect("scope", PROOF, self._plan())
        self.git.fail_local = "commit_after"
        with self.assertRaisesRegex(graph.GraphError, "commit acknowledgement"):
            self.publisher.commit_red()
        with self.assertRaisesRegex(graph.GraphError, "reconciliation state"):
            self.publisher.commit_red()
        self.git.fail_local = None
        self.assertEqual(self.publisher.reconcile()["state"], "LOCAL_COMMIT_RECONCILED")
        self.assertEqual(self.publisher.push("red")["state"], "PUSH_RECONCILED")

    def test_reserving_reconcile_rechecks_handoff_graph_source_and_base_before_branch_switch(self):
        self.git.fail_local = "switch_before"
        with self.assertRaisesRegex(graph.GraphError, "before local switch"):
            self.publisher.reserve("TASK", "owner", "handoff", 0, "Publication test")
        self.assertEqual(self.git.branch(), "dev")
        with patch.object(publication, "_owned_handoff", return_value={"head_sha": "x" * 64}):
            with self.assertRaisesRegex(graph.GraphError, "reserved handoff"):
                self.publisher.reconcile()
        with patch.object(publication.runtime, "binding", return_value="changed"):
            with self.assertRaisesRegex(graph.GraphError, "source binding"):
                self.publisher.reconcile()
        self.git.sha = RED
        with self.assertRaisesRegex(graph.GraphError, "Git base"):
            self.publisher.reconcile()
        self.assertEqual(self.git.switches, 1)

    def test_no_effect_local_commit_intent_reconciles_to_retry(self):
        self.reserve_and_bind()
        self.git.fail_local = "commit_before"
        with self.assertRaisesRegex(graph.GraphError, "before local commit"):
            self.publisher.commit_red()
        self.assertEqual(self.git.head(), BASE)
        self.assertEqual(self.publisher.reconcile()["state"], "RETRY_READY")
        self.git.fail_local = None
        self.assertEqual(self.publisher.commit_red()["head"], RED)

    def test_installed_local_commit_reconciliation_rechecks_owner_before_reset(self):
        self.reserve_and_bind()
        self.git.fail_local = "commit_after"
        with self.assertRaisesRegex(graph.GraphError, "lost local commit acknowledgement"):
            self.publisher.commit_red()
        with patch.object(publication.handoffs, "current_record", return_value={
                "id": "handoff", "owner": "foreign", "seq": 0,
                "head_sha": "h" * 64, "node": "TASK"}):
            with self.assertRaisesRegex(graph.GraphError, "handoff owner"):
                self.publisher.reconcile()
        self.assertEqual(self.git.resets, 0)

    def test_installed_local_commit_reconciliation_preserves_user_staging(self):
        self.reserve_and_bind()
        self.git.fail_local = "commit_after"
        with self.assertRaisesRegex(graph.GraphError, "lost local commit acknowledgement"):
            self.publisher.commit_red()
        self.git.index_tree_override = "f" * 40
        with self.assertRaisesRegex(graph.GraphError, "staged index changed"):
            self.publisher.reconcile()
        self.assertEqual(self.git.resets, 0)
        self.assertEqual(publication.read(self.evidence)["pending"]["kind"], "LOCAL_COMMIT")

    def test_failed_push_read_settles_old_head_before_explicit_retry(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        self.git.fail_push = "before"
        self.assertEqual(self.publisher.push("red")["state"], "REMOTE_RECONCILIATION_REQUIRED")
        self.assertEqual(self.publisher.reconcile()["state"], "RETRY_READY")
        self.git.fail_push = None
        self.assertEqual(self.publisher.push("red")["state"], "PUSH_RECONCILED")
        self.assertEqual(self.git.pushes, 2)

    def test_recovery_generation_change_revokes_push_before_remote_write(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        with patch.object(publication.repairs, "recovery_epoch", return_value="new-generation"):
            with self.assertRaisesRegex(graph.GraphError, "generation changed"):
                self.publisher.push("red")
        self.assertEqual(self.git.pushes, 0)

    def test_changed_handoff_owner_or_source_refuses_before_remote_write(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        with patch.object(publication.handoffs, "current_record", return_value={
                "id": "handoff", "owner": "other", "seq": 0,
                "head_sha": "h" * 64, "node": "TASK"}):
            with self.assertRaisesRegex(graph.GraphError, "handoff owner"):
                self.publisher.push("red")
        with patch.object(publication.runtime, "binding", return_value="changed"):
            with self.assertRaisesRegex(graph.GraphError, "source binding"):
                self.publisher.push("red")
        self.assertEqual(self.git.pushes, 0)

    def test_uncertain_remote_ack_cannot_reconcile_after_handoff_change(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        self.git.fail_push = "after"
        self.assertEqual(self.publisher.push("red")["state"], "REMOTE_RECONCILIATION_REQUIRED")
        with patch.object(publication.handoffs, "current_record", return_value={
                "id": "handoff", "owner": "foreign", "seq": 0,
                "head_sha": "h" * 64, "node": "TASK"}):
            with self.assertRaisesRegex(graph.GraphError, "handoff owner"):
                self.publisher.reconcile()
        self.assertEqual(self.git.pushes, 1)

    def test_remote_mutations_hold_graph_lease_through_remote_call(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        active = {"value": False}
        @contextmanager
        def lease(directory):
            self.assertFalse(active["value"])
            active["value"] = True
            try:
                yield
            finally:
                active["value"] = False
        push = self.git.push
        create = self.hub.create_pr
        def checked_push(*args):
            self.assertTrue(active["value"])
            return push(*args)
        def checked_create(*args):
            self.assertTrue(active["value"])
            return create(*args)
        with patch.object(publication.runtime, "lease", side_effect=lease), patch.object(
                self.git, "push", side_effect=checked_push), patch.object(
                self.hub, "create_pr", side_effect=checked_create):
            self.publisher.push("red")
            self.publisher.create_draft()

    def test_remote_expected_ref_race_cannot_take_over_branch(self):
        self.reserve_and_bind()
        self.publisher.commit_red()
        push = self.git.push
        def race(*args):
            self.hub.head = "f" * 40
            return push(*args)
        with patch.object(self.git, "push", side_effect=race):
            self.assertEqual(self.publisher.push("red")["state"], "REMOTE_RECONCILIATION_REQUIRED")
        self.assertEqual(self.hub.head, "f" * 40)
        with self.assertRaisesRegex(graph.GraphError, "diverged"):
            self.publisher.reconcile()

    def test_green_push_requires_one_exact_owned_draft_before_write_and_ack(self):
        item = self.red_pushed()
        self.publisher.create_draft()
        self.publisher.observe_hosted("red", 101)
        self.publisher.commit_green()
        owned = self.hub.open_pr
        self.hub.open_pr = pr(item["branch"], RED, "foreign")
        with self.assertRaisesRegex(graph.GraphError, "owned draft"):
            self.publisher.push("green")
        self.assertEqual(self.git.pushes, 1)
        self.hub.open_pr = owned
        self.git.fail_push = "after"
        self.assertEqual(self.publisher.push("green")["state"], "REMOTE_RECONCILIATION_REQUIRED")
        self.hub.open_pr = pr(item["branch"], GREEN, "foreign")
        with self.assertRaisesRegex(graph.GraphError, "owned draft"):
            self.publisher.reconcile()
        self.assertEqual(publication.read(self.evidence)["pending"]["kind"], "PUSH")

    def test_uncertain_attestation_write_replays_reviewed_application_and_current_controls(self):
        self.red_pushed()
        self.publisher.create_draft()
        self.publisher.observe_hosted("red", 101)
        self.publisher.commit_green()
        self.publisher.push("green")
        self.publisher.observe_hosted("green", 202)
        (self.root / ".github").mkdir()
        manifest = {"schema": "brightpath-conformance/v3", "red": {}, "green": {}, **self._plan()}
        raw = json.dumps(manifest).encode()
        original = publication.write
        calls = {"count": 0}
        def interrupted(directory, record):
            calls["count"] += 1
            if calls["count"] == 2:
                raise graph.GraphError("lost attestation write acknowledgement")
            return original(directory, record)
        with patch.object(publication, "write", side_effect=interrupted):
            with self.assertRaisesRegex(graph.GraphError, "lost attestation"):
                self.publisher.commit_attestation(raw, "manifest-scope")
        self.assertEqual(publication.read(self.evidence)["pending"]["kind"], "ATTESTATION_WRITE")
        with patch.object(publication, "manifest_scope", side_effect=graph.GraphError("proposal diverged")):
            with self.assertRaisesRegex(graph.GraphError, "proposal diverged"):
                self.publisher.reconcile()
        with patch.object(publication.repairs, "recovery_epoch", return_value="changed"):
            with self.assertRaisesRegex(graph.GraphError, "generation changed"):
                self.publisher.reconcile()
        with patch.object(publication.graph, "build", return_value={"nodes": ["changed"]}):
            with self.assertRaisesRegex(graph.GraphError, "graph control changed"):
                self.publisher.reconcile()
        self.assertEqual(self.publisher.reconcile()["state"], "ATTESTATION_SCOPE_CLOSE_REQUIRED")

    def test_lost_pr_ack_observes_same_owned_draft_without_duplicate_create(self):
        self.red_pushed()
        self.hub.fail_create = "after"
        self.assertEqual(self.publisher.create_draft()["state"], "REMOTE_RECONCILIATION_REQUIRED")
        with self.assertRaisesRegex(graph.GraphError, "uncertain publication write"):
            self.publisher.create_draft()
        self.assertEqual(self.publisher.reconcile()["state"], "DRAFT_PR_RECONCILED")
        self.assertEqual(self.hub.creates, 1)
        self.assertEqual(self.publisher.create_draft()["state"], "DRAFT_PR_REUSED")
        self.assertEqual(self.hub.creates, 1)

    def test_planned_mutation_and_proof_blob_cannot_be_substituted(self):
        self.publisher.reserve("TASK", "owner", "handoff", 0, "Publication test")
        self.git.paths = [PROOF, SOURCE]
        plan = self._plan()
        plan["mutation"]["files"][0]["after_sha256"] = "f" * 64
        with self.assertRaisesRegex(graph.GraphError, "planned mutation differs"):
            self.publisher.bind_effect("scope", PROOF, plan)
        plan = self._plan()
        plan["proof"]["test_blob_sha"] = "f" * 40
        with self.assertRaisesRegex(graph.GraphError, "proof blob differs"):
            self.publisher.bind_effect("scope", PROOF, plan)

    def test_manifest_policy_allows_only_exact_declared_contract_path(self):
        from scripts.masterpiece import graph_scope_policy as policy
        self.assertTrue(policy.engineering_path(publication.MANIFEST))
        self.assertTrue(policy.engineering_path(".graph/project.json"))
        self.assertFalse(policy.engineering_path(".github/another-contract.json"))

    def test_foreign_draft_and_diverged_remote_head_refuse(self):
        item = self.red_pushed()
        self.hub.open_pr = pr(item["branch"], RED, "different-owner")
        with self.assertRaisesRegex(graph.GraphError, "already exists"):
            self.publisher.create_draft()
        self.hub.open_pr = None
        self.hub.head = "e" * 40
        with self.assertRaisesRegex(graph.GraphError, "remote head changed"):
            self.publisher.create_draft()

    def test_red_green_attestation_requires_hosted_runs_and_reports_exact_draft(self):
        self.red_pushed()
        self.publisher.create_draft()
        with self.assertRaisesRegex(graph.GraphError, "hosted RED"):
            self.publisher.commit_green()
        self.publisher.observe_hosted("red", 101)
        self.publisher.commit_green()
        self.publisher.push("green")
        self.publisher.observe_hosted("green", 202)
        manifest = {"schema": "brightpath-conformance/v3",
                    "red": {"head_sha": RED, "run_id": 101, "base_sha": BASE},
                    "green": {"head_sha": GREEN, "run_id": 202, "base_sha": BASE},
                    **self._plan()}
        (self.root / ".github").mkdir()
        raw = json.dumps(manifest).encode()
        self.assertEqual(self.publisher.commit_attestation(raw, "manifest-scope")["state"],
                         "ATTESTATION_SCOPE_CLOSE_REQUIRED")
        self.review_closed = True
        self.publisher.commit_attestation(raw, "manifest-scope")
        self.publisher.push("attestation")
        report = self.publisher.finish()
        self.assertEqual(report["state"], "DRAFT_PR_WITH_HOSTED_EVIDENCE")
        self.assertEqual(report["head_sha"], ATTEST)
        self.assertEqual(len(report["checks"]), len(publication.FINAL_CHECKS))
        self.assertEqual(report["attestation_status"]["app_id"], 999)
        self.assertFalse(report["release"])

    def test_existing_v3_manifest_updates_and_disk_tampering_refuses(self):
        path = self.root / publication.MANIFEST
        path.parent.mkdir()
        old = b'{"schema":"brightpath-conformance/v3","change_summary":"old"}\n'
        path.write_bytes(old)
        self.git.manifest_before = old
        self.git.manifest_before_blob = hashlib.sha1(f"blob {len(old)}\0".encode() + old).hexdigest()
        self.red_pushed()
        self.publisher.create_draft()
        self.publisher.observe_hosted("red", 101)
        self.publisher.commit_green()
        self.publisher.push("green")
        self.publisher.observe_hosted("green", 202)
        manifest = {"schema": "brightpath-conformance/v3",
                    "red": {"head_sha": RED, "run_id": 101, "base_sha": BASE},
                    "green": {"head_sha": GREEN, "run_id": 202, "base_sha": BASE},
                    **self._plan()}
        new = json.dumps(manifest).encode()
        self.assertEqual(self.publisher.commit_attestation(new, "manifest-scope")["state"],
                         "ATTESTATION_SCOPE_CLOSE_REQUIRED")
        self.review_closed = True
        self.publisher.commit_attestation(new, "manifest-scope")
        self.assertEqual(path.read_bytes(), new)
        self.assertEqual(publication.read(self.evidence)["attestation"]["before"]["git_blob"],
                         self.git.manifest_before_blob)
        self.publisher.push("attestation")
        path.write_bytes(b"tampered")
        with self.assertRaisesRegex(graph.GraphError, "attestation bytes"):
            self.publisher.finish()


class RealGitCommitTests(unittest.TestCase):
    def test_alternate_index_commit_preserves_exact_setup_then_green_paths(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-git-fixture-", dir="/private/tmp") as temporary:
            root = Path(temporary) / "repo"
            root.mkdir()
            def cmd(*args):
                return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True,
                                      check=True).stdout.strip()
            cmd("init", "-q")
            cmd("config", "user.name", "Fixture")
            cmd("config", "user.email", "fixture@example.invalid")
            (root / "proof.test.py").write_text("old\n")
            (root / "change.py").write_text("old\n")
            cmd("add", ".")
            cmd("commit", "-qm", "base")
            cmd("switch", "-qc", "feature/fixture")
            (root / "proof.test.py").write_text("new proof\n")
            (root / "change.py").write_text("new implementation\n")
            git = publication.Git(root)
            planned_red = git.preview_tree(temporary, git.head(), ["proof.test.py"])
            planned_green = git.preview_tree(temporary, planned_red, ["change.py"])
            red = git.prepare_commit(temporary, ["proof.test.py"], "RED")
            self.assertEqual(red["tree"], planned_red)
            git.install_commit("feature/fixture", red)
            self.assertEqual(git.head(), red["head"])
            self.assertEqual(git.dirty(), ["change.py"])
            self.assertEqual(cmd("show", "HEAD:proof.test.py"), "new proof")
            self.assertEqual(cmd("show", "HEAD:change.py"), "old")
            green = git.prepare_commit(temporary, ["change.py"], "GREEN")
            self.assertEqual(green["tree"], planned_green)
            git.install_commit("feature/fixture", green)
            self.assertEqual(green["parent"], red["head"])
            self.assertEqual(git.dirty(), [])


class ScopeBindingTests(unittest.TestCase):
    def test_scope_request_must_match_reserved_owner_handoff_sequence_and_head(self):
        reservation = {"owner": "owner", "handoff": "handoff", "seq": 3,
                       "handoff_head": "h" * 64}
        request = {"proposal": {"task": "TASK", "owner": "owner", "handoff": "handoff", "seq": 3},
                   "handoff_head": "h" * 64}
        row = {"id": "scope", "request": json.dumps(request), "response": "{}", "closure": "{}"}
        for location, field, changed in (("proposal", "owner", "foreign"),
                                         ("proposal", "handoff", "foreign"),
                                         ("proposal", "seq", 4),
                                         ("request", "handoff_head", "x" * 64)):
            with self.subTest(field=field):
                current = json.loads(json.dumps(request))
                current["proposal" if location == "proposal" else "handoff_head"] = (
                    {**current["proposal"], field: changed} if location == "proposal" else changed)
                row["request"] = json.dumps(current)
                with patch.object(publication.graph, "build", return_value={"nodes": []}), \
                     patch.object(publication.runtime, "binding", return_value="source"), \
                     patch.object(publication.runtime, "connect", return_value=nullcontext(None)), \
                     patch.object(publication.scopes, "rows", return_value=[row]):
                    with self.assertRaisesRegex(graph.GraphError, "different publication handoff"):
                        publication.effect_evidence(Path("/private/tmp"), "TASK", "scope", reservation)

    def test_manifest_scope_requires_independent_exact_bytes_before_write_and_closed_application_after(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-manifest-review-", dir="/private/tmp") as temporary:
            root = Path(temporary)
            raw = b'{"schema":"brightpath-conformance/v3"}'
            after = {"sha256": hashlib.sha256(raw).hexdigest()}
            request = {"reviewer": "reviewer", "handoff_head": "h" * 64,
                       "proposal": {"task": "TASK", "owner": "owner", "handoff": "handoff", "seq": 0,
                                    "source_binding": "source", "graph_sha256": "g" * 64,
                                    "baseline": {},
                                    "capsule": {"changes": [{"path": publication.MANIFEST,
                                                             "after": after,
                                                             "after_base64": base64.b64encode(raw).decode()}]}}}
            row = {"id": "manifest-scope", "request": json.dumps(request), "response": "{}",
                   "request_sha": "r" * 64, "response_sha": "v" * 64,
                   "closure": None, "closure_sha": None}
            item = {"task": "TASK", "owner": "owner", "handoff": "handoff", "seq": 0,
                    "handoff_head": "h" * 64, "effect": {"evidence": {"scope": "effect-scope",
                        "graph_sha256": "g" * 64, "source_binding": "source"}}}
            active = {"id": "handoff", "owner": "owner", "seq": 0, "head_sha": "h" * 64}
            with patch.object(publication.graph, "build", return_value={"nodes": []}), \
                 patch.object(publication.graph, "validate", return_value=(
                     {"TASK": {"payload": {"write_paths": [publication.MANIFEST]}}}, {}, [])), \
                 patch.object(publication.runtime, "connect", return_value=nullcontext(None)), \
                 patch.object(publication.runtime, "binding", return_value="source"), \
                 patch.object(publication.handoffs, "current_record", return_value=active), \
                 patch.object(publication.scopes, "rows", return_value=[row]), \
                 patch.object(publication.policy, "review", return_value=True), \
                 patch.object(publication.workspace, "snapshot", return_value={}), \
                 patch.object(publication.workspace, "compare", return_value={"state": "NOT_APPLIED"}), \
                 patch.object(publication.workspace, "identity", return_value=after):
                with self.assertRaisesRegex(graph.GraphError, "bytes differ"):
                    publication.manifest_scope(root, root, item, "manifest-scope", raw + b"x", applied=False)
                proof = publication.manifest_scope(root, root, item, "manifest-scope", raw, applied=False)
                self.assertEqual(proof["review_sha256"], "v" * 64)
                with self.assertRaisesRegex(graph.GraphError, "no longer matches"):
                    publication.manifest_scope(root, root, item, "manifest-scope", raw, applied=None)
                with patch.object(publication.workspace, "compare", return_value={"state": "MATCHES_PROPOSAL"}):
                    self.assertEqual(publication.manifest_scope(root, root, item, "manifest-scope", raw,
                                                                applied=None)["review_sha256"], "v" * 64)
                with self.assertRaisesRegex(graph.GraphError, "closed"):
                    publication.manifest_scope(root, root, item, "manifest-scope", raw, applied=True)
                row["closure"] = json.dumps({"application": {"state": "MATCHES_PROPOSAL"}})
                row["closure_sha"] = "c" * 64
                self.assertEqual(publication.manifest_scope(root, root, item, "manifest-scope", raw,
                                                            applied=True)["closure_sha256"], "c" * 64)


class ManifestContractTests(unittest.TestCase):
    def test_full_v3_shape_clause_failure_hosted_claims_and_lifecycle_are_prevalidated(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-manifest-contract-", dir="/private/tmp") as temporary:
            root = Path(temporary)
            spec = root / publication.SPEC
            spec.parent.mkdir(parents=True)
            failure = "A deliberate exact failure in the reviewed clause proves the behavior is absent."
            spec.write_text("### INV-VERIFY-050 — Fixture\n\n**Applies to:** platform\n\n"
                            "**Normative:** The gate MUST reject an invalid PR.\n\n"
                            "**Falsified by:** " + failure + "\n\n**Why:** Source-bound checks matter.\n\n"
                            "**Enforced by:** The hosted validation workflow.\n")
            acceptance = {"requirement": "INV-VERIFY-050",
                          "reference": publication.SPEC + "#INV-VERIFY-050/Falsified-by",
                          "observable_failure": failure}
            digest = hashlib.sha256(publication.encoded([acceptance])).hexdigest()
            plan = {"clauses": ["INV-VERIFY-050"], "proof": {"test_path": PROOF,
                    "test_name": "known-failing-test", "test_blob_sha": "6" * 40,
                    "expected_failure_sha256": digest}, "source": {"repository": publication.REPOSITORY},
                    "mutation": {"files": [{"path": SOURCE}]}}
            item = {"effect": {"contract_plan": plan}, "base": BASE,
                    "commits": {"red": {"head": RED}, "green": {"head": GREEN, "tree": "3" * 40}},
                    "hosted": {"red": {"run_id": 101, "job_id": 201, "check_suite_id": 301},
                               "green": {"run_id": 102, "job_id": 202, "check_suite_id": 302}},
                    "pr": {"number": 17}}
            entry = {"requirement": "INV-VERIFY-050",
                     "acceptance_criterion": {"reference": acceptance["reference"],
                                              "observable_failure": failure},
                     "architecture_decision": {"status": "applicable",
                                               "reference": "docs/architecture/ADR/example.md#decision",
                                               "reason": None, "approver": None},
                     "implementation_task_and_changed_boundary": {"task_reference": "PR#17",
                                                                  "changed_paths": [SOURCE]},
                     "independent_test_or_review_evidence": {"binding": "manifest.source+proof+mutation+red+green",
                                                             "test_path": PROOF,
                                                             "test_name": "known-failing-test"},
                     "production_signal_and_threshold": {"status": "applicable",
                                                         "reference": "docs/ops/signal.md#threshold",
                                                         "threshold": "Error count <= 1 per hour",
                                                         "reason": None, "approver": None},
                     "rollback_containment_or_forward_recovery": {"mode": "rollback",
                        "control": "Revert the reviewed commit and re-run the hosted contract before merge.",
                        "reference": "docs/ops/recovery.md#rollback"}}
            manifest = {"schema": "brightpath-conformance/v3", "clauses": plan["clauses"],
                        "change_summary": "This exact change closes the reviewed platform verification failure.",
                        "lifecycle": [entry], "source": plan["source"], "proof": plan["proof"],
                        "mutation": plan["mutation"],
                        "red": {"run_id": 101, "job_id": 201, "check_suite_id": 301,
                                "head_sha": RED, "base_sha": BASE, "conclusion": "failure"},
                        "green": {"run_id": 102, "job_id": 202, "check_suite_id": 302,
                                  "head_sha": GREEN, "base_sha": BASE, "conclusion": "success"}}
            documents = {publication.SPEC: spec.read_text(),
                         "docs/architecture/ADR/example.md": "# Decision\n",
                         "docs/ops/signal.md": "# Threshold\n",
                         "docs/ops/recovery.md": "# Rollback\n"}
            blobs = {path: str(index + 1) * 40 for index, path in enumerate(documents)}
            fake_git = unittest.mock.Mock()
            fake_git.tree_entries.return_value = {path: {"sha": sha} for path, sha in blobs.items()}
            reverse = {sha: documents[path] for path, sha in blobs.items()}
            fake_git.run.side_effect = lambda *args: reverse[args[2]]
            self.assertEqual(publication.validate_manifest(json.dumps(manifest).encode(), item, root,
                                                           None, fake_git), manifest)
            manifest["extra"] = "unreviewed"
            with self.assertRaisesRegex(graph.GraphError, "complete planned v3"):
                publication.validate_manifest(json.dumps(manifest).encode(), item, root, None, fake_git)
            del manifest["extra"]
            manifest["green"]["job_id"] = 999
            with self.assertRaisesRegex(graph.GraphError, "hosted lineage"):
                publication.validate_manifest(json.dumps(manifest).encode(), item, root, None, fake_git)


class TrackedCommandTests(unittest.TestCase):
    def test_elapsed_progress_does_not_abort_or_repeat_command(self):
        process = unittest.mock.Mock()
        process.communicate.side_effect = [subprocess.TimeoutExpired(["git"], 30), (b"done", b"")]
        process.returncode = 0
        with patch.object(publication.subprocess, "Popen", return_value=process) as started, \
             patch.object(publication, "print"):
            self.assertEqual(publication.tracked_command(["git", "status"], env={}, operation="git status"),
                             (0, b"done", b""))
        self.assertEqual(started.call_count, 1)
        self.assertEqual(process.communicate.call_count, 2)

    def test_cancellation_terminates_child_and_preserves_caller_journal(self):
        process = unittest.mock.Mock()
        process.communicate.side_effect = [KeyboardInterrupt(), (b"", b"")]
        with patch.object(publication.subprocess, "Popen", return_value=process):
            with self.assertRaises(KeyboardInterrupt):
                publication.tracked_command(["git", "push"], env={}, operation="git push")
        process.terminate.assert_called_once()


class HostedApiTests(unittest.TestCase):
    def test_pr_contract_is_dedicated_app_commit_status(self):
        hub = publication.GitHub()
        pull = pr("feature/fixture", ATTEST, "fixture")
        target = "https://github.com/" + publication.REPOSITORY + "/actions/runs/444"
        status = {"id": 333, "context": publication.PR_STATUS, "state": "success",
                  "description": "Trusted route and machine receipt verified", "target_url": target,
                  "created_at": "2026-09-23T12:01:00Z",
                  "creator": {"id": 888, "login": "brightpath-pr-spec[bot]"}}
        responses = {
            "repos/" + publication.REPOSITORY + "/actions/variables/PR_SPEC_APP_ID": {"value": "999"},
            "repos/" + publication.REPOSITORY + "/actions/variables/PR_SPEC_APP_SLUG": {"value": "brightpath-pr-spec"},
            "apps/brightpath-pr-spec": {"id": 999, "slug": "brightpath-pr-spec",
                                        "owner": {"id": 106546372, "login": "MILTONADINA"}},
            "users/brightpath-pr-spec%5Bbot%5D": {"id": 888, "type": "Bot",
                                                 "login": "brightpath-pr-spec[bot]"},
            "repos/" + publication.REPOSITORY + "/commits/" + ATTEST + "/status": {
                "sha": ATTEST, "statuses": [status]},
            "repos/" + publication.REPOSITORY + "/actions/runs/444": {
                "id": 444, "repository": {"id": publication.REPOSITORY_ID},
                "path": ".github/workflows/pr-spec-contract.yml", "event": "pull_request_target",
                "status": "completed", "conclusion": "success"},
        }
        with patch.object(hub, "api", side_effect=lambda method, path: responses[path]):
            self.assertEqual(hub.attestation_status(ATTEST, pull)["app_id"], 999)
            status["creator"]["id"] = 15368
            with self.assertRaisesRegex(graph.GraphError, "non-App"):
                hub.attestation_status(ATTEST, pull)
            status["creator"]["id"] = 888
            status["created_at"] = "2026-09-23T11:59:00Z"
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                hub.attestation_status(ATTEST, pull)

    def fixture(self, expected, opposite):
        branch = "feature/fixture"
        association = pr(branch, RED, "fixture")
        run = {"id": 101, "workflow_id": 9, "head_sha": RED, "event": "pull_request",
               "status": "completed", "conclusion": "failure", "path": publication.WORKFLOW,
               "head_branch": branch, "repository": {"id": publication.REPOSITORY_ID},
               "head_repository": {"id": publication.REPOSITORY_ID},
               "pull_requests": [association], "check_suite_id": 303}
        suite = {"id": 303, "head_sha": RED, "status": "completed", "conclusion": "failure",
                 "app": {"id": 15368, "slug": "github-actions"}, "pull_requests": [association]}
        jobs = {"jobs": [{"id": 202, "run_id": 101, "name": publication.JOB_NAME,
                          "head_sha": RED, "status": "completed", "conclusion": "failure",
                          "steps": [{"name": publication.STEP_NAME,
                                     "status": "completed", "conclusion": "failure"}]}]}
        prefix = "repos/" + publication.REPOSITORY + "/actions/runs/101"
        responses = {prefix: run, prefix + "/jobs?per_page=100": jobs,
                     "repos/" + publication.REPOSITORY + "/check-suites/303": suite}
        hub = publication.GitHub()
        return hub, responses, expected, opposite, branch

    def test_hosted_red_requires_exact_pr_association_and_fingerprint(self):
        expected = "BRIGHTPATH-CONFORMANCE/v3 RED clauses=INV-VERIFY-050"
        opposite = expected.replace(" RED ", " GREEN ")
        hub, responses, expected, opposite, branch = self.fixture(expected, opposite)
        with patch.object(hub, "api", side_effect=lambda method, path: responses[path]), patch.object(
                publication, "tracked_command", return_value=(
                    0, ("2026-09-23T12:00:00Z " + expected + "\n").encode(), b"")):
            result = hub.hosted(101, RED, BASE, 17, branch, "failure", 9, expected, opposite)
            self.assertEqual(result["job_id"], 202)
        responses["repos/" + publication.REPOSITORY + "/check-suites/303"]["pull_requests"][0]["base"]["sha"] = "f" * 40
        with patch.object(hub, "api", side_effect=lambda method, path: responses[path]), self.assertRaisesRegex(
                graph.GraphError, "authenticated"):
            hub.hosted(101, RED, BASE, 17, branch, "failure", 9, expected, opposite)
        responses["repos/" + publication.REPOSITORY + "/check-suites/303"]["pull_requests"][0]["base"]["sha"] = BASE
        with patch.object(hub, "api", side_effect=lambda method, path: responses[path]), patch.object(
                publication, "tracked_command", return_value=(
                    0, (expected + "\n" + opposite + "\n").encode(), b"")), self.assertRaisesRegex(
                    graph.GraphError, "fingerprint"):
            hub.hosted(101, RED, BASE, 17, branch, "failure", 9, expected, opposite)

    def test_branch_names_are_feature_only_and_final_checks_require_secret_scans_not_removed_sast(self):
        self.assertTrue(publication.BRANCH.fullmatch("feature/fixture"))
        for retired in ("fix/fixture", "chore/fixture", "release/fixture", "hotfix/fixture",
                        "dependabot/npm_and_yarn/fixture"):
            with self.subTest(branch=retired):
                self.assertIsNone(publication.BRANCH.fullmatch(retired))
        self.assertNotIn("sast-semgrep", publication.FINAL_CHECKS)
        for required in ("Secret & Credential Scanning", "Scan for secrets"):
            self.assertIn(required, publication.FINAL_CHECKS)

    def test_protected_branch_push_is_refused_at_git_boundary(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-protected-", dir="/private/tmp") as temporary:
            git = publication.Git(temporary)
            with self.assertRaisesRegex(graph.GraphError, "protected"):
                git.push("main", RED, None)
            with self.assertRaisesRegex(graph.GraphError, "protected"):
                git.install_commit("dev", {"head": RED, "parent": BASE})

    def test_final_hosted_checks_require_every_context_and_exact_pr_suite(self):
        hub = publication.GitHub()
        rows = []
        suites = {}
        for index, name in enumerate(sorted(publication.FINAL_CHECKS), 1):
            rows.append({"id": index, "name": name, "head_sha": ATTEST, "status": "completed",
                         "conclusion": "success", "app": {"id": 15368},
                         "check_suite": {"id": index + 100}})
            suites[index + 100] = {"id": index + 100, "head_sha": ATTEST,
                                   "app": {"id": 15368, "slug": "github-actions"},
                                   "pull_requests": [pr("feature/fixture", ATTEST, "fixture")]}
        def api(method, path):
            if "/check-runs?" in path:
                return {"total_count": len(rows), "check_runs": rows}
            return suites[int(path.rsplit("/", 1)[1])]
        with patch.object(hub, "api", side_effect=api):
            self.assertEqual(len(hub.final_checks(ATTEST, BASE, "feature/fixture", 17)), len(publication.FINAL_CHECKS))
            rows[0]["conclusion"] = "failure"
            with self.assertRaisesRegex(graph.GraphError, "unsuccessful"):
                hub.final_checks(ATTEST, BASE, "feature/fixture", 17)
            rows[0]["conclusion"] = "success"
            suites[101]["pull_requests"][0]["head"]["sha"] = GREEN
            with self.assertRaisesRegex(graph.GraphError, "associated"):
                hub.final_checks(ATTEST, BASE, "feature/fixture", 17)


if __name__ == "__main__":
    unittest.main()
