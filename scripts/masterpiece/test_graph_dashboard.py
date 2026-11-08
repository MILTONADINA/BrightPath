"""Observer boundary tests; synthetic history never establishes real approval."""
import hashlib
import copy
from contextlib import contextmanager, redirect_stdout
import io
import json
from pathlib import Path
import sys
import os
import re
import signal
import sqlite3
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
from scripts.masterpiece import graph_repairs as repairs
import uuid

from scripts.masterpiece import graph_dashboard as dashboard
graph, runtime = dashboard.graph, dashboard.runtime


def passed_viewer_receipt():
    """Synthetic report shape only; it never stands in for a live viewer run."""
    return {
        'schema_version': 1,
        'state': 'PASSED',
        'cold_start': True,
        'restart': True,
        'samples': 2,
        'observed_during_suite': True,
        'all_views_observed_during_suite': True,
        'current_build_only': True,
        'explicit_freshness': True,
        'errors': [],
    }


class SQLiteEngineIdentityTests(unittest.TestCase):
    def test_actual_engine_capture(self):
        value = runtime.sqlite_engine_identity()
        self.assertEqual(value['version'], sqlite3.sqlite_version)
        self.assertEqual(len(value['extension']['sha256']), 64)
        self.assertEqual(len(value['library']['sha256']), 64)

    def test_engine_change_invalidates_check_binding(self):
        value = graph.build()
        with patch.object(runtime, 'sqlite_engine_identity', return_value={'fixture': 'engine-A'}):
            before = runtime.binding(value)
        with patch.object(runtime, 'sqlite_engine_identity', return_value={'fixture': 'engine-B'}):
            after = runtime.binding(value)
        self.assertNotEqual(before, after)

    def test_binary_change_changes_identity_and_preserves_mode_bits(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'binary-fixture'
            path.write_bytes(b'first binary')
            path.chmod(0o4755)
            before, _ = runtime.sqlite_binary_identity(path)
            self.assertEqual(before['mode'], 0o4755)
            path.write_bytes(b'other binary')
            after, _ = runtime.sqlite_binary_identity(path)
            self.assertNotEqual(before['sha256'], after['sha256'])

    def test_binary_read_is_bounded_and_midread_change_refuses(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'binary-fixture'
            path.write_bytes(b'before')
            original = runtime.os.fdopen
            reads = []
            class Stream:
                def __init__(self, *args): self.stream = original(*args)
                def __enter__(self): return self
                def __exit__(self, *args): self.stream.close()
                def fileno(self): return self.stream.fileno()
                def read(self, limit):
                    reads.append(limit)
                    path.write_bytes(b'changed while reading')
                    return self.stream.read(limit)
            with patch.object(runtime.os, 'fdopen', side_effect=Stream):
                with self.assertRaisesRegex(graph.GraphError, 'changed during capture'):
                    runtime.sqlite_binary_identity(path)
            self.assertEqual(reads, [64 * 1024 * 1024 + 1])

    def test_terminal_engine_file_change_refuses(self):
        original = runtime.sqlite_file_witness
        calls = 0
        def changed(path):
            nonlocal calls
            calls += 1
            return ('changed',) if calls == 5 else original(path)
        with patch.object(runtime, 'sqlite_file_witness', side_effect=changed):
            with self.assertRaisesRegex(graph.GraphError, 'terminal capture'):
                runtime.sqlite_engine_identity()

    def test_missing_loader_refuses_without_fallback(self):
        import ctypes
        with patch.object(ctypes, 'CDLL', side_effect=OSError('missing loader')):
            with self.assertRaisesRegex(graph.GraphError, 'identity capture refused'):
                runtime.sqlite_engine_identity()


class StorageModeTests(unittest.TestCase):
    """Real SQLite mode/refusal tests; synthetic records are not scope approval."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='brightpath-storage-mode-')
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        runtime.initialize(self.directory)
        self.authorization = {'scope': str(uuid.uuid4()), 'execution': str(uuid.uuid4()),
                              'owner': 'fixture-owner', 'handoff': str(uuid.uuid4()), 'seq': 0,
                              'head_sha': 'a' * 64, 'source': 'b' * 64, 'closure_sha': 'c' * 64}
        # Primitive tests isolate SQLite/publication behavior. The real-scope
        # test below explicitly removes this historical-proof double.
        proof = {field: 'e' * 64 for field in runtime.STORAGE_HISTORY_FIELDS}
        proof['execution_seq'] = 0
        self.history_patch = patch.object(runtime, 'storage_history', return_value=proof)
        self.history_patch.start()
        self.addCleanup(self.history_patch.stop)

    def transition(self, **kwargs):
        # This double admits a disposable fixture only, never a real D scope.
        from scripts.masterpiece import graph_handoffs as handoffs
        record = {'id': self.authorization['handoff'], 'owner': self.authorization['owner'],
                  'seq': 0, 'head_sha': self.authorization['head_sha'], 'node': 'GRAPH-DASHBOARD'}
        with patch.object(handoffs, 'current_record', return_value=record), \
                patch.object(runtime, 'storage_authorization', side_effect=lambda *args: dict(self.authorization)):
            return runtime.storage_wal(self.directory, self.authorization['owner'],
                                       self.authorization['handoff'], 0,
                                       self.authorization['execution'], **kwargs)

    def assert_replay_artifact_refused(self, boundary):
        from scripts.masterpiece import graph_handoffs as handoffs
        retained = self.directory / str(uuid.uuid4())
        retained.mkdir(mode=0o700)
        artifact = retained / 'retained.log'
        artifact.write_bytes(b'original retained evidence\n')
        artifact.chmod(0o600)
        auth = self.authorization
        record = {'id': auth['handoff'], 'owner': auth['owner'], 'seq': 0,
                  'head_sha': auth['head_sha'], 'node': 'GRAPH-DASHBOARD'}
        calls = mutations = 0
        def mutate():
            nonlocal mutations
            mutations += 1
            artifact.write_bytes(b'changed inside semantic replay\n')
        def authorization(*args):
            nonlocal calls
            calls += 1
            if ((boundary == 'pre_switch' and calls == 3)
                    or (boundary == 'post_switch' and calls == 4)):
                mutate()
            return dict(auth)
        original_history = runtime.storage_history
        def history(*args):
            if boundary == 'pre_intent' and not mutations:
                mutate()
            return original_history(*args)
        def owner_record(*args):
            if boundary == 'historical_ack':
                mutate()
            return dict(record)
        if boundary == 'historical_ack':
            def interrupt(name):
                if name == 'AFTER_SWITCH':
                    raise RuntimeError('pending fixture acknowledgement')
            with patch.object(runtime, 'storage_point', side_effect=interrupt):
                with self.assertRaisesRegex(RuntimeError, 'pending fixture acknowledgement'):
                    self.transition()
        # Synthetic authority/history isolate the real SQLite/publication fence;
        # no double supplies the preservation fingerprint or performs the write.
        with patch.object(runtime, 'storage_authorization', side_effect=authorization), \
                patch.object(runtime, 'storage_history', side_effect=history), \
                patch.object(handoffs, 'current_record', side_effect=owner_record):
            with self.assertRaisesRegex(graph.GraphError, 'storage evidence'):
                runtime.storage_wal(self.directory, auth['owner'], auth['handoff'], 0,
                                    auth['execution'], reconcile=boundary == 'historical_ack')
        self.assertEqual(mutations, 1)
        self.assertEqual(artifact.read_bytes(), b'changed inside semantic replay\n')
        intent, result = runtime.storage_records(self.directory)
        self.assertIsNone(result)
        if boundary == 'pre_intent':
            self.assertIsNone(intent)
        else:
            self.assertIsNotNone(intent)
        self.assertEqual(runtime.storage_state(self.directory)['mode'],
                         'delete' if boundary in {'pre_intent', 'pre_switch'} else 'wal')

    def test_pre_intent_history_artifact_drift_refuses_publication(self):
        self.assert_replay_artifact_refused('pre_intent')

    def test_pre_switch_authorization_artifact_drift_refuses_switch(self):
        self.assert_replay_artifact_refused('pre_switch')

    def test_post_switch_authorization_artifact_drift_refuses_result(self):
        self.assert_replay_artifact_refused('post_switch')

    def test_historical_ack_owner_artifact_drift_refuses_result(self):
        self.assert_replay_artifact_refused('historical_ack')

    def test_completed_result_reuse_preserves_later_legitimate_evidence(self):
        first = self.transition()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('CREATE TABLE later_evidence(value TEXT)')
            db.execute('INSERT INTO later_evidence VALUES (?)', ('retained later record',))
        before = runtime.storage_fingerprint(self.directory)
        records = runtime.storage_records(self.directory)
        reused = self.transition()
        self.assertTrue(reused['reused'])
        self.assertEqual(reused['authority'], 'HISTORICAL_STORAGE_ONLY')
        self.assertEqual(reused['result_sha256'], first['result_sha256'])
        self.assertEqual(runtime.storage_fingerprint(self.directory), before)
        self.assertEqual(runtime.storage_records(self.directory), records)

    def test_completed_result_reuse_rechecks_authority_after_history(self):
        self.transition()
        records = runtime.storage_records(self.directory)
        original_state = runtime.storage_state
        armed = False
        def authorization(*args):
            nonlocal armed
            armed = True
            return dict(self.authorization)
        def revoked(*args, **kwargs):
            state = original_state(*args, **kwargs)
            if armed:
                self.authorization['source'] = 'd' * 64
            return state
        with patch.object(runtime, 'storage_state', side_effect=revoked), \
                patch.object(runtime, 'storage_authorization', side_effect=authorization):
            with self.assertRaisesRegex(graph.GraphError, 'reuse authority or identity changed'):
                runtime.storage_wal(self.directory, self.authorization['owner'],
                                    self.authorization['handoff'], 0, self.authorization['execution'])
        self.assertEqual(runtime.storage_records(self.directory), records)

    def test_storage_pressure_preserves_terminal_writes_and_explicit_checkpoint_recovery(self):
        from scripts.masterpiece import graph_handoffs as handoffs
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('CREATE TABLE pressure_fixture(value BLOB)')
        self.transition()
        receipts = runtime.storage_records(self.directory)
        with patch.object(handoffs, 'current_record', return_value=None), \
                patch.object(runtime, 'STORAGE_WAL_ADMISSION_BYTES', 1):
            with runtime.connect(self.directory) as reader:
                reader.execute('SELECT * FROM pressure_fixture').fetchall()
                with runtime.connect(self.directory, writable=True) as writer:
                    writer.execute('INSERT INTO pressure_fixture VALUES (?)', (b'x' * 65536,))
                with self.assertRaisesRegex(graph.GraphError, 'STORAGE_PRESSURE'):
                    with runtime.lease(self.directory):
                        self.fail('new work admitted under pressure')
                # An already admitted workflow must still persist terminal data.
                with runtime.connect(self.directory, writable=True) as writer:
                    writer.execute('INSERT INTO pressure_fixture VALUES (?)', (b'terminal evidence',))
                before = runtime.storage_fingerprint(self.directory)
                with self.assertRaisesRegex(graph.GraphError, 'STORAGE_BUSY'):
                    runtime.storage_checkpoint(self.directory)
                self.assertEqual(runtime.storage_fingerprint(self.directory), before)
                self.assertGreater(runtime.storage_wal_bytes(self.directory), 0)
            result = runtime.storage_checkpoint(self.directory)
            self.assertEqual(result['state'], 'STORAGE_CHECKPOINTED')
            self.assertEqual(runtime.storage_wal_bytes(self.directory), 0)
            self.assertEqual(runtime.storage_fingerprint(self.directory), before)
            self.assertEqual(runtime.storage_records(self.directory), receipts)
            with runtime.lease(self.directory):
                pass

    def test_checkpoint_rejects_artifact_changed_during_terminal_history(self):
        from scripts.masterpiece import graph_handoffs as handoffs
        retained = self.directory / str(uuid.uuid4())
        retained.mkdir(mode=0o700)
        artifact = retained / 'retained.log'
        artifact.write_bytes(b'original evidence')
        artifact.chmod(0o600)
        self.transition()
        original = runtime.storage_checkpoint_owner
        calls = 0
        def replay(*args):
            nonlocal calls
            result = original(*args)
            calls += 1
            # Initial, pre-checkpoint, then terminal authority/history replay.
            if calls == 3:
                artifact.write_bytes(b'changed at final history replay')
            return result
        with patch.object(handoffs, 'current_record', return_value=None), \
                patch.object(runtime, 'storage_checkpoint_owner', side_effect=replay):
            with self.assertRaisesRegex(graph.GraphError, 'storage evidence changed during checkpoint'):
                runtime.storage_checkpoint(self.directory)
        self.assertEqual(calls, 3)
        self.assertEqual(artifact.read_bytes(), b'changed at final history replay')

    def test_checkpoint_refuses_legacy_wrong_owner_and_live_group(self):
        from scripts.masterpiece import graph_handoffs as handoffs
        with self.assertRaisesRegex(graph.GraphError, 'requires admitted WAL'):
            runtime.storage_checkpoint(self.directory)
        self.transition()
        record = {'id': self.authorization['handoff'], 'owner': self.authorization['owner'],
                  'seq': 0, 'head_sha': self.authorization['head_sha']}
        with patch.object(handoffs, 'current_record', return_value=record):
            for owner, handoff, seq in [('wrong-owner', record['id'], 0),
                                         (record['owner'], str(uuid.uuid4()), 0),
                                         (record['owner'], record['id'], True),
                                         (record['owner'], record['id'], 1), (None, None, None)]:
                with self.subTest(owner=owner, handoff=handoff, seq=seq):
                    with self.assertRaisesRegex(graph.GraphError, 'exact current ownership'):
                        runtime.storage_checkpoint(self.directory, owner, handoff, seq)
        with patch.object(runtime, 'rows', return_value=[{'process_group': os.getpgrp()}]):
            with self.assertRaisesRegex(graph.GraphError, 'retained check descendants'):
                runtime.storage_checkpoint(self.directory)

    def test_checkpoint_refuses_unsafe_sidecars_without_repairing_them(self):
        self.transition()
        with runtime.connect(self.directory) as reader:
            reader.execute('SELECT count(*) FROM attempts').fetchone()
            sidecar = self.directory / 'attempts.sqlite3-shm'
            self.assertTrue(sidecar.exists())
            original = sidecar.stat().st_mode & 0o777
            try:
                sidecar.chmod(0o644)
                with self.assertRaises(graph.GraphError):
                    runtime.storage_checkpoint(self.directory)
                self.assertEqual(sidecar.stat().st_mode & 0o777, 0o644)
            finally:
                sidecar.chmod(original)

    def test_storage_transition_rejects_invalid_sequence_without_publication(self):
        names = sorted(path.name for path in self.directory.iterdir())
        for seq in (True, False, -1, 0.0, '0', None):
            with self.subTest(seq=seq):
                with self.assertRaisesRegex(graph.GraphError, 'nonnegative integer sequence'):
                    runtime.storage_wal(self.directory, 'fixture-owner', self.authorization['handoff'],
                                        seq, self.authorization['execution'])
                self.assertEqual(sorted(path.name for path in self.directory.iterdir()), names)

    def test_empty_publication_target_is_refused_not_replaced(self):
        for name in (runtime.STORAGE_INTENT, runtime.STORAGE_RESULT):
            with self.subTest(target=name):
                target = self.directory / name
                target.mkdir(mode=0o700)
                inode = target.stat().st_ino
                try:
                    with self.assertRaises(graph.GraphError):
                        self.transition()
                    self.assertEqual(target.stat().st_ino, inode)
                    self.assertEqual(list(target.iterdir()), [])
                finally:
                    target.rmdir()

    def test_unpublished_stage_is_retained_without_becoming_authority(self):
        stage = self.directory / ('.storage-' + str(uuid.uuid4()) + '.stage')
        stage.mkdir(mode=0o700)
        orphan = stage / 'record.json'
        orphan.write_bytes(b'{"unpublished":true}')
        orphan.chmod(0o600)
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'LEGACY_DELETE')
        self.transition()
        self.assertEqual(orphan.read_bytes(), b'{"unpublished":true}')
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')

    def test_legacy_delete_observation_does_not_initialize_storage_records(self):
        before = (self.directory / 'attempts.sqlite3').read_bytes()
        names = sorted(path.name for path in self.directory.iterdir())
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'LEGACY_DELETE')
        with runtime.connect(self.directory) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode').fetchone()[0], 'delete')
        self.assertEqual((self.directory / 'attempts.sqlite3').read_bytes(), before)
        self.assertEqual(sorted(path.name for path in self.directory.iterdir()), names)

    def test_unreceipted_wal_is_visible_but_not_admitted_to_ordinary_access(self):
        with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        db.close()
        state = runtime.storage_state(self.directory)
        self.assertEqual(state['mode'], 'wal')
        self.assertEqual(state['state'], 'STORAGE_RECONCILIATION_REQUIRED')
        for writable in (False, True):
            with self.assertRaisesRegex(graph.GraphError, 'storage reconciliation'):
                with runtime.connect(self.directory, writable=writable):
                    self.fail('unreceipted WAL must not yield a connection')

    def test_malformed_or_unsafe_storage_records_refuse_without_repair(self):
        container = self.directory / runtime.STORAGE_INTENT
        container.mkdir(mode=0o700)
        path = container / 'record.json'
        path.write_text('{broken')
        path.chmod(0o600)
        with self.assertRaises((graph.GraphError, ValueError)):
            runtime.storage_state(self.directory)
        self.assertEqual(path.read_text(), '{broken')
        path.unlink()
        target = self.directory / 'not-an-intent'
        target.write_text('{}')
        path.symlink_to(target)
        with self.assertRaisesRegex(graph.GraphError, 'unsafe evidence file'):
            runtime.storage_state(self.directory)

    def test_store_identity_survives_device_renumbering_but_not_recreation(self):
        # A reboot may renumber the volume's device; the same file keeps its
        # path and inode. A re-created or copied store gets a new inode.
        self.transition()
        intent, result = runtime.storage_records(self.directory)
        real = runtime.storage_identity
        renumbered = lambda directory: {**real(directory), 'device': real(directory)['device'] + 2}
        with patch.object(runtime, 'storage_identity', side_effect=renumbered):
            self.assertNotEqual(runtime.storage_identity(self.directory)['device'], intent['store']['device'])
            self.assertEqual(runtime.storage_records(self.directory), (intent, result))
            self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('SELECT COUNT(*) FROM attempts').fetchone()
            self.assertTrue(self.transition()['reused'])
        moved = lambda directory: {**real(directory), 'inode': real(directory)['inode'] + 1}
        with patch.object(runtime, 'storage_identity', side_effect=moved):
            with self.assertRaisesRegex(graph.GraphError, 'changed store identity'):
                runtime.storage_records(self.directory)
        recorded = intent['store']
        self.assertTrue(runtime.storage_same_store(self.directory, recorded))
        for malformed in (None, [], {key: recorded[key] for key in ('path', 'inode')},
                          {**recorded, 'extra': 1}, {**recorded, 'inode': True},
                          {**recorded, 'device': str(recorded['device'])},
                          {**recorded, 'path': recorded['path'] + '-other'}):
            with self.subTest(malformed=malformed):
                self.assertFalse(runtime.storage_same_store(self.directory, malformed))
        store = self.directory / 'attempts.sqlite3'
        copied = self.directory / 'attempts.sqlite3.copy'
        copied.write_bytes(store.read_bytes())
        copied.chmod(0o600)
        os.replace(copied, store)
        with self.assertRaisesRegex(graph.GraphError, 'changed store identity'):
            runtime.storage_records(self.directory)

    def test_interrupted_transition_reconciles_after_device_renumbering(self):
        # Interruption, then a reboot that renumbers the device, then explicit
        # reconciliation: the pre-switch path and the WAL acknowledgement path.
        real = runtime.storage_identity
        renumbered = lambda directory: {**real(directory), 'device': real(directory)['device'] + 2}
        for phase in ('AFTER_INTENT', 'AFTER_SWITCH'):
            with self.subTest(phase=phase), tempfile.TemporaryDirectory(prefix='brightpath-storage-reboot-') as folder:
                original, self.directory = self.directory, Path(folder).resolve()
                try:
                    runtime.initialize(self.directory)
                    with patch.object(runtime, 'storage_point', side_effect=lambda name:
                                      (_ for _ in ()).throw(RuntimeError('interrupted')) if name == phase else None):
                        with self.assertRaisesRegex(RuntimeError, 'interrupted'):
                            self.transition()
                    raw = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
                    with patch.object(runtime, 'storage_identity', side_effect=renumbered):
                        result = self.transition(reconcile=True)
                        self.assertFalse(result['reused'])
                        self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
                    self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), raw)
                finally:
                    self.directory = original

    def test_transition_preserves_logical_evidence_and_reuses_acknowledgement(self):
        before = runtime.storage_fingerprint(self.directory)
        first = self.transition()
        self.assertFalse(first['reused'])
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
        self.assertEqual(runtime.storage_fingerprint(self.directory), before)
        intent = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
        second = self.transition()
        self.assertTrue(second['reused'])
        self.assertEqual(first['result_sha256'], second['result_sha256'])
        self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), intent)
        with runtime.connect(self.directory, writable=True) as db:
            self.assertEqual(db.execute('PRAGMA synchronous').fetchone()[0], 2)

    def test_each_interruption_reconciles_same_intent_without_source_reapplication(self):
        for phase in ('AFTER_INTENT_RENAME', 'AFTER_INTENT', 'AFTER_SWITCH', 'AFTER_RESULT_RENAME', 'AFTER_RESULT'):
            with self.subTest(phase=phase), tempfile.TemporaryDirectory(prefix='brightpath-storage-crash-') as folder:
                original, self.directory = self.directory, Path(folder).resolve()
                try:
                    runtime.initialize(self.directory)
                    with patch.object(runtime, 'storage_point', side_effect=lambda name:
                                      (_ for _ in ()).throw(RuntimeError('interrupted')) if name == phase else None):
                        with self.assertRaisesRegex(RuntimeError, 'interrupted'):
                            self.transition()
                    raw = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
                    published_result = phase in {'AFTER_RESULT_RENAME', 'AFTER_RESULT'}
                    if not published_result:
                        with self.assertRaisesRegex(graph.GraphError, 'explicit reconciliation'):
                            self.transition()
                    result = self.transition(reconcile=not published_result)
                    self.assertEqual(result['reused'], published_result)
                    self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), raw)
                    self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
                finally:
                    self.directory = original

    def test_pending_transition_rejects_changed_logical_evidence(self):
        def interrupt(phase):
            if phase == 'AFTER_INTENT':
                raise RuntimeError('interrupted')
        with patch.object(runtime, 'storage_point', side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, 'interrupted'):
                self.transition()
        with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
            db.execute('CREATE TABLE unauthorized_change(value TEXT)')
        db.close()
        with self.assertRaisesRegex(graph.GraphError, 'evidence changed'):
            self.transition(reconcile=True)
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())

    def test_held_reader_refuses_migration_then_same_intent_can_reconcile(self):
        with runtime.connect(self.directory) as reader:
            reader.execute('SELECT COUNT(*) FROM attempts').fetchone()
            with self.assertRaises(sqlite3.OperationalError):
                self.transition()
        intent = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
        self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')
        self.transition(reconcile=True)
        self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), intent)

    def test_wal_reader_snapshot_coexists_with_leased_writer_commit(self):
        self.transition()
        with runtime.connect(self.directory) as reader:
            self.assertEqual(reader.execute('SELECT COUNT(*) FROM attempts').fetchone()[0], 0)
            with runtime.lease(self.directory), runtime.connect(self.directory, writable=True) as writer:
                writer.execute("INSERT INTO attempts(id,task,binding,state) VALUES (?,?,?,'PASSED')",
                               (str(uuid.uuid4()), 'GRAPH-PROJECTION', 'fixture-not-admitted'))
            self.assertEqual(reader.execute('SELECT COUNT(*) FROM attempts').fetchone()[0], 0)
        with runtime.connect(self.directory) as reader:
            self.assertEqual(reader.execute('SELECT COUNT(*) FROM attempts').fetchone()[0], 1)
        self.assertTrue(self.transition()['reused'])  # Historical mode proof is not a frozen DB.

    def test_real_missing_scope_cannot_be_bypassed_by_storage_recovery(self):
        with self.assertRaisesRegex(graph.GraphError, 'unknown execution'):
            runtime.storage_wal(self.directory, self.authorization['owner'], self.authorization['handoff'],
                                0, self.authorization['execution'], reconcile=True)
        self.assertFalse((self.directory / runtime.STORAGE_INTENT).exists())

    def test_primary_storage_commands_refuse_unknown_execution_without_initializing_state(self):
        for command in ('storage-wal', 'storage-reconcile'):
            output = io.StringIO()
            with self.subTest(command=command), redirect_stdout(output):
                result = graph.main([command, '--evidence-dir', str(self.directory),
                                     '--owner', self.authorization['owner'], '--handoff', self.authorization['handoff'],
                                     '--expected-seq', '0', '--execution-id', self.authorization['execution']])
            self.assertEqual(result, 1)
            self.assertEqual(json.loads(output.getvalue())['execution'], 'REFUSED')
            self.assertIn('unknown execution', json.loads(output.getvalue())['error'])
            self.assertFalse((self.directory / runtime.STORAGE_INTENT).exists())

    def test_unsupported_engine_refuses_before_intent_or_mode_change(self):
        with patch.object(runtime.sqlite3, 'sqlite_version_info', (3, 51, 0)):
            with self.assertRaisesRegex(graph.GraphError, 'patched SQLite'):
                self.transition()
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'LEGACY_DELETE')
        self.assertFalse((self.directory / runtime.STORAGE_INTENT).exists())

    def test_coherent_records_cannot_name_nonexistent_historical_authority(self):
        self.transition()
        self.history_patch.stop()
        with self.assertRaisesRegex(graph.GraphError, 'historical authority is missing'):
            runtime.storage_state(self.directory)

    def test_publication_interruption_does_not_strand_same_intent_recovery(self):
        original = runtime.os.rename
        def interrupt_after_rename(source, target, **kwargs):
            original(source, target, **kwargs)
            raise RuntimeError('publication interrupted')
        with patch.object(runtime.os, 'rename', side_effect=interrupt_after_rename):
            with self.assertRaisesRegex(RuntimeError, 'publication interrupted'):
                self.transition()
        self.transition(reconcile=True)
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')

    def test_after_intent_authority_revocation_refuses_before_mode_switch(self):
        def revoke(phase):
            if phase == 'AFTER_INTENT':
                self.authorization['head_sha'] = 'd' * 64
        with patch.object(runtime, 'storage_point', side_effect=revoke):
            with self.assertRaises(graph.GraphError):
                self.transition()
        self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')

    def test_late_history_authority_change_refuses_result_publication(self):
        original = runtime.storage_state
        switched = False
        def phase(name):
            nonlocal switched
            switched = switched or name == 'AFTER_SWITCH'
        def late_history(*args, **kwargs):
            state = original(*args, **kwargs)
            if switched:
                self.authorization['source'] = 'd' * 64
            return state
        with patch.object(runtime, 'storage_point', side_effect=phase), \
                patch.object(runtime, 'storage_state', side_effect=late_history):
            with self.assertRaises(graph.GraphError):
                self.transition()
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'STORAGE_RECONCILIATION_REQUIRED')

    def test_acknowledgement_rejects_artifact_changed_during_history_replay(self):
        retained = self.directory / str(uuid.uuid4())
        retained.mkdir(mode=0o700)
        artifact = retained / 'retained.log'
        artifact.write_bytes(b'original evidence\n')
        artifact.chmod(0o600)
        def interrupt(phase):
            if phase == 'AFTER_SWITCH':
                raise RuntimeError('pending acknowledgement')
        with patch.object(runtime, 'storage_point', side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, 'pending acknowledgement'):
                self.transition()
        fingerprint = runtime.storage_fingerprint
        history = runtime.storage_history
        armed = False
        def capture(*args):
            nonlocal armed
            value = fingerprint(*args)
            armed = True
            return value
        def replay(*args):
            if armed:
                artifact.write_bytes(b'changed during historical replay\n')
            return history(*args)
        with patch.object(runtime, 'storage_fingerprint', side_effect=capture), \
                patch.object(runtime, 'storage_history', side_effect=replay):
            with self.assertRaisesRegex(graph.GraphError, 'evidence changed during historical'):
                self.transition(reconcile=True)
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'STORAGE_RECONCILIATION_REQUIRED')
        self.assertEqual(artifact.read_bytes(), b'changed during historical replay\n')

    def test_pending_delete_reconciliation_cannot_borrow_historical_source(self):
        def interrupt(phase):
            if phase == 'AFTER_INTENT':
                raise RuntimeError('before switch')
        with patch.object(runtime, 'storage_point', side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, 'before switch'):
                self.transition()
        self.authorization['source'] = 'd' * 64
        with self.assertRaisesRegex(graph.GraphError, 'ownership/source/scope changed'):
            self.transition(reconcile=True)
        self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())

    def test_after_intent_evidence_drift_refuses_before_mode_switch(self):
        def change(phase):
            if phase == 'AFTER_INTENT':
                with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
                    db.execute('CREATE TABLE unapproved_late_change(value TEXT)')
                db.close()
        with patch.object(runtime, 'storage_point', side_effect=change):
            with self.assertRaises(graph.GraphError):
                self.transition()
        self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')

    def test_real_closed_scope_transition_and_concurrent_canonical_checkpoint(self):
        # Real Git/SQLite/application/closure/authorization path. Only upstream
        # selection/reviewer fixtures are doubled, as in ExecutionTests.
        self.history_patch.stop()
        from scripts.masterpiece import test_graph_execution as fixtures
        from scripts.masterpiece import graph_admission as admission
        import base64
        spec_name = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'
        spec_bytes = (runtime.ROOT / spec_name).read_bytes()
        fixture = fixtures.ExecutionTests('runTest')
        try:
            fixture.setUp()
            fixtures.handoffs.append(fixture.directory, fixture.active['id'], 'codex-main', 0,
                                     'RELEASED', {'reason': 'fixture D storage construction'})
            fixture.assign('GRAPH-DASHBOARD')
            changes = {name: b'# GRAPH-WAL-TRANSITION-V1 fixture scope\n' for name in (
                'scripts/masterpiece/engineering_graph_runtime.py', 'scripts/masterpiece/engineering_graph.py',
                'docs/architecture/ENGINEERING_GRAPH.md')}
            for name in changes:
                (fixture.root / name).parent.mkdir(parents=True, exist_ok=True)
            (fixture.root / spec_name).parent.mkdir(parents=True, exist_ok=True)
            (fixture.root / spec_name).write_bytes(spec_bytes)
            fixtures.handoffs.append(fixture.directory, fixture.active['id'], 'codex-main', 0, 'CHECKPOINT',
                                     {'summary': 'fixture original storage authorization prefix',
                                      'next_action': 'review the exact fixture scope', 'findings': []})
            fixture.proposal = admission.prepare(fixture.directory, 'codex-main', fixture.active['id'], 1,
                                                 {'changes': [{'path': name, 'after_base64': base64.b64encode(data).decode()}
                                                              for name, data in changes.items()]})
            request = fixture.request(seq=1)
            fixture.record(request)
            applied = fixtures.execution.apply(fixture.directory, 'codex-main', fixture.active['id'], 1,
                                                request['request']['id'])
            execution_id = applied['executions'][0]['id']
            arguments = (fixture.directory, 'codex-main', fixture.active['id'], 1, execution_id)
            with self.assertRaisesRegex(graph.GraphError, 'explicit scope close'):
                runtime.storage_wal(*arguments)
            fixture.close(request, seq=1)
            with self.assertRaises(graph.GraphError):
                runtime.storage_wal(fixture.directory, 'wrong-owner', fixture.active['id'], 1, execution_id)
            name = next(iter(changes))
            (fixture.root / name).write_bytes(b'unapproved source drift\n')
            with self.assertRaises(graph.GraphError):
                runtime.storage_wal(*arguments)
            (fixture.root / name).write_bytes(changes[name])
            before = runtime.storage_fingerprint(fixture.directory)
            def interrupted(phase):
                if phase == 'AFTER_SWITCH':
                    raise RuntimeError('fixture lost acknowledgement')
            with patch.object(runtime, 'storage_point', side_effect=interrupted):
                with self.assertRaisesRegex(RuntimeError, 'lost acknowledgement'):
                    runtime.storage_wal(*arguments)
            (fixture.root / name).write_bytes(b'unapproved source after switch\n')
            with self.assertRaises(graph.GraphError):
                with runtime.connect(fixture.directory):
                    pass
            with patch.object(graph, 'build', side_effect=AssertionError('no current graph approval')):
                recovered = runtime.storage_wal(*arguments, reconcile=True)
            self.assertEqual(recovered['authority'], 'HISTORICAL_STORAGE_ONLY')
            self.assertFalse(recovered['reused'])
            self.assertEqual((fixture.root / name).read_bytes(), b'unapproved source after switch\n')
            with self.assertRaises(graph.GraphError):
                fixtures.execution.check_context(fixture.directory, execution_id, 'codex-main',
                                                 fixture.active['id'], 1)
            (fixture.root / name).write_bytes(changes[name])
            self.assertEqual(runtime.storage_fingerprint(fixture.directory), before)
            with runtime.connect(fixture.directory) as reader:
                self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                                (fixture.active['id'],)).fetchone()[0], 1)
                fixtures.handoffs.append(fixture.directory, fixture.active['id'], 'codex-main', 1, 'CHECKPOINT',
                                         {'summary': 'fixture concurrent canonical commit',
                                          'next_action': 'retain all evidence; no task approval', 'findings': []})
                self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                                (fixture.active['id'],)).fetchone()[0], 1)
            with runtime.connect(fixture.directory) as reader:
                self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                                (fixture.active['id'],)).fetchone()[0], 2)
            self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            # A later source change must not revoke historical storage mode.
            (fixture.root / name).write_bytes(b'later source, not current implementation approval\n')
            with patch.object(graph, 'build', side_effect=AssertionError('not a current graph approval')):
                self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            # Raw scope bytes, base identities and both original event prefixes
            # are independently required. These mutations use only fixture DBs.
            mutations = [('graph_scopes', field, 'id=?', (request['request']['id'],))
                         for field in ('request', 'response', 'closure')]
            mutations += [('graph_executions', 'base', 'id=?', (execution_id,)),
                          ('graph_handoffs', 'base', 'id=?', (fixture.active['id'],)),
                          ('graph_handoff_events', 'payload', 'handoff=? AND seq=1', (fixture.active['id'],)),
                          ('graph_execution_events', 'payload', 'execution=? AND seq=1', (execution_id,))]
            for table, field, predicate, parameters in mutations:
                with self.subTest(historical_component=table + '.' + field):
                    with sqlite3.connect(fixture.directory / 'attempts.sqlite3') as db:
                        original = db.execute(f'SELECT {field} FROM {table} WHERE {predicate}', parameters).fetchone()[0]
                        db.execute(f'UPDATE {table} SET {field}=? WHERE {predicate}', ('{}', *parameters))
                    db.close()
                    try:
                        with self.assertRaises((graph.GraphError, KeyError, ValueError)):
                            runtime.storage_state(fixture.directory)
                    finally:
                        with sqlite3.connect(fixture.directory / 'attempts.sqlite3') as db:
                            db.execute(f'UPDATE {table} SET {field}=? WHERE {predicate}', (original, *parameters))
                        db.close()
                    self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            # A substituted row plus a coherently updated row digest must not
            # override the immutable intent's original proof.
            for table, field, predicate, parameters in mutations:
                with self.subTest(rehashed_component=table + '.' + field):
                    hash_field = field + '_sha' if table == 'graph_scopes' else 'base_sha' if field == 'base' else 'sha'
                    with sqlite3.connect(fixture.directory / 'attempts.sqlite3') as db:
                        db.row_factory = sqlite3.Row
                        row = db.execute(f'SELECT * FROM {table} WHERE {predicate}', parameters).fetchone()
                        changed = graph.strict_json(row[field])
                        changed['storage_substitution_probe'] = True
                        raw = json.dumps(changed, sort_keys=True)
                        if table == 'graph_scopes':
                            digest = hashlib.sha256(raw.encode()).hexdigest()
                        elif field == 'base':
                            digest = graph.digest(changed)
                        elif table == 'graph_handoff_events':
                            digest = fixtures.handoffs.event_digest(parameters[0], row['seq'], row['kind'],
                                                                    changed, row['previous_sha'])
                        else:
                            digest = fixtures.execution.event_digest(parameters[0], row['seq'], row['kind'],
                                                                     changed, row['previous_sha'])
                        db.execute(f'UPDATE {table} SET {field}=?, {hash_field}=? WHERE {predicate}',
                                   (raw, digest, *parameters))
                    db.close()
                    try:
                        with self.assertRaises((graph.GraphError, KeyError, ValueError)):
                            runtime.storage_state(fixture.directory)
                    finally:
                        with sqlite3.connect(fixture.directory / 'attempts.sqlite3') as db:
                            db.execute(f'UPDATE {table} SET {field}=?, {hash_field}=? WHERE {predicate}',
                                       (row[field], row[hash_field], *parameters))
                        db.close()
                    self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            # Future canonical history must not be compared with the old
            # whole-store digest or treated as a changed pinned prefix.
            (fixture.root / name).write_bytes(changes[name])
            with runtime.connect(fixture.directory, writable=True) as db:
                fixtures.execution.append(db, execution_id, 'RECONCILED',
                                          {'groups': [], 'reason': 'fixture later retained observation'})
            self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            fixtures.handoffs.append(fixture.directory, fixture.active['id'], 'codex-main', 2,
                                     'RELEASED', {'reason': 'fixture later ownership boundary'})
            self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            original_handoff = fixture.active['id']
            fixture.assign('GRAPH-DASHBOARD')
            self.assertNotEqual(fixture.active['id'], original_handoff)
            self.assertEqual(runtime.storage_state(fixture.directory)['state'], 'CURRENT_WAL')
            with self.assertRaisesRegex(graph.GraphError, 'exact current ownership'):
                runtime.storage_checkpoint(fixture.directory, 'codex-main', original_handoff, 2)
            with patch.object(graph, 'build', side_effect=AssertionError('maintenance grants no source approval')):
                checkpointed = runtime.storage_checkpoint(fixture.directory, 'codex-main', fixture.active['id'], 0)
            self.assertEqual(checkpointed['state'], 'STORAGE_CHECKPOINTED')
        finally:
            fixture.doCleanups()


class LegacyCompletionStorageTests(unittest.TestCase):
    """Real storage/history; inherited graph/selection/native and check fixtures."""

    def setUp(self):
        from scripts.masterpiece import test_graph_execution as fixtures
        from scripts.masterpiece import graph_admission as admission
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_bootstrap as bootstrap
        import base64
        self.completion, self.handoffs = completion, fixtures.handoffs
        spec = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'
        spec_bytes = (runtime.ROOT / spec).read_bytes()
        fixture = self.fixture = fixtures.ExecutionTests('runTest')
        self.addCleanup(fixture.doCleanups)
        fixture.setUp()
        self.directory = fixture.directory
        self.handoffs.append(self.directory, fixture.active['id'], 'codex-main', 0,
                             'RELEASED', {'reason': 'construct disposable legacy D history'})
        fixture.assign('GRAPH-DASHBOARD')
        self.origin = fixture.active['id']
        changes = {name: b'# Legacy dashboard correction; no storage transition declaration\n' for name in (
            'scripts/masterpiece/engineering_graph_runtime.py', 'scripts/masterpiece/engineering_graph.py',
            'docs/architecture/ENGINEERING_GRAPH.md')}
        for name in changes:
            (fixture.root / name).parent.mkdir(parents=True, exist_ok=True)
        (fixture.root / spec).parent.mkdir(parents=True, exist_ok=True)
        (fixture.root / spec).write_bytes(spec_bytes)
        fixture.proposal = admission.prepare(self.directory, 'codex-main', self.origin, 0,
            {'changes': [{'path': name, 'after_base64': base64.b64encode(raw).decode()}
                         for name, raw in changes.items()]})
        self.scope = fixture.request()
        fixture.record(self.scope)
        applied = fixture.apply(self.scope)
        self.execution = applied['executions'][0]['id']
        self.handoffs.append(self.directory, self.origin, 'codex-main', 0, 'CHECKPOINT',
            {'summary': 'valid same-handoff checkpoint after application',
             'next_action': 'close the applied legacy scope', 'findings': []})
        fixture.close(self.scope, seq=1)
        with runtime.connect(self.directory) as db:
            closed = db.execute('SELECT closure FROM graph_scopes WHERE id=?',
                                (self.scope['request']['id'],)).fetchone()[0]
            self.assertNotEqual(graph.strict_json(closed)['handoff_head'], self.scope['request']['handoff_head'])
        for change in self.scope['request']['proposal']['capsule']['changes']:
            self.assertNotIn(b'GRAPH-WAL-TRANSITION-V1', base64.b64decode(change['after_base64']))
        with self.assertRaisesRegex(graph.GraphError, 'not explicit'):
            runtime.storage_declaration(self.scope['request'])
        self.handoffs.append(self.directory, self.origin, 'codex-main', 1,
                             'RELEASED', {'reason': 'legacy correction predates current D owner'})
        fixture.assign('GRAPH-DASHBOARD')
        self.active = fixture.active['id']
        self.assertNotEqual(self.active, self.origin)
        executed = sorted({'scripts.masterpiece.' + name
                           for group in completion.HANDLERS['GRAPH-DASHBOARD'] for name in group})
        self.current = (runtime.binding(fixture.value),
                        {task: str(uuid.uuid4()) for task in ('GRAPH-PROJECTION', 'GRAPH-RUNTIME')}, executed)
        # Retain typed attempt identities/epoch mappings; their report contents
        # remain the explicit upstream context double, not executed suite proof.
        with runtime.connect(self.directory, writable=True) as db:
            for task, identifier in self.current[1].items():
                db.execute("INSERT INTO attempts(id,task,binding,state) VALUES (?,?,?,'PASSED')",
                           (identifier, task, self.current[0]))
            repairs.ensure_attempt_epochs(db)
        self.checks = self.enterContext(patch.object(completion, 'context', return_value=self.current))
        self.enterContext(patch.object(bootstrap, 'observe', return_value={
            'state': 'CURRENT_ENGINEERING_EVIDENCE', 'id': 'GRAPH-TASKS', 'review_sha256': 'fixture-bootstrap'}))
        self.prepared = completion.prepare(self.directory, 'codex-main', 'independent-storage-reviewer',
                                           self.active, 0, 'GRAPH-DASHBOARD')
        request = self.prepared['request']
        self.request_id = request['id']
        self.assertEqual(completion.implementation_scopes(request['scopes']), [self.scope['request']['id']])
        response = {'request_id': self.request_id, 'request_sha256': self.prepared['request_sha256'],
            'reviewer': request['reviewer'], 'binding': request['binding'],
            'criteria': [{'id': key, 'boundary': 'Disposable late-legacy storage boundary',
                          'evidence': 'Real fixture scope/application/closure; synthetic upstream checks',
                          'falsifier': 'Changed current or historical evidence must refuse',
                          'tests': request['tests'][key], 'scopes': [self.scope['request']['id']]}
                         for key in request['criteria']],
            'findings': [], 'in_scope_limitations': [], 'exclusions': completion.EXCLUSIONS}
        raw = json.dumps(response, indent=2).encode()
        path = self.directory / 'legacy-completion-review.json'
        path.write_bytes(raw)
        path.chmod(0o600)
        result = completion.record_review(self.directory, self.request_id, self.prepared['request_sha256'],
                                          hashlib.sha256(raw).hexdigest(), path)
        self.assertEqual(result['state'], 'CURRENT_ENGINEERING_COMPLETION')
        self.assertFalse(result['implementation_authority'])
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'LEGACY_DELETE')

    def transition(self, **kwargs):
        return runtime.storage_wal(self.directory, 'codex-main', self.active, 0,
                                   request_id=self.request_id, **kwargs)

    @contextmanager
    def changed_row(self, table, identifier, **changes):
        # Deliberately corrupt only this disposable SQLite fixture, then restore
        # the exact original bytes. Never a production state-repair mechanism.
        with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
            original = db.execute('SELECT ' + ','.join(changes) + ' FROM ' + table + ' WHERE id=?',
                                  (identifier,)).fetchone()
            statement = 'UPDATE ' + table + ' SET ' + ','.join(key + '=?' for key in changes) + ' WHERE id=?'
            db.execute(statement, (*changes.values(), identifier))
        db.close()
        try:
            yield
        finally:
            with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
                db.execute(statement, (*original, identifier))
            db.close()

    def assert_unpublished(self):
        self.assertFalse((self.directory / runtime.STORAGE_INTENT).exists())
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
        with runtime.storage_connection(self.directory) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode').fetchone()[0], 'delete')

    def test_legacy_completion_transition_reuses_and_coexists_with_canonical_writer(self):
        before = runtime.storage_fingerprint(self.directory)
        first = self.transition()
        self.assertFalse(first['reused'])
        self.assertEqual(runtime.storage_fingerprint(self.directory), before)
        intent, result = runtime.storage_records(self.directory)
        self.assertEqual(intent['protocol'], 'GRAPH-WAL-TRANSITION-V2')
        self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
        # The completion row stores a canonical parsed request digest, whereas
        # the deliberately pretty-printed independent response binds raw bytes.
        with runtime.connect(self.directory) as db:
            row = db.execute('SELECT * FROM graph_completion WHERE id=?', (self.request_id,)).fetchone()
            self.assertEqual(row['request_sha'], graph.digest(graph.strict_json(row['request'])))
            self.assertNotEqual(row['request_sha'], hashlib.sha256(row['request'].encode()).hexdigest())
            self.assertEqual(row['response_sha'], hashlib.sha256(row['response'].encode()).hexdigest())
            self.assertNotEqual(row['response_sha'], graph.digest(graph.strict_json(row['response'])))
        retained = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
        with runtime.connect(self.directory) as reader:
            self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                            (self.active,)).fetchone()[0], 0)
            self.handoffs.append(self.directory, self.active, 'codex-main', 0, 'CHECKPOINT',
                {'summary': 'real concurrent canonical fixture write',
                 'next_action': 'retain historical storage evidence only', 'findings': []})
            self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                            (self.active,)).fetchone()[0], 0)
        with runtime.connect(self.directory) as reader:
            self.assertEqual(reader.execute('SELECT seq FROM graph_handoffs WHERE id=?',
                                            (self.active,)).fetchone()[0], 1)
        # A completed migration is historical. Its original exact command
        # identity reuses it despite the legitimate later checkpoint.
        second = self.transition()
        self.assertTrue(second['reused'])
        self.assertEqual(first['result_sha256'], second['result_sha256'])
        self.assertEqual(runtime.storage_records(self.directory), (intent, result))
        self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), retained)

    def test_legacy_completion_receipt_survives_device_renumbering(self):
        first = self.transition()
        real = runtime.storage_identity
        renumbered = lambda directory: {**real(directory), 'device': real(directory)['device'] + 2}
        with patch.object(runtime, 'storage_identity', side_effect=renumbered):
            self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
            second = self.transition()
        self.assertTrue(second['reused'])
        self.assertEqual(second['result_sha256'], first['result_sha256'])
        moved = lambda directory: {**real(directory), 'inode': real(directory)['inode'] + 1}
        with patch.object(runtime, 'storage_identity', side_effect=moved):
            with self.assertRaisesRegex(graph.GraphError, 'changed store identity'):
                runtime.storage_state(self.directory)

    def test_legacy_completion_pending_intent_reconciles_after_device_renumbering(self):
        def interrupt(phase):
            if phase == 'AFTER_INTENT':
                raise RuntimeError('fixture interruption before switch')
        with patch.object(runtime, 'storage_point', side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, 'before switch'):
                self.transition()
        intent_raw = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
        real = runtime.storage_identity
        renumbered = lambda directory: {**real(directory), 'device': real(directory)['device'] + 2}
        with patch.object(runtime, 'storage_identity', side_effect=renumbered):
            result = self.transition(reconcile=True)
            self.assertFalse(result['reused'])
            self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')
        self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), intent_raw)

    def test_legacy_completion_refusals_publish_no_intent(self):
        for execution_id, request_id in ((None, None), (self.execution, self.request_id)):
            with self.subTest(selectors=(execution_id, request_id)):
                with self.assertRaises(graph.GraphError):
                    runtime.storage_wal(self.directory, 'codex-main', self.active, 0,
                                        execution_id, request_id=request_id)
                for verb in ('storage-wal', 'storage-reconcile'):
                    output = io.StringIO()
                    args = [verb, '--evidence-dir', str(self.directory), '--owner', 'codex-main',
                            '--handoff', self.active, '--expected-seq', '0']
                    if execution_id:
                        args += ['--execution-id', execution_id, '--request-id', request_id]
                    with redirect_stdout(output):
                        self.assertEqual(graph.main(args), 1)
                    self.assertIn('exactly one', json.loads(output.getvalue())['error'])
                self.assert_unpublished()
        for owner, handoff, seq, key in (('wrong-owner', self.active, 0, self.request_id),
                ('codex-main', self.origin, 0, self.request_id), ('codex-main', self.active, 1, self.request_id),
                ('codex-main', self.active, 0, str(uuid.uuid4()))):
            with self.subTest(owner=owner, handoff=handoff, seq=seq, request=key):
                with self.assertRaises(graph.GraphError):
                    runtime.storage_wal(self.directory, owner, handoff, seq, request_id=key)
                self.assert_unpublished()
        with runtime.connect(self.directory) as db:
            row = dict(db.execute('SELECT * FROM graph_completion WHERE id=?', (self.request_id,)).fetchone())
        variants = [('canonical-request-sha', {'request_sha': '0' * 64}),
                    ('raw-response-sha', {'response_sha': graph.digest(graph.strict_json(row['response']))})]
        for name in ('non-D', 'self-review', 'binding', 'missing-scope', 'missing-test', 'rejected', 'limitation'):
            request, response = graph.strict_json(row['request']), graph.strict_json(row['response'])
            if name == 'non-D':
                request['task'] = 'GRAPH-COMPLETION'
            elif name == 'self-review':
                request['reviewer'] = request['owner']; response['reviewer'] = request['owner']
            elif name == 'binding':
                request['binding'] = response['binding'] = '0' * 64
            elif name == 'missing-scope':
                request['scopes'] = []
            elif name == 'missing-test':
                request['tests'][request['criteria'][0]].pop()
                response['criteria'][0]['tests'] = request['tests'][request['criteria'][0]]
            else:
                response['findings' if name == 'rejected' else 'in_scope_limitations'] = ['fixture refusal']
            sha = graph.digest(request)
            response['request_sha256'] = sha
            raw = json.dumps(response)
            variants.append((name, {'task': request['task'], 'request': json.dumps(request), 'request_sha': sha,
                                    'response': raw, 'response_sha': hashlib.sha256(raw.encode()).hexdigest()}))
        for name, changes in variants:
            with self.subTest(completion=name), self.changed_row('graph_completion', self.request_id, **changes):
                with self.assertRaises(graph.GraphError):
                    self.transition()
                self.assert_unpublished()
        replacement = copy.deepcopy(self.prepared['request'])
        replacement['id'] = str(uuid.uuid4())
        with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
            db.execute('INSERT INTO graph_completion VALUES (?,?,?,?,NULL,NULL)',
                       (replacement['id'], replacement['task'], json.dumps(replacement), graph.digest(replacement)))
        db.close()
        try:
            with self.assertRaises(graph.GraphError):
                self.transition()
            self.assert_unpublished()
        finally:
            with sqlite3.connect(self.directory / 'attempts.sqlite3') as db:
                db.execute('DELETE FROM graph_completion WHERE id=?', (replacement['id'],))
            db.close()
        with runtime.connect(self.directory) as db:
            scope = dict(db.execute('SELECT * FROM graph_scopes WHERE id=?', (self.scope['request']['id'],)).fetchone())
        unapplied = graph.strict_json(scope['closure'])
        unapplied['application']['state'] = 'NOT_APPLIED'
        raw = json.dumps(unapplied)
        for changes in ({'closure': None, 'closure_sha': None},
                        {'closure': raw, 'closure_sha': hashlib.sha256(raw.encode()).hexdigest()}):
            with self.subTest(scope=changes), self.changed_row('graph_scopes', scope['id'], **changes):
                with self.assertRaises(graph.GraphError):
                    self.transition()
                self.assert_unpublished()
        self.checks.return_value = (self.current[0], {**self.current[1], 'GRAPH-RUNTIME': 'changed'}, self.current[2])
        try:
            with self.assertRaises(graph.GraphError):
                self.transition()
            self.assert_unpublished()
        finally:
            self.checks.return_value = self.current
        history = runtime.storage_completion_history
        changed_binding = patch.object(runtime, 'binding', return_value='0' * 64)
        changed = False
        def drift_inside_history(*args, **kwargs):
            nonlocal changed
            proof = history(*args, **kwargs)
            if not changed:
                changed_binding.start()
                changed = True
            return proof
        try:
            with patch.object(runtime, 'storage_completion_history', side_effect=drift_inside_history):
                # Exercise the authorization leaf itself: a later caller replay
                # must not conceal a stale authorization returned by this one.
                with self.assertRaises(graph.GraphError):
                    runtime.storage_completion_authorization(
                        self.directory, 'codex-main', self.active, 0, self.request_id)
            self.assertTrue(changed)
            self.assert_unpublished()
        finally:
            if changed:
                changed_binding.stop()
        with patch.object(runtime, 'binding', return_value='0' * 64):
            with self.assertRaises(graph.GraphError):
                self.transition()
            self.assert_unpublished()
        with patch.object(repairs, 'attempt_epoch', return_value='0' * 64):
            with self.assertRaises(graph.GraphError):
                self.transition()
            self.assert_unpublished()
        with self.changed_row('attempts', self.current[1]['GRAPH-RUNTIME'], process_group=912345), \
                patch.object(runtime, 'group_alive', side_effect=lambda group: group == 912345):
            with self.assertRaisesRegex(graph.GraphError, 'RUNNING'):
                self.transition()
            self.assert_unpublished()
        self.handoffs.append(self.directory, self.active, 'codex-main', 0, 'CHECKPOINT',
            {'summary': 'completion owner head changed', 'next_action': 'renew independently', 'findings': []})
        with self.assertRaises(graph.GraphError):
            runtime.storage_wal(self.directory, 'codex-main', self.active, 1, request_id=self.request_id)
        self.handoffs.append(self.directory, self.active, 'codex-main', 1,
                             'RELEASED', {'reason': 'released ownership cannot authorize migration'})
        with self.assertRaises(graph.GraphError):
            self.transition()
        self.assert_unpublished()

    def test_legacy_pending_delete_needs_current_but_wal_replays_supplied_history(self):
        def interrupt(phase):
            if phase == 'AFTER_INTENT':
                raise RuntimeError('fixture interruption before switch')
        with patch.object(runtime, 'storage_point', side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, 'before switch'):
                self.transition()
        intent_raw = (self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes()
        with self.assertRaises(graph.GraphError):
            self.transition()
        self.checks.return_value = ('0' * 64, self.current[1], self.current[2])
        try:
            with self.assertRaises(graph.GraphError):
                self.transition(reconcile=True)
            self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')
        finally:
            self.checks.return_value = self.current
        with patch.object(repairs, 'attempt_epoch', return_value='0' * 64):
            with self.assertRaises(graph.GraphError):
                self.transition(reconcile=True)
            self.assertEqual(runtime.storage_state(self.directory)['mode'], 'delete')
        artifact_dir = self.directory / str(uuid.uuid4())
        artifact_dir.mkdir(mode=0o700)
        artifact = artifact_dir / 'retained.log'
        artifact.write_bytes(b'late unapproved artifact')
        artifact.chmod(0o600)
        with self.assertRaises(graph.GraphError):
            self.transition(reconcile=True)
        artifact.unlink(); artifact_dir.rmdir()
        # Normal execution still needs current authorization after the switch.
        # Only a later explicit already-WAL reconcile may use frozen history.
        def revoke(phase):
            if phase == 'AFTER_SWITCH':
                self.checks.return_value = ('0' * 64, self.current[1], self.current[2])
        with patch.object(runtime, 'storage_point', side_effect=revoke):
            with self.assertRaises(graph.GraphError):
                self.transition(reconcile=True)
        self.assertEqual(runtime.storage_state(self.directory)['mode'], 'wal')
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
        with patch.object(self.completion, 'observe', side_effect=AssertionError('historical replay recursed')), \
                patch.object(graph, 'build', side_effect=AssertionError('current graph replay')):
            # Storage observation/reconcile must use its supplied historical
            # rows, even when current completion/graph admission is unavailable.
            result = self.transition(reconcile=True)
            self.assertEqual(result['authority'], 'HISTORICAL_STORAGE_ONLY')
            self.assertFalse(result['reused'])
            self.assertEqual((self.directory / runtime.STORAGE_INTENT / 'record.json').read_bytes(), intent_raw)
            with runtime.storage_connection(self.directory) as reader:
                row = dict(reader.execute('SELECT * FROM graph_completion WHERE id=?', (self.request_id,)).fetchone())
                with self.changed_row('graph_completion', self.request_id,
                                      response=row['response'] + ' ',
                                      response_sha=hashlib.sha256((row['response'] + ' ').encode()).hexdigest()):
                    self.assertEqual(runtime.storage_state(self.directory, reader)['state'], 'CURRENT_WAL')
                    with self.assertRaises(graph.GraphError):
                        runtime.storage_state(self.directory)
            self.assertEqual(runtime.storage_state(self.directory)['state'], 'CURRENT_WAL')


    def test_legacy_completion_artifact_fences_follow_each_semantic_replay(self):
        retained = self.directory / str(uuid.uuid4())
        retained.mkdir(mode=0o700)
        artifact = retained / 'retained.log'
        original = b'original retained evidence\n'
        artifact.write_bytes(original)
        artifact.chmod(0o600)
        authorize = runtime.storage_completion_authorization
        # Count actual current replays, without substituting their results.
        # Pre-intent -> pre-switch -> post-switch failures leave each next
        # immutable recovery phase available for the following assertion.
        for boundary, call, reconcile, expected_mode in (
                ('pre-intent', 2, False, 'delete'), ('pre-switch', 3, False, 'delete'),
                ('post-switch', 3, True, 'wal')):
            calls = 0
            def mutate_after_authorization(*args):
                nonlocal calls
                result = authorize(*args)
                calls += 1
                if calls == call:
                    artifact.write_bytes(b'changed during current semantic replay\n')
                return result
            with self.subTest(boundary=boundary), \
                    patch.object(runtime, 'storage_completion_authorization', side_effect=mutate_after_authorization):
                with self.assertRaisesRegex(graph.GraphError, 'storage evidence'):
                    self.transition(reconcile=reconcile)
            self.assertEqual(calls, call)
            self.assertEqual(runtime.storage_state(self.directory)['mode'], expected_mode)
            self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
            if boundary == 'pre-intent':
                self.assertFalse((self.directory / runtime.STORAGE_INTENT).exists())
            artifact.write_bytes(original)
        owner_record = self.handoffs.current_record
        def mutate_after_owner(db):
            record = owner_record(db)
            artifact.write_bytes(b'changed inside historical owner replay\n')
            return record
        with patch.object(self.completion, 'observe', side_effect=AssertionError('historical replay recursed')), \
                patch.object(self.handoffs, 'current_record', side_effect=mutate_after_owner):
            with self.assertRaisesRegex(graph.GraphError, 'storage evidence'):
                self.transition(reconcile=True)
        self.assertFalse((self.directory / runtime.STORAGE_RESULT).exists())
        artifact.write_bytes(original)
        self.assertEqual(self.transition(reconcile=True)['state'], 'WAL_ENABLED')


class DashboardTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='brightpath-dashboard-test-')
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        runtime.initialize(self.directory)

    def test_activity_is_bounded_recorded_data_without_replay_lease_or_approval(self):
        attempt = str(uuid.uuid4())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('INSERT INTO attempts(id,task,binding,state,process_group) VALUES (?,?,?,?,?)',
                       (attempt, 'GRAPH-RUNTIME', 'not-validated-source', 'PASSED', None))
        before = (self.directory / 'attempts.sqlite3').read_bytes()
        with (patch.object(graph, 'build', side_effect=AssertionError('no source replay')),
             patch.object(runtime, 'lease', side_effect=AssertionError('no executor lease')),
              patch.object(runtime, 'observe', side_effect=AssertionError('no check approval'))):
            result = dashboard.collect(self.directory, 'activity')
        self.assertEqual(result['data']['validation'], 'NOT_REVALIDATED')
        self.assertIsNone(result['data']['ownership'])
        self.assertEqual(result['data']['attempts'], [{'id': attempt, 'task': 'GRAPH-RUNTIME',
            'recorded_state': 'PASSED', 'validation': 'NOT_REVALIDATED', 'group_observed_present': False}])
        self.assertEqual(set(result), {'read_only', 'mode', 'observed_at', 'data'})
        self.assertEqual((self.directory / 'attempts.sqlite3').read_bytes(), before)
        self.assertLess(len(json.dumps(result).encode()), 64 * 1024)

    def test_activity_missing_partial_or_malformed_storage_fails_without_initialization(self):
        absent = self.directory / 'absent'
        absent.mkdir(mode=0o700)
        with self.assertRaises(sqlite3.OperationalError):
            dashboard.collect(absent, 'activity')
        self.assertEqual(list(absent.iterdir()), [])
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('DROP TABLE graph_handoff_events')
        with self.assertRaisesRegex(graph.GraphError, 'partial handoff schema'):
            dashboard.collect(self.directory, 'activity')

    def test_activity_handoff_payload_is_unvalidated_bounded_and_never_exposed(self):
        identifier = str(uuid.uuid4())
        base = {'owner': 'fixture-owner', 'selection': {'node': 'GRAPH-DASHBOARD'},
                'private_capsule': 'MUST_NOT_BE_EXPOSED'}
        with runtime.connect(self.directory, writable=True) as db:
            dashboard.handoffs.create_tables(db)
            db.execute('INSERT INTO graph_handoffs VALUES (?,?,?,?,?)',
                       (identifier, json.dumps(base), 'deliberately-unvalidated', 0, 'unvalidated-head'))
            db.execute('UPDATE graph_handoff_cursor SET handoff=?', (identifier,))
        result = dashboard.collect(self.directory, 'activity')
        self.assertEqual(result['data']['ownership'], {'id': identifier, 'node': 'GRAPH-DASHBOARD',
            'owner': 'fixture-owner', 'seq': 0, 'validation': 'NOT_REVALIDATED'})
        self.assertNotIn('MUST_NOT_BE_EXPOSED', json.dumps(result))
        for value in ('not-json', 'x' * (dashboard.ACTIVITY_BASE_LIMIT + 1),
                      json.dumps({**base, 'owner': '\u00e9' * 129}), '[]'):
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('UPDATE graph_handoffs SET base=?', (value,))
            with self.assertRaises((graph.GraphError, ValueError)):
                dashboard.collect(self.directory, 'activity')

    def test_activity_raw_state_and_group_presence_never_imply_verified_running_work(self):
        first, latest = str(uuid.uuid4()), str(uuid.uuid4())
        with runtime.connect(self.directory, writable=True) as db:
            for identifier, state in ((first, 'PASSED'), (latest, 'INDETERMINATE')):
                db.execute('INSERT INTO attempts(id,task,binding,state,process_group) VALUES (?,?,?,?,?)',
                           (identifier, 'GRAPH-RUNTIME', 'unvalidated', state, 123456))
        with patch.object(runtime, 'group_alive', return_value=True):
            attempts = dashboard.collect(self.directory, 'activity')['data']['attempts']
        self.assertEqual(len(attempts), 1)
        self.assertEqual(attempts[0]['id'], latest)
        self.assertEqual(attempts[0]['recorded_state'], 'INDETERMINATE')
        self.assertTrue(attempts[0]['group_observed_present'])
        self.assertEqual(attempts[0]['validation'], 'NOT_REVALIDATED')
        for forbidden in ('live', 'current_state', 'binding', 'started_at', 'duration_seconds'):
            self.assertNotIn(forbidden, attempts[0])

    def test_graph_projects_actual_dependencies_without_completion_claim(self):
        value = graph.build()
        result = dashboard.graph_view(value)
        nodes, requires, _ = graph.validate(value)
        self.assertEqual(result['total_nodes'], len(nodes))
        self.assertEqual(result['total_edges'], len(value['edges']))
        self.assertTrue(result['source_availability_is_not_completion'])
        for node in result['nodes']:
            self.assertEqual(set(node['requires']), requires[node['id']])
            self.assertNotIn('complete', node)
            self.assertNotIn('payload', node)
        wire = dashboard.graph_wire(value)
        self.assertEqual(wire['schema_version'], 2)
        self.assertEqual(wire['kind'], 'GRAPH_INDEXED_EDGES_V2')
        self.assertEqual(wire['edge_types'], sorted(graph.RELATIONS))
        self.assertEqual(wire['total_nodes'], result['total_nodes'])
        self.assertEqual(wire['total_edges'], result['total_edges'])
        rebuilt = [{'from': wire['nodes'][source]['id'], 'to': wire['nodes'][target]['id'],
                    'type': wire['edge_types'][relation]} for source, target, relation in wire['edges']]
        self.assertEqual(rebuilt, result['edges'])
        self.assertEqual(wire['nodes'], result['nodes'])
        self.assertLess(len(json.dumps(wire)), len(json.dumps(result)))

    def test_overview_reads_real_store_without_creating_handoff_or_review_tables(self):
        path = self.directory / 'attempts.sqlite3'
        before = path.read_bytes()
        result = dashboard.collect(self.directory, 'overview')
        self.assertTrue(result['read_only'])
        self.assertIsNone(result['data']['ownership'])
        self.assertEqual(result['data']['attempts']['total'], 0)
        self.assertEqual(path.read_bytes(), before)
        self.assertFalse(any(item.suffix == '.pyc' for item in self.directory.rglob('*')))

    def test_overview_releases_writer_lease_before_projection(self):
        entered = threading.Event()
        resume = threading.Event()
        results, errors = [], []
        original = runtime.project

        def paused(*args, **kwargs):
            entered.set()
            if not resume.wait(5):
                raise TimeoutError("dashboard overview did not resume")
            return original(*args, **kwargs)

        def observe():
            try:
                results.append(dashboard.collect(self.directory, 'overview'))
            except Exception as error:
                errors.append(error)

        # Prepare exact current source inputs outside the writer-lease timing
        # boundary; source/build drift is exercised by separate cases.
        value = graph.build()
        binding = runtime.binding(value)
        with patch.object(graph, 'build', return_value=value), \
                patch.object(runtime, 'binding', return_value=binding), \
                patch.object(runtime, 'project', side_effect=paused):
            worker = threading.Thread(target=observe, daemon=True)
            worker.start()
            try:
                self.assertTrue(entered.wait(5))
                with runtime.lease(self.directory):
                    pass
            finally:
                resume.set()
                worker.join(5)
        self.assertFalse(worker.is_alive())
        self.assertEqual(errors, [])
        self.assertTrue(results[0]['read_only'])
        self.assertEqual(results[0]['data']['attempts']['total'], 0)

    def test_missing_storage_is_unavailable_without_initialization(self):
        absent = self.directory / 'missing'
        absent.mkdir(mode=0o700)
        output = io.StringIO()
        with redirect_stdout(output):
            code = dashboard.main(['--evidence-dir', str(absent), '--mode', 'overview'])
        self.assertEqual(code, 1)
        result = json.loads(output.getvalue())
        self.assertTrue(result['read_only'])
        self.assertIn('error', result)
        self.assertEqual(list(absent.iterdir()), [])

    def test_changed_control_snapshot_refuses_mixed_observation(self):
        with patch.object(dashboard.controller, 'control_snapshot', side_effect=[{'a': 1}, {'a': 2}]):
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                dashboard.collect(self.directory, 'graph')

    def test_changed_source_binding_refuses_mixed_observation(self):
        with patch.object(runtime, 'binding', side_effect=['before', 'after']):
            with self.assertRaisesRegex(graph.GraphError, 'source or control'):
                dashboard.collect(self.directory, 'graph')

    def test_overview_check_binding_must_match_outer_observation(self):
        with patch.object(runtime, 'observe', return_value={'binding': 'wrong'}):
            with self.assertRaisesRegex(graph.GraphError, 'source changed'):
                dashboard.collect(self.directory, 'overview')

    def test_primary_projection_drops_commands_capsules_and_permission_flags(self):
        result = dashboard.primary_view({'action': 'IMPLEMENT_EXACT_SCOPE', 'node': 'GRAPH-TASKS',
            'implementation_authority': True, 'command': ['secret-command'],
            'scope': {'state': 'IMPLEMENT_EXACT_SCOPE', 'capsule': 'private-before-bytes'},
            'proposal': 'private-after-bytes'})
        self.assertFalse(result['viewer_can_act'])
        self.assertEqual(result['action'], 'IMPLEMENT_EXACT_SCOPE')
        raw = json.dumps(result)
        for forbidden in ('secret-command', 'private-before-bytes', 'private-after-bytes', 'implementation_authority'):
            self.assertNotIn(forbidden, raw)

    def test_history_limits_are_explicit_and_newest_first(self):
        result = dashboard.bounded(list(range(dashboard.LIMIT + 3)))
        self.assertEqual(result['total'], dashboard.LIMIT + 3)
        self.assertEqual(result['omitted'], 3)
        self.assertEqual(result['items'][0], dashboard.LIMIT + 2)
        self.assertEqual(result['items'][-1], 3)

    def test_review_groups_never_invent_global_recency_or_evict_other_kind(self):
        result = dashboard.grouped_reviews([
            [{'kind': 'bootstrap', 'number': index} for index in range(203)],
            [{'kind': 'completion', 'number': index} for index in range(201)]])
        self.assertEqual(result['total'], 404)
        self.assertEqual(result['omitted'], 4)
        self.assertEqual(len(result['items']), 400)
        self.assertEqual(result['items'][0], {'kind': 'bootstrap', 'number': 202})
        self.assertEqual(result['items'][200], {'kind': 'completion', 'number': 200})
        self.assertIn('within each kind', result['ordering'])

    def test_toolchain_cache_requires_unchanged_os_witnesses(self):
        path = self.directory / 'tool.bin'
        path.write_bytes(b'original')
        info = path.lstat()
        witness = [['stat', str(path), [str(getattr(info, field)) for field in
                    ('st_ino', 'st_dev', 'st_mode', 'st_size', 'st_mtime_ns', 'st_ctime_ns')]],
                   ['absent', str(self.directory / 'optional.bin'), None],
                   ['resolve', str(path), str(path.resolve())]]
        self.assertTrue(dashboard.toolchain_witness_current(witness))
        path.write_bytes(b'changed!')
        os.utime(path, ns=(info.st_atime_ns, info.st_mtime_ns))
        self.assertFalse(dashboard.toolchain_witness_current(witness), 'restored mtime must not hide changed ctime')
        self.assertFalse(dashboard.toolchain_witness_current([]))
        for failing in ("kill", "stdout", "stderr", "wait"):
            with self.subTest(cleanup=failing):
                primary = KeyboardInterrupt("explicit toolchain cancellation")
                process = unittest.mock.Mock()
                process.communicate.side_effect = primary
                action = (process.stdout.close if failing == "stdout" else
                          process.stderr.close if failing == "stderr" else getattr(process, failing))
                action.side_effect = OSError("synthetic cleanup failure")
                with patch.object(dashboard, "_TOOLCHAIN_CACHE", None), \
                        patch.object(dashboard, "node_executable", return_value=str(path)), \
                        patch.object(dashboard, "ToolchainProcess", return_value=process):
                    with self.assertRaises(KeyboardInterrupt) as caught:
                        dashboard.toolchain_binding(self.directory, path)
                self.assertIs(caught.exception, primary)
                process.communicate.assert_called_once_with(timeout=None)
                process.kill.assert_called_once_with()
                process.stdout.close.assert_called_once_with()
                process.stderr.close.assert_called_once_with()
                process.wait.assert_called_once_with(timeout=2)

    def test_real_toolchain_cache_replays_inputs_without_relaunching_node(self):
        script = Path(__file__).parent / 'dashboard/build.mjs'
        result = dashboard.toolchain_binding(graph.ROOT, script)
        with patch.object(dashboard, 'ToolchainProcess', side_effect=AssertionError('Unchanged capture should be reused')):
            self.assertEqual(dashboard.toolchain_binding(graph.ROOT, script), result)

    def test_text_is_bounded_and_redacts_private_paths_without_treating_html_as_markup(self):
        self.assertEqual(dashboard.text('<script>alert(1)</script>'), '<script>alert(1)</script>')
        self.assertNotIn('/private/', dashboard.text('Read /private/tmp/evidence/raw.json failed'))
        self.assertEqual(len(dashboard.text('a' * 800)), dashboard.MAX_TEXT + 1)
        self.assertIsNone(dashboard.text({'untrusted': 'object'}))

    def test_duration_requires_terminal_hash_matched_log_not_file_age(self):
        identifier = str(uuid.uuid4())
        directory = self.directory / identifier
        directory.mkdir(mode=0o700)
        path = directory / 'output.log'
        raw = b'Ran 4 tests in 12.345s\n\nOK\n'
        path.write_bytes(raw)
        row = {'id': identifier, 'state': 'PASSED', 'log_sha': hashlib.sha256(raw).hexdigest()}
        self.assertEqual(dashboard.measured_duration(self.directory, row), 12.345)
        self.assertIsNone(dashboard.measured_duration(self.directory, {**row, 'state': 'RUNNING'}))
        self.assertIsNone(dashboard.measured_duration(self.directory, {**row, 'log_sha': None}))
        path.write_bytes(raw + b'changed')
        self.assertIsNone(dashboard.measured_duration(self.directory, row))

    def test_unknown_mode_is_refused_without_dispatch(self):
        with patch.object(runtime, 'run', side_effect=AssertionError('Must not launch a check'), create=True):
            with self.assertRaisesRegex(graph.GraphError, 'unknown dashboard'):
                dashboard.collect(self.directory, 'run')

    def test_authority_projection_delegates_without_inventing_approval(self):
        value = graph.build()
        bundle = {'primary': {'action': 'BLOCKED', 'node': 'GRAPH-DASHBOARD', 'reason': 'review absent', 'private': 'DO_NOT_EXPOSE'},
                  'observations': {'bootstrap': {'state': 'NOT_ADMITTED', 'private': 'DO_NOT_EXPOSE'},
                                   'completion': {'tasks': [{'id': 'GRAPH-DASHBOARD', 'state': 'REVIEW_REJECTED',
                                                             'private': 'DO_NOT_EXPOSE'}]},
                                   'canonical': {'authority_evidence': [], 'blockers': ['No anchor'],
                                                 'private': 'DO_NOT_EXPOSE'}}}
        with patch.object(dashboard.controller, 'next_observation', return_value=bundle) as primary, \
             patch.object(dashboard.controller, 'next_work', side_effect=AssertionError('duplicate primary')), \
             patch.object(dashboard.bootstrap, 'observe', side_effect=AssertionError('duplicate bootstrap')), \
             patch.object(dashboard.completion, 'observe', side_effect=AssertionError('duplicate completion')), \
             patch.object(dashboard.authorities, 'status', side_effect=AssertionError('duplicate canonical')):
            result = dashboard.authority_view(self.directory, value)
        primary.assert_called_once_with(self.directory)
        self.assertEqual(result['primary']['action'], 'BLOCKED')
        self.assertFalse(result['primary']['viewer_can_act'])
        self.assertEqual(result['completion'][0]['state'], 'REVIEW_REJECTED')
        self.assertEqual(result['sweeps']['authority_evidence'], [])
        self.assertEqual(result['sweeps']['blockers'], ['No anchor'])
        self.assertEqual(result['completion_observation'], 'OBSERVED')
        self.assertEqual(result['orchestration']['orchestrator']['id'], 'ASTRA-CTO')
        self.assertEqual(result['orchestration']['assignment']['state'], 'REVIEW_AND_EXACT_SCOPE')
        self.assertEqual(result['orchestration']['assignment']['shared_workspace_writer_limit'], 1)
        self.assertTrue(all(item['activity'] == 'NOT_OBSERVED' for item in result['orchestration']['lanes']))
        self.assertNotIn('DO_NOT_EXPOSE', json.dumps(result))

    def test_authority_early_branch_keeps_unobserved_components_explicit(self):
        bundle = {'primary': {'action': 'OBSERVE_EXISTING_EXECUTION'},
                  'observations': {'bootstrap': None, 'completion': None, 'canonical': None}}
        with patch.object(dashboard.controller, 'next_observation', return_value=bundle) as primary, \
             patch.object(dashboard.controller, 'next_work', side_effect=AssertionError('duplicate primary')), \
             patch.object(dashboard.bootstrap, 'observe', side_effect=AssertionError('unobserved bootstrap')), \
             patch.object(dashboard.completion, 'observe', side_effect=AssertionError('unobserved completion')), \
             patch.object(dashboard.authorities, 'status', side_effect=AssertionError('unobserved canonical')):
            result = dashboard.authority_view(self.directory, graph.build())
        primary.assert_called_once_with(self.directory)
        self.assertEqual(result['primary']['action'], 'OBSERVE_EXISTING_EXECUTION')
        self.assertEqual(result['bootstrap']['state'], 'NOT_OBSERVED')
        self.assertEqual(result['completion_observation'], 'NOT_OBSERVED')
        self.assertEqual(result['completion'], [])
        self.assertEqual(result['sweeps']['authority_evidence'], [])
        self.assertIn('not observed', result['sweeps']['note'])

    def test_authority_projection_cannot_escape_failed_terminal_witness(self):
        with patch.object(dashboard.controller, 'next_observation',
                          side_effect=graph.GraphError('control evidence changed')):
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                dashboard.authority_view(self.directory, graph.build())

    def test_scope_history_exposes_identity_not_raw_change_or_current_approval(self):
        request = {'proposal': {'task': 'GRAPH-DASHBOARD', 'capsule': {
            'changes': [{'path': 'scripts/masterpiece/graph_dashboard.py', 'before_base64': 'DO_NOT_EXPOSE'}]}},
            'recovery': {'original_bytes': 'DO_NOT_EXPOSE'}}
        row = {'id': 'scope-fixture', 'request': json.dumps(request), 'response': json.dumps({'decision': 'ACCEPT'}),
               'closure': json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}, 'restoration': {}}),
               'request_sha': 'fixture-request-sha', 'response_sha': 'fixture-review-sha', 'closure_sha': 'fixture-closure-sha'}
        with patch.object(dashboard.scopes, 'rows', return_value=[row]):
            result = dashboard.history_view(self.directory, {'checks': [], 'live_process_attempts': []})
        item = result['scopes']['items'][0]
        self.assertTrue(item['recovery'])
        self.assertTrue(item['restoration_recorded'])
        self.assertEqual(item['application'], 'MATCHES_PROPOSAL')
        self.assertEqual(item['recorded_decision'], 'ACCEPT')
        self.assertNotIn('DO_NOT_EXPOSE', json.dumps(result))
        self.assertNotIn('implementation_authority', item)

    def run_fixed_web_check(self, filename, count):
        # Commands are fixed in code. No graph/caller string selects a process.
        command = [dashboard.node_executable(), '--test', '--test-reporter=tap', str(Path(__file__).parent / 'dashboard' / filename)]
        environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin',
                       'PYTHONDONTWRITEBYTECODE': '1', 'LANG': 'en_US.UTF-8'}
        environment['BRIGHTPATH_DASHBOARD_ENCLOSED'] = '1'
        owns_group = not runtime.INHERITED_LEASES
        process = subprocess.Popen(command, cwd=graph.ROOT, env=environment, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, text=True, pass_fds=runtime.INHERITED_LEASES,
                                   start_new_session=owns_group)
        try:
            stdout, stderr = process.communicate(timeout=None)
        except subprocess.TimeoutExpired:
            if owns_group:
                os.killpg(process.pid, signal.SIGTERM)
            else:
                process.terminate()
            try:
                process.communicate(timeout=2)
            except subprocess.TimeoutExpired:
                if owns_group and runtime.group_alive(process.pid):
                    os.killpg(process.pid, signal.SIGKILL)
                else:
                    process.kill()
                # Do not wait forever on inherited grandchild pipes. The outer
                # runtime must retain INDETERMINATE while its group survives.
                process.stdout.close()
                process.stderr.close()
                process.wait(timeout=2)
            self.fail('Fixed browser/HTTP check timed out; no cleanup or PASS claim')
        if owns_group and runtime.group_alive(process.pid):
            os.killpg(process.pid, signal.SIGKILL)
            self.fail('Fixed check left descendants; terminated only its owned session, not PASS')
        result = subprocess.CompletedProcess(command, process.returncode, stdout, stderr)
        self.assertEqual(result.returncode, 0, result.stdout[-12000:] + result.stderr[-4000:])
        for key, expected in (('tests', count), ('pass', count), ('fail', 0), ('cancelled', 0), ('skipped', 0), ('todo', 0)):
            self.assertEqual(re.findall(r'^# ' + key + r' (\d+)\s*$', result.stdout, re.M), [str(expected)],
                             'complete fixed web test result required: ' + key)

    def review_fixture(self, findings=None):
        fixed = dashboard.bootstrap
        request = {'id': str(uuid.uuid4()), 'task': fixed.TASK, 'owner': 'fixture-owner',
                   'reviewer': 'fixture-reviewer', 'handoff': 'fixture', 'seq': 0,
                   'head_sha': 'fixture-head', 'graph_sha256': 'fixture-graph', 'binding': 'fixture-source',
                   'attempts': {}, 'criteria': fixed.CRITERIA, 'exclusions': fixed.EXCLUSIONS, 'findings': []}
        sha = graph.digest(request)
        response = {'request_id': request['id'], 'request_sha256': sha, 'reviewer': request['reviewer'],
                    'binding': request['binding'], 'exclusions': fixed.EXCLUSIONS,
                    'criteria': [{'id': key, 'boundary': 'Fixture only', 'evidence': 'Synthetic protocol evidence',
                                  'falsifier': 'Missing fields refuse'} for key in fixed.CRITERIA],
                    'findings': findings or [], 'in_scope_limitations': []}
        raw = json.dumps(response)
        return {'id': request['id'], 'request': json.dumps(request), 'request_sha': sha,
                'response': raw, 'response_sha': hashlib.sha256(raw.encode()).hexdigest()}

    def test_historical_review_integrity_not_freshness_controls_recorded_label(self):
        row = self.review_fixture()
        with patch.object(dashboard.bootstrap, 'observe', side_effect=AssertionError('Not a freshness claim')):
            result = dashboard.review_history_row(row, 'TASKS prerequisite')
        self.assertEqual(result['recorded_decision'], 'POSITIVE_REVIEW_RECORDED')
        row = self.review_fixture(['Unresolved fixture defect'])
        self.assertEqual(dashboard.review_history_row(row, 'TASKS prerequisite')['recorded_decision'], 'REJECTED')

    def test_changed_negative_or_partial_review_cannot_be_labelled_positive(self):
        row = self.review_fixture(['Unresolved fixture defect'])
        response = json.loads(row['response'])
        response['findings'] = []
        for changed in ({**row, 'response': json.dumps(response)}, {**row, 'response': None},
                        {**row, 'response_sha': None}, {**row, 'request_sha': 'wrong-digest'},
                        {**row, 'id': str(uuid.uuid4())}):
            with self.subTest(changed=changed):
                self.assertEqual(dashboard.review_history_row(changed, 'TASKS prerequisite')['recorded_decision'],
                                 'CORRUPT_RETAINED_REVIEW')

    def test_hash_matched_malformed_review_is_not_positive_in_real_sqlite_history(self):
        row = self.review_fixture()
        row.update(response='{}', response_sha=hashlib.sha256(b'{}').hexdigest())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('CREATE TABLE graph_bootstrap (id TEXT,request TEXT,request_sha TEXT,response TEXT,response_sha TEXT)')
            db.execute('INSERT INTO graph_bootstrap VALUES (?,?,?,?,?)', tuple(row[key] for key in
                       ('id', 'request', 'request_sha', 'response', 'response_sha')))
        before = (self.directory / 'attempts.sqlite3').read_bytes()
        result = dashboard.history_view(self.directory, {'checks': [], 'live_process_attempts': []})
        self.assertEqual(result['reviews']['items'][0]['recorded_decision'], 'CORRUPT_RETAINED_REVIEW')
        self.assertEqual((self.directory / 'attempts.sqlite3').read_bytes(), before)

    def test_fixed_local_http_process_security_and_freshness_checks(self):
        self.run_fixed_web_check('server.test.mjs', 28)

    def test_built_chromium_rendering_and_adverse_states(self):
        self.run_fixed_web_check('browser.test.mjs', 1)

    def test_node_admission_survives_fixed_worker_path_without_widening_it(self):
        node = dashboard.node_executable()
        with patch.object(runtime, 'ADMITTED_NODE', node), patch.dict(os.environ, {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin'}, clear=True):
            self.assertEqual(dashboard.node_executable(), node)
            self.assertEqual(os.environ['PATH'], '/usr/bin:/bin:/usr/sbin:/sbin')
        with patch.object(runtime, 'ADMITTED_NODE', 'node'):
            with self.assertRaisesRegex(graph.GraphError, 'absolute Node'):
                dashboard.node_executable()
        with patch.object(runtime, 'ADMITTED_NODE', None), patch.dict(os.environ, {}, clear=True), \
             patch.object(dashboard.shutil, 'which', return_value=None):
            with self.assertRaisesRegex(graph.GraphError, 'absolute Node'):
                dashboard.node_executable()
        with patch.object(runtime, 'ADMITTED_NODE', None), patch.dict(os.environ,
                {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'BRIGHTPATH_GRAPH_NODE_EXECUTABLE': node}, clear=True):
            self.assertEqual(dashboard.node_executable(), node)

    def test_killed_node_cannot_hide_live_chromium_from_runtime_fence(self):
        node = dashboard.node_executable()
        script = Path(__file__).parent / 'dashboard/browser.test.mjs'
        environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1',
                       'BRIGHTPATH_DASHBOARD_ENCLOSED': '1',
                       'BRIGHTPATH_DASHBOARD_PROBE_DIRECTORY': str(self.directory)}
        identifier = str(uuid.uuid4())
        owns_group = not runtime.INHERITED_LEASES
        observed = None
        # This real-browser hostile attempt is a synthetic fence fixture, not a
        # registered passing check. Record its group BEFORE the stdin handshake.
        program = 'import os,sys; assert sys.stdin.readline()=="GO\\n"; os.execv(sys.argv[1],sys.argv[1:])'
        with (self.directory / 'browser-probe.log').open('wb') as log:
            with runtime.lease(self.directory) as descriptor:
                child = subprocess.Popen([sys.executable, '-I', '-B', '-c', program,
                    node, '--test', str(script)], cwd=graph.ROOT, env=environment,
                    stdin=subprocess.PIPE, stdout=log, stderr=subprocess.STDOUT, start_new_session=owns_group,
                    pass_fds=(*runtime.INHERITED_LEASES, descriptor))
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("INSERT INTO attempts (id,task,binding,state,process_group) VALUES (?,?,?,'RUNNING',?)",
                               (identifier, 'GRAPH-PROJECTION', 'synthetic-browser-fence', child.pid if owns_group else os.getpgrp()))
                child.stdin.write(b'GO\n')
                child.stdin.close()
            try:
                deadline = time.monotonic() + 25
                ready = self.directory / 'browser-ready.json'
                while not ready.exists() and child.poll() is None and time.monotonic() < deadline:
                    time.sleep(0.05)
                self.assertTrue(ready.exists(), (self.directory / 'browser-probe.log').read_text()[-4000:])
                observed = json.loads(ready.read_text())
                expected_group = child.pid if owns_group else os.getpgrp()
                self.assertEqual(observed['group'], expected_group)
                self.assertEqual(os.getpgid(observed['browser']), expected_group)
                os.kill(observed['node'], signal.SIGKILL)
                if child.poll() is None:
                    child.kill()
                child.wait(timeout=5)
                # No Node cleanup can run now. The actual browser remains in
                # the recorded group even after its direct launcher is gone.
                os.kill(observed['browser'], 0)
                view = runtime.observe(self.directory)
                self.assertIn(identifier, view['live_process_attempts'])
                with self.assertRaisesRegex(graph.GraphError, 'RUNNING'):
                    runtime.execute(self.directory, 'GRAPH-PROJECTION', retry=True)
            finally:
                if owns_group and runtime.group_alive(child.pid):
                    os.killpg(child.pid, signal.SIGKILL)
                elif not owns_group:
                    # Never detach this hostile fixture from the real worker,
                    # and never signal that shared group. Only known fixture
                    # children are terminated; unknown survivors stay fenced.
                    if child.poll() is None:
                        child.kill()
                    for pid in (observed or {}).get('processes', []):
                        try:
                            if os.getpgid(pid) == os.getpgrp():
                                os.kill(pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass
                child.wait(timeout=5)
                deadline = time.monotonic() + 5
                while owns_group and runtime.group_alive(child.pid) and time.monotonic() < deadline:
                    time.sleep(0.05)
                if owns_group:
                    self.assertFalse(runtime.group_alive(child.pid), 'owned browser fixture must be fully reaped')


    OBSERVED_WORKER_UNCERTAIN = {'status': 'UNCERTAIN_OBSERVATION', 'state': None, 'stage': None,
                                  'task': None, 'run': None, 'candidate_sha256': None}
    OBSERVED_WORKER_RUN = '3f2b7c1e-0a4d-4e8b-9c55-1d2e3f4a5b6c'
    OBSERVED_WORKER_DIGEST = 'a' * 64
    OBSERVED_WORKER_EARLY_BUNDLE = {'primary': {'action': 'OBSERVE_EXISTING_EXECUTION'},
                                     'observations': {'bootstrap': None, 'completion': None, 'canonical': None}}
    OBSERVED_WORKER_CANONICAL_BUNDLE = {
        'primary': {'action': 'BLOCKED', 'node': 'GRAPH-DASHBOARD', 'reason': 'review absent',
                    'private': 'DO_NOT_EXPOSE'},
        'observations': {
            'bootstrap': {'state': 'NOT_ADMITTED', 'private': 'DO_NOT_EXPOSE'},
            'completion': {'tasks': [{'id': 'GRAPH-DASHBOARD', 'state': 'REVIEW_REJECTED',
                                       'private': 'DO_NOT_EXPOSE'}]},
            'canonical': {'authority_evidence': [], 'blockers': ['No anchor'], 'private': 'DO_NOT_EXPOSE'}}}

    def call_observed_worker(self, **patch_kwargs):
        from scripts.masterpiece import graph_ge_bridge
        with patch.object(graph_ge_bridge, 'status', **patch_kwargs):
            return dashboard.observed_worker_view(self.directory)

    def write_observed_worker_ledger(self, payload):
        path = self.directory / 'graph-ge-bridge.json'
        data = payload if isinstance(payload, bytes) else json.dumps(payload).encode('utf-8')
        descriptor = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        try:
            os.write(descriptor, data)
        finally:
            os.close(descriptor)
        return path

    def test_observed_worker_absent_not_observed(self):
        result = self.call_observed_worker(return_value={'state': 'NO_BRIDGE_RECORD',
                                                           'ready_for_new_dispatch': True})
        self.assertEqual(result, {'status': 'NOT_OBSERVED', 'state': 'NO_BRIDGE_RECORD', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_absent_ignores_extra_fields(self):
        record = {'state': 'NO_BRIDGE_RECORD', 'ready_for_new_dispatch': True, 'pid': 73191,
                  'stage': 'run', 'task': 'T73191', 'run': 'R73191SENTINEL',
                  'candidate_sha256': '73191' + 'a' * 59}
        result = self.call_observed_worker(return_value=record)
        self.assertEqual(result, {'status': 'NOT_OBSERVED', 'state': 'NO_BRIDGE_RECORD', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_no_bridge_record_without_ready_flag_uncertain(self):
        variants = [{'state': 'NO_BRIDGE_RECORD', 'ready_for_new_dispatch': False},
                    {'state': 'NO_BRIDGE_RECORD', 'ready_for_new_dispatch': 1},
                    {'state': 'NO_BRIDGE_RECORD', 'ready_for_new_dispatch': 'SENTINEL-READY-73191'},
                    {'state': 'NO_BRIDGE_RECORD'}]
        for record in variants:
            with self.subTest(record=record):
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_running_and_reconcile_required_observed(self):
        for state in ('RUNNING', 'RECONCILE_REQUIRED'):
            with self.subTest(state=state):
                record = {'state': state, 'stage': 'run', 'pid': 73191,
                          'ready_for_new_dispatch': 'SENTINEL-READY-73191',
                          'task': 'T73191', 'run': 'R73191SENTINEL',
                          'candidate_sha256': '73191' + 'a' * 59}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, {'status': 'OBSERVED', 'state': state, 'stage': 'run',
                                           'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_running_missing_stage_key_is_none(self):
        record = {'state': 'RUNNING', 'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
        result = self.call_observed_worker(return_value=record)
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'RUNNING', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_reconcile_required_stage_none_value(self):
        record = {'state': 'RECONCILE_REQUIRED', 'stage': None, 'pid': 73191,
                  'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
        result = self.call_observed_worker(return_value=record)
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'RECONCILE_REQUIRED', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_state_prefix_variants_are_other_states(self):
        for state in ('RUNNINGX', 'RECONCILE_REQUIRED_X'):
            with self.subTest(state=state):
                record = {'state': state, 'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191',
                          'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                          'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, {'status': 'OBSERVED', 'state': state, 'stage': None,
                                           'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                                           'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_candidate_review_required_copies_all_fields(self):
        record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'pid': 73191,
                  'ready_for_new_dispatch': 'SENTINEL-READY-73191', 'task': 'GRAPH-AGENT-LAUNCH',
                  'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
        result = self.call_observed_worker(return_value=record)
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan',
                                   'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                                   'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_candidate_review_required_missing_fields_are_none(self):
        base = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'pid': 73191,
                'ready_for_new_dispatch': 'SENTINEL-READY-73191', 'task': 'GRAPH-AGENT-LAUNCH',
                'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
        for missing in ('task', 'run', 'candidate_sha256'):
            with self.subTest(missing=missing):
                record = dict(base)
                del record[missing]
                expected = {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan',
                            'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                            'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
                expected[missing] = None
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, expected)

    def test_observed_worker_tuple_exceptions_uncertain(self):
        exceptions = (graph.GraphError, OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError)
        for exc in exceptions:
            for message in ('SENTINEL-ERROR-73191', 'x73191', 'X73191'):
                with self.subTest(exc=exc, message=message):
                    result = self.call_observed_worker(side_effect=exc(message))
                    self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_non_tuple_exceptions_propagate(self):
        for exc in (RuntimeError, IndexError):
            with self.subTest(exc=exc):
                with self.assertRaises(exc):
                    self.call_observed_worker(side_effect=exc('SENTINEL-ERROR-73191'))

    def test_observed_worker_non_dict_or_wrong_state_results_uncertain(self):
        import types
        record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'pid': 73191,
                  'ready_for_new_dispatch': 'SENTINEL-READY-73191', 'task': 'GRAPH-AGENT-LAUNCH',
                  'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
        for value in ([record], None, types.MappingProxyType(record)):
            with self.subTest(value=type(value)):
                result = self.call_observed_worker(return_value=value)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)
        for bad_state in (None, 7, ''):
            with self.subTest(bad_state=bad_state):
                broken = dict(record)
                broken['state'] = bad_state
                result = self.call_observed_worker(return_value=broken)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)
        missing_state = dict(record)
        del missing_state['state']
        result = self.call_observed_worker(return_value=missing_state)
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unshaped_state_uncertain(self):
        values = ['RUNNING/Users/S-73191', 'https://s73191.example', 'S73191' + 'X' * 64, 'S' * 65,
                  'Running', 'rUNNING', 'RUNNING/X', 'RUNNING\n']
        for state in values:
            with self.subTest(state=state):
                record = {'state': state, 'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unshaped_stage_uncertain(self):
        values = ['', 73191, '/Users/S-73191', 'r/Users/S-73191', 's' * 65, 'Run', '9run',
                  'run\n', 'r/x', 'plan/tmp', 'r73191' + 'q' * 5000]
        for state in ('RUNNING', 'RECONCILE_REQUIRED', 'CANDIDATE_REVIEW_REQUIRED'):
            for stage in values:
                with self.subTest(state=state, stage=stage if isinstance(stage, int) else stage[:24]):
                    record = {'state': state, 'stage': stage, 'pid': 73191,
                              'ready_for_new_dispatch': 'SENTINEL-READY-73191', 'task': 'GRAPH-AGENT-LAUNCH',
                              'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
                    result = self.call_observed_worker(return_value=record)
                    self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unshaped_task_uncertain(self):
        values = ['', 73191, '/Users/S-73191', 'G/Users/S-73191', 'T73191' + 'X' * 115,
                  'graph-agent-launch', '-GRAPH', '/X', '/GRAPH', 'G/X', 'GRAPH-AGENT-LAUNCH\n']
        for task in values:
            with self.subTest(task=task if isinstance(task, int) else task[:24]):
                record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'task': task,
                          'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unshaped_run_uncertain(self):
        values = ['', 7, 12345678, 'r' * 8 + '\n', 'run7319', 'r73191' + 'r' * 75,
                  '/Volumes/S-73191', 'r/Users/S-73191']
        for run in values:
            with self.subTest(run=run if isinstance(run, int) else run[:24]):
                record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'task': 'GRAPH-AGENT-LAUNCH',
                          'run': run, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unshaped_candidate_sha256_uncertain(self):
        values = ['', [], int('1' * 64), 'a' * 64 + '\n', 'a' * 63, 'a' * 65, 'A' * 64, 'z' * 64]
        for digest in values:
            with self.subTest(digest=digest if isinstance(digest, (int, list)) else digest[:24]):
                record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'task': 'GRAPH-AGENT-LAUNCH',
                          'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': digest,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_boundary_state_values_copied(self):
        for state in ('S' * 64, 'S9', 'S2_REVIEW', 'REVIEW_REJECTED', 'NO_BRIDGE_RECORDX'):
            with self.subTest(state=state):
                record = {'state': state, 'stage': 's' * 64, 'task': 'GRAPH-AGENT-LAUNCH',
                          'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, {'status': 'OBSERVED', 'state': state, 'stage': 's' * 64,
                                           'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                                           'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_boundary_task_and_run_values_copied(self):
        for task in ('T' + 'X' * 119, '9TASK', '7GRAPH', 'GRAPH-WAL-TRANSITION-V1'):
            with self.subTest(task=task):
                record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'task': task,
                          'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED',
                                           'stage': 'plan', 'task': task, 'run': self.OBSERVED_WORKER_RUN,
                                           'candidate_sha256': self.OBSERVED_WORKER_DIGEST})
        for run in ('r' * 8, 'r' * 80):
            with self.subTest(run=run):
                record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'task': 'GRAPH-AGENT-LAUNCH',
                          'run': run, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                          'pid': 73191, 'ready_for_new_dispatch': 'SENTINEL-READY-73191'}
                result = self.call_observed_worker(return_value=record)
                self.assertEqual(result, {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED',
                                           'stage': 'plan', 'task': 'GRAPH-AGENT-LAUNCH', 'run': run,
                                           'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_unmocked_no_ledger_not_observed(self):
        path = self.directory / 'graph-ge-bridge.json'
        self.assertFalse(path.exists())
        result = dashboard.observed_worker_view(self.directory)
        self.assertEqual(result, {'status': 'NOT_OBSERVED', 'state': 'NO_BRIDGE_RECORD', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_unmocked_candidate_review_required(self):
        path = self.write_observed_worker_ledger(
            {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan',
             'request': {'task': 'GRAPH-AGENT-LAUNCH', 'brief': 'SENTINEL-BRIEF-73191'},
             'run_id': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
             'provider_response': 'SENTINEL-PROVIDER-73191'})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': None,
                                   'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                                   'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_unmocked_running_without_controller_reconciles(self):
        path = self.write_observed_worker_ledger(
            {'state': 'RUNNING', 'request': {'task': 'GRAPH-AGENT-LAUNCH'}, 'run_id': self.OBSERVED_WORKER_RUN,
             'process': {'pid': 73191, 'stage': 'run'}})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'RECONCILE_REQUIRED', 'stage': 'run',
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_unmocked_running_without_stage_key_reconciles(self):
        path = self.write_observed_worker_ledger(
            {'state': 'RUNNING', 'request': {'task': 'GRAPH-AGENT-LAUNCH'}, 'run_id': self.OBSERVED_WORKER_RUN,
             'process': {'pid': 73191}})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'RECONCILE_REQUIRED', 'stage': None,
                                   'task': None, 'run': None, 'candidate_sha256': None})

    def test_observed_worker_unmocked_process_stage_unshaped_uncertain(self):
        path = self.write_observed_worker_ledger(
            {'state': 'RUNNING', 'request': {'task': 'GRAPH-AGENT-LAUNCH'}, 'run_id': self.OBSERVED_WORKER_RUN,
             'process': {'pid': 73191, 'stage': 'plan/x'}})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unmocked_process_stage_float_uncertain(self):
        payload = ('{"state": "RUNNING", "request": {"task": "GRAPH-AGENT-LAUNCH"}, "run_id": "%s", '
                   '"process": {"pid": 73191, "stage": 1e999}}') % self.OBSERVED_WORKER_RUN
        path = self.write_observed_worker_ledger(payload.encode('utf-8'))
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_observed_worker_unmocked_no_bridge_record_x_is_other_state(self):
        path = self.write_observed_worker_ledger(
            {'state': 'NO_BRIDGE_RECORDX', 'request': {'task': 'GRAPH-AGENT-LAUNCH'},
             'run_id': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, {'status': 'OBSERVED', 'state': 'NO_BRIDGE_RECORDX', 'stage': None,
                                   'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                                   'candidate_sha256': self.OBSERVED_WORKER_DIGEST})

    def test_observed_worker_unmocked_malformed_or_ambiguous_ledgers_uncertain(self):
        path = self.write_observed_worker_ledger({'state': 'NO_BRIDGE_RECORD'})
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)
        path = self.write_observed_worker_ledger(b'{"state":')
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)
        review_base = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan',
                       'run_id': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
        for request in ('SENTINEL-73191', None):
            with self.subTest(request=request):
                payload = dict(review_base)
                payload['request'] = request
                path = self.write_observed_worker_ledger(payload)
                try:
                    result = dashboard.observed_worker_view(self.directory)
                finally:
                    path.unlink()
                self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)
        payload = dict(review_base)
        payload['request'] = {'task': 'GRAPH-AGENT-LAUNCH'}
        payload['process'] = 'SENTINEL-73191'
        path = self.write_observed_worker_ledger(payload)
        try:
            result = dashboard.observed_worker_view(self.directory)
        finally:
            path.unlink()
        self.assertEqual(result, self.OBSERVED_WORKER_UNCERTAIN)

    def test_authority_observed_worker_mocked_bounded(self):
        from scripts.masterpiece import graph_ge_bridge
        record = {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'pid': 73191,
                  'ready_for_new_dispatch': 'SENTINEL-READY-73191', 'task': 'GRAPH-AGENT-LAUNCH',
                  'run': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST,
                  'worker_brief': 'SENTINEL-BRIEF-73191', 'provider_response': 'DO_NOT_EXPOSE'}
        expected = {'status': 'OBSERVED', 'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan',
                    'task': 'GRAPH-AGENT-LAUNCH', 'run': self.OBSERVED_WORKER_RUN,
                    'candidate_sha256': self.OBSERVED_WORKER_DIGEST}
        for bundle in (self.OBSERVED_WORKER_EARLY_BUNDLE, self.OBSERVED_WORKER_CANONICAL_BUNDLE):
            with self.subTest(action=bundle['primary']['action']):
                with patch.object(dashboard.controller, 'next_observation', return_value=bundle), \
                        patch.object(dashboard.agent_topology, 'projection', return_value={}), \
                        patch.object(graph_ge_bridge, 'status', return_value=record) as status:
                    result = dashboard.authority_view(self.directory, 1)
                status.assert_called_once_with(self.directory)
                self.assertEqual(result['observed_worker'], expected)
                dumped = json.dumps(result)
                self.assertNotIn('73191', dumped)
                self.assertNotIn('DO_NOT_EXPOSE', dumped)

    def test_authority_observed_worker_unmocked_only_key_changes(self):
        path = self.directory / 'graph-ge-bridge.json'
        self.assertFalse(path.exists())
        with patch.object(dashboard.controller, 'next_observation',
                           return_value=self.OBSERVED_WORKER_CANONICAL_BUNDLE), \
                patch.object(dashboard.agent_topology, 'projection', return_value={}):
            first = dashboard.authority_view(self.directory, 1)
        written = self.write_observed_worker_ledger(
            {'state': 'CANDIDATE_REVIEW_REQUIRED', 'stage': 'plan', 'request': 'SENTINEL-73191',
             'run_id': self.OBSERVED_WORKER_RUN, 'candidate_sha256': self.OBSERVED_WORKER_DIGEST})
        try:
            with patch.object(dashboard.controller, 'next_observation',
                               return_value=self.OBSERVED_WORKER_CANONICAL_BUNDLE), \
                    patch.object(dashboard.agent_topology, 'projection', return_value={}):
                second = dashboard.authority_view(self.directory, 1)
        finally:
            written.unlink()
        self.assertEqual(second['observed_worker'], self.OBSERVED_WORKER_UNCERTAIN)
        first_rest = dict(first)
        first_rest.pop('observed_worker')
        second_rest = dict(second)
        second_rest.pop('observed_worker')
        self.assertEqual(second_rest, first_rest)
        dumped = json.dumps(second)
        self.assertNotIn('73191', dumped)
        self.assertNotIn('DO_NOT_EXPOSE', dumped)

    def test_authority_observed_worker_status_error_propagates(self):
        from scripts.masterpiece import graph_ge_bridge
        for bundle in (self.OBSERVED_WORKER_EARLY_BUNDLE, self.OBSERVED_WORKER_CANONICAL_BUNDLE):
            with self.subTest(action=bundle['primary']['action']):
                with patch.object(dashboard.controller, 'next_observation', return_value=bundle), \
                        patch.object(dashboard.agent_topology, 'projection', return_value={}), \
                        patch.object(graph_ge_bridge, 'status', side_effect=RuntimeError('SENTINEL-ERROR-73191')):
                    with self.assertRaises(RuntimeError):
                        dashboard.authority_view(self.directory, 1)


class RecoverySnapshotBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='brightpath-snapshot-boundary-')
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.binding = 'synthetic-snapshot-fixture'
        self.value = graph.build()
        self.ids = []
        for task, declaration in runtime.TASKS.items():
            identifier = str(uuid.uuid4())
            self.ids.append(identifier)
            report = {'schema_version': 1, 'check': declaration['check'],
                      'attempt': identifier, 'binding': self.binding,
                      'planned': ['fixture.case'], 'successes': ['fixture.case'],
                      'tests_run': 1, 'failures': 0, 'errors': 0, 'skipped': 0,
                      'expected_failures': 0, 'unexpected_successes': 0}
            if task == 'GRAPH-RUNTIME':
                report['viewer_coexistence'] = passed_viewer_receipt()
            target = self.directory / identifier
            target.mkdir(mode=0o700)
            raw = json.dumps(report).encode()
            (target / 'result.json').write_bytes(raw)
            (target / 'output.log').write_bytes(b'fixture only')
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('INSERT INTO attempts(id,task,binding,state,exit_code,report_sha,log_sha) '
                           'VALUES (?,?,?,\'PASSED\',0,?,?)',
                           (identifier, task, self.binding, hashlib.sha256(raw).hexdigest(),
                            hashlib.sha256(b'fixture only').hexdigest()))
        with runtime.connect(self.directory, writable=True) as db:
            repairs.ensure_attempt_epochs(db)
        self.discovery = patch.object(runtime, 'collect', return_value=(None, ['fixture.case']))
        self.discovery.start()
        self.addCleanup(self.discovery.stop)

    def view(self):
        return runtime.project(self.directory, self.value, self.binding)

    def assert_passes(self):
        self.assertEqual([row['state'] for row in self.view()['checks']],
                         ['VERIFIED_LOCAL_CHECK', 'VERIFIED_LOCAL_CHECK'])

    def test_runtime_fixture_without_a_viewer_receipt_remains_unverified(self):
        target = self.directory / self.ids[1] / 'result.json'
        report = json.loads(target.read_bytes())
        report.pop('viewer_coexistence')
        raw = json.dumps(report).encode()
        target.write_bytes(raw)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('UPDATE attempts SET report_sha=? WHERE id=?',
                       (hashlib.sha256(raw).hexdigest(), self.ids[1]))
        self.assertEqual(self.view()['checks'][1]['state'], 'RETRY_REQUIRED')

    def test_initial_and_terminal_generation_validation(self):
        with patch.object(repairs, 'recovery_epoch', wraps=repairs.recovery_epoch) as validate:
            self.assert_passes()
        self.assertEqual(validate.call_count, 2)

    def test_standalone_admission_validates_once(self):
        row = runtime.rows(self.directory)[0]
        with patch.object(repairs, 'recovery_epoch', wraps=repairs.recovery_epoch) as validate:
            self.assertTrue(runtime.admitted(self.directory, row, self.binding))
        self.assertEqual(validate.call_count, 1)

    def test_legacy_mapping_absence_remains_supported(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('DROP TABLE graph_attempt_epochs')
        self.assert_passes()

    def test_missing_or_orphan_or_unknown_mapping_refuses(self):
        for operation in ('missing', 'orphan', 'unknown'):
            with self.subTest(operation=operation):
                with runtime.connect(self.directory, writable=True) as db:
                    if operation == 'missing':
                        db.execute('DELETE FROM graph_attempt_epochs WHERE attempt=?', (self.ids[0],))
                    elif operation == 'orphan':
                        db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', ('orphan', graph.digest({})))
                    else:
                        db.execute('UPDATE graph_attempt_epochs SET epoch=?', ('unknown',))
                with self.assertRaises(graph.GraphError):
                    self.view()
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute('DELETE FROM graph_attempt_epochs')
                    db.executemany('INSERT INTO graph_attempt_epochs VALUES (?,?)',
                                   [(identifier, graph.digest({})) for identifier in self.ids])

    def test_duplicate_mapping_preserves_first_row_behavior(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('DROP TABLE graph_attempt_epochs')
            db.execute('CREATE TABLE graph_attempt_epochs (attempt TEXT, epoch TEXT)')
            db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (self.ids[0], 'first-stale'))
            db.executemany('INSERT INTO graph_attempt_epochs VALUES (?,?)',
                           [(identifier, graph.digest({})) for identifier in self.ids])
        self.assertEqual(self.view()['checks'][0]['state'], 'STALE')
        self.assertFalse(runtime.admitted(self.directory, runtime.rows(self.directory)[0], self.binding))

    def during_artifact(self, mutation):
        original = runtime.artifact
        changed = False

        def mutate(*args):
            nonlocal changed
            result = original(*args)
            if not changed:
                changed = True
                mutation()
            return result

        with patch.object(runtime, 'artifact', side_effect=mutate):
            with self.assertRaises(graph.GraphError):
                self.view()
        self.assertTrue(changed)

    def test_attempt_commit_during_artifact_validation_refuses_and_next_call_sees_it(self):
        def mutation():
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('UPDATE attempts SET state=\'FAILED\' WHERE id=?', (self.ids[0],))
        self.during_artifact(mutation)
        self.assertEqual(self.view()['checks'][0]['state'], 'RETRY_REQUIRED')

    def test_mapping_corruption_during_artifact_validation_refuses(self):
        def mutation():
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('UPDATE graph_attempt_epochs SET epoch=? WHERE attempt=?', ('unknown', self.ids[0]))
        self.during_artifact(mutation)
        with self.assertRaises(graph.GraphError):
            self.view()

    def test_corrupt_artifact_cannot_earn_pass(self):
        (self.directory / self.ids[0] / 'output.log').write_bytes(b'changed')
        self.assertEqual(self.view()['checks'][0]['state'], 'RETRY_REQUIRED')

    def test_artifact_mutation_inside_terminal_history_replay_refuses(self):
        original = repairs.recovery_epoch
        count = 0

        def replay(db):
            nonlocal count
            count += 1
            if count == 2:
                (self.directory / self.ids[0] / 'output.log').write_bytes(b'changed during terminal replay')
            return original(db)

        with patch.object(repairs, 'recovery_epoch', side_effect=replay):
            with self.assertRaises(graph.GraphError):
                self.view()

    def test_running_and_failed_states_are_preserved(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('UPDATE attempts SET state=\'RUNNING\' WHERE id=?', (self.ids[0],))
        self.assertEqual(self.view()['checks'][0]['state'], 'INDETERMINATE')
        self.assertEqual(runtime.project(self.directory, self.value, self.binding, running=True)
                         ['checks'][0]['state'], 'RUNNING')
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('UPDATE attempts SET state=\'FAILED\' WHERE id=?', (self.ids[0],))
        self.assertEqual(self.view()['checks'][0]['state'], 'RETRY_REQUIRED')

    def test_process_appearing_during_terminal_replay_refuses(self):
        original = repairs.recovery_epoch
        count, live = 0, False

        def replay(db):
            nonlocal count, live
            count += 1
            if count == 2:
                live = True
            return original(db)

        with patch.object(repairs, 'recovery_epoch', side_effect=replay), \
             patch.object(runtime, 'group_alive', side_effect=lambda pid: live):
            with self.assertRaises(graph.GraphError):
                self.view()

    def test_fifo_substitution_at_terminal_open_is_nonblocking_and_refused(self):
        original = os.open
        target = self.directory / self.ids[0] / 'result.json'
        substituted = False

        def substitute(path, flags, *args, **kwargs):
            nonlocal substituted
            if Path(path) == target and flags & os.O_NOFOLLOW and not substituted:
                self.assertTrue(flags & os.O_NONBLOCK, 'terminal open must not block on substituted FIFO')
                target.unlink()
                os.mkfifo(target, 0o600)
                substituted = True
            return original(path, flags, *args, **kwargs)

        with patch.object(os, 'open', side_effect=substitute):
            with self.assertRaises(graph.GraphError):
                self.view()
        self.assertTrue(substituted)

    def test_discovery_drift_cannot_earn_pass(self):
        with patch.object(runtime, 'collect', return_value=(None, ['different.case'])):
            self.assertEqual(self.view()['checks'][0]['state'], 'RETRY_REQUIRED')

    def test_live_group_cannot_earn_pass(self):
        with patch.object(runtime, 'group_alive', return_value=True):
            self.assertNotIn('VERIFIED_LOCAL_CHECK', [row['state'] for row in self.view()['checks']])


if __name__ == '__main__':
    unittest.main(verbosity=2)
