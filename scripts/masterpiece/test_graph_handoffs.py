"""Durable coordination tests; injected selection is not real approval evidence."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs


class SnapshotTransportTests(unittest.TestCase):
    def setUp(self):
        self.value = {'schema_version': 1, 'execution': 'PLANNING_ONLY', 'nodes': [
            {'id': 'one', 'kind': 'artifact', 'authority': 'engineering', 'priority': 1,
             'gaps': [], 'payload': {'text': 'café — exact Unicode source'}}], 'edges': []}

    def encoded_raw(self, raw):
        import base64, hashlib, zlib
        compressed = zlib.compress(raw, 9)
        return {'schema_version': 1, 'kind': handoffs.SNAPSHOT_KIND,
            'uncompressed_bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(),
            'compressed_bytes': len(compressed), 'compressed_sha256': hashlib.sha256(compressed).hexdigest(),
            'data_base64': base64.b64encode(compressed).decode()}

    def test_snapshot_roundtrip_legacy_and_exact_encoded_decoded_bounds(self):
        packed = handoffs.pack_snapshot(self.value)
        self.assertEqual(handoffs.unpack_snapshot(packed), self.value)
        self.assertIs(handoffs.unpack_snapshot(self.value), self.value)
        with patch.object(handoffs, 'SNAPSHOT_EXPANDED_LIMIT', packed['uncompressed_bytes']):
            self.assertEqual(handoffs.unpack_snapshot(packed), self.value)
        with patch.object(handoffs, 'SNAPSHOT_EXPANDED_LIMIT', packed['uncompressed_bytes'] - 1):
            with self.assertRaises(ValueError): handoffs.unpack_snapshot(packed)
            with self.assertRaises(ValueError): handoffs.pack_snapshot(self.value)
        for field, maximum in [('SNAPSHOT_ENCODED_LIMIT', len(packed['data_base64'])),
                               ('SNAPSHOT_COMPRESSED_LIMIT', packed['compressed_bytes'])]:
            with patch.object(handoffs, field, maximum):
                self.assertEqual(handoffs.unpack_snapshot(packed), self.value)
            with patch.object(handoffs, field, maximum - 1):
                with self.assertRaises(ValueError): handoffs.unpack_snapshot(packed)
                with self.assertRaises(ValueError): handoffs.pack_snapshot(self.value)

    def test_closed_shape_bool_size_digest_encoding_and_trailing_stream_refuse(self):
        import base64, hashlib, zlib
        packed = handoffs.pack_snapshot(self.value)
        changes = [lambda v: v.update(approved=True), lambda v: v.update(schema_version=True),
            lambda v: v.update(uncompressed_bytes=True), lambda v: v.update(uncompressed_bytes=-1),
            lambda v: v.update(compressed_bytes=True), lambda v: v.update(sha256='0'*64),
            lambda v: v.update(compressed_sha256='0'*64), lambda v: v.update(data_base64='!invalid!')]
        for change in changes:
            value = copy.deepcopy(packed); change(value)
            with self.assertRaises(ValueError): handoffs.unpack_snapshot(value)
        for suffix in [b'ignored trailing bytes', zlib.compress(b'second stream')]:
            value = copy.deepcopy(packed)
            data = base64.b64decode(value['data_base64']) + suffix
            value.update(data_base64=base64.b64encode(data).decode(), compressed_bytes=len(data),
                         compressed_sha256=hashlib.sha256(data).hexdigest())
            with self.assertRaises(ValueError): handoffs.unpack_snapshot(value)

    def test_bomb_and_duplicate_nonfinite_invalid_graph_payloads_refuse(self):
        bomb = self.encoded_raw(b'x' * 1_000_000)
        bomb['uncompressed_bytes'] = 64
        with patch.object(graph, 'strict_json', side_effect=AssertionError('parsed before stream bounds')):
            with self.assertRaisesRegex(ValueError, 'stream, length or digest'):
                handoffs.unpack_snapshot(bomb)
        for raw in [b'{"schema_version":1,"schema_version":1}',
                    b'{"value":NaN}', b'{"value":Infinity}', b'\xff', b'{}']:
            with self.assertRaises(ValueError): handoffs.unpack_snapshot(self.encoded_raw(raw))

    def test_snapshot_record_is_bounded_before_storage(self):
        value = {'graph': handoffs.pack_snapshot(self.value), 'selection': {'node': 'one'}}
        raw = handoffs.snapshot_record_json(value)
        with patch.object(handoffs, 'HANDOFF_RECORD_LIMIT', len(raw.encode())):
            self.assertEqual(handoffs.snapshot_record_json(value), raw)
        with patch.object(handoffs, 'HANDOFF_RECORD_LIMIT', len(raw.encode()) - 1):
            with self.assertRaises(ValueError): handoffs.snapshot_record_json(value)

    def test_bootstrap_renewal_decodes_rebound_and_raw_fallback_remains_available(self):
        from scripts.masterpiece import graph_bootstrap as bootstrap
        request = {'handoff': 'fixture', 'owner': 'reviewer', 'seq': 0, 'head_sha': 'start',
                   'binding': 'source', 'graph_sha256': graph.digest(self.value)}
        record = {'id': 'fixture', 'owner': 'reviewer', 'node': 'one', 'seq': 2, 'head_sha': 'last'}
        payload = {'graph': handoffs.pack_snapshot(self.value), 'source_binding': 'source',
                   'selection': {'node': 'one'}}
        events = [{'previous_sha': 'start', 'seq': 1, 'sha': 'middle', 'kind': 'REBOUND',
                   'payload': json.dumps(payload)},
                  {'previous_sha': 'middle', 'seq': 2, 'sha': 'last', 'kind': 'RELEASED',
                   'payload': json.dumps({'reason': 'coordination only'})}]
        bootstrap.unchanged_handoff(record, request, transitions=events)
        with patch.object(handoffs, 'unpack_snapshot', None):
            with self.assertRaisesRegex(ValueError, 'decoder unavailable'):
                bootstrap.unchanged_handoff(record, request, transitions=events)
            payload['graph'] = self.value
            events[0]['payload'] = json.dumps(payload)
            bootstrap.unchanged_handoff(record, request, transitions=events)
        changed = copy.deepcopy(self.value)
        changed['nodes'][0]['payload']['text'] = 'changed logical source'
        payload['graph'] = handoffs.pack_snapshot(changed)
        events[0]['payload'] = json.dumps(payload)
        with self.assertRaisesRegex(ValueError, 'rebind differs'):
            bootstrap.unchanged_handoff(record, request, transitions=events)

    def test_repairs_recover_exact_raw_and_encoded_base_and_rebound_graphs(self):
        import sqlite3
        from scripts.masterpiece import graph_repairs as repairs
        first = copy.deepcopy(self.value)
        first['nodes'][0].update(kind='task', payload={'write_paths': ['backend/src/example.ts']})
        second = copy.deepcopy(first)
        second['nodes'][0]['payload']['write_paths'].append('backend/src/second.ts')
        for legacy_base in [False, True]:
            with self.subTest(legacy_base=legacy_base), sqlite3.connect(':memory:') as db:
                db.row_factory = sqlite3.Row
                handoffs.create_tables(db)
                base = {'id': 'fixture', 'owner': 'reviewer', 'selection': {'node': 'one', 'action': 'REVIEW_OR_DECOMPOSE'},
                        'graph': first if legacy_base else handoffs.pack_snapshot(first),
                        'source_binding': 'source', 'write_scope': [], 'instructions': []}
                base_sha = graph.digest(base)
                payload = {'graph': handoffs.pack_snapshot(second), 'source_binding': 'second-source',
                           'selection': {'node': 'one', 'action': 'REVIEW_OR_DECOMPOSE'}, 'reason': 'synthetic source transition'}
                event_sha = handoffs.event_digest('fixture', 1, 'REBOUND', payload, base_sha)
                db.execute('INSERT INTO graph_handoffs VALUES (?,?,?,?,?)',
                           ('fixture', json.dumps(base), base_sha, 1, event_sha))
                db.execute('INSERT INTO graph_handoff_events VALUES (?,?,?,?,?,?)',
                           ('fixture', 1, 'REBOUND', json.dumps(payload), base_sha, event_sha))
                self.assertEqual(handoffs.read_record(db, 'fixture')['graph'], second)
                for seq, expected, head in [(0, first, base_sha), (1, second, event_sha)]:
                    row = {'request': json.dumps({'proposal': {'handoff': 'fixture', 'seq': seq,
                        'task': 'one', 'graph_sha256': graph.digest(expected)}, 'handoff_head': head})}
                    self.assertEqual(repairs.historical_graph(db, row), expected)
                    self.assertEqual(repairs.historical_ceiling(db, row), set(expected['nodes'][0]['payload']['write_paths']))
        with patch.object(handoffs, 'unpack_snapshot', None):
            self.assertIs(repairs.retained_snapshot(first), first)
            with self.assertRaisesRegex(ValueError, 'decoder unavailable'):
                repairs.retained_snapshot(handoffs.pack_snapshot(first))


class HandoffTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-graph-handoff-test-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        self.selection = {"action": "REVIEW_OR_DECOMPOSE", "node": "GRAPH-SETUP",
                          "graph_sha256": graph.digest(self.value), "source_binding": runtime.binding(self.value),
                          "authority": "engineering review/decomposition only", "implementation_approval": False,
                          "completion_authority": False, "inputs": {}, "unresolved": ["fixture gap"]}

    def assign(self):
        with patch.object(controller, "next_work", return_value=self.selection):
            result = handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))
        self.identifier = result["active"]["id"]
        return result

    def checkpoint(self, seq=0, findings=None, **changes):
        payload = {"summary": "Reviewed the concrete boundary", "next_action": "Prove retained acceptance criteria",
                   "findings": findings or [], **changes}
        return handoffs.append(self.directory, self.identifier, "codex-main", seq, "CHECKPOINT", payload)

    def test_assignment_is_durable_review_only_with_exact_source_inputs(self):
        active = self.assign()["active"]
        self.assertEqual(active["node"], "GRAPH-SETUP")
        self.assertEqual(active["seq"], 0)
        self.assertEqual(active["owner"], "codex-main")
        self.assertEqual(active["source_binding"], runtime.binding(self.value))
        self.assertEqual(active["write_scope"], [])
        self.assertFalse(active["completion_authority"])
        self.assertEqual(active["state"], "RESUMABLE")

    def test_next_resumes_active_task_instead_of_selecting_another(self):
        self.assign()
        self.checkpoint()
        result = controller.next_work(self.directory)
        self.assertEqual(result["action"], "REVALIDATE_HANDOFF")
        self.assertTrue(result["waiting_on"])
        self.assertEqual(result["handoff"]["id"], self.identifier)
        self.assertEqual(result["handoff"]["checkpoint"]["next_action"], "Prove retained acceptance criteria")

    def test_duplicate_assignment_cannot_replace_same_or_other_owner(self):
        self.assign()
        for owner in ("codex-main", "claude-review"):
            with self.assertRaisesRegex(graph.GraphError, "active handoff"):
                handoffs.assign(self.directory, owner, expected_graph=graph.digest(self.value))
        self.assertEqual(handoffs.observe(self.directory)["active"]["id"], self.identifier)

    def test_stale_graph_selection_is_refused_before_persistence(self):
        with patch.object(controller, "next_work", return_value=self.selection):
            with self.assertRaisesRegex(graph.GraphError, "stale"):
                handoffs.assign(self.directory, "codex-main", expected_graph="old")
        self.assertIsNone(handoffs.observe(self.directory)["active"])

    def test_non_review_selection_cannot_create_handoff(self):
        for action in ("RUN_REGISTERED_CHECK", "BLOCKED", "DEPLOY", "PASS"):
            with patch.object(controller, "next_work", return_value={**self.selection, "action": action}):
                with self.assertRaises(graph.GraphError):
                    handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))

    def test_checkpoint_owner_and_sequence_are_compare_and_swap(self):
        self.assign()
        self.checkpoint()
        with self.assertRaisesRegex(graph.GraphError, "sequence changed"):
            self.checkpoint(seq=0)
        with self.assertRaisesRegex(graph.GraphError, "owner"):
            handoffs.append(self.directory, self.identifier, "wrong-owner", 1, "RELEASED", {"reason": "pause"})
        self.assertEqual(handoffs.observe(self.directory)["active"]["seq"], 1)

    def test_checkpoint_cannot_claim_completion_or_silently_drop_findings(self):
        self.assign()
        finding = {"id": "GRAPH-F-001", "clause": "INV-VERIFY-052", "detail": "A retained open spec gap"}
        self.checkpoint(findings=[finding])
        self.checkpoint(seq=1, findings=[])
        self.assertEqual(handoffs.observe(self.directory)["active"]["findings"], [finding])
        with self.assertRaisesRegex(graph.GraphError, "completion flags"):
            self.checkpoint(seq=2, done=True)

    def test_checkpoint_cannot_rewrite_prior_finding(self):
        self.assign()
        finding = {"id": "GRAPH-F-001", "clause": "NEW-CLAUSE", "detail": "Original finding"}
        self.checkpoint(findings=[finding])
        with self.assertRaisesRegex(graph.GraphError, "rewrite"):
            self.checkpoint(seq=1, findings=[{**finding, "detail": "Pretend it never happened"}])

    def test_checkpoint_requires_falsifiable_clause_and_unique_finding_ids(self):
        self.assign()
        finding = {"id": "GRAPH-F-001", "clause": "NEW-CLAUSE", "detail": "Concrete unresolved observation"}
        for findings in ([finding, finding], [{**finding, "clause": "all good"}], [{**finding, "clause": "INV-FAKE-001"}], [{**finding, "closed": True}]):
            with self.assertRaises(graph.GraphError):
                self.checkpoint(findings=findings)

    def test_source_change_keeps_checkpoint_and_requires_revalidation(self):
        self.assign()
        self.checkpoint()
        with patch.object(runtime, "binding", return_value="changed-source"):
            active = handoffs.observe(self.directory)["active"]
        self.assertEqual(active["state"], "REVALIDATION_REQUIRED")
        self.assertEqual(active["id"], self.identifier)
        self.assertEqual(active["checkpoint"]["summary"], "Reviewed the concrete boundary")

    def test_release_frees_coordination_without_completing_or_deleting_history(self):
        self.assign()
        self.checkpoint()
        result = handoffs.append(self.directory, self.identifier, "codex-main", 1, "RELEASED", {"reason": "Waiting for independently validated evidence"})
        self.assertFalse(result["task_complete"])
        self.assertIsNone(handoffs.observe(self.directory)["active"])
        with runtime.connect(self.directory) as db:
            record = handoffs.read_record(db, self.identifier)
        self.assertTrue(record["released"])
        self.assertEqual(record["seq"], 2)
        self.assertIsNotNone(record["checkpoint"])
        with self.assertRaises(graph.GraphError):
            self.checkpoint(seq=2)

    def test_new_handoff_inherits_findings_from_released_task_ownership(self):
        self.assign()
        old_identifier = self.identifier
        finding = {"id": "GRAPH-F-001", "clause": "NEW-CLAUSE", "detail": "Retain across agent sessions"}
        self.checkpoint(findings=[finding])
        handoffs.append(self.directory, self.identifier, "codex-main", 1, "RELEASED", {"reason": "Transfer coordination; finding still open"})
        active = self.assign()["active"]
        self.assertNotEqual(active["id"], old_identifier)
        self.assertEqual(active["findings"], [finding])
        with self.assertRaisesRegex(graph.GraphError, "rewrite"):
            self.checkpoint(findings=[{**finding, "detail": "Lost original meaning"}])

    def test_decomposed_child_retains_parent_findings_without_rewriting_history(self):
        self.assign()
        parent_id = self.identifier
        finding = {"id": "PARENT-F-001", "clause": "INV-VERIFY-052", "detail": "Parent work still unresolved"}
        self.checkpoint(findings=[finding])
        handoffs.append(self.directory, parent_id, "codex-main", 1, "RELEASED", {"reason": "Decomposed; not complete"})
        self.selection["node"] = "GRAPH-TASKS"
        active = self.assign()["active"]
        self.assertEqual(active["findings"], [finding])
        self.assertEqual(active["finding_nodes"], ["GRAPH-SETUP", "GRAPH-TASKS"])
        self.checkpoint(findings=[])
        self.assertEqual(handoffs.observe(self.directory)["active"]["findings"], [finding])
        with self.assertRaisesRegex(graph.GraphError, "rewrite"):
            self.checkpoint(seq=1, findings=[{**finding, "detail": "Hide the parent's finding"}])
        with runtime.connect(self.directory) as db:
            parent = handoffs.read_record(db, parent_id)
        self.assertTrue(parent["released"])
        self.assertEqual(parent["seq"], 2)
        self.assertEqual(parent["checkpoint"]["findings"], [finding])
    def test_event_tampering_and_truncation_are_refused(self):
        self.assign()
        self.checkpoint()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_handoff_events SET payload='{}' WHERE handoff=?", (self.identifier,))
        with self.assertRaisesRegex(graph.GraphError, "history"):
            handoffs.observe(self.directory)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("DELETE FROM graph_handoff_events WHERE handoff=?", (self.identifier,))
        with self.assertRaisesRegex(graph.GraphError, "head"):
            handoffs.observe(self.directory)

    def test_rebind_keeps_same_task_owner_and_checkpoint(self):
        self.assign()
        self.checkpoint()
        with patch.object(controller, "next_work", return_value=self.selection):
            result = handoffs.rebind(self.directory, self.identifier, "codex-main", 1,
                                     expected_graph=graph.digest(self.value), reason="Current prerequisites revalidated")
        self.assertEqual(result["event"], "REBOUND")
        active = handoffs.observe(self.directory)["active"]
        self.assertEqual(active["seq"], 2)
        self.assertEqual(active["id"], self.identifier)
        self.assertIsNotNone(active["checkpoint"])
        self.assertFalse(active["completion_authority"])

    def test_rebind_cannot_change_task_or_bypass_missing_prerequisites(self):
        self.assign()
        for changed in ({**self.selection, "node": "D2"}, {**self.selection, "action": "RUN_REGISTERED_CHECK"}):
            with patch.object(controller, "next_work", return_value=changed):
                with self.assertRaises(graph.GraphError):
                    handoffs.rebind(self.directory, self.identifier, "codex-main", 0,
                                     expected_graph=graph.digest(self.value), reason="Attempted change")

    def test_read_only_observation_does_not_modify_store(self):
        self.assign()
        before = (self.directory / "attempts.sqlite3").read_bytes()
        handoffs.observe(self.directory)
        self.assertEqual(before, (self.directory / "attempts.sqlite3").read_bytes())

    def test_explicit_additive_upgrade_preserves_existing_attempt_records(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("INSERT INTO attempts (id,task,binding,state) VALUES ('old','GRAPH-PROJECTION','old','FAILED')")
            for table in ("graph_handoff_cursor", "graph_handoff_events", "graph_handoffs"):
                db.execute(f"DROP TABLE {table}")
        before = runtime.rows(self.directory)
        self.assertEqual(handoffs.observe(self.directory)["storage"], "NEEDS_INITIALIZATION")
        handoffs.initialize(self.directory)
        self.assertEqual(runtime.rows(self.directory), before)
        self.assertEqual(handoffs.observe(self.directory)["storage"], "READY")

    def test_partial_schema_is_not_reinterpreted_as_an_empty_task_list(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("DROP TABLE graph_handoff_cursor")
        with self.assertRaisesRegex(graph.GraphError, "partial"):
            handoffs.observe(self.directory)

    def test_additive_upgrade_cannot_recreate_a_lost_active_cursor(self):
        self.assign()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("DROP TABLE graph_handoff_cursor")
        with self.assertRaisesRegex(graph.GraphError, "partial"):
            handoffs.initialize(self.directory)
        with runtime.connect(self.directory) as db:
            self.assertEqual(db.execute("SELECT id FROM graph_handoffs").fetchone()[0], self.identifier)
            self.assertIsNone(db.execute("SELECT name FROM sqlite_master WHERE name='graph_handoff_cursor'").fetchone())

    def test_initial_schema_ddl_rolls_back_as_one_transaction(self):
        fresh = self.directory / "fresh"
        fresh.mkdir(mode=0o700)
        def interrupted_ddl(db):
            db.execute("CREATE TABLE fixture_partial (id INTEGER)")
            raise RuntimeError("interrupted initial schema")
        with patch.object(handoffs, "create_tables", side_effect=interrupted_ddl):
            with self.assertRaisesRegex(RuntimeError, "interrupted"):
                runtime.initialize(fresh)
        with runtime.connect(fresh) as db:
            self.assertEqual(list(db.execute("SELECT name FROM sqlite_master WHERE type='table'")), [])

    def test_release_between_cursor_and_record_reads_uses_one_consistent_snapshot(self):
        self.assign()
        # WAL permits a controlled second connection to commit during the read.
        # Synthetic storage admission below isolates snapshot behavior. It is
        # not migration, historical authorization or real-store coexistence proof.
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("PRAGMA journal_mode=WAL")
        with self.assertRaisesRegex(graph.GraphError, "storage reconciliation required"):
            with runtime.connect(self.directory):
                pass
        original_storage_state = runtime.storage_state
        def admitted_fixture(directory, db=None):
            self.assertEqual(directory, self.directory)
            self.assertIsNotNone(db)
            observed = original_storage_state(directory, db)
            self.assertEqual(observed["mode"], "wal")
            self.assertEqual(observed["state"], "STORAGE_RECONCILIATION_REQUIRED")
            return {**observed, "state": "CURRENT_WAL"}
        original = handoffs.read_record
        injected = False
        def interleave(db, identifier):
            nonlocal injected
            if not injected:
                injected = True
                handoffs.append(self.directory, self.identifier, "codex-main", 0, "RELEASED", {"reason": "Controlled concurrent release"})
            return original(db, identifier)
        with patch.object(runtime, "storage_state", side_effect=admitted_fixture):
            with patch.object(handoffs, "read_record", side_effect=interleave):
                active = handoffs.observe(self.directory)["active"]
            self.assertTrue(injected)
            self.assertEqual(active["id"], self.identifier)
            self.assertEqual(active["seq"], 0)
            self.assertIsNone(handoffs.observe(self.directory)["active"])

    def test_process_lease_prevents_concurrent_checkpoint_mutation(self):
        self.assign()
        with runtime.lease(self.directory):
            with self.assertRaisesRegex(graph.GraphError, "RUNNING"):
                self.checkpoint()
        self.assertEqual(handoffs.observe(self.directory)["active"]["seq"], 0)

    def test_fresh_cli_process_recovers_the_persisted_checkpoint(self):
        self.assign()
        self.checkpoint()
        result = subprocess.run([sys.executable, "-B", str(graph.ROOT / "scripts/masterpiece/engineering_graph.py"),
                                 "handoff-status", "--evidence-dir", str(self.directory)],
                                capture_output=True, text=True, timeout=None)
        self.assertEqual(result.returncode, 0, result.stderr)
        active = json.loads(result.stdout)["active"]
        self.assertEqual(active["id"], self.identifier)
        self.assertEqual(active["seq"], 1)
        self.assertEqual(active["checkpoint"]["next_action"], "Prove retained acceptance criteria")


if __name__ == "__main__":
    unittest.main()
