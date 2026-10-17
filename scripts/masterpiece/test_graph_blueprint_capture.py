"""Bounded synthetic processes ONLY. No genuine review or anchor evidence.

Uses the actual canonical sealed process, event parser, reconciliation validator,
subject derivation and generator. Graph selection/lease/workspace observations
are explicit in-memory doubles; these cases do not run a graph runtime battery.
"""
import base64
import contextlib
import copy
import json
import io
import os
import signal
import time
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import graph_blueprint_capture as capture
from scripts.masterpiece import blueprint_reconciliation as bp
from scripts.masterpiece import blueprint_review as review
from scripts.masterpiece import control_plane as cp
from scripts.masterpiece import build_blueprint_task_catalog as catalog
from scripts.masterpiece.test_control_plane import FAKE_DETECTOR


# Only the existing bounded CLI --version/debug-models fixture is reused.
# No calibration input or pre-authored Blueprint review is used as a seed.
PROBE = FAKE_DETECTOR.split('arguments = sys.argv[1:]')[0]
SYNTHETIC = r'''
args = sys.argv[1:]
stdin = sys.stdin.read()
request = json.loads(pathlib.Path('subject/REQUEST.json').read_text())
inventory = json.loads(pathlib.Path('subject/INVENTORY.json').read_text())
identity = json.loads(stdin.splitlines()[-1])
for binding in inventory['files']:
    data = (pathlib.Path('subject/files') / binding['path']).read_bytes()
    assert hashlib.sha256(data).hexdigest() == binding['sha256']
result = dict(identity, span_reviews=inventory['span_reviews'],
    challenge_attestations=inventory['challenge_attestations'],
    findings=[], limitations=[], conclusion='APPROVED_FOR_ANCHOR')
MUTATION
payload = json.dumps(result, sort_keys=True, separators=(',', ':'))
pathlib.Path(args[args.index('-o') + 1]).write_text(payload + '\n')
events = [
    {'type': 'thread.started', 'thread_id': 'SYNTHETIC-TEST-NOT-REVIEW'},
    {'type': 'turn.started'},
    {'type': 'item.completed', 'item': {'id': 'synthetic', 'type': 'agent_message', 'text': payload}},
    {'type': 'turn.completed', 'usage': {key: 0 for key in
        ('input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
         'reasoning_output_tokens', 'total_tokens', 'codex_rollout_budget_units')}}]
for event in events:
    print(json.dumps(event, sort_keys=True, separators=(',', ':')))
'''


_STAT_NAMED = ('st_atime', 'st_mtime', 'st_ctime', 'st_atime_ns', 'st_mtime_ns', 'st_ctime_ns',
               'st_blocks', 'st_blksize', 'st_rdev', 'st_flags', 'st_gen', 'st_birthtime')


def _renumbered(result):
    fields = list(result[:10])
    fields[2] += 2  # st_dev only; inode, owner, size and times are unchanged
    return os.stat_result(fields, {name: getattr(result, name) for name in _STAT_NAMED if hasattr(result, name)})


@contextlib.contextmanager
def renumbered_volume():
    """Every stat in this process reports a new device number for the same files.

    This is what an APFS remount after a reboot looks like. Records written
    before entry keep the old number, so the block reads evidence back as a
    process started after the reboot would.
    """
    real_stat, real_lstat, real_fstat = os.stat, os.lstat, os.fstat
    with patch.object(os, 'stat', lambda *a, **k: _renumbered(real_stat(*a, **k))), \
            patch.object(os, 'lstat', lambda *a, **k: _renumbered(real_lstat(*a, **k))), \
            patch.object(os, 'fstat', lambda *a, **k: _renumbered(real_fstat(*a, **k))):
        yield


@contextlib.contextmanager
def renumbered_lock(directory):
    """Only the store's execution.lock reports a new device number.

    This isolates the retained lease comparison. A whole-volume renumbering
    also changes the detector tool identities that capture and initial-capture
    reconciliation still recapture (deferred STOREID-REBOOT-003), so those
    paths stay fail-closed after a real reboot until that is fixed separately.
    """
    inode = (Path(directory) / 'execution.lock').stat().st_ino
    real_stat, real_lstat, real_fstat = os.stat, os.lstat, os.fstat
    shift = lambda result: _renumbered(result) if result.st_ino == inode else result
    with patch.object(os, 'stat', lambda *a, **k: shift(real_stat(*a, **k))), \
            patch.object(os, 'lstat', lambda *a, **k: shift(real_lstat(*a, **k))), \
            patch.object(os, 'fstat', lambda *a, **k: shift(real_fstat(*a, **k))):
        yield


def replace_lock(directory):
    """Re-create execution.lock with the same bytes and mode; it gets a new inode."""
    lock = directory / 'execution.lock'
    replacement = directory / 'execution.lock.replacement'
    replacement.write_bytes(lock.read_bytes())
    replacement.chmod(0o600)
    before = lock.stat().st_ino
    os.replace(replacement, lock)
    if lock.stat().st_ino == before:
        raise AssertionError('fixture lock replacement kept its inode')


class CaptureTests(unittest.TestCase):
    def setUp(self):
        self.base = Path(tempfile.mkdtemp(prefix="blueprint-capture-test-")).resolve()
        self.root = self.base / "source"
        self.root.mkdir()
        self.directory = self.base / "evidence"
        self.directory.mkdir(mode=0o700)
        (self.directory / 'execution.lock').touch(mode=0o600)
        self.head = "synthetic-head"
        self.make_candidate()
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        for obj, name, value in (
                (tempfile, "tempdir", str(self.base)),
                (capture.graph, "ROOT", self.root),
                (capture.runtime, "safe_directory", lambda p: Path(p).resolve()),
                (capture.runtime, "rows", lambda p: []),
                (capture.runtime, "storage_growth", lambda p: None),
                (capture, "context", self.observation),
                (capture.workspace, "snapshot", lambda root: self.baseline()),
                (capture.workspace, "ignored", lambda root, path: False)):
            self.stack.enter_context(patch.object(obj, name, value))
        from scripts.masterpiece import graph_execution
        self.stack.enter_context(patch.object(graph_execution, 'live_groups', return_value=[]))
        # This synthetic authority fixture has no canonical reservation ledger.
        # Keep the real lease/capture fences; declare its empty reservation seam.
        self.stack.enter_context(patch.object(graph_execution, 'reservation_fences', return_value=[]))

    def put(self, relative, data):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def make_candidate(self, chapter_count=2):
        blueprint = ''.join(f"# Chapter {i}\nA tenant can recover durable import {i}.\n" for i in range(chapter_count)).encode()
        ledger = f"<!-- {bp.LEDGER_STATUS_MARKER}: COMPLETE -->\n".encode()
        manifest = bp.build_incomplete_manifest(blueprint, bp.incomplete_ledger_marker())
        manifest.update(status="COMPLETE", preparer_id="synthetic-preparer", ledger={
            "path": bp.CANONICAL_LEDGER_PATH, "sha256": bp.sha256_bytes(ledger), "status": "COMPLETE"})
        manifest["candidates"] = []
        trace_path = "docs/product/trace.md"
        trace = b"REQ-1 AC-1 ADR-1 BOUNDARY-1 EVIDENCE-1 SIGNAL-1 RECOVERY-1\n"
        def binding(identifier):
            return {"id": identifier, "path": trace_path, "sha256": bp.sha256_bytes(trace)}
        for index, segment in enumerate(manifest["segments"], 1):
            span = segment["spans"][0]
            cid = f"BP-CAND-{index:04d}"
            span.update(classification="NORMATIVE", candidate_ids=[cid],
                        classification_rationale="Synthetic observable requirement for parser tests.")
            manifest["candidates"].append({"id": cid, "source_span_ids": [span["id"]],
                "statement_sha256": span["sha256"], "disposition": "ACCEPTED",
                "authoritative_outcome": "Synthetic durable operation test", "requirement": binding("REQ-1"),
                "acceptance_criteria": [binding("AC-1")], "architecture_decisions": [binding("ADR-1")],
                "implementation_boundaries": [binding("BOUNDARY-1")], "independent_evidence": [binding("EVIDENCE-1")],
                "production_signals": [binding("SIGNAL-1")], "recovery_controls": [binding("RECOVERY-1")],
                "successor": None, "reason": None, "blocking_phase": None, "owner_decision": None})
        self.put(bp.CANONICAL_BLUEPRINT_PATH, blueprint)
        self.put(bp.CANONICAL_LEDGER_PATH, ledger)
        self.put(bp.CANONICAL_MANIFEST_PATH, capture.encoded(bp.seal_manifest(manifest)))
        self.put(trace_path, trace)
        self.put(catalog.REGISTER_PATH, b"requirement_id,acceptance_ids,source_refs,disposition\nREQ-1,AC-1,BLUEPRINT.md\xc2\xa71,ACCEPTED\n")
        self.put(catalog.PRODUCT_SPEC_PATH, b"Synthetic product spec REQ-1 AC-1\n")
        self.put(catalog.CATALOG_PATH, catalog.catalogue_bytes(self.root))

    def baseline(self):
        files = {}
        for path in self.root.rglob("*"):
            if path.is_file():
                files[path.relative_to(self.root).as_posix()] = capture.workspace.after_identity(
                    path.read_bytes(), {"mode": path.stat().st_mode & 0o7777}, "sha1")
        return {"root": str(self.root), "files": files, "dirty_paths": [], "ignore_inputs": {}, "git": {"object_format": "sha1"}}

    def observation(self, directory, owner, identifier, seq):
        if (owner, identifier, seq) != ("synthetic-owner", "synthetic-handoff", 0):
            capture.fail("synthetic ownership mismatch")
        return {"owner": owner, "handoff": identifier, "seq": seq, "head_sha": self.head,
                "graph_sha256": "a" * 64, "source_binding": capture.identity(self.baseline()),
                "control": {"synthetic": True}, "baseline": self.baseline()}

    def configure(self, mutation="pass"):
        executable = self.base / "synthetic-detector"
        executable.write_text(PROBE + "\nimport hashlib\n" + SYNTHETIC.replace("MUTATION", mutation))
        executable.chmod(0o700)
        auth = self.base / "dedicated-auth"
        home = self.base / "empty-home"
        auth.mkdir()
        home.mkdir()
        (auth / "auth.json").write_text('{"synthetic_fixture":"NOT_A_CREDENTIAL"}\n')
        contract = cp.create_detector_execution_contract(executable, bp.sha256_bytes(executable.read_bytes()),
            cp.DETECTOR_CODEX_VERSION, home, auth)
        path = self.base / "detector-contract.json"
        path.write_bytes(capture.encoded(contract))
        self.binding = {"path": str(path), "sha256": bp.sha256_bytes(path.read_bytes())}
        return contract

    def prepare(self, reviewer="synthetic-reviewer"):
        return capture.prepare(self.directory, "synthetic-owner", "synthetic-handoff", 0, reviewer, self.binding)

    def run_capture(self, mutation="pass"):
        self.configure(mutation)
        prepared = self.prepare()
        result = capture.execute(self.directory, prepared["request_id"], prepared["request_sha256"])
        path = capture.request_path(self.directory, prepared["request_id"])
        return prepared, result, path

    def test_no_review_first_candidate(self):
        manifest, files, _subject = capture.candidate(self.root)
        self.assertIsNone(manifest["independent_review"])
        self.assertEqual(bp.validate_repository(self.root, mode="structure")["status"], "COMPLETE")
        with self.assertRaises(review.BlueprintReviewError):
            review.derive_subject(files[bp.CANONICAL_MANIFEST_PATH], files[bp.CANONICAL_BLUEPRINT_PATH],
                bound_file_payloads={p: b for p, b in files.items() if p.startswith("docs/") and p != bp.CANONICAL_MANIFEST_PATH})

    def test_real_synthetic_capture_import_structure_not_anchor(self):
        before = self.baseline()
        prepared, result, path = self.run_capture()
        proposal = capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        self.assertEqual(self.baseline(), before)
        self.assertFalse(proposal["implementation_authority"])
        self.assertTrue(proposal["independent_scope_review_required"])
        changes = {c["path"]: base64.b64decode(c["after_base64"]) for c in proposal["capsule"]["changes"]}
        self.assertEqual(set(changes), {bp.CANONICAL_MANIFEST_PATH, catalog.CATALOG_PATH, capture.EVIDENCE, capture.CAPTURE})
        manifest = bp.strict_json(changes[bp.CANONICAL_MANIFEST_PATH], "after-image")
        _original, files, _subject = capture.candidate(self.root)
        bound = {p: b for p, b in files.items() if p not in {bp.CANONICAL_MANIFEST_PATH, bp.CANONICAL_BLUEPRINT_PATH}}
        bound.update({p: changes[p] for p in (capture.EVIDENCE, capture.CAPTURE)})
        self.assertEqual(bp.validate_manifest_data(manifest, files[bp.CANONICAL_BLUEPRINT_PATH], mode="structure", bound_file_payloads=bound)["status"], "COMPLETE")
        review.derive_subject(changes[bp.CANONICAL_MANIFEST_PATH], files[bp.CANONICAL_BLUEPRINT_PATH], bound_file_payloads=bound)
        with self.assertRaisesRegex(bp.BlueprintReconciliationError, "trusted fresh-process"):
            bp.validate_manifest_data(manifest, files[bp.CANONICAL_BLUEPRINT_PATH], mode="anchor", bound_file_payloads=bound)
        self.assertEqual(capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"]), proposal)
        self.assertTrue(list(path.glob("refusal-*.json")))
        old = bp.strict_json((self.root / catalog.CATALOG_PATH).read_bytes(), "before")
        new = bp.strict_json(changes[catalog.CATALOG_PATH], "after")
        self.assertEqual(old["tasks"], new["tasks"])

    def test_missing_duplicate_stale_span_and_challenges(self):
        self.configure()
        prepared = self.prepare()
        request = capture.load(capture.request_path(self.directory, prepared["request_id"]) / "request.json")
        valid = dict(request_sha256=capture.identity(request), nonce=request["nonce"],
            subject_sha256=request["subject"]["subject_sha256"], preparer_id=request["preparer_id"], reviewer=request["reviewer"],
            span_reviews=request["subject"]["span_reviews"], challenge_attestations=list(bp.REVIEW_CHALLENGES),
            findings=[], limitations=[], conclusion="APPROVED_FOR_ANCHOR")
        mutations = [lambda v: v["span_reviews"].pop(),
            lambda v: v["span_reviews"].append(v["span_reviews"][0]),
            lambda v: v["span_reviews"].reverse(),
            lambda v: v["span_reviews"][0].update(subject_sha256="0" * 64),
            lambda v: v["challenge_attestations"].pop(), lambda v: v["limitations"].append("unreviewed"),
            lambda v: v["findings"].append("unresolved"), lambda v: v.update(nonce="0" * 64),
            lambda v: v.update(reviewer=request["preparer_id"]), lambda v: v.update(fresh_process=True)]
        for mutate in mutations:
            with self.subTest(mutate=mutate):
                value = copy.deepcopy(valid)
                mutate(value)
                with self.assertRaises(capture.graph.GraphError):
                    capture.validate_response(value, request)

    def test_source_and_terminal_owner_drift(self):
        prepared, result, path = self.run_capture()
        self.head = "changed-owner-head"
        with self.assertRaisesRegex(capture.graph.GraphError, "drifted"):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        self.head = "synthetic-head"
        self.put("docs/product/trace.md", b"changed trace\n")
        with self.assertRaises((ValueError, OSError)):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        self.assertFalse((path / "import-proposal.json").exists())

    def test_distinct_reviewer_and_no_status_flip(self):
        self.configure()
        for reviewer_id in ("synthetic-owner", "synthetic-preparer"):
            with self.assertRaisesRegex(capture.graph.GraphError, "reviewer"):
                self.prepare(reviewer_id)
        raw = capture.load(self.root / bp.CANONICAL_MANIFEST_PATH)
        raw["status"] = "INCOMPLETE"
        self.put(bp.CANONICAL_MANIFEST_PATH, capture.encoded(bp.seal_manifest(raw)))
        with self.assertRaisesRegex(capture.graph.GraphError, "already COMPLETE"):
            self.prepare()

    def test_substituted_capture_process_and_executable(self):
        prepared, result, path = self.run_capture()
        for name in ("events.ndjson", "artifact.json", "launch.json", "intent.json"):
            original = (path / name).read_bytes()
            (path / name).write_bytes(original + b" ")
            with self.assertRaisesRegex(capture.graph.GraphError, "substituted"):
                capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
            (path / name).write_bytes(original)
        terminal = capture.load(path / "terminal.json")
        for key, value in (("exit_code", 1), ("argv", ["/bin/sh", "-c", "true"]), ("environment_sha256", "0" * 64)):
            modified = copy.deepcopy(terminal)
            modified["process"][key] = value
            (path / "terminal.json").write_bytes(capture.encoded(modified))
            with self.assertRaises(capture.graph.GraphError):
                capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], capture.identity(modified))
        (path / "terminal.json").write_bytes(capture.encoded(terminal))
        (self.base / "synthetic-detector").write_text("substituted executable\n")
        with self.assertRaises(ValueError):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])

    def test_failed_partial_duplicate_execution(self):
        self.configure("print('partial stdout', flush=True); sys.exit(7)")
        prepared = self.prepare()
        path = capture.request_path(self.directory, prepared["request_id"])
        with self.assertRaisesRegex(capture.graph.GraphError, "process failed"):
            capture.execute(self.directory, prepared["request_id"], prepared["request_sha256"])
        self.assertEqual(capture.load(path / "failure.json")["exit_code"], 7)
        self.assertIn(b"partial stdout", (path / "events.ndjson").read_bytes())
        with self.assertRaisesRegex(capture.graph.GraphError, "fenced"):
            capture.execute(self.directory, prepared["request_id"], prepared["request_sha256"])
        with self.assertRaisesRegex(capture.graph.GraphError, "fenced"):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], "0" * 64)
        self.assertFalse((path / "terminal.json").exists())

    def test_parent_interruption_fences_new_capture(self):
        self.configure()
        prepared = self.prepare()
        path = capture.request_path(self.directory, prepared["request_id"])
        capture.write_new(path / "intent.json", {"SYNTHETIC_PARTIAL_PARENT": True})
        self.head = "new-head"
        with self.assertRaisesRegex(capture.graph.GraphError, "interrupted prior"):
            self.prepare()

    def test_duplicate_success_and_false_fresh_process(self):
        prepared, result, path = self.run_capture()
        with self.assertRaisesRegex(capture.graph.GraphError, "duplicate"):
            capture.execute(self.directory, prepared["request_id"], prepared["request_sha256"])
        with self.assertRaisesRegex(capture.graph.GraphError, "already exists"):
            self.prepare()
        (path / "terminal.json").write_bytes(capture.encoded({"fresh_process": True, "state": "CAPTURED"}))
        with self.assertRaises(capture.graph.GraphError):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])

    def test_legacy_success_replay_remains_strict(self):
        prepared, _result, path = self.run_capture()
        request = capture.load(path / 'request.json')
        result = capture.load(path / 'terminal.json')
        original = {name: capture.load(path / name) for name in ('intent.json', 'terminal.json')}
        capture.write_new(path / 'synthetic-before-legacy.json', original)
        # Actual synthetic output projected into the frozen successful wire shape.
        legacy = {k: original['intent.json'][k] for k in ('request_sha256', 'nonce', 'stdin_sha256')}
        (path / 'intent.json').write_bytes(capture.encoded(legacy))
        for name in ('owned.json', 'ack.json', 'exec.json'):
            result['hashes'].pop(name)
        result['hashes']['intent.json'] = bp.sha256_bytes((path / 'intent.json').read_bytes())
        (path / 'terminal.json').write_bytes(capture.encoded(result))
        self.assertEqual(capture.replay(path, request, capture.identity(result))[0], result)
        legacy['parent'] = {'caller_supplied': True}
        (path / 'intent.json').write_bytes(capture.encoded(legacy))
        result['hashes']['intent.json'] = bp.sha256_bytes((path / 'intent.json').read_bytes())
        (path / 'terminal.json').write_bytes(capture.encoded(result))
        with self.assertRaisesRegex(ValueError, 'substituted'):
            capture.replay(path, request, capture.identity(result))

    def test_path_escapes_and_secret_disclosure(self):
        for path in ("../escape", "/tmp/escape", "docs/../escape", "backend/.env", "docs/secrets.json", "docs/auth.json"):
            with self.assertRaises(ValueError):
                capture.source_path(path)
        for request_id in ("../outside", "/tmp/outside", "a" * 63):
            with self.assertRaises(capture.graph.GraphError):
                capture.request_path(self.directory, request_id)
        (self.directory / "blueprint-capture").symlink_to(self.root, target_is_directory=True)
        with self.assertRaises(ValueError):
            capture.area(self.directory)

    def test_terminal_replay_precedes_publication(self):
        prepared, result, path = self.run_capture()
        original = capture.prospective
        def drift(*args):
            changes = original(*args)
            self.head = "late-checkpoint"
            return changes
        with patch.object(capture, "prospective", side_effect=drift), self.assertRaises(ValueError):
            capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        self.assertFalse((path / "import-proposal.json").exists())

    def test_declaration_is_separate_from_allocations(self):
        def node(identifier, payload, kind="task"):
            return dict(id=identifier, kind=kind, payload=payload, authority="engineering", priority=1, gaps=[])
        chapter_payload = copy.deepcopy(catalog.build_catalog(self.root)['tasks'][0])
        chapter_payload['work_kind'] = capture.chapters.WORK_KIND
        chapter = node(chapter_payload['id'], chapter_payload)
        task = node(capture.TASK, {"work_kind": capture.WORK_KIND, "package": catalog.PACKAGE,
                                 "write_paths": capture.WRITE_PATHS})
        package = node(catalog.PACKAGE, {}, "task")
        value = {"schema_version": 1, "execution": "bounded_engineering", "nodes": [chapter, task, package],
                 "edges": [{"from": capture.TASK, "to": chapter["id"], "type": "requires"},
                           {"from": catalog.PACKAGE, "to": capture.TASK, "type": "requires"}]}
        value["execution"] = next(iter(capture.graph.EXECUTION_MODES))
        capture.declaration(value)
        self.assertFalse(capture.chapters.is_reconciliation_task(task))
        task["payload"]["candidate_ids"] = ["BP-CAND-0001"]
        with self.assertRaises(ValueError):
            capture.declaration(value)

    def test_partial_response_from_real_process_retains_raw_refusal(self):
        self.configure("result['span_reviews'].pop()")
        prepared = self.prepare()
        path = capture.request_path(self.directory, prepared["request_id"])
        with self.assertRaisesRegex(ValueError, "incomplete"):
            capture.execute(self.directory, prepared["request_id"], prepared["request_sha256"])
        self.assertTrue((path / "artifact.json").exists())
        self.assertTrue((path / "events.ndjson").exists())
        self.assertTrue((path / "failure.json").exists())
        self.assertFalse((path / "terminal.json").exists())

    def test_retained_provenance_and_delivered_after_images(self):
        prepared, result, path = self.run_capture()
        proposal = capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        capture.scope_provenance(self.directory, proposal)
        changed = copy.deepcopy(proposal)
        changed["capsule"]["changes"][0]["after_base64"] = base64.b64encode(b"substituted").decode()
        with self.assertRaises(ValueError):
            capture.scope_provenance(self.directory, changed)
        # Explicit synthetic installation only, no graph execution authority.
        for image in proposal["capsule"]["changes"]:
            self.put(image["path"], base64.b64decode(image["after_base64"]))
        self.assertEqual(capture.completion_ready(self.root, self.directory)["status"], "COMPLETE")
        with self.assertRaisesRegex(ValueError, "trusted fresh-process"):
            bp.validate_repository(self.root, mode="anchor")
        (path / "events.ndjson").write_bytes(b"substituted\n")
        with self.assertRaises(ValueError):
            capture.completion_ready(self.root, self.directory)

    def test_prospective_generator_rejects_widened_inputs(self):
        with self.assertRaisesRegex(ValueError, "escaped"):
            catalog.catalogue_bytes(self.root, payloads={catalog.REGISTER_PATH: b"unauthorized change"})

    def test_exact_27_allocations_survive_real_synthetic_import(self):
        self.make_candidate(chapter_count=27)
        before = capture.load(self.root / catalog.CATALOG_PATH)
        self.assertEqual(len(before["tasks"]), 27)
        prepared, result, path = self.run_capture()
        proposal = capture.import_proposal(self.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        raw = next(c["after_base64"] for c in proposal["capsule"]["changes"] if c["path"] == catalog.CATALOG_PATH)
        after = bp.strict_json(base64.b64decode(raw), "27-task after-image")
        self.assertEqual(before["tasks"], after["tasks"])
        allocated = [c for task in after["tasks"] for c in task["candidate_ids"]]
        self.assertEqual(len(allocated), len(set(allocated)))
        self.assertNotIn(capture.TASK, [t["id"] for t in after["tasks"]])


class MatrixTests(unittest.TestCase):
    def test_missing_selected_matrix_fails_without_launch(self):
        with patch.object(capture.controller, "next_work", return_value={"action": "BLOCKED"}), \
                patch.object(cp, "run_blueprint_review") as run, self.assertRaises(ValueError):
            capture.matrix_handoff(Path("/synthetic"), {})
        run.assert_not_called()

    def test_missing_actual_producer_inputs_refuses(self):
        with self.assertRaisesRegex(ValueError, "five pinned"):
            capture.matrix_inputs({"fresh_process": True})

    def test_adapter_calls_canonical_stages_only_and_retains_failure(self):
        with contextlib.nullcontext(tempfile.mkdtemp(prefix="synthetic-matrix-adapter-")) as tmp, contextlib.ExitStack() as stack:
            base = Path(tmp).resolve()
            rd = base / "round"
            dc = base / "detector.json"
            dc.write_bytes(b"{}\n")
            spec = {"round_dir": str(rd), "round": 1, "raw_mode": "fresh_sweep", "mode": "fresh_sweep",
                    "frozen_matrix": False, **{k: {"path": str(dc), "sha256": bp.sha256_bytes(dc.read_bytes())} for k in capture.MATRIX_BINDINGS}}
            selected = {"synthetic": True}
            stack.enter_context(patch.object(capture.runtime, "safe_directory", lambda p: Path(p)))
            stack.enter_context(patch.object(capture.runtime, "lease", lambda p: contextlib.nullcontext()))
            stack.enter_context(patch.object(capture, "matrix_handoff", return_value={"selection": selected}))
            stack.enter_context(patch.object(capture, "matrix_selection", return_value=selected))
            stack.enter_context(patch.object(capture.handoffs, "assert_no_processes"))
            calls = []
            def producer(*args, **kwargs):
                calls.append("plan")
                (rd / "_run-plan.json").write_bytes(b"{}\n")
            def calibrate(*args, **kwargs):
                calls.append("calibration")
                (rd / "_detector-calibration.json").write_bytes(b"{}\n")
            stack.enter_context(patch.object(cp, "create_detector_run_plan", autospec=True, side_effect=producer))
            stack.enter_context(patch.object(cp, "run_detector_calibration", autospec=True, side_effect=calibrate))
            stack.enter_context(patch.object(cp, "create_detector_admission", autospec=True, side_effect=lambda *a: calls.append("admission")))
            stack.enter_context(patch.object(cp, "create_blueprint_review_execution_contract", autospec=True, side_effect=lambda *a: calls.append("contract") or {}))
            stack.enter_context(patch.object(cp, "run_blueprint_review", autospec=True, side_effect=lambda *a: calls.append("review")))
            stack.enter_context(patch.object(cp, "validate_blueprint_review_receipt", autospec=True, side_effect=lambda *a, **k: calls.append("replay") or {"synthetic": True}))
            result = capture.matrix_run(base, spec)
            self.assertEqual(calls, ["plan", "calibration", "admission", "contract", "review", "replay"])
            self.assertFalse(result["ordinary_sweep_launched"])
            self.assertFalse((base / ".run-round.lock").exists())
            # This is adapter-call coverage; none of these doubles is calibration/review evidence.
            with self.assertRaises(FileExistsError):
                capture.matrix_run(base, spec)
            self.assertFalse((rd / "_graph-matrix-failure.json").exists())


class RecoveryTests(CaptureTests):
    """Real owned processes/leases; source, graph and ownership remain synthetic."""

    # Reuse fixtures, not inherited test discovery/execution.
    def wait_for(self, predicate, seconds=8):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if predicate():
                return
            time.sleep(.02)
        self.fail('owned synthetic fixture did not reach its bounded boundary')

    def child(self, prepared, stop=None):
        marker = self.base / ('boundary-' + (stop or 'exit'))
        pid = os.fork()
        if pid == 0:
            def pause(name):
                if name == stop:
                    marker.write_text(name)
                    # Bounded escape for a failed test; no external process is signalled.
                    time.sleep(12)
            try:
                with patch.object(capture, 'point', side_effect=pause):
                    value = capture.execute(self.directory, prepared['request_id'], prepared['request_sha256'])
                capture.write_new(self.base / 'fixture-outcome.json', value)
                os._exit(0)
            except BaseException as error:
                capture.write_new(self.base / 'fixture-outcome.json', {'synthetic_error': type(error).__name__})
                os._exit(1)
        self.addCleanup(self.reap_owned, pid)
        if stop:
            self.wait_for(marker.exists)
        return pid

    def reap_owned(self, pid):
        try:
            got, _ = os.waitpid(pid, os.WNOHANG)
            if not got:
                # Only the exact still-unreaped fork owned by this test is signalled.
                os.kill(pid, signal.SIGKILL)
                os.waitpid(pid, 0)
        except ChildProcessError:
            pass

    def interrupted(self, phase, mutation='pass'):
        self.configure(mutation)
        prepared = self.prepare()
        pid = self.child(prepared, phase)
        path = capture.request_path(self.directory, prepared['request_id'])
        self.reap_owned(pid)
        return prepared, path

    def quiescent(self, path):
        def released():
            try:
                with capture.runtime.lease(self.directory, admit_work=False, capture_recovery=path.name):
                    return True
            except ValueError:
                return False
        self.wait_for(released)

    def reconcile_request(self, prepared):
        return capture.reconcile(self.directory, prepared['request_id'], prepared['request_sha256'])

    def test_interruption_before_launch_and_before_handshake(self):
        for phase in ('after_intent', 'before_handshake', 'after_ack_record'):
            with self.subTest(phase=phase):
                if phase != 'after_intent':
                    # A fresh source/contract fixture, never removal of retained history.
                    fixture = RecoveryTests('test_interruption_before_launch_and_before_handshake')
                    fixture.setUp()
                    self.addCleanup(fixture.doCleanups)
                else:
                    fixture = self
                prepared, path = fixture.interrupted(phase)
                fixture.quiescent(path)
                with self.assertRaisesRegex(ValueError, 'fenced'):
                    fixture.prepare()
                result = fixture.reconcile_request(prepared)
                self.assertEqual(result['state'], 'QUIESCENT_FAILED_OR_INDETERMINATE')
                self.assertFalse((path / 'exec.json').exists())
                self.assertFalse((path / 'terminal.json').exists())
                self.assertTrue((path / 'intent.json').exists())

    def test_after_handshake_live_child_and_duplicate_request(self):
        ready, release = self.base / 'model-ready', self.base / 'model-release'
        self.addCleanup(release.touch)
        mutation = (f"pathlib.Path({str(ready)!r}).write_text('synthetic'); "
                    f"\nimport time\nwhile not pathlib.Path({str(release)!r}).exists(): time.sleep(.02)")
        prepared, path = self.interrupted('after_handshake', mutation)
        self.wait_for(ready.exists)
        for operation in (self.prepare, lambda: capture.execute(self.directory, prepared['request_id'], prepared['request_sha256']),
                          lambda: self.reconcile_request(prepared)):
            with self.assertRaisesRegex(ValueError, 'RUNNING|fenced'):
                operation()
        release.touch()
        self.quiescent(path)
        self.reconcile_request(prepared)
        self.assertTrue((path / 'exec.json').exists())
        self.assertFalse((path / 'terminal.json').exists())

    def test_live_descendant_without_lease_still_fences(self):
        ready, release = self.base / 'descendant-ready', self.base / 'descendant-release'
        self.addCleanup(release.touch)
        mutation = f'''
import os,time
child = os.fork()
if child == 0:
    # Deliberately drop all inherited leases/streams. The retained session must fence.
    os.closerange(0, 4096)
    pathlib.Path({str(ready)!r}).write_text(str(os.getpid()))
    until = time.monotonic() + 12
    while not pathlib.Path({str(release)!r}).exists() and time.monotonic() < until: time.sleep(.02)
    os._exit(0)
print('retained partial synthetic output', flush=True)
'''
        self.configure(mutation)
        prepared = self.prepare()
        pid = self.child(prepared)
        self.wait_for(ready.exists)
        os.waitpid(pid, 0)
        path = capture.request_path(self.directory, prepared['request_id'])
        with self.assertRaisesRegex(ValueError, 'fenced'):
            self.reconcile_request(prepared)
        self.assertIn(b'retained partial', (path / 'events.ndjson').read_bytes())
        release.touch()
        self.quiescent(path)
        self.reconcile_request(prepared)
        self.assertTrue((path / 'failure.json').exists())

    def test_lost_ack_replays_success_without_new_execution(self):
        prepared, path = self.interrupted('after_terminal')
        result = capture.load(path / 'terminal.json')
        before = capture.retained_inventory(path)
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            capture.execute(self.directory, prepared['request_id'], prepared['request_sha256'])
        with self.assertRaisesRegex(ValueError, 'successful terminal'):
            self.reconcile_request(prepared)
        proposal = capture.import_proposal(self.directory, prepared['request_id'], prepared['request_sha256'], capture.identity(result))
        self.assertEqual(proposal['kind'], 'ENGINEERING_PROPOSAL_ONLY')
        self.assertEqual(before, capture.retained_inventory(path))

    def failed_child(self):
        self.configure("print('failed partial retained', flush=True); sys.exit(7)")
        prepared = self.prepare()
        pid = self.child(prepared)
        os.waitpid(pid, 0)
        path = capture.request_path(self.directory, prepared['request_id'])
        self.assertEqual(capture.load(path / 'failure.json')['exit_code'], 7)
        return prepared, path

    def test_quiescent_failure_reconciliation_then_explicit_success(self):
        prepared, path = self.failed_child()
        before = capture.retained_inventory(path)
        result = self.reconcile_request(prepared)
        self.assertEqual(self.reconcile_request(prepared), result)
        self.assertEqual(capture.retained_inventory(path), before)
        # A new explicit admission pins a second synthetic tool/contract; the old
        # executable, contract, intent and failed bytes all remain untouched.
        new_tool = self.base / 'second-tool'
        new_tool.write_text(PROBE + '\nimport hashlib\n' + SYNTHETIC.replace('MUTATION', 'pass'))
        new_tool.chmod(0o700)
        contract = cp.create_detector_execution_contract(new_tool, bp.sha256_bytes(new_tool.read_bytes()),
            cp.DETECTOR_CODEX_VERSION, self.base / 'empty-home', self.base / 'dedicated-auth')
        contract_path = self.base / 'second-contract.json'
        capture.write_new(contract_path, contract)
        self.binding = {'path': str(contract_path), 'sha256': bp.sha256_bytes(contract_path.read_bytes())}
        fresh = self.prepare()
        self.assertNotEqual(prepared['request_id'], fresh['request_id'])
        self.assertFalse((capture.request_path(self.directory, fresh['request_id']) / 'intent.json').exists())
        success = capture.execute(self.directory, fresh['request_id'], fresh['request_sha256'])
        proposal = capture.import_proposal(self.directory, fresh['request_id'], fresh['request_sha256'], success['terminal_sha256'])
        self.assertEqual(proposal['kind'], 'ENGINEERING_PROPOSAL_ONLY')
        self.assertEqual(capture.retained_inventory(path), before)

    def test_changed_source_owner_and_sealed_partial_evidence_refuse(self):
        prepared, path = self.failed_child()
        self.head = 'changed-owner-head'
        with self.assertRaisesRegex(ValueError, 'drifted'):
            self.reconcile_request(prepared)
        self.head = 'synthetic-head'
        source = self.root / 'docs/product/trace.md'
        before = source.read_bytes()
        source.write_bytes(before + b'changed synthetic source\n')
        with self.assertRaises(ValueError):
            self.reconcile_request(prepared)
        source.write_bytes(before)
        self.reconcile_request(prepared)
        (path / 'stderr.log').write_bytes(b'substituted partial evidence')
        with self.assertRaisesRegex(ValueError, 'sealed partial evidence'):
            self.prepare()

    def test_unrelated_pid_substitution_is_never_authority(self):
        prepared, path = self.failed_child()
        with patch.object(capture, 'census', side_effect=capture.graph.GraphError('unverifiable process census')):
            with self.assertRaisesRegex(ValueError, 'unverifiable'):
                self.reconcile_request(prepared)
        self.assertFalse((path / 'reconciled.json').exists())
        owned = capture.load(path / 'owned.json')
        original = (path / 'owned.json').read_bytes()
        unrelated = os.fork()
        if unrelated == 0:
            os.setsid()
            time.sleep(12)
            os._exit(0)
        self.addCleanup(self.reap_owned, unrelated)
        self.wait_for(lambda: capture.census().get(unrelated, {}).get('group') == unrelated)
        owned['process'] = capture.census()[unrelated]
        (path / 'owned.json').write_bytes(capture.encoded(owned))
        with self.assertRaisesRegex(ValueError, 'acknowledgement changed'):
            self.reconcile_request(prepared)
        self.assertIn(unrelated, capture.census())  # adapter did not signal the substitute
        (path / 'owned.json').write_bytes(original)
        self.reconcile_request(prepared)

    def test_reboot_renumbered_device_reconciles_but_replaced_lock_refuses(self):
        live = capture.lease_identity(self.directory)
        self.assertTrue(capture.lease_same_lock(self.directory, live))
        self.assertTrue(capture.lease_same_lock(self.directory, {**live, 'device': live['device'] + 2}))
        self.assertTrue(capture.lease_same_lock(self.directory, {**live, 'device': 0}))  # Zero is a valid history value.
        for refused in (None, [], {key: live[key] for key in ('inode', 'uid')}, {**live, 'path': 'lock'},
                        {**live, 'inode': live['inode'] + 1}, {**live, 'uid': live['uid'] + 1},
                        {**live, 'inode': True}, {**live, 'device': True}, {**live, 'uid': True},
                        {**live, 'device': str(live['device'])}, {**live, 'device': -1}):
            with self.subTest(refused=refused):
                self.assertFalse(capture.lease_same_lock(self.directory, refused))
        # After a reboot the lock has a new device number. Reconciliation still
        # finds the original lock by inode and owner and retires the fence.
        prepared, path = self.failed_child()
        recorded = capture.load(path / 'intent.json')['lease']
        with renumbered_lock(self.directory):
            self.assertNotEqual(capture.lease_identity(self.directory)['device'], recorded['device'])
            self.assertEqual(self.reconcile_request(prepared)['state'], 'QUIESCENT_FAILED_OR_INDETERMINATE')
            self.assertEqual(capture.fences(self.directory), [])
            with capture.runtime.lease(self.directory):
                pass
        # A replaced or re-created lock is a different lock: a child of the
        # original could still hold the old one, so recovery refuses.
        fixture = RecoveryTests('test_reboot_renumbered_device_reconciles_but_replaced_lock_refuses')
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        prepared, path = fixture.failed_child()
        replace_lock(fixture.directory)
        with self.assertRaisesRegex(ValueError, 'lease was substituted'):
            fixture.reconcile_request(prepared)
        self.assertFalse((path / 'reconciled.json').exists())
        with self.assertRaisesRegex(ValueError, 'fenced'):
            with capture.runtime.lease(fixture.directory):
                pass
        # A check a worker makes on the descriptor it inherited, against its own launch
        # intent, stays exact: a descriptor that reports another device is not that lease.
        request = {'nonce': 'synthetic-nonce'}; request_sha = capture.identity(request)
        worker = self.base / 'worker-lease-fixture'; worker.mkdir(mode=0o700)
        capture.write_new(worker / 'request.json', request)
        capture.write_new(worker / 'intent.json', {'request_sha256': request_sha,
                                                    'lease': capture.lease_identity(self.directory)})
        descriptor = os.open(self.directory / 'execution.lock', os.O_RDONLY)
        self.addCleanup(os.close, descriptor)
        real_fstat = os.fstat
        with patch.object(os, 'getpgrp', return_value=os.getpid()):
            with self.assertRaises(ValueError) as stopped:  # Exact: the check passes; the worker stops at its missing launch record.
                capture.owned_exec(worker, request_sha, -1, -1, [descriptor])
            self.assertNotIn('substituted lease', str(stopped.exception))
            only_the_lease = lambda fd, *a, **k: (_renumbered if fd == descriptor else lambda result: result)(real_fstat(fd, *a, **k))
            with patch.object(os, 'fstat', only_the_lease), \
                    self.assertRaisesRegex(ValueError, 'worker inherited a substituted lease'):
                capture.owned_exec(worker, request_sha, -1, -1, [descriptor])


# Inheritance shares setup/helpers only; each recovery case runs once.
for _case in unittest.defaultTestLoader.getTestCaseNames(CaptureTests):
    setattr(RecoveryTests, _case, None)


class IntegrationTests(unittest.TestCase):
    def test_primary_cli_reconciliation_and_runtime_fences(self):
        fixture = RecoveryTests('test_quiescent_failure_reconciliation_then_explicit_success')
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        prepared, path = fixture.failed_child()
        with self.assertRaisesRegex(ValueError, 'fenced'):
            with capture.runtime.lease(fixture.directory, admit_work=False):
                self.fail('common writer lease bypassed interrupted capture')
        with patch.object(capture.controller, 'control_snapshot', return_value={}):
            primary = capture.controller.next_work(fixture.directory)
        self.assertEqual(primary['action'], 'RECONCILE_BLUEPRINT_CAPTURE')
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            status = capture.graph.main(['blueprint-capture-reconcile', '--evidence-dir', str(fixture.directory),
                                         '--request-id', prepared['request_id'], '--request-sha', prepared['request_sha256']])
        self.assertIn(status, (None, 0))
        self.assertEqual(json.loads(output.getvalue())['state'], 'QUIESCENT_FAILED_OR_INDETERMINATE')
        self.assertTrue((path / 'reconciled.json').exists())
        with capture.runtime.lease(fixture.directory):
            pass

    def test_scope_ceiling_and_completion_case_routing(self):
        from scripts.masterpiece import graph_scope_policy as policy
        from scripts.masterpiece import graph_completion as completion
        fixture = CaptureTests('test_no_review_first_candidate')
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        prepared, result, path = fixture.run_capture()
        proposal = capture.import_proposal(fixture.directory, prepared["request_id"], prepared["request_sha256"], result["terminal_sha256"])
        task = {"id": capture.TASK, "kind": "task", "authority": "engineering", "priority": 1, "gaps": [],
                "payload": {"package": catalog.PACKAGE, "work_kind": capture.WORK_KIND, "write_paths": capture.WRITE_PATHS}}
        value = {"schema_version": 1, "execution": "REVIEWED_SCOPED_EXECUTION", "nodes": [task], "edges": []}
        # Synthetic graph binding is explicit. Namespace validation and capsule
        # validation are real; this observation is never independent scope review.
        namespace_proposal = {**proposal, "graph_sha256": capture.graph.digest(value)}
        record = {"node": capture.TASK, "id": proposal["handoff"], "owner": proposal["owner"], "seq": proposal["seq"]}
        policy.candidate(namespace_proposal, value, proposal["source_binding"], record, proposal["baseline"])
        forbidden = {catalog.REGISTER_PATH: b"unauthorized registry change\n"}
        capsule = capture.workspace.propose(proposal["baseline"], [catalog.REGISTER_PATH], forbidden)
        with self.assertRaisesRegex(ValueError, "ceiling"):
            policy.candidate({**namespace_proposal, "capsule": capsule}, value, proposal["source_binding"], record, proposal["baseline"])
        self.assertEqual(completion.criteria(capture.TASK), capture.CRITERIA)
        completed = {'scripts.masterpiece.' + c for group in capture.CASE_GROUPS for c in group}
        self.assertEqual(set(completion.task_tests(capture.TASK, completed)), set(capture.CRITERIA))
        with self.assertRaisesRegex(ValueError, "current executed tests"):
            completion.task_tests(capture.TASK, set())

    def test_primary_matrix_requires_actual_predecessors_and_no_owner(self):
        from scripts.masterpiece import graph_controller as selected
        nodes = {k: {"id": k, "kind": "gate", "authority": "engineering", "priority": 0, "gaps": [], "payload": {}}
                 for k in ('BLUEPRINT-SEMANTICS', catalog.PACKAGE, capture.TASK)}
        value = {"schema_version": 1, "execution": "REVIEWED_SCOPED_EXECUTION", "nodes": list(nodes.values()), "edges": []}
        requires = {"BLUEPRINT-SEMANTICS": {catalog.PACKAGE}, catalog.PACKAGE: {capture.TASK}, capture.TASK: set()}
        local = {"checks": [], "binding": "synthetic"}
        authority = {"blockers": []}
        available = {catalog.PACKAGE, capture.TASK}
        result = selected._select_pending(Path('/synthetic'), value, nodes, requires, local, authority, available, None)
        self.assertEqual(result['action'], 'PREPARE_BLUEPRINT_MATRIX')
        for admitted, owner in (({capture.TASK}, None), (available, {capture.TASK}),
                                (available | {'BLUEPRINT-SEMANTICS'}, None)):
            result = selected._select_pending(Path('/synthetic'), value, nodes, requires, local, authority, admitted, owner)
            self.assertNotEqual(result['action'], 'PREPARE_BLUEPRINT_MATRIX')

    def test_required_case_inventory_is_exact(self):
        cases = {case for group in capture.CASE_GROUPS for case in group}
        actual = set()
        for cls in (CaptureTests, RecoveryTests, MatrixTests, IntegrationTests):
            actual.update('test_graph_blueprint_capture.' + cls.__name__ + '.' + name
                          for name in unittest.defaultTestLoader.getTestCaseNames(cls))
        from scripts.masterpiece.test_graph_blueprint_initial import InitialTests
        actual.update('test_graph_blueprint_initial.InitialTests.' + name
                      for name in unittest.defaultTestLoader.getTestCaseNames(InitialTests))
        self.assertEqual(cases, actual)


if __name__ == "__main__":
    unittest.main()
