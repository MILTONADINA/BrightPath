"""Pre-anchor canonical CENTRAL execution; never sweep or release authority.

INV-VERIFY-030/052: fixed battery, exact source/control/environment, immutable
owned evidence. Lifecycle owns process fencing; this producer owns its canonical
lock and complete command/artifact replay. No caller commands or PASS imports.
"""
from pathlib import Path
import os
import secrets
import shutil
import stat
import subprocess

from scripts.masterpiece import control_plane as c

KIND = 'CANONICAL_CENTRAL_V1'
EXCLUSIONS = ['blueprint-approval', 'anchor', 'sweep-qualification', 'production-release']
PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'


def _env():
    return {'PATH': PATH, 'HOME': str(Path.home()), 'CI': '1',
            'SEMGREP_REQUIRED': '1', 'PYTHONDONTWRITEBYTECODE': '1'}


def _file(path):
    with c.RetainedFileCapture(path, 'central bound file') as capture:
        result = {'sha256': capture.sha256, 'mode': stat.S_IMODE(capture.file_identity[2]),
                  'bytes': len(capture.bytes)}
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return result


def _read(path):
    with c.RetainedFileCapture(path, 'central bound bytes') as capture:
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return capture.bytes


def _json(path):
    return c.strict_json_loads(_read(path).decode('utf-8'))


def _environment():
    tools = {}
    for name in ('docker', 'node', 'env', 'bash'):
        found = shutil.which(name, path=PATH)
        if not found:
            raise c.ContractError('central executable missing: ' + name)
        path = Path(found).resolve(strict=True)
        tools[name] = {'path': str(path), **_file(path)}
    return {'tools': tools, 'env_sha256': c.sha256_value(_env())}


def inputs(root):
    root = c._require_repository_root(root)
    c.validate_canonical_state(root)
    paths = c.load_reachable(root / c.CANONICAL_REACHABLE_PATH)
    source = c.require_clean_snapshot(root, explicit_paths=paths)
    modes = {i['path']: stat.S_IMODE((root / i['path']).lstat().st_mode) for i in source['manifest']}
    controls = {name: _file(root / name) if (root / name).exists() else None
                for name in sorted(c.MUTABLE_CONTROL_OUTPUTS)}
    environment = _environment()
    if (c.require_clean_snapshot(root, explicit_paths=paths) != source
            or {name: _file(root / name) if (root / name).exists() else None
                for name in sorted(c.MUTABLE_CONTROL_OUTPUTS)} != controls
            or {i['path']: stat.S_IMODE((root / i['path']).lstat().st_mode)
                for i in source['manifest']} != modes or _environment() != environment):
        raise c.ContractError('central inputs changed during observation')
    return {'source': source, 'source_sha256': c.sha256_value({'source': source, 'modes': modes}),
            'source_modes': modes, 'state_sha256': controls['scripts/masterpiece/state.json']['sha256'],
            'controls': controls, 'environment': environment}


def _directory(root, directory):
    directory = c.require_real_directory(directory, 'central operation directory')
    if directory == root or root in directory.parents:
        raise c.ContractError('central evidence must be outside audited source')
    return directory


def _prefix(context, name, argv):
    return (f'{KIND} {context}\nROLE central:{name}\n'.encode()
            + b'COMMAND ' + c.canonical_bytes(argv) + b'\n')


def _context(intent):
    return c.sha256_value({k: v for k, v in intent.items() if k != 'context_sha256'})


def _run(root, directory, intent):
    from scripts.masterpiece import engineering_graph_runtime as runtime
    results = []
    for name, declared in c.MANDATORY_CENTRAL_COMMANDS:
        argv = list(declared)
        executable = intent['inputs']['environment']['tools'][argv[0]]['path']
        log = directory / ('central-' + name + '.log')
        with log.open('xb') as stream:
            stream.write(_prefix(intent['context_sha256'], name, argv)); stream.flush()
            result = subprocess.run([executable, *argv[1:]], cwd=root, env=_env(),
                stdout=stream, stderr=subprocess.STDOUT, check=False,
                pass_fds=runtime.INHERITED_LEASES)
        item = {'id': name, 'argv': argv, 'exit_code': result.returncode,
                'log': {'path': log.name, **_file(log)}}
        c.atomic_json_new(directory / ('central-' + name + '.result.json'), item)
        results.append(item)
        if result.returncode != 0:
            raise c.ContractError('central verification failed: ' + name)
    return results


def run(root, evidence_dir, lock_dir, *, source_sha256, state_sha256):
    root = c._require_repository_root(root)
    directory = _directory(root, evidence_dir)
    expected_lock = directory.parent / '.run-round.lock'
    if Path(lock_dir).resolve() != expected_lock.resolve():
        raise c.ContractError('central must use the canonical detector lock namespace')
    if any(directory.iterdir()):
        raise c.ContractError('central operation directory must be new; reconcile retained work')
    with c.ExclusiveLock(expected_lock) as lock:
        pre = inputs(root)
        if (pre['source_sha256'], pre['state_sha256']) != (source_sha256, state_sha256):
            raise c.ContractError('central preparation source/state changed')
        intent = {'kind': KIND, 'schema_version': 1, 'root': str(root), 'directory': str(directory),
                  'inputs': pre, 'nonce': secrets.token_hex(16), 'lock': lock,
                  'commands': [{'id': k, 'argv': list(v)} for k, v in c.MANDATORY_CENTRAL_COMMANDS]}
        intent['context_sha256'] = _context(intent)
        c.atomic_json_new(directory / 'intent.json', intent)
        try:
            results = _run(root, directory, intent)
            artifacts = []
            for index, name in enumerate(sorted(c.MANDATORY_ARTIFACT_PATHS)):
                source = root / name
                identity = _file(source)
                if not identity['bytes']:
                    raise c.ContractError('central required artifact is empty: ' + name)
                target = directory / f'artifact-{index:03d}.bin'
                c.atomic_bytes_new(target, _read(source))
                if _file(source) != identity or _file(target)['sha256'] != identity['sha256']:
                    raise c.ContractError('central artifact changed during retention')
                artifacts.append({'source_path': name, 'file': {'path': target.name, **_file(target)}})
            if inputs(root) != pre:
                raise c.ContractError('central source/control/environment changed during execution')
            receipt = {'kind': KIND, 'schema_version': 1, 'intent_sha256': c.sha256_file(directory / 'intent.json'),
                       'source': pre['source'], 'central': results, 'artifacts': artifacts,
                       'exclusions': EXCLUSIONS}
            c.atomic_json_new(directory / 'receipt.json', receipt,
                lambda staged: _fenced_validate(root, directory, _json(staged), require_current_source=True))
            return receipt
        except BaseException as error:
            # Retain non-success alongside any finished command logs/results.
            try:
                c.atomic_json_new(directory / 'failure.json',
                    {'kind': KIND, 'intent_sha256': c.sha256_file(directory / 'intent.json'),
                     'error_type': type(error).__name__, 'receipt_is_success': False})
            except BaseException as publication_error:
                if hasattr(error, 'add_note'):
                    error.add_note('Central failure record could not be published: ' + type(publication_error).__name__)
            raise


def _bound(directory, binding):
    c.require_exact_keys(binding, {'path', 'sha256', 'mode', 'bytes'}, 'central file binding')
    if (not c.is_sha256(binding['sha256']) or type(binding['mode']) is not int
            or not 0 <= binding['mode'] <= 0o7777 or type(binding['bytes']) is not int
            or binding['bytes'] <= 0):
        raise c.ContractError('invalid central artifact identity')
    name = c.safe_relative(binding['path'], 'central artifact path')
    if len(Path(name).parts) != 1 or _file(directory / name) != {k: binding[k] for k in ('sha256', 'mode', 'bytes')}:
        raise c.ContractError('central artifact binding differs')
    return directory / name


def _validate(root, directory, receipt, *, require_current_source):
    c.require_exact_keys(receipt, {'kind', 'schema_version', 'intent_sha256', 'source',
                                  'central', 'artifacts', 'exclusions'}, 'central receipt')
    if receipt['kind'] != KIND or type(receipt['schema_version']) is not int or receipt['schema_version'] != 1 or receipt['exclusions'] != EXCLUSIONS:
        raise c.ContractError('invalid central receipt kind or authority')
    intent = _json(directory / 'intent.json')
    c.require_exact_keys(intent, {'kind', 'schema_version', 'root', 'directory', 'inputs',
                                 'nonce', 'lock', 'commands', 'context_sha256'}, 'central intent')
    if (intent['kind'] != KIND or type(intent['schema_version']) is not int or intent['schema_version'] != 1
            or intent['root'] != str(root) or intent['directory'] != str(directory)
            or intent['context_sha256'] != _context(intent)
            or receipt['intent_sha256'] != c.sha256_file(directory / 'intent.json')
            or receipt['source'] != intent['inputs']['source']):
        raise c.ContractError('central intent/source identity differs')
    if not isinstance(intent['nonce'], str) or len(intent['nonce']) != 32 or any(ch not in '0123456789abcdef' for ch in intent['nonce']):
        raise c.ContractError('invalid central process nonce')
    c.require_exact_keys(intent['lock'], {'path', 'owner', 'token', 'acquired_exclusively'}, 'central lock')
    if intent['lock']['path'] != str(directory.parent / '.run-round.lock') or intent['lock']['acquired_exclusively'] is not True:
        raise c.ContractError('central evidence has no canonical exclusive lock')
    if (not isinstance(intent['lock']['owner'], str) or not intent['lock']['owner']
            or not isinstance(intent['lock']['token'], str) or len(intent['lock']['token']) != 32
            or any(ch not in '0123456789abcdef' for ch in intent['lock']['token'])):
        raise c.ContractError('central exclusive lock identity is invalid')
    expected = [{'id': k, 'argv': list(v)} for k, v in c.MANDATORY_CENTRAL_COMMANDS]
    if intent['commands'] != expected or not isinstance(receipt['central'], list) or len(receipt['central']) != len(expected):
        raise c.ContractError('central ordered battery is incomplete or changed')
    for declared, result in zip(expected, receipt['central']):
        c.require_exact_keys(result, {'id', 'argv', 'exit_code', 'log'}, 'central command')
        if (result['id'] != declared['id'] or result['argv'] != declared['argv']
                or type(result['exit_code']) is not int or result['exit_code'] != 0):
            raise c.ContractError('central command was not an exact successful execution')
        if result['log'].get('path') != 'central-' + result['id'] + '.log':
            raise c.ContractError('central command log role was substituted')
        log = _bound(directory, result['log'])
        if not _read(log).startswith(_prefix(intent['context_sha256'], result['id'], result['argv'])):
            raise c.ContractError('central log belongs to another execution')
        if _json(directory / ('central-' + result['id'] + '.result.json')) != result:
            raise c.ContractError('central command terminal differs')
    if not isinstance(receipt['artifacts'], list) or [a.get('source_path') for a in receipt['artifacts']] != sorted(c.MANDATORY_ARTIFACT_PATHS):
        raise c.ContractError('central required artifacts are missing or reordered')
    for index, artifact in enumerate(receipt['artifacts']):
        c.require_exact_keys(artifact, {'source_path', 'file'}, 'central artifact')
        if artifact['file'].get('path') != f'artifact-{index:03d}.bin':
            raise c.ContractError('central artifact role was substituted or aliased')
        _bound(directory, artifact['file'])
        if artifact['file']['bytes'] <= 0:
            raise c.ContractError('central artifact is empty')
    if (directory / 'failure.json').exists():
        raise c.ContractError('central operation retains a failure')
    if require_current_source and inputs(root) != intent['inputs']:
        raise c.ContractError('central receipt is stale for current source/control/environment')
    return receipt


def _fenced_validate(root, directory, receipt, *, require_current_source):
    with c.RetainedTreeCapture(directory, 'central retained operation') as capture:
        result = _validate(root, directory, receipt, require_current_source=require_current_source)
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return result


def validate(root, evidence_dir, *, receipt_sha256, require_current_source=True):
    root = c._require_repository_root(root)
    directory = _directory(root, evidence_dir)
    path = c.require_real_file(directory / 'receipt.json', 'central receipt')
    if not c.is_sha256(receipt_sha256) or c.sha256_file(path) != receipt_sha256:
        raise c.ContractError('central receipt digest changed')
    # Retained evidence must remain unchanged across the possibly lengthy current
    # source/toolchain replay; an earlier hash is not a terminal observation.
    with c.RetainedFileCapture(path, 'central receipt', receipt_sha256) as capture:
        result = _fenced_validate(root, directory, capture.json(), require_current_source=require_current_source)
        capture.assert_unchanged(allow_parent_metadata_changes=True)
        return result
