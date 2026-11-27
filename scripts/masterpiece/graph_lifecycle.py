"""Closed canonical lifecycle orchestration; retained metadata never supplies PASS.

Every source-changing producer has a distinct exact-publication continuation.
Owner Git/release actions remain read-only external handoffs. Historical graph
commands import this module lazily only when lifecycle metadata is present.
"""
from __future__ import annotations

import base64
import contextlib
import copy
import hashlib
import json
import os
from pathlib import Path
import select
import socket
import sqlite3
import stat
import subprocess
import sys
import threading
import uuid
import time
import tempfile

if __name__ == '__main__':
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import control_plane as canonical

KIND = 'CANONICAL_GRAPH_LIFECYCLE_V1'
RECORDS = 'graph_lifecycle_records'
EVENTS = 'graph_lifecycle_events'
LIMIT = 16 * 1024 * 1024
HISTORY_LIMIT = 1024
EXCLUSIONS = ['generic-command-execution', 'caller-asserted-PASS', 'automatic-retry',
              'automatic-git-write', 'profile-activation', 'production-release',
              'authenticated-reviewer-identity']
# These are operations, not task-name or caller-command pattern matches.
OPERATIONS = {
    'HARNESS_RUN': {'node': 'H1-HARNESS', 'stages': ('H1_AGGREGATE',)},
    'PROOF_EXECUTION': {'node': 'H2-LAUNCHER-RECOVERY', 'stages': ('PROTOCOL_PROOFS',)},
    'OWNER_GIT': {'node': 'GIT-AUTHORITY', 'stages': ('OWNER_OBSERVE',)},
    'LAUNCHER_RECOVERY': {'node': 'H2-LAUNCHER-RECOVERY', 'stages': ('PROTOCOL_TERMINALS', 'ROLL_FORWARD')},
    'CENTRAL': {'node': 'CENTRAL', 'stages': ('CENTRAL_RUN',)},
    'BOOTSTRAP_LEDGER': {'node': 'ZERO', 'stages': ('INITIAL_FRESH', 'SWEEP_RUN', 'BOOTSTRAP_WRITE', 'SETTLE_LEDGER')},
    'LEDGER_RENEWAL': {'node': 'ZERO', 'stages': ('FRESH_GENERATION', 'SETTLE_STATE',
                          'SWEEP_RUN', 'LEDGER_WRITE', 'SETTLE_LEDGER')},
    'ANCHOR_INVALIDATION': {'node': 'ZERO', 'stages': ('FRESH_GENERATION', 'SETTLE_STATE')},
    'ZERO': {'node': 'ZERO', 'stages': ('SWEEP_RUN', 'ANCHOR_FREEZE',
                                      'ANCHOR_ACTIVATE', 'SETTLE_STATE')},
    'REPEAT-1': {'node': 'REPEAT-1', 'stages': ('SWEEP_RUN', 'REPEAT_QUALIFY',
                                            'REPEAT_ADVANCE', 'SETTLE_STATE')},
    'REPEAT-2': {'node': 'REPEAT-2', 'stages': ('SWEEP_RUN', 'REPEAT_QUALIFY',
                                            'REPEAT_ADVANCE', 'SETTLE_STATE')},
    'OWNER_RELEASE': {'node': 'R1', 'stages': ('OWNER_OBSERVE',)},
}
TERMINAL = frozenset({'CLOSED', 'RECONCILED'})
STATE_PATH = 'scripts/masterpiece/state.json'
LEDGER_PATH = 'scripts/masterpiece/audited_files.json'


def fail(message):
    raise graph.GraphError(message)


def digest(value):
    return graph.digest(value)


def read(path, limit=LIMIT):
    """Bounded regular-file observation, including stable descriptor identity."""
    path = Path(path)
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    try:
        before = os.fstat(fd)
        if (not stat.S_ISREG(before.st_mode) or before.st_nlink != 1
                or before.st_size > limit or before.st_size < 0):
            fail('lifecycle input is not a bounded ordinary file')
        raw = bytearray()
        while len(raw) <= limit:
            block = os.read(fd, min(65536, limit + 1 - len(raw)))
            if not block:
                break
            raw.extend(block)
        after = os.fstat(fd)
        fields = ('st_dev', 'st_ino', 'st_mode', 'st_size', 'st_mtime_ns', 'st_ctime_ns')
        if len(raw) > limit or any(getattr(before, k) != getattr(after, k) for k in fields):
            fail('lifecycle input changed or exceeded its byte bound')
        return bytes(raw)
    finally:
        os.close(fd)


def file_pin(path):
    path = Path(path)
    if not path.is_absolute() or any(p.is_symlink() for p in (path, *path.parents)):
        fail('lifecycle pin must be an absolute literal non-symlink path')
    path = path.resolve(strict=True)
    raw = read(path)
    return {'path': str(path), 'sha256': hashlib.sha256(raw).hexdigest(),
            'bytes': len(raw), 'mode': stat.S_IMODE(path.stat().st_mode)}


def verify_pin(value):
    if not isinstance(value, dict) or set(value) != {'path', 'sha256', 'bytes', 'mode'}:
        fail('invalid lifecycle file identity')
    if file_pin(value['path']) != value:
        fail('lifecycle input identity changed')
    return Path(value['path'])


def load(path):
    return graph.strict_json(read(path))


def write_new(path, value):
    raw = canonical.canonical_bytes(value) + b'\n'
    if len(raw) > LIMIT:
        fail('lifecycle retained object exceeds its fixed byte bound')
    canonical.atomic_bytes_new(path, raw)


def operation_path(directory, identifier):
    if not isinstance(identifier, str) or str(uuid.UUID(identifier)) != identifier:
        fail('invalid lifecycle operation identifier')
    parent = Path(directory) / 'lifecycle'
    if parent.exists():
        canonical.require_real_directory(parent, 'lifecycle history')
    return parent / identifier


def metadata_present(directory):
    if not (Path(directory) / 'attempts.sqlite3').exists():
        return False
    with runtime.connect(directory) as db:
        return bool(db.execute('SELECT name FROM sqlite_master WHERE name IN (?,?)',
                               (RECORDS, EVENTS)).fetchall())


def initialize_tables(db):
    db.execute(f'CREATE TABLE IF NOT EXISTS {RECORDS} '
               '(id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL)')
    db.execute(f'CREATE TABLE IF NOT EXISTS {EVENTS} '
               '(operation TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, '
               'payload TEXT NOT NULL, previous_sha TEXT, sha TEXT NOT NULL, '
               'PRIMARY KEY(operation,seq))')


def validate_request(value):
    keys = {'kind', 'id', 'operation', 'node', 'owner', 'ownership', 'selection',
            'graph_sha256', 'source_binding', 'control', 'canonical_before', 'inputs',
            'stages', 'exclusions'}
    if not isinstance(value, dict) or set(value) != keys or value['kind'] != KIND:
        fail('invalid closed lifecycle request')
    if value['operation'] not in OPERATIONS:
        fail('unregistered lifecycle operation')
    operation_path('/unused', value['id'])
    route = OPERATIONS[value['operation']]
    if (value['node'] != route['node'] or value['stages'] != list(route['stages'])
            or value['exclusions'] != EXCLUSIONS):
        fail('lifecycle route or exclusions changed')
    handoffs.owner_name(value['owner'])
    for key in ('graph_sha256', 'source_binding'):
        if not canonical.is_sha256(value[key]):
            fail('invalid lifecycle source digest')
    if not isinstance(value['inputs'], dict) or not isinstance(value['control'], dict):
        fail('invalid lifecycle bound inputs')
    validate_inputs(value['operation'], value['inputs'], current=False)


def event_value(identifier, seq, kind, payload, previous):
    return {'operation': identifier, 'seq': seq, 'kind': kind,
            'payload': payload, 'previous_sha': previous}


def replay_events(request, events):
    """Only a validated producer result can close; event kinds are never proof."""
    current = {'state': 'PREPARED', 'stage_index': 0, 'result': None}
    previous = None
    for seq, row in enumerate(events):
        payload = graph.strict_json(row['payload'])
        exact = event_value(request['id'], seq, row['kind'], payload, previous)
        if (row['operation'] != request['id'] or row['seq'] != seq
                or row['previous_sha'] != previous or row['sha'] != digest(exact)):
            fail('lifecycle event order or identity changed')
        kind = row['kind']
        if current['state'] in TERMINAL:
            fail('lifecycle event after terminal closure')
        if kind == 'INTENT':
            if (current['state'] not in {'PREPARED', 'STAGE_COMPLETE'}
                    or set(payload) != {'stage', 'index', 'request_sha256'}
                    or payload != {'stage': request['stages'][current['stage_index']],
                                   'index': current['stage_index'], 'request_sha256': digest(request)}):
                fail('invalid or repeated lifecycle stage intent')
            current['state'] = 'INTENT'
        elif kind == 'STARTED':
            if current['state'] != 'INTENT' or set(payload) != {'owned'}:
                fail('lifecycle start lacks its exact intent')
            current.update(state='RUNNING', owned=payload['owned'])
        elif kind == 'PRODUCED':
            if (current['state'] not in {'INTENT', 'RUNNING'} or set(payload) != {'result'}
                    or not isinstance(payload['result'], dict) or set(payload['result']) != {'path','sha256','bytes','mode'}):
                fail('lifecycle result lacks its actual stage')
            current.update(state='STAGE_COMPLETE', result=payload['result'],
                           stage_index=current['stage_index'] + 1)
        elif kind == 'FAILED':
            if current['state'] not in {'INTENT', 'RUNNING'} or set(payload) != {'diagnostic'}:
                fail('invalid lifecycle failure transition')
            current.update(state='INDETERMINATE', diagnostic=payload['diagnostic'])
        elif kind == 'OWNER_UPDATE':
            if (request['operation'] != 'OWNER_RELEASE' or set(payload) != {'update'}
                    or current['state'] not in {'PREPARED', 'OWNER_ACTION_PENDING'}):
                fail('owner report cannot alter a producer or terminal state')
            current.update(state='OWNER_ACTION_PENDING', owner_update=payload['update'])
        elif kind == 'SETTLEMENT_REFERENCE':
            if set(payload) != {'settlement'} or current['state'] != 'STAGE_COMPLETE':
                fail('settlement reference requires an actual produced control afterimage')
            validate_inputs('OWNER_GIT', payload, current=False)
            current['settlement'] = payload['settlement']
        elif kind == 'CLOSED':
            if (current['state'] != 'STAGE_COMPLETE'
                    or current['stage_index'] != len(request['stages'])
                    or set(payload) != {'replay_sha256'}):
                fail('lifecycle closure lacks all required produced stages')
            current.update(state='CLOSED', replay_sha256=payload['replay_sha256'])
        elif kind == 'RECONCILED':
            if set(payload) != {'reason', 'inventory', 'quiescence', 'outcome'}:
                fail('lifecycle reconciliation lacks retained evidence')
            if payload['outcome'] != 'ABANDONED_NOT_ADMITTED' or not payload['reason']:
                fail('lifecycle reconciliation cannot relabel failure as success')
            current.update(state='RECONCILED', reconciliation=payload)
        else:
            fail('unknown lifecycle event')
        previous = row['sha']
    return {**current, 'event_head': previous, 'event_count': len(events)}


def records(directory):
    if not metadata_present(directory):
        return []
    with runtime.connect(directory) as db:
        names = {r[0] for r in db.execute('SELECT name FROM sqlite_master WHERE type="table"')}
        if not {RECORDS, EVENTS} <= names:
            fail('partial lifecycle schema')
        size = db.execute(f'SELECT coalesce(sum(length(request)),0) FROM {RECORDS}').fetchone()[0]
        event_size = db.execute(f'SELECT coalesce(sum(length(payload)),0) FROM {EVENTS}').fetchone()[0]
        if size + event_size > 64 * 1024 * 1024:
            fail('complete lifecycle metadata exceeds its retained replay bound')
        saved = list(db.execute(f'SELECT * FROM {RECORDS} ORDER BY rowid'))
        if len(saved) > HISTORY_LIMIT:
            fail('lifecycle history requires explicit retained-store maintenance')
        result=[]
        ids = {row['id'] for row in saved}
        if any(r[0] not in ids for r in db.execute(f'SELECT DISTINCT operation FROM {EVENTS}')):
            fail('orphan lifecycle event')
        for row in saved:
            request = graph.strict_json(row['request'])
            validate_request(request)
            if row['id'] != request['id'] or row['request_sha'] != digest(request):
                fail('retained lifecycle request changed')
            events = [dict(e) for e in db.execute(f'SELECT * FROM {EVENTS} WHERE operation=? ORDER BY seq', (row['id'],))]
            result.append({'request':request, 'request_sha256':row['request_sha'],
                           'events':events, **replay_events(request, events)})
        return result


def append_event(directory, request, kind, payload):
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        row = db.execute(f'SELECT * FROM {RECORDS} WHERE id=?', (request['id'],)).fetchone()
        if row is None or row['request_sha'] != digest(request):
            fail('lifecycle request changed before event')
        prior = [dict(e) for e in db.execute(f'SELECT * FROM {EVENTS} WHERE operation=? ORDER BY seq', (request['id'],))]
        current = replay_events(request, prior)
        event = event_value(request['id'], len(prior), kind, payload, current['event_head'])
        saved = {**event, 'payload':json.dumps(payload), 'sha':digest(event)}
        replay_events(request, prior + [saved])
        db.execute(f'INSERT INTO {EVENTS} VALUES (?,?,?,?,?,?)',
                   (request['id'], len(prior), kind, json.dumps(payload), current['event_head'], saved['sha']))
    return saved['sha']


def active(directory):
    values = [r for r in records(directory) if r['state'] not in TERMINAL]
    if len(values) > 1:
        fail('multiple unreconciled lifecycle owners')
    return values[0] if values else None


def assert_idle(directory, *, operation=None):
    value = active(directory)
    if value is not None and value['request']['id'] != operation:
        fail('LIFECYCLE_HELD: observe/reconcile the exact retained operation before another writer')


def controls(directory):
    from scripts.masterpiece import graph_controller
    return graph.strict_json(canonical.canonical_bytes({k:v for k,v in graph_controller.control_snapshot(directory).items()
            if k not in {RECORDS, EVENTS}}))


def current_owner(directory):
    with runtime.connect(directory) as db:
        value = handoffs.current_record(db)
    return None if value is None else {k:value[k] for k in ('id','node','owner','seq','head_sha')}


def canonical_before(root):
    snapshot = tracked_snapshot(root)
    return {'source': snapshot['source'], 'modes': snapshot['modes'], 'controls': snapshot['controls'],
            'head':canonical.git_output(root, 'rev-parse', 'HEAD').decode().strip(),
            'state':file_pin(root / STATE_PATH), 'ledger':file_pin(root / LEDGER_PATH)}


# Matches the existing run-round.sh namespace. A caller cannot evade its lock
# by selecting an operation-specific rounds directory. Tests replace this
# constant in their isolated module, never through a production CLI argument.
# Derived, not hard-coded (dossier F2): the same value run-round.sh uses by default, computed
# from the caller's home and the repository root so the lock namespace is portable. The
# MASTERPIECE_ROUNDS_DIR override that run-round.sh honours is deliberately NOT read here
# (unchanged from the reviewed candidate); the divergence is recorded as reviewer item A4.
ROUNDS_DIRECTORY = Path.home() / '.claude' / 'projects' / str(Path(__file__).resolve().parents[2]).replace('/', '-')
PIN_FIELDS = {'path', 'sha256', 'bytes', 'mode'}
SWEEP_INPUTS = {'detector_contract', 'detector_canary', 'matrix', 'reachable'}
INPUT_FIELDS = {
    'OWNER_GIT': {'settlement'}, 'OWNER_RELEASE': {'release'},
    'CENTRAL': set(),
    'HARNESS_RUN': {'protocol_bundle', 'bundle_review', 'harness_contract'},
    'PROOF_EXECUTION': {'protocol_bundle','inventory','legacy_builder','evidence_root','origin','proof_plan','receipt_tree'},
    'LAUNCHER_RECOVERY': {'reconciliation', 'inventory', 'verification_plan_template',
                         'protocol_bundle', 'legacy_builder', 'final_ledger_set',
                         'evidence_root', 'origin', 'origin_correction'},
    'ANCHOR_INVALIDATION': {'reason'},
    'BOOTSTRAP_LEDGER': SWEEP_INPUTS,
    'LEDGER_RENEWAL': SWEEP_INPUTS | {'reason'},
    'ZERO': SWEEP_INPUTS | {'frozen_prompt', 'verification_plan', 'reconciliation'},
    'REPEAT-1': SWEEP_INPUTS | {'reconciliation'},
    'REPEAT-2': SWEEP_INPUTS | {'reconciliation'},
}
OPTIONAL_PINS = {'origin_correction'}
RELEASE_FIELDS = {'schema', 'artifact_manifest', 'profile_reference', 'configuration_reference',
                  'migration_recovery_reference', 'owner_actions', 'observation_contract'}
RELEASE_CONSUMERS = ()  # No accepted signed profile/provider consumer exists.


def validate_inputs(operation, inputs, *, current):
    if not isinstance(inputs, dict) or set(inputs) != INPUT_FIELDS[operation]:
        fail('lifecycle inputs differ from the fixed operation schema')
    for key, value in inputs.items():
        if key == 'reason':
            handoffs.text(value, 'explicit fresh-generation reason')
        elif key in {'evidence_root', 'origin'}:
            if key == 'origin':
                if not isinstance(value, str) or len(value) != 40 or any(c not in '0123456789abcdef' for c in value):
                    fail('invalid canonical origin commit')
            elif current:
                canonical.require_real_directory(Path(value), 'exact external proof evidence root')
        elif key == 'receipt_tree':
            if (not isinstance(value,dict) or set(value)!={'path','tree_sha256'}
                    or not canonical.is_sha256(value['tree_sha256'])
                    or not Path(value['path']).is_absolute()):
                fail('invalid exact H2 resumable receipt tree')
            if current: canonical.require_real_directory(Path(value['path']), 'H2 resumable receipt tree')
        elif key == 'settlement':
            if (not isinstance(value, dict) or set(value) != {'branch', 'commit', 'pr_number'}
                    or value['branch'] not in {'main', 'dev'}
                    or not isinstance(value['commit'], str) or len(value['commit']) != 40
                    or any(c not in '0123456789abcdef' for c in value['commit'])
                    or value['pr_number'] is not None and
                    (type(value['pr_number']) is not int or value['pr_number'] < 1)):
                fail('invalid exact owner settlement reference')
        elif key == 'release':
            validate_release(value, current=current)
        elif value is None and key in OPTIONAL_PINS:
            continue
        else:
            if not isinstance(value, dict) or set(value) != PIN_FIELDS:
                fail('canonical producer input requires its exact regular-file pin')
            if current:
                verify_pin(value)


def validate_release(value, *, current):
    if (not isinstance(value, dict) or set(value) != RELEASE_FIELDS
            or value['schema'] != 'GRAPH_RELEASE_HANDOFF_INPUT_V1'):
        fail('invalid typed release handoff')
    for key in RELEASE_FIELDS - {'schema', 'owner_actions'}:
        pin = value[key]
        if pin is None and key != 'artifact_manifest':
            continue
        if not isinstance(pin, dict) or set(pin) != PIN_FIELDS:
            fail('release input requires an exact artifact identity or explicit absence')
        if current:
            verify_pin(pin)
    actions = value['owner_actions']
    if (not isinstance(actions, list) or not actions or len(actions) > 64
            or any(not isinstance(a, dict) or set(a) != {'action', 'target'}
                   or a['action'] not in {'APPROVE_PROFILE', 'APPROVE_CONFIGURATION',
                       'APPROVE_MIGRATION_RECOVERY', 'AUTHORIZE_ROLLOUT', 'OBSERVE_AFTERCARE'}
                   or not isinstance(a['target'], str) or not a['target'].strip()
                   or len(a['target']) > 256 for a in actions)):
        fail('release handoff requires closed named owner actions and exact target identifiers')
    if len({digest(a) for a in actions}) != len(actions):
        fail('duplicate release owner action')


def get_record(directory, identifier):
    found = [r for r in records(directory) if r['request']['id'] == identifier]
    if len(found) != 1:
        fail('unknown lifecycle operation')
    return found[0]


def process_identity():
    from scripts.masterpiece import graph_blueprint_capture as owned
    return owned.self_process()


def process_alive(identity):
    from scripts.masterpiece import graph_blueprint_capture as owned
    return owned.process_live(identity, owned.census())


def canonical_namespace():
    path = canonical.require_real_directory(ROUNDS_DIRECTORY, 'shared canonical rounds namespace')
    if Path(path) != ROUNDS_DIRECTORY or ROUNDS_DIRECTORY.resolve() != ROUNDS_DIRECTORY:
        fail('canonical rounds namespace changed')
    return ROUNDS_DIRECTORY


def runner_idle():
    lock = canonical_namespace() / '.run-round.lock'
    if os.path.lexists(lock):
        fail('canonical runner lock remains held; observe/recover its actual owner first')


def selection(directory, *, ignore_lifecycle=False):
    from scripts.masterpiece import graph_controller as controller
    return controller.next_observation(directory, include_lifecycle=not ignore_lifecycle)


def prepare(directory, owner, operation, supplied):
    """Pin a selected closed route. Preparation never launches or mutates source."""
    directory = runtime.safe_directory(directory)
    if operation not in OPERATIONS:
        fail('unknown lifecycle operation')
    handoffs.owner_name(owner)
    validate_inputs(operation, supplied, current=True)
    with runtime.lease(directory):
        assert_idle(directory)
        runner_idle()
        observed = selection(directory)
        selected = observed['primary']
        choice = selected.get('prerequisite_action', selected)
        route = OPERATIONS[operation]
        if (choice.get('action') not in {'PREPARE_CANONICAL_LIFECYCLE', 'RESUME_HANDOFF'}
                or choice.get('node') != route['node']
                or operation not in choice.get('operations', choice.get('lifecycle_operations', []))):
            fail('lifecycle operation is not the actual selected prerequisite route')
        ownership = current_owner(directory)
        if ownership is not None and ownership['owner'] != owner:
            fail('lifecycle owner differs from retained engineering owner')
        value = graph.build()
        before = canonical_before(graph.ROOT)
        if operation != 'OWNER_GIT' and not before['source']['clean']:
            fail('canonical producer requires clean committed source; retain owner Git handoff')
        request = {'kind': KIND, 'id': str(uuid.uuid4()), 'operation': operation,
            'node': route['node'], 'owner': owner, 'ownership': ownership,
            'selection': observed, 'graph_sha256': graph.digest(value),
            'source_binding': runtime.binding(value), 'control': controls(directory),
            'canonical_before': before, 'inputs': copy.deepcopy(supplied),
            'stages': list(route['stages']), 'exclusions': list(EXCLUSIONS)}
        from scripts.masterpiece import graph_dashboard
        request['canonical_before']['node'] = file_pin(Path(graph_dashboard.node_executable()))
        if operation == 'CENTRAL':
            from scripts.masterpiece import central_verification
            # This opaque pin includes the producer's source modes and controls.
            request['canonical_before']['central'] = central_verification.inputs(graph.ROOT)
        validate_request(request)
        if (request['source_binding'] != runtime.binding(graph.build())
                or request['control'] != controls(directory)
                or ownership != current_owner(directory)):
            fail('source/control/ownership changed during lifecycle preparation')
        raw = canonical.canonical_bytes(request)
        if len(raw) > LIMIT:
            fail('complete lifecycle request exceeds retained bound')
        # The database transaction is the preparation publication. It contains
        # the complete request, so a missing later directory is a recoverable
        # no-launch prefix; no partial history directory can hide a launch.
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            initialize_tables(db)
            db.execute(f'INSERT INTO {RECORDS} VALUES (?,?,?)',
                       (request['id'], raw.decode(), digest(request)))
        return {'request': request, 'request_sha256': digest(request),
                'state': 'PREPARED', 'execution_authority': False}


def produced(record):
    return [load(verify_pin(graph.strict_json(e['payload'])['result']))
            for e in record['events'] if e['kind'] == 'PRODUCED']


def tracked_snapshot(root):
    source = canonical.source_snapshot(root)
    modes = {row['path']: stat.S_IMODE((root / row['path']).stat().st_mode)
             for row in source['manifest']}
    return {'source': source, 'modes': modes, 'controls': {p: file_pin(root / p) if os.path.lexists(root / p) else None for p in sorted(canonical.MUTABLE_CONTROL_OUTPUTS)}}


def current_fence(directory, record, *, beginning=False):
    request = record['request']
    if (current_owner(directory) != request['ownership']
            or controls(directory) != request['control']):
        fail('lifecycle ownership or prerequisite/control witnesses changed')
    validate_inputs(request['operation'], request['inputs'], current=True)
    prior = produced(record)
    if not prior:
        before = request['canonical_before']
        if canonical_before(graph.ROOT) != {k:v for k,v in before.items() if k not in {'central', 'node'}}:
            # OWNER_GIT is the sole initial external settlement continuation;
            # exact file identity is checked by settlement_relation below.
            if request['operation'] != 'OWNER_GIT':
                fail('canonical source/control changed before first producer')
            settlement_relation(before['source'], canonical.require_clean_snapshot(graph.ROOT), ())
        if runtime.binding(graph.build()) != request['source_binding']:
            fail('lifecycle source binding changed before producer')
        if beginning:
            current = selection(directory, ignore_lifecycle=True)
            choice = current['primary'].get('prerequisite_action', current['primary'])
            if (choice.get('node') != request['node'] or request['operation'] not in choice.get('operations', choice.get('lifecycle_operations', []))):
                fail('actual lifecycle prerequisite selection changed before dispatch')
            for component in ('bootstrap', 'completion'):
                if digest(current['observations'][component]) != digest(request['selection']['observations'][component]):
                    fail('actual prerequisite receipt changed before dispatch')
            previous_proofs = request['selection']['observations']['canonical']['authority_evidence']
            if current['observations']['canonical']['authority_evidence'] != previous_proofs:
                fail('canonical prerequisite proof identities changed before dispatch')
    else:
        previous = prior[-1]['after']
        if tracked_snapshot(graph.ROOT) != previous:
            next_stage = request['stages'][record['stage_index']] if record['stage_index'] < len(request['stages']) else None
            if next_stage not in {'SETTLE_STATE', 'SETTLE_LEDGER'}:
                fail('unrecorded source drift between canonical stages')
            changed = STATE_PATH if next_stage == 'SETTLE_STATE' else LEDGER_PATH
            actual = tracked_snapshot(graph.ROOT)
            if actual['modes'] != previous['modes'] or actual['controls'] != previous['controls']:
                fail('owner publication changed exact produced bytes or file modes')
            settlement_relation(previous['source'], canonical.require_clean_snapshot(graph.ROOT), (changed,))


def settlement_relation(before, after, changed_paths):
    """An actual immediate control-only commit, never a source-drift exemption."""
    if before['manifest'] != after['manifest']:
        fail('owner settlement changed produced source bytes')
    if before['head'] == after['head']:
        if changed_paths or not after['clean']:
            fail('canonical afterimage requires its real new immediate publication commit')
        return
    parents = canonical.git_output(graph.ROOT, 'rev-list', '--parents', '-n', '1', after['head']).decode().split()
    if parents != [after['head'], before['head']]:
        fail('control publication must be an immediate one-parent commit')
    changed = canonical.git_output(graph.ROOT, 'diff-tree', '--no-commit-id', '--name-only', '-r', '-z', after['head']).decode().split('\0')
    actual = tuple(sorted(p for p in changed if p))
    if tuple(sorted(changed_paths)) != actual:
        fail('owner publication changed paths outside the exact produced control image')


def stage_paths(directory, request, index):
    path = operation_path(directory, request['id'])
    return path, path / f'stage-{index:02d}'


def owned_work_branch(branch):
    """Only short-lived feature/* branches own local control publication."""
    return isinstance(branch, str) and branch.startswith('feature/') and len(branch) > len('feature/')


def round_path(request):
    state = canonical.validate_canonical_state(graph.ROOT)
    plan = state.get('next_round_plan') or {}
    number = plan.get('round', state.get('round'))
    if type(number) is not int or number < 1 or plan.get('status') == 'COMPLETE':
        fail('canonical state has no executable next round')
    return canonical_namespace() / f'r{number}'


def previous_value(record, stage):
    for event in reversed(record['events']):
        if event['kind'] == 'PRODUCED':
            result = load(verify_pin(graph.strict_json(event['payload'])['result']))
            if result['stage'] == stage:
                return result['value']
    fail('canonical stage lacks its preceding actual producer result')


def sweep_environment(inputs):
    contract = canonical.validate_detector_execution_contract(
        verify_pin(inputs['detector_contract']), inputs['detector_contract']['sha256'])
    executable = contract['executable']
    authentication = contract['authentication']
    environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1',
        'MASTERPIECE_ROOT': str(graph.ROOT), 'MASTERPIECE_ROUNDS_DIR': str(canonical_namespace()),
        'MASTERPIECE_CODEX': executable['path'], 'MASTERPIECE_CODEX_SHA256': executable['sha256'],
        'MASTERPIECE_CODEX_VERSION': contract['version'],
        'MASTERPIECE_DETECTOR_AUTH_HOME': authentication['source_home'],
        'MASTERPIECE_DETECTOR_CODEX_HOME': authentication['source_codex_home'],
        'MASTERPIECE_DETECTOR_CANARY_PLAN': str(verify_pin(inputs['detector_canary'])),
        'MASTERPIECE_DETECTOR_CANARY_PLAN_SHA256': inputs['detector_canary']['sha256'],
        'MASTERPIECE_MATRIX_MANIFEST': str(verify_pin(inputs['matrix'])),
        'MASTERPIECE_MAX_PARALLEL': '4', 'MASTERPIECE_ACTIVE_WRITERS': '0'}
    return environment


def producer(directory, record, path, lease_fd):
    """The only dispatch table: explicit canonical functions, no input argv."""
    request = record['request']; index = record['stage_index']
    stage = request['stages'][index]; inputs = request['inputs']; root = graph.ROOT
    state_path, ledger_path = root / STATE_PATH, root / LEDGER_PATH
    shared = canonical_namespace(); lock = shared / '.run-round.lock'
    if stage == 'H1_AGGREGATE':
        return run_h1_aggregate(request, path)
    if stage == 'PROTOCOL_PROOFS':
        return run_h2_proofs(request, path)
    if stage == 'CENTRAL_RUN':
        from scripts.masterpiece import central_verification
        supplied = request['canonical_before']['central']
        output = shared / ('central-' + request['id'])
        try:
            output.mkdir(mode=0o700)
        except FileExistsError:
            fail('canonical central operation directory already exists; explicit reconciliation required')
        canonical.require_real_directory(output, 'canonical central operation directory')
        if stat.S_IMODE(output.lstat().st_mode) != 0o700:
            fail('canonical central operation directory must have exact mode 0700')
        central_verification.run(root, output, lock,
            source_sha256=supplied['source_sha256'], state_sha256=supplied['state_sha256'])
        pin = file_pin(output / 'receipt.json')
        checked = central_verification.validate(root, output, receipt_sha256=pin['sha256'], require_current_source=True)
        return {'receipt': pin, 'validated_sha256': digest(checked)}
    if stage == 'INITIAL_FRESH':
        try:
            canonical.validate_canonical_audit_ledger(root)
        except canonical.ContractError:
            pass
        else:
            fail('initial bootstrap cannot replace an already published canonical ledger')
        state = canonical.validate_canonical_state(root)
        plan = state.get('next_round_plan') or {}
        if (plan.get('mode') not in {'fresh_sweep'} or plan.get('status') != 'READY'
                or state.get('masterpiece_control')):
            fail('initial bootstrap requires the existing committed fresh plan with no qualified control; use reviewed original prepare_fresh_state if eligible')
        return {'state': file_pin(state_path), 'initial_fresh': True}
    if stage == 'BOOTSTRAP_WRITE':
        sweep = previous_value(record, 'SWEEP_RUN')
        result = canonical.bootstrap_ledger(verify_pin(sweep['dispatch']), verify_pin(inputs['reachable']),
            ledger_path, expected_root=root, round_dir=Path(sweep['round_dir']))
        return {'ledger': file_pin(ledger_path), 'value_sha256': digest(result)}
    if stage == 'FRESH_GENERATION':
        before = request['canonical_before']
        with canonical.ExclusiveLock(lock):
            write_g12_lock_intent(record, path, lock)
            result = canonical.restart_fresh_generation(state_path, root,
                expected_state_sha256=before['state']['sha256'], expected_ledger_sha256=before['ledger']['sha256'],
                expected_head=before['head'], reason=inputs['reason'])
            return {'state': file_pin(state_path), 'value_sha256': digest(result)}
    if stage == 'SWEEP_RUN':
        output = round_path(request)
        if os.path.lexists(output):
            fail('canonical detector round already exists; explicit reconciliation required')
        environment = sweep_environment(inputs)
        code, _, _ = canonical._run_bounded_protocol_child(
            ['/bin/bash', str(root / 'scripts/masterpiece/run-round.sh')], cwd=root,
            environment=environment, pass_fds=(lease_fd,), timeout_seconds=None,
            stdout_path=path / 'runner.log', stderr_path=path / 'runner.stderr', label='canonical graph sweep')
        if code != 0:
            fail('actual canonical sweep failed; retain its complete detector history')
        result = canonical.validate_partition_dispatch(output / '_dispatch.json',
            verify_pin(inputs['reachable']), round_dir=output, expected_root=root)
        return {'round_dir': str(output), 'dispatch': file_pin(output / '_dispatch.json'),
                'validated_sha256': digest(result)}
    if stage == 'LEDGER_WRITE':
        with canonical.ExclusiveLock(lock):
            write_g12_lock_intent(record, path, lock)
            sweep = previous_value(record, 'SWEEP_RUN')
            result = canonical.renew_audit_ledger(verify_pin(sweep['dispatch']), verify_pin(inputs['reachable']),
                ledger_path, expected_root=root, expected_ledger_sha256=file_pin(ledger_path)['sha256'],
                expected_head=canonical.git_output(root, 'rev-parse', 'HEAD').decode().strip(), round_dir=Path(sweep['round_dir']))
            return {'ledger': file_pin(ledger_path), 'value_sha256': digest(result)}
    if stage == 'ANCHOR_FREEZE':
        sweep = previous_value(record, 'SWEEP_RUN')
        output = shared / ('anchor-' + request['id'] + '.json')
        result = canonical.freeze_anchor(verify_pin(sweep['dispatch']), verify_pin(inputs['reachable']),
            verify_pin(inputs['frozen_prompt']), verify_pin(inputs['verification_plan']), output,
            expected_root=root, round_dir=Path(sweep['round_dir']))
        return {'anchor': file_pin(output), 'validated_sha256': digest(result)}
    if stage == 'ANCHOR_ACTIVATE':
        anchor = verify_pin(previous_value(record, 'ANCHOR_FREEZE')['anchor'])
        result = canonical.activate_anchor(state_path, anchor, verify_pin(inputs['reconciliation']), root)
        return {'state': file_pin(state_path), 'value_sha256': digest(result)}
    if stage == 'REPEAT_QUALIFY':
        state = canonical.validate_masterpiece_state(state_path, root, require_complete=False)
        anchor = Path(state['masterpiece_control']['active_anchor']['path'])
        sweep = previous_value(record, 'SWEEP_RUN'); output = Path(sweep['round_dir'])
        result = canonical.write_qualification(root, output, anchor,
            verify_pin(inputs['reconciliation']), state_path, lock)
        return {'qualification': file_pin(output / '_qualification.json'), 'validated_sha256': digest(result)}
    if stage == 'REPEAT_ADVANCE':
        state = canonical.validate_masterpiece_state(state_path, root, require_complete=False)
        anchor = Path(state['masterpiece_control']['active_anchor']['path'])
        sweep = previous_value(record, 'SWEEP_RUN')
        result = canonical.advance_round(state_path, root, Path(sweep['round_dir']), anchor,
            verify_pin(inputs['reconciliation']), lock)
        return {'state': file_pin(state_path), 'value_sha256': digest(result)}
    if stage in {'SETTLE_STATE', 'SETTLE_LEDGER'}:
        before = produced(record)[-1]['after']['source']
        changed = STATE_PATH if stage == 'SETTLE_STATE' else LEDGER_PATH
        settled = canonical.require_clean_snapshot(root)
        settlement_relation(before, settled, (changed,))
        if stage == 'SETTLE_LEDGER':
            canonical.validate_canonical_audit_ledger(root)
        elif request['operation'] in {'ZERO', 'REPEAT-1', 'REPEAT-2'}:
            validate_repeat_state(request['operation'], state_path, root)
        else:
            canonical.validate_canonical_state(root)
        branch=canonical.git_output(root,'symbolic-ref','--short','HEAD').decode().strip()
        if not owned_work_branch(branch):
            fail('local control publication requires its owned short-lived work branch')
        publication={'kind':'LOCAL_CONTROL_PUBLICATION_V1','parent':before['head'],
            'commit':settled['head'],'branch':branch,'path':changed,
            'producer_result_sha256':digest(produced(record)[-1]),
            'before':produced(record)[-1]['before']['controls'][changed],
            'after':file_pin(root/changed)}
        write_new(path/'local-publication.json',publication)
        return {'settled':settled,'path':changed,'local_publication':file_pin(path/'local-publication.json')}
    if stage == 'PROTOCOL_TERMINALS':
        inventory = canonical.validate_candidate_inventory(verify_pin(inputs['inventory']))
        head = canonical.git_output(root, 'rev-parse', 'HEAD').decode().strip()
        output = Path(inputs['evidence_root']) / ('terminals-' + request['id'])
        receipt = shared / ('terminals-' + request['id'] + '.launch.json')
        pairs = [('inventory', '--inventory'), ('legacy_builder', '--legacy-builder'),
                 ('final_ledger_set', '--final-ledger-set'), ('reconciliation', '--reconciliation'),
                 ('verification_plan_template', '--verification-plan-template')]
        if inputs['origin_correction'] is not None:
            pairs.append(('origin_correction', '--origin-correction'))
        arguments = ['build-roll-forward-inputs', '--root', str(root),
                     '--evidence-root', inputs['evidence_root'], '--origin', inputs['origin'],
                     '--head', head, '--expected-candidates', str(len(inventory['candidates']))]
        bindings = []
        for key, option in pairs:
            pin = inputs[key]; verify_pin(pin)
            arguments.extend([option, pin['path'], option + '-sha256', pin['sha256']])
            bindings.append(pin['path'] + '=' + pin['sha256'])
        arguments.extend(['--output-dir', str(output)])
        canonical.launch_protocol_tool(root, verify_pin(inputs['protocol_bundle']),
            inputs['protocol_bundle']['sha256'], 'reseal_builder.py', arguments, receipt,
            input_file_bindings=bindings, new_output_trees=[output])
        captured = file_pin(receipt)
        checked = canonical.validate_protocol_launch_receipt(receipt, captured['sha256'], root)
        return {'launch': captured, 'findings': file_pin(output / 'transition-findings.schema-v2.json'),
                'verification_plan': file_pin(output / 'transition-verification-plan.json'),
                'validated_sha256': digest(checked)}
    if stage == 'ROLL_FORWARD':
        terminals = previous_value(record, 'PROTOCOL_TERMINALS')
        launch = verify_pin(terminals['launch'])
        canonical.validate_protocol_launch_receipt(launch, terminals['launch']['sha256'], root)
        output = shared / ('reconciliation-' + request['id'] + '.json')
        evidence = shared / ('reconciliation-' + request['id'])
        result = canonical.write_reconciliation_transition(root, verify_pin(inputs['reconciliation']),
            verify_pin(terminals['findings']), verify_pin(terminals['verification_plan']), evidence, lock, output,
            verify_pin(inputs['origin_correction']) if inputs['origin_correction'] else None,
            reconciliation_sha256=inputs['reconciliation']['sha256'],
            finding_inventory_sha256=terminals['findings']['sha256'],
            verification_plan_sha256=terminals['verification_plan']['sha256'],
            origin_correction_sha256=inputs['origin_correction']['sha256'] if inputs['origin_correction'] else None,
            protocol_bundle_manifest_path=verify_pin(inputs['protocol_bundle']),
            protocol_bundle_manifest_sha256=inputs['protocol_bundle']['sha256'],
            protocol_launch_receipt_path=launch, protocol_launch_receipt_sha256=terminals['launch']['sha256'])
        checked = canonical.validate_reconciliation(output, root)
        return {'reconciliation': file_pin(output), 'validated_sha256': digest(checked)}
    if stage == 'OWNER_OBSERVE':
        if request['operation'] == 'OWNER_RELEASE':
            fail('release owner hold has no approved fixed provider consumer; record an owner update')
        return {'git_authority': fresh_git_observation(request, path, canonical.require_clean_snapshot(root))}
    fail('unregistered canonical producer stage')


def fresh_git_observation(request, path, source, *, lineage=None, origin_source=None):
    from scripts.masterpiece import graph_dashboard as toolchain
    # Tool admission is the same fixed real Node boundary as graph dashboard;
    # caller environment never supplies a command or executable.
    node = str(verify_pin(request['canonical_before']['node']))
    settlement = request['inputs'].get('settlement')
    if settlement is None:
        # An owner supplies exact protected transaction lookup hints separately.
        # No absent PR or branch is inferred from local branch spelling.
        update = load(path / 'settlement-reference.json')
        validate_inputs('OWNER_GIT', {'settlement': update}, current=False)
        settlement = update
    expected = {'schema': 'GRAPH_GIT_EXPECTED_V1', 'node': 'GIT-AUTHORITY',
        'operation_id': request['id'], 'owner': request['owner'],
        'graph_binding': runtime.binding(graph.build()), 'publication': None,
        'python':file_pin(Path(sys.executable).resolve()),
        'settlement': settlement,
        'launcher_paths': ['scripts/masterpiece/control_plane.py', 'scripts/masterpiece/run-round.sh']}
    if lineage is not None:
        if origin_source is None or lineage['origin_head']!=origin_source['head'] or lineage['current_head']!=source['head']:
            fail('live protected-base observation lacks exact internally derived local control lineage')
        expected['publication']={'before_head':origin_source['head'],
            'before_source_fingerprint':origin_source['fingerprint'],'after_source_fingerprint':source['fingerprint'],
            'paths_sha256':digest([row['path'] for row in lineage['links']]),
            'producer_receipt_sha256':digest(lineage)}
    expected_path = path / 'git-expected.json'; write_new(expected_path, expected)
    output = path / 'git-observation'
    environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin'}
    if os.environ.get('BRANCH_GOVERNANCE_TOKEN'):
        environment['BRANCH_GOVERNANCE_TOKEN'] = os.environ['BRANCH_GOVERNANCE_TOKEN']
    code, _, _ = canonical._run_bounded_protocol_child(
        [node, str(graph.ROOT / 'scripts/masterpiece/graph_owner_evidence.mjs'), 'observe', str(expected_path), str(output)],
        cwd=graph.ROOT, environment=environment, pass_fds=(), timeout_seconds=None,
        stdout_path=path / 'git.log', stderr_path=path / 'git.stderr', label='fixed owner Git observation')
    receipt = file_pin(output / 'receipt.json'); value = load(receipt['path'])
    if (code != 0 or value.get('schema') != 'GRAPH_GIT_OBSERVATION_V1'
            or value.get('operation_id') != request['id'] or value.get('expected_sha256') != digest(expected)
            or value.get('state') != 'CURRENT_GIT_EVIDENCE' or value.get('problems')
            or value.get('observed', {}).get('local_source_fingerprint') != source['fingerprint']):
        fail('actual owner Git evidence is not admitted; retain exact observation blockers')
    return {'receipt': receipt, 'expected': file_pin(expected_path)}


def _lease_identity(fd):
    info = os.fstat(fd)
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid():
        fail('canonical child lacks its inherited ordinary writer lease')
    return {'device': info.st_dev, 'inode': info.st_ino, 'uid': info.st_uid}


def execute(directory, owner, identifier):
    """Execute exactly one stage. Settlements and further stages are explicit."""
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory, lifecycle_operation=identifier) as lease_fd:
        record = get_record(directory, identifier); request = record['request']
        if request['owner'] != owner or record['state'] not in {'PREPARED', 'STAGE_COMPLETE'}:
            fail('lifecycle stage is not a fresh exact owned continuation')
        if record['stage_index'] == len(request['stages']):
            fail('all stages produced; close by current canonical replay')
        if request['operation'] == 'OWNER_RELEASE':
            fail('release is an owner handoff; no approved provider execution exists')
        runner_idle()
        current_fence(directory, record, beginning=record['stage_index'] == 0)
        index = record['stage_index']; stage = request['stages'][index]
        if stage in {'SETTLE_STATE', 'SETTLE_LEDGER'}:
            # A missing actual commit is an owner action, not a failed process.
            before = produced(record)[-1]['after']['source']
            settlement_relation(before, canonical.require_clean_snapshot(graph.ROOT),
                                (STATE_PATH if stage == 'SETTLE_STATE' else LEDGER_PATH,))
        append_event(directory, request, 'INTENT', {'stage': stage, 'index': index,
                                                   'request_sha256': digest(request)})
        operation, path = stage_paths(directory, request, index)
        failure = None
        try:
            if not operation.parent.exists():
                operation.parent.mkdir(mode=0o700)
            if not operation.exists():
                operation.mkdir(mode=0o700)
            canonical.require_real_directory(operation, 'owned lifecycle operation')
            path.mkdir(mode=0o700)  # Exclusive: never rewrite an interrupted prefix.
            launch = {'kind': KIND, 'id': identifier, 'request_sha256': digest(request),
                      'index': index, 'stage': stage, 'lease': _lease_identity(lease_fd),
                      'parent': process_identity()}
            write_new(path / 'launch.json', launch)
            ready_read, ready_write = os.pipe(); permit_read, permit_write = os.pipe()
            stopped = threading.Event(); acknowledged = []; errors = []
            def acknowledge():
                try:
                    data = bytearray()
                    while not stopped.is_set():
                        readable, _, _ = select.select([ready_read], [], [], 0.1)
                        if not readable:
                            continue
                        part = os.read(ready_read, 4097 - len(data))
                        if not part:
                            fail('canonical child exited before its owned handshake')
                        data.extend(part)
                        if len(data) > 4096:
                            fail('canonical child handshake exceeds bound')
                        if data.endswith(b'\n'):
                            identity = graph.strict_json(bytes(data))
                            owned = load(path / 'owned.json')
                            if (identity != owned or owned['launch_sha256'] != digest(launch)
                                    or not process_alive(owned['process'])):
                                fail('canonical child substituted its actual launch identity')
                            append_event(directory, request, 'STARTED', {'owned': owned})
                            write_new(path / 'ack.json', {'owned_sha256': digest(owned),
                                'request_sha256': digest(request), 'stage': stage, 'index': index})
                            acknowledged.append(owned)
                            os.write(permit_write, b'G')
                            return
                except BaseException as error:
                    errors.append(error)
                finally:
                    os.close(permit_write)
            thread = threading.Thread(target=acknowledge, daemon=True)
            thread.start()
            try:
                environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'}
                if stage in {'OWNER_OBSERVE','SETTLE_STATE','SETTLE_LEDGER'} and os.environ.get('BRANCH_GOVERNANCE_TOKEN'):
                    environment['BRANCH_GOVERNANCE_TOKEN'] = os.environ['BRANCH_GOVERNANCE_TOKEN']
                code, _, _ = canonical._run_bounded_protocol_child(
                    [sys.executable, '-I', '-B', str(Path(__file__).resolve()), '--owned-stage',
                     str(directory), identifier, str(index), str(lease_fd), str(ready_write), str(permit_read)],
                    cwd=graph.ROOT, environment=environment,
                    pass_fds=(lease_fd, ready_write, permit_read), timeout_seconds=None,
                    stdout_path=path / 'stdout.log', stderr_path=path / 'stderr.log', label='canonical lifecycle stage')
            finally:
                stopped.set(); thread.join()
                for fd in (ready_read, ready_write, permit_read):
                    os.close(fd)
            if errors:
                raise errors[0]
            if code != 0 or not acknowledged:
                fail('canonical lifecycle child did not complete successfully')
            result = load(path / 'result.json')
            replay_stage(directory, request, index, result, require_current=True)
            append_event(directory, request, 'PRODUCED', {'result': file_pin(path / 'result.json')})
        except BaseException as error:
            failure = error
            try:
                diagnostic = {'type': type(error).__name__, 'message': str(error)[:4096]}
                if path.exists() and not os.path.lexists(path / 'failure.json'):
                    write_new(path / 'failure.json', diagnostic)
                append_event(directory, request, 'FAILED', {'diagnostic': diagnostic})
            except BaseException as cleanup_error:
                if hasattr(error, 'add_note'):
                    error.add_note('lifecycle failure evidence could not be fully retained: ' + str(cleanup_error))
            raise
        return observe(directory)


def owned_stage(directory, identifier, index, lease_fd, ready_fd, permit_fd):
    directory = runtime.safe_directory(Path(directory))
    record = get_record(directory, identifier); request = record['request']
    runtime.ADMITTED_NODE = str(verify_pin(request['canonical_before']['node']))
    if record['state'] != 'INTENT' or record['stage_index'] != index:
        fail('canonical child has no exact durable stage intent')
    _, path = stage_paths(directory, request, index)
    launch = load(path / 'launch.json')
    if (launch['request_sha256'] != digest(request) or launch['id'] != identifier
            or launch['index'] != index or launch['stage'] != request['stages'][index]
            or launch['lease'] != _lease_identity(lease_fd)
            or os.getpid() != os.getpgrp()):
        fail('canonical child launch/lease identity differs')
    process = process_identity()
    owned = {'process': process, 'launch_sha256': digest(launch)}
    write_new(path / 'owned.json', owned)
    os.write(ready_fd, canonical.canonical_bytes(owned) + b'\n')
    os.close(ready_fd)
    if os.read(permit_fd, 2) != b'G':
        fail('canonical parent did not acknowledge this owned process')
    os.close(permit_fd)
    ack = load(path / 'ack.json')
    if ack != {'owned_sha256': digest(owned), 'request_sha256': digest(request),
               'stage': request['stages'][index], 'index': index}:
        fail('canonical parent acknowledgement changed')
    fresh = get_record(directory, identifier)
    if fresh['state'] != 'RUNNING' or fresh['owned'] != owned:
        fail('canonical child lost durable parent ownership')
    current_fence(directory, fresh)
    before = tracked_snapshot(graph.ROOT)
    validate_stage_before(directory,request,index,before)
    current_fence(directory,fresh)
    if tracked_snapshot(graph.ROOT)!=before:
        fail('source changed across the owned producer starting fence')
    write_new(path / 'before.json', before)
    if fresh.get('settlement') is not None:
        write_new(path / 'settlement-reference.json', fresh['settlement'])
    with legacy_publication_boundary(directory, fresh, path):
        value = producer(directory, fresh, path, lease_fd)
    after = tracked_snapshot(graph.ROOT)
    if controls(directory) != request['control'] or current_owner(directory) != request['ownership']:
        fail('canonical child control or logical owner changed during producer')
    stage = request['stages'][index]
    permitted = {STATE_PATH} if stage in {'FRESH_GENERATION', 'ANCHOR_ACTIVATE', 'REPEAT_ADVANCE'} else {LEDGER_PATH} if stage in {'LEDGER_WRITE', 'BOOTSTRAP_WRITE'} else set()
    before_files = {**{v['path']: v for v in before['source']['manifest']}, **before['controls']}
    after_files = {**{v['path']: v for v in after['source']['manifest']}, **after['controls']}
    changed = {p for p in set(before_files) | set(after_files) if before_files.get(p) != after_files.get(p) or before['modes'].get(p) != after['modes'].get(p)}
    if changed - permitted or before['source']['head'] != after['source']['head']:
        fail('canonical producer changed outside its exact tracked publication boundary')
    result = {'kind': KIND, 'id': identifier, 'request_sha256': digest(request),
              'stage': stage, 'index': index, 'owned_sha256': digest(owned),
              'origin': {'kind': 'ACKNOWLEDGED_CHILD_RESULT'}, 'before': before, 'after': after, 'value': value}
    write_new(path / 'result.json', result)



def validate_stage_before(directory, request, index, before):
    prior=produced(get_record(directory,request['id']))
    expected=prior[index-1]['after'] if index else {
        key:request['canonical_before'][key] for key in ('source','modes','controls')}
    if before==expected: return
    stage=request['stages'][index]
    if stage not in {'SETTLE_STATE','SETTLE_LEDGER'}:
        fail('owned stage beforeimage differs from its exact requested/prior source')
    if before['modes']!=expected['modes'] or before['controls']!=expected['controls']:
        fail('local control publication changed the actual produced beforeimage')
    settlement_relation(expected['source'],before['source'],
        (STATE_PATH if stage=='SETTLE_STATE' else LEDGER_PATH,))


def replay_stage(directory, request, index, result, *, require_current):
    fields = {'kind', 'id', 'request_sha256', 'stage', 'index', 'owned_sha256', 'origin', 'before', 'after', 'value'}
    if (not isinstance(result, dict) or set(result) != fields or result['kind'] != KIND
            or result['id'] != request['id'] or result['request_sha256'] != digest(request)
            or type(index) is not int or not 0 <= index < len(request['stages'])
            or result['index'] != index or result['stage'] != request['stages'][index]):
        fail('canonical producer result substitution/reordering')
    _, path = stage_paths(directory, request, index)
    if os.path.lexists(path / 'failure.json'):
        fail('failed stage remains adverse even if a result file exists')
    if load(path / 'result.json') != result:
        fail('canonical retained raw result changed')
    owned = load(path / 'owned.json'); ack = load(path / 'ack.json')
    if result['owned_sha256'] != digest(owned) or ack != {
            'owned_sha256': digest(owned), 'request_sha256': digest(request),
            'stage': result['stage'], 'index': index}:
        fail('canonical raw child proof lacks actual acknowledged ownership')
    if process_alive(owned['process']):
        fail('canonical producer descendants remain live')
    if load(path / 'before.json') != result['before']:
        fail('canonical before-source witness differs')
    validate_stage_before(directory,request,index,result['before'])
    origin = result['origin']
    if origin != {'kind': 'ACKNOWLEDGED_CHILD_RESULT'}:
        recovery_kinds = {'DERIVED_G12_AFTERIMAGE': {'FRESH_GENERATION', 'LEDGER_WRITE'},
                          'DERIVED_CANONICAL_CONTROL_AFTERIMAGE': set(LEGACY_CONTROL_WRITERS)}
        if (not isinstance(origin, dict) or set(origin) != {'kind', 'derivation_sha256'}
                or origin['kind'] not in recovery_kinds
                or result['stage'] not in recovery_kinds[origin['kind']]
                or file_pin(path / 'derivation.json')['sha256'] != origin['derivation_sha256']):
            fail('canonical result has no admitted producer or mechanical recovery origin')
        witness = load(path / 'derivation.json')
        if (witness.get('request_sha256') != digest(request) or witness.get('index') != index
                or witness.get('before_sha256') != digest(result['before'])
                or witness.get('value_sha256') != result['value'].get('value_sha256')
                or witness.get('after_sha256') != digest(result['after'])):
            fail('G12 lost-ack derivation witness differs')
        if origin['kind'] == 'DERIVED_CANONICAL_CONTROL_AFTERIMAGE':
            if (witness.get('kind') != 'CANONICAL_CONTROL_AFTERIMAGE_DERIVATION_V1'
                    or witness.get('publication_intent_sha256') != file_pin(path / 'control-publication-intent.json')['sha256']):
                fail('canonical recovery publication-intent binding changed')
            actual = derive_legacy_control_afterimage(directory, get_record(directory, request['id']),
                                                      path, current=require_current)
            if actual != result['value']:
                fail('canonical control afterimage derivation changed')
        elif require_current:
            actual = derive_g12_afterimage(directory, get_record(directory, request['id']), path)
            if actual != result['value']:
                fail('G12 canonical afterimage derivation changed')
    stage = result['stage']; value = result['value']; inputs = request['inputs']
    def pin(name):
        return verify_pin(value[name])
    if stage == 'H1_AGGREGATE':
        aggregate=load(pin('aggregate')); pin('native_fixture_index')
        if (aggregate.get('kind')!='H1_OWNED_AGGREGATE_V1' or aggregate.get('operation_id')!=request['id']
                or not aggregate.get('planned') or len(aggregate['planned'])!=len(set(aggregate['planned']))
                or aggregate['executed']!=aggregate['planned'] or aggregate['successes']!=aggregate['planned']
                or aggregate['adverse'] or aggregate['native_fixture_index']!=value['native_fixture_index']):
            fail('H1 aggregate is partial/adverse or substituted')
        intent=load(verify_pin(aggregate['intent']))
        if intent['case_ids']!=aggregate['planned'] or intent['operation_id']!=request['id']:
            fail('H1 executed inventory differs from actual owned full-loader intent')
        h1_contract(request)
    elif stage == 'PROTOCOL_PROOFS':
        checked=canonical.validate_protocol_launch_receipt(pin('launch'),value['launch']['sha256'],graph.ROOT)
        if digest(checked)!=value['validated_sha256']:
            fail('actual predecessor proof launch changed; it is not H2 terminal evidence')
    elif stage == 'CENTRAL_RUN':
        from scripts.masterpiece import central_verification
        receipt = pin('receipt')
        checked = central_verification.validate(graph.ROOT, receipt.parent,
            receipt_sha256=value['receipt']['sha256'], require_current_source=require_current)
        if digest(checked) != value['validated_sha256']:
            fail('canonical CENTRAL replay differs from produced result')
    elif stage == 'SWEEP_RUN':
        pin('dispatch')
        # Later control writes are replayed through the exact canonical control
        # transition consumers, not by replaying a fresh dispatch as current.
        if require_current:
            checked = canonical.validate_partition_dispatch(value['dispatch']['path'], verify_pin(inputs['reachable']),
                round_dir=Path(value['round_dir']), expected_root=graph.ROOT)
            if digest(checked) != value['validated_sha256']:
                fail('canonical dispatch replay differs')
    elif stage == 'ANCHOR_FREEZE':
        checked = canonical.validate_anchor(pin('anchor'))
        if digest(checked) != value['validated_sha256']:
            fail('canonical anchor replay differs')
    elif stage == 'PROTOCOL_TERMINALS':
        checked = canonical.validate_protocol_launch_receipt(pin('launch'), value['launch']['sha256'], graph.ROOT)
        pin('findings'); pin('verification_plan')
        if digest(checked) != value['validated_sha256']:
            fail('canonical terminal launch replay differs')
    elif stage == 'ROLL_FORWARD':
        checked = canonical.validate_reconciliation(pin('reconciliation'), graph.ROOT)
        if digest(checked) != value['validated_sha256']:
            fail('canonical reconciliation replay differs')
    elif stage in {'INITIAL_FRESH', 'FRESH_GENERATION', 'ANCHOR_ACTIVATE', 'REPEAT_ADVANCE', 'LEDGER_WRITE', 'BOOTSTRAP_WRITE'}:
        if require_current:
            pin('ledger' if stage in {'LEDGER_WRITE', 'BOOTSTRAP_WRITE'} else 'state')
        # The immutable result must name exactly the captured actual afterimage.
        image = value['ledger' if stage in {'LEDGER_WRITE', 'BOOTSTRAP_WRITE'} else 'state']
        relative = LEDGER_PATH if stage in {'LEDGER_WRITE', 'BOOTSTRAP_WRITE'} else STATE_PATH
        captured = result['after']['controls'].get(relative)
        if captured != image:
            fail('tracked canonical afterimage does not match actual producer result')
    elif stage == 'REPEAT_QUALIFY':
        pin('qualification')
    elif stage in {'SETTLE_STATE','SETTLE_LEDGER'}:
        publication=load(pin('local_publication'))
        expected_path=STATE_PATH if stage=='SETTLE_STATE' else LEDGER_PATH
        prior=produced(get_record(directory,request['id']))
        if not index or len(prior)<index:
            fail('local publication lacks its actual preceding producer')
        producer=prior[index-1]
        if (set(publication)!={'kind','parent','commit','branch','path','producer_result_sha256','before','after'}
                or publication['kind']!='LOCAL_CONTROL_PUBLICATION_V1' or publication['path']!=expected_path
                or publication['producer_result_sha256']!=digest(producer)
                or publication['before']!=producer['before']['controls'][expected_path]
                or publication['after']!=producer['after']['controls'][expected_path]
                or publication['parent']!=producer['after']['source']['head']
                or publication['commit']!=result['after']['source']['head']
                or not owned_work_branch(publication['branch'])):
            fail('local control publication differs from exact actual producer')
        settlement_relation(producer['after']['source'],result['after']['source'],(expected_path,))
    elif stage == 'OWNER_OBSERVE':
        evidence = value['git_authority']
        observed = load(verify_pin(evidence['receipt']))
        expected = load(verify_pin(evidence['expected']))
        if (observed.get('state') != 'CURRENT_GIT_EVIDENCE'
                or observed.get('operation_id') != request['id']
                or observed.get('expected_sha256') != digest(expected) or observed.get('problems')):
            fail('retained Git stage is not actual positive owner evidence')
    else:
        fail('unknown producer result stage')
    if require_current and tracked_snapshot(graph.ROOT) != result['after']:
        fail('source changed since the actual producer result')
    return result


def derive_g12_afterimage(directory, record, path):
    """Replay a fixed canonical pure derivation; never rewrite mutable control."""
    request = record['request']; index = record['stage_index']
    # During historical event replay the recorded stage index is later. The
    # launch witness, not a caller value, identifies this owned operation stage.
    launch = load(path / 'launch.json'); index = launch['index']
    stage = request['stages'][index]; before = load(path / 'before.json')
    root = graph.ROOT; inputs = request['inputs']
    if stage == 'FRESH_GENERATION':
        value = canonical.derive_fresh_generation(root / STATE_PATH, root,
            expected_state_sha256=before['controls'][STATE_PATH]['sha256'],
            expected_ledger_sha256=before['controls'][LEDGER_PATH]['sha256'],
            expected_head=before['source']['head'], reason=inputs['reason'])
        relative, name = STATE_PATH, 'state'
    elif stage == 'LEDGER_WRITE':
        sweep = previous_value(record, 'SWEEP_RUN')
        value = canonical.derive_renewed_ledger(verify_pin(sweep['dispatch']), verify_pin(inputs['reachable']),
            root / LEDGER_PATH, expected_root=root,
            expected_ledger_sha256=before['controls'][LEDGER_PATH]['sha256'],
            expected_head=before['source']['head'], round_dir=Path(sweep['round_dir']))
        relative, name = LEDGER_PATH, 'ledger'
    else:
        fail('this producer has no exact pure afterimage recovery contract')
    after = tracked_snapshot(root)
    expected = copy.deepcopy(before)
    image = file_pin(root / relative)
    if (read(root / relative) != canonical.canonical_bytes(value) + b'\n'
            or image['mode'] != before['controls'][relative]['mode']):
        fail('actual G12 control is not the exact canonically derived afterimage')
    expected['controls'][relative] = image
    if after != expected:
        fail('G12 lost acknowledgement has unrelated source/control/head drift')
    if controls(directory) != request['control'] or current_owner(directory) != request['ownership']:
        fail('G12 lost acknowledgement cannot transfer logical authority')
    return {name: image, 'value_sha256': digest(value)}


def recover_produced(directory, owner, identifier):
    """Recover retained success or exactly derived G12 bytes; never retry/reset."""
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory, lifecycle_operation=identifier):
        record = get_record(directory, identifier); request = record['request']
        if request['owner'] != owner or record['state'] not in {'INTENT', 'RUNNING'}:
            fail('only a quiescent unacknowledged stage can be recovered')
        index = record['stage_index']
        _, path = stage_paths(directory, request, index)
        stage = request['stages'][index]
        unpublished = not os.path.lexists(path / 'result.json')
        g12_value = None
        if unpublished and stage in LEGACY_CONTROL_WRITERS:
            derive_legacy_control_afterimage(directory, record, path)
            retain_dead_legacy_lock(directory, record, path)
        if unpublished and stage in G12_LOCKED_WRITERS:
            validate_g12_lock_intent(record, path)
            g12_value = derive_g12_afterimage(directory, record, path)
            retain_dead_g12_lock(record, path, required=True)
        runner_idle()
        if not os.path.lexists(path / 'result.json'):
            if os.path.lexists(path / 'failure.json'):
                fail('recorded failure cannot be imported as recovered success')
            owned = load(path / 'owned.json'); ack = load(path / 'ack.json')
            if (record['state'] != 'RUNNING' or record.get('owned') != owned
                    or process_alive(owned['process']) or ack != {
                    'owned_sha256': digest(owned), 'request_sha256': digest(request),
                    'stage': request['stages'][index], 'index': index}):
                fail('G12 recovery lacks settled actual parent/child acknowledgement')
            before = load(path / 'before.json')
            expected = produced(record)[-1]['after'] if produced(record) else {
                k: request['canonical_before'][k] for k in ('source', 'modes', 'controls')}
            if before != expected:
                fail('G12 raw before witness is not the actual prior recorded source')
            legacy = request['stages'][index] in LEGACY_CONTROL_WRITERS
            value = (derive_legacy_control_afterimage(directory, record, path) if legacy
                     else g12_value if g12_value is not None else derive_g12_afterimage(directory, record, path))
            after = tracked_snapshot(graph.ROOT)
            witness = {'kind': ('CANONICAL_CONTROL_AFTERIMAGE_DERIVATION_V1' if legacy
                                else 'G12_CANONICAL_AFTERIMAGE_DERIVATION_V1'),
                'request_sha256': digest(request), 'index': index,
                'before_sha256': digest(before), 'after_sha256': digest(after),
                'value_sha256': value['value_sha256']}
            if legacy:
                witness['publication_intent_sha256'] = file_pin(path / 'control-publication-intent.json')['sha256']
            witness_path = path / 'derivation.json'
            if os.path.lexists(witness_path):
                if load(witness_path) != witness:
                    fail('partial recovery witness differs; explicit reconciliation required')
            else:
                write_new(witness_path, witness)
            result = {'kind': KIND, 'id': identifier, 'request_sha256': digest(request),
                'stage': request['stages'][index], 'index': index, 'owned_sha256': digest(owned),
                'origin': {'kind': ('DERIVED_CANONICAL_CONTROL_AFTERIMAGE' if legacy else 'DERIVED_G12_AFTERIMAGE'),
                           'derivation_sha256': file_pin(witness_path)['sha256']},
                'before': before, 'after': after, 'value': value}
            write_new(path / 'result.json', result)
        result = load(path / 'result.json')
        replay_stage(directory, request, index, result, require_current=True)
        if controls(directory) != request['control'] or current_owner(directory) != request['ownership']:
            fail('lost acknowledgement cannot transfer logical authority')
        append_event(directory, request, 'PRODUCED', {'result': file_pin(path / 'result.json')})
    return observe(directory)


def retained_inventory(path):
    if not os.path.lexists(path):
        return {'absent': True, 'files': {}}
    canonical.require_real_directory(path, 'lifecycle retained evidence')
    result = {}; total = 0; count = 0
    for parent, dirs, names in os.walk(path, followlinks=False):
        for name in dirs:
            canonical.require_real_directory(Path(parent) / name, 'lifecycle evidence subdirectory')
        for name in names:
            target = Path(parent) / name; pin = file_pin(target)
            result[str(target.relative_to(path))] = pin
            total += pin['bytes']
            count += 1
            if len(result) > 4096 or total > 512 * 1024 * 1024:
                fail('complete lifecycle recovery inventory exceeds explicit bound')
    if count < 1:
        fail(f"lifecycle evidence tree must contain at least one file, found {count}")
    return {'absent': False, 'files': result}


def reconcile(directory, owner, identifier, reason):
    directory = runtime.safe_directory(directory); handoffs.text(reason, 'explicit lifecycle reconciliation reason')
    with runtime.lease(directory, lifecycle_operation=identifier, admit_work=False):
        record = get_record(directory, identifier); request = record['request']
        if record['state'] in TERMINAL or request['owner'] != owner:
            fail('lifecycle reconciliation requires its exact retained owner')
        if (record['state'] in {'INTENT', 'RUNNING', 'INDETERMINATE'}
                and record['stage_index'] < len(request['stages'])
                and request['stages'][record['stage_index']] in G12_LOCKED_WRITERS):
            _, stage_path = stage_paths(directory, request, record['stage_index'])
            retain_dead_g12_lock(record, stage_path)
        runner_idle()
        operation = operation_path(directory, identifier)
        inventory = retained_inventory(operation)
        for relative, pin in inventory['files'].items():
            if relative.endswith('/owned.json'):
                owned = load(verify_pin(pin))
                if process_alive(owned['process']):
                    fail('live canonical descendants prohibit reconciliation')
        # Unknown bytes are retained and bound; reconciliation does not bless
        # source afterimages, reset rounds, or mark any criterion successful.
        append_event(directory, request, 'RECONCILED', {'reason': reason,
            'inventory': inventory, 'quiescence': {'processes_absent': True,
                'canonical_lock_absent': True, 'observed_source': canonical_before(graph.ROOT)},
            'outcome': 'ABANDONED_NOT_ADMITTED'})
    return observe(directory)


def validate_repeat_state(operation, state_path, root):
    """ZERO and REPEAT-1 validate recorded evidence; REPEAT-2 also needs INV-VERIFY-053 convergence.

    REPEAT-2 no longer closes on a second qualified repeat: the repeat count is not
    a convergence input. It fails closed (PENDING-GATE / NOT_COMPLETE) until the
    module decision is COMPLETE.
    """
    canonical.validate_masterpiece_state(state_path, root, require_complete=False)
    if operation == 'REPEAT-2':
        canonical.require_module_convergence(state_path, root)


def close(directory, owner, identifier):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory, lifecycle_operation=identifier):
        record = get_record(directory, identifier); request = record['request']
        if request['owner'] != owner or record['state'] != 'STAGE_COMPLETE' or record['stage_index'] != len(request['stages']):
            fail('canonical lifecycle cannot close before every actual stage')
        runner_idle(); current_fence(directory, record)
        results = produced(record)
        if len(results) != len(request['stages']):
            fail('canonical stage coverage is incomplete')
        for index, result in enumerate(results):
            replay_stage(directory, request, index, result, require_current=index == len(results) - 1)
        operation = request['operation']
        if operation in {'ZERO', 'REPEAT-1', 'REPEAT-2'}:
            validate_repeat_state(operation, graph.ROOT / STATE_PATH, graph.ROOT)
        elif operation in {'LEDGER_RENEWAL', 'BOOTSTRAP_LEDGER'}:
            canonical.validate_canonical_audit_ledger(graph.ROOT)
            canonical.validate_current_audit_coverage(graph.ROOT)
        append_event(directory, request, 'CLOSED', {'replay_sha256': digest(results)})
    return observe(directory)


def record_owner_update(directory, owner, identifier, expected_seq, update):
    directory = runtime.safe_directory(directory)
    fields = {'kind', 'reason', 'external_reference'}
    if (not isinstance(update, dict) or set(update) != fields
            or update['kind'] not in {'DECLINED', 'ACTION_REPORTED', 'FAILURE_REPORTED', 'RECOVERY_REPORTED'}):
        fail('invalid owner-reported update')
    handoffs.text(update['reason'], 'owner report reason')
    if update['external_reference'] is not None:
        verify_pin(update['external_reference'])
    with runtime.lease(directory, lifecycle_operation=identifier):
        record = get_record(directory, identifier); request = record['request']
        if (request['owner'] != owner or record['state'] in TERMINAL
                or request['operation'] != 'OWNER_RELEASE'
                or type(expected_seq) is not int or expected_seq != record['event_count']):
            fail('owner report requires exact open release identity/sequence')
        current_fence(directory, record)
        append_event(directory, request, 'OWNER_UPDATE', {'update': update})
    return observe(directory)


def record_settlement_reference(directory, owner, identifier, expected_seq, settlement):
    """An owner lookup hint, never a commit, write permission or PASS receipt."""
    directory = runtime.safe_directory(directory)
    validate_inputs('OWNER_GIT', {'settlement': settlement}, current=False)
    with runtime.lease(directory, lifecycle_operation=identifier):
        record = get_record(directory, identifier); request = record['request']
        if (request['owner'] != owner or record['state'] != 'STAGE_COMPLETE'
                or type(expected_seq) is not int or expected_seq != record['event_count']
                or record['stage_index'] >= len(request['stages'])
                or request['stages'][record['stage_index']] not in {'SETTLE_STATE', 'SETTLE_LEDGER'}):
            fail('settlement reference lacks its produced control-image owner/stage')
        # The append-only database event is the authority-neutral reference.
        # Stage execution materializes this exact value if needed.
        append_event(directory, request, 'SETTLEMENT_REFERENCE', {'settlement': settlement})
    return observe(directory)


def current_authorities(directory, root):
    """Only real closed producers with fresh canonical replay can supply gates."""
    evidence, blockers = {}, []
    latest = {}
    for record in records(directory):
        node = record['request']['node']
        if node in {'CENTRAL', 'GIT-AUTHORITY'}:
            latest[node] = record
    for node, record in latest.items():
        try:
            request = record['request']
            if record['state'] != 'CLOSED':
                fail('latest canonical lifecycle producer is not closed')
            results = produced(record)
            if record['replay_sha256'] != digest(results):
                fail('closed lifecycle result chain changed')
            if runtime.binding(graph.build(root)) != request['source_binding']:
                fail('canonical lifecycle source binding is stale')
            lineage=None
            if node=='CENTRAL':
                lineage=validate_central_after_control_publication(directory,root,record)
                source=lineage['source']
            else:
                replay_stage(directory,request,0,results[0],require_current=False)
                source=canonical.require_clean_snapshot(root)
                origin=results[0]['after']
                lineage=validate_control_publication_lineage(directory,root,
                    origin_source=origin['source'],origin_modes=origin['modes'],origin_controls=origin['controls'])
            if node == 'GIT-AUTHORITY':
                # A retained owner JSON is never reused as live authority.
                # This is a new GET-only observation, without graph metadata,
                # source writes or owner-action execution.
                with tempfile.TemporaryDirectory(prefix='git-current-', dir=directory) as temporary:
                    if record.get('settlement') is not None:
                        write_new(Path(temporary)/'settlement-reference.json',record['settlement'])
                    fresh_git_observation(request,Path(temporary),source,
                        lineage=lineage if lineage['links'] else None,origin_source=results[0]['after']['source'])
            evidence[node] = {'authority': 'closed canonical lifecycle producer and current replay',
                'operation_id': request['id'], 'request_sha256': record['request_sha256'],
                'replay_sha256': record['replay_sha256'], 'source_fingerprint': source['fingerprint'],
                '_source_paths': [row['path'] for row in source['manifest']]}
            if lineage is not None:
                evidence[node]['control_publication_lineage']=lineage
        except (OSError, ValueError, canonical.ContractError, graph.GraphError, KeyError) as error:
            blockers.append({'authority': node, 'reason': str(error), 'state': 'NOT_ADMITTED'})
    return evidence, blockers


def observe(directory):
    directory = runtime.safe_directory(directory)
    record = active(directory)
    if record is None:
        return {'state': 'NO_ACTIVE_LIFECYCLE', 'implementation_authority': False, 'completion_authority': False}
    request = record['request']; state = record['state']; stage = None
    if record['stage_index'] < len(request['stages']):
        stage = request['stages'][record['stage_index']]
    action = 'CONTINUE_CANONICAL_LIFECYCLE'
    if state in {'INTENT', 'RUNNING', 'INDETERMINATE'}:
        owned = record.get('owned')
        action = 'OBSERVE_CANONICAL_LIFECYCLE' if owned and process_alive(owned['process']) else 'RECONCILE_CANONICAL_LIFECYCLE'
    elif stage in {'SETTLE_STATE', 'SETTLE_LEDGER'}:
        action = 'OWNER_LOCAL_CONTROL_PUBLICATION'
    elif request['operation'] == 'OWNER_RELEASE':
        action = 'OWNER_RELEASE_HANDOFF'
    elif stage is None:
        action = 'CLOSE_CANONICAL_LIFECYCLE'
    blockers = []
    if request['operation'] == 'OWNER_RELEASE':
        blockers = ['RELEASE_AUTHORITY_NOT_IMPLEMENTED', 'PROFILE_NOT_APPROVED']
        for name, value in request['inputs']['release'].items():
            if value is None:
                blockers.append('MISSING_' + name.upper())
        try:
            validate_release(request['inputs']['release'], current=True)
            current_fence(directory, record)
        except (OSError, ValueError, graph.GraphError) as error:
            state = 'STALE'; blockers.append(str(error))
    return {'action': action, 'state': state, 'node': request['node'], 'operation': request['operation'],
        'operation_id': request['id'], 'owner': request['owner'], 'stage': stage,
        'event_seq': record['event_count'], 'event_head': record['event_head'], 'blockers': blockers,
        'automatic_retry': False, 'implementation_authority': False, 'completion_authority': False,
        'release_authority': False, 'adapter': 'lifecycle-observe'}


def pending(value, available, *, owned_nodes=None):
    nodes, prerequisites, _ = graph.validate(value)
    routes = {'GIT-AUTHORITY': ['OWNER_GIT'], 'CENTRAL': ['CENTRAL'],
              'ZERO': ['BOOTSTRAP_LEDGER', 'ANCHOR_INVALIDATION', 'LEDGER_RENEWAL', 'ZERO'],
              'REPEAT-1': ['REPEAT-1'], 'REPEAT-2': ['REPEAT-2'], 'R1': ['OWNER_RELEASE']}
    eligible = [nodes[node] for node in routes if node in nodes and node not in available
                and prerequisites[node] <= available and (owned_nodes is None or node in owned_nodes)]
    if not eligible:
        return None
    selected = sorted(eligible, key=lambda item: (-item['priority'], item['id']))[0]
    return {'action': 'PREPARE_CANONICAL_LIFECYCLE', 'node': selected['id'],
            'operations': routes[selected['id']], 'graph_sha256': graph.digest(value),
            'adapter': 'lifecycle-prepare', 'implementation_authority': False,
            'completion_authority': False, 'automatic_retry': False}



def run_h2_proofs(request, path):
    inputs=request['inputs'];root=graph.ROOT
    inventory=canonical.validate_candidate_inventory(verify_pin(inputs['inventory']))
    head=canonical.git_output(root,'rev-parse','HEAD').decode().strip()
    output=Path(inputs['evidence_root'])/('proofs-'+request['id'])
    receipt=canonical_namespace()/('proofs-'+request['id']+'.launch.json')
    arguments=['execute-proofs','--root',str(root),'--evidence-root',inputs['evidence_root'],
        '--origin',inputs['origin'],'--head',head,'--expected-candidates',str(len(inventory['candidates']))]
    bindings=[]
    for key,option in [('inventory','--inventory'),('legacy_builder','--legacy-builder'),('proof_plan','--proof-plan')]:
        value=inputs[key];verify_pin(value);arguments.extend([option,value['path'],option+'-sha256',value['sha256']])
        bindings.append(value['path']+'='+value['sha256'])
    tree=inputs['receipt_tree']
    arguments.extend(['--receipt-dir',tree['path'],'--receipt-tree-sha256',tree['tree_sha256'],'--output-dir',str(output)])
    canonical.launch_protocol_tool(root,verify_pin(inputs['protocol_bundle']),inputs['protocol_bundle']['sha256'],
        'reseal_builder.py',arguments,receipt,input_file_bindings=bindings,
        resumable_output_trees=[tree['path']+'='+tree['tree_sha256']],new_output_trees=[output])
    pin=file_pin(receipt);checked=canonical.validate_protocol_launch_receipt(receipt,pin['sha256'],root)
    return {'launch':pin,'validated_sha256':digest(checked),'terminal_h2_authority':False}


def harness_subject(directory, task):
    wanted='HARNESS_RUN' if task=='H1-HARNESS' else 'LAUNCHER_RECOVERY' if task=='H2-LAUNCHER-RECOVERY' else None
    if wanted is None: fail('unregistered harness subject')
    rows=[r for r in records(directory) if r['request']['operation']==wanted]
    if not rows: fail('harness completion lacks an actual owned producer')
    record=rows[-1];request=record['request'];results=produced(record)
    if (record['state']!='CLOSED' or record['replay_sha256']!=digest(results)
            or request['source_binding']!=runtime.binding(graph.build())):
        fail('harness producer is not current and closed')
    for index,result in enumerate(results):
        replay_stage(directory,request,index,result,require_current=index==len(results)-1)
    if task=='H1-HARNESS': validate_h1_native(request,results[-1]['value']['native_fixture_index'],aggregate_pin=results[-1]['value']['aggregate'])
    return {'kind':'CANONICAL_HARNESS_COMPLETION_EVIDENCE_V1','task':task,
        'operation_id':request['id'],'request_sha256':record['request_sha256'],
        'source_binding':request['source_binding'],'producer_request':request,
        'results_sha256':digest(results),'evidence':results[-1]['value']}


def validate_harness_review(response, request):
    evidence=request['harness_evidence']
    if response['harness_evidence_sha256']!=digest(evidence):
        fail('independent harness completion did not bind actual producer evidence')
    disposition=response['harness_disposition']
    if request['task']!='H1-HARNESS':
        if disposition is not None: fail('H2 cannot import an H1 finding disposition')
        return
    fields={'kind','reviewer','request_id','request_sha256','source','protocol_bundle','bundle_review',
        'aggregate','native_fixture_index','findings','limitations','exclusions'}
    producer=evidence['producer_request'];value=evidence['evidence']
    if (not isinstance(disposition,dict) or set(disposition)!=fields
            or disposition['kind']!='H1_FINDING_DISPOSITION_V1'
            or disposition['reviewer']!=request['reviewer'] or disposition['reviewer']==request['owner']
            or disposition['request_id']!=request['id'] or disposition['request_sha256']!=digest(request)
            or disposition['source']!=request['binding']
            or disposition['protocol_bundle']!=producer['inputs']['protocol_bundle']
            or disposition['bundle_review']!=producer['inputs']['bundle_review']
            or disposition['aggregate']!=value['aggregate']
            or disposition['native_fixture_index']!=value['native_fixture_index']
            or disposition['exclusions']!=request['exclusions'] or disposition['limitations']):
        fail('independent H1 disposition lacks actual complete source/producer binding')
    rows=disposition['findings']
    if not isinstance(rows,list) or [r.get('id') for r in rows if isinstance(r,dict)]!=H1_FINDINGS:
        fail('independent H1 disposition must retain exactly all nine findings')
    tests=set(load(verify_pin(value['aggregate']))['successes'])
    native=load(verify_pin(value['native_fixture_index']))
    for row in rows:
        if (set(row)!={'id','clauses','decision','boundary','tests','native_evidence','falsifier','rationale'}
                or row['decision']!='CLOSED' or row['clauses']!=H1_CLAUSES[row['id']] or not row['tests']
                or not set(row['tests'])<=tests or not row['native_evidence']):
            fail('an H1 finding remains open or lacks executed native evidence')
        for key in ('boundary','falsifier','rationale'): handoffs.text(row[key],'independent H1 '+key)
        allowed={digest(role['process_receipt']) for group in native['fixture_groups']
                 if row['id'] in group['finding_ids'] for role in group['roles']+group['adversaries']}
        if len({digest(pin) for pin in row['native_evidence']})!=len(row['native_evidence']):
            fail('duplicate native evidence cannot fill an H1 finding')
        for pin in row['native_evidence']:
            verify_pin(pin)
            if digest(pin) not in allowed:
                fail('H1 finding cites native evidence outside its actual bound fixture groups')


# Fixed prospective H1 contract. These records prove harness conformance only;
# they do not import candidate-specific H2 proof sets or product approval.
H1_FINDINGS = [f'REVIEW-0905-{index:02d}' for index in range(1, 10)]
H1_CLAUSES={
    'REVIEW-0905-01':['INV-VERIFY-048','INV-VERIFY-049'],
    'REVIEW-0905-02':['INV-VERIFY-043','INV-VERIFY-047','INV-VERIFY-049'],
    'REVIEW-0905-03':['INV-VERIFY-046','INV-VERIFY-015'],
    **{f'REVIEW-0905-{i:02d}':['INV-VERIFY-046'] for i in range(4,10)},
}
H1_FRAMEWORKS = ['custom', 'deno', 'flutter', 'jest', 'playwright', 'vitest']
H1_ROLES = ['test_green', 'mutation_red', 'restore_green', 'overapply_red']
H1_COMMON = ['native-class-and-origin', 'runtime-words-refusal', 'wrong-origin-refusal',
             'signal-and-infrastructure-refusal', 'four-role-restoration', 'interruption-and-late-output']
H1_FLUTTER = ['package-config-and-graph', 'nearest-test-config-and-pubspec',
              'yaml-environment-and-absence', 'settings-build-directory', 'assets-and-transformers',
              'private-cache-hooks-plugins', 'sdk-alias-and-startup-writes', 'native-interruption-replay']


def h1_contract(request):
    inputs = request['inputs']; contract = load(verify_pin(inputs['harness_contract']))
    review = load(verify_pin(inputs['bundle_review']))
    fields = {'kind', 'protocol_bundle', 'test_module', 'findings', 'groups'}
    if (not isinstance(contract, dict) or set(contract) != fields
            or contract['kind'] != 'H1_HARNESS_CONTRACT_V1'
            or contract['protocol_bundle'] != inputs['protocol_bundle']
            or contract['test_module'] != 'test_reseal_builder.py'
            or contract['findings'] != H1_FINDINGS):
        fail('H1 requires the fixed complete source-reviewed harness contract')
    if (not isinstance(review, dict) or set(review) != {'kind', 'reviewer', 'source_binding',
            'protocol_bundle', 'harness_contract', 'findings', 'limitations'}
            or review['kind'] != 'H1_BUNDLE_SOURCE_REVIEW_V1'
            or review['source_binding'] != request['source_binding']
            or review['protocol_bundle'] != inputs['protocol_bundle']
            or review['harness_contract'] != inputs['harness_contract']
            or review['reviewer'] == request['owner'] or review['limitations'] != []):
        fail('H1 bundle source review lacks exact current independent source/bundle binding')
    handoffs.owner_name(review['reviewer'])
    rows = review['findings']
    if (not isinstance(rows, list) or [r.get('id') for r in rows if isinstance(r, dict)] != H1_FINDINGS
            or any(set(r) != {'id', 'boundary', 'falsifier', 'rationale'} for r in rows)):
        fail('H1 source review must retain all nine exact finding obligations')
    for row in rows:
        for key in ('boundary', 'falsifier', 'rationale'):
            handoffs.text(row[key], 'independent H1 source ' + key)
    groups = contract['groups']
    if not isinstance(groups, list) or not groups or len(groups) > 64:
        fail('H1 contract requires a finite nonempty native fixture inventory')
    ids=[]; frameworks=set(); covered=set()
    for group in groups:
        if not isinstance(group, dict) or set(group) != {'id', 'finding_ids', 'framework',
                'reviewed_group', 'execution_root', 'tests', 'obligations', 'adversaries'}:
            fail('H1 native fixture recipe schema differs')
        handoffs.text(group['id'], 'H1 fixture ID'); ids.append(group['id'])
        if (group['framework'] not in H1_FRAMEWORKS or not group['finding_ids']
                or not set(group['finding_ids']) <= set(H1_FINDINGS)
                or len(group['finding_ids']) != len(set(group['finding_ids']))
                or not group['tests'] or len(group['tests']) != len(set(group['tests']))
                or any(not isinstance(t,str) or not t.startswith('test_reseal_builder.') for t in group['tests'])
                or group['obligations'] != H1_COMMON + (H1_FLUTTER if group['framework'] == 'flutter' else [])):
            fail('H1 fixture omits its fixed framework/finding/observable obligations')
        expected = load(verify_pin(group['reviewed_group']))
        if expected['test_contract']['framework'] != group['framework'] or set(expected['roles']) != set(H1_ROLES):
            fail('H1 group is not the complete reviewed four-role native contract')
        verify_pin(group['execution_root']) if isinstance(group['execution_root'], dict) else canonical.require_real_directory(Path(group['execution_root']), 'reviewed durable H1 fixture root')
        if not isinstance(group['execution_root'], str) or not Path(group['execution_root']).is_absolute():
            fail('H1 requires an exact durable reviewed fixture directory')
        adversaries=group['adversaries']
        if (not isinstance(adversaries,list) or not adversaries
                or any(not isinstance(a,dict) or set(a) != {'id','role','recipe','expected_refusal','tests'}
                       or a['role'] not in H1_ROLES or not a['expected_refusal'] or not a['tests']
                       or not set(a['tests']) <= set(group['tests']) for a in adversaries)
                or len({a['id'] for a in adversaries}) != len(adversaries)):
            fail('H1 native adversary recipe inventory is incomplete')
        for adverse in adversaries: verify_pin(adverse['recipe'])
        frameworks.add(group['framework']); covered.update(group['finding_ids'])
    if len(ids) != len(set(ids)) or frameworks != set(H1_FRAMEWORKS) or covered != set(H1_FINDINGS):
        fail('H1 cannot omit a native framework or finding from its finite contract')
    return contract


class H1NativeEmitter:
    """Actual fixed-role execution/emission for reviewed durable native fixtures.

    The pinned harness tests call this object. Their fixture setup/mutations are
    separately reviewed; no supplied report, argv or boolean can manufacture a
    native process. Incomplete or unimplemented native cases remain explicit.
    """
    def __init__(self, request, directory, bundle, module, contract):
        self.request=request; self.directory=directory; self.bundle=bundle
        self.module=module; self.contract=contract; self.results={}; self.case=None

    def run_role(self, group_id, role, *, adversary=None):
        group = next((g for g in self.contract['groups'] if g['id']==group_id), None)
        if group is None or role not in H1_ROLES or self.case not in group['tests']:
            fail('H1 native call is outside its exact reviewed case/group/role')
        key=(group_id,role,adversary)
        if key in self.results: fail('H1 cannot replay or overwrite a native role')
        reviewed=load(verify_pin(group['reviewed_group'])); recipe=reviewed['roles'][role]
        expected_refusal=None
        if adversary is not None:
            adverse=next((a for a in group['adversaries'] if a['id']==adversary and a['role']==role),None)
            if adverse is None or self.case not in adverse['tests']: fail('undeclared H1 native adversary')
            recipe=load(verify_pin(adverse['recipe'])); expected_refusal=adverse['expected_refusal']
        if recipe.get('mode')!='execute' or recipe.get('existing_receipt') is not None:
            fail('H1 native evidence requires actual execution, never an imported role receipt')
        root=Path(group['execution_root']); canonical.require_real_directory(root,'durable native fixture')
        if root == graph.ROOT or root.is_relative_to(graph.ROOT):
            fail('H1 native fixtures cannot mutate the product repository')
        reseal=self.module
        source_before=tracked_snapshot(root)
        test=reviewed['coverage'][0]['test']
        reseal._validate_test_contract(reviewed['test_contract'],test,'H1 native contract',root,source_before['source'])
        mutable=tuple(sorted({r['mutation']['target'] for r in reviewed['roles'].values() if r.get('mutation')}))
        toolchain=reseal.validate_toolchain_attestation(root,recipe['toolchain'],recipe['argv'],group['framework'],
            test['path'],self.bundle,'H1 native toolchain',mutable_source_paths=mutable)
        # The actual fixture must already be in the exact reviewed role state.
        # This adapter does not synthesize its mutation or rewrite its source.
        mutation=recipe.get('mutation')
        if mutation is not None:
            original=canonical.git_output(root,'show',source_before['source']['head']+':'+mutation['target'])
            expected=original.replace(mutation['old'].encode(),mutation['new'].encode(),1)
            if (hashlib.sha256(original).hexdigest()!=mutation['target_sha256']
                    or original.count(mutation['old'].encode())!=1 or read(root/mutation['target'])!=expected):
                fail('H1 native role lacks its exact reviewed mutation bytes')
        leaf=self.directory/('native-'+str(len(self.results)).zfill(4)); leaf.mkdir(mode=0o700)
        intent={'kind':'H1_NATIVE_PROCESS_INTENT_V1','operation_id':self.request['id'],
            'case':self.case,'group':group_id,'role':role,'adversary':adversary,
            'execution_root':str(root),'recipe_sha256':digest(recipe),'source':source_before,
            'bundle':self.bundle,'owner_process':process_identity()}
        write_new(leaf/'intent.json',intent)
        from unittest.mock import patch
        original_popen=reseal.subprocess.Popen; children=[]
        def observed_popen(*args,**kwargs):
            child=original_popen(*args,**kwargs); children.append(child); return child
        try:
            with patch.object(reseal.subprocess,'Popen',side_effect=observed_popen):
                code,stdout,stderr=reseal._run_proof_command_streams(root,recipe['argv'],None,
                    reseal.MAX_PROOF_OUTPUT_BYTES,process_cwd=Path(toolchain['process_cwd']))
            if not children or any(child.poll() is None for child in children):
                fail('native fixture has no actual settled owned process')
            for child in children:
                try: os.killpg(child.pid,0)
                except ProcessLookupError: pass
                else: fail('native descendants remain live after producer completion')
            canonical.atomic_bytes_new(leaf/'stdout',stdout); canonical.atomic_bytes_new(leaf/'stderr',stderr)
            refusal=None
            try:
                reseal._parse_bound_test_result(reviewed,role,code,stdout,stderr,'H1 native fixture',execution_root=root)
            except reseal.Refusal as error: refusal=str(error)
            if (expected_refusal is None and refusal is not None
                    or expected_refusal is not None and refusal != expected_refusal):
                fail('actual native result differs from its reviewed exact success/refusal boundary')
            source_after=tracked_snapshot(root)
            if source_after != source_before: fail('native command changed its reviewed source or mode')
            value={'kind':'H1_NATIVE_PROCESS_RECEIPT_V1','intent':file_pin(leaf/'intent.json'),
                'exit_code':code,'children':[{'pid':p.pid,'exit_code':p.returncode} for p in children],
                'settled':True,'stdout':file_pin(leaf/'stdout'),'stderr':file_pin(leaf/'stderr'),
                'refusal':refusal,'toolchain':toolchain,'source_before':source_before,'source_after':source_after}
            write_new(leaf/'receipt.json',value)
            self.results[key]={'process_receipt':file_pin(leaf/'receipt.json'),'stdout':value['stdout'],
                'stderr':value['stderr'],'native_reports':[value['stdout']],
                'toolchain':toolchain,'source_before':source_before,'source_after':source_after,'mutation':mutation}
            return value
        except BaseException as error:
            write_new(leaf/'failure.json',{'type':type(error).__name__,'message':str(error)[:4096]})
            raise

    def publish(self):
        groups=[]; artifacts=[]
        for item in self.contract['groups']:
            roles=[]; adversaries=[]
            for role in H1_ROLES:
                value=self.results.get((item['id'],role,None))
                if value is not None: roles.append({'role':role,**value}); artifacts.append(value['process_receipt'])
            for adverse in item['adversaries']:
                value=self.results.get((item['id'],adverse['role'],adverse['id']))
                if value is not None:
                    adversaries.append({k:v for k,v in {'id':adverse['id'],'role':adverse['role'],
                        **value,'expected_refusal':adverse['expected_refusal']}.items()
                        if k in {'id','role','process_receipt','stdout','stderr','native_reports','expected_refusal'}})
                    artifacts.append(value['process_receipt'])
            groups.append({'id':item['id'],'finding_ids':item['finding_ids'],'framework':item['framework'],
                'reviewed_group':item['reviewed_group'],'execution_root':item['execution_root'],
                'roles':roles,'adversaries':adversaries})
        result={'kind':'H1_NATIVE_FIXTURE_INDEX_V1','operation_id':self.request['id'],
            'bundle':self.bundle,'harness_contract':self.request['inputs']['harness_contract'],
            'fixture_groups':groups,'artifacts':artifacts}
        write_new(self.directory/'native-index.json',result)
        return file_pin(self.directory/'native-index.json')


def run_h1_aggregate(request, path):
    import importlib.util
    import unittest
    contract=h1_contract(request)
    with canonical.ProtocolBundleCapture(verify_pin(request['inputs']['protocol_bundle']),
            request['inputs']['protocol_bundle']['sha256']) as bundle:
        module_path=Path(request['inputs']['protocol_bundle']['path']).parent/'test_reseal_builder.py'
        spec=importlib.util.spec_from_file_location('test_reseal_builder',module_path)
        module=importlib.util.module_from_spec(spec); sys.modules[spec.name]=module; spec.loader.exec_module(module)
        suite=unittest.defaultTestLoader.loadTestsFromModule(module)
        def flattened(value):
            if isinstance(value,unittest.TestSuite):
                return [case for child in value for case in flattened(child)]
            return [value]
        cases=flattened(suite); ids=[c.id() for c in cases]
        if not ids or len(ids)!=len(set(ids)): fail('H1 full fixed module inventory is empty or duplicated')
        required={case for group in contract['groups'] for case in group['tests']}
        if not required <= set(ids): fail('reviewed H1 native cases are missing from the full module')
        emitter=H1NativeEmitter(request,path,bundle.binding,module.reseal,contract)
        module.H1_NATIVE_EVIDENCE=emitter
        write_new(path/'harness-intent.json',{'kind':'H1_AGGREGATE_INTENT_V1','operation_id':request['id'],
            'source':tracked_snapshot(graph.ROOT),'bundle':bundle.binding,'case_ids':ids,
            'interpreter':file_pin(Path(sys.executable).resolve()),'environment':{k:os.environ.get(k) for k in ('PATH','LANG','LC_ALL','PYTHONDONTWRITEBYTECODE','PYTHONHASHSEED','PYTHONNOUSERSITE')}})
        class Result(unittest.TextTestResult):
            def __init__(self,*args,**kwargs): super().__init__(*args,**kwargs); self.executed=[];self.passed=[];self.adverse=[]
            def startTest(self,test): self.executed.append(test.id());emitter.case=test.id();super().startTest(test)
            def addSuccess(self,test): self.passed.append(test.id());super().addSuccess(test)
            def addFailure(self,test,error): self.adverse.append({'id':test.id(),'kind':'failure'});super().addFailure(test,error)
            def addError(self,test,error): self.adverse.append({'id':test.id(),'kind':'error'});super().addError(test,error)
            def addSkip(self,test,reason): self.adverse.append({'id':test.id(),'kind':'skip','reason':reason});super().addSkip(test,reason)
            def addExpectedFailure(self,test,error): self.adverse.append({'id':test.id(),'kind':'expected_failure'});super().addExpectedFailure(test,error)
            def addUnexpectedSuccess(self,test): self.adverse.append({'id':test.id(),'kind':'unexpected_success'});super().addUnexpectedSuccess(test)
            def addSubTest(self,test,subtest,error):
                if error is not None: self.adverse.append({'id':test.id(),'kind':'subtest','description':str(subtest)})
                super().addSubTest(test,subtest,error)
        result=unittest.TextTestRunner(verbosity=2,resultclass=Result).run(suite)
        native=emitter.publish();bundle.assert_unchanged();h1_contract(request)
        aggregate={'kind':'H1_OWNED_AGGREGATE_V1','operation_id':request['id'],
            'intent':file_pin(path/'harness-intent.json'),'planned':ids,'executed':result.executed,
            'successes':result.passed,'adverse':result.adverse,'native_fixture_index':native}
        write_new(path/'aggregate.json',aggregate)
        if result.executed!=ids or result.passed!=ids or result.adverse:
            fail('full H1 aggregate has incomplete or adverse actual execution')
        return {'aggregate':file_pin(path/'aggregate.json'),'native_fixture_index':native}



def _h1_bound_native_row(request, group, expected, row, reviewed, successful, bundle, owner_process, stage):
    fields={'role','process_receipt','stdout','stderr','native_reports','toolchain','source_before','source_after','mutation'}
    adversary=None
    if 'id' in row:
        fields={'id','role','process_receipt','stdout','stderr','native_reports','expected_refusal'}
        matches=[a for a in expected['adversaries'] if a['id']==row['id']]
        if len(matches)!=1: fail('H1 receipt has no unique reviewed adversary')
        adversary=matches[0]
        if row['role']!=adversary['role'] or row['expected_refusal']!=adversary['expected_refusal']:
            fail('H1 adversary role/refusal differs from the exact reviewed case')
        recipe=load(verify_pin(adversary['recipe']))
    else:
        if row.get('role') not in H1_ROLES: fail('unknown H1 native role')
        recipe=reviewed['roles'][row['role']]
    if set(row)!=fields or row['native_reports']!=[row['stdout']]:
        fail('H1 native role/adversary fields differ from fixed emission schema')
    receipt_path=verify_pin(row['process_receipt'])
    if receipt_path.parent.parent!=stage or not receipt_path.parent.name.startswith('native-'):
        fail('H1 native receipt is outside its actual owned aggregate stage')
    receipt=load(receipt_path)
    if (set(receipt)!={'kind','intent','exit_code','children','settled','stdout','stderr','refusal',
            'toolchain','source_before','source_after'} or receipt['kind']!='H1_NATIVE_PROCESS_RECEIPT_V1'
            or type(receipt['exit_code']) is not int or receipt['settled'] is not True
            or not isinstance(receipt['children'],list) or not receipt['children']
            or any(not isinstance(c,dict) or set(c)!={'pid','exit_code'} or type(c['pid']) is not int
                or c['pid']<=1 or type(c['exit_code']) is not int for c in receipt['children'])
            or len({c['pid'] for c in receipt['children']})!=len(receipt['children'])):
        fail('H1 native receipt is not a complete actual settled process observation')
    intent_path=verify_pin(receipt['intent']);intent=load(intent_path)
    if (intent_path.parent!=receipt_path.parent or set(intent)!={'kind','operation_id','case','group','role',
            'adversary','execution_root','recipe_sha256','source','bundle','owner_process'}
            or intent['kind']!='H1_NATIVE_PROCESS_INTENT_V1' or intent['operation_id']!=request['id']
            or intent['group']!=group['id'] or intent['role']!=row['role']
            or intent['adversary']!=(adversary['id'] if adversary else None)
            or intent['case'] not in successful or intent['case'] not in expected['tests']
            or adversary is not None and intent['case'] not in adversary['tests']
            or intent['execution_root']!=group['execution_root'] or intent['bundle']!=bundle
            or intent['owner_process']!=owner_process or intent['recipe_sha256']!=digest(recipe)
            or intent['source']!=receipt['source_before'] or receipt['source_before']!=receipt['source_after']
            or receipt['stdout']!=row['stdout'] or receipt['stderr']!=row['stderr']
            or receipt['toolchain']!=recipe['toolchain'] or receipt['refusal']!=row.get('expected_refusal')):
        fail('H1 receipt differs from its actual successful case/recipe/adversary/source/owner')
    for name in ('stdout','stderr'):
        if verify_pin(row[name]).parent!=receipt_path.parent:
            fail('H1 native streams are not its actual process-owned raw outputs')
    if adversary is None:
        if (any(row[k]!=receipt[k] for k in ('toolchain','source_before','source_after'))
                or row['mutation']!=recipe.get('mutation')):
            fail('H1 native index row differs from its emitted recipe/receipt')
    return receipt,intent,recipe


def validate_h1_native(request, index_pin, *, aggregate_pin):
    contract=h1_contract(request); index=load(verify_pin(index_pin))
    aggregate=load(verify_pin(aggregate_pin));stage=Path(index_pin['path']).parent
    if (Path(aggregate_pin['path']).parent!=stage or aggregate.get('operation_id')!=request['id']
            or aggregate.get('native_fixture_index')!=index_pin or aggregate.get('adverse')
            or not aggregate.get('planned') or aggregate.get('executed')!=aggregate['planned']
            or aggregate.get('successes')!=aggregate['planned']):
        fail('H1 native replay lacks its exact owned successful aggregate')
    successful=set(aggregate['successes']); owner_process=load(stage/'owned.json')['process']
    with canonical.ProtocolBundleCapture(verify_pin(request['inputs']['protocol_bundle']),
            request['inputs']['protocol_bundle']['sha256']) as bundle:
        if (set(index) != {'kind','operation_id','bundle','harness_contract','fixture_groups','artifacts'}
                or index['kind']!='H1_NATIVE_FIXTURE_INDEX_V1' or index['operation_id']!=request['id']
                or index['bundle']!=bundle.binding or index['harness_contract']!=request['inputs']['harness_contract']
                or len(index['fixture_groups'])!=len(contract['groups'])):
            fail('H1 native index is not the exact owned contract')
        # The fixed native parser remains the source of class/origin decisions.
        import importlib.util
        source=Path(request['inputs']['protocol_bundle']['path']).parent/'reseal_builder.py'
        spec=importlib.util.spec_from_file_location('h1_replay_reseal',source)
        reseal=importlib.util.module_from_spec(spec);sys.modules[spec.name]=reseal;spec.loader.exec_module(reseal)
        artifacts=[]
        for group,expected in zip(index['fixture_groups'],contract['groups']):
            if (set(group)!={'id','finding_ids','framework','reviewed_group','execution_root','roles','adversaries'}
                    or any(group[k]!=expected[k] for k in ('id','finding_ids','framework','reviewed_group','execution_root'))
                    or [r.get('role') for r in group['roles']]!=H1_ROLES
                    or [a.get('id') for a in group['adversaries']]!=[a['id'] for a in expected['adversaries']]):
                fail('H1 native coverage is incomplete; real framework/Flutter repair evidence remains open')
            reviewed=load(verify_pin(group['reviewed_group']));root=Path(group['execution_root'])
            for row in group['roles']+group['adversaries']:
                receipt,intent,recipe=_h1_bound_native_row(request,group,expected,row,reviewed,
                    successful,bundle.binding,owner_process,stage)
                artifacts.append(row['process_receipt'])
                stdout=read(verify_pin(row['stdout']));stderr=read(verify_pin(row['stderr']))
                refusal=None
                try: reseal._parse_bound_test_result(reviewed,row['role'],receipt['exit_code'],stdout,stderr,'H1 native fixture',execution_root=root)
                except reseal.Refusal as error: refusal=str(error)
                if refusal!=row.get('expected_refusal') or refusal!=receipt['refusal']:
                    fail('H1 native current parser replay differs')
                mutable=tuple(sorted({r['mutation']['target'] for r in reviewed['roles'].values() if r.get('mutation')}))
                reseal.validate_toolchain_attestation(root,receipt['toolchain'],recipe['argv'],group['framework'],
                    reviewed['coverage'][0]['test']['path'],bundle.binding,'H1 replay toolchain',mutable_source_paths=mutable)
            # Final native fixture source must be the original green source,
            # with all mutations restored, not the RED afterimage.
            green=load(verify_pin(group['roles'][0]['process_receipt']))['source_before']
            if tracked_snapshot(root)!=green: fail('H1 durable fixture is not exactly restored for final replay')
        if index['artifacts']!=artifacts: fail('H1 complete native artifact inventory differs')
        bundle.assert_unchanged()
    return index


# Private additive fragment for graph_lifecycle.py. No import-time execution.
# Uses its existing canonical/graph/runtime/records/produced/replay_stage APIs.

_CONTROL_PUBLICATION_STAGES = {
    'FRESH_GENERATION': ('SETTLE_STATE', STATE_PATH),
    'ANCHOR_ACTIVATE': ('SETTLE_STATE', STATE_PATH),
    'REPEAT_ADVANCE': ('SETTLE_STATE', STATE_PATH),
    'BOOTSTRAP_WRITE': ('SETTLE_LEDGER', LEDGER_PATH),
    'LEDGER_WRITE': ('SETTLE_LEDGER', LEDGER_PATH),
}
_CONTROL_PUBLICATION_OPERATIONS = frozenset({
    'BOOTSTRAP_LEDGER', 'LEDGER_RENEWAL', 'ANCHOR_INVALIDATION',
    'ZERO', 'REPEAT-1', 'REPEAT-2',
})


def _lineage_controls(root, values):
    if not isinstance(values, dict) or set(values) != set(canonical.MUTABLE_CONTROL_OUTPUTS):
        fail('control lineage has an incomplete control inventory')
    result = {}
    for relative, item in values.items():
        if item is None:
            result[relative] = None
            continue
        if (not isinstance(item, dict) or set(item) not in
                ({'sha256', 'bytes', 'mode'}, {'path', 'sha256', 'bytes', 'mode'})
                or not canonical.is_sha256(item.get('sha256'))
                or type(item.get('bytes')) is not int or item['bytes'] < 0
                or type(item.get('mode')) is not int or not 0 <= item['mode'] <= 0o7777
                or ('path' in item and item['path'] != str(root / relative))):
            fail('control lineage has an invalid file identity')
        result[relative] = {key: item[key] for key in ('sha256', 'bytes', 'mode')}
    return result


def _lineage_git_control(root, head, relative, expected):
    raw = canonical.git_output(root, 'ls-tree', '-z', head, '--', relative)
    if not raw:
        if expected is not None:
            fail('control publication omits its produced tracked image')
        return
    rows = raw.rstrip(b'\0').split(b'\0')
    if len(rows) != 1:
        fail('control publication has ambiguous tracked identity')
    metadata, path = rows[0].split(b'\t', 1)
    mode, kind, _oid = metadata.decode().split()
    if (path.decode() != relative or mode not in {'100644', '100755'}
            or kind != 'blob' or expected is None):
        fail('control publication is not its exact regular tracked image')
    content = canonical.git_output(root, 'show', f'{head}:{relative}')
    if (canonical.sha256_bytes(content) != expected['sha256']
            or len(content) != expected['bytes']
            or bool(expected['mode'] & 0o111) != (mode == '100755')):
        fail('control publication bytes or executable mode differ from its produced image')


def _lineage_capture_record(stack, directory, record):
    capture = stack.enter_context(canonical.RetainedTreeCapture(
        operation_path(directory, record['request']['id']), 'control lineage operation'))
    results = produced(record)
    request = record['request']
    external = []
    for result in results:
        value = result['value']
        if result['stage'] == 'SWEEP_RUN':
            external.append(stack.enter_context(canonical.RetainedTreeCapture(value['round_dir'], 'control lineage detector round')))
        elif result['stage'] == 'ANCHOR_FREEZE':
            anchor = stack.enter_context(canonical.RetainedFileCapture(value['anchor']['path'], 'control lineage frozen anchor', value['anchor']['sha256']))
            external.append(anchor)
            external.append(stack.enter_context(canonical.RetainedTreeCapture(anchor.json()['origin']['evidence_root'], 'control lineage anchor origin')))
        elif result['stage'] == 'REPEAT_QUALIFY':
            external.append(stack.enter_context(canonical.RetainedTreeCapture(Path(value['qualification']['path']).parent, 'control lineage qualification round')))
        elif result['stage'] in {'SETTLE_STATE', 'SETTLE_LEDGER'}:
            pin=value['local_publication']
            external.append(stack.enter_context(canonical.RetainedFileCapture(pin['path'], 'local control publication',pin['sha256'])))
    # Returning captures lets the outermost consumer assert them at its own
    # terminal boundary, after all later records/source reads have finished.
    capture._lineage_external = external
    if (record['state'] != 'CLOSED' or len(results) != len(request['stages'])
            or record['replay_sha256'] != digest(results)):
        fail('control lineage requires an exact CLOSED producer result chain')
    first = results[0]['before'] if results else None
    if first != {key: request['canonical_before'][key] for key in ('source', 'modes', 'controls')}:
        fail('control lineage first source differs from the actual owned request')
    for index, result in enumerate(results):
        replay_stage(directory, request, index, result, require_current=False)
        if index and result['before'] != results[index - 1]['after']:
            # The sole externally performed step is exact Git publication after
            # the preceding producer. Its before snapshot may have the new HEAD.
            previous = results[index - 1]
            relation = _CONTROL_PUBLICATION_STAGES.get(previous['stage'])
            if relation is None or result['stage'] != relation[0]:
                fail('control lineage has an unowned inter-stage transition')
            if (result['before']['modes'] != previous['after']['modes']
                    or result['before']['controls'] != previous['after']['controls']):
                fail('control settlement changed produced bytes or modes')
            settlement_relation(previous['after']['source'], result['before']['source'], (relation[1],))
    return results, capture


def validate_control_publication_lineage(directory, root, *, origin_source, origin_modes, origin_controls):
    """Derive a read-only proof of only actual owned control publications.

    The caller supplies origin fields from a separately replayed canonical
    receipt/stage, never from a user assertion. Each intervening Git commit has
    exactly one actual CLOSED producer/settlement owner. No final-tree shortcut.
    """
    root = canonical._require_repository_root(root)
    if root != graph.ROOT.resolve():
        fail('control lineage cannot validate another checkout')
    canonical._validate_source_snapshot_value(origin_source, 'control lineage origin')
    if origin_source['clean'] is not True:
        fail('control lineage origin is not clean')
    paths = [item['path'] for item in origin_source['manifest']]
    if set(origin_modes) != set(paths):
        fail('control lineage source mode inventory differs')
    canonical.validate_canonical_state(root)
    current = canonical.require_clean_snapshot(root, explicit_paths=paths)
    current_modes = {p: stat.S_IMODE((root / p).lstat().st_mode) for p in paths}
    if current['manifest'] != origin_source['manifest'] or current_modes != origin_modes:
        fail('control lineage cannot preserve authority across source or mode changes')
    origin_controls = _lineage_controls(root, origin_controls)
    endpoint = tracked_snapshot(root)
    current_controls = _lineage_controls(root, endpoint['controls'])
    canonical._resolve_exact_commit(root, origin_source['head'], 'control lineage origin')
    canonical._require_ancestor(root, origin_source['head'], current['head'], 'control publication lineage')
    commits = canonical.git_output(root, 'rev-list', '--first-parent', '--reverse',
        f"{origin_source['head']}..{current['head']}").decode().splitlines()
    inventory = records(directory)
    index_before = canonical.git_output(root, 'ls-files', '--stage', '-z')
    links = []
    with contextlib.ExitStack() as stack:
        captures = []
        owners = {}
        for record in inventory:
            request = record['request']
            if record['state'] != 'CLOSED' or request['operation'] not in _CONTROL_PUBLICATION_OPERATIONS:
                continue
            preliminary = produced(record)
            relevant = any(item['stage'] in {'SETTLE_STATE', 'SETTLE_LEDGER'}
                           and item['after']['source']['head'] in commits for item in preliminary)
            if not relevant:
                continue
            results, capture = _lineage_capture_record(stack, directory, record)
            captures.append(capture)
            if results != preliminary:
                fail('control lineage result changed during capture')
            for index, settled in enumerate(results):
                if not index:
                    continue
                producer = results[index - 1]
                pair = _CONTROL_PUBLICATION_STAGES.get(producer['stage'])
                if pair is None or settled['stage'] != pair[0]:
                    continue
                commit = settled['after']['source']['head']
                if commit not in commits:
                    continue
                if commit in owners:
                    fail('control publication has multiple claimed producer owners')
                owners[commit] = (record, producer, settled, pair[1])
        head, controls_before = origin_source['head'], origin_controls
        for commit in commits:
            if commit not in owners:
                fail('control publication lacks an actual CLOSED producer and settlement')
            record, producer, settled, relative = owners[commit]
            before, after = producer['before'], producer['after']
            if (before['source']['head'] != head or after['source']['head'] != head
                    or before['source']['manifest'] != endpoint['source']['manifest']
                    or after['source']['manifest'] != before['source']['manifest']
                    or before['modes'] != endpoint['modes'] or after['modes'] != before['modes']
                    or _lineage_controls(root, before['controls']) != controls_before):
                fail('control producer source/control lineage is not contiguous')
            next_controls = _lineage_controls(root, after['controls'])
            if {p for p in controls_before if controls_before[p] != next_controls[p]} != {relative}:
                fail('control producer changed other controls or produced no change')
            if (settled['after']['source']['head'] != commit
                    or settled['after']['modes'] != after['modes']
                    or _lineage_controls(root, settled['after']['controls']) != next_controls):
                fail('control settlement does not preserve its exact produced image')
            settlement_relation(after['source'], settled['after']['source'], (relative,))
            for name in (STATE_PATH, LEDGER_PATH):
                _lineage_git_control(root, head, name, controls_before[name])
                _lineage_git_control(root, commit, name, next_controls[name])
            links.append({'operation_id': record['request']['id'],
                'request_sha256': record['request_sha256'], 'event_head': record['event_head'],
                'producer_stage': producer['stage'], 'producer_result_sha256': digest(producer),
                'settlement_result_sha256': digest(settled), 'parent': head, 'commit': commit,
                'path': relative, 'before': controls_before[relative], 'after': next_controls[relative]})
            head, controls_before = commit, next_controls
        if controls_before != current_controls or head != current['head']:
            fail('current controls differ from the complete published lineage')
        if any(link['path'] == LEDGER_PATH for link in links):
            canonical.validate_canonical_audit_ledger(root)
            canonical.validate_current_audit_coverage(root)
        if (records(directory) != inventory or tracked_snapshot(root) != endpoint
                or canonical.git_output(root, 'ls-files', '--stage', '-z') != index_before
                or canonical.require_clean_snapshot(root, explicit_paths=paths) != current
                or {p: stat.S_IMODE((root / p).lstat().st_mode) for p in paths} != current_modes):
            fail('control lineage source, metadata or current controls changed during replay')
        for capture in captures:
            for external in capture._lineage_external:
                external.assert_unchanged(allow_parent_metadata_changes=True)
            capture.assert_unchanged(allow_parent_metadata_changes=True)
        return {'kind': 'VALIDATED_CONTROL_PUBLICATION_LINEAGE_V1',
            'origin_head': origin_source['head'], 'current_head': current['head'],
            'source_manifest_sha256': digest(current['manifest']),
            'source_modes_sha256': digest(current_modes), 'links': links,
            'current_controls_sha256': digest(current_controls), 'source': current,
            'authority': 'actual closed canonical producers and exact control-only Git publications'}


def validate_central_after_control_publication(directory, root, record):
    from scripts.masterpiece import central_verification
    with contextlib.ExitStack() as stack:
        results, operation_capture = _lineage_capture_record(stack, directory, record)
        request = record['request']
        if request['operation'] != 'CENTRAL' or len(results) != 1:
            fail('CENTRAL control lineage requires the actual standalone producer')
        receipt = verify_pin(results[0]['value']['receipt'])
        central_capture = stack.enter_context(canonical.RetainedTreeCapture(receipt.parent, 'CENTRAL lineage evidence'))
        checked = central_verification.validate(root, receipt.parent,
            receipt_sha256=results[0]['value']['receipt']['sha256'], require_current_source=False)
        if digest(checked) != results[0]['value']['validated_sha256']:
            fail('CENTRAL lineage receipt differs from actual produced evidence')
        intent = load(receipt.parent / 'intent.json')
        origin = intent['inputs']
        if origin != request['canonical_before']['central']:
            fail('CENTRAL lineage origin differs from its actual owned request')
        now = central_verification.inputs(root)
        if (origin['source']['manifest'] != now['source']['manifest']
                or origin['source_modes'] != now['source_modes'] or origin['environment'] != now['environment']):
            fail('CENTRAL requires new evidence after source, mode or environment change')
        lineage = validate_control_publication_lineage(directory, root, origin_source=origin['source'],
            origin_modes=origin['source_modes'], origin_controls=origin['controls'])
        if central_verification.inputs(root) != now:
            fail('CENTRAL current inputs changed during control lineage replay')
        for external in operation_capture._lineage_external:
            external.assert_unchanged(allow_parent_metadata_changes=True)
        operation_capture.assert_unchanged(allow_parent_metadata_changes=True)
        central_capture.assert_unchanged(allow_parent_metadata_changes=True)
        return {'receipt_sha256': results[0]['value']['receipt']['sha256'],
            'operation_id': request['id'], 'request_sha256': record['request_sha256'],
            'lineage': lineage, 'source': now['source'],
            'authority': 'actual standalone CENTRAL plus exact owned control-publication lineage'}


def validate_current_qualification_after_control_publication(directory, root):
    """Current qualification consumer; CP's exact-source leaf remains unchanged."""
    with contextlib.ExitStack() as stack:
        state_capture = stack.enter_context(canonical.RetainedFileCapture(root / STATE_PATH, 'current qualification state'))
        # Reuse G12's independently reviewed consumed-role witness. It retains
        # prior reconciliation/anchor/repeat dependencies until this whole
        # current-authority observation returns, not just its first validation.
        dependencies = stack.enter_context(canonical._audit_generations()._EvidenceWitness(canonical))
        dependencies.prior_control(state_capture.json()['masterpiece_control'])
        state = canonical.validate_masterpiece_state(root / STATE_PATH, root, require_complete=False)
        control = state['masterpiece_control']
        if not control['qualified_repeats']:
            fail('no actual qualification CENTRAL exists before the first repeat')
        active = control['active_anchor']; last = control['qualified_repeats'][-1]
        anchor_capture = stack.enter_context(canonical.RetainedFileCapture(active['path'], 'qualification lineage anchor', active['sha256']))
        anchor = canonical.validate_anchor(active['path'])
        round_dir = Path(last['round_dir'])
        round_capture = stack.enter_context(canonical.RetainedTreeCapture(round_dir, 'qualification lineage round'))
        reconciliation_binding = control['r122_reconciliation']
        reconciliation_capture = stack.enter_context(canonical.RetainedFileCapture(reconciliation_binding['path'],
            'qualification lineage reconciliation', reconciliation_binding['sha256']))
        receipt = canonical.validate_historical_qualification_receipt(round_dir, active['path'], reconciliation_binding['path'])
        if canonical.sha256_file(round_dir / '_qualification.json') != last['qualification_sha256']:
            fail('current aggregate qualification receipt identity changed')
        source = canonical.require_clean_snapshot(root, explicit_paths=canonical.anchor_source_paths(anchor))
        dispatch = load(round_dir / '_dispatch.json')
        if (dispatch['source']['manifest'] != source['manifest']
                or canonical.audit_input_fingerprint({r['path']:r['sha256'] for r in source['manifest']})
                != anchor['origin']['audit_input_fingerprint']):
            fail('qualification control lineage cannot accept changed anchor inputs')
        inventory = records(directory); matches = []
        for record in inventory:
            if record['state'] != 'CLOSED' or record['request']['operation'] not in {'REPEAT-1', 'REPEAT-2'}:
                continue
            for item in produced(record):
                if (item['stage'] == 'REPEAT_QUALIFY'
                        and item['value']['qualification']['sha256'] == last['qualification_sha256']
                        and item['value']['qualification']['path'] == str(round_dir / '_qualification.json')):
                    matches.append((record, item))
        if len(matches) != 1:
            fail('qualification has no unique actual CLOSED repeat producer')
        record, qualifying = matches[0]
        results, operation_capture = _lineage_capture_record(stack, directory, record)
        if qualifying not in results or qualifying['before']['source']['head'] != receipt['source']['head']:
            fail('qualification origin differs from the actual owned stage')
        origin = qualifying['before']
        lineage = validate_control_publication_lineage(directory, root, origin_source=origin['source'],
            origin_modes=origin['modes'], origin_controls=origin['controls'])
        if (records(directory) != inventory
                or canonical.require_clean_snapshot(root, explicit_paths=canonical.anchor_source_paths(anchor)) != source):
            fail('qualification source or lifecycle evidence changed during replay')
        for external in operation_capture._lineage_external:
            external.assert_unchanged(allow_parent_metadata_changes=True)
        for capture in (state_capture, anchor_capture, round_capture, reconciliation_capture, operation_capture):
            capture.assert_unchanged(allow_parent_metadata_changes=True)
        return {'qualification': receipt, 'qualification_sha256': last['qualification_sha256'],
            'state': state, 'anchor': anchor, 'source': source, 'lineage': lineage,
            'authority': 'actual qualification CENTRAL with current aggregate and exact owned control publication'}



import re

# Closed recovery for canonical writers whose only mutation is their final atomic_json.
LEGACY_CONTROL_WRITERS = {
    'ANCHOR_ACTIVATE': ('activate_anchor', STATE_PATH, 'state'),
    'REPEAT_ADVANCE': ('advance_round', STATE_PATH, 'state'),
    'BOOTSTRAP_WRITE': ('bootstrap_ledger', LEDGER_PATH, 'ledger'),
}
LEGACY_CONTROL_INTENT = 'CANONICAL_CONTROL_PUBLICATION_INTENT_V1'
G12_LOCKED_WRITERS = frozenset({'FRESH_GENERATION', 'LEDGER_WRITE'})
G12_LOCK_INTENT = 'G12_CANONICAL_WRITER_LOCK_INTENT_V1'


def _legacy_before_state(before):
    root = graph.ROOT
    head = before['source']['head']
    entry = canonical.git_output(root, 'ls-tree', head, '--', STATE_PATH).decode().strip().split(maxsplit=3)
    if (len(entry) != 4 or entry[0] not in {'100644', '100755'}
            or entry[1] != 'blob' or entry[3] != STATE_PATH):
        fail('canonical recovery beforestate is not the actual regular Git blob')
    raw = canonical.git_output(root, 'show', head + ':' + STATE_PATH)
    if (hashlib.sha256(raw).hexdigest() != before['controls'][STATE_PATH]['sha256']
            or (entry[0] == '100755') != bool(before['controls'][STATE_PATH]['mode'] & 0o111)):
        fail('canonical recovery beforestate differs from its committed producer input')
    return graph.strict_json(raw)


def _legacy_proof_witness(evidence, record, before, stage):
    """Known consumed roles only; rejected log JSON never grants path authority."""
    root = graph.ROOT; inputs = record['request']['inputs']
    prior = _legacy_before_state(before)
    sweep = previous_value(record, 'SWEEP_RUN')
    evidence.round(sweep['round_dir'])
    evidence.binding(sweep['dispatch'])
    evidence.binding(inputs['reachable'])
    if stage == 'BOOTSTRAP_WRITE':
        return prior
    # Current coverage consumes every retained generation up to this producer's
    # original HEAD. Later generations never enlarge an old intent's input set.
    commits = canonical.git_output(root, 'rev-list', '--first-parent', '--reverse',
        before['source']['head'], '--', LEDGER_PATH).decode().splitlines()
    for commit in commits:
        try:
            ledger = graph.strict_json(canonical.git_output(root, 'show', commit + ':' + LEDGER_PATH))
        except (ValueError, canonical.ContractError):
            continue  # The canonical coverage validator decides invalid legacy history.
        if not isinstance(ledger, dict) or 'bootstrap' not in ledger:
            continue
        dispatch = evidence.bootstrap(ledger)
        if ledger.get('version') == 3:
            source_state = canonical._historical_canonical_state(root, dispatch['source']['head'])
            transition = source_state.get('fresh_generation') or {}
            origin = transition.get('prior_state') or {}
            old_state = canonical._historical_canonical_state(root, origin.get('commit'))
            if isinstance(old_state.get('masterpiece_control'), dict):
                evidence.prior_control(old_state['masterpiece_control'])
    if isinstance(prior.get('masterpiece_control'), dict):
        evidence.prior_control(prior['masterpiece_control'])
    anchor_pin = (previous_value(record, 'ANCHOR_FREEZE')['anchor'] if stage == 'ANCHOR_ACTIVATE'
                  else prior['masterpiece_control']['active_anchor'])
    anchor = evidence.binding(anchor_pin).json()
    evidence.round(anchor['origin']['evidence_root'])
    evidence.reconciliation(inputs['reconciliation'])
    if stage == 'REPEAT_ADVANCE':
        evidence.binding(previous_value(record, 'REPEAT_QUALIFY')['qualification'])
    return prior


def _legacy_witness_identity(evidence):
    files = dict(evidence.files)
    for protocol in evidence.protocols.values():
        for capture in (protocol.manifest_capture, *protocol.member_captures, protocol.python_capture):
            if capture is not None:
                files[str(capture.path)] = capture
    return {
        'files': [{'path': path, 'sha256': capture.sha256, 'identity': list(capture.file_identity)}
                  for path, capture in sorted(files.items())],
        'trees': [{'path': path, 'sha256': capture.sha256, 'identity_sha256': capture.identity_sha256}
                  for path, capture in sorted(evidence.trees.items())],
    }


def _legacy_expected_afterimage(record, before, stage, candidate, *, current=True):
    """Exact existing canonical transition, with unchanged unrelated state fields."""
    root = graph.ROOT; inputs = record['request']['inputs']
    if stage == 'BOOTSTRAP_WRITE':
        canonical._validate_audit_ledger_bootstrap_contents(candidate, expected_root=root)
        sweep = previous_value(record, 'SWEEP_RUN')
        binding = candidate['bootstrap']['dispatch']
        if binding != {key: sweep['dispatch'][key] for key in ('path', 'sha256')}:
            fail('bootstrap recovery differs from the actual preceding owned dispatch')
        return candidate
    if current:
        canonical.validate_current_audit_coverage(root)
    original = _legacy_before_state(before)
    expected = copy.deepcopy(original)
    if canonical.blocking_known_open(original):
        fail('known_open blocks canonical state recovery')
    if stage == 'ANCHOR_ACTIVATE':
        pin = previous_value(record, 'ANCHOR_FREEZE')['anchor']
        anchor_path = verify_pin(pin)
        anchor = canonical.validate_anchor(anchor_path)
        plan = original['next_round_plan']; number = plan.get('round')
        if (plan.get('mode') != 'fresh_sweep' or plan.get('status') != 'READY'
                or type(number) is not int or number not in {original['round'], original['round'] + 1}
                or (original.get('masterpiece_control') or {}).get('qualified_repeats')):
            fail('anchor recovery lacks the original supported fresh beforestate')
        dispatch = load(Path(anchor['origin']['evidence_root']) / anchor['origin']['dispatch']['path'])
        if dispatch['round'] != number:
            fail('anchor recovery round differs from actual frozen dispatch')
        expected['masterpiece_control'] = {
            'active_anchor': {'path': str(anchor_path.resolve()), 'sha256': pin['sha256'],
                'anchor_id': anchor['anchor_id'], 'question_fingerprint': anchor['question_fingerprint'],
                'first_repeat_round': number},
            'r122_reconciliation': {k: inputs['reconciliation'][k] for k in ('path', 'sha256')},
            'qualified_repeats': [], 'status': 'ANCHOR_ACTIVE'}
        for retired in canonical.RETIRED_STATE_FIELDS: expected.pop(retired, None)
        expected['round'] = number
        expected['next_round_plan'] = {'round': number, 'mode': 'repeat_sweep',
            'anchor_path': str(anchor_path.resolve()), 'anchor_id': anchor['anchor_id'],
            'question_fingerprint': anchor['question_fingerprint'], 'status': 'READY'}
    else:
        canonical._validate_masterpiece_aggregate(original, root, require_complete=False, historical=True)
        control = expected['masterpiece_control']; active = control['active_anchor']
        anchor_path = Path(active['path']); anchor = canonical.validate_anchor(anchor_path)
        proof = previous_value(record, 'REPEAT_QUALIFY')['qualification']
        round_dir = verify_pin(proof).parent
        if round_dir != Path(previous_value(record, 'SWEEP_RUN')['round_dir']):
            fail('repeat recovery qualification is not the actual owned round')
        receipt = canonical.validate_historical_qualification_receipt(
            round_dir, anchor_path, inputs['reconciliation']['path'])
        number = original['round']; repeats = control['qualified_repeats']
        if (receipt['round'] != number or original['next_round_plan']['status'] != 'READY'
                or (repeats and repeats[-1]['round'] != number - 1)):
            fail('repeat recovery does not append exactly the pending actual qualification')
        repeats.append({'round': number, 'round_dir': str(round_dir.resolve()),
            'question_fingerprint': anchor['question_fingerprint'],
            'matrix_fingerprint': receipt['dispatch']['matrix_fingerprint'],
            'source_fingerprint': receipt['source']['pre_fingerprint'], 'qualification_sha256': proof['sha256']})
        for retired in canonical.RETIRED_STATE_FIELDS: expected.pop(retired, None)
        expected['round'] = number + 1
        # INV-VERIFY-053: COMPLETE comes only from the module convergence decision, never from the repeat count.
        complete = canonical.convergence_decision.module_convergence(expected, root)['decision'] == canonical.convergence_decision.COMPLETE
        state = 'COMPLETE' if complete else 'READY'
        expected['next_round_plan'] = {'round': number + 1, 'mode': 'repeat_sweep',
            'anchor_path': str(anchor_path.resolve()), 'anchor_id': anchor['anchor_id'],
            'question_fingerprint': anchor['question_fingerprint'], 'status': state}
        control['status'] = 'COMPLETE' if complete else 'ANCHOR_ACTIVE'
    if candidate != expected:
        fail('canonical recovery is not the exact original before-to-after transition')
    canonical._validate_masterpiece_aggregate(expected, root, require_complete=False, historical=True)
    return expected


@contextlib.contextmanager
def legacy_publication_boundary(directory, record, path):
    """Only an acknowledged child can retain a reached canonical write boundary."""
    request = record['request']; index = record['stage_index']; stage = request['stages'][index]
    if stage not in LEGACY_CONTROL_WRITERS:
        yield
        return
    producer_name, relative, _ = LEGACY_CONTROL_WRITERS[stage]
    before = load(path / 'before.json'); owned = load(path / 'owned.json')
    ack = load(path / 'ack.json')
    if (owned['process'] != process_identity() or ack != {'owned_sha256': digest(owned),
            'request_sha256': digest(request), 'stage': stage, 'index': index}):
        fail('canonical publication intent requires the actual acknowledged child')
    if tracked_snapshot(graph.ROOT) != before:
        fail('canonical publication intent has a stale starting beforeimage')
    original_write = canonical.atomic_json; written = False
    with canonical._audit_generations()._EvidenceWitness(canonical) as evidence:
        _legacy_proof_witness(evidence, record, before, stage)
        def publish(target, candidate):
            nonlocal written
            if written or Path(target).absolute() != graph.ROOT / relative:
                fail('canonical writer attempted an extra or unexpected publication')
            evidence.assert_unchanged()
            if (tracked_snapshot(graph.ROOT) != before or controls(directory) != request['control']
                    or current_owner(directory) != request['ownership']):
                fail('canonical write boundary source/control/owner changed')
            raw = canonical.canonical_bytes(candidate) + b'\n'
            intent = {'kind': LEGACY_CONTROL_INTENT, 'request_sha256': digest(request),
                'index': index, 'stage': stage, 'producer': producer_name,
                'owned_sha256': digest(owned), 'before_sha256': digest(before),
                'target': relative, 'mode': before['controls'][relative]['mode'],
                'after_sha256': hashlib.sha256(raw).hexdigest(), 'candidate': candidate,
                'proofs': _legacy_witness_identity(evidence),
                'finalize_lock': (_legacy_lock_identity(canonical_namespace() / '.run-round.lock', owned)
                    if stage == 'REPEAT_ADVANCE' else None)}
            write_new(path / 'control-publication-intent.json', intent)
            written = True
            original_write(target, candidate)
            evidence.assert_unchanged()
        canonical.atomic_json = publish
        try:
            yield
            if not written:
                fail('canonical writer returned without its exact final publication')
        finally:
            canonical.atomic_json = original_write


def derive_legacy_control_afterimage(directory, record, path, *, current=True):
    """Read-only recovery: draft + exact actual effect + original canonical proof."""
    request = record['request']; launch = load(path / 'launch.json'); index = launch['index']
    stage = request['stages'][index]
    if stage not in LEGACY_CONTROL_WRITERS:
        fail('no legacy control recovery contract for this stage')
    producer_name, relative, name = LEGACY_CONTROL_WRITERS[stage]
    before = load(path / 'before.json'); owned = load(path / 'owned.json')
    validate_stage_before(directory, request, index, before)
    if (launch.get('id') != request['id'] or launch.get('request_sha256') != digest(request)
            or launch.get('stage') != stage or owned.get('launch_sha256') != digest(launch)):
        fail('canonical control recovery launch identity differs')
    if current:
        running = record['state'] == 'RUNNING' and record['stage_index'] == index
        replayed = (record['state'] == 'STAGE_COMPLETE' and record['stage_index'] == index + 1
                    and record.get('result') == file_pin(path / 'result.json')) if os.path.lexists(path / 'result.json') else False
        if record.get('owned') != owned or not (running or replayed):
            fail('canonical control recovery lacks its exact running or produced identity')
        if replayed:
            result = load(path / 'result.json')
            if (result.get('id') != request['id'] or result.get('request_sha256') != digest(request)
                    or result.get('stage') != stage or result.get('index') != index
                    or result.get('owned_sha256') != digest(owned) or result.get('before') != before
                    or result.get('origin', {}).get('kind') != 'DERIVED_CANONICAL_CONTROL_AFTERIMAGE'):
                fail('canonical control replay differs from the retained produced result')
    intent = load(path / 'control-publication-intent.json')
    fields = {'kind','request_sha256','index','stage','producer','owned_sha256','before_sha256',
              'target','mode','after_sha256','candidate','proofs','finalize_lock'}
    if (set(intent) != fields or intent['kind'] != LEGACY_CONTROL_INTENT
            or intent['request_sha256'] != digest(request) or intent['index'] != index
            or intent['stage'] != stage or intent['producer'] != producer_name
            or intent['target'] != relative or intent['owned_sha256'] != digest(owned)
            or intent['before_sha256'] != digest(before)
            or intent['mode'] != before['controls'][relative]['mode']
            or (stage == 'REPEAT_ADVANCE') != isinstance(intent['finalize_lock'], dict)
            or load(path / 'ack.json') != {'owned_sha256': digest(owned),
                'request_sha256': digest(request), 'stage': stage, 'index': index}
            or os.path.lexists(path / 'failure.json') or process_alive(owned['process'])):
        fail('canonical control recovery lacks exact quiescent acknowledged publication intent')
    with canonical._audit_generations()._EvidenceWitness(canonical) as evidence:
        _legacy_proof_witness(evidence, record, before, stage)
        if _legacy_witness_identity(evidence) != intent['proofs']:
            fail('canonical control recovery consumed proof identities changed')
        for filename, original in [('control-publication-intent.json', intent), ('before.json', before),
                ('owned.json', owned), ('launch.json', launch)]:
            if evidence.file(path / filename).json() != original:
                fail('canonical recovery retained metadata changed during capture')
        evidence.file(path / 'ack.json')
        expected = _legacy_expected_afterimage(record, before, stage, intent['candidate'], current=current)
        raw = canonical.canonical_bytes(expected) + b'\n'
        if hashlib.sha256(raw).hexdigest() != intent['after_sha256']:
            fail('canonical control recovery intended bytes changed')
        image = {'path': str(graph.ROOT / relative), 'sha256': intent['after_sha256'],
                 'bytes': len(raw), 'mode': intent['mode']}
        if current:
            if read(graph.ROOT / relative) != raw or file_pin(graph.ROOT / relative) != image:
                fail('canonical control recovery actual bytes/mode differ from its exact intent')
            after = copy.deepcopy(before); after['controls'][relative] = image
            if (tracked_snapshot(graph.ROOT) != after or controls(directory) != request['control']
                    or current_owner(directory) != request['ownership']):
                fail('canonical control recovery has unrelated source/control/head/owner drift')
            # Both mutable inputs must still have exactly the original committed index.
            for target in (STATE_PATH, LEDGER_PATH):
                canonical._audit_generations()._committed_input(canonical, graph.ROOT, target,
                    before['controls'][target]['sha256'])
        evidence.assert_unchanged()
        if current and (tracked_snapshot(graph.ROOT) != after
                or controls(directory) != request['control'] or current_owner(directory) != request['ownership']
                or os.path.lexists(path / 'failure.json')):
            fail('canonical recovery terminal source/control/failure fence changed')
        return {name: image, 'value_sha256': digest(expected)}


def write_g12_lock_intent(record, path, lock):
    """Bind the acknowledged child's actual lock before its atomic control write."""
    request = record['request']; index = record['stage_index']; stage = request['stages'][index]
    if stage not in G12_LOCKED_WRITERS:
        fail('G12 lock intent has no controlled writer stage')
    launch = load(path / 'launch.json'); owned = load(path / 'owned.json')
    before = load(path / 'before.json')
    if (record.get('owned') != owned or owned.get('process') != process_identity()
            or launch.get('id') != request['id'] or launch.get('request_sha256') != digest(request)
            or launch.get('index') != index or launch.get('stage') != stage
            or owned.get('launch_sha256') != digest(launch)
            or load(path / 'ack.json') != {'owned_sha256': digest(owned),
                'request_sha256': digest(request), 'stage': stage, 'index': index}):
        fail('G12 lock intent requires the exact acknowledged child')
    binding = _legacy_lock_identity(lock, owned)
    write_new(path / 'g12-lock-intent.json', {'kind': G12_LOCK_INTENT,
        'request_sha256': digest(request), 'index': index, 'stage': stage,
        'owned_sha256': digest(owned), 'before_sha256': digest(before), 'lock': binding})


def validate_g12_lock_intent(record, path):
    """Replay the pre-write owner binding; result and afterimage stay separate."""
    request = record['request']; index = record['stage_index']; stage = request['stages'][index]
    if stage not in G12_LOCKED_WRITERS or not os.path.lexists(path / 'g12-lock-intent.json'):
        fail('G12 recovery lacks its actual pre-write lock intent')
    with canonical.RetainedFileCapture(path / 'g12-lock-intent.json', 'G12 owned lock intent') as capture:
        intent = capture.json()
        launch = load(path / 'launch.json'); owned = load(path / 'owned.json')
        before = load(path / 'before.json')
        if (not isinstance(intent, dict) or set(intent) != {'kind', 'request_sha256', 'index', 'stage',
                'owned_sha256', 'before_sha256', 'lock'} or intent['kind'] != G12_LOCK_INTENT
                or intent['request_sha256'] != digest(request) or intent['index'] != index
                or intent['stage'] != stage or intent['owned_sha256'] != digest(owned)
                or intent['before_sha256'] != digest(before) or record.get('owned') != owned
                or launch.get('id') != request['id'] or launch.get('request_sha256') != digest(request)
                or launch.get('index') != index or launch.get('stage') != stage
                or owned.get('launch_sha256') != digest(launch)
                or load(path / 'ack.json') != {'owned_sha256': digest(owned),
                    'request_sha256': digest(request), 'stage': stage, 'index': index}
                or process_alive(owned['process'])):
            fail('G12 lock intent differs from its quiescent acknowledged writer')
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return intent['lock'], owned


def _retire_dead_owned_lock(binding, owned, retained):
    """Move only the originally bound dead writer's lock, never clear a replacement."""
    if process_alive(owned['process']):
        fail('live canonical writer still owns its lock')
    lock = canonical_namespace() / '.run-round.lock'
    if not isinstance(binding, dict) or binding.get('path') != str(lock):
        fail('canonical recovery lock namespace differs')
    if os.path.lexists(retained):
        identity = _legacy_lock_identity(retained, owned); identity['path'] = str(lock)
        if identity != binding or os.path.lexists(lock):
            fail('retained canonical lock differs or a new live namespace exists')
        return
    if not os.path.lexists(lock):
        return  # The original producer may have exited its lock normally.
    if _legacy_lock_identity(lock, owned) != binding:
        fail('canonical owned lock was replaced after the acknowledged writer')
    canonical._rename_no_replace(lock, retained)
    identity = _legacy_lock_identity(retained, owned); identity['path'] = str(lock)
    if identity != binding or os.path.lexists(lock):
        fail('canonical lock retirement identity changed')
    parent = os.open(lock.parent, os.O_RDONLY)
    try:
        os.fsync(parent)
    finally:
        os.close(parent)


def retain_dead_g12_lock(record, path, *, required=False):
    """Retire only an exact dead G12 lock; absence never supplies afterimage PASS."""
    intent_path = path / 'g12-lock-intent.json'
    if not os.path.lexists(intent_path):
        if required or os.path.lexists(path / 'recovered-g12-lock'):
            fail('G12 lock intent is missing; no unknown lock may be retired')
        return
    binding, owned = validate_g12_lock_intent(record, path)
    _retire_dead_owned_lock(binding, owned, path / 'recovered-g12-lock')
    validate_g12_lock_intent(record, path)


def _legacy_lock_identity(lock, owned):
    with canonical.RetainedTreeCapture(lock, 'owned finalize lock') as capture:
        if set(capture.manifest) != {'owner'}:
            fail('owned finalize lock contains unexpected entries')
        raw = capture.payloads['owner']
        lines = raw.decode('utf-8').splitlines()
        if (len(lines) != 2 or lines[0] != owned['process']['host'] + ':' + str(owned['process']['pid'])
                or re.fullmatch(r'[0-9a-f]{32}', lines[1]) is None):
            fail('finalize lock is not the exact acknowledged canonical writer')
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        # Relocating the same directory may change its ctime; inode, mode and
        # complete owner file identity/bytes must survive the exclusive rename.
        return {'path': str(lock), 'object': list(capture.root_identity[:3]),
                'sha256': capture.sha256, 'identity_sha256': capture.identity_sha256}


def retain_dead_legacy_lock(directory, record, path):
    """After successful exact replay, retire only this dead writer's own lock."""
    intent = load(path / 'control-publication-intent.json')
    binding = intent['finalize_lock']
    if binding is not None:
        _retire_dead_owned_lock(binding, load(path / 'owned.json'), path / 'recovered-finalize-lock')

if __name__ == '__main__':
    if len(sys.argv) != 8 or sys.argv[1] != '--owned-stage':
        fail('only the fixed primary-owned lifecycle child entry is supported')
    owned_stage(Path(sys.argv[2]), sys.argv[3], *(int(v) for v in sys.argv[4:]))
