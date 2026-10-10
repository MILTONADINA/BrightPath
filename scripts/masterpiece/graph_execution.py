"""Exact engineering publication and joined checks; never task/sweep authority."""
from __future__ import annotations

import argparse
import base64
from contextlib import ExitStack, contextmanager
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
    'OBSERVATION_FAILED': {'error', 'conformance'},
    'SOURCE_REPLAY': {'execution', 'origin_dispatch', 'prior_head', 'program_sha256',
                      'workspace_sha256', 'observation', 'stdout_sha256', 'stderr_sha256'},
    'EXIT': {'dispatch', 'exit_code', 'log_sha', 'quiescent'},
    'SEALED': {'dispatch', 'log'},
    'RECONCILED': {'groups', 'reason'},
    'CHECK_PLAN': {'source', 'epoch', 'closure_sha'},
    'CHECK_RESERVED': {'attempt', 'task'},
    'CHECK_REVALIDATED': {'request', 'request_sha', 'review', 'review_sha'},
    'CHECK_SOURCE_REPAIRED': {'request', 'request_sha', 'review', 'review_sha', 'receipt', 'receipt_sha'},
    'CHECK_SOURCE_REPAIR_PENDING': {'request', 'request_sha', 'review', 'review_sha'},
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
    scope, request = _scope_record_from_inventory(scope_inventory(), base)
    if base['checks'] != check_plan(request):
        raise graph.GraphError('execution check plan does not match its closed scope variant')
    changes = request['proposal']['capsule']['changes']
    expected_images = [{'index': index, 'identity': change['after']} for index, change in enumerate(changes)]
    head, seq, events, dispatches = row['base_sha'], 0, [], {}
    plan, revalidation, segment_tasks, segment_start = None, None, set(), 0
    source_repairs, source_pending = [], None
    for event in db.execute('SELECT * FROM graph_execution_events WHERE execution=? ORDER BY seq', (row['id'],)):
        data = graph.strict_json(event['payload'])
        kind = event['kind']
        if (kind not in EVENT_FIELDS or not isinstance(data, dict) or set(data) != EVENT_FIELDS[kind]
                or event['seq'] != seq + 1 or event['previous_sha'] != head
                or event['sha'] != event_digest(row['id'], seq + 1, kind, data, head)):
            raise graph.GraphError('execution event history changed')
        if source_pending is not None and kind != SOURCE_REPAIR_EVENT:
            raise graph.GraphError('pending source repair fences every other execution event')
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
                    or observed['state'] not in {'DIVERGED', 'MATCHES_PROPOSAL', 'MATCHES_REVALIDATED', 'PARTIALLY_APPLIED', 'NOT_APPLIED'}
                    or observed['implementation_authority'] is not False or observed['completion_authority'] is not False
                    or any(not isinstance(observed[field], list) or any(not isinstance(path, str) for path in observed[field])
                           for field in ('violations', 'pending', 'applied', 'dirty_preservation_review_required'))):
                raise graph.GraphError('invalid retained execution observation')
        elif kind in {'OBSERVATION_FAILED', 'SOURCE_REPLAY'}:
            runs = list(dispatches.values())
            run = runs[-1] if runs else None
            if (not request['proposal'].get('ordered_setup') or run is None or not run['open']
                    or run['exited'] or run['intent'] is not None or run['published'] != len(changes)):
                raise graph.GraphError('fresh replay requires this complete ordered dispatch')
            if kind == 'OBSERVATION_FAILED':
                if (not events or events[-1]['kind'] != 'PUBLISHED'
                        or not isinstance(data['error'], str) or not data['error']
                        or data['conformance'] != workspace.compare(request['proposal']['baseline'],
                            request['proposal']['capsule'], _ordered_expected_publication(request['proposal']))):
                    raise graph.GraphError('invalid failed original source observation')
            else:
                if (not events or events[-1]['kind'] not in {'OBSERVED', 'OBSERVATION_FAILED'}
                        or data['execution'] != row['id'] or data['origin_dispatch'] != run['id']
                        or data['prior_head'] != head
                        or any(not digest_value(data[field]) for field in ('program_sha256',
                            'workspace_sha256', 'stdout_sha256', 'stderr_sha256'))):
                    raise graph.GraphError('fresh replay identity/history changed')
                _published_observation(data['observation'])
                expected = _ordered_expected_publication(request['proposal'])
                conformance = workspace.compare(request['proposal']['baseline'],
                                                request['proposal']['capsule'], expected)
                program = expected['files'].get('scripts/masterpiece/graph_execution.py')
                if (data['observation']['conformance'] != conformance
                        or not isinstance(program, dict) or program.get('kind') != 'file'
                        or data['program_sha256'] != program.get('sha256')):
                    raise graph.GraphError('fresh replay differs from retained accepted after-images')
        elif kind == 'CHECK_PLAN':
            if (plan is not None or any(not digest_value(value) for value in data.values())
                    or not dispatches or any(run['open'] or not run['sealed'] for run in dispatches.values())):
                raise graph.GraphError('invalid joined check plan')
            plan = data
        elif kind == 'CHECK_REVALIDATED':
            if revalidation is not None or plan is None or any(run['open'] or not run['sealed'] for run in dispatches.values()):
                raise graph.GraphError('revalidation requires one sealed original check plan')
            revalidation = revalidation_envelope(data, base, scope, request, plan, head)
            plan = revalidation['request']['plan']
            segment_tasks = set()
            segment_start = sum(e['kind'] == 'CHECK_RESERVED' for e in events)
        elif kind == 'CHECK_SOURCE_REPAIR_PENDING':
            if (revalidation is None or revalidation.get('kind') != SOURCE_REPAIR_KIND
                    or any(run['open'] or not run['sealed'] for run in dispatches.values())):
                raise graph.GraphError('subsequent source repair requires a sealed prior repair')
            prior_checks = [e['data'] for e in events if e['kind'] == 'CHECK_RESERVED'][segment_start:]
            source_pending = _source_repair_pending_envelope(data, base, scope, plan, head, seq,
                db, prior_checks, revalidation)
        elif kind == 'CHECK_SOURCE_REPAIRED':
            if (plan is None or any(run['open'] or not run['sealed'] for run in dispatches.values())
                    or revalidation is not None and source_pending is None):
                raise graph.GraphError('source repair requires one sealed original failed check plan or reviewed pending continuation')
            prior_checks = [e['data'] for e in events if e['kind'] == 'CHECK_RESERVED'][segment_start:]
            revalidation = source_repair_envelope(data, base, scope, request, plan, head, db, prior_checks,
                previous=revalidation, pending=source_pending)
            source_repairs.append(revalidation)
            source_pending = None
            plan = revalidation['request']['plan']
            segment_tasks = set()
            segment_start = sum(e['kind'] == 'CHECK_RESERVED' for e in events)
        elif kind == 'CHECK_RESERVED':
            attempt = db.execute('SELECT * FROM attempts WHERE id=?', (identifier(data['attempt']),)).fetchone()
            if (plan is None or data['task'] not in base['checks'] or attempt is None
                    or (attempt['task'], attempt['binding']) != (data['task'], plan['source'])
                    or attempt_epoch(data['attempt']) != plan['epoch']
                    or any(prerequisite not in segment_tasks
                           for prerequisite in base['checks'][:base['checks'].index(data['task'])])):
                raise graph.GraphError('invalid joined check identity/plan/attempt')
            segment_tasks.add(data['task'])
        events.append({'kind': kind, 'data': data})
        head, seq = event['sha'], event['seq']
    links = [dict(item) for item in db.execute('SELECT attempt,task FROM graph_execution_checks WHERE execution=? ORDER BY rowid', (row['id'],))]
    expected = [item['data'] for item in events if item['kind'] == 'CHECK_RESERVED']
    if links != expected:
        raise graph.GraphError('joined check link/history changed')
    return {'base': base, 'head': head, 'seq': seq, 'events': events,
            'dispatches': list(dispatches.values()), 'checks': links,
            'current_checks': links[segment_start:], 'check_plan': plan, 'revalidation': revalidation,
            'source_repairs': source_repairs, 'source_repair_pending': source_pending}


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
    _correction_idle(directory)
    with runtime.connect(directory) as db:
        return [{'execution': item['base']['id'], 'group': run['group']}
                for item in records(db) for run in item['dispatches']
                if runtime.group_alive(run['group'])]



def _native_publication_descriptors(directory, descriptors):
    """Validate the supplied inherited descriptor, never open or unlock a substitute."""
    if (not descriptors or descriptors != tuple(runtime.INHERITED_LEASES)
            or any(type(fd) is not int or fd < 0 for fd in descriptors)
            or len(set(descriptors)) != len(descriptors)):
        raise graph.GraphError('native publication inherited lease identity changed')
    try:
        values = [os.fstat(fd) for fd in descriptors]
        own = runtime.checked_file(directory, 'execution.lock').lstat()
        if (any(not stat.S_ISREG(value.st_mode) or value.st_uid != os.getuid()
                or value.st_nlink != 1 for value in values)
                or (values[-1].st_dev, values[-1].st_ino) != (own.st_dev, own.st_ino)):
            raise graph.GraphError('native publication lacks its inherited execution lease')
        # Normal dispatch retains the parent-held open-file description. Reassert
        # its lock, never LOCK_UN; this is not proof it was continuously locked.
        runtime.fcntl.flock(descriptors[-1], runtime.fcntl.LOCK_EX | runtime.fcntl.LOCK_NB)
    except OSError:
        raise graph.GraphError('native publication inherited lease custody changed') from None
    return tuple((value.st_dev, value.st_ino, value.st_mode, value.st_uid, value.st_nlink)
                 for value in values)


def _native_publication_process(directory, proof):
    if (str(directory) != proof['directory'] or os.getpid() != proof['pid']
            or os.getpgrp() != proof['pid'] or proof['pid'] <= 1
            or _native_publication_descriptors(directory, proof['descriptors']) != proof['leases']):
        raise graph.GraphError('native publication process or lease changed')


def _native_publication_current(directory, proof):
    _native_publication_process(directory, proof)
    with runtime.connect(directory) as db:
        if not db.in_transaction:
            db.execute('BEGIN')
        record = get(db, proof['execution'])
        if record is None or graph.digest(record) != proof['record_sha256']:
            raise graph.GraphError('native publication dispatch history changed')
        base = record['base']
        owned(db, base, base['owner'], base['handoff'], base['seq'])
        row, request = scope_record(db, base)
        runs = [run for run in record['dispatches'] if run['id'] == proof['dispatch']]
        if (len(runs) != 1 or runs[0] != {'id': proof['dispatch'], 'group': proof['pid'],
                'open': True, 'staged': False, 'intent': None, 'published': 0,
                'exited': False, 'sealed': False}
                or row['closure'] is not None or scopes.witness(db) != request['authority_witness']
                or 'task_start' not in request['proposal']
                or graph.digest(request['proposal']) != proof['proposal_sha256']):
            raise graph.GraphError('native publication is not its exact unstaged accepted scope')


@contextmanager
def _native_publication_selection(directory, record, request, dispatch, descriptors):
    """Only this authenticated prepublication worker may ignore its own liveness."""
    directory = runtime.safe_directory(directory)
    if runtime._NATIVE_PUBLICATION_SELECTION.get() is not None:
        raise graph.GraphError('native publication selection cannot be nested')
    proof = {'directory': str(directory), 'execution': record['base']['id'],
        'dispatch': dispatch, 'pid': os.getpid(), 'descriptors': tuple(descriptors),
        'leases': _native_publication_descriptors(directory, tuple(descriptors)),
        'record_sha256': graph.digest(record), 'proposal_sha256': graph.digest(request['proposal'])}
    _native_publication_current(directory, proof)
    token = runtime._NATIVE_PUBLICATION_SELECTION.set(proof)
    try:
        yield
        _native_publication_current(directory, proof)
    finally:
        runtime._NATIVE_PUBLICATION_SELECTION.reset(token)


def _selection_live_groups(directory):
    """Read projection only. The common live_groups writer fence stays intact."""
    proof = runtime._NATIVE_PUBLICATION_SELECTION.get()
    if proof is None:
        return live_groups(directory)
    _native_publication_process(directory, proof)
    groups = live_groups(directory)
    own = {'execution': proof['execution'], 'group': proof['pid']}
    if groups.count(own) != 1:
        raise graph.GraphError('native publication lost its exact live dispatch')
    _native_publication_process(directory, proof)
    return [item for item in groups if item != own]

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


def observation(directory, record):
    validate_logs(directory, record)
    with runtime.connect(directory) as db:
        row, request = scope_record(db, record['base'])
        historical = repairs.historical_graph(db, row)
    p = request['proposal']
    current = workspace.snapshot(Path(p['baseline']['root']))
    conformance = workspace.compare(p['baseline'], p['capsule'], current)
    if record.get('revalidation') is not None:
        expected = record['revalidation']['snapshot']
        conformance = {**conformance, 'state': 'MATCHES_REVALIDATED' if current == expected else 'DIVERGED',
                       'violations': [] if current == expected else ['reviewed revalidation workspace changed'],
                       'pending': [], 'applied': [change['path'] for change in p['capsule']['changes']]}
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


def _ordered_expected_publication(proposal):
    baseline = proposal['baseline']
    files = dict(baseline['files'])
    for change in proposal['capsule']['changes']:
        if change['after'] is None:
            raise graph.GraphError('ordered publication does not admit deletion')
        files[change['path']] = change['after']
    # compare() consumes git/files/ignore inputs; dirty_paths is only baseline review input.
    return {**baseline, 'files': files}


# Ordered setup may replace the projector imported by its publication worker.
# The existing owned group/lease covers this read-only child; no second effect.
PUBLISHED_FIELDS = {'execution', 'origin_dispatch', 'prior_head', 'program_sha256',
                    'workspace_sha256', 'observation'}


def _published_observation(value):
    if (not isinstance(value, dict) or set(value) != {'conformance', 'source', 'graph_error'}
            or not digest_value(value['source']) or value['graph_error'] is not None
            or not isinstance(value['conformance'], dict)
            or set(value['conformance']) != {'state', 'violations', 'pending', 'applied',
                'dirty_preservation_review_required', 'implementation_authority', 'completion_authority'}
            or value['conformance']['state'] != 'MATCHES_PROPOSAL'
            or value['conformance']['implementation_authority'] is not False
            or value['conformance']['completion_authority'] is not False
            or any(not isinstance(value['conformance'][field], list)
                   or any(not isinstance(path, str) for path in value['conformance'][field])
                   for field in ('violations', 'pending', 'applied', 'dirty_preservation_review_required'))
            or value['conformance']['violations'] or value['conformance']['pending']):
        raise graph.GraphError('fresh publication source observation is not exact and valid')


def _published_program(root):
    path = Path(__file__).resolve()
    if path != Path(root) / 'scripts/masterpiece/graph_execution.py':
        raise graph.GraphError('fresh observer must use the installed execution program')
    item = workspace.identity(path)
    if item is None or item.get('kind') != 'file':
        raise graph.GraphError('fresh observer program is unavailable')
    return item['sha256']


def _published_context(directory, key, dispatch, expected_head):
    with runtime.connect(directory) as db:
        if not db.in_transaction:
            db.execute('BEGIN')
        record = get(db, key)
        if record is None or record['head'] != expected_head:
            raise graph.GraphError('fresh observer execution head changed')
        row, request = scope_record(db, record['base'])
        run = next((item for item in record['dispatches'] if item['id'] == dispatch), None)
        if (not request['proposal'].get('ordered_setup') or row['closure'] is not None
                or run is None or not run['open'] or run['exited'] or run['intent'] is not None
                or run['published'] != len(request['proposal']['capsule']['changes'])
                or record['events'][-1]['kind'] not in {'OBSERVED', 'OBSERVATION_FAILED'}
                or scopes.witness(db) != request['authority_witness']):
            raise graph.GraphError('fresh observer requires this complete open ordered publication')
        base = record['base']
        owned(db, base, base['owner'], base['handoff'], base['seq'])
        return record, request, run, (_raw_history_fence(db, key), _raw_execution_prefix(db, key))


def observe_published(directory, key, dispatch, lease_fds, expected_head, program_sha):
    directory = runtime.safe_directory(directory)
    if (not lease_fds or sys.stdin.readline() != dispatch + ':' + expected_head + '\n'
            or os.getppid() != os.getpgrp() or os.getpid() == os.getpgrp()):
        raise graph.GraphError('fresh observer lacks its owned worker handshake')
    for descriptor in lease_fds:
        os.fstat(descriptor)
    runtime.INHERITED_LEASES = tuple(lease_fds)
    record, request, run, fence = _published_context(directory, key, dispatch, expected_head)
    if run['group'] != os.getpgrp():
        raise graph.GraphError('fresh observer group is not its original dispatch')
    root = Path(request['proposal']['baseline']['root'])
    if _published_program(root) != program_sha:
        raise graph.GraphError('fresh observer installed program changed')
    before = workspace.snapshot(root)
    value = observation(directory, record)
    _published_observation(value)
    if (workspace.snapshot(root) != before or _published_program(root) != program_sha
            or _published_context(directory, key, dispatch, expected_head)[3] != fence):
        raise graph.GraphError('fresh observer workspace or authority changed')
    return {'execution': key, 'origin_dispatch': dispatch, 'prior_head': expected_head,
            'program_sha256': program_sha, 'workspace_sha256': graph.digest(before), 'observation': value}


def published_observer_command(directory, key, dispatch, descriptors, head, program_sha):
    return [sys.executable, '-I', '-B', str(Path(__file__).resolve()), 'observe-published',
            '--evidence-dir', str(directory), '--execution-id', key, '--dispatch', dispatch,
            '--lease-fds', ','.join(map(str, descriptors)), '--expected-head', head,
            '--program-sha256', program_sha]


def _published_bytes(directory, dispatch, name):
    run = runtime.safe_directory(directory / identifier(dispatch))
    path = runtime.checked_file(run, name)
    identity = workspace.identity(path)
    if identity is None or identity['size'] > 2 * 1024 * 1024:
        raise graph.GraphError('fresh observer output missing or oversized')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        raw = stream.read(2 * 1024 * 1024 + 1)
    if workspace.identity(path) != identity or hashlib.sha256(raw).hexdigest() != identity['sha256']:
        raise graph.GraphError('fresh observer output changed')
    return raw, identity['sha256']


def _run_published_observer(directory, key, dispatch, descriptors, history, root):
    program = _published_program(root)
    head = history.head
    run = runtime.safe_directory(directory / dispatch)
    environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'}
    if 'BRIGHTPATH_GRAPH_NODE_EXECUTABLE' in os.environ:
        environment['BRIGHTPATH_GRAPH_NODE_EXECUTABLE'] = os.environ['BRIGHTPATH_GRAPH_NODE_EXECUTABLE']
    with ExitStack() as stack:
        outputs = [stack.enter_context(os.fdopen(os.open(runtime.checked_file(run, name),
                   os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb'))
                   for name in ('source-replay.json', 'source-replay.stderr')]
        process = subprocess.Popen(published_observer_command(directory, key, dispatch, descriptors, head, program),
            cwd=root, env=environment, stdin=subprocess.PIPE, stdout=outputs[0], stderr=outputs[1],
            pass_fds=descriptors)  # Same original process group; no new session or deadline.
        process.communicate(input=(dispatch + ':' + head + '\n').encode(), timeout=None)
        for output in outputs:
            output.flush()
            os.fsync(output.fileno())
    sync_directory(run)
    raw, out_sha = _published_bytes(directory, dispatch, 'source-replay.json')
    _, err_sha = _published_bytes(directory, dispatch, 'source-replay.stderr')
    if process.returncode != 0:
        raise graph.GraphError('fresh publication source observer failed; diagnostics retained')
    value = graph.strict_json(raw)
    if (not isinstance(value, dict) or set(value) != PUBLISHED_FIELDS
            or value['execution'] != key or value['origin_dispatch'] != dispatch
            or value['prior_head'] != head or value['program_sha256'] != program
            or value['workspace_sha256'] != graph.digest(workspace.snapshot(root))
            or _published_program(root) != program):
        raise graph.GraphError('fresh publication source observer identity changed')
    _published_observation(value['observation'])
    history.event(directory, 'SOURCE_REPLAY', {**value, 'stdout_sha256': out_sha, 'stderr_sha256': err_sha})


def _published_replay(directory, item, *, current=False):
    values = [event['data'] for event in item['events'] if event['kind'] == 'SOURCE_REPLAY']
    if not values:
        raise graph.GraphError('ordered publication lacks a fresh source replay')
    value = values[-1]
    dispatch = value['origin_dispatch']
    if not item['dispatches'] or item['dispatches'][-1]['id'] != dispatch:
        raise graph.GraphError('fresh source replay is not the terminal dispatch')
    raw, out_sha = _published_bytes(directory, dispatch, 'source-replay.json')
    _, err_sha = _published_bytes(directory, dispatch, 'source-replay.stderr')
    expected = {key: value[key] for key in PUBLISHED_FIELDS}
    if (graph.strict_json(raw) != expected or out_sha != value['stdout_sha256']
            or err_sha != value['stderr_sha256']):
        raise graph.GraphError('retained fresh source replay bytes changed')
    _published_observation(value['observation'])
    if current:
        with runtime.connect(directory) as db:
            _, request = scope_record(db, item['base'])
        root = Path(request['proposal']['baseline']['root'])
        if (graph.digest(workspace.snapshot(root)) != value['workspace_sha256']
                or _published_program(root) != value['program_sha256']):
            raise graph.GraphError('workspace changed after fresh publication source replay')
    return value['observation']


def _published_result(directory, key):
    with runtime.connect(directory) as db:
        item = get(db, key)
    validate_logs(directory, item, terminal=True)
    exits = [event['data'] for event in item['events'] if event['kind'] == 'EXIT']
    if (not exits or exits[-1]['exit_code'] != 0 or not exits[-1]['quiescent']
            or any(run['open'] or not run['sealed'] or runtime.group_alive(run['group']) for run in item['dispatches'])):
        raise graph.GraphError('fresh replay cannot waive an adverse or unsealed publication')
    value = _published_replay(directory, item, current=True)
    with runtime.connect(directory) as db:
        if get(db, key) != item:
            raise graph.GraphError('execution changed after fresh source replay')
    return {'executions': [{'id': key, 'scope': item['base']['scope'], 'node': item['base']['task'],
        'head': item['head'], 'live_groups': [], 'checks': item['checks'],
        'state': value['conformance']['state'], **value,
        'implementation_authority': False, 'completion_authority': False}], 'sweep_authority': False}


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
    ordered_worker_guard(directory, request, current=True)
    p, root = request['proposal'], Path(request['proposal']['baseline']['root'])
    if workspace.snapshot(root) != p['baseline'] or scopes.source_binding(request) != base['source']:
        raise graph.GraphError('publication baseline/source changed')
    if 'task_start' in request['proposal']:
        from scripts.masterpiece import graph_admission
        with _native_publication_selection(directory, record, request, dispatch, lease_fds):
            graph_admission.proposal_task_start(directory, request['proposal'], current=True)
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
    ordered_worker_guard(directory, request, current=True)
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
        ordered_worker_guard(directory, request, current=index == 0)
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
    ordered = bool(request['proposal'].get('ordered_setup'))
    try:
        value = observation(directory, record)
    except (OSError, ValueError, KeyError, TypeError) as error:
        if not ordered:
            raise
        current = workspace.snapshot(root)
        conformance = workspace.compare(p['baseline'], p['capsule'], current)
        if conformance['state'] != 'MATCHES_PROPOSAL':
            raise graph.GraphError('failed original observation also has divergent publication') from error
        dispatch_history.event(directory, 'OBSERVATION_FAILED',
            {'error': str(error) or type(error).__name__, 'conformance': conformance})
    else:
        dispatch_history.event(directory, 'OBSERVED', value)
        if value['conformance']['state'] != 'MATCHES_PROPOSAL':
            raise graph.GraphError('publication did not preserve the exact capsule/outside inventory')
    point('after_observation')
    if ordered:
        _run_published_observer(directory, key, dispatch, lease_fds, dispatch_history, root)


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
        ordered_worker_guard(directory, request, current=True)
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
        return _published_result(directory, base['id']) if request['proposal'].get('ordered_setup') else observe(directory, base['id'])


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


# Finite trust-root exception: this is not general metadata normalization.
REVALIDATION_PATHS = frozenset({
    'scripts/masterpiece/graph_execution.py', 'scripts/masterpiece/engineering_graph.py',
    'scripts/masterpiece/engineering_graph_runtime.py', 'scripts/masterpiece/graph_completion.py',
    'scripts/masterpiece/test_graph_execution.py', 'docs/architecture/ENGINEERING_GRAPH.md',
    'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md',
})
REVALIDATION_LIMITATION = 'ORIGINAL_RAW_INDEX_UNAVAILABLE; CURRENT_AUTHORITY_EXPLICITLY_ACCEPTED'
REVALIDATION_EXCLUSIONS = ['ordinary-scope-authority', 'metadata-equivalence', 'task-completion',
                           'product-approval', 'production-release', 'sweep-authority']
REVALIDATION_MAX = 16 * 1024 * 1024


def revalidation_envelope(data, base, scope, scope_request, prior, head):
    """Historical proof only: no current graph, completion, or authority recursion."""
    if (set(data) != EVENT_FIELDS['CHECK_REVALIDATED'] or
            any(not isinstance(data[key], str) or len(data[key].encode()) > REVALIDATION_MAX
                or hashlib.sha256(data[key].encode()).hexdigest() != data[key + '_sha']
                for key in ('request', 'review'))):
        raise graph.GraphError('revalidation raw request/review digest changed')
    request, review = graph.strict_json(data['request']), graph.strict_json(data['review'])
    fields = {'kind', 'id', 'origin', 'reviewer', 'operator_authority', 'limitation', 'git',
              'metadata_bytes', 'index_view_sha256', 'metadata_evidence', 'before_dirty_paths',
              'changes', 'dirty_paths', 'snapshot_sha256', 'plan', 'cases', 'exclusions'}
    if not isinstance(request, dict) or set(request) != fields or request['kind'] != 'GRAPH_METADATA_REVALIDATION_V1':
        raise graph.GraphError('invalid finite metadata revalidation request')
    identifier(request['id'])
    handoffs.owner_name(request['reviewer'])
    handoffs.text(request['operator_authority'], 'explicit operator installation authority')
    p = scope_request['proposal']
    expected_origin = {'execution': base['id'], 'scope': base['scope'], 'request_sha': scope['request_sha'],
        'review_sha': scope['response_sha'], 'closure_sha': scope['closure_sha'], 'execution_head': head,
        'handoff': base['handoff'], 'owner': base['owner'], 'seq': base['seq'], 'head': base['head'], 'plan': prior}
    closure = graph.strict_json(scope['closure']) if scope['closure'] is not None else None
    if (base['task'] != 'GRAPH-AGENT-LAUNCH' or base['purpose'] != 'IMPLEMENTATION'
            or base['checks'] != list(PLAN) or p.get('kind') != 'ENGINEERING_PROPOSAL_ONLY'
            or 'repair' in scope_request or 'recovery' in scope_request
            or not closure or closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL'
            or request['origin'] != expected_origin or request['reviewer'] == base['owner']
            or request['limitation'] != REVALIDATION_LIMITATION or request['exclusions'] != REVALIDATION_EXCLUSIONS):
        raise graph.GraphError('revalidation origin, independent authority or finite scope changed')
    plan = request['plan']
    if (not isinstance(plan, dict) or set(plan) != {'source', 'epoch', 'closure_sha'}
            or any(not digest_value(value) for value in plan.values())
            or plan['source'] == prior['source'] or plan['epoch'] != prior['epoch']
            or plan['closure_sha'] != prior['closure_sha'] or prior['closure_sha'] != scope['closure_sha']):
        raise graph.GraphError('revalidation requires fresh source and unchanged inverse epoch/closure')
    cases = request['cases']
    if (not isinstance(cases, dict) or set(cases) != set(PLAN)
            or any(not isinstance(ids, list) or not ids or len(ids) > 10000
                   or any(not isinstance(case, str) or not case.startswith('scripts.masterpiece.') for case in ids)
                   or ids != sorted(set(ids)) for ids in cases.values())):
        raise graph.GraphError('revalidation requires exact bounded historical case inventories')
    baseline, metadata = p['baseline'], request['git']
    old = baseline['git']
    if (not isinstance(metadata, dict) or set(metadata) != set(old)
            or not isinstance(metadata.get('inputs'), dict) or set(metadata['inputs']) != set(old['inputs'])
            or any(metadata[key] != old[key] for key in old if key != 'inputs')
            or any(metadata['inputs'][key] != old['inputs'][key] for key in old['inputs'] if key not in {'index', 'exclude'})
            or metadata['inputs']['index'] == old['inputs']['index']
            or not isinstance(request['metadata_bytes'], dict) or set(request['metadata_bytes']) != {'index', 'exclude'}
            or not digest_value(request['index_view_sha256'])):
        raise graph.GraphError('revalidation may accept only the exact reviewed index/exclude transition')
    for key in ('index', 'exclude'):
        encoded = request['metadata_bytes'][key]
        if not isinstance(encoded, str) or len(encoded) > 6 * 1024 * 1024:
            raise graph.GraphError('metadata backup exceeds finite regular-file bound')
        raw = base64.b64decode(encoded, validate=True)
        identity = old['inputs'][key]
        if (identity is None or identity['kind'] != 'file' or len(raw) > 4 * 1024 * 1024
                or metadata['inputs'][key] != {**identity, 'size': len(raw),
                    'sha256': hashlib.sha256(raw).hexdigest(),
                    'git_blob': hashlib.new(old['object_format'], f'blob {len(raw)}\0'.encode() + raw).hexdigest()}):
            raise graph.GraphError('current raw metadata backup identity changed')
        if key == 'exclude':
            suffix = b'.claude/worktrees/\n'
            prefix = raw[:-len(suffix)] if raw.endswith(suffix) else None
            if (prefix is None or len(prefix) != identity['size']
                    or hashlib.sha256(prefix).hexdigest() != identity['sha256']
                    or not any(rule in prefix.splitlines() for rule in (suffix.strip(), b'**/' + suffix.strip()))):
                raise graph.GraphError('only the documented redundant exclude suffix is admissible')
    files = dict(baseline['files'])
    for change in p['capsule']['changes']:
        files[change['path']] = change['after']
        if change['after'] is None:
            # snapshot retains a tracked deletion as None, but an untracked absent
            # target is not part of the inventory. Original capsule still binds it.
            if change['before'] is None:
                files.pop(change['path'], None)
    original_after = {**baseline, 'files': files}
    if workspace.compare(baseline, p['capsule'], original_after)['state'] != 'MATCHES_PROPOSAL':
        raise graph.GraphError('original reviewed after-image proof changed')
    metadata_evidence = request['metadata_evidence']
    before_dirty = request['before_dirty_paths']
    if (not isinstance(before_dirty, list) or any(not isinstance(path, str) for path in before_dirty)
            or before_dirty != sorted(set(before_dirty)) or not set(before_dirty) <= files.keys()
            or not isinstance(metadata_evidence, dict) or set(metadata_evidence) != {'report_sha256', 'workspace_sha256'}
            or any(not digest_value(value) for value in metadata_evidence.values())
            or graph.digest({**original_after, 'git': metadata, 'dirty_paths': before_dirty}) != metadata_evidence['workspace_sha256']):
        raise graph.GraphError('independent pre-install metadata observation changed')
    changes = request['changes']
    if (not isinstance(changes, list) or len(changes) != len(REVALIDATION_PATHS)
            or any(not isinstance(change, dict) or set(change) !=
                {'path', 'before', 'after', 'before_base64', 'after_base64'} for change in changes)
            or {change['path'] for change in changes} != REVALIDATION_PATHS):
        raise graph.GraphError('revalidation installation requires the exact finite recovery patch')
    for change in changes:
        name, before = change['path'], change['before']
        if before != files.get(name) or before is None or before.get('kind') != 'file':
            raise graph.GraphError('revalidation patch replaced an unreviewed before image')
        for field in ('before', 'after'):
            encoded = change[field + '_base64']
            if not isinstance(encoded, str) or len(encoded) > 3 * 1024 * 1024:
                raise graph.GraphError('revalidation source image exceeds bound')
            raw = base64.b64decode(encoded, validate=True)
            if workspace.after_identity(raw, before, old['object_format']) != change[field]:
                raise graph.GraphError('revalidation source image identity changed')
        if change['after'] == before:
            raise graph.GraphError('revalidation patch contains a no-op')
        files[name] = change['after']
    dirty = request['dirty_paths']
    if (not isinstance(dirty, list) or any(not isinstance(path, str) for path in dirty)
            or dirty != sorted(set(dirty)) or not set(dirty) <= files.keys()):
        raise graph.GraphError('invalid final revalidation dirty inventory')
    expected = {**baseline, 'files': files, 'git': metadata, 'dirty_paths': dirty}
    if graph.digest(expected) != request['snapshot_sha256']:
        raise graph.GraphError('revalidation final workspace digest changed')
    response_fields = {'request_id', 'request_sha256', 'reviewer', 'operator_authority', 'decision',
        'metadata_assessment', 'metadata_evidence_sha256', 'acknowledged_limitation', 'changes', 'findings', 'limitations', 'exclusions'}
    if (not isinstance(review, dict) or set(review) != response_fields
            or review['request_id'] != request['id'] or review['request_sha256'] != data['request_sha']
            or review['reviewer'] != request['reviewer'] or review['operator_authority'] != request['operator_authority']
            or review['decision'] != 'ACCEPT' or review['metadata_evidence_sha256'] != metadata_evidence['report_sha256']
            or review['acknowledged_limitation'] != REVALIDATION_LIMITATION
            or review['findings'] != [] or review['limitations'] != [] or review['exclusions'] != REVALIDATION_EXCLUSIONS
            or not isinstance(review['changes'], list) or len(review['changes']) != len(changes)):
        raise graph.GraphError('revalidation lacks exact separate accepted review')
    handoffs.text(review['metadata_assessment'], 'current index flags/visibility and missing-original assessment')
    for assessment, change in zip(review['changes'], changes):
        if (not isinstance(assessment, dict) or set(assessment) != {'path', 'before', 'after', 'preservation'}
                or any(assessment[key] != change[key] for key in ('path', 'before', 'after'))):
            raise graph.GraphError('revalidation review omitted an exact installation image')
        handoffs.text(assessment['preservation'], 'independent dirty preservation assessment')
    return {'request': request, 'request_sha': data['request_sha'], 'review_sha': data['review_sha'], 'snapshot': expected}


def _revalidation_current(directory, item):
    proof = item['revalidation']
    if proof is not None and proof.get('kind') == SOURCE_REPAIR_KIND:
        return _source_repair_current(directory, item)
    if proof is None:
        raise graph.GraphError('execution has no reviewed metadata transition')
    expected = proof['snapshot']
    if proof['request']['cases'] != {task: runtime.collect(runtime.TASKS[task]['check'])[1] for task in PLAN}:
        raise graph.GraphError('revalidation case inventory differs from installed source')
    current = workspace.snapshot(Path(expected['root']))
    if (current != expected or hashlib.sha256(workspace.git(Path(expected['root']), 'ls-files', '-v', '-z')).hexdigest()
            != proof['request']['index_view_sha256'] or runtime.binding(graph.build()) != proof['request']['plan']['source']):
        raise graph.GraphError('reviewed metadata transition, full workspace or final source changed')
    if workspace.snapshot(Path(expected['root'])) != current:
        raise graph.GraphError('revalidation workspace changed during terminal replay')


def record_revalidation(directory, owner, handoff, seq, key, path, request_sha, review_sha):
    """Record one explicitly authorized installed patch; never apply it or edit Git."""
    directory = runtime.safe_directory(directory)
    if path is None or path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError('revalidation envelope must be a regular private evidence file')
    from scripts.masterpiece import control_plane as canonical
    with canonical.RetainedFileCapture(path, 'independent metadata revalidation envelope') as capture:
        info = os.fstat(capture.file_descriptor)
        if info.st_uid != os.getuid() or info.st_nlink != 1 or stat.S_IMODE(info.st_mode) & 0o077:
            raise graph.GraphError('revalidation envelope must be private and singly owned')
        if len(capture.bytes) > REVALIDATION_MAX:
            raise graph.GraphError('revalidation envelope exceeds bound')
        data = graph.strict_json(capture.bytes)
        if not isinstance(data, dict) or data.get('request_sha') != request_sha or data.get('review_sha') != review_sha:
            raise graph.GraphError('independently pinned revalidation request/review required')
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return _record_revalidation(directory, owner, handoff, seq, key, data, capture)


def _record_revalidation(directory, owner, handoff, seq, key, data, capture):
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            item = get(db, key)
            if item is None:
                raise graph.GraphError('unknown revalidation execution')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
            scope, request = scope_record(db, item['base'])
            related = [row for row in scopes.rows(db) if graph.strict_json(row['request'])['proposal']['handoff'] == handoff]
            if related[-1]['id'] != scope['id'] or repairs.recovery_epoch(db) != item['base']['epoch']:
                raise graph.GraphError('revalidation origin is no longer the latest exact authority')
            control = scopes.witness(db)
        validate_logs(directory, item, terminal=True)
        if item['revalidation'] is not None:
            prior = [event['data'] for event in item['events'] if event['kind'] == 'CHECK_REVALIDATED']
            if prior != [data]:
                raise graph.GraphError('a different revalidation is already retained')
            _revalidation_current(directory, item)
            capture.assert_unchanged(allow_parent_metadata_changes=True)
            return {'state': 'CHECK_REVALIDATED', 'execution': key, 'reused': True, 'completion_authority': False}
        if item['check_plan'] is None:
            raise graph.GraphError('revalidation requires the original joined check plan')
        proof = revalidation_envelope(data, item['base'], scope, request, item['check_plan'], item['head'])
        observed = {**item, 'revalidation': proof}
        _revalidation_current(directory, observed)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if get(db, key) != item or scopes.witness(db) != control:
                raise graph.GraphError('execution/check authority changed during revalidation')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
            handoffs.assert_no_processes(directory)
            _revalidation_current(directory, observed)
            capture.assert_unchanged(allow_parent_metadata_changes=True)
            append(db, key, 'CHECK_REVALIDATED', data)
            get(db, key)  # Validate the actual new segment before committing it.
            capture.assert_unchanged(allow_parent_metadata_changes=True)
        return {'state': 'CHECK_REVALIDATED', 'execution': key, 'reused': False,
                'checks_required': list(PLAN), 'implementation_authority': False, 'completion_authority': False}


def terminal_revalidation(directory, join, attempt):
    """Before persisting a successful recovered check, fence the entire workspace."""
    with runtime.connect(directory) as db:
        if not _has_revalidation(db):
            return
        item = get(db, join['id'])
    if item is None:
        raise graph.GraphError('joined execution disappeared before admission')
    if item['revalidation'] is None:
        return
    current, plan = check_context(directory, join['id'], join['owner'], join['handoff'], join['seq'])
    if (plan != join['plan'] or {'attempt': attempt['id'], 'task': attempt['task']} not in current['current_checks']):
        raise graph.GraphError('revalidated check segment changed before admission')
    _revalidation_current(directory, current)


def _has_revalidation(db):
    if db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_execution_events'").fetchone() is None:
        return False
    return db.execute("SELECT 1 FROM graph_execution_events WHERE kind IN ('CHECK_REVALIDATED','CHECK_SOURCE_REPAIRED') LIMIT 1").fetchone() is not None


def revalidation_history(db):
    """Immutable lineage only; it cannot supply a check or current completion."""
    if not _has_revalidation(db):
        return {}
    return {item['base']['scope']: {'request_sha256': item['revalidation']['request_sha'],
            'review_sha256': item['revalidation']['review_sha'],
            'source_binding': item['revalidation']['request']['plan']['source']}
            for item in records(db) if item['revalidation'] is not None}


def revalidation_completion(directory, binding, attempts):
    """Current or later source cannot conceal this incident's incomplete joined pair."""
    from scripts.masterpiece import control_plane as canonical
    with runtime.connect(directory) as db:
        if not _has_revalidation(db):
            return
        retained = records(db)
        attempt_rows = {row['id']: dict(row) for row in db.execute('SELECT * FROM attempts')}
    for item in retained:
        if item['revalidation'] is None:
            continue
        if item.get('source_repair_pending') is not None:
            raise graph.GraphError('pending source repair cannot supply completion')
        request = item['revalidation']['request']
        linked = {link['task']: link['attempt'] for link in item['current_checks']}
        if set(linked) != set(PLAN):
            raise graph.GraphError('revalidated completion requires its current segment joined checks')
        with ExitStack() as stack:
            captures = []
            for task in PLAN:
                attempt = attempt_rows[linked[task]]
                if (attempt['state'] != 'PASSED' or attempt['exit_code'] != 0
                        or attempt['binding'] != request['plan']['source'] or runtime.group_alive(attempt['process_group'])
                        or any(not digest_value(attempt[field]) for field in ('report_sha', 'log_sha'))):
                    raise graph.GraphError('revalidated historical joined attempt is not durably successful')
                report = stack.enter_context(canonical.RetainedFileCapture(runtime.artifact(directory, attempt, 'result.json'),
                    'historical revalidated report', attempt['report_sha']))
                log = stack.enter_context(canonical.RetainedFileCapture(runtime.artifact(directory, attempt, 'output.log'),
                    'historical revalidated log', attempt['log_sha']))
                captures.extend((report, log))
                if (len(report.bytes) > REVALIDATION_MAX or len(log.bytes) > REVALIDATION_MAX
                        or not runtime.report_valid(graph.strict_json(report.bytes), attempt, request['cases'][task])):
                    raise graph.GraphError('revalidated historical report fails its bound case inventory')
            if request['plan']['source'] == binding:
                if linked != {task: attempts.get(task) for task in PLAN}:
                    raise graph.GraphError('standalone receipts cannot replace revalidated joined checks')
                _revalidation_current(directory, item)
            with runtime.connect(directory) as db:
                if (get(db, item['base']['id']) != item or any(
                        dict(db.execute('SELECT * FROM attempts WHERE id=?', (key,)).fetchone()) != attempt_rows[key]
                        for key in linked.values())):
                    raise graph.GraphError('revalidation history changed during completion')
            for capture in captures:
                capture.assert_unchanged(allow_parent_metadata_changes=True)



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
        if item.get('source_repair_pending') is not None:
            raise graph.GraphError('RECONCILE_ORDERED_SOURCE_REPAIR: pending reviewed publication')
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
    if value['conformance']['state'] not in {'MATCHES_PROPOSAL', 'MATCHES_REVALIDATED'} or value['graph_error'] is not None:
        raise graph.GraphError('joined verification requires exact current after-images and valid graph')
    if policy.product_request(request):
        from scripts.masterpiece import graph_admission
        graph_admission.replay_product(directory, request, current=False)
    plan = {'source': value['source'], 'epoch': epoch, 'closure_sha': row['closure_sha']}
    prior = item['check_plan']
    if prior is not None and prior != plan:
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
            or observed['conformance']['state'] not in {'MATCHES_PROPOSAL', 'MATCHES_REVALIDATED'}):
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
        linked = {link['task']: attempts.get(link['attempt']) for link in item['current_checks']}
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
                'linked_attempts': [link['attempt'] for link in item['current_checks']]}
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
        latest = {link['task']: attempts.get(link['attempt']) for link in current['current_checks']}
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


# Fixed afterimage materialization in an independently reviewed isolated scope.
# These records never masquerade as a canonical graph scope or an AI-worker run.
RESERVATION_WORKER_SCHEMA = {
    'graph_reservation_workers': 'CREATE TABLE graph_reservation_workers (reservation TEXT PRIMARY KEY, plan TEXT NOT NULL, plan_sha TEXT NOT NULL)',
    'graph_reservation_worker_events': 'CREATE TABLE graph_reservation_worker_events (reservation TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, previous_sha TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(reservation,seq))',
}


def _reservation_workers(db):
    from scripts.masterpiece import graph_reservations as reservations
    definitions = dict(db.execute("SELECT name,sql FROM sqlite_master WHERE type='table'"))
    names = set(RESERVATION_WORKER_SCHEMA)
    if not names.intersection(definitions):
        return []
    if not names <= definitions.keys() or any(' '.join(definitions[n].split()) != sql
                                              for n, sql in RESERVATION_WORKER_SCHEMA.items()):
        raise graph.GraphError('reservation worker storage is partial or changed')
    claims = {row['id']: row for row in reservations.rows(db)}
    result = []
    for stored in db.execute('SELECT * FROM graph_reservation_workers ORDER BY rowid'):
        plan = graph.strict_json(stored['plan'])
        claim = claims.get(stored['reservation'])
        fields = {'reservation_id', 'request_sha256', 'review_sha256', 'dispatch', 'capsule', 'worker_sha256', 'controller'}
        if isinstance(plan, dict) and 'task_start' in plan:
            fields.add('task_start')
            from scripts.masterpiece import graph_admission
            start = plan['task_start']
            if isinstance(start, dict) and start.get('kind') == graph_admission.NATIVE_REF_KIND:
                graph_admission.native_reference(start)
            elif (not isinstance(start, dict) or set(start) != {'kind', 'reservation_id', 'request_sha256', 'candidate_sha256'}
                    or start.get('kind') != 'GE_MANAGED_CANDIDATE_AUTHORIZATION_V1'
                    or start['reservation_id'] != stored['reservation']
                    or start['request_sha256'] != plan['request_sha256'] or not digest_value(start['candidate_sha256'])):
                raise graph.GraphError('materializer task-start reference is invalid')
        if (not isinstance(plan, dict) or set(plan) != fields or claim is None
                or plan['reservation_id'] != identifier(stored['reservation'])
                or plan['request_sha256'] != claim['request_sha']
                or claim['response'] is None or claim['response']['response']['decision'] != 'ACCEPT'
                or plan['review_sha256'] != claim['response']['response_sha256']
                or graph.digest(plan) != stored['plan_sha'] or not digest_value(plan['worker_sha256'])):
            raise graph.GraphError('reservation worker lost its exact accepted scope')
        identifier(plan['dispatch'])
        _reservation_process_identity(plan['controller'])
        baseline = claim['request_value']['workspace_baseline']
        capsule = plan['capsule']
        # Historical rows validate retained bytes, never a disposed/reused clone.
        reservations.validate_capsule(capsule, claim['request_value'])
        events, head, group, published, intent, result_sha, terminal = [], stored['plan_sha'], None, 0, None, None, None
        for event in db.execute('SELECT * FROM graph_reservation_worker_events WHERE reservation=? ORDER BY seq', (stored['reservation'],)):
            data, kind = graph.strict_json(event['payload']), event['kind']
            if (not isinstance(data, dict) or event['seq'] != len(events) + 1 or event['previous_sha'] != head
                    or event['sha'] != event_digest(stored['reservation'], event['seq'], kind, data, head)
                    or terminal is not None):
                raise graph.GraphError('reservation worker event history changed')
            if kind == 'GROUP':
                if events or set(data) != {'pid', 'birth'}:
                    raise graph.GraphError('reservation worker group is not its first durable event')
                _reservation_process_identity(data); group = data
            elif kind == 'INTENT':
                if (group is None or set(data) != {'index'} or type(data['index']) is not int
                        or data['index'] != published or intent is not None or result_sha is not None
                        or published >= len(capsule['changes'])):
                    raise graph.GraphError('invalid reservation publication intent')
                intent = published
            elif kind == 'PUBLISHED':
                if set(data) != {'index'} or type(data['index']) is not int or data['index'] != intent or intent is None:
                    raise graph.GraphError('reservation publication lacks its exact intent')
                published += 1; intent = None
            elif kind == 'RESULT':
                if (set(data) != {'workspace_sha256'} or not digest_value(data['workspace_sha256'])
                        or published != len(capsule['changes']) or intent is not None or result_sha is not None):
                    raise graph.GraphError('reservation result lacks completed exact writes')
                result_sha = data['workspace_sha256']
            elif kind == 'EXIT':
                if (set(data) != {'exit_code', 'log_sha256', 'quiescent'} or group is None
                        or type(data['exit_code']) is not int or not digest_value(data['log_sha256'])
                        or data['quiescent'] is not True):
                    raise graph.GraphError('reservation exit lacks actual terminal process evidence')
                terminal = data
            elif kind == 'RECONCILED_UNCHANGED':
                if set(data) != {'owner', 'reason', 'workspace_sha256'} or data['owner'] != claim['request_value']['owner']:
                    raise graph.GraphError('invalid reservation recovery ownership')
                handoffs.text(data['reason'], 'explicit reservation recovery reason')
                if data['workspace_sha256'] != graph.digest(baseline):
                    raise graph.GraphError('recovery cannot discard changed workspace effects')
                terminal = data
            else:
                raise graph.GraphError('unknown reservation worker event')
            events.append(dict(event)); head = event['sha']
        result.append({'reservation': stored['reservation'], 'plan': plan, 'plan_sha': stored['plan_sha'],
            'claim': claim, 'events': events, 'head': head, 'group': group, 'published': published,
            'intent': intent, 'result_sha': result_sha, 'terminal': terminal})
    known = {item['reservation'] for item in result}
    if any(row[0] not in known for row in db.execute('SELECT DISTINCT reservation FROM graph_reservation_worker_events')):
        raise graph.GraphError('orphaned reservation worker events')
    return result


def _reservation_process_identity(value):
    if (not isinstance(value, dict) or set(value) != {'pid', 'birth'}
            or type(value['pid']) is not int or value['pid'] <= 1
            or not isinstance(value['birth'], str) or not value['birth']):
        raise graph.GraphError('reservation process identity requires actual pid and birth')


def reservation_control_snapshot(db):
    return [(r['reservation'], r['plan_sha'], r['head']) for r in _reservation_workers(db)]


def _reservation_alive(item):
    group = item['group']
    controller = item['plan']['controller']
    return (group is not None and runtime.group_alive(group['pid'])
            or runtime.process_birth(controller['pid']) == controller['birth'])


def reservation_fences(directory):
    with runtime.connect(directory) as db:
        items = _reservation_workers(db)
    result = []
    for item in items:
        if item['terminal'] is None:
            result.append({'reservation_id': item['reservation'],
                'state': 'RUNNING' if _reservation_alive(item) else 'RECONCILIATION_REQUIRED',
                'head_sha256': item['head']})
        elif (item['group'] is not None and runtime.group_alive(item['group']['pid'])
                or item['claim']['release'] is None and 'reason' not in item['terminal']
                and (item['terminal']['exit_code'] != 0 or item['result_sha'] is None
                     or item['intent'] is not None or item['published'] != len(item['plan']['capsule']['changes']))):
            result.append({'reservation_id': item['reservation'], 'state': 'RECONCILIATION_REQUIRED',
                           'head_sha256': item['head']})
    return result


def _reservation_append(db, item, kind, data):
    seq = len(item['events']) + 1
    digest = event_digest(item['reservation'], seq, kind, data, item['head'])
    db.execute('INSERT INTO graph_reservation_worker_events VALUES (?,?,?,?,?,?)',
               (item['reservation'], seq, kind, json.dumps(data, sort_keys=True), item['head'], digest))


def _reservation_event(directory, reservation_id, kind, data):
    with runtime.lease(directory, reservation_operation=True), runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        item = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
        if item['terminal'] is not None:
            raise graph.GraphError('reservation worker is already terminal')
        _reservation_append(db, item, kind, data)


def reservation_worker_state(directory, reservation_id, request_sha, workspace_root):
    from scripts.masterpiece import graph_reservations as reservations
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        claims = reservations.rows(db)
        claim = next((r for r in claims if r['id'] == reservation_id), None)
        runs = _reservation_workers(db)
        item = next((r for r in runs if r['reservation'] == reservation_id), None)
    if (claim is None or claim['request_sha'] != request_sha
            or claim['request_value']['workspace_baseline']['root'] != workspace_root):
        raise graph.GraphError('reservation worker query has a different scope/workspace')
    proof = {'kind': 'RESERVATION_WORKER_OBSERVATION_V1', 'reservation_id': reservation_id,
             'request_sha256': request_sha, 'workspace_root': workspace_root}
    if item is None:
        created = claim['events'][0]
        if created['kind'] != 'CREATED':
            raise graph.GraphError('absence of a worker row alone is not no-dispatch evidence')
        state, evidence = 'NOT_STARTED', {'created_sha256': created['sha'], 'worker_registered': False}
    else:
        evidence = {'plan_sha256': item['plan_sha'], 'head_sha256': item['head'],
                    'dispatch': item['plan']['dispatch']}
        state = 'RUNNING' if _reservation_alive(item) else 'RECONCILIATION_REQUIRED'
        terminal = item['terminal']
        if terminal is not None and not (item['group'] and runtime.group_alive(item['group']['pid'])):
            actual = workspace.snapshot(Path(workspace_root))
            if 'reason' in terminal:
                if actual == claim['request_value']['workspace_baseline']:
                    state = 'TERMINAL'; evidence['outcome'] = 'RECONCILED_UNCHANGED'
            else:
                log = log_identity(directory, item['plan']['dispatch'])
                if log is None or log['sha256'] != terminal['log_sha256']:
                    raise graph.GraphError('reservation worker terminal log changed')
                match = workspace.compare(claim['request_value']['workspace_baseline'], item['plan']['capsule'], actual)
                if (terminal['exit_code'] == 0 and item['intent'] is None
                        and item['published'] == len(item['plan']['capsule']['changes'])
                        and item['result_sha'] == graph.digest(actual) and match['state'] == 'MATCHES_PROPOSAL'):
                    state = 'TERMINAL'; evidence['outcome'] = 'MATERIALIZED_EXACT_CANDIDATE'
                elif actual == claim['request_value']['workspace_baseline']:
                    state = 'TERMINAL'; evidence['outcome'] = 'NO_EFFECT_AFTER_FAILURE'
                evidence['log_sha256'] = terminal['log_sha256']
    with runtime.connect(directory) as db:
        if claims != reservations.rows(db) or runs != _reservation_workers(db):
            raise graph.GraphError('reservation worker evidence changed during observation')
    return {**proof, 'state': state, 'evidence': evidence}


def reservation_materialize(directory, owner, reservation_id, request_sha, changes, *, task_start=None):
    """Apply proposed bytes in one accepted clone; never run caller commands."""
    from scripts.masterpiece import graph_reservations as reservations
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner)
    with runtime.lease(directory, reservation_operation=True):
        claim = reservations.get(directory, reservation_id, request_sha, owner)
        if claim['state'] != 'ACTIVE':
            raise graph.GraphError('materialization requires current independent isolated scope acceptance')
        request = claim['request_value']
        reservations.process_proof(directory, request, request_sha, claim['response']['response'])
        baseline = reservations.current(directory, request, unchanged_workspace=True)
        capsule = workspace.propose(baseline, request['write_paths'], changes)
        from scripts.masterpiece import graph_admission
        start = graph_admission.materialization_task_start(directory, claim, capsule, task_start)
        controller = {'pid': os.getpid(), 'birth': runtime.process_birth(os.getpid())}
        _reservation_process_identity(controller)
        plan = {'reservation_id': reservation_id, 'request_sha256': request_sha,
            'review_sha256': claim['response']['response_sha256'], 'dispatch': str(uuid.uuid4()),
            'capsule': capsule, 'worker_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            'controller': controller, 'task_start': start}
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if any(r['reservation'] == reservation_id for r in _reservation_workers(db)):
                raise graph.GraphError('worker already registered; inspect/reconcile, never blindly retry')
            if next(r for r in reservations.rows(db) if r['id'] == reservation_id) != claim:
                raise graph.GraphError('reservation changed before dispatch')
            reservations.process_proof(directory, request, request_sha, claim['response']['response'])
            reservations.current(directory, request, unchanged_workspace=True)
            graph_admission.replay_materialization_task_start(directory, claim, plan, current=True)
            for name, sql in RESERVATION_WORKER_SCHEMA.items():
                if not db.execute('SELECT name FROM sqlite_master WHERE name=?', (name,)).fetchone():
                    db.execute(sql)
            db.execute('INSERT INTO graph_reservation_workers VALUES (?,?,?)',
                       (reservation_id, json.dumps(plan, sort_keys=True), graph.digest(plan)))
    run = directory / plan['dispatch']
    run.mkdir(mode=0o700)
    command = reservation_worker_command(directory, reservation_id, plan['dispatch'])
    environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'}
    node = os.environ.get('BRIGHTPATH_GRAPH_NODE_EXECUTABLE')
    if node:
        environment['BRIGHTPATH_GRAPH_NODE_EXECUTABLE'] = node
    # Durable plan precedes process creation; GROUP precedes its input handshake.
    with (run / 'output.log').open('xb') as output:
        process = subprocess.Popen(command, cwd=ROOT, env=environment, stdin=subprocess.PIPE,
                                   stdout=output, stderr=subprocess.STDOUT, start_new_session=True)
        try:
            identity = {'pid': process.pid, 'birth': runtime.process_birth(process.pid)}
            _reservation_process_identity(identity)
            _reservation_event(directory, reservation_id, 'GROUP', identity)
        except BaseException:
            # No handshake has been sent: EOF makes the fixed child refuse all
            # writes. Reap it while leaving the durable uncertain plan intact.
            process.communicate(input=b'', timeout=None)
            raise
        process.communicate(input=(plan['dispatch'] + '\n').encode(), timeout=None)
    log = log_identity(directory, plan['dispatch'])
    if runtime.group_alive(process.pid) or log is None:
        raise graph.GraphError('materializer descendants/log remain uncertain; explicit reconciliation required')
    _reservation_event(directory, reservation_id, 'EXIT',
                       {'exit_code': process.returncode, 'log_sha256': log['sha256'], 'quiescent': True})
    # Another accepted lane can still be publishing. Retain the complete
    # observer fence while serializing this terminal response with its events.
    with runtime.lease(directory, reservation_operation=True):
        return reservation_worker_state(directory, reservation_id, request_sha, baseline['root'])


def reservation_worker_command(directory, reservation_id, dispatch):
    return [sys.executable, '-I', '-B', str(Path(__file__).resolve()), 'reservation-worker',
            '--evidence-dir', str(directory), '--reservation-id', reservation_id, '--dispatch', dispatch]


def reservation_materialization_worker(directory, reservation_id, dispatch):
    from scripts.masterpiece import graph_reservations as reservations
    if os.getpid() != os.getpgrp() or sys.stdin.readline() != dispatch + '\n':
        raise graph.GraphError('reservation worker lacks durable group/dispatch handshake')
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        item = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
    plan, claim = item['plan'], item['claim']
    if (plan['dispatch'] != dispatch or item['group'] != {'pid': os.getpid(), 'birth': runtime.process_birth(os.getpid())}
            or item['terminal'] is not None or item['published'] or item['intent'] is not None
            or hashlib.sha256(Path(__file__).read_bytes()).hexdigest() != plan['worker_sha256']):
        raise graph.GraphError('reservation worker identity/source changed')
    request = claim['request_value']
    with runtime.lease(directory, reservation_operation=True):
        reservations.process_proof(directory, request, claim['request_sha'], claim['response']['response'])
        baseline = reservations.current(directory, request, unchanged_workspace=True)
    root, stage = Path(baseline['root']), directory / dispatch
    for index, change in enumerate(plan['capsule']['changes']):
        workspace.canonical_path(root, change['path'])
        target, after = root / change['path'], stage / f'{index}.after'
        if not target.parent.is_dir() or target.parent.stat().st_dev != stage.stat().st_dev:
            raise graph.GraphError('materialization requires existing same-device target parents')
        if change['after'] is not None:
            fd = os.open(after, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
            with os.fdopen(fd, 'wb') as stream:
                stream.write(base64.b64decode(change['after_base64'], validate=True)); stream.flush()
                os.fchmod(stream.fileno(), change['after']['mode']); os.fsync(stream.fileno())
            if workspace.identity(after, baseline['git']['object_format']) != change['after']:
                raise graph.GraphError('reservation staged image changed')
    sync_directory(stage)
    with runtime.lease(directory, reservation_operation=True):
        reservations.process_proof(directory, request, claim['request_sha'], claim['response']['response'])
        reservations.current(directory, request, unchanged_workspace=True)
    for index, change in enumerate(plan['capsule']['changes']):
        target, after = root / change['path'], stage / f'{index}.after'
        _reservation_event(directory, reservation_id, 'INTENT', {'index': index})
        with runtime.lease(directory, reservation_operation=True):
            with runtime.connect(directory) as db:
                current = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
            if current['claim'] != claim or current['intent'] != index or current['terminal'] is not None:
                raise graph.GraphError('reservation authority changed after write intent')
            reservations.process_proof(directory, request, claim['request_sha'], claim['response']['response'])
            reservations.current(directory, request)
            from scripts.masterpiece import graph_admission
            graph_admission.replay_materialization_task_start(directory, claim, plan, current=True)
            workspace.canonical_path(root, change['path'])
            if workspace.identity(target, baseline['git']['object_format']) != change['before']:
                raise graph.GraphError('isolated target changed after intent; preserve foreign edit')
            if change['after'] is None:
                target.unlink()
            else:
                if workspace.identity(after, baseline['git']['object_format']) != change['after']:
                    raise graph.GraphError('reservation staged bytes changed after intent')
                os.replace(after, target)
            sync_directory(target.parent); sync_directory(stage)
            with runtime.connect(directory, writable=True) as db:
                db.execute('BEGIN IMMEDIATE')
                current = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
                _reservation_append(db, current, 'PUBLISHED', {'index': index})
    with runtime.lease(directory, reservation_operation=True):
        actual = reservations.current(directory, request)
        if workspace.compare(baseline, plan['capsule'], actual)['state'] != 'MATCHES_PROPOSAL':
            raise graph.GraphError('isolated worker did not preserve exact capsule and outside inventory')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            current = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
            _reservation_append(db, current, 'RESULT', {'workspace_sha256': graph.digest(actual)})


def reservation_reconcile_unchanged(directory, owner, reservation_id, request_sha, expected_head, reason):
    """Close a dead, unchanged interrupted attempt; partial effects stay fenced."""
    from scripts.masterpiece import graph_reservations as reservations
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner)
    handoffs.text(reason, 'explicit reservation recovery reason')
    with runtime.lease(directory, reservation_operation=True):
        claim = reservations.get(directory, reservation_id, request_sha, owner)
        with runtime.connect(directory) as db:
            item = next((r for r in _reservation_workers(db) if r['reservation'] == reservation_id), None)
        if item is None or item['head'] != expected_head or item['terminal'] is not None or _reservation_alive(item):
            raise graph.GraphError('exact dead unfinished reservation worker required')
        baseline = claim['request_value']['workspace_baseline']
        if workspace.snapshot(Path(baseline['root'])) != baseline:
            raise graph.GraphError('changed or uncertain isolated effects require explicit restoration review')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            current = next(r for r in _reservation_workers(db) if r['reservation'] == reservation_id)
            if current != item or _reservation_alive(current) or workspace.snapshot(Path(baseline['root'])) != baseline:
                raise graph.GraphError('worker or workspace changed during reconciliation')
            _reservation_append(db, item, 'RECONCILED_UNCHANGED',
                {'owner': owner, 'reason': reason, 'workspace_sha256': graph.digest(baseline)})
    return reservation_worker_state(directory, reservation_id, request_sha, baseline['root'])


# Prospective finite setup continuation. Ordinary scopes, workers and handoffs
# remain stage publishers/owners; the closed correction below is a separately
# reviewed bootstrap, never check or completion evidence.
from contextvars import ContextVar

ORDERED_TASKS = ('GRAPH-TASKS', 'GRAPH-ADMISSION', 'GRAPH-AGENT-LAUNCH')
ORDERED_KIND = 'GRAPH_SETUP_CONTINUATION_V1'
ORDERED_EXCLUSIONS = ['product-implementation', 'semantic-approval', 'task-completion',
                      'release-readiness', 'production-release', 'authenticated-reviewer-identity']
ORDERED_TABLE = ('CREATE TABLE graph_ordered_setup '
    '(id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, '
    'response TEXT, response_sha TEXT, progress TEXT NOT NULL, progress_sha TEXT NOT NULL)')
_ORDERED_CAPABILITY = ContextVar('ordered_setup_capability', default=None)


def ordered_reference(ref):
    fields = {'kind', 'transaction', 'request_sha256', 'ordinal', 'stage_sha256'}
    if (not isinstance(ref, dict) or set(ref) not in (fields, fields | {'correction'}) or ref['kind'] != ORDERED_KIND
            or type(ref['ordinal']) is not int or not 0 <= ref['ordinal'] < len(ORDERED_TASKS)
            or not digest_value(ref['request_sha256']) or not digest_value(ref['stage_sha256'])):
        raise graph.GraphError('invalid closed ordered setup reference')
    identifier(ref['transaction'])
    if 'correction' in ref:
        value = ref['correction']
        if (not isinstance(value, dict) or set(value) != {'id', 'request_sha256', 'review_sha256', 'effective_plan_sha256'}
                or any(not digest_value(value[key]) for key in ('request_sha256', 'review_sha256', 'effective_plan_sha256'))):
            raise graph.GraphError('invalid ordered correction reference')
        identifier(value['id'])
    return ref


def _ordered_ref(row, ordinal):
    request = row['decoded_request']
    return {'kind': ORDERED_KIND, 'transaction': row['id'], 'request_sha256': row['request_sha'],
            'ordinal': ordinal, 'stage_sha256': graph.digest(request['stages'][ordinal]),
            **({'correction': row['correction_reference']} if 'correction_reference' in row else {})}


def _ordered_same_workspace(expected, current):
    # dirty_paths is a Git-derived display, and each actual scope still binds it.
    # All content, modes, membership, Git/index/branch and ignore controls bind.
    return all(expected[key] == current[key] for key in
               ('schema_version', 'root', 'git', 'files', 'ignore_inputs'))


def _ordered_expected(request, count):
    if type(count) is not int or not 0 <= count <= len(ORDERED_TASKS):
        raise graph.GraphError('invalid ordered setup stage cursor')
    expected = {**request['baseline'], 'files': dict(request['baseline']['files'])}
    for stage in request['stages'][:count]:
        for change in stage['changes']:
            if expected['files'].get(change['path']) != change['before']:
                raise graph.GraphError('ordered setup before-image chain changed')
            if change['after'] is None:
                expected['files'].pop(change['path'], None)
            else:
                expected['files'][change['path']] = change['after']
    return expected


def _ordered_stage_images(baseline, stages, nodes):
    if not isinstance(stages, list) or len(stages) != len(ORDERED_TASKS):
        raise graph.GraphError('ordered setup requires exactly TASKS, ADMISSION, AGENT stages')
    files, contents, result = dict(baseline['files']), {}, []
    for ordinal, (stage, task) in enumerate(zip(stages, ORDERED_TASKS)):
        if (not isinstance(stage, dict) or set(stage) != {'task', 'changes'} or stage['task'] != task
                or not isinstance(stage['changes'], list) or not stage['changes']):
            raise graph.GraphError('ordered setup stage identity/order changed')
        node = nodes.get(task, {})
        if (node.get('kind') != 'task' or node.get('authority') != 'engineering'
                or node.get('payload', {}).get('package') != 'GRAPH-SETUP'):
            raise graph.GraphError('ordered stage is not a declared setup task')
        changes, seen = [], set()
        for item in stage['changes']:
            if not isinstance(item, dict) or set(item) != {'path', 'after_base64'}:
                raise graph.GraphError('ordered stage requires exact prospective bytes')
            path = item['path']
            exact_path(path, Path(baseline['root']), graph.GraphError)
            if (path in seen or path not in node['payload']['write_paths'] or workspace.protected(path)
                    or workspace.ignored(Path(baseline['root']), path)
                    or not (policy.engineering_path(path) or task == 'GRAPH-TASKS' and path in policy.TASK_SUPPORT_PATHS)):
                raise graph.GraphError('ordered setup path is duplicate, protected, product or unowned')
            seen.add(path)
            before = files.get(path)
            if before is not None and before.get('kind') != 'file':
                raise graph.GraphError('ordered setup requires regular original images')
            if path not in contents:
                if before is None:
                    contents[path] = None
                else:
                    workspace.canonical_path(Path(baseline['root']), path)
                    with os.fdopen(os.open(Path(baseline['root']) / path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
                        contents[path] = stream.read(workspace.file_bound(path) + 1)
            original = contents[path]
            if workspace.after_identity(original, before, baseline['git']['object_format'], path=path) != before:
                raise graph.GraphError('ordered setup original image changed during capture')
            encoded = item['after_base64']
            if not isinstance(encoded, str) or len(encoded) > max(3 * 1024 * 1024, workspace.encoded_bound(path)):
                raise graph.GraphError('ordered setup requires bounded after-images; deletion is not admitted')
            after_bytes = None if encoded is None else base64.b64decode(encoded, validate=True)
            if encoded is not None and base64.b64encode(after_bytes).decode() != encoded:
                raise graph.GraphError('ordered setup requires canonical base64')
            after = workspace.after_identity(after_bytes, before, baseline['git']['object_format'], path=path)
            if before == after:
                raise graph.GraphError('ordered setup contains a no-op')
            changes.append({'path': path, 'before': before, 'after': after,
                'before_base64': None if original is None else base64.b64encode(original).decode(),
                'after_base64': encoded})
            contents[path] = after_bytes
            if after is None:
                files.pop(path, None)
            else:
                files[path] = after
        result.append({'ordinal': ordinal, 'task': task, 'changes': sorted(changes, key=lambda x: x['path'])})
    return result


def _ordered_review(response, request, sha):
    if (not isinstance(response, dict) or set(response) != {'request_id', 'request_sha256', 'reviewer',
            'decision', 'stages', 'findings', 'limitations', 'exclusions'}
            or response['request_id'] != request['id'] or response['request_sha256'] != sha
            or response['reviewer'] != request['reviewer'] or response['exclusions'] != ORDERED_EXCLUSIONS
            or response['decision'] not in {'ACCEPT', 'REJECT'}):
        raise graph.GraphError('ordered setup independent review identity changed')
    for field in ('findings', 'limitations'):
        if not isinstance(response[field], list):
            raise graph.GraphError('ordered setup findings must be explicit lists')
        for item in response[field]:
            handoffs.text(item, field)
    if not isinstance(response['stages'], list):
        raise graph.GraphError('ordered setup requires stage assessments')
    if response['decision'] == 'REJECT':
        if not response['findings'] and not response['limitations']:
            raise graph.GraphError('ordered setup rejection needs a reason')
        return False
    if response['findings'] or response['limitations'] or len(response['stages']) != len(ORDERED_TASKS):
        raise graph.GraphError('ordered setup acceptance has unresolved or missing assessments')
    for assessment, stage in zip(response['stages'], request['stages']):
        if (not isinstance(assessment, dict) or set(assessment) != {'ordinal', 'task', 'stage_sha256',
                'preservation', 'ordering', 'falsifier'} or assessment['ordinal'] != stage['ordinal']
                or assessment['task'] != stage['task'] or assessment['stage_sha256'] != graph.digest(stage)):
            raise graph.GraphError('ordered setup stage review changed')
        for field in ('preservation', 'ordering', 'falsifier'):
            handoffs.text(assessment[field], field)
    return True


def _ordered_original_row(db):
    schema = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='graph_ordered_setup'").fetchone()
    if schema is None:
        return None
    if ' '.join(schema['sql'].split()) != ORDERED_TABLE:
        raise graph.GraphError('ordered setup storage schema changed')
    rows = list(db.execute('SELECT * FROM graph_ordered_setup'))
    if len(rows) > 1:
        raise graph.GraphError('ordered setup is one finite transaction, not a queue')
    if not rows:
        return None
    row = dict(rows[0])
    for field in ('request', 'response', 'progress'):
        raw = row[field]
        if (raw is None) != (row[field + '_sha'] is None) or raw is not None and hashlib.sha256(raw.encode()).hexdigest() != row[field + '_sha']:
            raise graph.GraphError('ordered setup retained bytes changed')
    request, progress = graph.strict_json(row['request']), graph.strict_json(row['progress'])
    if (set(request) != {'id', 'kind', 'owner', 'reviewer', 'origin', 'baseline', 'graph_sha256',
            'source_binding', 'authority_witness', 'epoch', 'stages', 'exclusions'}
            or request['id'] != identifier(row['id']) or request['kind'] != ORDERED_KIND
            or request['exclusions'] != ORDERED_EXCLUSIONS or request['owner'] == request['reviewer']
            or not isinstance(request['stages'], list) or len(request['stages']) != len(ORDERED_TASKS)):
        raise graph.GraphError('ordered setup request contract changed')
    for i, stage in enumerate(request['stages']):
        if (not isinstance(stage, dict) or set(stage) != {'ordinal', 'task', 'changes'}
                or type(stage['ordinal']) is not int or stage['ordinal'] != i or stage['task'] != ORDERED_TASKS[i]
                or not isinstance(stage['changes'], list) or not stage['changes']):
            raise graph.GraphError('ordered setup retained stage order changed')
        for change in stage['changes']:
            if (not isinstance(change, dict) or set(change) != {'path', 'before', 'after', 'before_base64', 'after_base64'}
                    or not isinstance(change['path'], str) or not isinstance(change['after_base64'], str)
                    or not isinstance(change['after'], dict)):
                raise graph.GraphError('ordered setup retained exact stage image changed')
        names = [change['path'] for change in stage['changes']]
        if names != sorted(set(names)):
            raise graph.GraphError('ordered setup retained stage paths are not exact and unique')
    if (set(progress) not in ({'bindings', 'completed', 'finished'}, {'bindings', 'completed', 'finished', 'recovery'}) or not isinstance(progress['bindings'], list)
            or not isinstance(progress['completed'], list) or not 0 <= len(progress['completed']) <= len(ORDERED_TASKS)
            or not len(progress['completed']) <= len(progress['bindings']) <= min(len(progress['completed']) + 1, len(ORDERED_TASKS))):
        raise graph.GraphError('ordered setup progress changed')
    for binding in progress['bindings']:
        if (not isinstance(binding, dict) or set(binding) != {'handoff', 'owner', 'seq', 'graph_sha256', 'source_binding'}
                or binding['owner'] != request['owner'] or type(binding['seq']) is not int or binding['seq'] < 0
                or not digest_value(binding['graph_sha256']) or not digest_value(binding['source_binding'])):
            raise graph.GraphError('ordered setup binding contract changed')
        identifier(binding['handoff'])
    if progress['finished'] is not None:
        finished = progress['finished']
        if (len(progress['completed']) != len(ORDERED_TASKS) or not isinstance(finished, dict)
                or set(finished) != {'source', 'graph_sha256', 'execution', 'checks', 'completion_authority'}
                or not digest_value(finished['source']) or not digest_value(finished['graph_sha256'])
                or finished['completion_authority'] is not False or set(finished['checks']) != set(PLAN)
                or finished['execution'] != progress['completed'][-1]['execution']):
            raise graph.GraphError('ordered setup final receipt contract changed')
        for attempt in finished['checks'].values():
            identifier(attempt)
    if 'recovery' in progress:
        _ordered_recovery_shape(progress)
    accepted = row['response'] is not None and _ordered_review(graph.strict_json(row['response']), request, row['request_sha'])
    if not accepted and (progress['bindings'] or progress['completed'] or progress['finished'] is not None):
        raise graph.GraphError('unaccepted ordered setup has progress')
    return {**row, 'decoded_request': request, 'decoded_progress': progress, 'accepted': accepted}


def _ordered_save(db, row, progress):
    raw = json.dumps(progress, sort_keys=True)
    updated = db.execute('UPDATE graph_ordered_setup SET progress=?,progress_sha=? WHERE id=? AND request_sha=? AND response_sha IS ? AND progress_sha=?',
        (raw, hashlib.sha256(raw.encode()).hexdigest(), row['id'], row['request_sha'], row['response_sha'], row['progress_sha']))
    if updated.rowcount != 1:
        raise graph.GraphError('ordered setup progress CAS refused')


def _ordered_historical_checks(directory, keys, binding, epoch):
    if not isinstance(keys, dict) or set(keys) != set(PLAN):
        raise graph.GraphError('ordered setup origin requires both actual check IDs')
    attempts, result = {row['id']: row for row in runtime.rows(directory)}, {}
    with runtime.connect(directory) as db:
        for task in PLAN:
            row = attempts.get(identifier(keys[task]))
            if (row is None or row['task'] != task or row['binding'] != binding or row['state'] != 'PASSED'
                    or row['exit_code'] != 0 or runtime.group_alive(row.get('process_group'))
                    or repairs.attempt_epoch(db, row['id']) != epoch):
                raise graph.GraphError('ordered setup origin check is not a genuine source-bound pass')
            report = runtime.artifact(directory, row, 'result.json').read_bytes()
            log = runtime.artifact(directory, row, 'output.log').read_bytes()
            parsed = graph.strict_json(report)
            planned = parsed.get('planned') if isinstance(parsed, dict) else None
            if (hashlib.sha256(report).hexdigest() != row['report_sha'] or hashlib.sha256(log).hexdigest() != row['log_sha']
                    or not isinstance(planned, list) or not all(isinstance(case, str) for case in planned)
                    or len(set(planned)) != len(planned) or not runtime.report_valid(parsed, row, planned)):
                raise graph.GraphError('ordered setup origin report/log changed or adverse')
            result[task] = row
    # Historical integrity only. These cases are NOT recollected against the
    # amended source and are never inserted into current availability.
    return result


def _ordered_closed_execution(directory, key):
    with runtime.connect(directory) as db:
        item = get(db, identifier(key))
        if item is None:
            raise graph.GraphError('ordered setup execution is missing')
        row, request = scope_record(db, item['base'])
    validate_logs(directory, item, terminal=True)
    if (not item['dispatches'] or any(runtime.group_alive(run['group']) for run in item['dispatches'])
            or item['base']['purpose'] != 'IMPLEMENTATION' or item['base']['checks'] != list(PLAN)
            or row['closure'] is None):
        raise graph.GraphError('ordered setup requires a terminal closed ordinary setup execution')
    closure = graph.strict_json(row['closure'])
    observed = [event['data'] for event in item['events'] if event['kind'] == 'OBSERVED']
    if request['proposal'].get('ordered_setup'):
        observed = [_published_replay(directory, item)]
    exits = [event['data'] for event in item['events'] if event['kind'] == 'EXIT']
    if (closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL'
            or not observed or observed[-1]['conformance']['state'] != 'MATCHES_PROPOSAL'
            or observed[-1]['graph_error'] is not None or not exits or exits[-1]['exit_code'] != 0
            or not exits[-1]['quiescent']):
        raise graph.GraphError('ordered setup does not advance partial, failed or unknown publication')
    return item, row, request, observed[-1]['source']


def _ordered_origin(directory, origin):
    if not isinstance(origin, dict) or set(origin) != {'execution', 'scope', 'request_sha256', 'review_sha256',
            'closure_sha256', 'checked_source', 'installed_source', 'checks', 'handoff', 'owner', 'epoch'}:
        raise graph.GraphError('ordered setup origin contract changed')
    item, row, request, installed = _ordered_closed_execution(directory, origin['execution'])
    proposal = request['proposal']
    if (proposal['task'] != 'GRAPH-TASKS' or proposal['kind'] != 'ENGINEERING_PROPOSAL_ONLY'
            or 'ordered_setup' in proposal or 'repair' in request or 'recovery' in request
            or (row['id'], row['request_sha'], row['response_sha'], row['closure_sha']) !=
               (origin['scope'], origin['request_sha256'], origin['review_sha256'], origin['closure_sha256'])
            or proposal['source_binding'] != origin['checked_source'] or installed != origin['installed_source']
            or (proposal['handoff'], proposal['owner'], item['base']['epoch']) !=
               (origin['handoff'], origin['owner'], origin['epoch'])):
        raise graph.GraphError('ordered setup accepted amendment origin changed')
    _ordered_historical_checks(directory, origin['checks'], origin['checked_source'], origin['epoch'])
    return item, row, request


def _ordered_replay(directory, row, *, authority=True, historical=False):
    request, progress = row['decoded_request'], row['decoded_progress']
    _ordered_origin(directory, request['origin'])
    with runtime.connect(directory) as db:
        if not historical and repairs.recovery_epoch(db) != request['epoch']:
            raise graph.GraphError('ordered setup recovery generation changed')
        if authority and not historical and len(progress['completed']) < len(ORDERED_TASKS) and scopes.witness(db) != request['authority_witness']:
            raise graph.GraphError('ordered setup prerequisite/findings inventory changed')
        inventory = scopes.rows(db)
    for ordinal, done in enumerate(progress['completed']):
        if not isinstance(done, dict) or set(done) != {'scope', 'execution', 'request_sha256', 'review_sha256', 'closure_sha256', 'source'}:
            raise graph.GraphError('ordered setup completed stage contract changed')
        _, scope, actual, source = _ordered_closed_execution(directory, done['execution'])
        if (scope['id'], scope['request_sha'], scope['response_sha'], scope['closure_sha'], source) != (
                done['scope'], done['request_sha256'], done['review_sha256'], done['closure_sha256'], done['source']):
            raise graph.GraphError('ordered setup completed stage evidence changed')
        _ordered_proposal(row, actual['proposal'], ordinal)
    origin_index = next((i for i, item in enumerate(inventory) if item['id'] == request['origin']['scope']), None)
    if origin_index is None:
        raise graph.GraphError('ordered setup origin scope missing')
    end = len(inventory)
    if historical:
        if len(progress['completed']) != len(ORDERED_TASKS):
            raise graph.GraphError('finished setup lacks all historical stages')
        final = next((i for i, item in enumerate(inventory) if item['id'] == progress['completed'][-1]['scope']), None)
        if final is None or final <= origin_index:
            raise graph.GraphError('finished setup final scope is missing or out of order')
        end = final + 1
    seen = set()
    for scope in inventory[origin_index + 1:end]:
        proposal = graph.strict_json(scope['request'])['proposal']
        ref = proposal.get('ordered_setup')
        if ref is None or ordered_reference(ref)['transaction'] != row['id']:
            raise graph.GraphError('unrelated scope interrupts ordered setup')
        ordinal = ref['ordinal']
        if ordinal in seen or ordinal > len(progress['completed']):
            raise graph.GraphError('duplicate or out-of-order scope interrupts ordered setup')
        seen.add(ordinal)
        _ordered_proposal(row, proposal, ordinal)
        if scope['closure'] is not None and graph.strict_json(scope['closure']).get('application', {}).get('state') != 'MATCHES_PROPOSAL':
            raise graph.GraphError('unapplied or adverse closed stage stops ordered setup')
    return request, progress


def _ordered_proposal(row, proposal, ordinal):
    request = row['decoded_request']
    if (not isinstance(proposal, dict) or set(proposal) != policy.PROPOSAL_FIELDS | {'ordered_setup'}
            or proposal.get('kind') != 'ENGINEERING_PROPOSAL_ONLY' or proposal.get('ordered_setup') != _ordered_ref(row, ordinal)
            or proposal.get('task') != ORDERED_TASKS[ordinal] or proposal.get('owner') != request['owner']):
        raise graph.GraphError('ordered setup proposal authority changed')
    if not _ordered_same_workspace(_ordered_expected(request, ordinal), proposal['baseline']):
        raise graph.GraphError('ordered setup proposal changed outside/index/before images')
    if proposal['capsule'].get('schema_version') != 1 or 'generation' in proposal['capsule']:
        raise graph.GraphError('ordered setup cannot borrow recovery or generated authority')
    changes = proposal['capsule']['changes']
    wanted = request['stages'][ordinal]['changes']
    if [{key: change.get(key) for key in wanted_item} for change, wanted_item in zip(changes, wanted)] != wanted or len(changes) != len(wanted):
        raise graph.GraphError('ordered setup proposal does not match its reviewed exact stage')
    workspace.compare(proposal['baseline'], proposal['capsule'], proposal['baseline'])
    bindings = row['decoded_progress']['bindings']
    if ordinal >= len(bindings) or bindings[ordinal] != {
            'handoff': proposal['handoff'], 'owner': proposal['owner'], 'seq': proposal['seq'],
            'graph_sha256': proposal['graph_sha256'], 'source_binding': proposal['source_binding']}:
        raise graph.GraphError('ordered setup proposal is not its actual selected/rebound ownership')


def ordered_prepare(directory, owner, reviewer, handoff, seq, data):
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(reviewer)
    if owner == reviewer or not isinstance(data, dict) or set(data) != {'origin_execution', 'checks', 'stages'}:
        raise graph.GraphError('ordered setup requires independent reviewer and exact origin/stages')
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
            scopes.assert_closed(db)
            if _ordered_row(db) is not None:
                raise graph.GraphError('ordered setup already retained; no replacement or automatic retry')
            epoch, witness = repairs.recovery_epoch(db), scopes.witness(db)
        item, scope, actual, installed = _ordered_closed_execution(directory, data['origin_execution'])
        proposal = actual['proposal']
        with runtime.connect(directory) as db:
            owned(db, item['base'], owner, handoff, seq)
        origin = {'execution': data['origin_execution'], 'scope': scope['id'], 'request_sha256': scope['request_sha'],
            'review_sha256': scope['response_sha'], 'closure_sha256': scope['closure_sha'],
            'checked_source': proposal['source_binding'], 'installed_source': installed, 'checks': data['checks'],
            'handoff': handoff, 'owner': owner, 'epoch': epoch}
        _ordered_origin(directory, origin)
        baseline = workspace.snapshot(graph.ROOT)
        if workspace.compare(proposal['baseline'], proposal['capsule'], baseline)['state'] != 'MATCHES_PROPOSAL':
            raise graph.GraphError('ordered setup amendment after-images/outside workspace changed')
        value = graph.build()
        if runtime.binding(value) != installed:
            raise graph.GraphError('ordered setup amendment source changed')
        stages = _ordered_stage_images(baseline, data['stages'], graph.validate(value)[0])
        request = {'id': str(uuid.uuid4()), 'kind': ORDERED_KIND, 'owner': owner, 'reviewer': reviewer,
            'origin': origin, 'baseline': baseline, 'graph_sha256': graph.digest(value), 'source_binding': installed,
            'authority_witness': witness, 'epoch': epoch, 'stages': stages, 'exclusions': ORDERED_EXCLUSIONS}
        raw = json.dumps(request, sort_keys=True)
        progress = json.dumps({'bindings': [], 'completed': [], 'finished': None}, sort_keys=True)
        if workspace.snapshot(graph.ROOT) != baseline or runtime.binding(graph.build()) != installed:
            raise graph.GraphError('ordered setup source changed during preparation')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
            scopes.assert_closed(db)
            if scopes.witness(db) != witness or _ordered_row(db) is not None:
                raise graph.GraphError('ordered setup control changed during preparation')
            db.execute(ORDERED_TABLE)
            db.execute('INSERT INTO graph_ordered_setup VALUES (?,?,?,?,?,?,?)',
                (request['id'], raw, hashlib.sha256(raw.encode()).hexdigest(), None, None,
                 progress, hashlib.sha256(progress.encode()).hexdigest()))
        return {'state': 'ORDERED_SETUP_REVIEW_PENDING', 'request': request,
                'request_sha256': hashlib.sha256(raw.encode()).hexdigest(), 'completion_authority': False}


def ordered_record(directory, request_id, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    response = _installation_file(str(path), review_sha)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            row = _ordered_row(db)
        if row is None or (row['id'], row['request_sha']) != (request_id, request_sha) or row['response'] is not None:
            raise graph.GraphError('ordered setup request missing, changed or already answered')
        request, progress = _ordered_replay(directory, row)
        with runtime.connect(directory) as db:
            origin_item = get(db, request['origin']['execution'])
            owned(db, origin_item['base'], request['owner'], origin_item['base']['handoff'], origin_item['base']['seq'])
        if not _ordered_same_workspace(request['baseline'], workspace.snapshot(graph.ROOT)) or runtime.binding(graph.build()) != request['source_binding']:
            raise graph.GraphError('ordered setup review source changed')
        accepted = _ordered_review(response, request, request_sha)
        raw = Path(path).read_bytes()
        if hashlib.sha256(raw).hexdigest() != review_sha or graph.strict_json(raw) != response:
            raise graph.GraphError('ordered setup response changed during capture')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if _ordered_row(db) != row:
                raise graph.GraphError('ordered setup changed before review retention')
            db.execute('UPDATE graph_ordered_setup SET response=?,response_sha=? WHERE id=?', (raw.decode(), review_sha, request_id))
        return {'state': 'ORDERED_SETUP_ACCEPTED' if accepted else 'ORDERED_SETUP_REJECTED',
                'transaction': request_id, 'completion_authority': False}


@contextmanager
def _ordered_capability(directory, row):
    token = _ORDERED_CAPABILITY.set((str(Path(directory).resolve()), row['id'], row['request_sha'], row['progress_sha']))
    try:
        yield
    finally:
        _ORDERED_CAPABILITY.reset(token)


def _ordered_current(directory, transaction):
    with runtime.connect(directory) as db:
        row = _ordered_row(db)
    if row is None or row['id'] != transaction or not row['accepted'] or row['decoded_progress']['finished'] is not None or 'recovery' in row['decoded_progress']:
        raise graph.GraphError('ordered setup lacks an active independent acceptance')
    if row.get('correction') is not None and row['correction']['complete'] is None:
        raise graph.GraphError('ordered correction must finish before stage continuation')
    _ordered_replay(directory, row)
    return row


def ordered_bind(directory, transaction, owner, handoff, seq):
    directory = runtime.safe_directory(directory)
    handoffs.assert_no_processes(directory)
    row = _ordered_current(directory, transaction)
    request, progress = row['decoded_request'], row['decoded_progress']
    ordinal = len(progress['completed'])
    if ordinal >= len(ORDERED_TASKS) or owner != request['owner']:
        raise graph.GraphError('ordered setup owner/stage changed')
    with runtime.connect(directory) as db:
        scopes.assert_closed(db)
        current = handoffs.current_record(db)
    if not _ordered_same_workspace(_ordered_expected(request, ordinal), workspace.snapshot(graph.ROOT)):
        raise graph.GraphError('ordered setup pre-stage workspace changed')
    ref = _ordered_ref(row, ordinal)
    if current is not None:
        scopes.ownership(current, owner, handoff, seq)
    elif handoff is not None or seq is not None:
        raise graph.GraphError('released ordered handoff requires actual empty ownership arguments')
    with _ordered_capability(directory, row):
        if current is not None and current['selection'].get('ordered_setup') == ref and current['source_binding'] == runtime.binding(graph.build()):
            pass  # Lost acknowledgement: recover the exact actual binding, never assign again.
        elif current is not None and current['node'] == ORDERED_TASKS[ordinal]:
            if ordinal != 0 or current['id'] != request['origin']['handoff']:
                raise graph.GraphError('ordered setup cannot borrow another same-task handoff')
            handoffs.rebind(directory, current['id'], owner, current['seq'], expected_graph=graph.digest(graph.build()), reason='Exact independently reviewed finite setup stage; no completion claim.')
        else:
            if current is not None:
                previous = progress['bindings'][ordinal - 1] if ordinal else None
                if previous is None or (current['id'], current['seq'], current['owner']) != (previous['handoff'], previous['seq'], owner):
                    raise graph.GraphError('ordered setup cannot replace unrelated ownership')
                handoffs.append(directory, current['id'], owner, current['seq'], 'RELEASED',
                                {'reason': 'Closed finite setup stage; nonterminal release to its next independently reviewed stage.'})
            elif ordinal == 0:
                raise graph.GraphError('ordered setup origin handoff was released unexpectedly')
            else:
                with runtime.connect(directory) as db:
                    previous = handoffs.read_record(db, progress['bindings'][ordinal - 1]['handoff'])
                if not previous['released'] or previous['seq'] != progress['bindings'][ordinal - 1]['seq'] + 1:
                    raise graph.GraphError('ordered setup previous release changed')
            handoffs.assign(directory, owner, expected_graph=graph.digest(graph.build()))
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        current = handoffs.current_record(db)
        if (not _ordered_same_workspace(_ordered_expected(request, ordinal), workspace.snapshot(graph.ROOT))
                or current is None or current['source_binding'] != runtime.binding(graph.build())):
            raise graph.GraphError('ordered setup source changed before bound acknowledgement')
        if (_ordered_row(db) != row or current is None or current['selection'].get('ordered_setup') != ref
                or current['node'] != ORDERED_TASKS[ordinal] or current['owner'] != owner):
            raise graph.GraphError('ordered setup selected ownership changed')
        binding = {'handoff': current['id'], 'owner': owner, 'seq': current['seq'],
                   'graph_sha256': graph.digest(current['graph']), 'source_binding': current['source_binding']}
        if len(progress['bindings']) == ordinal:
            _ordered_save(db, row, {**progress, 'bindings': [*progress['bindings'], binding]})
        elif progress['bindings'][ordinal] != binding:
            raise graph.GraphError('ordered setup rebound ownership differs from retained binding')
    return {'state': 'ORDERED_SETUP_STAGE_BOUND', 'transaction': transaction, 'ordinal': ordinal,
            **binding, 'completion_authority': False}


def ordered_propose(directory, transaction, owner, handoff, seq):
    from scripts.masterpiece import graph_admission
    directory = runtime.safe_directory(directory)
    row = _ordered_current(directory, transaction)
    ordinal = len(row['decoded_progress']['completed'])
    if ordinal >= len(ORDERED_TASKS):
        raise graph.GraphError('ordered setup has no remaining implementation stage')
    changes = [{'path': item['path'], 'after_base64': item['after_base64']}
               for item in row['decoded_request']['stages'][ordinal]['changes']]
    with _ordered_capability(directory, row):
        proposal = graph_admission.prepare(directory, owner, handoff, seq, {'changes': changes})
    proposal['ordered_setup'] = _ordered_ref(row, ordinal)
    _ordered_proposal(row, proposal, ordinal)
    with runtime.lease(directory), runtime.connect(directory) as db:
        if _ordered_row(db) != row:
            raise graph.GraphError('ordered setup changed during proposal')
    return proposal


def ordered_request(directory, transaction, owner, handoff, seq, reviewer, proposal):
    directory = runtime.safe_directory(directory)
    row = _ordered_current(directory, transaction)
    ordinal = len(row['decoded_progress']['completed'])
    _ordered_proposal(row, proposal, ordinal)
    with _ordered_capability(directory, row):
        result = scopes.create(directory, owner, handoff, seq, reviewer, proposal)
    with runtime.lease(directory), runtime.connect(directory) as db:
        if _ordered_row(db) != row:
            raise graph.GraphError('ordered setup changed during scope request')
    return result


def ordered_worker_guard(directory, request, *, current=True):
    proposal = request['proposal']
    ref = proposal.get('ordered_setup')
    with runtime.connect(directory) as db:
        row = _ordered_row(db)
    if ref is None:
        if row is not None and row['decoded_progress']['finished'] is None:
            if 'recovery' not in row['decoded_progress']:
                raise graph.GraphError('ordinary publication fenced by retained ordered setup')
            if source_repair_pending(directory, row):
                raise graph.GraphError('RECONCILE_ORDERED_SOURCE_REPAIR: reviewed publication is pending')
            _ordered_recovered(directory, row)
        return
    ordered_reference(ref)
    row = _ordered_current(directory, ref['transaction'])
    ordinal = len(row['decoded_progress']['completed'])
    _ordered_proposal(row, proposal, ordinal)
    with runtime.connect(directory) as db:
        active = handoffs.current_record(db)
        scopes.ownership(active, proposal['owner'], proposal['handoff'], proposal['seq'])
        if active['selection'].get('ordered_setup') != ref or active['head_sha'] != request['handoff_head']:
            raise graph.GraphError('ordered setup publication ownership changed')
        if scopes.witness(db) != request['authority_witness']:
            raise graph.GraphError('ordered setup publication authority changed')
    if current and (workspace.snapshot(graph.ROOT) != proposal['baseline'] or runtime.binding(graph.build()) != proposal['source_binding']):
        raise graph.GraphError('ordered setup current publication source changed')
    # current=False is only the already-reserved exact effect after first file.
    # The existing dispatch-history fence validates ALL SQLite tables at every
    # intent/publication; it cannot grant a different stage or changed source.


def ordered_advance(directory, transaction, owner, handoff, seq, execution_id):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        row = _ordered_current(directory, transaction)
        request, progress = row['decoded_request'], row['decoded_progress']
        ordinal = len(progress['completed'])
        if ordinal >= len(ORDERED_TASKS):
            raise graph.GraphError('ordered setup already awaits final checks')
        item, scope, actual, source = _ordered_closed_execution(directory, execution_id)
        with runtime.connect(directory) as db:
            scopes.assert_closed(db)
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
        _ordered_proposal(row, actual['proposal'], ordinal)
        if (owner, handoff, seq) != (actual['proposal']['owner'], actual['proposal']['handoff'], actual['proposal']['seq']):
            raise graph.GraphError('ordered setup stage owner changed')
        if not _ordered_same_workspace(_ordered_expected(request, ordinal + 1), workspace.snapshot(graph.ROOT)) or runtime.binding(graph.build()) != source:
            raise graph.GraphError('ordered setup final stage images/source changed')
        done = {'scope': scope['id'], 'execution': execution_id, 'request_sha256': scope['request_sha'],
                'review_sha256': scope['response_sha'], 'closure_sha256': scope['closure_sha'], 'source': source}
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if _ordered_row(db) != row:
                raise graph.GraphError('ordered setup changed before advancement')
            _ordered_save(db, row, {**progress, 'completed': [*progress['completed'], done]})
        return {'state': 'ORDERED_SETUP_FINAL_CHECKS' if ordinal + 1 == len(ORDERED_TASKS) else 'ORDERED_SETUP_NEXT_STAGE',
                'transaction': transaction, 'completed': ordinal + 1, 'completion_authority': False}


def ordered_finish(directory, transaction, owner, handoff, seq):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        row = _ordered_current(directory, transaction)
        request, progress = row['decoded_request'], row['decoded_progress']
        if len(progress['completed']) != len(ORDERED_TASKS):
            raise graph.GraphError('ordered setup final checks require every closed stage')
        item, plan = check_context(directory, progress['completed'][-1]['execution'], owner, handoff, seq)
        attempts = {item['id']: item for item in runtime.rows(directory)}
        latest = {link['task']: attempts.get(link['attempt']) for link in item['current_checks']}
        if set(latest) != set(PLAN) or any(not runtime.admitted(directory, latest[task], plan['source']) for task in PLAN):
            raise graph.GraphError('ordered setup requires the final current complete joined pair')
        terminal_workspace = workspace.snapshot(graph.ROOT)
        if not _ordered_same_workspace(_ordered_expected(request, len(ORDERED_TASKS)), terminal_workspace):
            raise graph.GraphError('ordered setup final combined workspace changed')
        value = graph.build()
        if runtime.binding(value) != plan['source']:
            raise graph.GraphError('ordered setup final graph does not match its checked source')
        receipt = {'source': plan['source'], 'graph_sha256': graph.digest(value),
                   'execution': item['base']['id'], 'checks': {task: latest[task]['id'] for task in PLAN},
                   'completion_authority': False}
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            scopes.ownership(handoffs.current_record(db), owner, handoff, seq)
            if _ordered_row(db) != row or get(db, item['base']['id']) != item:
                raise graph.GraphError('ordered setup final evidence changed')
            if workspace.snapshot(graph.ROOT) != terminal_workspace:
                raise graph.GraphError('ordered setup final workspace changed before receipt')
            _ordered_save(db, row, {**progress, 'finished': receipt})
        return {'state': 'ORDERED_SETUP_VERIFIED', 'transaction': transaction, **receipt,
                'next': 'Renew current independent core evidence through ordinary primary selection.'}


def _ordered_finished(directory, row):
    request, progress = _ordered_replay(directory, row, historical=True)
    receipt = progress['finished']
    if not row['accepted'] or receipt is None:
        raise graph.GraphError('finished setup lacks its independent plan acceptance')
    item, scope, _, source = _ordered_closed_execution(directory, receipt['execution'])
    if source != receipt['source'] or scope['id'] != progress['completed'][-1]['scope']:
        raise graph.GraphError('finished setup lost its exact terminal source')
    plan = {'source': receipt['source'], 'epoch': request['epoch'], 'closure_sha': scope['closure_sha']}
    if not any(event['kind'] == 'CHECK_PLAN' and event['data'] == plan for event in item['events']):
        raise graph.GraphError('finished setup lost its original final joined plan')
    if any({'attempt': attempt, 'task': task} not in item['checks'] for task, attempt in receipt['checks'].items()):
        raise graph.GraphError('finished setup pair is not linked to its actual final execution')
    _ordered_historical_checks(directory, receipt['checks'], receipt['source'], request['epoch'])


def _ordered_unresolved_attempts(directory):
    # Historical RUNNING is unproven, never a pass. Only the latest attempt for
    # each task controls unresolved work; every recorded live group still fences.
    attempts = runtime.rows(directory)
    latest = {attempt['task']: attempt['id'] for attempt in attempts}
    return [attempt for attempt in attempts
            if runtime.group_alive(attempt.get('process_group'))
            or (latest[attempt['task']] == attempt['id'] and attempt['state'] == 'RUNNING')]


def ordered_selection(directory, *, include_handoff=True, include_scope=True, source_observation=None):
    with runtime.connect(directory) as db:
        row = _ordered_row(db)
        if row is None:
            return None
        active, opened = handoffs.current_record(db), scopes.opened(db)
    if row.get('correction') is not None and row['correction']['complete'] is None:
        return {'action': 'RECONCILE_ORDERED_CORRECTION', 'correction': row['correction']['id'],
                'automatic_retry': False, 'implementation_authority': False, 'completion_authority': False}
    if row['decoded_progress']['finished'] is not None:
        _ordered_finished(directory, row)
        return None
    if 'recovery' in row['decoded_progress']:
        if source_repair_pending(directory, row):
            return {'action': 'RECONCILE_ORDERED_SOURCE_REPAIR', 'transaction': row['id'],
                    'execution': row['decoded_progress']['recovery']['execution'],
                    'automatic_retry': False, 'implementation_authority': False, 'completion_authority': False}
        _ordered_recovered(directory, row)
        return None
    if source_observation is not None:
        # Retain the source actually preceding this decision; the primary
        # controller replays it terminally instead of adopting a later source.
        source_observation['binding'] = runtime.binding(graph.build())
    request, progress = _ordered_replay(directory, row)
    base = {'transaction': row['id'], 'implementation_authority': False, 'completion_authority': False}
    if not row['accepted']:
        return {**base, 'action': 'REVIEW_ORDERED_SETUP' if row['response'] is None else 'ORDERED_SETUP_REJECTED'}
    unfinished = _ordered_unresolved_attempts(directory)
    if unfinished:
        return {**base, 'action': 'OBSERVE_EXISTING_EXECUTION', 'attempts': [attempt['id'] for attempt in unfinished], 'automatic_restart': False}
    ordinal = len(progress['completed'])
    if ordinal == len(ORDERED_TASKS):
        if not _ordered_same_workspace(_ordered_expected(request, ordinal), workspace.snapshot(graph.ROOT)):
            raise graph.GraphError('ordered setup combined source changed before final checks')
        selected = recommendation(directory) if include_scope else None
        return selected or {**base, 'action': 'FINISH_ORDERED_SETUP', 'execution': progress['completed'][-1]['execution']}
    ref = _ordered_ref(row, ordinal)
    capability = _ORDERED_CAPABILITY.get() == (str(Path(directory).resolve()), row['id'], row['request_sha'], row['progress_sha'])
    if opened is not None:
        actual = graph.strict_json(opened['request'])
        _ordered_proposal(row, actual['proposal'], ordinal)
        if include_scope:
            selected = recommendation(directory)
            if selected is not None:
                return selected
            observed = scopes.observe(directory)
            return {**base, 'action': observed['state'], 'scope': observed,
                    'implementation_authority': observed['implementation_authority']}
        capability = True  # Only the exact persisted open stage can replay eligibility.
    if not capability:
        expected = _ordered_expected(request, ordinal)
        current = workspace.snapshot(graph.ROOT)
        if _ordered_same_workspace(_ordered_expected(request, ordinal + 1), current):
            return {**base, 'action': 'ADVANCE_ORDERED_SETUP', 'ordinal': ordinal}
        if not _ordered_same_workspace(expected, current):
            raise graph.GraphError('ordered setup stage workspace diverged; explicit reconciliation required')
        return {**base, 'action': 'PREPARE_ORDERED_SETUP_STAGE', 'node': ORDERED_TASKS[ordinal], 'ordinal': ordinal}
    if not _ordered_same_workspace(_ordered_expected(request, ordinal), workspace.snapshot(graph.ROOT)):
        raise graph.GraphError('ordered setup current stage source changed')
    value = graph.build()
    nodes, _, _ = graph.validate(value)
    node = nodes.get(ORDERED_TASKS[ordinal], {})
    if node.get('kind') != 'task' or node.get('authority') != 'engineering' or node.get('payload', {}).get('package') != 'GRAPH-SETUP':
        raise graph.GraphError('ordered setup current declaration changed')
    if not {change['path'] for change in request['stages'][ordinal]['changes']} <= set(node['payload']['write_paths']):
        raise graph.GraphError('ordered setup current task ownership no longer covers the exact stage')
    binding, sha = runtime.binding(value), graph.digest(value)
    if not include_handoff:
        return {**base, 'action': 'REVIEW_OR_DECOMPOSE', 'node': node['id'], 'graph_sha256': sha,
                'source_binding': binding, 'inputs': node['payload'], 'unresolved': node['gaps'],
                'authority': 'finite reviewed setup installation only', 'ordered_setup': ref}
    if active is None or active['owner'] != request['owner'] or active['node'] != node['id']:
        raise graph.GraphError('ordered setup scope requires actual selected ownership')
    if active['selection'].get('ordered_setup') != ref or active['source_binding'] != binding:
        raise graph.GraphError('ordered setup stage must be rebound before preparing scope')
    with runtime.connect(directory) as db:
        findings = handoffs.task_findings(db, active['node'], active['finding_nodes'])
    return {**base, 'action': 'RESUME_HANDOFF', 'node': node['id'], 'graph_sha256': sha,
            'handoff': {**{key: value for key, value in active.items() if key not in {'graph', 'head_sha'}},
                        'state': 'RESUMABLE', 'impact': None, 'findings': findings}, 'ordered_setup': ref}


# A failed final check may release only the ordered scheduling fence. The
# original three stages and their failed attempt remain immutable history.
ORDERED_RECOVERY_KIND = 'ORDERED_SETUP_RELEASED_TO_REPAIR_V1'


def _ordered_recovery_shape(progress):
    receipt = progress['recovery']
    fields = {'kind', 'prior_progress_sha256', 'execution', 'source', 'epoch',
              'owner', 'handoff', 'seq', 'head_sha256', 'failed_attempt',
              'attempt_sha256', 'failure_evidence', 'workspace_sha256',
              'reason', 'completion_authority'}
    if (progress['finished'] is not None or len(progress['completed']) != len(ORDERED_TASKS)
            or len(progress['bindings']) != len(ORDERED_TASKS)
            or not isinstance(receipt, dict) or set(receipt) not in (fields, fields | {'source_repair'})
            or receipt['kind'] != ORDERED_RECOVERY_KIND
            or receipt['completion_authority'] is not False
            or type(receipt['seq']) is not int or receipt['seq'] < 0
            or receipt['execution'] != progress['completed'][-1]['execution']):
        raise graph.GraphError('ordered setup recovery disposition contract changed')
    for name in ('prior_progress_sha256', 'source', 'epoch', 'head_sha256',
                 'attempt_sha256', 'workspace_sha256'):
        if not digest_value(receipt[name]):
            raise graph.GraphError('ordered setup recovery digest changed')
    for name in ('execution', 'handoff', 'failed_attempt'):
        identifier(receipt[name])
    if 'source_repair' in receipt:
        ref = receipt['source_repair']
        if (not isinstance(ref, dict) or set(ref) != {'request_id', 'request_sha256', 'producer_sha256'}
                or not digest_value(ref['request_sha256']) or not digest_value(ref['producer_sha256'])):
            raise graph.GraphError('ordered recovery source-repair reference changed')
        identifier(ref['request_id'])
    handoffs.owner_name(receipt['owner'])
    handoffs.text(receipt['reason'], 'ordered setup recovery reason')
    evidence = receipt['failure_evidence']
    if (not isinstance(evidence, dict) or set(evidence) != {
            'state', 'log_sha256', 'result_sha256', 'missing_result'}
            or evidence['state'] != 'FAILED' or evidence['missing_result'] is not False
            or not digest_value(evidence['log_sha256']) or not digest_value(evidence['result_sha256'])):
        raise graph.GraphError('ordered setup recovery requires a retained definite failure')
    prior = {key: value for key, value in progress.items() if key != 'recovery'}
    if hashlib.sha256(json.dumps(prior, sort_keys=True).encode()).hexdigest() != receipt['prior_progress_sha256']:
        raise graph.GraphError('ordered setup recovery changed original stage progress')
    return receipt


def _ordered_recovery_workspace(value):
    return graph.digest({key: value[key] for key in
        ('schema_version', 'root', 'git', 'files', 'ignore_inputs')})


def _ordered_recovered(directory, row):
    # End replay at the original final stage. Later ordinary reviewed repairs
    # may change current source, inventory and ownership, not these proofs.
    request, progress = _ordered_replay(directory, row, historical=True)
    receipt = _ordered_recovery_shape(progress)
    if not row['accepted']:
        raise graph.GraphError('ordered recovery lost its independent plan acceptance')
    item, scope, _, source = _ordered_closed_execution(directory, receipt['execution'])
    base = item['base']
    plan = {'source': receipt['source'], 'epoch': receipt['epoch'], 'closure_sha': scope['closure_sha']}
    if (source != receipt['source'] or scope['id'] != progress['completed'][-1]['scope']
            or receipt['epoch'] != request['epoch']
            or (receipt['owner'], receipt['handoff'], receipt['seq'], receipt['head_sha256']) !=
               (base['owner'], base['handoff'], base['seq'], base['head'])
            or receipt['workspace_sha256'] != _ordered_recovery_workspace(_ordered_expected(request, len(ORDERED_TASKS)))
            or not any(event['kind'] == 'CHECK_PLAN' and event['data'] == plan for event in item['events'])):
        raise graph.GraphError('ordered recovery lost its exact final execution/source/ownership')
    attempt = next((candidate for candidate in runtime.rows(directory) if candidate['id'] == receipt['failed_attempt']), None)
    if (attempt is None or graph.digest(attempt) != receipt['attempt_sha256']
            or attempt['task'] not in PLAN or attempt['state'] != 'FAILED'
            or attempt['binding'] != receipt['source']
            or type(attempt['exit_code']) is not int or attempt['exit_code'] == 0
            or {'attempt': attempt['id'], 'task': attempt['task']} not in item['checks']):
        raise graph.GraphError('ordered recovery lost its actual linked terminal failed attempt')
    evidence = receipt['failure_evidence']
    if (attempt['log_sha'] != evidence['log_sha256'] or attempt['report_sha'] != evidence['result_sha256']
            or any(hashlib.sha256(runtime.artifact(directory, attempt, name).read_bytes()).hexdigest() != evidence[key]
                   for name, key in (('output.log', 'log_sha256'), ('result.json', 'result_sha256')))):
        raise graph.GraphError('ordered recovery retained failure artifacts changed')
    # failure_evidence validated the then-current planned case inventory at
    # creation. Historical replay pins those exact artifacts, not a later suite.
    return receipt


def ordered_recover(directory, transaction, owner, handoff, seq, failed_attempt, reason, *, source_repair=None):
    directory = runtime.safe_directory(directory)
    identifier(transaction)
    identifier(failed_attempt)
    reason = handoffs.text(reason, 'ordered setup recovery reason')
    from scripts.masterpiece import control_plane as canonical
    with _correction_lease(directory), ExitStack() as capture_stack:
        if _ordered_unresolved_attempts(directory) or live_groups(directory):
            raise graph.GraphError('ordered recovery refuses live or unresolved processes')
        row = _ordered_current(directory, transaction)
        request, progress = row['decoded_request'], row['decoded_progress']
        if len(progress['completed']) != len(ORDERED_TASKS):
            raise graph.GraphError('ordered recovery requires every stage applied, closed and advanced')
        with runtime.connect(directory) as db:
            scopes.assert_closed(db)
            retained = records(db)
            if any(run['open'] or not run['sealed'] for item in retained for run in item['dispatches']):
                raise graph.GraphError('ordered recovery refuses unresolved publication history')
            witness = scopes.witness(db)
        item, plan = check_context(directory, progress['completed'][-1]['execution'], owner, handoff, seq)
        attempts = runtime.rows(directory)
        attempt = next((candidate for candidate in attempts if candidate['id'] == failed_attempt), None)
        if (attempt is None or attempt['task'] not in PLAN or attempt['state'] != 'FAILED'
                or next((candidate['id'] for candidate in reversed(attempts) if candidate['task'] == attempt['task']), None) != failed_attempt
                or {'attempt': failed_attempt, 'task': attempt['task']} not in item['current_checks']):
            raise graph.GraphError('ordered recovery requires the latest joined definite failed attempt')
        captures = [capture_stack.enter_context(canonical.RetainedFileCapture(
            runtime.artifact(directory, attempt, name), 'ordered recovery failure ' + name, attempt[key]))
            for name, key in (('output.log', 'log_sha'), ('result.json', 'report_sha'))]
        failure = repairs.failure_evidence(directory, attempt, plan['source'])
        terminal_workspace = workspace.snapshot(graph.ROOT)
        if (not _ordered_same_workspace(_ordered_expected(request, len(ORDERED_TASKS)), terminal_workspace)
                or plan['source'] != progress['completed'][-1]['source'] or plan['epoch'] != request['epoch']):
            raise graph.GraphError('ordered recovery final source/workspace/generation changed')
        if source_repair is not None:
            source_repair = source_repair_reference(directory, source_repair, row, item, plan,
                                                   owner, handoff, seq, failed_attempt)
            captures.append(capture_stack.enter_context(canonical.RetainedFileCapture(
                runtime.checked_file(directory, 'ordered-source-repair-' + source_repair['request_id'] + '.json'),
                'ordered recovery prepared source-repair request', source_repair['request_sha256'])))
        receipt = {'kind': ORDERED_RECOVERY_KIND, 'prior_progress_sha256': row['progress_sha'],
            'execution': item['base']['id'], 'source': plan['source'], 'epoch': plan['epoch'],
            'owner': owner, 'handoff': handoff, 'seq': seq, 'head_sha256': item['base']['head'],
            'failed_attempt': failed_attempt, 'attempt_sha256': graph.digest(attempt),
            'failure_evidence': failure, 'workspace_sha256': _ordered_recovery_workspace(terminal_workspace),
            'reason': reason, 'completion_authority': False}
        if source_repair is not None:
            receipt['source_repair'] = source_repair
        changed = {**progress, 'recovery': receipt}
        _ordered_recovered(directory, {**row, 'decoded_progress': changed})
        if _ordered_unresolved_attempts(directory) or live_groups(directory):
            raise graph.GraphError('ordered recovery process custody changed')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
            if (_ordered_row(db) != row or get(db, item['base']['id']) != item
                    or records(db) != retained or scopes.witness(db) != witness
                    or repairs.recovery_epoch(db) != plan['epoch']):
                raise graph.GraphError('ordered recovery control or evidence changed')
            if workspace.snapshot(graph.ROOT) != terminal_workspace:
                raise graph.GraphError('ordered recovery workspace changed before disposition')
            for capture in captures:
                capture.assert_unchanged(allow_parent_metadata_changes=True)
            _ordered_save(db, row, changed)
        return {'state': 'ORDERED_SETUP_RELEASED_TO_REPAIR', 'transaction': transaction,
                'recovery': receipt, 'completion_authority': False,
                'next': ('Complete the exact reviewed source repair before ordinary selection.' if source_repair is not None
                         else 'Use ordinary primary selection and independently reviewed exact repair scope.')}


# One finite reviewed correction of an accepted, unstarted setup transaction.
# Original plan/scope/attempt rows are never updated by this producer.
CORRECTION_KIND = 'ORDERED_SETUP_CORRECTION_V1'
CORRECTION_PATHS = frozenset({
    'scripts/masterpiece/graph_execution.py', 'scripts/masterpiece/engineering_graph.py',
    'scripts/masterpiece/graph_controller.py', 'scripts/masterpiece/graph_completion.py',
    'scripts/masterpiece/test_graph_execution.py', 'docs/architecture/ENGINEERING_GRAPH.md',
})
CORRECTION_SCHEMA = {
    'graph_ordered_corrections': 'CREATE TABLE graph_ordered_corrections (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL)',
    'graph_ordered_correction_events': 'CREATE TABLE graph_ordered_correction_events (correction TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, previous_sha TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(correction,seq))',
}
_CORRECTION_AUTHORITY = ContextVar('ordered_correction_authority', default=None)
_CORRECTION_LEASE = ContextVar('ordered_correction_lease', default=None)


@contextmanager
def correction_session(directory):
    # Only the reviewed bootstrap uses this across actual request/review. It
    # keeps old installed writers fenced before the new journal reader exists.
    directory = runtime.safe_directory(directory)
    if _CORRECTION_LEASE.get() is not None:
        raise graph.GraphError('nested correction sessions are not admitted')
    with runtime.lease(directory) as descriptor:
        token = _CORRECTION_LEASE.set((str(directory), descriptor))
        try:
            yield
        finally:
            _CORRECTION_LEASE.reset(token)


@contextmanager
def _correction_lease(directory):
    held = _CORRECTION_LEASE.get()
    if held is None:
        with runtime.lease(directory) as descriptor:
            yield descriptor
        return
    if held[0] != str(Path(directory).resolve()):
        raise graph.GraphError('correction session belongs to different evidence')
    opened = os.fstat(held[1])
    path = runtime.checked_file(directory, 'execution.lock').lstat()
    if (opened.st_dev, opened.st_ino) != (path.st_dev, path.st_ino):
        raise graph.GraphError('correction inherited lease identity changed')
    yield held[1]


def _correction_record(db):
    definitions = dict(db.execute("SELECT name,sql FROM sqlite_master WHERE type='table'"))
    present = set(definitions) & set(CORRECTION_SCHEMA)
    if not present:
        return None
    if present != set(CORRECTION_SCHEMA) or any(' '.join(definitions[name].split()) != sql for name, sql in CORRECTION_SCHEMA.items()):
        raise graph.GraphError('ordered correction schema is partial or changed')
    rows = list(db.execute('SELECT * FROM graph_ordered_corrections'))
    if len(rows) != 1:
        raise graph.GraphError('ordered correction permits one immutable request only')
    row = dict(rows[0])
    if hashlib.sha256(row['request'].encode()).hexdigest() != row['request_sha']:
        raise graph.GraphError('ordered correction retained request changed')
    request = graph.strict_json(row['request'])
    fields = {'id', 'kind', 'original', 'owner', 'reviewer', 'handoff', 'seq', 'head',
              'baseline', 'source_binding', 'graph_sha256', 'authority_witness', 'epoch',
              'capsule', 'effective_baseline', 'stages', 'producer_sha256', 'control', 'exclusions'}
    if (not isinstance(request, dict) or set(request) != fields or request['id'] != identifier(row['id'])
            or request['kind'] != CORRECTION_KIND or request['owner'] == request['reviewer']
            or request['exclusions'] != ORDERED_EXCLUSIONS or not digest_value(request['producer_sha256'])
            or type(request['seq']) is not int or request['seq'] < 0):
        raise graph.GraphError('invalid closed ordered correction request')
    original = _ordered_original_row(db)
    if (original is None or not original['accepted'] or request['original'] != {
            'id': original['id'], 'request_sha256': original['request_sha'],
            'review_sha256': original['response_sha']}
            or request['baseline'] != original['decoded_request']['baseline']
            or request['source_binding'] != original['decoded_request']['source_binding']
            or request['graph_sha256'] != original['decoded_request']['graph_sha256']
            or request['authority_witness'] != original['decoded_request']['authority_witness']
            or request['epoch'] != original['decoded_request']['epoch']
            or request['owner'] != original['decoded_request']['owner']):
        raise graph.GraphError('ordered correction lost its unchanged accepted original')
    workspace.compare(request['baseline'], request['capsule'], request['baseline'])
    if (set(change['path'] for change in request['capsule']['changes']) != CORRECTION_PATHS
            or any(change['before'] is None or change['after'] is None for change in request['capsule']['changes'])
            or request['effective_baseline'] != _correction_baseline(request['baseline'], request['capsule'])):
        raise graph.GraphError('ordered correction scope/baseline changed')
    stages = _correction_stages(original['decoded_request'], request['effective_baseline'],
        request['capsule'], [{'task': stage['task'], 'changes': [
            {'path': change['path'], 'after_base64': change['after_base64']} for change in stage['changes']]}
            for stage in request['stages']])
    if stages != request['stages']:
        raise graph.GraphError('ordered correction stage identities changed')
    events, previous, accepted, started, cursor, intent, complete = [], row['request_sha'], None, None, 0, None, None
    for index, item in enumerate(db.execute('SELECT * FROM graph_ordered_correction_events ORDER BY rowid')):
        item = dict(item)
        data = graph.strict_json(item['payload'])
        if (item['correction'] != row['id'] or item['seq'] != index or item['previous_sha'] != previous
                or item['sha'] != event_digest(row['id'], index, item['kind'], data, previous)):
            raise graph.GraphError('ordered correction event chain changed')
        kind = item['kind']
        if kind == 'REVIEW' and index == 0 and set(data) == {'raw', 'sha256'}:
            if hashlib.sha256(data['raw'].encode()).hexdigest() != data['sha256']:
                raise graph.GraphError('ordered correction review bytes changed')
            accepted = _correction_review(graph.strict_json(data['raw']), request, row['request_sha'])
        elif kind == 'START' and accepted and complete is None and set(data) == {'pid', 'birth', 'reconcile', 'previous_head'}:
            if (type(data['pid']) is not int or data['pid'] <= 1 or not isinstance(data['birth'], str) or not data['birth']
                    or type(data['reconcile']) is not bool or data['previous_head'] != previous
                    or data['reconcile'] != (started is not None)):
                raise graph.GraphError('ordered correction producer custody changed')
            started = data
        elif kind == 'INTENT' and started and complete is None and intent is None and set(data) == {'index'} and type(data['index']) is int and data['index'] == cursor:
            if cursor >= len(request['capsule']['changes']):
                raise graph.GraphError('ordered correction publication exceeds exact capsule')
            intent = cursor
        elif kind == 'PUBLISHED' and started and complete is None and set(data) == {'index'} and type(data['index']) is int and data['index'] == intent == cursor:
            cursor += 1
            intent = None
        elif kind == 'OBSERVER' and started and complete is None and cursor == len(request['capsule']['changes']) and intent is None and set(data) == {'dispatch', 'pid', 'birth', 'program_sha256', 'outputs'}:
            identifier(data['dispatch'])
            if (type(data['pid']) is not int or data['pid'] <= 1 or not isinstance(data['birth'], str) or not data['birth']
                    or not digest_value(data['program_sha256']) or data['outputs'] != ['ordered-correction-' + data['dispatch'] + '.json', 'ordered-correction-' + data['dispatch'] + '.stderr']):
                raise graph.GraphError('correction observer custody changed')
        elif kind == 'COMPLETE' and started and cursor == len(request['capsule']['changes']) and intent is None and complete is None and set(data) == {'source_binding', 'graph_sha256', 'workspace_sha256', 'effective_plan_sha256', 'observer'}:
            if any(not digest_value(data[key]) for key in ('source_binding', 'graph_sha256', 'workspace_sha256', 'effective_plan_sha256')):
                raise graph.GraphError('ordered correction final source identity changed')
            observer = data['observer']
            if (not events or events[-1]['kind'] != 'OBSERVER' or not isinstance(observer, dict)
                    or set(observer) != {'argv', 'program_sha256', 'exit_code', 'quiescent', 'stdout', 'stderr', 'stdout_sha256', 'stderr_sha256'}
                    or observer['exit_code'] != 0 or observer['quiescent'] is not True
                    or observer['program_sha256'] != events[-1]['data']['program_sha256']
                    or observer['program_sha256'] != next(change['after']['sha256'] for change in request['capsule']['changes'] if change['path'] == 'scripts/masterpiece/graph_execution.py')
                    or any(hashlib.sha256(observer[key].encode()).hexdigest() != observer[key + '_sha256'] for key in ('stdout', 'stderr'))):
                raise graph.GraphError('correction terminal observer bytes/custody changed')
            terminal = graph.strict_json(observer['stdout'])
            if (terminal.get('journal_head') != previous or terminal.get('correction') != row['id']
                    or terminal.get('request_sha256') != row['request_sha']
                    or terminal.get('observed') != {key: data[key] for key in ('source_binding', 'graph_sha256', 'workspace_sha256')}):
                raise graph.GraphError('correction terminal source not bound to fresh observer')
            directory = Path(next(item[2] for item in db.execute('PRAGMA database_list') if item[1] == 'main')).parent
            for name, key in zip(events[-1]['data']['outputs'], ('stdout', 'stderr')):
                path = runtime.checked_file(directory, name)
                identity = workspace.identity(path)
                if identity is None or identity['size'] > 2 * 1024 * 1024 or path.read_bytes() != observer[key].encode() or workspace.identity(path) != identity:
                    raise graph.GraphError('correction terminal observer artifact changed')
            complete = data
        else:
            raise graph.GraphError('invalid ordered correction event ordering')
        events.append({**item, 'data': data})
        previous = item['sha']
    return {**row, 'decoded_request': request, 'events': events, 'head': previous,
            'accepted': accepted, 'started': started, 'cursor': cursor, 'intent': intent, 'complete': complete}


def _correction_baseline(baseline, capsule):
    result = {**baseline, 'files': dict(baseline['files'])}
    for change in capsule['changes']:
        result['files'][change['path']] = change['after']
    return result


def _correction_stages(original, baseline, capsule, inputs):
    if not isinstance(inputs, list) or len(inputs) != len(ORDERED_TASKS):
        raise graph.GraphError('correction must retain all three original stages')
    files, contents, result = dict(baseline['files']), {}, []
    for stage in original['stages']:
        for change in stage['changes']:
            contents.setdefault(change['path'], change['before_base64'])
    for change in capsule['changes']:
        contents[change['path']] = change['after_base64']
    for old, value in zip(original['stages'], inputs):
        if (not isinstance(value, dict) or set(value) != {'task', 'changes'} or value['task'] != old['task']
                or not isinstance(value['changes'], list) or len(value['changes']) != len(old['changes'])):
            raise graph.GraphError('correction cannot change stage order, ownership or membership')
        changes = []
        for prior, item in zip(old['changes'], value['changes']):
            if (not isinstance(item, dict) or set(item) != {'path', 'after_base64'} or item['path'] != prior['path']
                    or (item['path'] not in CORRECTION_PATHS and item['after_base64'] != prior['after_base64'])):
                raise graph.GraphError('correction changed an unrelated frozen stage image')
            path, encoded = item['path'], item['after_base64']
            if not isinstance(encoded, str) or len(encoded) > max(3 * 1024 * 1024, workspace.encoded_bound(path)):
                raise graph.GraphError('correction requires bounded regular after-images')
            data = base64.b64decode(encoded, validate=True)
            if base64.b64encode(data).decode() != encoded:
                raise graph.GraphError('correction stage base64 is not canonical')
            before = files.get(path)
            original_bytes = None if contents[path] is None else base64.b64decode(contents[path], validate=True)
            if workspace.after_identity(original_bytes, before, baseline['git']['object_format'], path=path) != before:
                raise graph.GraphError('correction stage before-image chain changed')
            after = workspace.after_identity(data, before, baseline['git']['object_format'], path=path)
            if after == before:
                raise graph.GraphError('correction stage has a no-op')
            changes.append({'path': path, 'before': before, 'after': after,
                            'before_base64': contents[path], 'after_base64': encoded})
            files[path], contents[path] = after, encoded
        result.append({'ordinal': old['ordinal'], 'task': old['task'], 'changes': changes})
    return result


def _correction_review(response, request, sha):
    required = {'request_id', 'request_sha256', 'reviewer', 'decision', 'changes', 'stages', 'findings', 'limitations', 'exclusions'}
    if not isinstance(response, dict) or set(response) != required:
        raise graph.GraphError('invalid exact correction review fields')
    common = {key: value for key, value in response.items() if key != 'stages'}
    surrogate = {'id': request['id'], 'reviewer': request['reviewer'], 'proposal': {
        'kind': 'ENGINEERING_PROPOSAL_ONLY', 'capsule': request['capsule']}}
    # The ordinary scope validator retains per-image dirty-preservation semantics.
    common['exclusions'] = policy.exclusions(surrogate)
    accepted = policy.review(common, surrogate, sha)
    stage_response = {key: value for key, value in response.items() if key != 'changes'}
    stages_accepted = _ordered_review(stage_response, request, sha)
    if accepted != stages_accepted:
        raise graph.GraphError('correction review dispositions disagree')
    return accepted


def _correction_effective(original, record):
    request, final = record['decoded_request'], record['complete']
    if final is None:
        raise graph.GraphError('ordered correction is not terminal')
    effective = {**original['decoded_request'], 'baseline': request['effective_baseline'],
                 'stages': request['stages'], 'source_binding': final['source_binding'], 'graph_sha256': final['graph_sha256']}
    if (graph.digest(effective) != final['effective_plan_sha256']
            or _correction_workspace_sha(request['effective_baseline']) != final['workspace_sha256']):
        raise graph.GraphError('ordered correction effective plan identity changed')
    return effective


def _ordered_row(db):
    original = _ordered_original_row(db)
    correction = _correction_record(db)
    if correction is None:
        return original
    result = {**original, 'correction': correction}
    if correction['complete'] is not None:
        result['decoded_request'] = _correction_effective(original, correction)
        result['correction_reference'] = {'id': correction['id'], 'request_sha256': correction['request_sha'],
            'review_sha256': correction['events'][0]['data']['sha256'],
            'effective_plan_sha256': correction['complete']['effective_plan_sha256']}
    return result


def _correction_append(directory, record, kind, data):
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        current = _correction_record(db)
        if current != record:
            raise graph.GraphError('ordered correction journal CAS changed')
        seq = len(record['events'])
        sha = event_digest(record['id'], seq, kind, data, record['head'])
        db.execute('INSERT INTO graph_ordered_correction_events VALUES (?,?,?,?,?,?)',
            (record['id'], seq, kind, json.dumps(data, sort_keys=True), record['head'], sha))
        return _correction_record(db)


def _correction_idle(directory):
    with runtime.connect(directory) as db:
        record = _correction_record(db)
    if record is not None and record['complete'] is None and _CORRECTION_AUTHORITY.get() != (str(Path(directory).resolve()), record['id']):
        raise graph.GraphError('ordered correction pending/partial; explicit reviewed correction continuation required')


def _correction_control(directory):
    from scripts.masterpiece import graph_controller
    value = graph_controller.control_snapshot(directory)
    for name in CORRECTION_SCHEMA:
        value.pop(name, None)
    return graph.strict_json(json.dumps(value, sort_keys=True))


def _correction_preconditions(directory, original, request=None):
    if original is None or not original['accepted'] or original['decoded_progress'] != {'bindings': [], 'completed': [], 'finished': None}:
        raise graph.GraphError('ordered correction requires an accepted zero-stage transaction')
    with runtime.connect(directory) as db:
        if not db.in_transaction:
            db.execute('BEGIN')
        if _ordered_original_row(db) != original:
            raise graph.GraphError('ordered correction original zero-stage control changed')
    _ordered_replay(directory, original)
    if request is not None and _correction_control(directory) != request['control']:
        raise graph.GraphError('ordered correction non-journal control changed')
    if _ordered_unresolved_attempts(directory):
        raise graph.GraphError('ordered correction refuses latest unresolved attempts or any live group')
    handoffs.assert_no_processes(directory)
    with runtime.connect(directory) as db:
        active = handoffs.current_record(db)
        scopes.assert_closed(db)
        if request is not None:
            scopes.ownership(active, request['owner'], request['handoff'], request['seq'])
            if active['head_sha'] != request['head']:
                raise graph.GraphError('ordered correction handoff head changed')
    return active


def correction_prepare(directory, owner, reviewer, handoff, seq, data):
    directory = runtime.safe_directory(directory)
    fields = {'transaction', 'original_request_sha256', 'original_review_sha256', 'changes', 'stages', 'producer_sha256'}
    if not isinstance(data, dict) or set(data) != fields or owner == reviewer or not digest_value(data['producer_sha256']):
        raise graph.GraphError('correction requires exact original plan, producer and independent review')
    handoffs.owner_name(reviewer)
    with _correction_lease(directory):
        with runtime.connect(directory) as db:
            if _correction_record(db) is not None:
                raise graph.GraphError('ordered correction is one-use; existing request preserved')
            original = _ordered_original_row(db)
        active = _correction_preconditions(directory, original)
        scopes.ownership(active, owner, handoff, seq)
        if (original['id'], original['request_sha'], original['response_sha']) != (data['transaction'], data['original_request_sha256'], data['original_review_sha256']):
            raise graph.GraphError('ordered correction original plan hashes changed')
        baseline = workspace.snapshot(graph.ROOT)
        value = graph.build()
        if (baseline != original['decoded_request']['baseline'] or runtime.binding(value) != original['decoded_request']['source_binding']
                or graph.digest(value) != original['decoded_request']['graph_sha256']):
            raise graph.GraphError('ordered correction current original source/workspace changed')
        changes = data['changes']
        if (not isinstance(changes, list) or len(changes) != len(CORRECTION_PATHS)
                or any(not isinstance(item, dict) or set(item) != {'path', 'after_base64'} for item in changes)
                or {item['path'] for item in changes} != CORRECTION_PATHS):
            raise graph.GraphError('ordered correction requires only its six fixed control paths')
        nodes = graph.validate(value)[0]
        if not CORRECTION_PATHS <= set(nodes['GRAPH-TASKS']['payload']['write_paths']):
            raise graph.GraphError('ordered correction exceeds current TASKS ownership')
        capsule = workspace.propose(baseline, sorted(CORRECTION_PATHS), {
            item['path']: base64.b64decode(item['after_base64'], validate=True) for item in changes})
        effective = _correction_baseline(baseline, capsule)
        stages = _correction_stages(original['decoded_request'], effective, capsule, data['stages'])
        request = {'id': str(uuid.uuid4()), 'kind': CORRECTION_KIND,
            'original': {'id': original['id'], 'request_sha256': original['request_sha'], 'review_sha256': original['response_sha']},
            'owner': owner, 'reviewer': reviewer, 'handoff': handoff, 'seq': seq, 'head': active['head_sha'],
            'baseline': baseline, 'source_binding': runtime.binding(value), 'graph_sha256': graph.digest(value),
            'authority_witness': original['decoded_request']['authority_witness'], 'epoch': original['decoded_request']['epoch'],
            'capsule': capsule, 'effective_baseline': effective, 'stages': stages,
            'producer_sha256': data['producer_sha256'], 'control': _correction_control(directory), 'exclusions': ORDERED_EXCLUSIONS}
        raw = json.dumps(request, sort_keys=True)
        if workspace.snapshot(graph.ROOT) != baseline or runtime.binding(graph.build()) != request['source_binding']:
            raise graph.GraphError('ordered correction preparation source race')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if _ordered_original_row(db) != original or _correction_record(db) is not None:
                raise graph.GraphError('ordered correction preparation control race')
            owned(db, {'handoff': handoff, 'owner': owner, 'head': active['head_sha']}, owner, handoff, seq)
            if scopes.witness(db) != request['authority_witness']:
                raise graph.GraphError('ordered correction preparation witness race')
            for sql in CORRECTION_SCHEMA.values():
                db.execute(sql)
            db.execute('INSERT INTO graph_ordered_corrections VALUES (?,?,?)',
                (request['id'], raw, hashlib.sha256(raw.encode()).hexdigest()))
            _correction_record(db)
        return {'state': 'ORDERED_CORRECTION_REVIEW_PENDING', 'request': request,
                'request_sha256': hashlib.sha256(raw.encode()).hexdigest(), 'completion_authority': False}


def _correction_workspace(record):
    request = record['decoded_request']
    actual = workspace.snapshot(graph.ROOT)
    comparison = workspace.compare(request['baseline'], request['capsule'], actual)
    if comparison['violations']:
        raise graph.GraphError('ordered correction unknown/torn/outside/Git/index change')
    for index, change in enumerate(request['capsule']['changes']):
        image = actual['files'].get(change['path'])
        allowed = [change['after']] if index < record['cursor'] else [change['before']]
        if index == record['intent']:
            allowed.append(change['after'])
        if image not in allowed:
            raise graph.GraphError('ordered correction images do not match journal prefix')
    return actual


def correction_status(directory):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        record = _correction_record(db)
        original = _ordered_original_row(db)
    if record is None:
        raise graph.GraphError('ordered correction missing')
    if record['complete'] is not None:
        effective = _correction_effective(original, record)
        return {'state': 'ORDERED_CORRECTION_COMPLETE', 'correction': record['id'],
                'request_sha256': record['request_sha'], 'review_sha256': record['events'][0]['data']['sha256'],
                'effective_plan_sha256': graph.digest(effective), 'effective_plan': effective,
                'original_request_sha256': original['request_sha'], 'journal_head': record['head'], 'completion_authority': False}
    actual = _correction_workspace(record)
    state = 'ORDERED_CORRECTION_REVIEW_PENDING' if record['accepted'] is None else 'ORDERED_CORRECTION_REJECTED' if not record['accepted'] else 'ORDERED_CORRECTION_RECONCILE_REQUIRED'
    result = {'state': state, 'correction': record['id'], 'request_sha256': record['request_sha'],
              'journal_head': record['head'], 'cursor': record['cursor'], 'intent': record['intent'], 'completion_authority': False}
    if record['accepted'] and record['cursor'] == len(record['decoded_request']['capsule']['changes']) and record['intent'] is None:
        # Called in a fresh primary process after self-publication. No mutation.
        value = graph.build()
        result['observed'] = {'source_binding': runtime.binding(value), 'graph_sha256': graph.digest(value),
                              'workspace_sha256': _correction_workspace_sha(actual)}
    return result


def _correction_pid_exists(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def correction_apply(directory, request_id, request_sha, review_sha, path, *, reconcile=False):
    directory = runtime.safe_directory(directory)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError('correction review must be directly in canonical private evidence')
    raw = path.read_bytes()
    if len(raw) > 512 * 1024 or hashlib.sha256(raw).hexdigest() != review_sha:
        raise graph.GraphError('correction review raw hash/size changed')
    with runtime.connect(directory) as db:
        record = _correction_record(db)
    if record is None or (record['id'], record['request_sha']) != (request_id, request_sha) or record['complete'] is not None:
        raise graph.GraphError('correction request missing, changed or already complete')
    token = _CORRECTION_AUTHORITY.set((str(directory), record['id']))
    try:
        with _correction_lease(directory) as lease:
            with runtime.connect(directory) as db:
                if _correction_record(db) != record:
                    raise graph.GraphError('correction control changed before lease')
                original = _ordered_original_row(db)
            request = record['decoded_request']
            _correction_preconditions(directory, original, request)
            if record['started'] is not None:
                old = record['started']
                birth = runtime.process_birth(old['pid'])
                # Absent PID is quiescent; missing/unchanged birth on a live PID is not.
                if not reconcile or birth == old['birth'] or (birth is None and _correction_pid_exists(old['pid'])):
                    raise graph.GraphError('correction producer remains live/unknown or requires explicit reconciliation')
            for event in record['events']:
                if event['kind'] == 'OBSERVER':
                    observer = event['data']
                    birth = runtime.process_birth(observer['pid'])
                    if runtime.group_alive(observer['pid']) and (birth is None or birth == observer['birth']):
                        raise graph.GraphError('correction observer descendants remain live/unverifiable')
            if record['started'] is None and reconcile:
                raise graph.GraphError('correction has no interrupted publication to reconcile')
            accepted = _correction_review(graph.strict_json(raw), request, request_sha)
            if record['events']:
                if record['events'][0]['data'] != {'raw': raw.decode(), 'sha256': review_sha}:
                    raise graph.GraphError('correction original independent review changed')
            else:
                if reconcile:
                    raise graph.GraphError('correction reconciliation cannot introduce review')
                record = _correction_append(directory, record, 'REVIEW', {'raw': raw.decode(), 'sha256': review_sha})
            if not accepted:
                return {'state': 'ORDERED_CORRECTION_REJECTED', 'completion_authority': False}
            _correction_workspace(record)
            if not reconcile and runtime.binding(graph.build()) != request['source_binding']:
                raise graph.GraphError('correction current source/toolchain changed before publication')
            birth = runtime.process_birth(os.getpid())
            if not birth:
                raise graph.GraphError('correction producer birth unavailable')
            record = _correction_append(directory, record, 'START', {'pid': os.getpid(), 'birth': birth,
                'reconcile': reconcile, 'previous_head': record['head']})
            algorithm = request['baseline']['git']['object_format']
            for index in range(record['cursor'], len(request['capsule']['changes'])):
                change = request['capsule']['changes'][index]
                _correction_preconditions(directory, original, request)
                _correction_workspace(record)
                if record['intent'] is None:
                    record = _correction_append(directory, record, 'INTENT', {'index': index})
                target = graph.ROOT / change['path']
                workspace.canonical_path(graph.ROOT, change['path'])
                image = workspace.identity(target, algorithm)
                if image == change['before']:
                    # Use the existing executor's same-filesystem retained-E
                    # staging pattern. A crash leaves exact bytes outside source.
                    temp = runtime.checked_file(directory, 'ordered-correction-' + record['id'] + '-' + str(index) + '.after')
                    if not temp.exists():
                        descriptor = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
                        with os.fdopen(descriptor, 'wb') as stream:
                            stream.write(base64.b64decode(change['after_base64'], validate=True))
                            os.fchmod(stream.fileno(), change['after']['mode'])
                            stream.flush()
                            os.fsync(stream.fileno())
                        sync_directory(directory)
                    elif not reconcile:
                        raise graph.GraphError('correction staging already exists; no implicit retry')
                    if workspace.identity(temp, algorithm) != change['after'] or workspace.identity(target, algorithm) != change['before']:
                        raise graph.GraphError('correction staging/target changed before publication')
                    _correction_preconditions(directory, original, request)
                    _correction_workspace(record)
                    with runtime.connect(directory) as db:
                        if _correction_record(db) != record:
                            raise graph.GraphError('correction journal changed at publication boundary')
                    workspace.canonical_path(graph.ROOT, change['path'])
                    if workspace.identity(temp, algorithm) != change['after'] or workspace.identity(target, algorithm) != change['before']:
                        raise graph.GraphError('correction images changed at publication boundary')
                    os.replace(temp, target)
                    sync_directory(target.parent)
                    sync_directory(directory)
                elif image != change['after']:
                    raise graph.GraphError('correction unknown target after durable intent')
                record = _correction_append(directory, record, 'PUBLISHED', {'index': index})
            actual = _correction_workspace(record)
            if not _ordered_same_workspace(actual, request['effective_baseline']):
                raise graph.GraphError('correction terminal workspace differs')
            record, report, observer = _correction_observe_fresh(directory, record, lease)
            wanted = {'state', 'correction', 'request_sha256', 'journal_head', 'cursor', 'intent', 'completion_authority', 'observed'}
            if (set(report) != wanted or report['state'] != 'ORDERED_CORRECTION_RECONCILE_REQUIRED'
                    or report['correction'] != record['id'] or report['request_sha256'] != record['request_sha']
                    or report['journal_head'] != record['head'] or report['cursor'] != len(request['capsule']['changes'])
                    or report['intent'] is not None or report['completion_authority'] is not False
                    or report['observed']['workspace_sha256'] != _correction_workspace_sha(actual)):
                raise graph.GraphError('fresh correction observer lost exact journal/workspace')
            final = {**report['observed'], 'observer': observer}
            effective = {**original['decoded_request'], 'baseline': request['effective_baseline'], 'stages': request['stages'],
                         'source_binding': final['source_binding'], 'graph_sha256': final['graph_sha256']}
            final['effective_plan_sha256'] = graph.digest(effective)
            _correction_preconditions(directory, original, request)
            if _correction_workspace(record) != actual:
                raise graph.GraphError('correction source changed after fresh observer')
            _correction_append(directory, record, 'COMPLETE', final)
            return correction_status(directory)
    finally:
        _CORRECTION_AUTHORITY.reset(token)


def _correction_workspace_sha(value):
    return graph.digest({key: value[key] for key in ('schema_version', 'root', 'git', 'files', 'ignore_inputs')})


def correction_observer(directory, key, dispatch, lease_fds, expected_head, program_sha, *, handshake):
    directory = runtime.safe_directory(directory)
    if (not lease_fds or handshake != dispatch + ':' + expected_head + '\n'
            or os.getpid() != os.getpgrp()):
        raise graph.GraphError('correction observer lacks owned session/lease handshake')
    for descriptor in lease_fds:
        os.fstat(descriptor)
    runtime.INHERITED_LEASES = tuple(lease_fds)
    with runtime.connect(directory) as db:
        record = _correction_record(db)
    observed = record['events'][-1] if record else None
    if (record is None or record['id'] != key or record['head'] != expected_head
            or observed['kind'] != 'OBSERVER' or observed['data']['dispatch'] != dispatch
            or observed['data']['pid'] != os.getpid() or observed['data']['birth'] != runtime.process_birth(os.getpid())
            or observed['data']['program_sha256'] != program_sha or _published_program(graph.ROOT) != program_sha):
        raise graph.GraphError('correction observer retained custody/program changed')
    before = workspace.snapshot(graph.ROOT)
    result = correction_status(directory)
    with runtime.connect(directory) as db:
        current = _correction_record(db)
    if current != record or workspace.snapshot(graph.ROOT) != before or _published_program(graph.ROOT) != program_sha:
        raise graph.GraphError('correction observer source/control changed')
    return result


def _correction_observe_fresh(directory, record, lease):
    program = next(item['after']['sha256'] for item in record['decoded_request']['capsule']['changes']
                   if item['path'] == 'scripts/masterpiece/graph_execution.py')
    dispatch = str(uuid.uuid4())
    names = ['ordered-correction-' + dispatch + '.json', 'ordered-correction-' + dispatch + '.stderr']
    descriptors = (*runtime.INHERITED_LEASES, lease)
    # The observer is completion-driven in its own retained session. It holds
    # the inherited lease even if this producer is interrupted before return.
    argv = [sys.executable, '-I', '-B', str(graph.ROOT / 'scripts/masterpiece/graph_execution.py'),
            'observe-correction', '--evidence-dir', str(directory), '--execution-id', record['id'],
            '--dispatch', dispatch, '--lease-fds', ','.join(map(str, descriptors)),
            '--program-sha256', program]
    environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'}
    if 'BRIGHTPATH_GRAPH_NODE_EXECUTABLE' in os.environ:
        environment['BRIGHTPATH_GRAPH_NODE_EXECUTABLE'] = os.environ['BRIGHTPATH_GRAPH_NODE_EXECUTABLE']
    with ExitStack() as stack:
        outputs = [stack.enter_context(os.fdopen(os.open(runtime.checked_file(directory, name),
            os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb')) for name in names]
        # The child reads the journal head from the handshake, after its process
        # identity is durably recorded. EOF refuses if the parent dies earlier.
        process = subprocess.Popen(argv, cwd=graph.ROOT, env=environment, stdin=subprocess.PIPE,
            stdout=outputs[0], stderr=outputs[1], pass_fds=descriptors, start_new_session=True)
        try:
            birth = runtime.process_birth(process.pid)
            if not birth:
                raise graph.GraphError('correction observer birth unavailable')
            record = _correction_append(directory, record, 'OBSERVER', {'dispatch': dispatch, 'pid': process.pid,
                'birth': birth, 'program_sha256': program, 'outputs': names})
            process.communicate(input=(dispatch + ':' + record['head'] + '\n').encode(), timeout=None)
        finally:
            if process.stdin is not None and not process.stdin.closed:
                process.stdin.close()  # EOF refuses an undispatched child; never kill healthy work.
        for output in outputs:
            output.flush()
            os.fsync(output.fileno())
    if process.returncode != 0 or runtime.group_alive(process.pid):
        raise graph.GraphError('fresh correction observer failed/live; retain journal and reconcile')
    raw = [runtime.checked_file(directory, name).read_bytes() for name in names]
    if any(len(item) > 2 * 1024 * 1024 for item in raw):
        raise graph.GraphError('fresh correction observer output oversized')
    return record, graph.strict_json(raw[0]), {'argv': argv, 'program_sha256': program, 'exit_code': 0, 'quiescent': True,
        'stdout': raw[0].decode(), 'stderr': raw[1].decode(),
        'stdout_sha256': hashlib.sha256(raw[0]).hexdigest(), 'stderr_sha256': hashlib.sha256(raw[1]).hexdigest()}



def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['worker', 'reservation-worker', 'observe-published', 'observe-correction'])
    parser.add_argument('--evidence-dir', type=Path, required=True)
    parser.add_argument('--execution-id')
    parser.add_argument('--reservation-id')
    parser.add_argument('--dispatch', required=True)
    parser.add_argument('--lease-fds')
    parser.add_argument('--expected-head')
    parser.add_argument('--program-sha256')
    args = parser.parse_args(argv)
    if args.command == 'reservation-worker':
        if args.execution_id is not None or args.lease_fds is not None or args.reservation_id is None:
            raise graph.GraphError('isolated materializer requires only its reservation identity')
        reservation_materialization_worker(args.evidence_dir, identifier(args.reservation_id), identifier(args.dispatch))
    else:
        if args.reservation_id is not None or args.execution_id is None or args.lease_fds is None:
            raise graph.GraphError('canonical worker requires execution identity and inherited lease')
        descriptors = tuple(int(value) for value in args.lease_fds.split(','))
        if args.command == 'observe-correction':
            line = sys.stdin.readline()
            expected = identifier(args.dispatch) + ':'
            if not line.startswith(expected) or not line.endswith('\n') or not digest_value(line[len(expected):-1]):
                raise graph.GraphError('correction observer handshake refused')
            result = correction_observer(args.evidence_dir, identifier(args.execution_id), identifier(args.dispatch),
                descriptors, line[len(expected):-1], args.program_sha256, handshake=line)
            print(json.dumps(result, sort_keys=True))
        elif args.command == 'observe-published':
            if not digest_value(args.expected_head) or not digest_value(args.program_sha256):
                raise graph.GraphError('fresh observer requires exact head and program')
            result = observe_published(args.evidence_dir, identifier(args.execution_id), identifier(args.dispatch),
                                       descriptors, args.expected_head, args.program_sha256)
            print(json.dumps(result, sort_keys=True))
        else:
            worker(args.evidence_dir, identifier(args.execution_id), identifier(args.dispatch), descriptors)
    return 0


# Append to graph_execution.py before its __main__ guard. Not standalone.
# Finite failed-final-source repair: neither ordinary scope nor metadata waiver.
SOURCE_REPAIR_KIND = 'GRAPH_ORDERED_SOURCE_REPAIR_V1'
SOURCE_REPAIR_EVENT = 'CHECK_SOURCE_REPAIRED'
SOURCE_REPAIR_NEXT_KIND = 'GRAPH_ORDERED_SOURCE_REPAIR_V2'
SOURCE_REPAIR_PENDING = 'CHECK_SOURCE_REPAIR_PENDING'
SOURCE_REPAIR_FIELDS = {'request', 'request_sha', 'review', 'review_sha', 'receipt', 'receipt_sha'}
SOURCE_REPAIR_PATHS = frozenset({
    'scripts/masterpiece/graph_execution.py',
    'scripts/masterpiece/engineering_graph.py',
    'docs/architecture/ENGINEERING_GRAPH.md',
    'scripts/masterpiece/test_graph_execution.py',
    'scripts/masterpiece/test_engineering_graph.py',
})
SOURCE_REPAIR_NEXT_PATHS = SOURCE_REPAIR_PATHS | frozenset({
    'scripts/masterpiece/graph_check_worker.py',
    'scripts/masterpiece/test_engineering_graph_runtime.py',
    'scripts/masterpiece/test_graph_blueprint_capture.py',
    'scripts/masterpiece/test_graph_controller.py',
})
SOURCE_REPAIR_EXCLUSIONS = ['ordinary-scope-authority', 'metadata-transition',
    'task-completion', 'product-approval', 'production-release', 'sweep-authority']
SOURCE_REPAIR_MAX = 32 * 1024 * 1024


def _source_repair_raw(data, name):
    raw = data.get(name)
    if (not isinstance(raw, str) or len(raw.encode()) > SOURCE_REPAIR_MAX
            or hashlib.sha256(raw.encode()).hexdigest() != data.get(name + '_sha')):
        raise graph.GraphError('source repair retained raw evidence changed')
    return graph.strict_json(raw)


def _source_repair_read(directory, path, sha):
    from scripts.masterpiece import control_plane as canonical
    path = Path(path)
    if (not digest_value(sha) or path.parent != directory
            or runtime.checked_file(directory, path.name) != path):
        raise graph.GraphError('source repair requires a pinned direct evidence file')
    with canonical.RetainedFileCapture(path, 'source repair evidence', sha) as capture:
        info = os.fstat(capture.file_descriptor)
        if (info.st_uid != os.getuid() or info.st_nlink != 1
                or stat.S_IMODE(info.st_mode) & 0o077
                or len(capture.bytes) > SOURCE_REPAIR_MAX):
            raise graph.GraphError('source repair evidence custody changed')
        raw = capture.bytes
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return raw


def _source_repair_control(directory):
    from scripts.masterpiece import graph_controller
    return graph.strict_json(json.dumps(graph_controller.control_snapshot(directory), sort_keys=True))


def _source_repair_origin(row, item, scope, plan, attempt, evidence):
    return {'execution': item['base']['id'], 'scope': scope['id'],
        'request_sha256': scope['request_sha'], 'review_sha256': scope['response_sha'],
        'closure_sha256': scope['closure_sha'], 'execution_head': item['head'],
        'plan': plan, 'transaction': row['id'], 'ordered_request_sha256': row['request_sha'],
        'ordered_review_sha256': row['response_sha'], 'ordered_progress_sha256': row['progress_sha'],
        'effective_plan_sha256': graph.digest(row['decoded_request']),
        'failed_attempt': attempt, 'failure_evidence': evidence}


def _source_repair_images(request):
    baseline, capsule = request['baseline'], request['capsule']
    fields = {'schema_version', 'root', 'git', 'files', 'dirty_paths', 'ignore_inputs'}
    if (not isinstance(baseline, dict) or set(baseline) != fields
            or baseline['schema_version'] != 1 or not isinstance(baseline['files'], dict)
            or not isinstance(baseline['dirty_paths'], list)
            or any(not isinstance(p, str) for p in baseline['dirty_paths'])
            or baseline['dirty_paths'] != sorted(set(baseline['dirty_paths']))
            or not set(baseline['dirty_paths']) <= set(baseline['files'])
            or not isinstance(capsule, dict) or set(capsule) != {
                'schema_version', 'baseline_sha256', 'changes', 'implementation_authority', 'completion_authority'}
            or capsule['schema_version'] != 1 or capsule['baseline_sha256'] != graph.digest(baseline)
            or capsule['implementation_authority'] is not False or capsule['completion_authority'] is not False
            or not isinstance(capsule['changes'], list)
            or not _source_repair_paths(request, capsule['changes'])):
        raise graph.GraphError('source repair requires an exact capsule within its closed control-file ceiling')
    files = dict(baseline['files'])
    for change in capsule['changes']:
        if set(change) != {'path', 'before', 'after', 'before_base64', 'after_base64', 'dirty_preservation_review_required'}:
            raise graph.GraphError('source repair change fields changed')
        name, before = change['path'], change['before']
        if (not isinstance(before, dict) or before.get('kind') != 'file'
                or before != files.get(name) or change['after'] == before
                or type(change['dirty_preservation_review_required']) is not bool
                or change['dirty_preservation_review_required'] != (name in baseline['dirty_paths'])):
            raise graph.GraphError('source repair original file or preservation obligation changed')
        for key in ('before', 'after'):
            encoded = change[key + '_base64']
            if not isinstance(encoded, str) or len(encoded) > 3 * 1024 * 1024:
                raise graph.GraphError('source repair image exceeds finite bound')
            raw = base64.b64decode(encoded, validate=True)
            if (base64.b64encode(raw).decode() != encoded
                    or workspace.after_identity(raw, before, baseline['git']['object_format']) != change[key]):
                raise graph.GraphError('source repair exact bytes/mode/Git blob changed')
        files[name] = change['after']
    return {**baseline, 'files': files}


def _source_repair_request(request, base, scope, prior, head, ordered, attempt):
    """Historical structural proof; no current source, get(), or graph recursion."""
    fields = {'kind', 'id', 'owner', 'reviewer', 'handoff', 'seq', 'producer_sha256',
        'observer_sha256', 'origin', 'baseline', 'capsule', 'index_view_sha256', 'control', 'exclusions'}
    if (not isinstance(request, dict) or set(request) != fields or request['kind'] != SOURCE_REPAIR_KIND
            or request['exclusions'] != SOURCE_REPAIR_EXCLUSIONS
            or not isinstance(request['control'], dict)
            or any(not digest_value(request[k]) for k in ('producer_sha256', 'observer_sha256', 'index_view_sha256'))):
        raise graph.GraphError('invalid finite source repair request')
    identifier(request['id'])
    handoffs.owner_name(request['reviewer'])
    if (request['reviewer'] == base['owner']
            or (request['owner'], request['handoff'], request['seq']) != (base['owner'], base['handoff'], base['seq'])
            or base['task'] != 'GRAPH-AGENT-LAUNCH' or base['purpose'] != 'IMPLEMENTATION'
            or base['checks'] != list(PLAN) or ordered is None or not ordered['accepted']):
        raise graph.GraphError('source repair owner, independent review or final setup origin changed')
    progress = ordered['decoded_progress']
    original_progress = {k: v for k, v in progress.items() if k != 'recovery'}
    if (len(progress['completed']) != len(ORDERED_TASKS) or len(progress['bindings']) != len(ORDERED_TASKS)
            or progress['finished'] is not None or progress['completed'][-1]['execution'] != base['id']
            or progress['completed'][-1]['scope'] != scope['id']):
        raise graph.GraphError('source repair requires all three original closed stages')
    origin = request['origin']
    fields = {'execution', 'scope', 'request_sha256', 'review_sha256', 'closure_sha256', 'execution_head',
        'plan', 'transaction', 'ordered_request_sha256', 'ordered_review_sha256', 'ordered_progress_sha256',
        'effective_plan_sha256', 'failed_attempt', 'failure_evidence'}
    if not isinstance(origin, dict) or set(origin) != fields:
        raise graph.GraphError('source repair origin shape changed')
    expected = {'execution': base['id'], 'scope': scope['id'], 'request_sha256': scope['request_sha'],
        'review_sha256': scope['response_sha'], 'closure_sha256': scope['closure_sha'], 'execution_head': head,
        'plan': prior, 'transaction': ordered['id'], 'ordered_request_sha256': ordered['request_sha'],
        'ordered_review_sha256': ordered['response_sha'],
        'ordered_progress_sha256': hashlib.sha256(json.dumps(original_progress, sort_keys=True).encode()).hexdigest(),
        'effective_plan_sha256': graph.digest(ordered['decoded_request']), 'failed_attempt': attempt}
    if (any(origin[k] != v for k, v in expected.items()) or not isinstance(prior, dict)
            or set(prior) != {'source', 'epoch', 'closure_sha'}
            or prior['source'] != progress['completed'][-1]['source']
            or prior['epoch'] != ordered['decoded_request']['epoch'] or prior['closure_sha'] != scope['closure_sha']
            or attempt['task'] != 'GRAPH-PROJECTION' or attempt['state'] != 'FAILED'
            or type(attempt['exit_code']) is not int or attempt['exit_code'] == 0
            or attempt['binding'] != prior['source']):
        raise graph.GraphError('source repair lost the exact real failed final Projection')
    failure = origin['failure_evidence']
    if failure != {'state': 'FAILED', 'log_sha256': attempt['log_sha'],
                   'result_sha256': attempt['report_sha'], 'missing_result': False}:
        raise graph.GraphError('source repair failed artifacts changed')
    if any(not digest_value(attempt[k]) for k in ('report_sha', 'log_sha')):
        raise graph.GraphError('source repair requires retained real result and log')
    if not _ordered_same_workspace(_ordered_expected(ordered['decoded_request'], len(ORDERED_TASKS)), request['baseline']):
        raise graph.GraphError('source repair baseline differs from the original complete installed stages')
    closure = graph.strict_json(scope['closure']) if scope['closure'] is not None else None
    if not closure or closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL':
        raise graph.GraphError('source repair original scope is not applied and closed')
    return _source_repair_images(request)


def _source_repair_review(review, request, sha):
    if (not isinstance(review, dict) or set(review) != {'request_id', 'request_sha256', 'reviewer',
            'decision', 'origin_assessment', 'producer_assessment', 'changes', 'findings', 'limitations', 'exclusions'}
            or (review['request_id'], review['request_sha256'], review['reviewer']) !=
               (request['id'], sha, request['reviewer'])
            or review['decision'] != 'ACCEPT' or review['findings'] != [] or review['limitations'] != []
            or review['exclusions'] != SOURCE_REPAIR_EXCLUSIONS
            or not isinstance(review['changes'], list) or len(review['changes']) != len(request['capsule']['changes'])):
        raise graph.GraphError('source repair lacks exact independent accepted review')
    for name in ('origin_assessment', 'producer_assessment'):
        handoffs.text(review[name], name)
    for assessment, change in zip(review['changes'], request['capsule']['changes']):
        if (not isinstance(assessment, dict) or set(assessment) != {'path', 'before', 'after', 'preservation', 'falsifier'}
                or any(assessment[k] != change[k] for k in ('path', 'before', 'after'))):
            raise graph.GraphError('source repair review omitted a finite exact image')
        for name in ('preservation', 'falsifier'):
            handoffs.text(assessment[name], name)


def source_repair_envelope(data, base, scope, scope_request, prior, head, db, prior_checks, *, previous=None, pending=None):
    """Event parser entry. It MUST NOT call get/records/_ordered_replay."""
    if not isinstance(data, dict) or set(data) != SOURCE_REPAIR_FIELDS:
        raise graph.GraphError('source repair envelope fields changed')
    request, review, receipt = (_source_repair_raw(data, k) for k in ('request', 'review', 'receipt'))
    origin = request.get('origin', {}) if isinstance(request, dict) else {}
    attempt_id = origin.get('failed_attempt', {}).get('id')
    raw = db.execute('SELECT * FROM attempts WHERE id=?', (identifier(attempt_id),)).fetchone()
    if raw is None:
        raise graph.GraphError('source repair failed attempt disappeared')
    attempt, ordered = dict(raw), _ordered_row(db)
    if request.get('kind') == SOURCE_REPAIR_NEXT_KIND:
        if pending is None or previous is None or {k: data[k] for k in ('request', 'request_sha', 'review', 'review_sha')} != pending['data']:
            raise graph.GraphError('source repair continuation lacks its exact reviewed pending event')
        expected = _source_repair_request_v2(request, base, scope, prior,
            pending['prior_head'], pending['prior_seq'], ordered, attempt, previous)
    else:
        if previous is not None or pending is not None:
            raise graph.GraphError('original source repair cannot replace a later segment')
        expected = _source_repair_request(request, base, scope, prior, head, ordered, attempt)
    _source_repair_review(review, request, data['request_sha'])
    if ({'attempt': attempt_id, 'task': attempt['task']} not in prior_checks
            or repairs.attempt_epoch(db, attempt_id) != prior['epoch']):
        raise graph.GraphError('source repair failure was not in the original joined check segment')
    recovery = _ordered_recovery_shape(ordered['decoded_progress'])
    reference = {'request_id': request['id'], 'request_sha256': data['request_sha'],
                 'producer_sha256': request['producer_sha256']}
    if request['kind'] == SOURCE_REPAIR_KIND and (recovery.get('source_repair') != reference or recovery['failed_attempt'] != attempt_id
            or recovery['attempt_sha256'] != graph.digest(attempt)
            or recovery['source'] != prior['source'] or recovery['epoch'] != prior['epoch']
            or recovery['prior_progress_sha256'] != origin['ordered_progress_sha256']):
        raise graph.GraphError('source repair lacks the exact retained prepublication recovery reference')
    fields = {'kind', 'request_sha256', 'review_sha256', 'observer_sha256', 'program_sha256', 'root',
              'snapshot', 'index_view_sha256', 'source_binding', 'graph_sha256', 'cases', 'tests_executed'}
    if (not isinstance(receipt, dict) or set(receipt) != fields
            or receipt['kind'] != 'GRAPH_ORDERED_SOURCE_REPAIR_OBSERVATION_V1'
            or receipt['request_sha256'] != data['request_sha'] or receipt['review_sha256'] != data['review_sha']
            or receipt['observer_sha256'] != request['observer_sha256'] or receipt['tests_executed'] is not False
            or receipt['root'] != expected['root']
            or receipt['program_sha256'] != expected['files']['scripts/masterpiece/graph_execution.py']['sha256']
            or receipt['index_view_sha256'] != request['index_view_sha256']
            or not digest_value(receipt['source_binding']) or receipt['source_binding'] == prior['source']
            or not digest_value(receipt['graph_sha256']) or not isinstance(receipt['snapshot'], dict)):
        raise graph.GraphError('source repair fresh installed observer receipt changed')
    current = receipt['snapshot']
    if (set(current) != set(expected) or not _ordered_same_workspace(expected, current)
            or not isinstance(current['dirty_paths'], list)
            or any(not isinstance(p, str) for p in current['dirty_paths'])
            or current['dirty_paths'] != sorted(set(current['dirty_paths']))
            or not set(current['dirty_paths']) <= set(current['files'])):
        raise graph.GraphError('source repair fresh full workspace changed outside its exact capsule')
    cases = receipt['cases']
    if (not isinstance(cases, dict) or set(cases) != set(PLAN)
            or any(not isinstance(ids, list) or not ids or len(ids) > 10000
                or any(not isinstance(v, str) or not v.startswith('scripts.masterpiece.') for v in ids)
                or ids != sorted(set(ids)) for ids in cases.values())):
        raise graph.GraphError('source repair observer requires complete collected case inventories')
    # Effective plan is receipt-derived; raw approved request/hash stay immutable.
    effective = {**request, 'plan': {**prior, 'source': receipt['source_binding']}, 'cases': cases}
    return {'kind': SOURCE_REPAIR_KIND, 'request': effective, 'request_sha': data['request_sha'],
            'review_sha': data['review_sha'], 'receipt_sha': data['receipt_sha'], 'snapshot': current}


def source_repair_prepare(directory, owner, reviewer, handoff, seq, transaction, failed_attempt,
                          changes, producer_sha, *, observer_sha):
    """Capture only. Caller holds correction_session through review/publication."""
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(reviewer)
    if owner == reviewer or not digest_value(producer_sha) or not digest_value(observer_sha):
        raise graph.GraphError('source repair requires independent reviewer and pinned producer/observer')
    with _correction_lease(directory):
        with runtime.connect(directory) as db:
            row = _ordered_row(db)
        if row is None or row['id'] != transaction:
            raise graph.GraphError('unknown source repair transaction')
        continuation = row['decoded_progress'].get('recovery') is not None
        if continuation:
            _ordered_recovered(directory, row)
        else:
            row = _ordered_current(directory, transaction)
        progress = row['decoded_progress']
        if len(progress['completed']) != len(ORDERED_TASKS):
            raise graph.GraphError('source repair requires all original closed stages')
        handoffs.assert_no_processes(directory)
        if _ordered_unresolved_attempts(directory):
            raise graph.GraphError('source repair refuses live or unresolved attempts')
        item, plan = check_context(directory, progress['completed'][-1]['execution'], owner, handoff, seq)
        previous = item['revalidation']
        if continuation:
            if previous is None or previous.get('kind') != SOURCE_REPAIR_KIND:
                raise graph.GraphError('source repair continuation requires its completed predecessor')
            _source_repair_current(directory, item)
        elif previous is not None:
            raise graph.GraphError('original source repair cannot borrow another revalidation')
        with runtime.connect(directory) as db:
            scopes.assert_closed(db)
            scope, _ = scope_record(db, item['base'])
        attempts = runtime.rows(directory)
        attempt = next((v for v in attempts if v['id'] == failed_attempt), None)
        if (attempt is None or attempt['task'] not in (PLAN if continuation else ('GRAPH-PROJECTION',))
                or next((v['id'] for v in reversed(attempts) if v['task'] == attempt['task']), None) != failed_attempt
                or {v['task']: v['attempt'] for v in item['current_checks']}.get(attempt['task']) != failed_attempt):
            raise graph.GraphError('source repair requires the latest exact adverse joined check')
        failure = repairs.failure_evidence(directory, attempt, plan['source'])
        baseline = workspace.snapshot(graph.ROOT)
        if not isinstance(changes, list) or any(not isinstance(v, dict) or set(v) != {'path', 'after_base64'} for v in changes):
            raise graph.GraphError('source repair requires exact finite input images')
        kind = SOURCE_REPAIR_NEXT_KIND if continuation else SOURCE_REPAIR_KIND
        if not _source_repair_paths({'kind': kind}, changes):
            raise graph.GraphError('source repair input paths exceed the closed control-file ceiling')
        contents = {}
        for v in changes:
            encoded = v['after_base64']
            if not isinstance(encoded, str) or len(encoded) > 3 * 1024 * 1024:
                raise graph.GraphError('source repair input image is absent or exceeds bound')
            raw = base64.b64decode(encoded, validate=True)
            if base64.b64encode(raw).decode() != encoded:
                raise graph.GraphError('source repair input requires canonical base64')
            contents[v['path']] = raw
        capsule = workspace.propose(baseline, sorted(contents), contents)
        request = {'kind': kind, 'id': str(uuid.uuid4()), 'owner': owner, 'reviewer': reviewer,
            'handoff': handoff, 'seq': seq, 'producer_sha256': producer_sha, 'observer_sha256': observer_sha,
            'origin': _source_repair_origin(row, item, scope, plan, attempt, failure),
            'baseline': baseline, 'capsule': capsule,
            'index_view_sha256': hashlib.sha256(workspace.git(graph.ROOT, 'ls-files', '-v', '-z')).hexdigest(),
            'control': _source_repair_control(directory), 'exclusions': SOURCE_REPAIR_EXCLUSIONS}
        if continuation:
            request['predecessor'] = _source_repair_predecessor(previous)
            request['origin']['execution_seq'] = item['seq']
            _source_repair_request_v2(request, item['base'], scope, plan, item['head'], item['seq'], row, attempt, previous)
        else:
            _source_repair_request(request, item['base'], scope, plan, item['head'], row, attempt)
        if (workspace.snapshot(graph.ROOT) != baseline or runtime.binding(graph.build()) != plan['source']
                or check_context(directory, item['base']['id'], owner, handoff, seq) != (item, plan)
                or _source_repair_control(directory) != request['control']):
            raise graph.GraphError('source repair source/authority changed during preparation')
        raw = json.dumps(request, sort_keys=True)
        return {'request': request, 'request_raw': raw,
            'request_sha256': hashlib.sha256(raw.encode()).hexdigest(), 'completion_authority': False}


def source_repair_reference(directory, reference, row, item, plan, owner, handoff, seq, failed_attempt):
    if (not isinstance(reference, dict) or set(reference) != {'request_id', 'request_sha256', 'producer_sha256'}
            or any(not digest_value(reference[k]) for k in ('request_sha256', 'producer_sha256'))):
        raise graph.GraphError('source repair pending reference changed')
    name = 'ordered-source-repair-' + identifier(reference['request_id']) + '.json'
    request = graph.strict_json(_source_repair_read(directory, directory / name, reference['request_sha256']))
    with runtime.connect(directory) as db:
        scope, _ = scope_record(db, item['base'])
        raw = db.execute('SELECT * FROM attempts WHERE id=?', (failed_attempt,)).fetchone()
    if raw is None:
        raise graph.GraphError('source repair pending failure disappeared')
    attempt = dict(raw)
    _source_repair_request(request, item['base'], scope, plan, item['head'], row, attempt)
    if (reference != {'request_id': request['id'], 'request_sha256': reference['request_sha256'],
                      'producer_sha256': request['producer_sha256']}
            or (request['owner'], request['handoff'], request['seq']) != (owner, handoff, seq)
            or request['origin']['failed_attempt']['id'] != failed_attempt
            or _source_repair_control(directory) != request['control']
            or workspace.snapshot(graph.ROOT) != request['baseline']
            or runtime.binding(graph.build()) != plan['source']
            or hashlib.sha256(workspace.git(graph.ROOT, 'ls-files', '-v', '-z')).hexdigest() != request['index_view_sha256']):
        raise graph.GraphError('source repair pending request is not current exact authority')
    return reference


def source_repair_pending(directory, row):
    ref = (row['decoded_progress'].get('recovery') or {}).get('source_repair')
    if ref is None:
        return False
    with runtime.connect(directory) as db:
        item = get(db, row['decoded_progress']['completed'][-1]['execution'])
    if item is None:
        raise graph.GraphError('source repair pending execution disappeared')
    history = item.get('source_repairs') or ([item['revalidation']] if item['revalidation'] else [])
    if not history:
        return True
    first = history[0]
    if (first.get('kind') != SOURCE_REPAIR_KIND or ref != {'request_id': first['request']['id'],
            'request_sha256': first['request_sha'], 'producer_sha256': first['request']['producer_sha256']}):
        raise graph.GraphError('source repair original reference has a different terminal proof')
    return item.get('source_repair_pending') is not None


def _source_repair_current(directory, item):
    proof = item['revalidation']
    if proof.get('kind') != SOURCE_REPAIR_KIND:
        raise graph.GraphError('not a finite source repair proof')
    with runtime.connect(directory) as db:
        ordered = _ordered_row(db)
    _ordered_recovered(directory, ordered)
    if item.get('source_repair_pending') is not None:
        raise graph.GraphError('source repair publication is pending')
    _source_repair_failure_history(directory, item)
    expected, request = proof['snapshot'], proof['request']
    current = workspace.snapshot(Path(expected['root']))
    if (current != expected
            or hashlib.sha256(workspace.git(Path(expected['root']), 'ls-files', '-v', '-z')).hexdigest() != request['index_view_sha256']
            or {t: runtime.collect(runtime.TASKS[t]['check'])[1] for t in PLAN} != request['cases']
            or runtime.binding(graph.build()) != request['plan']['source']
            or workspace.snapshot(Path(expected['root'])) != current):
        raise graph.GraphError('source repair current full source/index/case inventory changed')


def _source_repair_published_bytes(proof):
    """Bootstrap replay only; never let cached old imports name new source."""
    expected, request = proof['snapshot'], proof['request']
    root = Path(expected['root'])
    if (workspace.snapshot(root) != expected
            or hashlib.sha256(workspace.git(root, 'ls-files', '-v', '-z')).hexdigest() != request['index_view_sha256']):
        raise graph.GraphError('source repair published bytes or unchanged raw index drifted')


def record_source_repair(directory, owner, handoff, seq, execution_id, envelope_path, request_sha, review_sha):
    """Record a reviewed, already published finite repair. No target writes."""
    from scripts.masterpiece import control_plane as canonical
    directory, path = runtime.safe_directory(directory), Path(envelope_path)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError('source repair envelope must be direct private evidence')
    with canonical.RetainedFileCapture(path, 'source repair envelope') as capture, _correction_lease(directory):
        info = os.fstat(capture.file_descriptor)
        if (info.st_uid != os.getuid() or info.st_nlink != 1 or stat.S_IMODE(info.st_mode) & 0o077
                or len(capture.bytes) > SOURCE_REPAIR_MAX):
            raise graph.GraphError('source repair envelope custody changed')
        data = graph.strict_json(capture.bytes)
        if not isinstance(data, dict) or data.get('request_sha') != request_sha or data.get('review_sha') != review_sha:
            raise graph.GraphError('source repair requires independently pinned request/review')
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            item = get(db, execution_id)
            if item is None:
                raise graph.GraphError('unknown source repair execution')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
            scope, scope_request = scope_record(db, item['base'])
            if item['revalidation'] is not None and item['revalidation']['request_sha'] == request_sha:
                if [e['data'] for e in item['events'] if e['kind'] == SOURCE_REPAIR_EVENT][-1] != data:
                    raise graph.GraphError('source repair is already recorded differently')
                _source_repair_failure_history(directory, item)
                _source_repair_published_bytes(item['revalidation'])
                capture.assert_unchanged(allow_parent_metadata_changes=True)
                _source_repair_failure_history(directory, item)
                return {'state': SOURCE_REPAIR_EVENT, 'execution': execution_id, 'reused': True,
                        'checks_required': list(PLAN), 'completion_authority': False}
            proof = source_repair_envelope(data, item['base'], scope, scope_request,
                item['check_plan'], item['head'], db, item['current_checks'],
                previous=item['revalidation'], pending=item.get('source_repair_pending'))
            if repairs.recovery_epoch(db) != proof['request']['plan']['epoch']:
                raise graph.GraphError('source repair recovery generation changed')
            ordered = _ordered_row(db)
        receipt_name = 'ordered-source-repair-observation-' + proof['request']['id'] + '.json'
        if _source_repair_read(directory, directory / receipt_name, data['receipt_sha']) != data['receipt'].encode():
            raise graph.GraphError('source repair envelope differs from retained fresh observer stdout')
        request_name = 'ordered-source-repair-' + proof['request']['id'] + '.json'
        if _source_repair_read(directory, directory / request_name, data['request_sha']) != data['request'].encode():
            raise graph.GraphError('source repair original approved request changed')
        validate_logs(directory, item, terminal=True)
        _ordered_recovered(directory, ordered)
        control = source_repair_publication_control(directory,
            graph.strict_json(data['request']), data['request_sha'], data['review_sha'])
        _source_repair_failure_history(directory, item)
        _source_repair_failure_bytes(directory, proof['request']['origin'])
        # A fixed pinned fresh installed child produced this retained receipt.
        # The bootstrap's old module cache is deliberately not a new source oracle.
        _source_repair_published_bytes(proof)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if get(db, execution_id) != item or _ordered_row(db) != ordered or _source_repair_control(directory) != control:
                raise graph.GraphError('source repair terminal control changed')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
            handoffs.assert_no_processes(directory)
            _source_repair_published_bytes(proof)
            if _source_repair_read(directory, directory / receipt_name, data['receipt_sha']) != data['receipt'].encode():
                raise graph.GraphError('source repair fresh observer bytes changed before event')
            capture.assert_unchanged(allow_parent_metadata_changes=True)
            _source_repair_failure_history(directory, item)
            _source_repair_failure_bytes(directory, proof['request']['origin'])
            append(db, execution_id, SOURCE_REPAIR_EVENT, data)
            get(db, execution_id)
            capture.assert_unchanged(allow_parent_metadata_changes=True)
            _source_repair_failure_history(directory, item)
            _source_repair_failure_bytes(directory, proof['request']['origin'])
        return {'state': SOURCE_REPAIR_EVENT, 'execution': execution_id, 'reused': False,
                'checks_required': list(PLAN), 'implementation_authority': False, 'completion_authority': False}


def _source_repair_paths(request, changes):
    if not isinstance(changes, list) or any(not isinstance(v, dict) for v in changes):
        return False
    names = [v.get('path') for v in changes]
    if any(not isinstance(v, str) for v in names):
        return False
    if request.get('kind') == SOURCE_REPAIR_KIND:
        return names == sorted(SOURCE_REPAIR_PATHS)
    return (request.get('kind') == SOURCE_REPAIR_NEXT_KIND and bool(names)
            and names == sorted(set(names)) and set(names) <= SOURCE_REPAIR_NEXT_PATHS)


def _source_repair_predecessor(proof):
    return {'request_sha256': proof['request_sha'], 'receipt_sha256': proof['receipt_sha']}


def _source_repair_request_v2(request, base, scope, prior, head, seq, ordered, attempt, previous):
    """Pure historical continuation proof; never imports current graph or calls get."""
    fields = {'kind', 'id', 'owner', 'reviewer', 'handoff', 'seq', 'producer_sha256',
        'observer_sha256', 'origin', 'baseline', 'capsule', 'index_view_sha256', 'control',
        'exclusions', 'predecessor'}
    if (not isinstance(request, dict) or set(request) != fields or request['kind'] != SOURCE_REPAIR_NEXT_KIND
            or request['exclusions'] != SOURCE_REPAIR_EXCLUSIONS
            or any(not digest_value(request[k]) for k in ('producer_sha256', 'observer_sha256', 'index_view_sha256'))
            or not isinstance(request['control'], dict) or previous is None
            or previous.get('kind') != SOURCE_REPAIR_KIND
            or request['predecessor'] != _source_repair_predecessor(previous)):
        raise graph.GraphError('source repair continuation predecessor or closed request changed')
    identifier(request['id'])
    handoffs.owner_name(request['reviewer'])
    if (request['reviewer'] == base['owner']
            or (request['owner'], request['handoff'], request['seq']) != (base['owner'], base['handoff'], base['seq'])
            or base['task'] != 'GRAPH-AGENT-LAUNCH' or base['purpose'] != 'IMPLEMENTATION'
            or base['checks'] != list(PLAN) or ordered is None or not ordered['accepted']):
        raise graph.GraphError('source repair continuation ownership or original task changed')
    progress = ordered['decoded_progress']
    if (len(progress['completed']) != len(ORDERED_TASKS) or len(progress['bindings']) != len(ORDERED_TASKS)
            or progress['finished'] is not None or progress.get('recovery') is None
            or progress['completed'][-1]['execution'] != base['id']
            or progress['completed'][-1]['scope'] != scope['id']):
        raise graph.GraphError('source repair continuation lost original stages and recovery')
    expected = {'execution': base['id'], 'scope': scope['id'], 'request_sha256': scope['request_sha'],
        'review_sha256': scope['response_sha'], 'closure_sha256': scope['closure_sha'],
        'execution_head': head, 'execution_seq': seq, 'plan': prior, 'transaction': ordered['id'],
        'ordered_request_sha256': ordered['request_sha'], 'ordered_review_sha256': ordered['response_sha'],
        'ordered_progress_sha256': ordered['progress_sha'],
        'effective_plan_sha256': graph.digest(ordered['decoded_request']), 'failed_attempt': attempt}
    origin = request['origin']
    if (not isinstance(origin, dict) or set(origin) != set(expected) | {'failure_evidence'}
            or any(origin[k] != v for k, v in expected.items())
            or prior != previous['request']['plan'] or prior['epoch'] != ordered['decoded_request']['epoch']
            or prior['closure_sha'] != scope['closure_sha']
            or request['baseline'] != previous['snapshot']
            or request['index_view_sha256'] != previous['request']['index_view_sha256']
            or attempt['task'] not in PLAN or attempt['state'] not in {'FAILED', 'INDETERMINATE'}
            or attempt['binding'] != prior['source'] or not digest_value(attempt['log_sha'])
            or attempt.get('process_group') is not None):
        raise graph.GraphError('source repair continuation prior source, segment, failure or full baseline changed')
    failure = origin['failure_evidence']
    if (not isinstance(failure, dict) or set(failure) != {'state', 'log_sha256', 'result_sha256', 'missing_result'}
            or failure['state'] != attempt['state'] or failure['log_sha256'] != attempt['log_sha']
            or type(failure['missing_result']) is not bool
            or (failure['result_sha256'] is None if failure['missing_result'] else digest_value(failure['result_sha256'])) is not True
            or attempt['report_sha'] is not None and failure['result_sha256'] != attempt['report_sha']
            or attempt['exit_code'] is not None and type(attempt['exit_code']) is not int
            or attempt['state'] == 'FAILED' and (failure['missing_result']
                or not digest_value(attempt['report_sha']) or type(attempt['exit_code']) is not int or attempt['exit_code'] == 0)):
        raise graph.GraphError('source repair continuation needs exact adverse result/log or explicit missing result')
    closure = graph.strict_json(scope['closure']) if scope['closure'] is not None else None
    if not closure or closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL':
        raise graph.GraphError('source repair continuation original scope is not applied and closed')
    return _source_repair_images(request)


def _source_repair_pending_envelope(data, base, scope, prior, head, seq, db, prior_checks, previous):
    if not isinstance(data, dict) or set(data) != {'request', 'request_sha', 'review', 'review_sha'}:
        raise graph.GraphError('source repair pending envelope changed')
    request, review = (_source_repair_raw(data, key) for key in ('request', 'review'))
    attempt_id = identifier(request.get('origin', {}).get('failed_attempt', {}).get('id'))
    raw = db.execute('SELECT * FROM attempts WHERE id=?', (attempt_id,)).fetchone()
    if raw is None:
        raise graph.GraphError('source repair continuation failure disappeared')
    attempt = dict(raw)
    snapshot = _source_repair_request_v2(request, base, scope, prior, head, seq,
        _ordered_row(db), attempt, previous)
    if ({v['task']: v['attempt'] for v in prior_checks}.get(attempt['task']) != attempt_id
            or repairs.attempt_epoch(db, attempt_id) != prior['epoch']):
        raise graph.GraphError('source repair continuation is not the latest failed attempt in its segment')
    _source_repair_review(review, request, data['request_sha'])
    return {'data': data, 'request': request, 'prior_head': head, 'prior_seq': seq, 'snapshot': snapshot}


def _source_repair_failure_bytes(directory, origin):
    """Replay actual retained adverse artifacts; never require a newer case inventory."""
    attempt, evidence = origin['failed_attempt'], origin['failure_evidence']
    log = runtime.artifact(directory, attempt, 'output.log').read_bytes()
    path = runtime.artifact(directory, attempt, 'result.json')
    raw = path.read_bytes() if path.exists() else None
    if (not log or hashlib.sha256(log).hexdigest() != evidence['log_sha256']
            or (raw is None) != evidence['missing_result']
            or (hashlib.sha256(raw).hexdigest() if raw is not None else None) != evidence['result_sha256']
            or runtime.group_alive(attempt.get('process_group'))):
        raise graph.GraphError('source repair retained adverse artifacts or quiescence changed')


def _source_repair_failure_history(directory, item):
    for proof in item.get('source_repairs', []):
        # V1 failure bytes are replayed by _ordered_recovered; later segments
        # retain their own explicit adverse artifacts, including result absence.
        if proof['request']['kind'] == SOURCE_REPAIR_NEXT_KIND:
            _source_repair_failure_bytes(directory, proof['request']['origin'])


def source_repair_publication_control(directory, request, request_sha, review_sha):
    """Replay only retained authority; safe during an exact known-prefix publication."""
    with runtime.connect(directory) as db:
        ordered = _ordered_row(db)
        item = get(db, request['origin']['execution'])
    if ordered is None or item is None:
        raise graph.GraphError('source repair publication authority disappeared')
    _ordered_recovered(directory, ordered)
    actual = _source_repair_control(directory)
    if request['kind'] == SOURCE_REPAIR_KIND:
        ref = {'request_id': request['id'], 'request_sha256': request_sha,
               'producer_sha256': request['producer_sha256']}
        if (ordered['decoded_progress']['recovery'].get('source_repair') != ref
                or {k: v for k, v in actual.items() if k != 'graph_ordered_setup'} !=
                   {k: v for k, v in request['control'].items() if k != 'graph_ordered_setup'}):
            raise graph.GraphError('source repair original pending control changed')
    else:
        pending = item.get('source_repair_pending')
        if (pending is None or pending['request'] != request
                or pending['data']['request_sha'] != request_sha or pending['data']['review_sha'] != review_sha):
            raise graph.GraphError('source repair publication lacks exact reviewed pending event')
        expected = graph.strict_json(json.dumps(request['control'], sort_keys=True))
        rows = expected.get('graph_execution_events')
        if not isinstance(rows, list):
            raise graph.GraphError('source repair lacks original execution control inventory')
        event_sha = event_digest(item['base']['id'], pending['prior_seq'] + 1,
            SOURCE_REPAIR_PENDING, pending['data'], pending['prior_head'])
        rows.append([item['base']['id'], pending['prior_seq'] + 1,
            SOURCE_REPAIR_PENDING, pending['prior_head'], event_sha])
        if actual != expected or (item['seq'], item['head']) != (pending['prior_seq'] + 1, event_sha):
            raise graph.GraphError('source repair changed control beyond its one pending event')
    _source_repair_failure_history(directory, item)
    _source_repair_failure_bytes(directory, request['origin'])
    return actual


def source_repair_begin(directory, owner, handoff, seq, execution_id,
                        request_path, request_sha, review_path, review_sha):
    """Append independent acceptance before any bytes change; no publication itself."""
    directory = runtime.safe_directory(directory)
    with _correction_lease(directory):
        request_raw = _source_repair_read(directory, Path(request_path), request_sha)
        review_raw = _source_repair_read(directory, Path(review_path), review_sha)
        request, review = graph.strict_json(request_raw), graph.strict_json(review_raw)
        if (request.get('kind') != SOURCE_REPAIR_NEXT_KIND
                or Path(request_path).name != 'ordered-source-repair-' + identifier(request.get('id')) + '.json'):
            raise graph.GraphError('source repair begin requires exact V2 retained request')
        _source_repair_review(review, request, request_sha)
        data = {'request': request_raw.decode(), 'request_sha': request_sha,
                'review': review_raw.decode(), 'review_sha': review_sha}
        handoffs.assert_no_processes(directory)
        if _ordered_unresolved_attempts(directory):
            raise graph.GraphError('source repair begin refuses live or unresolved checks')
        with runtime.connect(directory) as db:
            item = get(db, execution_id)
            if item is None:
                raise graph.GraphError('unknown source repair continuation execution')
            owned(db, item['base'], owner, handoff, seq)
            scopes.assert_closed(db)
        if item.get('source_repair_pending') is None:
            current, plan = check_context(directory, execution_id, owner, handoff, seq)
            if current != item or item['revalidation'] is None:
                raise graph.GraphError('source repair begin requires current completed predecessor')
            _source_repair_current(directory, item)
            attempts = runtime.rows(directory)
            failed = request['origin']['failed_attempt']
            if (next((v for v in reversed(attempts) if v['task'] == failed['task']), None) != failed
                    or repairs.failure_evidence(directory, failed, plan['source']) != request['origin']['failure_evidence']
                    or _source_repair_control(directory) != request['control']):
                raise graph.GraphError('source repair begin failure/source/control changed')
            with runtime.connect(directory, writable=True) as db:
                db.execute('BEGIN IMMEDIATE')
                if get(db, execution_id) != item or _source_repair_control(directory) != request['control']:
                    raise graph.GraphError('source repair authority changed before pending publication')
                scope, _ = scope_record(db, item['base'])
                _source_repair_pending_envelope(data, item['base'], scope, plan, item['head'], item['seq'],
                    db, item['current_checks'], item['revalidation'])
                owned(db, item['base'], owner, handoff, seq)
                scopes.assert_closed(db)
                _source_repair_current(directory, item)
                if (_source_repair_read(directory, Path(request_path), request_sha) != request_raw
                        or _source_repair_read(directory, Path(review_path), review_sha) != review_raw):
                    raise graph.GraphError('source repair independent request/review changed before begin')
                _source_repair_failure_bytes(directory, request['origin'])
                append(db, execution_id, SOURCE_REPAIR_PENDING, data)
                item = get(db, execution_id)
                _source_repair_failure_bytes(directory, request['origin'])
        elif item['source_repair_pending']['data'] != data:
            raise graph.GraphError('source repair pending publication belongs to another request/review')
        source_repair_publication_control(directory, request, request_sha, review_sha)
        return {'execution': execution_id, 'pending_head': item['head'], 'pending_seq': item['seq'],
                'request_sha256': request_sha, 'review_sha256': review_sha}


if __name__ == '__main__':
    raise SystemExit(main())
