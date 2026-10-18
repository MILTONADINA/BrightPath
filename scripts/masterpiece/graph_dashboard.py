"""Read-only, bounded projections for the local engineering dashboard.

No HTTP input reaches this collector. The local server selects one fixed view
and operator-configured evidence directory; all admission stays in existing
observers. This module never launches checks or mutates retained state.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
from subprocess import Popen as ToolchainProcess
import sys
import uuid

if __package__ in (None, ''):
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_authorities as authorities
from scripts.masterpiece import graph_agent_topology as agent_topology

LIMIT = 200
MAX_TEXT = 700
ACTIVITY_OUTPUT_LIMIT = 64 * 1024
ACTIVITY_BASE_LIMIT = 8 * 1024 * 1024
_TOOLCHAIN_CACHE = None


def toolchain_witness_current(witness):
    """Local OS inode/ctime semantics permit reuse of already-hashed bytes.

    A metadata, directory, symlink, resolution or absent-input change forces a
    new content capture. This is an in-process cache, never a saved approval.
    """
    try:
        if not isinstance(witness, list) or not witness or len(witness) > 40000:
            return False
        for kind, filename, expected in witness:
            if kind == 'absent':
                if os.path.lexists(filename):
                    return False
            elif kind == 'resolve':
                if str(Path(filename).resolve(strict=True)) != expected:
                    return False
            elif kind == 'stat':
                info = os.lstat(filename)
                actual = [str(getattr(info, field)) for field in
                          ('st_ino', 'st_dev', 'st_mode', 'st_size', 'st_mtime_ns', 'st_ctime_ns')]
                if actual != expected:
                    return False
            else:
                return False
        return True
    except (OSError, ValueError, TypeError):
        return False


def node_executable():
    """Explicit admitted worker input, or parent-side discovery; never widen PATH."""
    candidate = runtime.ADMITTED_NODE or os.environ.get('BRIGHTPATH_GRAPH_NODE_EXECUTABLE') or shutil.which('node')
    if not candidate or not Path(candidate).is_absolute():
        raise graph.GraphError('dashboard verification requires an absolute Node executable')
    path = Path(candidate).resolve(strict=True)
    if not path.is_file() or not os.access(path, os.X_OK):
        raise graph.GraphError('dashboard Node executable is unavailable')
    return str(path)


def toolchain_binding(root, script=None):
    global _TOOLCHAIN_CACHE
    node = node_executable()
    source = script or root / 'scripts/masterpiece/dashboard/build.mjs'
    key = (str(root.resolve()), node, str(source), hashlib.sha256(source.read_bytes()).hexdigest())
    if _TOOLCHAIN_CACHE and _TOOLCHAIN_CACHE[0] == key and toolchain_witness_current(_TOOLCHAIN_CACHE[1]):
        return _TOOLCHAIN_CACHE[2]
    before = hashlib.sha256(Path(node).read_bytes()).hexdigest()
    # Separate fixed read-only tool observation from registered-check dispatch.
    # It stays attached to the existing process group and inherits its leases.
    process = ToolchainProcess([node, str(source), '--toolchain', str(root)], cwd=root,
        env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'},
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, pass_fds=runtime.INHERITED_LEASES)
    try:
        output, _ = process.communicate(timeout=None)
    except BaseException:
        # Retain the original failure while independently attempting every
        # cleanup action on this fresh owned child; never signal a group here.
        for cleanup in (lambda: process.kill(), lambda: process.stdout.close(),
                        lambda: process.stderr.close(), lambda: process.wait(timeout=2)):
            try:
                cleanup()
            except BaseException:
                pass
        raise
    if process.returncode != 0 or len(output) > 8 * 1024 * 1024:
        raise graph.GraphError('dashboard toolchain identity is unavailable')
    identity = graph.strict_json(output)
    if (not isinstance(identity, dict) or type(identity.get('schema_version')) is not int or identity['schema_version'] != 1
            or identity.get('node') != node or not re.fullmatch('[a-f0-9]{64}', identity.get('sha256', ''))
            or before != hashlib.sha256(Path(node).read_bytes()).hexdigest()):
        raise graph.GraphError('dashboard toolchain changed or returned invalid identity')
    witness = identity.pop('witness', None)
    if not toolchain_witness_current(witness):
        raise graph.GraphError('dashboard toolchain changed before observation admission')
    result = {'node': node, 'node_sha256': before, 'toolchain': identity}
    _TOOLCHAIN_CACHE = (key, witness, result)
    return result


def text(value, maximum=MAX_TEXT):
    if not isinstance(value, str):
        return None
    # Errors may include the configured private path, but never need to reveal it.
    value = re.sub(r'/(?:Users|private|tmp|home)/[^\s,;]+', '[local path]', value)
    return value[:maximum] + ('…' if len(value) > maximum else '')


def selected(value, fields):
    return {key: text(value[key]) for key in fields if isinstance(value.get(key), str)}


def observed():
    return datetime.now(timezone.utc).isoformat()


def bounded(items):
    return {'items': items[-LIMIT:][::-1], 'total': len(items),
            'omitted': max(0, len(items) - LIMIT)}


def grouped_reviews(groups):
    # Tables have no shared clock/sequence. Never order unrelated rowids or
    # let one kind's history evict the newest review from the other kind.
    histories = [bounded(items) for items in groups]
    return {'items': [item for history in histories for item in history['items']],
            'total': sum(history['total'] for history in histories),
            'omitted': sum(history['omitted'] for history in histories),
            'ordering': 'Grouped by review kind; newest first within each kind; up to 200 per kind.'}


def graph_view(value):
    nodes, prerequisites, _ = graph.validate(value)
    data = []
    for key, node in nodes.items():
        payload = node.get('payload', {})
        data.append({'id': key, 'kind': node['kind'], 'authority': node['authority'],
                     'label': text(payload.get('title') or payload.get('name') or key, 180),
                     'priority': node['priority'], 'gaps': [text(item) for item in node['gaps']],
                     'requires': sorted(prerequisites[key]),
                     'package': text(payload.get('package'), 100)})
    return {'nodes': data, 'edges': value['edges'], 'total_nodes': len(data),
            'total_edges': len(value['edges']), 'source_availability_is_not_completion': True}


def graph_wire(value):
    """Lossless bounded wire representation; no node/edge or display is omitted."""
    view = graph_view(value)
    indices = {node['id']: index for index, node in enumerate(view['nodes'])}
    relations = sorted(graph.RELATIONS)
    return {**view, 'schema_version': 2, 'kind': 'GRAPH_INDEXED_EDGES_V2',
            'edge_types': relations,
            'edges': [[indices[edge['from']], indices[edge['to']], relations.index(edge['type'])]
                      for edge in view['edges']]}


_OBSERVED_WORKER_STATE = re.compile(r'[A-Z][A-Z0-9_]{0,63}')
_OBSERVED_WORKER_STAGE = re.compile(r'[a-z][a-z0-9-]{0,63}')
_OBSERVED_WORKER_TASK = re.compile(r'[A-Z0-9][A-Z0-9_-]{0,119}')
_OBSERVED_WORKER_RUN = re.compile(r'[A-Za-z0-9_-]{8,80}')
_OBSERVED_WORKER_SHA256 = re.compile(r'[0-9a-f]{64}')
_OBSERVED_WORKER_EXCEPTIONS = (graph.GraphError, OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError)
_OBSERVED_WORKER_UNCERTAIN = {'status': 'UNCERTAIN_OBSERVATION', 'state': None, 'stage': None,
                               'task': None, 'run': None, 'candidate_sha256': None}


def _observed_worker_shaped(value, pattern):
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def observed_worker_view(directory):
    """Bounded, read-only observation of the retained Graph Engineering bridge status.

    Never exposes a pid, private path, worker brief, provider response or credential.
    A missing bridge record stays visibly NOT_OBSERVED; running and uncertain states
    are surfaced only as observations, never as completion or approval.
    """
    from scripts.masterpiece import graph_ge_bridge
    try:
        record = graph_ge_bridge.status(directory)
        if not isinstance(record, dict):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        state = record.get('state')
        if not _observed_worker_shaped(state, _OBSERVED_WORKER_STATE):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        if state == 'NO_BRIDGE_RECORD':
            if record.get('ready_for_new_dispatch') is True:
                return {'status': 'NOT_OBSERVED', 'state': state, 'stage': None,
                        'task': None, 'run': None, 'candidate_sha256': None}
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        stage = record.get('stage')
        if stage is not None and not _observed_worker_shaped(stage, _OBSERVED_WORKER_STAGE):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        if state in ('RUNNING', 'RECONCILE_REQUIRED'):
            return {'status': 'OBSERVED', 'state': state, 'stage': stage,
                    'task': None, 'run': None, 'candidate_sha256': None}
        task = record.get('task')
        if task is not None and not _observed_worker_shaped(task, _OBSERVED_WORKER_TASK):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        run = record.get('run')
        if run is not None and not _observed_worker_shaped(run, _OBSERVED_WORKER_RUN):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        candidate_sha256 = record.get('candidate_sha256')
        if candidate_sha256 is not None and not _observed_worker_shaped(candidate_sha256, _OBSERVED_WORKER_SHA256):
            return dict(_OBSERVED_WORKER_UNCERTAIN)
        return {'status': 'OBSERVED', 'state': state, 'stage': stage,
                'task': task, 'run': run, 'candidate_sha256': candidate_sha256}
    except _OBSERVED_WORKER_EXCEPTIONS:
        return dict(_OBSERVED_WORKER_UNCERTAIN)


def primary_view(value):
    result = selected(value, ('action', 'node', 'reason', 'current_graph_error'))
    result['waiting_on'] = [text(item, 180) for item in value.get('waiting_on', [])[:LIMIT]]
    prerequisite = value.get('prerequisite_action', {})
    result['prerequisite'] = selected(prerequisite, ('action', 'node', 'reason'))
    scope = value.get('scope', {})
    result['scope'] = selected(scope, ('scope', 'state', 'reason', 'node'))
    # Observing authority never creates an action in the viewer.
    result['viewer_can_act'] = False
    return result


def measured_duration(directory, row):
    """Retained log duration, not filesystem age or invented attempt start time."""
    if row.get('log_sha') is None or row['state'] == 'RUNNING':
        return None
    path = runtime.artifact(directory, row, 'output.log')
    if path.stat().st_size > 4 * 1024 * 1024:
        return None
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != row['log_sha']:
        return None
    matches = re.findall(rb'(?m)^Ran [0-9]+ tests? in ([0-9]+(?:\.[0-9]+)?)s\s*$', raw)
    return float(matches[-1]) if matches else None


def review_history_row(row, kind):
    """Historical integrity is required; freshness/approval is separately replayed."""
    try:
        adapter = bootstrap if kind == 'TASKS prerequisite' else completion
        request = graph.strict_json(row['request'])
        adapter.validate_request(request)
        if request['id'] != row['id'] or graph.digest(request) != row['request_sha']:
            raise graph.GraphError('retained review request identity/hash changed')
        if kind == 'Task completion' and request['task'] != row['task']:
            raise graph.GraphError('retained completion task identity changed')
        if (row['response'] is None) != (row['response_sha'] is None):
            raise graph.GraphError('partial retained review response/hash pair')
        response = None
        if row['response'] is not None:
            if hashlib.sha256(row['response'].encode()).hexdigest() != row['response_sha']:
                raise graph.GraphError('retained review response hash changed')
            response = graph.strict_json(row['response'])
            adapter.validate_response(response, request, row['request_sha'])
        decision = ('PENDING' if response is None else 'REJECTED' if
                    response['findings'] or response['in_scope_limitations'] else 'POSITIVE_REVIEW_RECORDED')
        return {'id': row['id'], 'kind': kind, 'task': request['task'],
                'reviewer': text(request['reviewer'], 100), 'recorded_decision': decision,
                'criteria': request['criteria'], 'request_sha256': row['request_sha'],
                'review_sha256': row['response_sha']}
    except (graph.GraphError, ValueError, TypeError, KeyError) as error:
        return {'id': text(row['id'], 100), 'kind': kind,
                'recorded_decision': 'CORRUPT_RETAINED_REVIEW', 'reason': text(str(error))}


def history_view(directory, current):
    result = {'ownership': None}
    with runtime.connect(directory) as db:
        if handoffs.schema_ready(db):
            active = handoffs.current_record(db)
            if active is not None:
                checkpoint = active.get('checkpoint') or {}
                result['ownership'] = {**selected(active, ('id', 'node', 'owner', 'state')),
                                       'seq': active['seq'], 'authority': 'retained ownership only',
                                       'summary': text(checkpoint.get('summary')),
                                       'next_action': text(checkpoint.get('next_action'))}
            findings = bootstrap.finding_inventory(db)
        else:
            findings = []
        result['findings'] = bounded([selected(item, ('id', 'clause', 'detail', 'node')) for item in findings])
        retained_scopes = []
        for row in scopes.rows(db):
            request = graph.strict_json(row['request'])
            proposal = request['proposal']
            response = graph.strict_json(row['response']) if row['response'] else {}
            closure = graph.strict_json(row['closure']) if row['closure'] else {}
            application = closure.get('application', closure.get('observed', {}).get('conformance', {}))
            retained_scopes.append({'id': row['id'], 'task': proposal['task'],
                                    'recorded_decision': response.get('decision', 'PENDING'),
                                    'closed': row['closure'] is not None,
                                    'application': text(application.get('state')),
                                    'recovery': 'recovery' in request, 'repair': 'repair' in request,
                                    'restoration_recorded': 'restoration' in closure,
                                    'request_sha256': row['request_sha'], 'review_sha256': row['response_sha'],
                                    'closure_sha256': row['closure_sha'],
                                    'paths': [item['path'] for item in proposal['capsule']['changes']][:40]})
        result['scopes'] = bounded(retained_scopes)
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        reviews = []
        for table, kind in (('graph_bootstrap', 'TASKS prerequisite'), ('graph_completion', 'Task completion')):
            if table not in tables:
                continue
            columns = 'id,request,request_sha,response,response_sha' + (',task' if kind == 'Task completion' else '')
            group = []
            for row in db.execute('SELECT ' + columns + ' FROM ' + table + ' ORDER BY rowid'):
                group.append(review_history_row(row, kind))
            reviews.append(group)
        result['reviews'] = grouped_reviews(reviews)
    live = set(current['live_process_attempts'])
    latest = {item.get('attempt'): item for item in current['checks']}
    attempts = []
    for row in runtime.rows(directory):
        verified = latest.get(row['id'], {})
        try:
            duration = measured_duration(directory, row)
        except (graph.GraphError, OSError, ValueError):
            duration = None
        attempts.append({'id': row['id'], 'task': row['task'], 'recorded_state': row['state'],
                         'current_state': verified.get('state', 'HISTORICAL_NOT_CURRENT'),
                         'reason': text(verified.get('reason')), 'live': row['id'] in live,
                         'exit_code': row['exit_code'], 'report_sha256': row['report_sha'],
                         'log_sha256': row['log_sha'], 'duration_seconds': duration,
                         'duration_basis': 'retained hash-matched unittest log' if duration is not None else 'unknown'})
    result['attempts'] = bounded(attempts)
    result['checks'] = [{**selected(item, ('id', 'attempt', 'state', 'reason')),
                         'waiting_on': item.get('waiting_on', [])} for item in current['checks']]
    return result


def authority_view(directory, value):
    bundle = controller.next_observation(directory)
    primary, observations = bundle['primary'], bundle['observations']
    fixed = observations['bootstrap']
    tasks = observations['completion']
    canonical = observations['canonical']
    completion_state = 'OBSERVED' if tasks is not None else 'NOT_OBSERVED'
    if fixed is None:
        fixed = {'id': 'GRAPH-TASKS', 'state': 'NOT_OBSERVED',
                 'reason': 'This primary branch did not replay TASKS evidence.'}
    if tasks is None:
        tasks = {'tasks': []}
    canonical_note = 'Only current canonical replay can establish zero/repeat qualification.'
    if canonical is None:
        canonical = {'authority_evidence': [], 'blockers': []}
        canonical_note = 'Canonical qualification was not observed on this primary branch; no sweep count can be claimed.'
    result = {'primary': primary_view(primary), 'bootstrap': selected(fixed, ('id', 'state', 'reason')),
              'completion_observation': completion_state,
              'completion': [selected(item, ('id', 'state', 'reason', 'review_sha256')) for item in tasks['tasks']],
              'orchestration': agent_topology.projection(value, primary.get('node')),
              'sweeps': {'authority_evidence': canonical['authority_evidence'],
                         'blockers': canonical['blockers'],
                         'note': canonical_note},
              'observed_worker': observed_worker_view(directory)}
    # The canonical adapter already restricts evidence to hashes/identity fields;
    # flatten arbitrary blocker values to bounded text, never return raw payloads.
    result['sweeps']['blockers'] = [text(item if isinstance(item, str) else
                                       json.dumps(item, sort_keys=True)) for item in canonical['blockers']][:LIMIT]
    result['sweeps']['authority_evidence'] = [
        {**selected(item, ('id', 'state')), 'waiting_on': item.get('waiting_on', [])}
        for item in canonical['authority_evidence']]
    return result


def activity_view(directory):
    """Raw local records/process existence only; never source/history admission."""
    directory = runtime.safe_directory(directory)
    tasks = tuple(runtime.TASKS)
    if not tasks or len(tasks) > 16:
        raise graph.GraphError('unsupported activity task inventory')

    def identifier(value):
        if not isinstance(value, str) or str(uuid.UUID(value)) != value:
            raise graph.GraphError('invalid recorded activity identifier')
        return value

    def bounded_text(value):
        if not isinstance(value, str) or not value or len(value.encode('utf-8')) > 256:
            raise graph.GraphError('invalid recorded activity text')
        return text(value, 256)

    ownership, attempts = None, []
    with runtime.connect(directory) as db:
        # connect() owns one read transaction; no executor lease or initializer.
        if handoffs.schema_ready(db):
            cursors = db.execute('SELECT singleton,handoff FROM graph_handoff_cursor LIMIT 2').fetchall()
            if len(cursors) != 1 or cursors[0]['singleton'] != 1:
                raise graph.GraphError('invalid recorded activity cursor')
            active = cursors[0]['handoff']
            if active is not None:
                identifier(active)
                size = db.execute('SELECT length(CAST(base AS BLOB)) FROM graph_handoffs WHERE id=?', (active,)).fetchone()
                if size is None or type(size[0]) is not int or not 0 < size[0] <= ACTIVITY_BASE_LIMIT:
                    raise graph.GraphError('missing or oversized recorded handoff')
                row = db.execute('SELECT base,seq FROM graph_handoffs WHERE id=?', (active,)).fetchone()
                base = graph.strict_json(row['base'])
                if not isinstance(base, dict) or not isinstance(base.get('selection'), dict):
                    raise graph.GraphError('invalid recorded handoff shape')
                if type(row['seq']) is not int or not 0 <= row['seq'] <= 9007199254740991:
                    raise graph.GraphError('invalid recorded checkpoint sequence')
                ownership = {'id': active, 'node': bounded_text(base['selection']['node']),
                             'owner': bounded_text(base['owner']), 'seq': row['seq'],
                             'validation': 'NOT_REVALIDATED'}
        for task in tasks:
            row = db.execute('SELECT id,task,state,process_group FROM attempts WHERE task=? ORDER BY rowid DESC LIMIT 1', (task,)).fetchone()
            if row is None:
                continue
            if row['state'] not in {'RUNNING', 'PASSED', 'FAILED', 'STALE', 'INDETERMINATE'}:
                raise graph.GraphError('unsupported recorded attempt state')
            group = row['process_group']
            if group is not None and (type(group) is not int or group <= 1):
                raise graph.GraphError('invalid recorded process group')
            attempts.append({'id': identifier(row['id']), 'task': bounded_text(row['task']),
                             'recorded_state': row['state'], 'validation': 'NOT_REVALIDATED',
                             'group_observed_present': runtime.group_alive(group)})
    result = {'read_only': True, 'mode': 'activity', 'observed_at': observed(),
              'data': {'validation': 'NOT_REVALIDATED', 'ownership': ownership, 'attempts': attempts}}
    if len(json.dumps(result, allow_nan=False).encode('utf-8')) > ACTIVITY_OUTPUT_LIMIT:
        raise graph.GraphError('recorded activity exceeds its output bound')
    return result


@graph.json_parse_reuse()
def collect(directory, mode):
    if mode == 'activity':
        return activity_view(directory)
    directory = runtime.safe_directory(directory)
    if mode not in {'graph', 'overview', 'authority'}:
        raise graph.GraphError('unknown dashboard observation')
    before = controller.control_snapshot(directory)
    value = graph.build()
    binding = runtime.binding(value)
    if mode == 'graph':
        data = graph_wire(value)
    elif mode == 'overview':
        current = runtime.observe(directory)
        if current['binding'] != binding:
            raise graph.GraphError('source changed during dashboard check observation')
        data = history_view(directory, current)
    else:
        data = authority_view(directory, value)
    if binding != runtime.binding(graph.build()) or before != controller.control_snapshot(directory):
        raise graph.GraphError('source or control evidence changed during dashboard observation')
    return {'observed_at': observed(), 'graph_sha256': graph.digest(value), 'binding': binding,
            'read_only': True, 'mode': mode, 'data': data}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence-dir', type=Path, required=True)
    parser.add_argument('--mode', choices=('graph', 'overview', 'authority', 'activity'), required=True)
    parser.add_argument('--node-executable', type=Path)
    args = parser.parse_args(argv)
    try:
        if args.node_executable is not None:
            runtime.ADMITTED_NODE = str(args.node_executable)
            node_executable()
        result = collect(args.evidence_dir, args.mode)
        raw = json.dumps(result, allow_nan=False, separators=(',', ':'))
        if len(raw.encode()) > (ACTIVITY_OUTPUT_LIMIT if args.mode == 'activity' else 8 * 1024 * 1024):
            raise graph.GraphError('dashboard observation exceeds bounded response size')
        print(raw)
        return 0
    except (graph.GraphError, OSError, ValueError, KeyError, TypeError, sqlite3.Error) as error:
        print(json.dumps({'error': text(str(error)), 'mode': args.mode, 'read_only': True}))
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
