"""Exact engineering publication and joined checks; never task/sweep authority."""
from __future__ import annotations

import argparse
import base64
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece.graph_tasks import exact_path

SCHEMA = {
    'graph_executions': 'CREATE TABLE graph_executions (id TEXT PRIMARY KEY, scope TEXT UNIQUE NOT NULL, base TEXT NOT NULL, base_sha TEXT NOT NULL)',
    'graph_execution_events': 'CREATE TABLE graph_execution_events (execution TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, previous_sha TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(execution,seq))',
    'graph_execution_checks': 'CREATE TABLE graph_execution_checks (execution TEXT NOT NULL, attempt TEXT UNIQUE NOT NULL, task TEXT NOT NULL, PRIMARY KEY(execution,attempt))',
}
TABLES = set(SCHEMA)
PLAN = ('GRAPH-PROJECTION', 'GRAPH-RUNTIME')
PRODUCT_CHECK = 'PRODUCT-BACKEND'

# One-time bridge for the already installed, separately reviewed setup images.
# It records provenance and final checks; it is not an ordinary write scope.
INSTALL_STEPS = (
    ('GRAPH-EXECUTION', 'SOURCE', '21b3b8e90d2c2156269b3eec4d7bb79665b0087fc7cf284fd47f0c61310242cc',
     'd928d8fa847adede8d6be30dc152ad23dbf08fbc9f0d74478df89d41a0b477a5'),
    ('GRAPH-INTEGRATION', 'SOURCE', '01571e2ef3648a9a5f825c5f7126b6372ffcc5b04f71ab904cddb10963965ad0',
     'e4f7c543637e969d28665d1179ec4a63523d9a1681fc7344e334821b3068c9bb'),
    ('GRAPH-TOOL-PARITY', 'SOURCE', '2be53948a8fee54287d5a4360b7562f542027ebfa559cd9102407ad5b300dcf0',
     'e4f7c543637e969d28665d1179ec4a63523d9a1681fc7344e334821b3068c9bb'),
    ('GRAPH-DASHBOARD', 'VIEWER_CORRECTION', '0ef5b3c2bb21e36d15cb4920547edd46799176f57d05f8ac49501c241b030f61',
     '8cfc331fc42edf8d843156b7e8cf8c7f6b272ad5f456fe00b90e3322a6eaa67f'),
    ('GRAPH-EXECUTION', 'CONTRACT_DELTA', None, None),
)
INSTALL_D_OWNERS = {
    'scripts/masterpiece/dashboard/server.mjs': 'GRAPH-DASHBOARD',
    'scripts/masterpiece/dashboard/build.mjs': 'GRAPH-DASHBOARD',
    'scripts/masterpiece/dashboard/server.test.mjs': 'GRAPH-DASHBOARD',
    'scripts/masterpiece/test_graph_dashboard.py': 'GRAPH-DASHBOARD',
    'scripts/masterpiece/graph_check_worker.py': 'GRAPH-EXECUTION',
    'scripts/masterpiece/test_engineering_graph_runtime.py': 'GRAPH-EXECUTION',
}
INSTALL_EXCLUSIONS = ['ordinary-scope-authority', 'task-completion', 'product-approval',
                      'production-release', 'authenticated-reviewer-identity']
INSTALL_TABLE = ('CREATE TABLE graph_setup_installations '
                 '(id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, '
                 'response TEXT, response_sha TEXT)')


def check_plan(request):
    # A closed scope's retained plan must remain readable without importing the
    # optional product process runner during setup publication or inversion.
    return [*PLAN, PRODUCT_CHECK] if request.get('kind') in {'PRODUCT_SCOPE_V1', 'SPECIFICATION_SCOPE_V1'} else list(PLAN)


def _product():
    from scripts.masterpiece import graph_product_execution
    return graph_product_execution
BASE_FIELDS = {'id', 'scope', 'request_sha', 'review_sha', 'handoff', 'head', 'owner',
               'seq', 'task', 'source', 'epoch', 'purpose', 'checks'}
EVENT_FIELDS = {
    'DISPATCH': {'dispatch'}, 'GROUP': {'dispatch', 'group'},
    'STAGED': {'dispatch', 'images'}, 'INTENT': {'dispatch', 'index'},
    'PUBLISHED': {'dispatch', 'index'},
    'OBSERVED': {'conformance', 'source', 'graph_error'},
    'EXIT': {'dispatch', 'exit_code', 'log_sha', 'quiescent'},
    'SEALED': {'dispatch', 'log'},
    'RECONCILED': {'groups', 'reason'},
    'CHECK_PLAN': {'source', 'epoch', 'closure_sha'},
    'CHECK_RESERVED': {'attempt', 'task'},
}


def identifier(value):
    if not isinstance(value, str) or str(uuid.UUID(value)) != value:
        raise graph.GraphError('invalid execution identifier')
    return value


def digest_value(value):
    return isinstance(value, str) and re.fullmatch('[0-9a-f]{64}', value) is not None


def ready(db):
    definitions = dict(db.execute("SELECT name,sql FROM sqlite_master WHERE type='table'"))
    names = set(definitions)
    if names & TABLES and not TABLES <= names:
        raise graph.GraphError('partial execution storage; explicit repair required')
    if TABLES <= names and any(' '.join(definitions[name].split()) != sql for name, sql in SCHEMA.items()):
        raise graph.GraphError('execution storage schema changed; explicit repair required')
    return TABLES <= names


def initialize(directory):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        if ready(db):
            records(db)
            return {'execution_storage': 'READY', 'reused': True}
        for sql in SCHEMA.values():
            db.execute(sql)
    return {'execution_storage': 'READY', 'existing_evidence_preserved': True}


def event_digest(execution, seq, kind, payload, previous):
    return graph.digest({'execution': execution, 'seq': seq, 'kind': kind,
                         'payload': payload, 'previous_sha': previous})


def records(db):
    # A direct caller may not own a transaction. Keep every validation and
    # per-attempt lookup in one snapshot without committing a caller's writes.
    owned_snapshot = not db.in_transaction
    if owned_snapshot:
        db.execute('BEGIN')
    try:
        return _records_snapshot(db)
    finally:
        if owned_snapshot:
            db.rollback()


def _records_snapshot(db):
    if not ready(db):
        return []
    attempt_epoch = _epoch_reader(db)
    inventory = None
    def scope_inventory():
        nonlocal inventory
        if inventory is None:
            inventory = scopes.rows(db)
        return inventory
    result = []
    for row in db.execute('SELECT * FROM graph_executions ORDER BY rowid'):
        result.append(_record_snapshot(db, row, scope_inventory, attempt_epoch))
    known = {item['base']['id'] for item in result}
    for table in ('graph_execution_events', 'graph_execution_checks'):
        if any(row[0] not in known for row in db.execute(f'SELECT DISTINCT execution FROM {table}')):
            raise graph.GraphError('orphaned execution history')
    return result


def _epoch_reader(db):
    epoch_validated = False
    default_epoch = None
    mapping_present = False

    def attempt_epoch(identifier):
        nonlocal epoch_validated, default_epoch, mapping_present
        if not epoch_validated:
            default_epoch = repairs.recovery_epoch(db)
            mapping_present = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone() is not None
            epoch_validated = True
        if not mapping_present:
            return default_epoch
        # Preserve exact per-attempt lookup semantics, including malformed
        # duplicate mappings; never replace fetchone with a collapsed dict.
        row = db.execute('SELECT epoch FROM graph_attempt_epochs WHERE attempt=?', (identifier,)).fetchone()
        if row is None:
            raise graph.GraphError('attempt lacks retained recovery generation')
        return row['epoch']

    return attempt_epoch


def _record_snapshot(db, row, scope_inventory, attempt_epoch):
    base = graph.strict_json(row['base'])
    if (not isinstance(base, dict) or set(base) != BASE_FIELDS or base['id'] != identifier(row['id'])
            or base['scope'] != identifier(row['scope']) or graph.digest(base) != row['base_sha']
            or any(not digest_value(base[field]) for field in ('request_sha', 'review_sha', 'head', 'source', 'epoch'))
            or type(base['seq']) is not int or base['seq'] < 0
            or base['checks'] not in (list(PLAN), [*PLAN, PRODUCT_CHECK]) or base['purpose'] not in {'IMPLEMENTATION', 'RESTORE_TO_REVIEW'}):
        raise graph.GraphError('execution reservation changed')
    _, request = _scope_record_from_inventory(scope_inventory(), base)
    if base['checks'] != check_plan(request):
        raise graph.GraphError('execution check plan does not match its closed scope variant')
    changes = request['proposal']['capsule']['changes']
    expected_images = [{'index': index, 'identity': change['after']} for index, change in enumerate(changes)]
    head, seq, events, dispatches = row['base_sha'], 0, [], {}
    plan = None
    for event in db.execute('SELECT * FROM graph_execution_events WHERE execution=? ORDER BY seq', (row['id'],)):
        data = graph.strict_json(event['payload'])
        kind = event['kind']
        if (kind not in EVENT_FIELDS or not isinstance(data, dict) or set(data) != EVENT_FIELDS[kind]
                or event['seq'] != seq + 1 or event['previous_sha'] != head
                or event['sha'] != event_digest(row['id'], seq + 1, kind, data, head)):
            raise graph.GraphError('execution event history changed')
        if kind == 'DISPATCH':
            key = identifier(data['dispatch'])
            if key in dispatches or any(item['open'] for item in dispatches.values()):
                raise graph.GraphError('overlapping execution dispatch')
            dispatches[key] = {'id': key, 'group': None, 'open': True, 'staged': False,
                               'intent': None, 'published': 0, 'exited': False, 'sealed': False}
        elif 'dispatch' in data:
            item = dispatches.get(data['dispatch'])
            if item is None or not item['open'] and kind != 'SEALED':
                raise graph.GraphError('event without active execution dispatch')
            if kind == 'GROUP':
                if item['group'] is not None or item['exited'] or type(data['group']) is not int or data['group'] <= 1:
                    raise graph.GraphError('invalid execution process group')
                item['group'] = data['group']
            elif kind == 'STAGED':
                if not item['group'] or item['staged'] or item['exited'] or data['images'] != expected_images:
                    raise graph.GraphError('invalid staged execution images')
                item['staged'] = True
            elif kind in {'INTENT', 'PUBLISHED'}:
                index = data['index']
                if (not item['staged'] or item['exited'] or type(index) is not int
                        or not 0 <= index < len(changes) or index != item['published']
                        or (item['intent'] is not None if kind == 'INTENT' else item['intent'] != index)):
                    raise graph.GraphError('invalid execution publication order')
                if kind == 'INTENT':
                    item['intent'] = index
                else:
                    item.update(intent=None, published=index + 1)
            elif kind == 'EXIT':
                if (item['exited'] or type(data['quiescent']) is not bool
                        or data['exit_code'] is not None and type(data['exit_code']) is not int
                        or data['log_sha'] is not None and not digest_value(data['log_sha'])):
                    raise graph.GraphError('invalid execution exit observation')
                item['exited'] = True
                item['open'] = not data['quiescent']
                if data['quiescent']:
                    item['group'] = None
            elif kind == 'SEALED':
                log = data['log']
                if item['sealed'] or log is not None and (not isinstance(log, dict) or set(log) != {'size', 'sha256'}
                        or type(log['size']) is not int or not 0 <= log['size'] <= 16 * 1024 * 1024
                        or not digest_value(log['sha256'])):
                    raise graph.GraphError('invalid final execution log seal')
                item['sealed'] = True
        elif kind == 'RECONCILED':
            if (data['groups'] != [item['group'] for item in dispatches.values() if item['open']]
                    or not isinstance(data['reason'], str) or not data['reason'].strip()
                    or any(not item['sealed'] for item in dispatches.values())):
                raise graph.GraphError('execution reconciliation changed groups')
            for item in dispatches.values():
                item.update(open=False, group=None)
        elif kind == 'OBSERVED':
            observed = data['conformance']
            if (not digest_value(data['source']) or data['graph_error'] is not None and not isinstance(data['graph_error'], str)
                    or not isinstance(observed, dict) or set(observed) != {'state', 'violations', 'pending', 'applied',
                        'dirty_preservation_review_required', 'implementation_authority', 'completion_authority'}
                    or observed['state'] not in {'DIVERGED', 'MATCHES_PROPOSAL', 'PARTIALLY_APPLIED', 'NOT_APPLIED'}
                    or observed['implementation_authority'] is not False or observed['completion_authority'] is not False
                    or any(not isinstance(observed[field], list) or any(not isinstance(path, str) for path in observed[field])
                           for field in ('violations', 'pending', 'applied', 'dirty_preservation_review_required'))):
                raise graph.GraphError('invalid retained execution observation')
        elif kind == 'CHECK_PLAN':
            if (plan is not None or any(not digest_value(value) for value in data.values())
                    or not dispatches or any(run['open'] or not run['sealed'] for run in dispatches.values())):
                raise graph.GraphError('invalid joined check plan')
            plan = data
        elif kind == 'CHECK_RESERVED':
            attempt = db.execute('SELECT * FROM attempts WHERE id=?', (identifier(data['attempt']),)).fetchone()
            if (plan is None or data['task'] not in base['checks'] or attempt is None
                    or (attempt['task'], attempt['binding']) != (data['task'], plan['source'])
                    or attempt_epoch(data['attempt']) != plan['epoch']
                    or any(not any(e['kind'] == 'CHECK_RESERVED' and e['data']['task'] == prerequisite for e in events)
                           for prerequisite in base['checks'][:base['checks'].index(data['task'])])):
                raise graph.GraphError('invalid joined check identity/plan/attempt')
        events.append({'kind': kind, 'data': data})
        head, seq = event['sha'], event['seq']
    links = [dict(item) for item in db.execute('SELECT attempt,task FROM graph_execution_checks WHERE execution=? ORDER BY rowid', (row['id'],))]
    expected = [item['data'] for item in events if item['kind'] == 'CHECK_RESERVED']
    if links != expected:
        raise graph.GraphError('joined check link/history changed')
    return {'base': base, 'head': head, 'seq': seq, 'events': events,
            'dispatches': list(dispatches.values()), 'checks': links}


def get(db, key):
    return next((item for item in records(db) if item['base']['id'] == identifier(key)), None)


def append(db, key, kind, data):
    record = get(db, key)
    if record is None or kind not in EVENT_FIELDS or set(data) != EVENT_FIELDS[kind]:
        raise graph.GraphError('invalid execution event')
    seq = record['seq'] + 1
    sha = event_digest(key, seq, kind, data, record['head'])
    db.execute('INSERT INTO graph_execution_events VALUES (?,?,?,?,?,?)',
               (key, seq, kind, json.dumps(data, sort_keys=True), record['head'], sha))


def live_groups(directory):
    """Common writer fence: no source/authority replay or read-side mutation."""
    with runtime.connect(directory) as db:
        return [{'execution': item['base']['id'], 'group': run['group']}
                for item in records(db) for run in item['dispatches']
                if runtime.group_alive(run['group'])]


def scope_record(db, base):
    return _scope_record_from_inventory(scopes.rows(db), base)


def _scope_record_from_inventory(inventory, base):
    row = next((item for item in inventory if item['id'] == base['scope']), None)
    if row is None or (row['request_sha'], row['response_sha']) != (base['request_sha'], base['review_sha']):
        raise graph.GraphError('execution scope evidence changed')
    request = graph.strict_json(row['request'])
    if row['response'] is None or not policy.review(graph.strict_json(row['response']), request, row['request_sha']):
        raise graph.GraphError('execution requires accepted separate scope review')
    p = request['proposal']
    if (p['handoff'], request['handoff_head'], p['owner'], p['seq'], p['task'], p['source_binding']) != (
            base['handoff'], base['head'], base['owner'], base['seq'], base['task'], base['source']):
        raise graph.GraphError('execution reservation lost original authority')
    inverse = 'recovery' in request
    if p['capsule']['schema_version'] != (2 if inverse else 1) or base['purpose'] != ('RESTORE_TO_REVIEW' if inverse else 'IMPLEMENTATION'):
        raise graph.GraphError('execution scope kind/purpose changed')
    return row, request


def owned(db, base, owner, handoff, seq):
    record = handoffs.current_record(db)
    scopes.ownership(record, owner, handoff, seq)
    if (record['id'], record['owner'], record['head_sha']) != (base['handoff'], base['owner'], base['head']):
        raise graph.GraphError('execution owner/head changed')


def log_identity(directory, dispatch):
    run = directory / identifier(dispatch)
    if not run.exists() and not run.is_symlink():
        return None
    path = runtime.checked_file(runtime.safe_directory(run), 'output.log')
    if not path.exists():
        return None
    if path.stat().st_size > 16 * 1024 * 1024:
        raise graph.GraphError('execution log exceeds admitted observation bound')
    value = workspace.identity(path)
    return {'size': value['size'], 'sha256': value['sha256']}


def validate_logs(directory, item, *, terminal=False):
    seals = {event['data']['dispatch']: event['data']['log'] for event in item['events'] if event['kind'] == 'SEALED'}
    if terminal and any(run['id'] not in seals or run['open'] for run in item['dispatches']):
        raise graph.GraphError('execution reconciliation and final log sealing required')
    for dispatch, identity in seals.items():
        if log_identity(directory, dispatch) != identity:
            raise graph.GraphError('sealed execution log changed or missing')


def seal_logs(directory, key):
    with runtime.connect(directory) as db:
        item = get(db, key)
    validate_logs(directory, item)
    for run in item['dispatches']:
        if runtime.group_alive(run['group']):
            raise graph.GraphError('live descendants prohibit final log sealing')
        if not run['sealed']:
            identity = log_identity(directory, run['id'])
            exits = [event['data'] for event in item['events'] if event['kind'] == 'EXIT'
                     and event['data']['dispatch'] == run['id'] and event['data']['quiescent']]
            if exits and exits[-1]['log_sha'] != (identity['sha256'] if identity is not None else None):
                raise graph.GraphError('quiescent execution exit log changed before sealing')
            event(directory, key, 'SEALED', {'dispatch': run['id'], 'log': identity})


def reservation_fences() -> list:
    """Return the list of active reservation fences.

    A stub placeholder for the reservation fencing logic that will
    prevent concurrent mutations to the same reservation scope.
    """
    return []


def observation(directory, record):
    validate_logs(directory, record)
    with runtime.connect(directory) as db:
        row, request = scope_record(db, record['base'])
        historical = repairs.historical_graph(db, row)
    p = request['proposal']
    current = workspace.snapshot(Path(p['baseline']['root']))
    conformance = workspace.compare(p['baseline'], p['capsule'], current)
    error = None
    try:
        value = graph.build()
    except (OSError, ValueError, KeyError, TypeError) as failure:
        error, value = str(failure), historical
    source = runtime.inverse_binding(value) if error is not None else runtime.binding(value)
    if workspace.snapshot(Path(p['baseline']['root'])) != current:
        raise graph.GraphError('workspace changed during terminal execution source replay')
    return {'conformance': conformance, 'source': source, 'graph_error': error}


def observe(directory, key=None):
    directory = runtime.safe_directory(directory)
    if key is not None:
        identifier(key)
    with runtime.connect(directory) as db:
        retained = records(db)
    result = []
    for item in retained:
        if key is not None and item['base']['id'] != key:
            continue
        live = [run['group'] for run in item['dispatches'] if runtime.group_alive(run['group'])]
        value = observation(directory, item)
        result.append({'id': item['base']['id'], 'scope': item['base']['scope'], 'node': item['base']['task'],
                       'head': item['head'], 'live_groups': live, 'checks': item['checks'],
                       'state': 'RUNNING' if live else value['conformance']['state'], **value,
                       'implementation_authority': False, 'completion_authority': False})
    with runtime.connect(directory) as db:
        if records(db) != retained:
            raise graph.GraphError('execution changed during observation')
    if key is not None and not result:
        raise graph.GraphError('unknown execution observation')
    return {'executions': result, 'sweep_authority': False}


def sync_directory(path):
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def point(name):
    """Fixed in-process boundary; tests may inject faults, never CLI/env input."""


def event(directory, key, kind, data):
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        append(db, key, kind, data)


def _raw_history_fence(db, key):
    """Exact SQL values/types/order; only this execution's events are separate."""
    result = hashlib.sha256()
    def value(item):
        if item is None:
            tag, raw = b'n', b''
        elif type(item) is int:
            tag, raw = b'i', str(item).encode('ascii')
        elif type(item) is float:
            tag, raw = b'f', item.hex().encode('ascii')
        elif isinstance(item, str):
            tag, raw = b's', item.encode('utf-8')
        elif isinstance(item, bytes):
            tag, raw = b'b', item
        else:
            raise graph.GraphError('unsupported raw execution history value')
        result.update(tag + len(raw).to_bytes(8, 'big'))
        result.update(raw)
    schema = list(db.execute('SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name'))
    for row in schema:
        result.update(b'SCHEMA')
        for item in row:
            value(item)
    for row in schema:
        if row['type'] != 'table':
            continue
        name = row['name']
        result.update(b'TABLE')
        value(name)
        quoted = '"' + name.replace('"', '""') + '"'
        query = 'SELECT rowid,* FROM ' + quoted
        parameters = ()
        if name == 'graph_execution_events':
            query += ' WHERE execution IS NOT ?'
            parameters = (key,)
        query += ' ORDER BY rowid'
        for retained in db.execute(query, parameters):
            result.update(b'ROW')
            value(len(retained))
            for item in retained:
                value(item)
        result.update(b'ENDTABLE')
    return result.hexdigest()


def _raw_execution_prefix(db, key):
    return tuple(tuple(row) for row in db.execute(
        'SELECT rowid,* FROM graph_execution_events WHERE execution=? ORDER BY seq', (key,)))


class _DispatchHistory:
    """Only one owned worker; no validation result crosses dispatch/observation."""
    def __init__(self, db, key, dispatch, record):
        if not db.in_transaction:
            raise graph.GraphError('dispatch history capture needs one database snapshot')
        self.key, self.dispatch = key, dispatch
        self.fence = _raw_history_fence(db, key)
        self.prefix = _raw_execution_prefix(db, key)
        self.head, self.seq = record['head'], record['seq']

    def _unchanged(self, db):
        if (not db.in_transaction or _raw_history_fence(db, self.key) != self.fence
                or _raw_execution_prefix(db, self.key) != self.prefix):
            raise graph.GraphError('owned dispatch history changed; explicit reconciliation required')

    def _current(self, db):
        row = db.execute('SELECT * FROM graph_executions WHERE id=?', (self.key,)).fetchone()
        if row is None:
            raise graph.GraphError('owned dispatch execution disappeared')
        def inventory():
            scope = db.execute('SELECT * FROM graph_scopes WHERE id=?', (row['scope'],)).fetchone()
            return [] if scope is None else [dict(scope)]
        current = _record_snapshot(db, row, inventory, _epoch_reader(db))
        if not any(run['id'] == self.dispatch and run['open'] for run in current['dispatches']):
            raise graph.GraphError('owned dispatch is no longer open')
        return current

    def event(self, directory, kind, data):
        if kind not in EVENT_FIELDS or set(data) != EVENT_FIELDS[kind]:
            raise graph.GraphError('invalid execution event')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            self._unchanged(db)
            seq = self.seq + 1
            sha = event_digest(self.key, seq, kind, data, self.head)
            payload = json.dumps(data, sort_keys=True)
            inserted = db.execute('INSERT INTO graph_execution_events VALUES (?,?,?,?,?,?)',
                                  (self.key, seq, kind, payload, self.head, sha))
            current = self._current(db)  # Replays the complete current chain, including this append.
            prefix = _raw_execution_prefix(db, self.key)
            expected = self.prefix + ((inserted.lastrowid, self.key, seq, kind, payload, self.head, sha),)
            if (prefix != expected or current['head'] != sha or current['seq'] != seq
                    or _raw_history_fence(db, self.key) != self.fence):
                raise graph.GraphError('owned dispatch append changed other retained history')
        # Advance only after the database context has committed successfully.
        self.head, self.seq, self.prefix = current['head'], current['seq'], prefix

    @contextmanager
    def publication(self, directory):
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            self._unchanged(db)
            current = self._current(db)
            if current['head'] != self.head or current['seq'] != self.seq:
                raise graph.GraphError('owned publication history changed')
            yield
            self._unchanged(db)


def _capture_dispatch_history(db, key, dispatch):
    record = get(db, key)  # Every existing history/tamper validator runs before capture.
    if record is None:
        raise graph.GraphError('unknown owned dispatch execution')
    return _DispatchHistory(db, key, dispatch, record), record


def worker(directory, key, dispatch, lease_fds):
    if os.getpid() != os.getpgrp() or sys.stdin.readline() != dispatch + '\n':
        raise graph.GraphError('application worker lacks durable launch handshake')
    for fd in lease_fds:
        os.fstat(fd)
    runtime.INHERITED_LEASES = tuple(lease_fds)
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        if not db.in_transaction:
            db.execute('BEGIN')
        dispatch_history, record = _capture_dispatch_history(db, key, dispatch)
        if record is None or not any(run['id'] == dispatch and run['group'] == os.getpid() and run['open'] for run in record['dispatches']):
            raise graph.GraphError('worker group is not the retained dispatch')
        base = record['base']
        row, request = scope_record(db, base)
        owned(db, base, base['owner'], base['handoff'], base['seq'])
        if row['closure'] is not None or scopes.witness(db) != request['authority_witness']:
            raise graph.GraphError('scope closed or authority changed before publication')
    p, root = request['proposal'], Path(request['proposal']['baseline']['root'])
    if workspace.snapshot(root) != p['baseline'] or scopes.source_binding(request) != base['source']:
        raise graph.GraphError('publication baseline/source changed')
    if policy.product_request(request):
        from scripts.masterpiece import graph_admission
        graph_admission.replay_product(directory, request, current=True)
    stage = runtime.safe_directory(directory / dispatch)
    images = []
    point('before_stage')
    # Preflight every target and stage before the first repository mutation.
    for index, change in enumerate(p['capsule']['changes']):
        workspace.canonical_path(root, change['path'])
        target = root / change['path']
        if not target.parent.is_dir() or target.parent.stat().st_dev != stage.stat().st_dev:
            raise graph.GraphError('publication requires existing same-device target parents')
        sync_directory(target.parent)
        path = stage / f'{index}.after'
        if change['after'] is not None:
            data = base64.b64decode(change['after_base64'], validate=True)
            descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
            with os.fdopen(descriptor, 'wb') as output:
                output.write(data)
                output.flush()
                os.fchmod(output.fileno(), change['after']['mode'])
                os.fsync(output.fileno())
            if workspace.identity(path, p['baseline']['git']['object_format']) != change['after']:
                raise graph.GraphError('staged publication identity mismatch')
        images.append({'index': index, 'identity': change['after']})
    sync_directory(stage)
    dispatch_history.event(directory, 'STAGED', {'dispatch': dispatch, 'images': images})
    point('after_stage')
    if workspace.snapshot(root) != p['baseline'] or scopes.source_binding(request) != base['source']:
        raise graph.GraphError('workspace/source changed during staging')
    with runtime.connect(directory) as db:
        owned(db, base, base['owner'], base['handoff'], base['seq'])
        current, _ = scope_record(db, base)
        if current != row or scopes.witness(db) != request['authority_witness']:
            raise graph.GraphError('scope authority changed during staging')
    if policy.product_request(request):
        graph_admission.replay_product(directory, request, current=True)
    for index, change in enumerate(p['capsule']['changes']):
        workspace.canonical_path(root, change['path'])
        target, path = root / change['path'], stage / f'{index}.after'
        if workspace.identity(target, p['baseline']['git']['object_format']) != change['before']:
            raise graph.GraphError('target changed before publication; preserved without overwrite')
        if change['after'] is not None and workspace.identity(path, p['baseline']['git']['object_format']) != change['after']:
            raise graph.GraphError('stage changed before publication; preserved without overwrite')
        dispatch_history.event(directory, 'INTENT', {'dispatch': dispatch, 'index': index})
        point(f'before_publish:{index}')
        if policy.product_request(request):
            # S0 remains the exact authority through the first durable intent.
            # Later files belong to this one reserved effect; never ask S1 to
            # impersonate current S0 semantic approval mid-publication.
            if index == 0:
                graph_admission.replay_product(directory, request, current=True)
            else:
                graph_admission.replay_product(directory, request, current=False)
            with runtime.connect(directory) as db:
                owned(db, base, base['owner'], base['handoff'], base['seq'])
                if scope_record(db, base)[0] != row or scopes.witness(db) != request['authority_witness']:
                    raise graph.GraphError('product control changed after publication intent')
        with dispatch_history.publication(directory):
            # Intent persistence may take time. Never overwrite an edit made while
            # it was being recorded; the admitted OS is not a concurrent-write sandbox.
            workspace.canonical_path(root, change['path'])
            if workspace.identity(target, p['baseline']['git']['object_format']) != change['before']:
                raise graph.GraphError('target changed after publication intent; preserved')
            if change['after'] is not None and workspace.identity(path, p['baseline']['git']['object_format']) != change['after']:
                raise graph.GraphError('stage changed after publication intent; preserved')
            if change['after'] is None:
                target.unlink()
            else:
                os.replace(path, target)
            sync_directory(target.parent)
            sync_directory(stage)
        point(f'after_publish:{index}')
        dispatch_history.event(directory, 'PUBLISHED', {'dispatch': dispatch, 'index': index})
    with runtime.connect(directory) as db:
        record = get(db, key)
    value = observation(directory, record)
    dispatch_history.event(directory, 'OBSERVED', value)
    point('after_observation')
    if value['conformance']['state'] != 'MATCHES_PROPOSAL':
        raise graph.GraphError('publication did not preserve the exact capsule/outside inventory')


def worker_command(directory, key, dispatch, descriptors):
    return [sys.executable, '-I', '-B', str(Path(__file__).resolve()), 'worker',
            '--evidence-dir', str(directory), '--execution-id', key, '--dispatch', dispatch,
            '--lease-fds', ','.join(map(str, descriptors))]


def apply(directory, owner, handoff, seq, scope_id, *, retry=False):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory) as lease:
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            if not ready(db):
                raise graph.GraphError('explicit init-executions required')
            prior = next((item for item in records(db) if item['base']['scope'] == scope_id), None)
            row = scopes.opened(db)
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
        if prior is not None:
            with runtime.connect(directory) as db:
                owned(db, prior['base'], owner, handoff, seq)
            if not retry:
                return observe(directory, prior['base']['id'])
            if any(run['open'] for run in prior['dispatches']):
                raise graph.GraphError('explicit execution reconciliation required before retry')
            validate_logs(directory, prior, terminal=True)
            if observation(directory, prior)['conformance']['state'] != 'NOT_APPLIED':
                raise graph.GraphError('retry cannot reapply partial, unknown or published targets')
        if row is None or row['id'] != scope_id:
            raise graph.GraphError('execution requires the exact open scope')
        admitted = scopes.inspect(directory, row)
        if admitted['state'] not in {'IMPLEMENT_EXACT_SCOPE', 'IMPLEMENT_EXACT_RECOVERY'} or not admitted['implementation_authority']:
            raise graph.GraphError('scope does not grant exact publication')
        request = graph.strict_json(row['request'])
        p = request['proposal']
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if scopes.opened(db) != row:
                raise graph.GraphError('scope changed before execution reservation')
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
            if scopes.witness(db) != request['authority_witness']:
                raise graph.GraphError('scope witness changed before execution reservation')
            base = prior['base'] if prior else {
                'id': str(uuid.uuid4()), 'scope': scope_id, 'request_sha': row['request_sha'],
                'review_sha': row['response_sha'], 'handoff': handoff, 'head': request['handoff_head'],
                'owner': owner, 'seq': seq, 'task': p['task'], 'source': p['source_binding'],
                'epoch': repairs.recovery_epoch(db), 'checks': check_plan(request),
                'purpose': 'RESTORE_TO_REVIEW' if 'recovery' in request else 'IMPLEMENTATION'}
            if prior is None:
                db.execute('INSERT INTO graph_executions VALUES (?,?,?,?)',
                           (base['id'], scope_id, json.dumps(base, sort_keys=True), graph.digest(base)))
            dispatch = str(uuid.uuid4())
            append(db, base['id'], 'DISPATCH', {'dispatch': dispatch})
        run = directory / dispatch
        run.mkdir(mode=0o700)
        descriptors = (*runtime.INHERITED_LEASES, lease)
        environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'}
        if (runtime.ROOT / 'scripts/masterpiece/graph_dashboard.py').is_file():
            from scripts.masterpiece.graph_dashboard import node_executable
            environment['BRIGHTPATH_GRAPH_NODE_EXECUTABLE'] = node_executable()
        process, code, group = None, None, None
        try:
            with (run / 'output.log').open('xb') as output:
                process = subprocess.Popen(worker_command(directory, base['id'], dispatch, descriptors),
                    cwd=ROOT, env=environment,
                    stdin=subprocess.PIPE, stdout=output, stderr=subprocess.STDOUT,
                    start_new_session=True, pass_fds=descriptors)
                group = process.pid
                event(directory, base['id'], 'GROUP', {'dispatch': dispatch, 'group': group})
                process.communicate(input=(dispatch + '\n').encode(), timeout=None)
                code = process.returncode
        except (OSError, ValueError, subprocess.TimeoutExpired) as error:
            # Preserve diagnostics; unknown results are never application/check success.
            print(f'application dispatch indeterminate: {error}', file=sys.stderr)
        finally:
            if process is not None and process.poll() is None:
                process.kill()
                process.communicate(timeout=5)
        log = log_identity(directory, dispatch)
        quiescent = not runtime.group_alive(group)
        event(directory, base['id'], 'EXIT', {'dispatch': dispatch, 'exit_code': code,
              'log_sha': log['sha256'] if log is not None else None, 'quiescent': quiescent})
        if quiescent:
            seal_logs(directory, base['id'])
        return observe(directory, base['id'])


def reconcile(directory, owner, handoff, seq, key):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        with runtime.connect(directory) as db:
            item = get(db, key)
            if item is None:
                raise graph.GraphError('unknown execution')
            owned(db, item['base'], owner, handoff, seq)
        value = observation(directory, item)
        groups = [run['group'] for run in item['dispatches'] if run['open']]
        if any(runtime.group_alive(group) for group in groups):
            raise graph.GraphError('live or unverifiable descendants prohibit reconciliation')
        seal_logs(directory, key)
        with runtime.connect(directory) as db:
            item = get(db, key)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if get(db, key) != item:
                raise graph.GraphError('execution changed before reconciliation')
            owned(db, item['base'], owner, handoff, seq)
            append(db, key, 'OBSERVED', value)
            append(db, key, 'RECONCILED', {'groups': groups, 'reason': 'Observed quiescence and exact current bytes; no target writes or task completion.'})
        return observe(directory, key)


def check_context(directory, key, owner, handoff, seq, *, allow_released=False):
    """Exact post-change authority, independent of stale pre-change approvals."""
    def check_owner(db, base):
        if not allow_released:
            return owned(db, base, owner, handoff, seq)
        if (owner, handoff, seq) != (base['owner'], base['handoff'], base['seq']):
            raise graph.GraphError('historical check observation requires exact origin identity')
        record = handoffs.read_record(db, handoff)
        events = list(db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? ORDER BY seq', (handoff, seq)))
        head, expected_seq = base['head'], seq
        for event in events:
            if event['kind'] != 'RELEASED' or event['previous_sha'] != head or event['seq'] != expected_seq + 1:
                raise graph.GraphError('historical execution ownership changed beyond explicit release')
            head, expected_seq = event['sha'], event['seq']
        if record['owner'] != owner or record['head_sha'] != head or record['seq'] != expected_seq:
            raise graph.GraphError('historical execution owner/head changed')
    with runtime.connect(directory) as db:
        item = get(db, key)
        if item is None:
            raise graph.GraphError('unknown execution')
        check_owner(db, item['base'])
        validate_logs(directory, item, terminal=True)
        row, request = scope_record(db, item['base'])
        if row['closure'] is None or not allow_released and scopes.opened(db) is not None:
            raise graph.GraphError('explicit scope close required before joined checks')
        # Later corrective scopes own progression; a prior scope cannot borrow them.
        related = [r for r in scopes.rows(db) if graph.strict_json(r['request'])['proposal']['handoff'] == handoff]
        origin_index = next((index for index, candidate in enumerate(related) if candidate['id'] == row['id']), None)
        later = related[origin_index + 1:] if origin_index is not None else []
        if origin_index is None or any(candidate['closure'] is None or
                graph.strict_json(candidate['closure']).get('application', {}).get('state') != 'NOT_APPLIED'
                for candidate in later):
            raise graph.GraphError('later scope supersedes this execution continuation')
        closure = graph.strict_json(row['closure'])
        if closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL':
            raise graph.GraphError('closed application requires explicit recovery')
        epoch = repairs.recovery_epoch(db)
        if item['base']['purpose'] == 'RESTORE_TO_REVIEW':
            links = repairs.recovery_links(db)
            if (not closure.get('restoration') or row['id'] not in links or list(links)[-1] != row['id']
                    or graph.digest({key: value for key, value in links.items() if key != row['id']}) != item['base']['epoch']):
                raise graph.GraphError('inverse check continuation requires validated restoration')
        elif epoch != item['base']['epoch']:
            raise graph.GraphError('execution recovery generation changed')
    value = observation(directory, item)
    if value['conformance']['state'] != 'MATCHES_PROPOSAL' or value['graph_error'] is not None:
        raise graph.GraphError('joined verification requires exact current after-images and valid graph')
    if policy.product_request(request):
        from scripts.masterpiece import graph_admission
        graph_admission.replay_product(directory, request, current=False)
    plan = {'source': value['source'], 'epoch': epoch, 'closure_sha': row['closure_sha']}
    prior = [event['data'] for event in item['events'] if event['kind'] == 'CHECK_PLAN']
    if prior and (len(prior) != 1 or prior[0] != plan):
        raise graph.GraphError('joined verification source/generation/closure changed')
    with runtime.connect(directory) as db:
        check_owner(db, item['base'])
        terminal, _ = scope_record(db, item['base'])
        if get(db, key) != item or terminal != row or repairs.recovery_epoch(db) != epoch:
            raise graph.GraphError('execution changed during check continuation replay')
    if observation(directory, item) != value:
        raise graph.GraphError('workspace/source changed at terminal check continuation')
    return item, plan


def reserve_check(db, join, attempt, epoch):
    """Called inside the SAME transaction that creates the runtime attempt."""
    item = get(db, join['id'])
    if (item is None or item['head'] != join['head'] or epoch != join['plan']['epoch']
            or attempt['binding'] != join['plan']['source'] or attempt['task'] not in item['base']['checks']):
        raise graph.GraphError('joined reservation changed before check launch')
    owned(db, item['base'], join['owner'], join['handoff'], join['seq'])
    row, _ = scope_record(db, item['base'])
    if row['closure_sha'] != join['plan']['closure_sha'] or scopes.opened(db) is not None:
        raise graph.GraphError('joined scope changed before check launch')
    observed = observation(Path(join['directory']), item)
    if (observed['source'] != join['plan']['source'] or observed['graph_error'] is not None
            or observed['conformance']['state'] != 'MATCHES_PROPOSAL'):
        raise graph.GraphError('workspace/source changed before joined check reservation')
    append(db, join['id'], 'CHECK_RESERVED', {'attempt': attempt['id'], 'task': attempt['task']})
    db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)', (join['id'], attempt['id'], attempt['task']))


def check(directory, owner, handoff, seq, key, task, *, retry=False):
    if task not in (*PLAN, PRODUCT_CHECK):
        raise graph.GraphError('joined verification requires one explicit fixed check identity')
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory) as lease:
        handoffs.assert_no_processes(directory)
        item, plan = check_context(directory, key, owner, handoff, seq)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if get(db, key) != item:
                raise graph.GraphError('execution changed before check plan')
            if not any(event['kind'] == 'CHECK_PLAN' for event in item['events']):
                append(db, key, 'CHECK_PLAN', plan)
            item = get(db, key)
        if task not in item['base']['checks']:
            raise graph.GraphError('check does not belong to this scope variant')
        attempts = {row['id']: row for row in runtime.rows(directory)}
        linked = {link['task']: attempts.get(link['attempt']) for link in item['checks']}
        if task == PRODUCT_CHECK:
            if any(not linked.get(p) or not runtime.admitted(directory, linked[p], plan['source']) for p in PLAN):
                raise graph.GraphError('product check needs its actual joined graph prerequisites')
            return {'execution': key, 'check': _product().check_locked(directory, lease, item, plan, owner, handoff, seq, retry=retry), 'completion_authority': False}
        if linked.get(task) and runtime.admitted(directory, linked[task], plan['source']):
            terminal_item, terminal_plan = check_context(directory, key, owner, handoff, seq)
            if terminal_item != item or terminal_plan != plan:
                raise graph.GraphError('joined check changed before reuse')
            return {'execution': key, 'check': {'reused': linked[task]['id'], 'task': task}, 'completion_authority': False}
        if any(not linked.get(prerequisite) or not runtime.admitted(directory, linked[prerequisite], plan['source'])
               for prerequisite in PLAN[:PLAN.index(task)]):
            raise graph.GraphError('joined check prerequisites are incomplete')
        if linked.get(task) and not retry:
            raise graph.GraphError('explicit joined check retry required; never reapply source')
        join = {'id': key, 'head': item['head'], 'plan': plan, 'owner': owner,
                'handoff': handoff, 'seq': seq, 'directory': str(directory),
                'linked_attempts': [link['attempt'] for link in item['checks']]}
        result = runtime.execute_locked(directory, lease, task, retry=retry, join=join)
        return {'execution': key, 'check': result, 'completion_authority': False}


def source_witness(directory, key):
    with runtime.connect(directory) as db:
        item = get(db, key)
        if item is None:
            raise graph.GraphError('unknown execution source witness')
        row, _ = scope_record(db, item['base'])
        historical = repairs.historical_graph(db, row)
    try:
        value = graph.build()
    except (ValueError, OSError, KeyError, TypeError):
        return runtime.inverse_binding(historical)
    return runtime.binding(value)


def recommendation(directory):
    """Read-only routing; closed adverse origins yield to existing recovery."""
    # connect owns one read transaction. Reuse this call's fully validated
    # history for liveness and routing; OS group observations remain fresh.
    with runtime.connect(directory) as db:
        retained = records(db)
        live = [{'execution': item['base']['id'], 'group': run['group']}
                for item in retained for run in item['dispatches']
                if runtime.group_alive(run['group'])]
        if live:
            return {'action': 'OBSERVE_EXISTING_EXECUTION', 'attempts': [item['execution'] for item in live],
                    'execution': live[0]['execution'],
                    'reason': 'Retained application descendants own execution; no automatic restart.',
                    'implementation_authority': False, 'completion_authority': False}
        active = handoffs.current_record(db) if handoffs.schema_ready(db) else None
        open_scope = scopes.opened(db)
    if active is None:
        return None
    for item in reversed(retained):
        base = item['base']
        if base['handoff'] != active['id']:
            continue
        if open_scope is not None and open_scope['id'] != base['scope']:
            return None  # A separately reviewed corrective scope controls the next action.
        if any(run['open'] or not run['sealed'] for run in item['dispatches']):
            return {'action': 'RECONCILE_EXECUTION', 'node': base['task'], 'execution': base['id'],
                    'reason': 'Observe quiescence and seal retained dispatch logs before continuation.',
                    'implementation_authority': False, 'completion_authority': False}
        if open_scope is not None:
            state = observation(directory, item)['conformance']['state']
            if state == 'MATCHES_PROPOSAL':
                action = 'CLOSE_APPLIED_EXECUTION_SCOPE'
            elif any(run['open'] for run in item['dispatches']):
                action = 'RECONCILE_EXECUTION'
            elif state == 'NOT_APPLIED':
                action = 'RETRY_EXECUTION_OR_CLOSE_SCOPE'
            else:
                return None  # Existing exact scope/recovery predicate owns this state.
            return {'action': action, 'node': base['task'], 'execution': base['id'],
                    'reason': f"Execution {base['id']}: {state}; explicit observation/close, never another application.",
                    'implementation_authority': False, 'completion_authority': False}
        try:
            current, plan = check_context(directory, base['id'], active['owner'], active['id'], active['seq'])
        except (ValueError, OSError, KeyError, TypeError):
            return None  # Closed adverse/changed history remains subject to existing recovery.
        attempts = {row['id']: row for row in runtime.rows(directory)}
        latest = {link['task']: attempts.get(link['attempt']) for link in current['checks']}
        if any(attempt is not None and not (_product().admitted(directory, attempt, plan['source']) if attempt['task'] == PRODUCT_CHECK
                                           else runtime.admitted(directory, attempt, plan['source'])) for attempt in latest.values()):
            if PRODUCT_CHECK in latest:
                return {'action': 'PREPARE_EXACT_RECOVERY', 'node': base['task'], 'execution': base['id'],
                        'origin_scope': base['scope'], 'attempt': latest[PRODUCT_CHECK]['id'],
                        'reason': 'Failed/indeterminate product checks retain diagnostics; explicit retry or separately reviewed inverse required.',
                        'implementation_authority': False, 'completion_authority': False}
            return None  # A failed joined check yields to explicit repair/retry, not a loop.
        if len(latest) < len(base['checks']):
            return {'action': 'RUN_JOINED_EXECUTION_CHECK', 'node': base['task'], 'execution': base['id'],
                    'check_task': next(task for task in base['checks'] if task not in latest),
                    'reason': f"Execution {base['id']} awaits its next durably linked fixed check after explicit scope close.",
                    'implementation_authority': False, 'completion_authority': False}
        return None
    return None


def _installation_row(db):
    schema = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='graph_setup_installations'").fetchone()
    if schema is None:
        return None
    if ' '.join(schema['sql'].split()) != ' '.join(INSTALL_TABLE.split()):
        raise graph.GraphError('setup installation storage schema changed')
    row = db.execute('SELECT * FROM graph_setup_installations ORDER BY rowid DESC LIMIT 1').fetchone()
    return dict(row) if row else None


def _installation_file(name, expected_sha):
    if not isinstance(name, str) or not digest_value(expected_sha):
        raise graph.GraphError('installation artifact path/hash required')
    path = Path(name)
    if (not path.is_absolute() or '..' in path.parts or path.is_relative_to(graph.ROOT)
            or any(parent.is_symlink() for parent in (path, *path.parents))):
        raise graph.GraphError('installation artifact must be outside the repository without symlinks')
    if runtime.checked_file(path.parent, path.name) != path:
        raise graph.GraphError('unsafe installation artifact')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_nlink != 1 or info.st_size > 4 * 1024 * 1024:
            raise graph.GraphError('unsafe or oversized installation artifact')
        raw = stream.read(4 * 1024 * 1024 + 1)
    if hashlib.sha256(raw).hexdigest() != expected_sha:
        raise graph.GraphError('installation artifact changed')
    return graph.strict_json(raw)


def _installation_steps(value, steps, *, historical=False):
    if not isinstance(steps, list) or len(steps) != len(INSTALL_STEPS):
        raise graph.GraphError('one-time setup installation requires five exact stages')
    nodes = None if historical else graph.validate(value)[0]
    last, result = {}, []
    for step, (task, stage, pinned_sha, pinned_manifest) in zip(steps, INSTALL_STEPS):
        fields = {'task', 'stage', 'candidate_path', 'candidate_sha256', 'manifest_path', 'manifest_sha256'}
        if not isinstance(step, dict) or set(step) != fields or (step['task'], step['stage']) != (task, stage):
            raise graph.GraphError('setup installation stage/order changed')
        if pinned_sha is not None and step['candidate_sha256'] != pinned_sha:
            raise graph.GraphError('original setup candidate identity changed')
        if pinned_manifest is not None and step['manifest_sha256'] != pinned_manifest:
            raise graph.GraphError('original setup baseline manifest changed')
        candidate = _installation_file(step['candidate_path'], step['candidate_sha256'])
        manifest = _installation_file(step['manifest_path'], step['manifest_sha256'])
        if not isinstance(candidate, dict) or set(candidate) != {'changes'} or not isinstance(candidate['changes'], list) or not candidate['changes']:
            raise graph.GraphError('invalid installation candidate')
        if not isinstance(manifest, dict) or not isinstance(manifest.get('paths'), list):
            raise graph.GraphError('invalid installation baseline manifest')
        if manifest.get('candidate_sha256', step['candidate_sha256']) != step['candidate_sha256']:
            raise graph.GraphError('installation manifest candidate mismatch')
        manifest_paths = {item['path']: item for item in manifest['paths'] if isinstance(item, dict) and isinstance(item.get('path'), str)}
        if len(manifest_paths) != len(manifest['paths']):
            raise graph.GraphError('duplicate or invalid installation manifest path')
        allowed = None if historical else set(nodes[task]['payload']['write_paths'])
        if stage == 'VIEWER_CORRECTION':
            if {item.get('path') for item in candidate['changes'] if isinstance(item, dict)} != set(INSTALL_D_OWNERS):
                raise graph.GraphError('viewer correction must contain its six exact owned files')
            if not historical:
                allowed = {path for path, owner in INSTALL_D_OWNERS.items()
                           if path in nodes[owner]['payload']['write_paths']}
                if allowed != set(INSTALL_D_OWNERS):
                    raise graph.GraphError('viewer correction owner declarations changed')
        paths, seen = [], set()
        for change in candidate['changes']:
            if not isinstance(change, dict) or set(change) != {'path', 'after_base64'}:
                raise graph.GraphError('installation candidate contains unsupported operation')
            path = change['path']
            if (not isinstance(path, str) or path in seen or path not in manifest_paths
                    or allowed is not None and path not in allowed):
                raise graph.GraphError('installation path is duplicate, undeclared or unowned')
            exact_path(path, graph.ROOT, graph.GraphError)
            seen.add(path)
            encoded = change['after_base64']
            if not isinstance(encoded, str) or len(encoded) > 3 * 1024 * 1024:
                raise graph.GraphError('installation after image is missing or oversized')
            try:
                after = base64.b64decode(encoded, validate=True)
            except (ValueError, base64.binascii.Error) as error:
                raise graph.GraphError('invalid installation after image') from error
            if base64.b64encode(after).decode() != encoded:
                raise graph.GraphError('noncanonical installation after image')
            record = manifest_paths[path]
            before_sha = record.get('baseline_sha256', record.get('before_sha256'))
            after_sha = hashlib.sha256(after).hexdigest()
            if (record.get('after_sha256') != after_sha or
                    before_sha is not None and not digest_value(before_sha)):
                raise graph.GraphError('installation manifest image mismatch')
            if 'before_base64' in record:
                before = base64.b64decode(record['before_base64'], validate=True)
                if hashlib.sha256(before).hexdigest() != before_sha:
                    raise graph.GraphError('installation before image mismatch')
            if record.get('source_candidate_sha256', step['candidate_sha256']) != step['candidate_sha256']:
                raise graph.GraphError('installation document provenance mismatch')
            if path in last and before_sha != last[path]:
                raise graph.GraphError('installation stages do not form an exact image chain')
            last[path] = after_sha
            paths.append({'path': path, 'before_sha256': before_sha, 'after_sha256': after_sha})
        result.append({**step, 'paths': paths})
    if not historical:
        for path, sha in last.items():
            if graph.read_source(graph.ROOT, path)[1] != sha:
                raise graph.GraphError('installed source differs from attested final after image: ' + path)
    return result


def _installation_context(directory, value, steps):
    from scripts.masterpiece import graph_bootstrap as bootstrap
    binding, attempts = bootstrap.checks(directory, value)
    installed = _installation_steps(value, steps)
    adverse = [{'id': item['id'], 'task': item['task'], 'state': item['state']}
               for item in runtime.rows(directory) if item['state'] != 'PASSED']
    return binding, attempts, installed, adverse


def _installation_validate_response(response, request, sha):
    fields = {'request_id', 'request_sha256', 'reviewer', 'binding', 'steps', 'findings',
              'in_scope_limitations', 'exclusions'}
    if not isinstance(response, dict) or set(response) != fields:
        raise graph.GraphError('invalid independent installation review')
    if (response['request_id'] != request['id'] or response['request_sha256'] != sha
            or response['reviewer'] != request['reviewer'] or response['binding'] != request['binding']
            or response['exclusions'] != INSTALL_EXCLUSIONS):
        raise graph.GraphError('installation review identity/source/authority mismatch')
    if not isinstance(response['steps'], list) or len(response['steps']) != len(INSTALL_STEPS):
        raise graph.GraphError('installation review must assess every stage')
    for assessment, installed in zip(response['steps'], request['installed']):
        if (not isinstance(assessment, dict)
                or set(assessment) != {'task', 'stage', 'paths', 'boundary', 'evidence', 'falsifier'}
                or (assessment['task'], assessment['stage']) != (installed['task'], installed['stage'])
                or assessment['paths'] != [item['path'] for item in installed['paths']]):
            raise graph.GraphError('installation review did not assess exact candidate paths')
        for field in ('boundary', 'evidence', 'falsifier'):
            handoffs.text(assessment[field], 'installation ' + field)
    for field in ('findings', 'in_scope_limitations'):
        if not isinstance(response[field], list):
            raise graph.GraphError('installation findings/limitations must be explicit')
        for item in response[field]:
            handoffs.text(item, 'installation ' + field)


def prepare_installation(directory, owner, reviewer, identifier, seq, input_value, *, retry=False):
    """Request independent attestation after the single final registered P/R pair."""
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner)
    handoffs.owner_name(reviewer)
    if (owner == reviewer or type(seq) is not int or seq < 0
            or not isinstance(input_value, dict) or set(input_value) != {'kind', 'steps'}
            or input_value['kind'] != 'GRAPH_SETUP_INSTALLATION_INPUT_V1'):
        raise graph.GraphError('exact installation input and independent reviewer required')
    with runtime.lease(directory):
        value = graph.build()
        binding, attempts, installed, adverse = _installation_context(directory, value, input_value['steps'])
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            handoff = handoffs.current_record(db)
            scopes.ownership(handoff, owner, identifier, seq)
            if handoff['node'] != 'GRAPH-EXECUTION':
                raise graph.GraphError('one-time installation requires active GRAPH-EXECUTION owner')
            prior = _installation_row(db)
            if prior and prior['response'] is not None:
                old = graph.strict_json(prior['response'])
                if not old['findings'] and not old['in_scope_limitations']:
                    raise graph.GraphError('one-time setup installation already attested')
            if prior and not retry:
                raise graph.GraphError('prior installation request retained; explicit --retry required')
            if (binding, attempts, installed, adverse) != _installation_context(directory, graph.build(), input_value['steps']):
                raise graph.GraphError('installation source/check history changed during preparation')
            request = {'id': str(uuid.uuid4()), 'kind': 'GRAPH_SETUP_INSTALLATION_REVIEW_V1',
                       'owner': owner, 'reviewer': reviewer, 'graph_sha256': graph.digest(value),
                       'handoff': identifier, 'seq': seq, 'head_sha': handoff['head_sha'],
                       'binding': binding, 'attempts': attempts, 'steps': input_value['steps'],
                       'installed': installed, 'adverse_attempts': adverse,
                       'deviations': ['source was already installed outside an ordinary scope',
                                      'intermediate per-scope checks were replaced by one final source-bound projection/runtime pair'],
                       'exclusions': INSTALL_EXCLUSIONS}
            if prior is None and _installation_row(db) is None:
                db.execute(INSTALL_TABLE)
            sha = graph.digest(request)
            db.execute('INSERT INTO graph_setup_installations VALUES (?,?,?,NULL,NULL)',
                       (request['id'], json.dumps(request), sha))
        return {'request': request, 'request_sha256': sha, 'reused': False}


def installation_observe(directory, value=None):
    directory = runtime.safe_directory(directory)
    try:
        with runtime.connect(directory) as db:
            row = _installation_row(db)
        if row is None:
            return {'state': 'NOT_ADMITTED', 'reason': 'no setup installation review'}
        request = graph.strict_json(row['request'])
        if (request.get('kind') != 'GRAPH_SETUP_INSTALLATION_REVIEW_V1'
                or request.get('id') != row['id'] or graph.digest(request) != row['request_sha']
                or request.get('exclusions') != INSTALL_EXCLUSIONS):
            raise graph.GraphError('retained installation request changed')
        value = value or graph.build()
        from scripts.masterpiece import graph_bootstrap as bootstrap
        with runtime.connect(directory) as db:
            handoff = handoffs.read_record(db, request['handoff'])
            transitions = list(db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? ORDER BY seq',
                                          (request['handoff'], request['seq'])))
        bootstrap.unchanged_handoff(handoff, request, transitions=transitions)
        binding, attempts, installed, adverse = _installation_context(directory, value, request['steps'])
        current_adverse = {item['id']: item for item in adverse}
        if (request['graph_sha256'], request['binding'], request['attempts'], request['installed']) != (graph.digest(value), binding, attempts, installed) or any(
                current_adverse.get(item['id']) != item for item in request['adverse_attempts']):
            raise graph.GraphError('installation source, image or registered checks are stale')
        if installed != _installation_steps(value, request['steps']) or binding != runtime.binding(graph.build()):
            raise graph.GraphError('installation source or candidate changed during observation')
        with runtime.connect(directory) as db:
            if _installation_row(db) != row:
                raise graph.GraphError('installation history changed during observation')
        if row['response'] is None:
            return {'state': 'REVIEW_PENDING', 'request_id': row['id'], 'request_sha256': row['request_sha']}
        raw = row['response'].encode()
        if hashlib.sha256(raw).hexdigest() != row['response_sha']:
            raise graph.GraphError('installation review bytes changed')
        response = graph.strict_json(raw)
        _installation_validate_response(response, request, row['request_sha'])
        if response['findings'] or response['in_scope_limitations']:
            return {'state': 'REVIEW_REJECTED', 'findings': response['findings'],
                    'limitations': response['in_scope_limitations']}
        return {'state': 'CURRENT_ATTESTED_INSTALLATION', 'request_id': row['id'],
                'request_sha256': row['request_sha'], 'review_sha256': row['response_sha'],
                'binding': binding, 'attempts': attempts,
                'members': ['GRAPH-EXECUTION', 'GRAPH-INTEGRATION', 'GRAPH-TOOL-PARITY'],
                'authority': 'one-time reviewed installed images and final registered checks',
                'exclusions': INSTALL_EXCLUSIONS}
    except (ValueError, OSError, KeyError, TypeError) as error:
        return {'state': 'NOT_ADMITTED', 'reason': str(error)}


def installation_history(directory):
    """Replay an accepted installation as history, without claiming current checks."""
    directory = runtime.safe_directory(directory)
    try:
        with runtime.connect(directory) as db:
            row = _installation_row(db)
        if row is None or row['response'] is None:
            return {'state': 'NOT_ADMITTED', 'reason': 'no accepted setup installation'}
        request = graph.strict_json(row['request'])
        if (request.get('kind') != 'GRAPH_SETUP_INSTALLATION_REVIEW_V1'
                or request.get('id') != row['id'] or graph.digest(request) != row['request_sha']
                or request.get('exclusions') != INSTALL_EXCLUSIONS
                or request['installed'] != _installation_steps(None, request['steps'], historical=True)):
            raise graph.GraphError('retained installation provenance changed')
        raw = row['response'].encode()
        if hashlib.sha256(raw).hexdigest() != row['response_sha']:
            raise graph.GraphError('retained installation review changed')
        response = graph.strict_json(raw)
        _installation_validate_response(response, request, row['request_sha'])
        if response['findings'] or response['in_scope_limitations']:
            return {'state': 'NOT_ADMITTED', 'reason': 'installation review rejected'}
        attempts = request['attempts']
        if not isinstance(attempts, dict) or set(attempts) != set(PLAN):
            raise graph.GraphError('installation check plan changed')
        retained = {item['id']: item for item in runtime.rows(directory)}
        for task in PLAN:
            attempt = retained.get(attempts[task])
            if (attempt is None or attempt['task'] != task or attempt['state'] != 'PASSED'
                    or attempt['exit_code'] != 0 or attempt['binding'] != request['binding']):
                raise graph.GraphError('retained installation check identity changed')
            for name, sha in (('result.json', attempt['report_sha']), ('output.log', attempt['log_sha'])):
                if hashlib.sha256(runtime.artifact(directory, attempt, name).read_bytes()).hexdigest() != sha:
                    raise graph.GraphError('retained installation check artifact changed')
        with runtime.connect(directory) as db:
            if _installation_row(db) != row:
                raise graph.GraphError('installation history changed during replay')
        return {'state': 'ACCEPTED_INSTALLATION_HISTORY', 'request_id': row['id'],
                'request_sha256': row['request_sha'], 'review_sha256': row['response_sha'],
                'binding': request['binding'], 'attempts': attempts,
                'members': ['GRAPH-EXECUTION', 'GRAPH-INTEGRATION', 'GRAPH-TOOL-PARITY'],
                'authority': 'historical installation provenance; current checks are separate'}
    except (ValueError, OSError, KeyError, TypeError) as error:
        return {'state': 'NOT_ADMITTED', 'reason': str(error)}


def record_installation(directory, identifier, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError('installation review must be directly in private evidence')
    raw = path.read_bytes()
    if len(raw) > 256 * 1024 or hashlib.sha256(raw).hexdigest() != review_sha:
        raise graph.GraphError('installation review size/hash mismatch')
    response = graph.strict_json(raw)
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        row = _installation_row(db)
        if row is None or row['id'] != identifier or row['request_sha'] != request_sha or row['response'] is not None:
            raise graph.GraphError('installation request replaced or already answered')
        request = graph.strict_json(row['request'])
        _installation_validate_response(response, request, request_sha)
        state = installation_observe(directory)
        if state['state'] != 'REVIEW_PENDING' or state['request_id'] != identifier:
            raise graph.GraphError('installation source/check history changed before review')
        db.execute('UPDATE graph_setup_installations SET response=?,response_sha=? WHERE id=? AND response IS NULL',
                   (raw.decode(), review_sha, identifier))
    return installation_observe(directory)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['worker'])
    parser.add_argument('--evidence-dir', type=Path, required=True)
    parser.add_argument('--execution-id', required=True)
    parser.add_argument('--dispatch', required=True)
    parser.add_argument('--lease-fds', required=True)
    args = parser.parse_args(argv)
    worker(args.evidence_dir, identifier(args.execution_id), identifier(args.dispatch),
           tuple(int(value) for value in args.lease_fds.split(',')))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
