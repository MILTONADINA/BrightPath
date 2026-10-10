"""Subordinate isolated reservations; never a second canonical integration cursor.

Independent review is operator-attested with retained invocation evidence, not
cryptographic agent identity. Candidate/release require the existing executor's
real retained worker observation. Missing lifecycle integration fails closed.
"""
from __future__ import annotations
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_product_tasks as products

TABLES = {
    'graph_reservations': 'CREATE TABLE graph_reservations (id TEXT PRIMARY KEY, workstream TEXT NOT NULL, request TEXT NOT NULL, request_sha TEXT NOT NULL)',
    'graph_reservation_events': 'CREATE TABLE graph_reservation_events (reservation TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, previous_sha TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(reservation,seq))',
}
SELECT_FIELDS = {'action', 'node', 'workstream', 'graph_sha256', 'source_binding', 'inputs',
                 'prerequisites', 'feature_reference', 'integration_handoff',
                 'implementation_authority', 'completion_authority'}
REQUEST_FIELDS = {'id', 'kind', 'owner', 'reviewer', 'selection', 'canonical_baseline',
                  'workspace_baseline', 'before_images', 'write_paths', 'exclusions'}
RESPONSE_FIELDS = {'reservation_id', 'request_sha256', 'reviewer', 'decision',
                   'criteria', 'findings', 'limitations', 'review_process', 'exclusions'}
CRITERIA = ('scope', 'workspace', 'prerequisites', 'writer_recovery')
EXCLUSIONS = ['canonical-source-write', 'canonical-integration', 'task-completion',
              'global-blueprint-semantics', 'release', 'deployment', 'authenticated-agent-identity']
MAX_REQUEST = 64 * 1024 * 1024
MAX_REVIEW = 1024 * 1024


def fail(message):
    raise graph.GraphError('reservation: ' + message)


def sha(value):
    if not isinstance(value, str) or not re.fullmatch('[0-9a-f]{64}', value):
        fail('invalid SHA-256')
    return value


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def identifier(value):
    try:
        if not isinstance(value, str) or str(uuid.UUID(value)) != value:
            fail('invalid reservation identity')
    except (ValueError, AttributeError):
        fail('invalid reservation identity')


def strings(value, label, *, empty=False):
    if (not isinstance(value, list) or (not value and not empty)
            or any(not isinstance(v, str) or not v.strip() for v in value)
            or len(value) != len(set(value))):
        fail('invalid ' + label)


def root_path(value):
    p = Path(value)
    if (not p.is_absolute() or '..' in p.parts or str(p) != str(value)
            or p == Path(p.anchor) or any(q.is_symlink() for q in (p, *p.parents))
            or not p.is_dir() or p.resolve() != p or p.stat().st_uid != os.getuid()):
        fail('absolute existing non-symlink workspace required')
    for ancestor in (p, *p.parents):
        if ancestor == Path(ancestor.anchor):
            break
        aliases = [q.name for q in ancestor.parent.iterdir()
                   if workspace.normalized(q.name) == workspace.normalized(ancestor.name)]
        if aliases != [ancestor.name]:
            fail('case/Unicode workspace alias')
    return p


def overlap(a, b):
    left = workspace.normalized(str(a)).rstrip('/') + '/'
    right = workspace.normalized(str(b)).rstrip('/') + '/'
    return left.startswith(right) or right.startswith(left)


def validate_selection(selected):
    if (not isinstance(selected, dict) or set(selected) != SELECT_FIELDS
            or selected['action'] != 'RESERVE_TASK' or selected['workstream'] not in {'graph', 'product'}
            or selected['implementation_authority'] is not False or selected['completion_authority'] is not False):
        fail('actual closed primary reservation selection required')
    for key in ('graph_sha256', 'source_binding'):
        sha(selected[key])
    if not isinstance(selected['node'], str) or not selected['node']:
        fail('selected task missing')
    declaration = selected['inputs']
    if not isinstance(declaration, dict) or declaration.get('id') != selected['node']:
        fail('selected declaration changed')
    strings(declaration.get('write_paths'), 'finite write ceiling')
    strings(declaration.get('requires'), 'actual prerequisites')
    if not isinstance(selected['prerequisites'], dict):
        fail('prerequisite receipt bindings required')
    from scripts.masterpiece import graph_feature_semantics as features
    features.validate_selection_identity(selected['integration_handoff'], selected['prerequisites'], declaration)
    if selected['feature_reference'] is not None:
        features.validate_reference(selected['feature_reference'])


def validate_request(request):
    if (not isinstance(request, dict) or set(request) != REQUEST_FIELDS
            or request['kind'] != 'ISOLATED_RESERVATION_V1' or request['exclusions'] != EXCLUSIONS):
        fail('closed reservation request required')
    identifier(request['id'])
    handoffs.owner_name(request['owner']); handoffs.owner_name(request['reviewer'])
    if request['owner'] == request['reviewer']:
        fail('independent reviewer must differ from writer')
    validate_selection(request['selection'])
    if request['write_paths'] != request['selection']['inputs']['write_paths']:
        fail('write ceiling differs from actual selected declaration')
    for baseline in (request['canonical_baseline'], request['workspace_baseline']):
        if (not isinstance(baseline, dict) or set(baseline) != {'schema_version', 'root', 'git', 'files', 'dirty_paths', 'ignore_inputs'}
                or baseline['schema_version'] != 1 or not isinstance(baseline['files'], dict)):
            fail('closed workspace snapshot required')
        if (not isinstance(baseline['root'], str) or not Path(baseline['root']).is_absolute()
                or str(Path(baseline['root'])) != baseline['root'] or '..' in Path(baseline['root']).parts):
            fail('invalid retained workspace root')
    baseline = request['workspace_baseline']
    original = request['canonical_baseline']
    if (baseline['files'] != original['files'] or baseline['ignore_inputs'] != original['ignore_inputs']
            or baseline['git']['object_format'] != original['git']['object_format']):
        fail('isolated starting source differs from canonical selected source')
    if set(request['before_images']) != set(request['write_paths']):
        fail('complete write preimage inventory required')
    for path, encoded in request['before_images'].items():
        from scripts.masterpiece import graph_feature_semantics as features
        features.source_path(path)  # Historical replay must not touch an old clone.
        before = baseline['files'].get(path)
        if before is not None and before.get('kind') != 'file':
            fail('write preimage is not regular')
        try:
            raw = None if encoded is None else base64.b64decode(encoded, validate=True)
        except (ValueError, TypeError):
            fail('invalid preimage bytes')
        if (raw is not None and base64.b64encode(raw).decode() != encoded
                or workspace.after_identity(raw, before, baseline['git']['object_format']) != before):
            fail('preimage bytes differ from retained baseline')
    if len(canonical(request).encode()) > MAX_REQUEST:
        fail('reservation source capture exceeds bounded storage')


def validate_response(response, request, request_sha):
    if (not isinstance(response, dict) or set(response) != RESPONSE_FIELDS
            or response['reservation_id'] != request['id'] or response['request_sha256'] != request_sha
            or response['reviewer'] != request['reviewer'] or response['reviewer'] == request['owner']
            or response['decision'] not in {'ACCEPT', 'REJECT'} or response['exclusions'] != EXCLUSIONS):
        fail('independent reservation review binding changed')
    strings(response['findings'], 'findings', empty=True)
    strings(response['limitations'], 'limitations', empty=True)
    criteria = response['criteria']
    if not isinstance(criteria, list) or len(criteria) != len(CRITERIA):
        fail('all reservation review criteria required')
    for key, item in zip(CRITERIA, criteria):
        if (not isinstance(item, dict) or set(item) != {'id', 'decision', 'reasoning'}
                or item['id'] != key or item['decision'] not in {'SUPPORTED', 'UNRESOLVED'}):
            fail('review criterion missing, reordered or substituted')
        handoffs.text(item['reasoning'], 'criterion reasoning')
    adverse = response['findings'] or response['limitations'] or any(v['decision'] != 'SUPPORTED' for v in criteria)
    if (response['decision'] == 'ACCEPT' and adverse) or (response['decision'] == 'REJECT' and not adverse):
        fail('review verdict contradicts retained findings')
    artifact_reference(response['review_process'])


def artifact_reference(value):
    if not isinstance(value, dict) or set(value) != {'path', 'sha256'} or not isinstance(value['path'], str):
        fail('closed artifact reference required')
    sha(value['sha256'])


def read_artifact(directory, reference):
    artifact_reference(reference)
    p = Path(reference['path'])
    if p.parent != directory or p != runtime.checked_file(directory, p.name):
        fail('artifact must be directly in retained evidence')
    info = p.lstat()
    if info.st_mode & 0o077:
        fail('private review artifact required')
    identity = workspace.identity(p)
    raw = p.read_bytes()
    if (len(raw) > MAX_REVIEW or hashlib.sha256(raw).hexdigest() != reference['sha256']
            or identity != workspace.identity(p)):
        fail('retained artifact changed or oversized')
    return raw


def process_proof(directory, request, request_sha, response):
    proof = graph.strict_json(read_artifact(directory, response['review_process']))
    fields = {'kind', 'reviewer', 'invocation_id', 'request_id', 'request_sha256',
              'subject_sha256', 'response_body_sha256', 'terminal_state', 'evidence'}
    body = {key: value for key, value in response.items() if key != 'review_process'}
    if (not isinstance(proof, dict) or set(proof) != fields
            or proof['kind'] != 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1'
            or proof['reviewer'] != request['reviewer'] or proof['request_id'] != request['id']
            or proof['request_sha256'] != request_sha or proof['subject_sha256'] != request_sha
            or proof['response_body_sha256'] != graph.digest(body) or proof['terminal_state'] != 'COMPLETED'
            or not isinstance(proof['evidence'], list) or not proof['evidence']):
        fail('actual independent review invocation proof required')
    handoffs.text(proof['invocation_id'], 'actual independent invocation ID')
    for reference in proof['evidence']:
        read_artifact(directory, reference)
    return proof


def event_sha(identifier, seq, kind, payload, previous):
    return graph.digest({'reservation': identifier, 'seq': seq, 'kind': kind,
                         'payload': payload, 'previous_sha': previous})


def rows(db):
    schemas = {row['name']: row['sql'] for row in db.execute(
        "SELECT name,sql FROM sqlite_master WHERE name IN ('graph_reservations','graph_reservation_events')")}
    if not schemas:
        return []
    if set(schemas) != set(TABLES) or any(' '.join(schemas[k].split()) != ' '.join(v.split()) for k, v in TABLES.items()):
        fail('partial or changed reservation storage schema')
    result = []
    for stored in db.execute('SELECT * FROM graph_reservations ORDER BY rowid'):
        row = dict(stored)
        request = graph.strict_json(row['request'])
        validate_request(request)
        if (request['id'] != row['id'] or request['selection']['workstream'] != row['workstream']
                or graph.digest(request) != row['request_sha']):
            fail('retained reservation identity changed')
        previous, state, response, candidate, released = row['request_sha'], 'REVIEW_PENDING', None, None, None
        events = [dict(v) for v in db.execute('SELECT * FROM graph_reservation_events WHERE reservation=? ORDER BY seq', (row['id'],))]
        if not events or events[0]['kind'] != 'CREATED':
            fail('reservation lacks persisted creation/no-dispatch event')
        for seq, event in enumerate(events, 1):
            payload = graph.strict_json(event['payload'])
            if (event['seq'] != seq or event['previous_sha'] != previous or released is not None
                    or event['sha'] != event_sha(row['id'], seq, event['kind'], payload, previous)):
                fail('reservation event chain changed')
            kind = event['kind']
            if kind == 'CREATED':
                expected = {'kind': 'RESERVATION_CREATED_V1', 'reservation_id': row['id'],
                    'request_sha256': row['request_sha'], 'owner': request['owner'],
                    'workspace_sha256': graph.digest(request['workspace_baseline']), 'worker_state': 'NOT_STARTED'}
                if seq != 1 or payload != expected:
                    fail('creation lifecycle fact changed')
            elif kind == 'REVIEW':
                if seq != 2 or response is not None or set(payload) != {'response', 'response_sha256', 'response_raw'}:
                    fail('review replaced or reordered')
                response = payload
                validate_response(response['response'], request, row['request_sha'])
                sha(response['response_sha256'])
                if (not isinstance(response['response_raw'], str)
                        or hashlib.sha256(response['response_raw'].encode()).hexdigest() != response['response_sha256']
                        or graph.strict_json(response['response_raw']) != response['response']):
                    fail('exact retained review bytes changed')
                state = 'ACTIVE' if response['response']['decision'] == 'ACCEPT' else 'REJECTED'
            elif kind == 'CANDIDATE':
                if state != 'ACTIVE' or candidate is not None:
                    fail('candidate requires one accepted review')
                validate_candidate(payload, request, row['request_sha'], response['response_sha256'])
                candidate, state = payload, 'CANDIDATE_READY'
            elif kind == 'RELEASE':
                validate_release(payload, request, candidate)
                released, state = payload, 'RELEASED'
            else:
                fail('unregistered reservation event')
            previous = event['sha']
        result.append({**row, 'request_value': request, 'events': events, 'state': state,
                       'response': response, 'candidate': candidate, 'release': released, 'head_sha': previous})
    known = {v['id'] for v in result}
    if any(v[0] not in known for v in db.execute('SELECT DISTINCT reservation FROM graph_reservation_events')):
        fail('orphan reservation event')
    live = [v for v in result if v['release'] is None]
    if len(live) > 2 or len({v['workstream'] for v in live}) != len(live):
        fail('duplicate workstream reservation or more than two slots')
    return result


def control_snapshot(db):
    values = rows(db)
    return [(v['id'], v['workstream'], v['request_sha'], len(v['events']), v['head_sha']) for v in values]


def append(db, row, kind, payload):
    seq = len(row['events']) + 1
    digest = event_sha(row['id'], seq, kind, payload, row['head_sha'])
    db.execute('INSERT INTO graph_reservation_events VALUES (?,?,?,?,?,?)',
        (row['id'], seq, kind, canonical(payload), row['head_sha'], digest))


def isolated(directory, baseline, canonical_baseline, existing):
    root = root_path(baseline['root'])
    if overlap(root, graph.ROOT) or overlap(root, directory):
        fail('workspace overlaps canonical source or private evidence')
    own = [baseline['git']['git_dir'], baseline['git']['common_dir']]
    canonical_git = [canonical_baseline['git']['git_dir'], canonical_baseline['git']['common_dir']]
    for admin in own:
        if overlap(admin, directory) or overlap(admin, graph.ROOT):
            fail('workspace Git administration overlaps evidence or canonical source')
        root_path(admin)
    if any(overlap(a, b) for a in own for b in canonical_git):
        fail('workspace shares canonical Git administration')
    for row in existing:
        if row['release'] is not None:
            continue
        other = row['request_value']['workspace_baseline']
        if (overlap(root, other['root']) or any(overlap(a, b) for a in own
                for b in (other['root'], other['git']['git_dir'], other['git']['common_dir']))
                or any(overlap(root, b) for b in (other['git']['git_dir'], other['git']['common_dir']))):
            fail('reserved workspace or Git administration overlaps another writer')


def selected(directory, workstream):
    from scripts.masterpiece import graph_controller
    result = graph_controller.next_work(directory, workstream=workstream, for_reservation=True)
    validate_selection(result)
    if result['workstream'] != workstream:
        fail('primary workstream changed')
    return result


def current(directory, request, *, unchanged_workspace=False):
    if selected(directory, request['selection']['workstream']) != request['selection']:
        fail('primary source/prerequisite/cursor selection changed; reconcile explicitly')
    if workspace.snapshot(graph.ROOT) != request['canonical_baseline']:
        fail('canonical integration source changed; reconcile explicitly')
    actual = workspace.snapshot(root_path(request['workspace_baseline']['root']))
    if unchanged_workspace and actual != request['workspace_baseline']:
        fail('reserved workspace changed before independent acceptance')
    baseline = request['workspace_baseline']
    if (actual['git'] != baseline['git'] or actual['ignore_inputs'] != baseline['ignore_inputs']
            or any(actual['files'].get(p) != baseline['files'].get(p)
                   for p in set(actual['files']) | set(baseline['files']) if p not in request['write_paths'])):
        fail('isolated workspace changed outside selected scope or Git/ignore controls')
    return actual


def reserve(directory, owner, reviewer, workstream, workspace_root, expected_graph):
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner); handoffs.owner_name(reviewer); sha(expected_graph)
    if owner == reviewer or workstream not in {'graph', 'product'}:
        fail('distinct writer/reviewer and exact workstream required')
    root = root_path(workspace_root)
    with runtime.lease(directory, reservation_operation=True):
        with runtime.connect(directory) as db:
            before = control_snapshot(db); existing = rows(db)
        if any(v['workstream'] == workstream and v['release'] is None for v in existing):
            fail('workstream already reserved; explicit release required')
        selection = selected(directory, workstream)
        if selection['graph_sha256'] != expected_graph:
            fail('expected graph changed')
        value = graph.build()
        nodes, _, _ = graph.validate(value)
        node = nodes.get(selection['node'], {})
        if (graph.digest(value) != expected_graph or node.get('payload') != selection['inputs']
                or not (products.is_setup_task(node) if workstream == 'graph' else products.is_development_task(node))):
            fail('primary selection is not an actual task of this workstream')
        canonical_baseline, baseline = workspace.snapshot(graph.ROOT), workspace.snapshot(root)
        isolated(directory, baseline, canonical_baseline, existing)
        images = {}
        for path in selection['inputs']['write_paths']:
            workspace.canonical_path(root, path)
            item = baseline['files'].get(path)
            if item is not None and item['kind'] != 'file':
                fail('write ceiling includes nonregular target')
            images[path] = None if item is None else base64.b64encode((root / path).read_bytes()).decode()
        request = {'id': str(uuid.uuid4()), 'kind': 'ISOLATED_RESERVATION_V1', 'owner': owner,
                   'reviewer': reviewer, 'selection': selection, 'canonical_baseline': canonical_baseline,
                   'workspace_baseline': baseline, 'before_images': images,
                   'write_paths': selection['inputs']['write_paths'], 'exclusions': EXCLUSIONS}
        validate_request(request)
        current(directory, request, unchanged_workspace=True)
        raw, digest = canonical(request), graph.digest(request)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if control_snapshot(db) != before:
                fail('reservation controls changed before commit')
            current(directory, request, unchanged_workspace=True)
            for name, statement in TABLES.items():
                if not db.execute('SELECT name FROM sqlite_master WHERE name=?', (name,)).fetchone():
                    db.execute(statement)
            db.execute('INSERT INTO graph_reservations VALUES (?,?,?,?)', (request['id'], workstream, raw, digest))
            created = {'kind': 'RESERVATION_CREATED_V1', 'reservation_id': request['id'],
                       'request_sha256': digest, 'owner': owner, 'workspace_sha256': graph.digest(baseline),
                       'worker_state': 'NOT_STARTED'}
            append(db, {'id': request['id'], 'events': [], 'head_sha': digest}, 'CREATED', created)
        return {'state': 'REVIEW_PENDING', 'request': request, 'request_sha256': digest,
                'implementation_authority': False, 'isolated_write_authority': False, 'completion_authority': False}


def get(directory, identifier, request_sha, owner=None):
    with runtime.connect(directory) as db:
        row = next((v for v in rows(db) if v['id'] == identifier), None)
    if row is None or row['request_sha'] != request_sha or row['release'] is not None:
        fail('reservation missing, changed or released')
    if owner is not None and row['request_value']['owner'] != owner:
        fail('reservation writer changed')
    return row


def record_review(directory, reservation_id, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    raw = read_artifact(directory, {'path': str(path), 'sha256': review_sha})
    response = graph.strict_json(raw)
    with runtime.lease(directory, reservation_operation=True):
        row = get(directory, reservation_id, request_sha)
        if row['response'] is not None:
            fail('reservation review already retained; never replace it')
        request = row['request_value']
        validate_response(response, request, request_sha)
        process_proof(directory, request, request_sha, response)
        current(directory, request, unchanged_workspace=True)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            actual = next(v for v in rows(db) if v['id'] == reservation_id)
            if actual != row:
                fail('reservation changed before review commit')
            process_proof(directory, request, request_sha, response)
            current(directory, request, unchanged_workspace=True)
            append(db, row, 'REVIEW', {'response': response, 'response_sha256': review_sha, 'response_raw': raw.decode()})
    return observe(directory)


def worker_state(directory, row, *, allow_busy=False):
    from scripts.masterpiece import graph_execution
    producer = getattr(graph_execution, 'reservation_worker_state', None)
    if producer is None:
        fail('reservation worker lifecycle producer is not installed; reconcile, never assume stopped')
    request = row['request_value']
    proof = producer(directory, row['id'], row['request_sha'], request['workspace_baseline']['root'])
    validate_worker(proof, request, row['request_sha'], allow_busy=allow_busy)
    return proof


def validate_worker(proof, request, request_sha, *, allow_busy=False):
    states = {'TERMINAL', 'NOT_STARTED'} | ({'RUNNING', 'RECONCILIATION_REQUIRED'} if allow_busy else set())
    if (not isinstance(proof, dict) or set(proof) != {'kind', 'reservation_id', 'request_sha256', 'workspace_root', 'state', 'evidence'}
            or proof['kind'] != 'RESERVATION_WORKER_OBSERVATION_V1' or proof['reservation_id'] != request['id']
            or proof['request_sha256'] != request_sha or proof['workspace_root'] != request['workspace_baseline']['root']
            or proof['state'] not in states or not isinstance(proof['evidence'], dict)
            or not proof['evidence']):
        fail('actual retained stopped/no-dispatch worker evidence required')


def validate_candidate(candidate, request, request_sha, review_sha):
    if (not isinstance(candidate, dict) or set(candidate) != {'kind', 'reservation_id', 'request_sha256',
            'review_sha256', 'workspace_sha256', 'capsule', 'worker', 'exclusions'}
            or candidate['kind'] != 'ISOLATED_CANDIDATE_V1' or candidate['reservation_id'] != request['id']
            or candidate['request_sha256'] != request_sha or candidate['review_sha256'] != review_sha
            or candidate['exclusions'] != EXCLUSIONS):
        fail('candidate scope/review binding changed')
    sha(candidate['workspace_sha256'])
    validate_worker(candidate['worker'], request, request_sha)
    if candidate['worker']['state'] != 'TERMINAL':
        fail('changed candidate requires actual terminal registered executor evidence')
    validate_capsule(candidate['capsule'], request)


def validate_capsule(capsule, request):
    """Pure retained byte/shape validation; never touch an old workspace."""
    baseline = request['workspace_baseline']
    if (not isinstance(capsule, dict) or set(capsule) != {'schema_version', 'baseline_sha256', 'changes',
            'implementation_authority', 'completion_authority'} or type(capsule['schema_version']) is not int
            or capsule['schema_version'] != 1 or capsule['baseline_sha256'] != graph.digest(baseline)
            or capsule['implementation_authority'] is not False or capsule['completion_authority'] is not False
            or not isinstance(capsule['changes'], list) or not capsule['changes']):
        fail('closed exact candidate capsule required')
    seen = set()
    for change in capsule['changes']:
        if not isinstance(change, dict) or set(change) != {'path', 'before', 'after', 'before_base64',
                'after_base64', 'dirty_preservation_review_required'}:
            fail('closed candidate change required')
        path = change['path']
        if path not in request['write_paths'] or path in seen or workspace.protected(path):
            fail('candidate escaped selected task ceiling or requires dedicated generation')
        seen.add(path)
        if (change['before'] != baseline['files'].get(path)
                or change['before_base64'] != request['before_images'][path]
                or type(change['dirty_preservation_review_required']) is not bool
                or change['dirty_preservation_review_required'] != (path in baseline['dirty_paths'])):
            fail('candidate preimage/dirty preservation changed')
        try:
            raw = None if change['after_base64'] is None else base64.b64decode(change['after_base64'], validate=True)
        except (ValueError, TypeError):
            fail('invalid candidate bytes')
        if (raw is not None and base64.b64encode(raw).decode() != change['after_base64']
                or workspace.after_identity(raw, change['before'], baseline['git']['object_format']) != change['after']
                or change['after'] == change['before']):
            fail('candidate bytes/mode changed or no-op')


def capture_candidate(directory, owner, reservation_id, request_sha):
    handoffs.owner_name(owner)
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory, reservation_operation=True):
        row = get(directory, reservation_id, request_sha, owner)
        if row['state'] != 'ACTIVE':
            fail('one independently accepted active reservation required')
        request = row['request_value']; baseline = request['workspace_baseline']
        worker = worker_state(directory, row)
        if worker['state'] != 'TERMINAL':
            fail('changed candidate requires actual terminal registered executor evidence')
        process_proof(directory, request, request_sha, row['response']['response'])
        actual = current(directory, request)
        changed = sorted(p for p in set(baseline['files']) | set(actual['files'])
                         if baseline['files'].get(p) != actual['files'].get(p))
        if not changed or any(p not in request['write_paths'] for p in changed):
            fail('empty candidate or changes outside exact selected write ceiling')
        changes = []
        for path in changed:
            before, after = baseline['files'].get(path), actual['files'].get(path)
            if after is not None and after.get('kind') != 'file':
                fail('candidate target is not regular')
            workspace.canonical_path(Path(baseline['root']), path)
            raw = None if after is None else (Path(baseline['root']) / path).read_bytes()
            if workspace.after_identity(raw, before, baseline['git']['object_format']) != after:
                fail('candidate content/mode changed during capture')
            changes.append({'path': path, 'before': before, 'after': after,
                            'before_base64': request['before_images'][path],
                            'after_base64': None if raw is None else base64.b64encode(raw).decode(),
                            'dirty_preservation_review_required': path in baseline['dirty_paths']})
        capsule = {'schema_version': 1, 'baseline_sha256': graph.digest(baseline), 'changes': changes,
                   'implementation_authority': False, 'completion_authority': False}
        candidate = {'kind': 'ISOLATED_CANDIDATE_V1', 'reservation_id': reservation_id,
            'request_sha256': request_sha, 'review_sha256': row['response']['response_sha256'],
            'workspace_sha256': graph.digest(actual), 'capsule': capsule, 'worker': worker, 'exclusions': EXCLUSIONS}
        validate_candidate(candidate, request, request_sha, row['response']['response_sha256'])
        if workspace.compare(baseline, capsule, actual)['state'] != 'MATCHES_PROPOSAL':
            fail('isolated workspace/index/ignore controls diverged')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if next(v for v in rows(db) if v['id'] == reservation_id) != row:
                fail('reservation changed before candidate retention')
            process_proof(directory, request, request_sha, row['response']['response'])
            if worker_state(directory, row) != worker or current(directory, request) != actual:
                fail('worker/source changed before candidate retention')
            append(db, row, 'CANDIDATE', candidate)
        return {'state': 'CANDIDATE_READY', 'candidate': candidate, 'candidate_sha256': graph.digest(candidate),
                'implementation_authority': False, 'completion_authority': False}


def validate_release(payload, request, candidate):
    if (not isinstance(payload, dict) or set(payload) != {'kind', 'owner', 'reason', 'worker',
            'candidate_sha256', 'workspace_sha256', 'exclusions'} or payload['kind'] != 'RESERVATION_RELEASE_V1'
            or payload['owner'] != request['owner'] or payload['exclusions'] != EXCLUSIONS
            or payload['candidate_sha256'] != (graph.digest(candidate) if candidate else None)):
        fail('release ownership or retained candidate changed')
    handoffs.text(payload['reason'], 'explicit non-completion release reason')
    sha(payload['workspace_sha256'])
    validate_worker(payload['worker'], request, graph.digest(request))
    if payload['worker']['state'] == 'NOT_STARTED' and payload['workspace_sha256'] != graph.digest(request['workspace_baseline']):
        fail('no-dispatch evidence cannot release changed workspace')


def release(directory, owner, reservation_id, request_sha, reason):
    handoffs.owner_name(owner)
    directory = runtime.safe_directory(directory)
    handoffs.text(reason, 'explicit non-completion release reason')
    with runtime.lease(directory, reservation_operation=True):
        row = get(directory, reservation_id, request_sha, owner)
        request = row['request_value']
        worker = worker_state(directory, row)
        actual = workspace.snapshot(root_path(request['workspace_baseline']['root']))
        if worker['state'] == 'NOT_STARTED' and actual != request['workspace_baseline']:
            fail('untracked changed workspace requires explicit recovery, never release as untouched')
        if actual != request['workspace_baseline']:
            if row['candidate'] is None or graph.digest(actual) != row['candidate']['workspace_sha256']:
                fail('changed workspace needs its exact retained candidate or explicit recovery')
        payload = {'kind': 'RESERVATION_RELEASE_V1', 'owner': owner, 'reason': reason, 'worker': worker,
            'workspace_sha256': graph.digest(actual), 'candidate_sha256': graph.digest(row['candidate']) if row['candidate'] else None,
            'exclusions': EXCLUSIONS}
        validate_release(payload, request, row['candidate'])
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if next(v for v in rows(db) if v['id'] == reservation_id) != row:
                fail('reservation changed before release')
            if worker_state(directory, row) != worker or workspace.snapshot(root_path(request['workspace_baseline']['root'])) != actual:
                fail('worker/workspace changed before release')
            append(db, row, 'RELEASE', payload)
    return {'state': 'RELEASED', 'reservation_id': reservation_id, 'implementation_authority': False, 'completion_authority': False}


def observe(directory, value=None):
    from scripts.masterpiece import graph_controller
    directory = runtime.safe_directory(directory)
    controls = graph_controller.control_snapshot(directory)
    with runtime.connect(directory) as db:
        records = rows(db)
    result = []
    for row in records:
        state, reason = row['state'], None
        if state != 'RELEASED':
            try:
                request = row['request_value']
                # External review/worker evidence reads precede final source replay.
                if row['response'] is not None:
                    process_proof(directory, request, row['request_sha'], row['response']['response'])
                worker = worker_state(directory, row, allow_busy=True) if state in {'ACTIVE', 'CANDIDATE_READY'} else None
                actual = current(directory, request, unchanged_workspace=state in {'REVIEW_PENDING', 'REJECTED'})
                if worker is not None:
                    if worker['state'] == 'NOT_STARTED' and actual != request['workspace_baseline']:
                        fail('untracked workspace change without registered dispatch')
                    if worker['state'] == 'RUNNING':
                        state, reason = 'MATERIALIZER_RUNNING', 'The registered isolated worker owns this workspace.'
                    elif worker['state'] == 'RECONCILIATION_REQUIRED':
                        state, reason = 'RECONCILIATION_REQUIRED', 'The registered worker requires explicit reconciliation.'
                    elif state == 'ACTIVE' and worker['state'] == 'TERMINAL':
                        state, reason = 'MATERIALIZED_CANDIDATE_PENDING', 'Capture the exact terminal candidate before integration.'
                    elif state == 'CANDIDATE_READY' and (graph.digest(actual) != row['candidate']['workspace_sha256']
                            or worker != row['candidate']['worker']):
                        fail('retained candidate workspace or worker proof changed')
            except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as failure:
                state, reason = 'RECONCILIATION_REQUIRED', str(failure)
        result.append({'id': row['id'], 'workstream': row['workstream'], 'task': row['request_value']['selection']['node'],
                       'owner': row['request_value']['owner'], 'reviewer': row['request_value']['reviewer'],
                       'state': state, 'reason': reason, 'request_sha256': row['request_sha'], 'head_sha256': row['head_sha'],
                       'isolated_write_authority': state == 'ACTIVE', 'implementation_authority': False,
                       'completion_authority': False})
    # This includes both validated worker tables, not only reservation rows.
    if controls != graph_controller.control_snapshot(directory):
        fail('reservation or materializer controls changed during observation')
    return {'reservations': result, 'exclusions': EXCLUSIONS, 'implementation_authority': False, 'completion_authority': False}
