"""Real disposable Git repositories test proposal conformance, not permission."""
import copy
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_workspace as workspace


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-scope-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        (self.root / "src").mkdir()
        (self.root / "src/edit.txt").write_bytes(b"base\n")
        (self.root / "src/keep.txt").write_bytes(b"untouched\n")
        (self.root / ".gitignore").write_text("ignored/\n")
        workspace.git(self.root, "init", "-q")
        workspace.git(self.root, "add", ".")
        workspace.git(self.root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "initial")
        self.baseline = workspace.snapshot(self.root)

    def propose(self, changes=None, scope=None):
        return workspace.propose(self.baseline, scope or ["src/edit.txt"], changes or {"src/edit.txt": b"requested\n"})

    def compare(self, proposal):
        return workspace.compare(self.baseline, proposal, workspace.snapshot(self.root))

    def test_capture_is_read_only_and_stable(self):
        index = (self.root / ".git/index").read_bytes()
        self.assertEqual(workspace.snapshot(self.root), self.baseline)
        self.assertEqual((self.root / ".git/index").read_bytes(), index)
        self.assertEqual(self.baseline["dirty_paths"], [])

    def test_exact_proposed_change_never_grants_implementation_authority(self):
        proposal = self.propose()
        self.assertEqual(self.compare(proposal)["state"], "NOT_APPLIED")
        (self.root / "src/edit.txt").write_bytes(b"requested\n")
        result = self.compare(proposal)
        self.assertEqual(result["state"], "MATCHES_PROPOSAL")
        self.assertFalse(result["implementation_authority"])
        self.assertFalse(result["completion_authority"])

    def test_erasing_existing_user_edits_is_not_allowed_by_file_ownership(self):
        (self.root / "src/edit.txt").write_bytes(b"engineer edits\n")
        self.baseline = workspace.snapshot(self.root)
        proposal = self.propose({"src/edit.txt": b"engineer edits\nrequested addition\n"})
        self.assertTrue(proposal["changes"][0]["dirty_preservation_review_required"])
        (self.root / "src/edit.txt").write_bytes(b"base\n")
        result = self.compare(proposal)
        self.assertEqual(result["state"], "DIVERGED")
        self.assertEqual(result["violations"], ["src/edit.txt"])
        self.assertFalse(result["implementation_authority"])

    def test_dirty_preservation_requirement_cannot_be_cleared_in_proposal(self):
        (self.root / "src/edit.txt").write_bytes(b"engineer edits\n")
        self.baseline = workspace.snapshot(self.root)
        proposal = self.propose()
        proposal["changes"][0]["dirty_preservation_review_required"] = False
        with self.assertRaisesRegex(graph.GraphError, "preservation"):
            self.compare(proposal)

    def test_assume_unchanged_and_skip_worktree_cannot_hide_dirty_content(self):
        for flag in ("--assume-unchanged", "--skip-worktree"):
            workspace.git(self.root, "update-index", flag, "src/edit.txt")
            (self.root / "src/edit.txt").write_bytes(b"hidden by status flag\n")
            value = workspace.snapshot(self.root)
            self.assertIn("src/edit.txt", value["dirty_paths"])
            self.assertNotEqual(value["files"]["src/edit.txt"], self.baseline["files"]["src/edit.txt"])

    def test_out_of_scope_changes_deletions_and_new_files_remain_visible(self):
        proposal = self.propose()
        (self.root / "src/keep.txt").unlink()
        (self.root / "src/unplanned.txt").write_bytes(b"not in proposal")
        result = self.compare(proposal)
        self.assertEqual(result["state"], "DIVERGED")
        self.assertEqual(result["violations"], ["src/keep.txt", "src/unplanned.txt"])

    def test_index_changes_reject_even_with_expected_after_image(self):
        proposal = self.propose()
        (self.root / "src/edit.txt").write_bytes(b"requested\n")
        workspace.git(self.root, "add", "src/edit.txt")
        self.assertIn("Git/root/index/ignore authority changed", self.compare(proposal)["violations"])

    def test_branch_change_rejects_even_with_unchanged_files(self):
        proposal = self.propose()
        workspace.git(self.root, "switch", "-c", "fixture-other")
        self.assertEqual(self.compare(proposal)["state"], "DIVERGED")

    def test_info_exclude_change_cannot_hide_new_out_of_scope_file(self):
        proposal = self.propose()
        with (self.root / ".git/info/exclude").open("a") as output:
            output.write("hidden.txt\n")
        (self.root / "hidden.txt").write_text("unplanned")
        current = workspace.snapshot(self.root)
        self.assertNotIn("hidden.txt", current["files"])
        self.assertEqual(workspace.compare(self.baseline, proposal, current)["state"], "DIVERGED")

    def test_gitignore_change_cannot_hide_new_out_of_scope_file(self):
        proposal = self.propose()
        (self.root / ".gitignore").write_text("ignored/\nhidden.txt\n")
        (self.root / "hidden.txt").write_text("unplanned")
        self.assertIn(".gitignore", self.compare(proposal)["violations"])

    def test_ignored_nested_gitignore_cannot_launder_out_of_scope_write(self):
        (self.root / ".gitignore").write_text("ignored/\n.gitignore\n")
        (self.root / "nested").mkdir()
        (self.root / "nested/.gitignore").write_text("# initial\n")
        self.baseline = workspace.snapshot(self.root)
        proposal = self.propose()
        (self.root / "nested/.gitignore").write_text("hidden.txt\n")
        (self.root / "nested/hidden.txt").write_text("out of scope\n")
        (self.root / "src/edit.txt").write_bytes(b"requested\n")
        current = workspace.snapshot(self.root)
        self.assertNotIn("nested/hidden.txt", current["files"])
        self.assertEqual(workspace.compare(self.baseline, proposal, current)["state"], "DIVERGED")

    def test_new_or_removed_ignored_control_is_still_a_baseline_change(self):
        (self.root / ".gitignore").write_text("ignored/\n.gitignore\n")
        (self.root / "ignored").mkdir()
        self.baseline = workspace.snapshot(self.root)
        proposal = self.propose()
        control = self.root / "ignored/.gitignore"
        control.write_text("hidden.txt\n")
        self.assertEqual(self.compare(proposal)["state"], "DIVERGED")
        self.baseline = workspace.snapshot(self.root)
        self.assertIn("ignored/.gitignore", self.baseline["ignore_inputs"])
        proposal = self.propose()
        control.unlink()
        self.assertEqual(self.compare(proposal)["state"], "DIVERGED")

    def test_ignore_control_drift_during_capture_is_refused(self):
        original = workspace.ignore_inputs
        calls = 0

        def moving(root, algorithm):
            nonlocal calls
            calls += 1
            if calls == 2:
                (root / ".gitignore").write_text("changed between observations\n")
            return original(root, algorithm)

        with patch.object(workspace, "ignore_inputs", side_effect=moving), self.assertRaisesRegex(graph.GraphError, "baseline capture"):
            workspace.snapshot(self.root)

    def test_case_variant_ignored_gitignore_is_refused(self):
        (self.root / ".gitignore").write_text("ignored/\n.GITIGNORE\n")
        (self.root / "nested").mkdir()
        (self.root / "nested/.GITIGNORE").write_text("hidden.txt\n")
        with self.assertRaisesRegex(graph.GraphError, "ignore-control"):
            workspace.snapshot(self.root)

    def test_ignored_embedded_repository_is_not_an_outer_ignore_control(self):
        nested = self.root / "ignored/vendor"
        nested.mkdir(parents=True)
        workspace.git(nested, "init", "-q")
        (nested / ".gitignore").write_text("private-to-nested-repo.txt\n")
        current = workspace.snapshot(self.root)
        self.assertEqual(current, self.baseline)

    def test_hardlinked_read_only_ignore_control_is_bound_not_a_write_target(self):
        (self.root / "ignored").mkdir()
        os.link(self.root / ".gitignore", self.root / "ignored/ignore-copy.txt")
        self.baseline = workspace.snapshot(self.root)
        proposal = self.propose()
        (self.root / "ignored/ignore-copy.txt").write_text("ignored/\nhidden.txt\n")
        self.assertEqual(self.compare(proposal)["state"], "DIVERGED")

    def test_environment_cannot_redirect_index_or_inject_git_config(self):
        with patch.dict(os.environ, {"GIT_INDEX_FILE": "/missing/alternate-index", "GIT_CONFIG_COUNT": "1",
                                     "GIT_CONFIG_KEY_0": "core.excludesFile", "GIT_CONFIG_VALUE_0": "/missing/ignore"}):
            self.assertEqual(workspace.snapshot(self.root), self.baseline)

    def test_outside_ignored_and_generated_targets_are_refused(self):
        for path in ("../escape.txt", "/tmp/escape.txt", "ignored/code.py", ".git/config",
                     "packages/dart-sdk/model.dart", "backend/openapi.json", "supabase/config.toml", ".gitignore"):
            with self.subTest(path=path), self.assertRaises(graph.GraphError):
                self.propose({path: b"unapproved"}, [path])

    def test_case_alias_is_refused(self):
        with self.assertRaisesRegex(graph.GraphError, "alias"):
            self.propose({"src/Edit.txt": b"alias"}, ["src/Edit.txt"])

    def test_symlink_and_hardlink_write_targets_are_refused(self):
        (self.root / "src/alias.txt").symlink_to(self.root / "src/edit.txt")
        with self.assertRaisesRegex(graph.GraphError, "symlink"):
            self.propose({"src/alias.txt": b"alias"}, ["src/alias.txt"])
        os.link(self.root / "src/edit.txt", self.root / "src/hard.txt")
        with self.assertRaisesRegex(graph.GraphError, "hardlinked"):
            self.propose()

    def test_actual_file_type_replacement_is_not_an_after_image(self):
        proposal = self.propose()
        (self.root / "src/edit.txt").unlink()
        (self.root / "src/edit.txt").symlink_to(self.root / "src/keep.txt")
        with self.assertRaises(graph.GraphError):
            self.compare(proposal)

    def test_post_change_hardlink_alias_is_refused_even_with_expected_bytes(self):
        proposal = self.propose()
        (self.root / "src/edit.txt").write_bytes(b"requested\n")
        (self.root / "ignored").mkdir()
        os.link(self.root / "src/edit.txt", self.root / "ignored/alias.txt")
        with self.assertRaisesRegex(graph.GraphError, "hardlinked"):
            self.compare(proposal)

    def test_stale_baseline_cannot_be_replaced_automatically(self):
        (self.root / "src/keep.txt").write_bytes(b"later engineer change")
        with self.assertRaisesRegex(graph.GraphError, "baseline already changed"):
            self.propose()
        self.assertEqual((self.root / "src/keep.txt").read_bytes(), b"later engineer change")

    def test_partial_application_is_not_completion(self):
        proposal = self.propose({"src/edit.txt": b"requested\n", "src/new.txt": b"new\n"}, ["src/edit.txt", "src/new.txt"])
        (self.root / "src/edit.txt").write_bytes(b"requested\n")
        result = self.compare(proposal)
        self.assertEqual(result["state"], "PARTIALLY_APPLIED")
        self.assertEqual(result["pending"], ["src/new.txt"])
        self.assertFalse(result["completion_authority"])

    def test_explicit_deletion_is_distinct_from_missing_or_noop_proposal(self):
        proposal = self.propose({"src/edit.txt": None})
        (self.root / "src/edit.txt").unlink()
        self.assertEqual(self.compare(proposal)["state"], "MATCHES_PROPOSAL")
        with self.assertRaises(graph.GraphError):
            workspace.propose(self.baseline, ["src/absent.txt"], {"src/absent.txt": None})

    def test_proposal_bytes_mode_and_authority_flags_cannot_be_substituted(self):
        original = self.propose()
        for field, value in (("mode", 0o777), ("size", 123), ("git_blob", "forged")):
            proposal = copy.deepcopy(original)
            proposal["changes"][0]["after"][field] = value
            with self.assertRaisesRegex(graph.GraphError, "digest mismatch"):
                self.compare(proposal)
        original["implementation_authority"] = True
        with self.assertRaisesRegex(graph.GraphError, "self-declared"):
            self.compare(original)

    def test_submodule_index_is_explicitly_unsupported_not_silently_skipped(self):
        head = workspace.git(self.root, "rev-parse", "HEAD").decode().strip()
        workspace.git(self.root, "update-index", "--add", "--cacheinfo", f"160000,{head},vendor/module")
        with self.assertRaisesRegex(graph.GraphError, "submodules"):
            workspace.snapshot(self.root)



class CatalogueBoundTests(unittest.TestCase):
    """Only the closed catalogue paths admit the 8 MiB bound; ordinary files keep 2 MiB."""

    CATALOGUE = "docs/product/PRODUCT_DEVELOPMENT_TASKS.json"
    MIB = 1024 * 1024

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-catalogue-bound-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        self.original = b"o" * (3 * self.MIB)
        for relative, raw in ((self.CATALOGUE, self.original), ("src/edit.txt", b"base\n")):
            (self.root / relative).parent.mkdir(parents=True, exist_ok=True)
            (self.root / relative).write_bytes(raw)
        workspace.git(self.root, "init", "-q")
        workspace.git(self.root, "add", ".")
        workspace.git(self.root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "initial")
        self.baseline = workspace.snapshot(self.root)

    def test_closed_catalogue_paths_and_bounds_are_exact(self):
        self.assertEqual(workspace.CATALOGUE_PATHS, frozenset({
            "docs/product/PRODUCT_DEVELOPMENT_TASKS.json", "docs/product/PRODUCT_TASK_BOUNDARIES.json"}))
        self.assertEqual(workspace.file_bound(self.CATALOGUE), 8 * self.MIB)
        self.assertEqual(workspace.file_bound("docs/product/PRODUCT_TASK_BOUNDARIES.json"), 8 * self.MIB)
        for ordinary in (None, "src/edit.txt", "docs/product/archive/PRODUCT_DEVELOPMENT_TASKS.json",
                         "docs/product/PRODUCT_DEVELOPMENT_TASKS.json.orig", "docs/architecture/BLUEPRINT_RECONCILIATION.json"):
            with self.subTest(path=ordinary):
                self.assertEqual(workspace.file_bound(ordinary), 2 * self.MIB)
        self.assertEqual(workspace.file_bound(self.CATALOGUE, generated=True), 16 * self.MIB)
        import base64
        self.assertEqual(workspace.encoded_bound(self.CATALOGUE), len(base64.b64encode(b"x" * (8 * self.MIB))))
        # Base64 has 3-byte granularity; the raw after-identity bound refuses 8 MiB + 1.
        self.assertGreater(len(base64.b64encode(b"x" * (8 * self.MIB + 3))), workspace.encoded_bound(self.CATALOGUE))

    def test_catalogue_after_image_above_ordinary_bound_is_proposed_and_compared(self):
        after = b"n" * (2 * self.MIB + 1)
        proposal = workspace.propose(self.baseline, [self.CATALOGUE], {self.CATALOGUE: after})
        change = proposal["changes"][0]
        self.assertEqual((change["before"]["size"], change["after"]["size"]), (len(self.original), len(after)))
        self.assertEqual(workspace.compare(self.baseline, proposal, workspace.snapshot(self.root))["state"], "NOT_APPLIED")
        (self.root / self.CATALOGUE).write_bytes(after)
        self.assertEqual(workspace.compare(self.baseline, proposal, workspace.snapshot(self.root))["state"], "MATCHES_PROPOSAL")

    def test_ordinary_and_lookalike_paths_keep_the_ordinary_bound(self):
        oversized = b"n" * (2 * self.MIB + 1)
        with self.assertRaisesRegex(graph.GraphError, "bounded bytes"):
            workspace.propose(self.baseline, ["src/edit.txt"], {"src/edit.txt": oversized})
        lookalike = "docs/product/archive/PRODUCT_DEVELOPMENT_TASKS.json"
        with self.assertRaisesRegex(graph.GraphError, "bounded bytes"):
            workspace.propose(self.baseline, [lookalike], {lookalike: oversized})
        # A caller that does not name the path never inherits the catalogue bound.
        with self.assertRaisesRegex(graph.GraphError, "bounded bytes"):
            workspace.after_identity(oversized, None, "sha1")

    def test_catalogue_bound_is_finite(self):
        with self.assertRaisesRegex(graph.GraphError, "bounded bytes"):
            workspace.propose(self.baseline, [self.CATALOGUE], {self.CATALOGUE: b"n" * (8 * self.MIB + 1)})
        exact = workspace.after_identity(b"n" * (8 * self.MIB), None, "sha1", path=self.CATALOGUE)
        self.assertEqual(exact["size"], 8 * self.MIB)

    def test_catalogue_rollback_and_historical_inverse_keep_the_same_bound(self):
        import hashlib
        import json
        from scripts.masterpiece import graph_repairs as repairs
        from scripts.masterpiece import graph_scope_policy as policy
        after = b"n" * (2 * self.MIB + 1)
        forward = workspace.propose(self.baseline, [self.CATALOGUE], {self.CATALOGUE: after})
        (self.root / self.CATALOGUE).write_bytes(after)
        current = workspace.snapshot(self.root)
        raw = json.dumps({"proposal": {"baseline": self.baseline, "capsule": forward, "task": "GRAPH-TASKS"}})
        root = {"id": "root-fixture", "request": raw, "request_sha": hashlib.sha256(raw.encode()).hexdigest()}
        delta, modes = repairs.rollback_delta(root, current, {"before_images": []})
        self.assertEqual(delta, {self.CATALOGUE: self.original})
        capsule = workspace.propose(current, list(delta), delta, restore_modes=modes)
        historical = {"synthetic": "historical-graph"}
        proposal = {"kind": "ENGINEERING_RECOVERY_PROPOSAL_ONLY", "task": "GRAPH-TASKS", "handoff": "fixture-handoff",
                    "owner": "fixture-owner", "seq": 0, "graph_sha256": graph.digest(historical),
                    "source_binding": "fixture-source", "baseline": current, "capsule": capsule,
                    "independent_scope_review_required": True, "implementation_authority": False,
                    "completion_authority": False}
        self.assertEqual(set(proposal), policy.PROPOSAL_FIELDS)
        row = {"id": "inverse-fixture", "request": json.dumps({"proposal": proposal, "recovery": {
            "historical_graph": historical, "outside_current_edits": []}})}
        # Synthetic seam: graph validation is not under test; the byte validators are real.
        with patch.object(repairs.graph, "validate", return_value=({}, {}, {})):
            self.assertIsNone(repairs._historical_inverse(None, row, root, root, [root, row], lambda _row: historical))


if __name__ == "__main__":
    unittest.main()
