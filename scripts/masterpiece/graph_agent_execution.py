"""GE reservation byte transport; no scheduler, provider call or launch authority.

The bridge must authenticate consultation, independent reviews, exact owner
plan approval and actual GE process/receipt history separately. This module
prepares an independent source repository and returns unreviewed capsule bytes.
It never writes the reservation, runs GE, or reports task completion.
"""
import base64
import binascii
import copy
import fnmatch
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_reservations as reservations
from scripts.masterpiece import graph_workspace as workspace

TRANSPORT_PARENT = graph.ROOT.parent / (graph.ROOT.name + '-runtime') / 'ge-transports'
MAX_FILES, MAX_BYTES, MAX_FILE = 20000, 256 * 1024 * 1024, 16 * 1024 * 1024
CONTROL_PATHS = ('.graph/project.json', '.graph/security-baseline.json')
EXCLUDED = ('.env*', '*.pem', '*.key', '*.p12', '*.pfx', '*.jks', '*.keystore',
            '*.mobileprovision', '*.sqlite', '*.sqlite3', '*.db', 'credentials*',
            'secrets*', '.sentryclirc', 'google-services.json', 'googleservice-info.plist')
REVIEW_FIELDS = ('export_review_request_sha256', 'export_review_response_sha256',
                 'export_review_record_sha256', 'launch_review_request_sha256',
                 'launch_review_response_sha256', 'launch_review_record_sha256')


def fail(message):
    raise graph.GraphError(message)


def digest(value):
    return graph.digest(value)


def sha(value):
    if not isinstance(value, str) or not re.fullmatch('[0-9a-f]{64}', value):
        fail('exact SHA-256 required')
    return value


def paths(values):
    if (not isinstance(values, list) or not values or values != sorted(set(values))
            or any(not isinstance(v, str) for v in values)):
        fail('nonempty sorted exact path list required')
    for value in values:
        _source_path(value)
    return values


def _source_path(value):
    from scripts.masterpiece.graph_feature_semantics import source_path
    source_path(value)


def _source_target(root, relative):
    """Source copying admits exact dot/extensionless files, never broader writes."""
    _source_path(relative)
    root = Path(root)
    if not root.is_absolute() or root != root.resolve(strict=True):
        fail('transport source root must be normalized without symlink ancestors')
    parent = root
    for part in Path(relative).parts:
        if parent.exists():
            aliases = [entry.name for entry in parent.iterdir()
                       if workspace.normalized(entry.name) == workspace.normalized(part)]
            if aliases and aliases != [part]:
                fail('case/Unicode alias in transport source path')
        parent = parent / part
        if parent.is_symlink():
            fail('symlink in transport source path')
    if parent.exists() and (not parent.is_file() or parent.stat().st_nlink != 1):
        fail('transport source is not a distinct regular file')
    return parent


def excluded(path, policy_patterns):
    parts = [workspace.normalized(p) for p in Path(path).parts]
    if any(p in {'.git', '.graph', '.agents', 'node_modules', '__pycache__'} for p in parts):
        return True
    if any(fnmatch.fnmatchcase(part, pattern) for part in parts for pattern in EXCLUDED):
        return True
    if any(p in {'graph-evidence', 'campaign'} for p in parts):
        return True
    if path in {'scripts/masterpiece/state.json', 'scripts/masterpiece/state.json.bak'}:
        return True
    candidate = workspace.normalized(path)
    return any(fnmatch.fnmatchcase(candidate, workspace.normalized(p)) if '/' in p
               else any(fnmatch.fnmatchcase(part, workspace.normalized(p)) for part in parts)
               for p in policy_patterns)


def _regular(root, relative, expected=None, *, algorithm='sha1'):
    target = _source_target(root, relative)
    if expected is not None:
        algorithm = 'sha256' if len(expected.get('git_blob', '')) == 64 else 'sha1'
    before = workspace.identity(target, algorithm)
    if (before is None or before.get('kind') != 'file' or before['size'] > MAX_FILE
            or before['mode'] not in {0o644, 0o755} or target.lstat().st_nlink != 1):
        fail('transport source must be one bounded regular 0644/0755 file')
    if expected is not None and before != expected:
        fail('transport source differs from its captured identity')
    with os.fdopen(os.open(target, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        raw = stream.read(MAX_FILE + 1)
    if (len(raw) != before['size'] or hashlib.sha256(raw).hexdigest() != before['sha256']
            or workspace.identity(target, algorithm) != before):
        fail('transport source changed while reading')
    return raw, before


def _accepted(directory, owner, reservation_id, request_sha):
    handoffs.owner_name(owner)
    directory = runtime.safe_directory(directory)
    row = reservations.get(directory, reservation_id, request_sha, owner)
    if row['state'] != 'ACTIVE':
        fail('transport requires independently accepted active reservation')
    request = row['request_value']
    reservations.process_proof(directory, request, request_sha, row['response']['response'])
    worker = reservations.worker_state(directory, row)
    if worker['state'] != 'NOT_STARTED':
        fail('transport preparation requires untouched reserved workspace')
    baseline = reservations.current(directory, request, unchanged_workspace=True)
    with runtime.connect(directory) as db:
        if next(r for r in reservations.rows(db) if r['id'] == reservation_id) != row:
            fail('reservation changed during transport observation')
    return row, baseline


def _claim(row, baseline):
    request = row['request_value']
    return {'reservation_id': row['id'], 'request_sha256': row['request_sha'],
            'owner': request['owner'], 'review_sha256': row['response']['response_sha256'],
            'review_process_sha256': row['response']['response']['review_process']['sha256'],
            'event_head_sha256': row['head_sha'], 'selection': copy.deepcopy(request['selection']),
            'canonical_snapshot_sha256': digest(request['canonical_baseline']),
            'reserved_workspace_snapshot_sha256': digest(baseline)}


def capture_projection(directory, owner, reservation_id, request_sha, write_paths,
                       source_paths, verification_inputs):
    """Capture requested source closure; independent closure review is still required."""
    paths(write_paths); paths(source_paths); paths(verification_inputs)
    row, baseline = _accepted(directory, owner, reservation_id, request_sha)
    request = row['request_value']
    if not set(write_paths) <= set(request['write_paths']):
        fail('GE write subset exceeds actual primary declaration')
    required = set(request['selection']['inputs']['input_paths']) | set(write_paths) | set(verification_inputs)
    if not required <= set(source_paths):
        fail('projection omits a required declared or verification input')
    if len(source_paths) > MAX_FILES:
        fail('transport source inventory exceeds bound')
    config_raw, _ = _regular(graph.ROOT, CONTROL_PATHS[0])
    config = graph.strict_json(config_raw)
    policy = config.get('policy', {}) if isinstance(config, dict) else {}
    patterns = policy.get('excludedPaths')
    if not isinstance(patterns, list) or any(not isinstance(p, str) for p in patterns):
        fail('reviewed project exclusion vocabulary required')
    root = Path(baseline['root'])
    files, absent, total = {}, [], 0
    for path in source_paths:
        if excluded(path, patterns):
            fail('requested source intersects secret/private/excluded boundary')
        identity = baseline['files'].get(path)
        if identity is None:
            if path not in write_paths:
                fail('required source/verification input is absent')
            absent.append(path)
            continue
        _, actual = _regular(root, path, identity)
        total += actual['size']
        if total > MAX_BYTES:
            fail('transport source bytes exceed bound')
        files[path] = actual
    omitted = {p: {'identity': v, 'reason': 'outside-reviewed-source-projection'}
               for p, v in baseline['files'].items() if p not in source_paths}
    result = {'kind': 'GE_SOURCE_PROJECTION_REQUEST_V1', 'claim': _claim(row, baseline),
              'write_paths': write_paths, 'source_paths': source_paths,
              'verification_inputs': verification_inputs, 'files': files,
              'absent': absent, 'omitted': omitted, 'total_bytes': total,
              'project_template_sha256': hashlib.sha256(config_raw).hexdigest(),
              'verification_closure_review_required': True,
              'implementation_authority': False, 'completion_authority': False}
    current, final = _accepted(directory, owner, reservation_id, request_sha)
    if _claim(current, final) != result['claim']:
        fail('reservation/source changed during projection capture')
    return result


def replay_projection(directory, owner, projection):
    if not isinstance(projection, dict) or projection.get('kind') != 'GE_SOURCE_PROJECTION_REQUEST_V1':
        fail('source projection request required')
    claim = projection['claim']
    actual = capture_projection(directory, owner, claim['reservation_id'], claim['request_sha256'],
                                projection['write_paths'], projection['source_paths'], projection['verification_inputs'])
    if actual != projection:
        fail('source projection is stale or altered')
    return actual


def _private_parent(path):
    if not path.is_absolute() or path != path.resolve(strict=True):
        fail('private transport parent must be absolute and have no symlink ancestors')
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        fail('private owned transport parent required')


def _git(root, *argv):
    environment = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C', 'GIT_CONFIG_NOSYSTEM': '1',
                   'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_AUTHOR_NAME': 'BrightPath source projection',
                   'GIT_AUTHOR_EMAIL': 'projection@example.invalid',
                   'GIT_COMMITTER_NAME': 'BrightPath source projection',
                   'GIT_COMMITTER_EMAIL': 'projection@example.invalid'}
    result = subprocess.run(['/usr/bin/git', '-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false',
                             '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false',
                             '-c', 'commit.gpgSign=false', '-c', 'core.excludesFile=/dev/null',
                             '-C', str(root), *argv], env=environment, capture_output=True, timeout=None)
    if result.returncode:
        fail('synthetic Git projection operation refused: ' + argv[0])
    return result.stdout


def _git_isolation(seed, snapshot, worktree=None, run_id=None):
    common = Path(snapshot['git']['common_dir'])
    if common != seed / '.git' or common.is_symlink():
        fail('synthetic seed must own its private Git administration')
    for relative in ('objects/info/alternates', 'objects/info/http-alternates'):
        target = common / relative
        if target.exists() or target.is_symlink():
            fail('transport Git object alternates are prohibited')
    if _git(seed, 'remote'):
        fail('transport Git remotes are prohibited')
    if (common / 'hooks').exists() and list((common / 'hooks').iterdir()):
        fail('transport Git hooks are prohibited')
    expected = {(str(seed), snapshot['git']['head'], 'refs/heads/transport')}
    refs = {'refs/heads/transport ' + snapshot['git']['head']}
    if worktree is not None:
        expected.add((str(worktree), snapshot['git']['head'], 'refs/heads/graph/' + run_id))
        refs.add('refs/heads/graph/' + run_id + ' ' + snapshot['git']['head'])
    raw = _git(seed, 'worktree', 'list', '--porcelain', '-z').decode()
    records, record = [], {}
    for field in raw.split('\0'):
        if not field:
            if record:
                records.append(record); record = {}
            continue
        name, separator, value = field.partition(' ')
        if not separator or name not in {'worktree', 'HEAD', 'branch'} or name in record:
            fail('unexpected synthetic worktree metadata')
        record[name] = value
    if record:
        records.append(record)
    if (any(set(r) != {'worktree', 'HEAD', 'branch'} for r in records)
            or len(records) != len(expected)
            or {(r['worktree'], r['HEAD'], r['branch']) for r in records} != expected
            or set(_git(seed, 'for-each-ref', '--format=%(refname) %(objectname)').decode().splitlines()) != refs):
        fail('unexpected transport worktree or ref')
    for root in (seed,) if worktree is None else (seed, worktree):
        if any(entry[:1] != b'H' for entry in _git(root, 'ls-files', '-v', '-z').split(b'\0') if entry):
            fail('hidden or nonordinary transport index entries')


def _write(root, relative, raw, mode):
    _source_path(relative)
    path = root / relative
    _source_target(root, relative)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    _source_target(root, relative)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    with os.fdopen(fd, 'wb') as stream:
        os.fchmod(stream.fileno(), mode)
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())


def task_project_binding(template_raw, variant, projection):
    """Retain original template bytes and the exact closed semantic variant."""
    if not isinstance(template_raw, bytes) or not 0 < len(template_raw) <= MAX_FILE:
        fail('bounded task project template bytes required')
    result = {'kind': 'GE_TASK_PROJECT_BINDING_V1', 'variant': copy.deepcopy(variant),
              'variant_sha256': digest(variant),
              'project_template_base64': base64.b64encode(template_raw).decode('ascii'),
              'project_template_sha256': hashlib.sha256(template_raw).hexdigest()}
    task_project_config(result, projection)
    return result


def task_project_config(binding, projection):
    """Re-derive from retained bytes only; no current repository/config lookup."""
    fields = {'kind', 'variant', 'variant_sha256', 'project_template_base64', 'project_template_sha256'}
    if (not isinstance(binding, dict) or set(binding) != fields
            or binding.get('kind') != 'GE_TASK_PROJECT_BINDING_V1'
            or not isinstance(projection, dict)
            or projection.get('kind') != 'GE_SOURCE_PROJECTION_REQUEST_V1'):
        fail('closed task project binding and source projection required')
    sha(binding['variant_sha256']); sha(binding['project_template_sha256'])
    if digest(binding['variant']) != binding['variant_sha256']:
        fail('task project variant digest changed')
    encoded = binding['project_template_base64']
    if not isinstance(encoded, str) or len(encoded) > 4 * ((MAX_FILE + 2) // 3):
        fail('bounded canonical task project base64 required')
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        fail('canonical task project base64 required')
    if (not raw or len(raw) > MAX_FILE or base64.b64encode(raw).decode('ascii') != encoded
            or hashlib.sha256(raw).hexdigest() != binding['project_template_sha256']
            or binding['project_template_sha256'] != projection.get('project_template_sha256')):
        fail('task project original template bytes or projection binding changed')
    from scripts.masterpiece import graph_ge_bridge as bridge
    base = bridge._checked_config(graph.strict_json(raw))
    # This shared pure consumer derivation owns tester/check validation. It never
    # reads a newer canonical template when authenticating historical V2 proof.
    return bridge._task_project_config(copy.deepcopy(base), copy.deepcopy(binding['variant']),
                                       copy.deepcopy(projection))


def task_project_seed_config(seed):
    """Authenticate a V2 seed's exact effective project bytes without reading it."""
    fields = {'kind', 'dispatch_uuid', 'projection', 'projection_sha256', 'root', 'project_id',
              'snapshot', 'inventory', 'controls', 'policy_sha256', 'implementation_authority',
              'completion_authority', 'task_project'}
    if (not isinstance(seed, dict) or set(seed) != fields or seed.get('kind') != 'GE_SOURCE_SEED_V2'
            or seed['implementation_authority'] is not False or seed['completion_authority'] is not False):
        fail('versioned closed task project source seed required')
    if seed['projection_sha256'] != digest(seed['projection']):
        fail('seed projection binding changed')
    try:
        dispatch = seed['dispatch_uuid']
        valid = str(uuid.UUID(dispatch)) == dispatch
    except (KeyError, ValueError, TypeError, AttributeError):
        valid = False
    if not valid or seed.get('project_id') != 'bp-' + dispatch:
        fail('seed dispatch/project identity changed')
    config = task_project_config(seed.get('task_project'), seed.get('projection'))
    config['projectId'] = seed['project_id']
    raw = (json.dumps(config, sort_keys=True, indent=2) + '\n').encode()
    algorithm = seed.get('snapshot', {}).get('git', {}).get('object_format')
    if algorithm not in {'sha1', 'sha256'}:
        fail('unsupported task project Git object format')
    identity = workspace.after_identity(raw, None, algorithm, generated=True)
    if (seed.get('controls', {}).get(CONTROL_PATHS[0]) != identity['sha256']
            or seed.get('policy_sha256') != digest(config['policy'])
            or seed.get('inventory', {}).get(CONTROL_PATHS[0]) != identity
            or seed.get('snapshot', {}).get('files', {}).get(CONTROL_PATHS[0]) != identity):
        fail('derived task project differs from retained seed controls')
    return config


def create_seed(directory, owner, projection, dispatch_id, *, task_project=None):
    """Create source-only synthetic repository; never open GE or copy source Git."""
    if not isinstance(dispatch_id, str) or str(uuid.UUID(dispatch_id)) != dispatch_id:
        fail('fresh retained dispatch UUID required')
    replay_projection(directory, owner, projection)
    parent = TRANSPORT_PARENT
    _private_parent(parent)
    claim = projection['claim']
    row, baseline = _accepted(directory, owner, claim['reservation_id'], claim['request_sha256'])
    forbidden = [str(graph.ROOT), str(directory), baseline['root'],
                 baseline['git']['git_dir'], baseline['git']['common_dir'],
                 row['request_value']['canonical_baseline']['git']['git_dir'],
                 row['request_value']['canonical_baseline']['git']['common_dir']]
    if any(reservations.overlap(str(parent), path) for path in forbidden):
        fail('transport parent overlaps source/reservation/evidence/Git controls')
    config_raw, _ = _regular(graph.ROOT, CONTROL_PATHS[0])
    if hashlib.sha256(config_raw).hexdigest() != projection['project_template_sha256']:
        fail('project template changed after source capture')
    from scripts.masterpiece import graph_ge_bridge as bridge
    config = (copy.deepcopy(bridge._checked_config(graph.strict_json(config_raw))) if task_project is None
              else task_project_config(task_project, projection))
    if (config['policy'].get('publication') != 'none'
            or config['policy'].get('requirePlanApproval') is not True
            or config['policy'].get('requireInstalledWorkerIdentity') is not True):
        fail('reviewed candidate-only approval and installed identity policy required')
    home = parent / dispatch_id
    home.mkdir(mode=0o700)  # Existing or interrupted generations are never reused.
    seed = home / 'seed'; seed.mkdir(mode=0o700)
    for relative, identity in projection['files'].items():
        raw, _ = _regular(Path(baseline['root']), relative, identity)
        _write(seed, relative, raw, identity['mode'])
    config['projectId'] = 'bp-' + dispatch_id
    controls = {CONTROL_PATHS[0]: (json.dumps(config, sort_keys=True, indent=2) + '\n').encode()}
    controls[CONTROL_PATHS[1]], _ = _regular(graph.ROOT, CONTROL_PATHS[1])
    for relative, raw in controls.items():
        _write(seed, relative, raw, 0o644)
    algorithm = baseline['git']['object_format']
    if algorithm not in {'sha1', 'sha256'}:
        fail('unsupported synthetic Git object format')
    _git(seed, 'init', '-q', '--template=', '--initial-branch=transport', '--object-format=' + algorithm)
    names = sorted([*projection['files'], *controls])
    for offset in range(0, len(names), 200):
        _git(seed, 'add', '-f', '--', *names[offset:offset + 200])
    # Attributes/filters must not transform the source bytes in the new index.
    for name in names:
        if _git(seed, 'show', ':' + name) != (seed / name).read_bytes():
            fail('synthetic index differs from exact captured source bytes')
    _git(seed, 'commit', '-q', '-m', 'BrightPath isolated source projection; no canonical history')
    replay_projection(directory, owner, projection)
    snapshot = workspace.snapshot(seed)
    _git_isolation(seed, snapshot)
    inventory = file_inventory(seed, algorithm)
    if set(inventory) != set(names):
        fail('unexpected source in synthetic projection')
    for name, identity in projection['files'].items():
        if inventory[name] != identity:
            fail('synthetic source differs from captured projection')
    result = {'kind': 'GE_SOURCE_SEED_V1' if task_project is None else 'GE_SOURCE_SEED_V2', 'dispatch_uuid': dispatch_id,
            'projection': projection, 'projection_sha256': digest(projection),
            'root': str(seed), 'project_id': config['projectId'], 'snapshot': snapshot,
            'inventory': inventory, 'controls': {p: hashlib.sha256(v).hexdigest() for p, v in controls.items()},
            'policy_sha256': digest(config['policy']),
            'implementation_authority': False, 'completion_authority': False}
    if task_project is not None:
        result['task_project'] = copy.deepcopy(task_project)
        task_project_seed_config(result)
    return result


def file_inventory(root, algorithm='sha1'):
    """All regular files including ignored files; .git is inspected separately."""
    result, total = {}, 0
    def visit(directory):
        nonlocal total
        for path in sorted(directory.iterdir()):
            relative = path.relative_to(root).as_posix()
            if relative == '.git':
                continue
            info = path.lstat()
            if stat.S_ISDIR(info.st_mode):
                visit(path)
            else:
                _, identity = _regular(root, relative, algorithm=algorithm)
                result[relative] = identity
                total += identity['size']
                if len(result) > MAX_FILES or total > MAX_BYTES:
                    fail('transport filesystem inventory exceeds bound')
    visit(root)
    return result


def source_subject(seed, generation, pins):
    """Build the immutable pre-review subject; supplied runtime pins need bridge replay."""
    fields = {'runtime_identity_sha256', 'launcher_sha256', 'ge_data_root', 'providers_sha256',
              'decision_profile_sha256', 'verification_selection_sha256', 'worker_brief_sha256'}
    if not isinstance(pins, dict) or set(pins) != fields or type(generation) is not int or generation < 1:
        fail('closed runtime pins and positive dispatch generation required')
    for key, value in pins.items():
        if key != 'ge_data_root':
            sha(value)
    data = Path(pins['ge_data_root'])
    if not data.is_absolute() or '..' in data.parts or str(data) != pins['ge_data_root']:
        fail('normalized private GE data root required')
    if seed.get('kind') not in {'GE_SOURCE_SEED_V1', 'GE_SOURCE_SEED_V2'}:
        fail('versioned source seed required')
    extra = {}
    if seed['kind'] == 'GE_SOURCE_SEED_V2':
        task_project_seed_config(seed)
        extra = {'task_project_sha256': digest(seed['task_project']),
                 'project_template_sha256': seed['task_project']['project_template_sha256']}
    elif 'task_project' in seed:
        fail('legacy seed cannot carry task project binding')
    claim = seed['projection']['claim']; selected = claim['selection']
    return {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V2' if extra else 'GE_RESERVATION_SOURCE_SUBJECT_V1',
            'dispatch_id': claim['reservation_id'] + '/' + claim['request_sha256'] + '/' + seed['dispatch_uuid'],
            'generation': generation,
            'reservation': {'id': claim['reservation_id'], 'request_sha256': claim['request_sha256'],
                'review_sha256': claim['review_sha256'], 'review_process_sha256': claim['review_process_sha256'],
                'event_head_sha256': claim['event_head_sha256'], 'owner': claim['owner'],
                'workstream': selected['workstream']},
            'selection': {'task': selected['node'], 'graph_sha256': selected['graph_sha256'],
                'source_binding': selected['source_binding'], 'declaration_sha256': digest(selected['inputs']),
                'prerequisites_sha256': digest(selected['prerequisites']),
                'feature_reference_sha256': None if selected['feature_reference'] is None else digest(selected['feature_reference']),
                'integration_handoff': copy.deepcopy(selected['integration_handoff'])},
            'canonical_snapshot_sha256': claim['canonical_snapshot_sha256'],
            'reserved_workspace_snapshot_sha256': claim['reserved_workspace_snapshot_sha256'],
            'projection_manifest_sha256': seed['projection_sha256'],
            'seed_snapshot_sha256': digest(seed['snapshot']), 'seed_commit': seed['snapshot']['git']['head'],
            'seed_root': seed['root'], 'ge_project_id': seed['project_id'],
            'config_sha256': seed['controls'][CONTROL_PATHS[0]], 'policy_sha256': seed['policy_sha256'],
            'paths': seed['projection']['write_paths'], **extra, **copy.deepcopy(pins)}


def reviewed_envelope(subject, export_review, launch_review):
    """Pure acyclic shape, not authentication or permission to call a provider."""
    if (not isinstance(subject, dict) or subject.get('kind') not in {'GE_RESERVATION_SOURCE_SUBJECT_V1', 'GE_RESERVATION_SOURCE_SUBJECT_V2'}
            or any(key in subject for key in (*REVIEW_FIELDS, 'reviewed_dispatch_sha256'))):
        fail('pre-review subject must not contain review result pins')
    extra = {'task_project_sha256', 'project_template_sha256'}
    if subject['kind'] == 'GE_RESERVATION_SOURCE_SUBJECT_V2':
        if not extra <= set(subject):
            fail('V2 subject requires task project and template pins')
        for field in extra:
            sha(subject[field])
    elif extra & set(subject):
        fail('legacy subject cannot carry task project pins')
    reference = digest(subject)
    for review in (export_review, launch_review):
        if (not isinstance(review, dict) or set(review) != {'subject_sha256', 'request_sha256', 'response_sha256', 'record_sha256'}
                or review['subject_sha256'] != reference):
            fail('review reference must name the exact pre-review subject')
        for value in review.values():
            sha(value)
    return {'kind': ('GE_RESERVATION_REVIEWED_DISPATCH_V2' if subject['kind'] == 'GE_RESERVATION_SOURCE_SUBJECT_V2'
                     else 'GE_RESERVATION_REVIEWED_DISPATCH_V1'), 'source_subject_sha256': reference,
            **{'export_review_' + k: v for k, v in export_review.items() if k != 'subject_sha256'},
            **{'launch_review_' + k: v for k, v in launch_review.items() if k != 'subject_sha256'},
            'implementation_authority': False, 'completion_authority': False}


def capture_capsule(directory, owner, seed, run_workspace, run_id):
    """Read candidate bytes only; caller still needs actual GE receipt/reviews.

    This never labels the bytes a successful GE run or materializes them.
    The bridge supplies an authenticated expected run location/ID separately.
    """
    fields = {'kind', 'dispatch_uuid', 'projection', 'projection_sha256', 'root', 'project_id',
              'snapshot', 'inventory', 'controls', 'policy_sha256', 'implementation_authority', 'completion_authority'}
    if isinstance(seed, dict) and seed.get('kind') == 'GE_SOURCE_SEED_V2':
        fields.add('task_project')
    if (not isinstance(seed, dict) or set(seed) != fields
            or seed.get('kind') not in {'GE_SOURCE_SEED_V1', 'GE_SOURCE_SEED_V2'}
            or seed['implementation_authority'] is not False or seed['completion_authority'] is not False):
        fail('closed source seed required')
    if seed['kind'] == 'GE_SOURCE_SEED_V2':
        task_project_seed_config(seed)
    try:
        valid_uuid = str(uuid.UUID(seed['dispatch_uuid'])) == seed['dispatch_uuid']
    except (ValueError, TypeError, AttributeError):
        valid_uuid = False
    if not valid_uuid or seed['project_id'] != 'bp-' + seed['dispatch_uuid']:
        fail('seed dispatch/project identity changed')
    projection = seed['projection']
    if seed['projection_sha256'] != digest(projection):
        fail('seed projection binding changed')
    replay_projection(directory, owner, projection)
    root = Path(seed['root']); actual = Path(run_workspace)
    if root != TRANSPORT_PARENT / seed['dispatch_uuid'] / 'seed' or root != root.resolve(strict=True):
        fail('seed root is not its retained private generation')
    if (not re.fullmatch('[A-Za-z0-9_-]{8,80}', run_id)
            or actual != actual.resolve(strict=True) or not actual.is_absolute()
            or reservations.overlap(str(root), str(actual))):
        fail('distinct normalized GE worktree location required')
    before = workspace.snapshot(root)
    expected = seed['snapshot']
    # Worktree creation may add Git admin directories, not mutate these controls.
    algorithm = expected['git']['object_format']
    if before != expected or file_inventory(root, algorithm) != seed['inventory']:
        fail('source seed controls or bytes changed after preparation')
    candidate = workspace.snapshot(actual)
    if (candidate['git']['common_dir'] != expected['git']['common_dir']
            or candidate['git']['head'] != expected['git']['head']
            or candidate['git']['branch'] != 'graph/' + run_id
            or candidate['git']['stage_sha256'] != expected['git']['stage_sha256']
            or candidate['git']['config_sha256'] != expected['git']['config_sha256']
            or candidate['ignore_inputs'] != expected['ignore_inputs']):
        fail('GE worktree changed seed branch/base/index/config/ignore controls')
    _git_isolation(root, expected, actual, run_id)
    inventory = file_inventory(actual, algorithm)
    changed = sorted(p for p in set(seed['inventory']) | set(inventory)
                     if seed['inventory'].get(p) != inventory.get(p))
    if not changed or not set(changed) <= set(projection['write_paths']):
        fail('candidate has no exact delta or changed source outside reviewed scope')
    changes = {}
    for path in changed:
        if workspace.protected(path):
            fail('candidate touches protected workspace control')
        identity = inventory.get(path)
        previous = seed['inventory'].get(path)
        if identity is not None:
            if identity['mode'] != (previous['mode'] if previous else 0o644):
                fail('candidate changed file mode')
            changes[path] = _regular(actual, path, identity)[0]
        else:
            changes[path] = None
    claim = projection['claim']
    row, baseline = _accepted(directory, owner, claim['reservation_id'], claim['request_sha256'])
    if _claim(row, baseline) != claim:
        fail('candidate reservation/source changed')
    capsule = workspace.propose(baseline, projection['write_paths'], changes)
    reservations.validate_capsule(capsule, row['request_value'])
    if workspace.snapshot(root) != expected:
        fail('source seed changed during terminal capture')
    _git_isolation(root, expected, actual, run_id)
    if workspace.snapshot(actual) != candidate or file_inventory(actual, algorithm) != inventory:
        fail('candidate changed during byte capture')
    # All external worktree/seed reads precede the final current-source replay.
    replay_projection(directory, owner, projection)
    return {'kind': 'GE_RESERVATION_UNREVIEWED_BYTES_V1', 'projection_sha256': digest(projection),
            'seed_sha256': digest(seed), 'run_id': run_id, 'workspace': str(actual),
            'workspace_sha256': digest(candidate), 'capsule': capsule,
            'ge_receipt_authenticated': False, 'independent_capsule_review_required': True,
            'implementation_authority': False, 'completion_authority': False}
