"""Independent feature semantics; never global Blueprint or write authority.

The local operator/process TCB is explicit. A reviewer name and pinned bytes
cannot authenticate an agent; the operator must actually delegate the review.
This module does not start a model, select arbitrary tasks or publish source.
"""
from __future__ import annotations

import base64
import copy
import hashlib
import json
import os
import re
import stat
import uuid
from pathlib import Path, PurePosixPath

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_product_tasks as products
from scripts.masterpiece.graph_tasks import exact_input_path


TABLE = ('CREATE TABLE graph_feature_semantics '
         '(id TEXT PRIMARY KEY, task TEXT NOT NULL, request TEXT NOT NULL, '
         'request_sha TEXT NOT NULL, response TEXT, response_sha TEXT, supersedes TEXT)')
AUTHORITY = 'operator-attested independent feature semantic review with retained process evidence'
EXCLUSIONS = ['implementation-authority', 'task-completion', 'global-blueprint-semantics',
              'sweep-qualification', 'release', 'deployment', 'authenticated-agent-identity']
PROOF_FIELDS = {'kind', 'state', 'authority', 'feature_id', 'task', 'reference',
                'subject_sha256', 'declaration_sha256', 'requirement_ids', 'acceptance_ids',
                'input_bindings', 'reviewer', 'review_process', 'exclusions'}
INPUT_FIELDS = {'kind', 'feature_id', 'task', 'blueprint_spans', 'specification',
                'shared_contracts', 'policy_decisions', 'owner_decisions', 'conflicts', 'exclusions'}
REFERENCE_GROUPS = ('blueprint_spans', 'specification', 'shared_contracts',
                    'policy_decisions', 'owner_decisions')
REQUEST_FIELDS = {'id', 'kind', 'task', 'feature_id', 'owner', 'reviewer', 'graph_sha256',
                  'source_binding', 'declaration', 'declaration_sha256', 'requirement_ids',
                  'acceptance_ids', 'subject', 'subject_sha256', 'input_images',
                  'integration_handoff', 'prerequisites', 'supersedes', 'exclusions'}
RESPONSE_FIELDS = {'request_id', 'request_sha256', 'reviewer', 'decision', 'criteria',
                   'findings', 'limitations', 'review_process', 'exclusions'}
PROCESS_FIELDS = {'kind', 'reviewer', 'invocation_id', 'request_id', 'request_sha256',
                  'subject_sha256', 'response_body_sha256', 'terminal_state', 'evidence'}
MAX_SOURCE = 4 * 1024 * 1024
MAX_REQUEST = 16 * 1024 * 1024
MAX_REVIEW = 1024 * 1024


def fail(message):
    raise graph.GraphError('feature semantics: ' + message)


def digest_bytes(raw):
    return hashlib.sha256(raw).hexdigest()


def sha(value):
    if not isinstance(value, str) or re.fullmatch(r'[0-9a-f]{64}', value) is None:
        fail('invalid SHA-256 identity')
    return value


def identifier(value):
    try:
        if not isinstance(value, str) or str(uuid.UUID(value)) != value:
            fail('invalid request identity')
    except (ValueError, AttributeError):
        fail('invalid request identity')
    return value


def names(value, label, *, empty=False):
    if (not isinstance(value, list) or (not value and not empty)
            or any(not isinstance(item, str) or not item.strip() for item in value)
            or len(set(value)) != len(value)):
        fail('invalid ' + label)
    return value


def source_path(value):
    if (not isinstance(value, str) or not value or '\\' in value
            or any(ord(char) < 32 or ord(char) == 127 for char in value)
            or any(char in value for char in '*?[]:')
            or not PurePosixPath(value).parts or PurePosixPath(value).is_absolute() or str(PurePosixPath(value)) != value
            or any(part in {'.', '..', '.git'} for part in PurePosixPath(value).parts)):
        fail('unsafe captured source path')
    return value


def validate_selection_identity(handoff, prerequisites, declaration):
    if not isinstance(handoff, dict) or set(handoff) != {'id', 'owner', 'seq', 'head_sha'}:
        fail('exact integration handoff required')
    identifier(handoff['id']); handoffs.owner_name(handoff['owner']); sha(handoff['head_sha'])
    if type(handoff['seq']) is not int or handoff['seq'] < 0:
        fail('invalid integration handoff sequence')
    if (not isinstance(prerequisites, dict) or set(prerequisites) != set(declaration['requires'])):
        fail('all actual task prerequisites must be bound')
    for identity in prerequisites.values():
        sha(identity)


def validate_reference(reference):
    if not isinstance(reference, dict) or set(reference) != {
            'request_id', 'request_sha256', 'review_sha256'}:
        fail('closed review reference required')
    identifier(reference['request_id'])
    sha(reference['request_sha256'])
    sha(reference['review_sha256'])
    return dict(reference)


def _artifact_reference(reference):
    if not isinstance(reference, dict) or set(reference) != {'path', 'sha256'}:
        fail('closed retained artifact reference required')
    if not isinstance(reference['path'], str) or not Path(reference['path']).is_absolute():
        fail('absolute retained artifact path required')
    sha(reference['sha256'])
    return dict(reference)


def validate_proof(proof, *, current=None):
    if (not isinstance(proof, dict) or set(proof) != PROOF_FIELDS
            or proof['kind'] != 'FEATURE_SEMANTIC_AUTHORITY_V1'
            or proof['authority'] != AUTHORITY or proof['exclusions'] != EXCLUSIONS
            or proof['state'] not in {'CURRENT_FEATURE_SEMANTICS', 'HISTORICAL_FEATURE_SEMANTICS'}):
        fail('closed feature authority proof required')
    if current is not None and proof['state'] != (
            'CURRENT_FEATURE_SEMANTICS' if current else 'HISTORICAL_FEATURE_SEMANTICS'):
        fail('historical feature authority cannot admit new work')
    handoffs.owner_name(proof['feature_id'])
    handoffs.owner_name(proof['reviewer'])
    if not isinstance(proof['task'], str) or not proof['task'].startswith('PRODUCT-'):
        fail('feature proof requires its actual product task')
    validate_reference(proof['reference'])
    sha(proof['subject_sha256']); sha(proof['declaration_sha256'])
    names(proof['requirement_ids'], 'requirement identities')
    names(proof['acceptance_ids'], 'acceptance identities')
    if not isinstance(proof['input_bindings'], dict) or not proof['input_bindings']:
        fail('feature input bindings missing')
    for path, image in proof['input_bindings'].items():
        source_path(path)
        if (not isinstance(path, str) or not isinstance(image, dict)
                or set(image) != {'sha256', 'mode'} or type(image['mode']) is not int
                or image['mode'] not in {0o600, 0o644, 0o700, 0o755}):
            fail('invalid bound source image')
        sha(image['sha256'])
    process = proof['review_process']
    if not isinstance(process, dict) or set(process) != PROCESS_FIELDS | {'reference'}:
        fail('feature proof lacks independent review process evidence')
    _artifact_reference(process['reference'])
    if (process['kind'] != 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1'
            or process['reviewer'] != proof['reviewer']
            or process['terminal_state'] != 'COMPLETED'
            or process['request_id'] != proof['reference']['request_id']
            or process['request_sha256'] != proof['reference']['request_sha256']
            or process['subject_sha256'] != proof['subject_sha256']):
        fail('review process proof binding changed')
    handoffs.text(process['invocation_id'], 'independent invocation')
    sha(process['response_body_sha256'])
    if not isinstance(process['evidence'], list) or not process['evidence']:
        fail('actual independent process evidence required')
    for reference in process['evidence']:
        _artifact_reference(reference)
    return copy.deepcopy(proof)


def _rows(db):
    schema = db.execute("SELECT sql FROM sqlite_master WHERE name='graph_feature_semantics'").fetchone()
    if schema is None:
        return None
    if ' '.join(schema['sql'].split()) != ' '.join(TABLE.split()):
        fail('retained schema changed')
    rows = [dict(row) for row in db.execute('SELECT * FROM graph_feature_semantics ORDER BY rowid')]
    latest = {}
    for row in rows:
        request = graph.strict_json(row['request'])
        validate_request(request)
        if (request['id'] != row['id'] or request['task'] != row['task']
                or graph.digest(request) != row['request_sha']
                or request['supersedes'] != row['supersedes']
                or row['supersedes'] != latest.get(row['task'])):
            fail('retained request or supersession chain changed')
        if (row['response'] is None) != (row['response_sha'] is None):
            fail('partial retained review')
        if row['response'] is not None:
            if digest_bytes(row['response'].encode()) != row['response_sha']:
                fail('retained independent response changed')
            validate_response(graph.strict_json(row['response']), request, row['request_sha'])
        latest[row['task']] = row['id']
    return rows


def control_snapshot(db):
    rows = _rows(db)
    return None if rows is None else [tuple(row[k] for k in (
        'id', 'task', 'request_sha', 'response_sha', 'supersedes')) for row in rows]


def _task(value, task):
    nodes, _, _ = graph.validate(value)
    node = nodes.get(task, {})
    if (not products.is_development_task(node)
            or products.declarations.specification_task(node.get('payload', {}))):
        fail('feature semantics applies to product behaviour, not the presemantic document lane')
    payload = copy.deepcopy(node['payload'])
    payload.pop('declaration_binding', None)
    return payload


def _prospective(declaration):
    if 'BLUEPRINT-SEMANTICS' in declaration['requires']:
        fail('legacy declaration still requires global semantic authority; catalogue transition required')


def _binding(image):
    return {'sha256': image['sha256'], 'mode': image['mode']}


def _capture(path):
    exact_input_path(path, graph.ROOT, graph.GraphError)
    target = graph.ROOT / path
    before = target.lstat()
    if not stat.S_ISREG(before.st_mode) or before.st_size > MAX_SOURCE:
        fail('source is not a bounded regular file')
    with os.fdopen(os.open(target, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        opened = os.fstat(stream.fileno())
        raw = stream.read(MAX_SOURCE + 1)
        terminal = os.fstat(stream.fileno())
    exact_input_path(path, graph.ROOT, graph.GraphError)
    after = target.lstat()
    witness = lambda item: (item.st_dev, item.st_ino, item.st_mode, item.st_size,
                            item.st_mtime_ns, item.st_ctime_ns)
    if (len(raw) > MAX_SOURCE or len(raw) != before.st_size
            or not all(witness(before) == witness(item) for item in (opened, terminal, after))):
        fail('source changed during capture')
    return {'sha256': digest_bytes(raw), 'mode': stat.S_IMODE(before.st_mode),
            'bytes_base64': base64.b64encode(raw).decode()}


def _reference(reference, inputs, images):
    if (not isinstance(reference, dict) or set(reference) != {'path', 'sha256', 'anchor'}
            or reference['path'] not in inputs or not isinstance(reference['anchor'], str)
            or not reference['anchor'].strip()):
        fail('closed declared source reference required')
    sha(reference['sha256'])
    if reference['path'] not in images:
        images[reference['path']] = _capture(reference['path'])
    image = images[reference['path']]
    try:
        text = base64.b64decode(image['bytes_base64'], validate=True).decode('utf-8')
    except (ValueError, UnicodeError):
        fail('semantic source must be retained UTF-8')
    if image['sha256'] != reference['sha256'] or text.count(reference['anchor']) != 1:
        fail('stale or ambiguous semantic source reference')


def _subject(input_value, declaration, *, captured=None):
    if (not isinstance(input_value, dict) or set(input_value) != INPUT_FIELDS
            or input_value['kind'] != 'FEATURE_REVIEW_INPUT_V1'
            or input_value['task'] != declaration['id']):
        fail('closed source-bound feature input required')
    handoffs.owner_name(input_value['feature_id'])
    names(input_value['exclusions'], 'explicit feature exclusions')
    names(declaration['input_paths'], 'declared input closure')
    inputs = set(declaration['input_paths'])
    images = ({path: _capture(path) for path in sorted(inputs)} if captured is None
              else copy.deepcopy(captured))
    if set(images) != inputs:
        fail('captured sources must include every declared task input')
    for group in REFERENCE_GROUPS:
        refs = input_value[group]
        if not isinstance(refs, list) or (group in {'blueprint_spans', 'specification'} and not refs):
            fail('corrected Blueprint and falsifiable specification references required')
        if len({graph.digest(ref) for ref in refs}) != len(refs):
            fail('duplicate semantic source reference')
        for ref in refs:
            _reference(ref, inputs, images)
    for ref in list(declaration['trace'].values()) + [item['verification'] for item in declaration['ac_map']]:
        _reference(ref, inputs, images)
    conflicts = input_value['conflicts']
    if not isinstance(conflicts, list):
        fail('explicit cross-feature conflict inventory required')
    ids = set()
    for conflict in conflicts:
        if not isinstance(conflict, dict) or set(conflict) != {'id', 'affected_requirements', 'resolution'}:
            fail('closed material conflict resolution required')
        handoffs.owner_name(conflict['id'])
        if conflict['id'] in ids:
            fail('duplicate material conflict')
        ids.add(conflict['id'])
        names(conflict['affected_requirements'], 'conflict requirements')
        if not set(conflict['affected_requirements']) <= set(declaration['requirement_ids']):
            fail('unbounded conflict resolution authority')
        _reference(conflict['resolution'], inputs, images)
    subject = {**copy.deepcopy(input_value),
               'input_bindings': {path: _binding(image) for path, image in sorted(images.items())}}
    return subject, images


def validate_request(request):
    if (not isinstance(request, dict) or set(request) != REQUEST_FIELDS
            or request['kind'] != 'FEATURE_SEMANTIC_REVIEW_V1'
            or request['exclusions'] != EXCLUSIONS):
        fail('closed feature request required')
    identifier(request['id'])
    if request['supersedes'] is not None:
        identifier(request['supersedes'])
    for key in ('owner', 'reviewer', 'feature_id'):
        handoffs.owner_name(request[key])
    if request['owner'] == request['reviewer']:
        fail('self-review is forbidden')
    for key in ('graph_sha256', 'source_binding', 'declaration_sha256', 'subject_sha256'):
        sha(request[key])
    declaration = request['declaration']
    if (not products.declarations.task_fields(declaration) or declaration.get('id') != request['task']
            or declaration.get('work_kind') != 'PRODUCT_DEVELOPMENT_DECLARATION'
            or products.declarations.specification_task(declaration)
            or graph.digest(declaration) != request['declaration_sha256']
            or graph.digest(request['subject']) != request['subject_sha256']):
        fail('feature declaration/subject identity changed')
    _prospective(declaration)
    names(declaration['requires'], 'declared prerequisites')
    validate_selection_identity(request['integration_handoff'], request['prerequisites'], declaration)
    expected_req = sorted(declaration['requirement_ids'])
    expected_ac = sorted({item['acceptance_id'] for item in declaration['ac_map']})
    if request['requirement_ids'] != expected_req or request['acceptance_ids'] != expected_ac:
        fail('incomplete feature requirement/AC inventory')
    names(expected_req, 'required requirements'); names(expected_ac, 'required acceptance criteria')
    subject = request['subject']
    if (not isinstance(subject, dict) or set(subject) != INPUT_FIELDS | {'input_bindings'} or subject['task'] != request['task']
            or subject['feature_id'] != request['feature_id']):
        fail('feature subject shape changed')
    images = request['input_images']
    if not isinstance(images, dict) or set(images) != set(subject['input_bindings']) or not images:
        fail('captured feature source closure changed')
    for path, image in images.items():
        source_path(path)
        if (not isinstance(image, dict) or set(image) != {'sha256', 'mode', 'bytes_base64'}
                or type(image['mode']) is not int or image['mode'] not in {0o600, 0o644, 0o700, 0o755}
                or not isinstance(image['bytes_base64'], str)):
            fail('captured source image malformed')
        try:
            raw = base64.b64decode(image['bytes_base64'], validate=True)
        except ValueError:
            fail('captured source image is not canonical base64')
        if (len(raw) > MAX_SOURCE or digest_bytes(raw) != image['sha256']
                or base64.b64encode(raw).decode() != image['bytes_base64']
                or _binding(image) != subject['input_bindings'][path]):
            fail('captured feature source bytes changed')
    replay, _ = _subject({key: subject[key] for key in INPUT_FIELDS}, declaration, captured=images)
    if replay != subject:
        fail('captured semantic references or declared source closure changed')
    if len(json.dumps(request).encode()) > MAX_REQUEST:
        fail('feature request exceeds private retained bound')


def validate_response(response, request, request_sha):
    if (not isinstance(response, dict) or set(response) != RESPONSE_FIELDS
            or response['request_id'] != request['id'] or response['request_sha256'] != request_sha
            or response['reviewer'] != request['reviewer'] or response['reviewer'] == request['owner']
            or response['decision'] not in {'ACCEPT', 'REJECT'} or response['exclusions'] != EXCLUSIONS):
        fail('independent feature response binding changed')
    names(response['findings'], 'retained findings', empty=True)
    names(response['limitations'], 'retained limitations', empty=True)
    rows = response['criteria']
    if not isinstance(rows, list) or len(rows) != len(request['acceptance_ids']):
        fail('every feature AC needs independent semantic assessment')
    seen = set()
    for row in rows:
        if (not isinstance(row, dict) or set(row) != {'acceptance_id', 'decision', 'evidence', 'falsifier'}
                or row['acceptance_id'] in seen or row['acceptance_id'] not in request['acceptance_ids']
                or row['decision'] not in {'SUPPORTED', 'UNRESOLVED'}):
            fail('duplicate, unknown or unsupported semantic criterion')
        seen.add(row['acceptance_id'])
        handoffs.text(row['evidence'], 'semantic criterion evidence')
        handoffs.text(row['falsifier'], 'semantic criterion falsifier')
    if response['decision'] == 'ACCEPT' and (response['findings'] or response['limitations']
            or any(row['decision'] != 'SUPPORTED' for row in rows)):
        fail('unresolved semantic review cannot be accepted')
    if response['decision'] == 'REJECT' and not (response['findings'] or response['limitations']
            or any(row['decision'] == 'UNRESOLVED' for row in rows)):
        fail('rejection must retain its actual reason')
    _artifact_reference(response['review_process'])


def _read_artifact(directory, reference, maximum=MAX_REVIEW):
    _artifact_reference(reference)
    path = Path(reference['path'])
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        fail('review process artifacts must be directly in retained evidence')
    before = path.lstat()
    if before.st_mode & 0o077 or before.st_size > maximum:
        fail('review process artifacts must be private and bounded')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        opened = os.fstat(stream.fileno())
        raw = stream.read(maximum + 1)
        terminal = os.fstat(stream.fileno())
    after = path.lstat()
    witness = lambda item: (item.st_dev, item.st_ino, item.st_mode, item.st_size,
                            item.st_mtime_ns, item.st_ctime_ns, item.st_nlink, item.st_uid)
    if not all(witness(before) == witness(item) for item in (opened, terminal, after)):
        fail('retained review process artifact changed during capture')
    if not raw or len(raw) > maximum or digest_bytes(raw) != reference['sha256']:
        fail('retained review process artifact changed')
    return raw


def _process(directory, request, request_sha, response):
    reference = response['review_process']
    process = graph.strict_json(_read_artifact(directory, reference))
    body = {key: item for key, item in response.items() if key != 'review_process'}
    if (not isinstance(process, dict) or set(process) != PROCESS_FIELDS
            or process['kind'] != 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1'
            or process['request_id'] != request['id'] or process['request_sha256'] != request_sha
            or process['subject_sha256'] != request['subject_sha256']
            or process['reviewer'] != request['reviewer']
            or process['terminal_state'] != 'COMPLETED'
            or process['response_body_sha256'] != graph.digest(body)):
        fail('independent review process did not bind this exact response/subject')
    handoffs.text(process['invocation_id'], 'independent invocation')
    if not isinstance(process['evidence'], list) or not process['evidence']:
        fail('actual review invocation/process evidence missing')
    for item in process['evidence']:
        _artifact_reference(item)
    if len({item['path'] for item in process['evidence']}) != len(process['evidence']):
        fail('duplicate independent process evidence')
    for item in process['evidence']:
        if item['path'] == reference['path']:
            fail('review process evidence cannot authenticate itself')
        _read_artifact(directory, item)
    return {**process, 'reference': dict(reference)}


def _current(request, value):
    declaration = _task(value, request['task'])
    if graph.digest(declaration) != request['declaration_sha256']:
        fail('feature task declaration changed')
    input_value = {key: request['subject'][key] for key in INPUT_FIELDS}
    subject, images = _subject(input_value, declaration)
    if subject != request['subject'] or images != request['input_images']:
        fail('feature specification/material inputs changed')


def _proof(directory, row, value, *, current, all_rows):
    request = graph.strict_json(row['request'])
    if row['response'] is None:
        fail('independent feature review is pending')
    response = graph.strict_json(row['response'])
    if response['decision'] != 'ACCEPT':
        fail('latest independent feature review rejected the subject')
    newer = [item for item in all_rows if item['task'] == row['task']][1 +
        [item['id'] for item in all_rows if item['task'] == row['task']].index(row['id']):]
    if current and newer:
        fail('feature reference was superseded')
    if any(item['response'] is not None and graph.strict_json(item['response'])['decision'] == 'REJECT'
           for item in newer):
        fail('later negative semantic review revokes historical continuation')
    process = _process(directory, request, row['request_sha'], response)
    if current:
        _current(request, value)
    proof = {'kind': 'FEATURE_SEMANTIC_AUTHORITY_V1',
             'state': 'CURRENT_FEATURE_SEMANTICS' if current else 'HISTORICAL_FEATURE_SEMANTICS',
             'authority': AUTHORITY, 'feature_id': request['feature_id'], 'task': request['task'],
             'reference': {'request_id': row['id'], 'request_sha256': row['request_sha'],
                           'review_sha256': row['response_sha']},
             'subject_sha256': request['subject_sha256'],
             'declaration_sha256': request['declaration_sha256'],
             'requirement_ids': request['requirement_ids'], 'acceptance_ids': request['acceptance_ids'],
             'input_bindings': request['subject']['input_bindings'], 'reviewer': request['reviewer'],
             'review_process': process, 'exclusions': EXCLUSIONS}
    return validate_proof(proof, current=current)


def evidence_for_task(directory, value, task, *, current=True, reference=None):
    directory = runtime.safe_directory(directory)
    if not isinstance(task, str):
        fail('task must be its actual string node identity')
    if not current and reference is None:
        fail('historical exact-effect replay requires the original explicit reference')
    if reference is not None:
        validate_reference(reference)
    with runtime.connect(directory) as db:
        rows = _rows(db) or []
    candidates = [row for row in rows if row['task'] == task]
    row = (next((item for item in candidates if item['id'] == reference['request_id']), None)
           if reference is not None else candidates[-1] if candidates else None)
    if row is None:
        fail('no retained independent feature authority for this task')
    if reference is not None and (row['request_sha'], row['response_sha']) != (
            reference['request_sha256'], reference['review_sha256']):
        fail('explicit feature reference was substituted')
    proof = _proof(directory, row, value, current=current, all_rows=rows)
    with runtime.connect(directory) as db:
        if (_rows(db) or []) != rows:
            fail('feature reviews changed during authority replay')
    return proof


def observe(directory, value=None):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        rows = _rows(db) or []
    value = value or graph.build()
    latest = {row['task']: row for row in rows}
    tasks, available = [], {}
    for task, row in sorted(latest.items()):
        request = graph.strict_json(row['request'])
        state = {'id': task, 'state': 'REVIEW_PENDING', 'reason': None, 'reference': None,
                 'feature_id': request['feature_id'], 'subject_sha256': request['subject_sha256']}
        try:
            proof = _proof(directory, row, value, current=True, all_rows=rows)
            available[task] = proof
            state.update(state=proof['state'], reference=proof['reference'])
        except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as error:
            response = graph.strict_json(row['response']) if row['response'] else None
            state.update(state=('REVIEW_PENDING' if response is None else 'REVIEW_REJECTED'
                                if response['decision'] == 'REJECT' else 'STALE'), reason=str(error))
            if response is not None:
                state['reference'] = {'request_id': row['id'], 'request_sha256': row['request_sha'],
                                      'review_sha256': row['response_sha']}
        tasks.append(state)
    return {'tasks': tasks, 'available': available, 'exclusions': EXCLUSIONS,
            'implementation_authority': False, 'completion_authority': False}


def prepare(directory, owner, reviewer, input_value, *, retry=False):
    from scripts.masterpiece import graph_controller as controller
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner); handoffs.owner_name(reviewer)
    if owner == reviewer:
        fail('independent semantic reviewer must differ from request owner')
    with runtime.lease(directory):
        control_before = controller.control_snapshot(directory)
        selection = controller.next_work(directory, workstream='product', for_reservation=True)
        superseding_current = retry and selection.get('action') == 'RESERVE_TASK'
        if (selection.get('action') != 'PREPARE_FEATURE_REVIEW' and not superseding_current
                or selection.get('workstream') != 'product'):
            fail('primary scheduler did not select feature review')
        value = graph.build()
        declaration = _task(value, selection['node'])
        _prospective(declaration)
        if selection['integration_handoff']['owner'] != owner:
            fail('feature request owner must hold the canonical integration handoff')
        if (selection['graph_sha256'] != graph.digest(value)
                or selection['source_binding'] != runtime.binding(value)):
            fail('primary feature selection changed')
        subject, images = _subject(input_value, declaration)
        if subject['task'] != selection['node']:
            fail('caller feature target differs from primary selection')
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            before = _rows(db)
            previous = next((row for row in reversed(before or []) if row['task'] == selection['node']), None)
            if superseding_current:
                reference = validate_reference(selection.get('feature_reference'))
                if previous is None or reference != {
                        'request_id': previous['id'], 'request_sha256': previous['request_sha'],
                        'review_sha256': previous['response_sha']}:
                    fail('retry must bind the selected latest accepted feature reference')
                _proof(directory, previous, value, current=True, all_rows=before)
            request = {'id': str(uuid.uuid4()), 'kind': 'FEATURE_SEMANTIC_REVIEW_V1',
                       'task': selection['node'], 'feature_id': subject['feature_id'],
                       'owner': owner, 'reviewer': reviewer, 'graph_sha256': graph.digest(value),
                       'source_binding': selection['source_binding'], 'declaration': declaration,
                       'declaration_sha256': graph.digest(declaration),
                       'requirement_ids': sorted(declaration['requirement_ids']),
                       'acceptance_ids': sorted({item['acceptance_id'] for item in declaration['ac_map']}),
                       'subject': subject, 'subject_sha256': graph.digest(subject), 'input_images': images,
                       'integration_handoff': selection['integration_handoff'],
                       'prerequisites': selection['prerequisites'],
                       'supersedes': previous['id'] if previous else None, 'exclusions': EXCLUSIONS}
            validate_request(request)
            reused = None
            if previous and not retry:
                old = graph.strict_json(previous['request'])
                if previous['response'] is None and old == {
                        **request, 'id': old['id'], 'supersedes': old['supersedes']}:
                    reused = {'request': old, 'request_sha256': previous['request_sha'], 'reused': True}
                else:
                    fail('prior feature review retained; explicit retry required')
            if runtime.binding(graph.build()) != request['source_binding']:
                fail('source changed before retaining feature request')
            _current(request, value)
            if controller.control_snapshot(directory) != control_before:
                fail('control evidence changed before retaining feature request')
            if reused is not None:
                return reused
            if before is None:
                db.execute(TABLE)
            request_sha = graph.digest(request)
            db.execute('INSERT INTO graph_feature_semantics VALUES (?,?,?,?,NULL,NULL,?)',
                       (request['id'], request['task'], json.dumps(request), request_sha, request['supersedes']))
        return {'request': request, 'request_sha256': request_sha, 'reused': False}


def record_review(directory, request_id, request_sha, review_sha, path):
    from scripts.masterpiece import graph_controller as controller
    directory = runtime.safe_directory(directory)
    path = Path(path)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        fail('independent review must be directly in retained private evidence')
    raw = _read_artifact(directory, {'path': str(path), 'sha256': review_sha})
    response = graph.strict_json(raw)
    with runtime.lease(directory):
        control_before = controller.control_snapshot(directory)
        selection = controller.next_work(directory, workstream='product', for_reservation=True)
        value = graph.build()
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            rows = _rows(db) or []
            row = next((item for item in rows if item['id'] == request_id), None)
            if (row is None or row['request_sha'] != request_sha or row['response'] is not None
                    or row != next(item for item in reversed(rows) if item['task'] == row['task'])):
                fail('feature request replaced or already answered')
            request = graph.strict_json(row['request'])
            if (selection.get('action') != 'PREPARE_FEATURE_REVIEW' or selection.get('node') != request['task']
                    or selection.get('integration_handoff') != request['integration_handoff']
                    or selection.get('prerequisites') != request['prerequisites']
                    or selection.get('source_binding') != request['source_binding']
                    or graph.digest(value) != request['graph_sha256']):
                fail('feature selection, owner, source or prerequisites changed')
            validate_response(response, request, request_sha)
            _current(request, value)
            process = _process(directory, request, request_sha, response)
            if (_read_artifact(directory, {'path': str(path), 'sha256': review_sha}) != raw
                    or _process(directory, request, request_sha, response) != process):
                fail('review evidence changed before recording feature review')
            _current(request, value)
            if runtime.binding(graph.build()) != request['source_binding']:
                fail('source changed before retaining independent feature review')
            if controller.control_snapshot(directory) != control_before:
                fail('control/review evidence changed before recording feature review')
            db.execute('UPDATE graph_feature_semantics SET response=?,response_sha=? WHERE id=? AND response IS NULL',
                       (raw.decode(), review_sha, request_id))
        result = observe(directory)
        selected = next(item for item in result['tasks'] if item['id'] == request['task'])
        return {**result, 'id': request['task'], 'state': selected['state']}
