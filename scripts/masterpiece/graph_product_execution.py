"""Fixed product adapters inside the canonical single-writer executor.

This is local acceptance evidence, never semantic approval, a sweep or release.
No caller command, environment, availability set or receipt import is accepted.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import shlex
import subprocess
import sys
import uuid
import base64
from dataclasses import dataclass
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_product_tasks as products

from scripts.masterpiece.graph_execution import PRODUCT_CHECK as CHECK
RECIPE = 'CANONICAL-BACKEND-V1'
TIMEOUT = None  # Wait for completion/error/cancellation; injected test faults may override.
EXCLUSIONS = ['blueprint-approval', 'implementation-permission', 'sweep-qualification',
              'production-release', 'authenticated-reviewer-identity']
ENV = {'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
       'PYTHONDONTWRITEBYTECODE': '1'}
BUILD_MANIFEST_JS = """const fs=require('node:fs'),c=require('node:crypto');
const sha=p=>c.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const files=[];function walk(p){for(const n of fs.readdirSync(p).sort()){
 const f=p+'/'+n,s=fs.lstatSync(f);if(s.isDirectory())walk(f);else if(s.isFile())
 files.push({path:f,sha256:sha(f),mode:s.mode&511});else throw Error('unsafe build artifact');}}
walk('dist');fs.writeFileSync('/evidence/build.json',JSON.stringify({kind:'BACKEND_BUILD_V1',files,
openapi_sha256:sha('openapi.json')}));"""


def backend_recipe(node):
    if not products.is_development_task(node):
        raise graph.GraphError('fixed product runner requires an actual typed development task')
    p = node['payload']
    if p['verification_recipe'] != RECIPE:
        raise graph.GraphError('unregistered product recipe')
    unsupported = [path for path in p['write_paths'] if not path.startswith('backend/src/')]
    if unsupported:
        raise graph.GraphError('CANONICAL-BACKEND-V1 covers backend/src only; missing fixed surface/build/device/migration evidence: '
                               + ', '.join(unsupported))
    # Exact case identity is a source-bound AC verification anchor, not shell.
    cases, pairs = {}, set()
    for item in p['ac_map']:
        match = re.fullmatch(r'JEST-CASE (backend/src/[A-Za-z0-9_./-]+\.spec\.ts)::([^\r\n]+)',
                             item['verification']['anchor'])
        if not match or '..' in match[1].split('/'):
            raise graph.GraphError('backend AC requires source-bound JEST-CASE file::fullName anchor')
        add_case(cases, pairs, item, match[1] + '::' + match[2], 'nonempty unique per-AC executed case contract required')
    if not cases:
        raise graph.GraphError('nonempty unique per-AC executed case contract required')
    return cases


def add_case(cases, pairs, item, case, refusal):
    """One criterion per AC; a shared AC keeps every (requirement, AC) pair's case."""
    pair = (item.get('requirement_id'), item['acceptance_id'])
    if pair in pairs:
        raise graph.GraphError(refusal)
    pairs.add(pair)
    entry = cases.setdefault(item['acceptance_id'], [])
    if case not in entry:
        entry.append(case)


def plan(request):
    from scripts.masterpiece import graph_execution as execution
    return execution.check_plan(request)


def environment():
    tools = {}
    for name in ('node', 'docker'):
        found = shutil.which(name, path=ENV['PATH'])
        if found is None:
            raise graph.GraphError('missing fixed product executable: ' + name)
        path = Path(found).resolve(strict=True)
        from scripts.masterpiece import graph_workspace as workspace
        tools[name] = {'path': str(path), 'identity': workspace.identity(path)}
    docker = tools['docker']['path']
    info = subprocess.run([docker, 'info', '--format', '{{json .}}'], env=ENV, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=None, check=False)
    image = subprocess.run([docker, 'image', 'inspect', 'node:24', '--format', '{{.Id}}'], env=ENV,
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=None, check=False)
    if info.returncode != 0 or image.returncode != 0 or re.fullmatch(rb'sha256:[0-9a-f]{64}\s*', image.stdout) is None:
        raise graph.GraphError('Docker preflight/current node:24 image identity unavailable')
    server = graph.strict_json(info.stdout)
    keys = ('ServerVersion', 'OSType', 'Architecture', 'ID')
    if any(not isinstance(server.get(k), str) or not server[k] for k in keys):
        raise graph.GraphError('Docker environment identity incomplete')
    return {'tools': tools, 'environment': ENV, 'platform': sys.platform,
            'docker_server': {k: server[k] for k in keys}, 'node_image': image.stdout.decode().strip()}


def run_command(argv, root, env, log):
    """Only callers in fixed_worker build argv. No shell input from a task."""
    log.write(('EXEC ' + json.dumps(argv) + '\n').encode())
    log.flush()
    result = subprocess.run(argv, cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT,
                            pass_fds=runtime.INHERITED_LEASES, check=False)
    if result.returncode != 0:
        raise graph.GraphError('fixed product command failed with exit ' + str(result.returncode))
    return {'argv': argv, 'exit_code': result.returncode}


def commands(root, run, captured_environment):
    node = captured_environment['tools']['node']['path']
    docker = captured_environment['tools']['docker']['path']
    runner = str(root / 'scripts/canonical-backend-verification.mjs')
    receipt = str(run / 'backend.json')
    # Read-only source copy prevents generation/build products from changing the
    # exact checkout. Both OpenAPI bytes and build artifact contract are checked.
    script = "set -euo pipefail\ntar --exclude='./.env*' --exclude=./node_modules --exclude=./dist --exclude=./coverage -C /source -cf - . | tar -C /app -xf -\nnpm ci --workspaces=false --include-workspace-root=false\nnpx prisma generate\nnpm run build\nnpm run swagger:export\ncmp openapi.json /source/openapi.json\nnode node_modules/jest/bin/jest.js --runInBand --json --outputFile=/evidence/cases.json --testPathIgnorePatterns='\\.integration\\.spec\\.ts$'"
    script += '\nnode -e ' + shlex.quote(BUILD_MANIFEST_JS)
    return [[docker, 'info'], [node, runner, 'run', '--receipt', receipt],
        [docker, 'run', '--rm', '--mount', f'type=bind,src={root / "backend"},dst=/source,readonly',
         '--mount', 'type=volume,dst=/app', '--mount', f'type=bind,src={run / "empty.env"},dst=/app/.env,readonly',
         '--mount', 'type=volume,dst=/app/node_modules', '--mount', f'type=bind,src={run},dst=/evidence',
         '--workdir', '/app', 'node:24', 'env', '-i', 'HOME=/root',
         'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
         'NODE_OPTIONS=--max-old-space-size=8192', 'bash', '-c', script],
        [node, runner, 'check', '--receipt', receipt]]


def fixed_worker(root, run, captured_environment, node=None):
    """Canonical runner/check plus isolated exact-case and build evidence.

    The literal supplementary command installs from the backend lock, generates
    Prisma, builds (including artifact verifier), and emits full Jest JSON. It
    cannot weaken or replace canonical coverage verification.
    """
    if node is not None and node['payload']['verification_recipe'] != RECIPE:
        return surface_worker(root, run, captured_environment, node)
    mask = run / 'empty.env'
    mask.write_bytes(b'')
    executed = []
    with (run / 'recipe.log').open('xb') as log:
        for argv in commands(root, run, captured_environment):
            executed.append(run_command(argv, root, ENV, log))
    return executed


def cases_from_jest(value):
    if (not isinstance(value, dict) or value.get('success') is not True
            or any(value.get(key) != 0 for key in ('numFailedTests', 'numPendingTests', 'numTodoTests', 'numFailedTestSuites', 'numPendingTestSuites'))
            or type(value.get('numTotalTests')) is not int or value['numTotalTests'] <= 0
            or value.get('numPassedTests') != value['numTotalTests']):
        raise graph.GraphError('product case evidence skipped, partial, failed or empty')
    cases = []
    for suite in value.get('testResults', []):
        path = suite.get('name', '')
        if suite.get('status') != 'passed' or not path.startswith('/app/src/'):
            raise graph.GraphError('product case suite is not a passed canonical backend file')
        for case in suite.get('assertionResults', []):
            if (case.get('status') != 'passed' or not isinstance(case.get('fullName'), str)
                    or not case['fullName'].strip() or case.get('failureMessages')):
                raise graph.GraphError('product case is missing or not passed')
            cases.append('backend/' + path.removeprefix('/app/') + '::' + case['fullName'])
    if len(cases) != value['numTotalTests'] or len(set(cases)) != len(cases):
        raise graph.GraphError('product test/case inventory is partial or duplicate')
    return sorted(cases)


def artifact_identity(run, name):
    path = runtime.checked_file(run, name)
    if not path.is_file() or not 0 < path.stat().st_size <= 64 * 1024 * 1024:
        raise graph.GraphError('nonempty bounded product artifact required: ' + name)
    return hashlib.sha256(path.read_bytes()).hexdigest()


def backend_report(run, attempt, node, captured_environment, executed):
    if executed != [{'argv': argv, 'exit_code': 0} for argv in commands(graph.ROOT, run, captured_environment)]:
        raise graph.GraphError('product report did not execute the exact code-owned recipe')
    cases = cases_from_jest(graph.strict_json(runtime.checked_file(run, 'cases.json').read_bytes()))
    required = recipe(node)
    if any(not set(items) <= set(cases) for items in required.values()):
        raise graph.GraphError('fixed runner did not execute every exact AC case')
    build = graph.strict_json(runtime.checked_file(run, 'build.json').read_bytes())
    if (not isinstance(build, dict) or set(build) != {'kind', 'files', 'openapi_sha256'}
            or build['kind'] != 'BACKEND_BUILD_V1' or not isinstance(build['files'], list) or not build['files']
            or not isinstance(build['openapi_sha256'], str) or re.fullmatch('[0-9a-f]{64}', build['openapi_sha256']) is None):
        raise graph.GraphError('exact backend build artifact manifest required')
    paths = []
    for artifact in build['files']:
        if (not isinstance(artifact, dict) or set(artifact) != {'path', 'sha256', 'mode'}
                or not isinstance(artifact['path'], str) or not artifact['path'].startswith('dist/')
                or '..' in artifact['path'].split('/') or artifact['path'] in paths
                or not isinstance(artifact['sha256'], str) or re.fullmatch('[0-9a-f]{64}', artifact['sha256']) is None
                or type(artifact['mode']) is not int or not 0 <= artifact['mode'] <= 0o777):
            raise graph.GraphError('malformed or duplicate built artifact identity')
        paths.append(artifact['path'])
    if 'dist/main.js' not in paths:
        raise graph.GraphError('canonical backend entry artifact missing')
    canonical = graph.strict_json(runtime.checked_file(run, 'backend.json').read_bytes())
    if (canonical.get('result') != 'PASS' or canonical.get('profile') != 'backend-clean-no-app-env-v1'
            or canonical.get('logFile') != 'backend.log'
            or canonical.get('logSha256') != artifact_identity(run, 'backend.log')):
        raise graph.GraphError('canonical backend evidence missing or substituted')
    return {'kind': 'PRODUCT_CHECK_V1', 'attempt': attempt['id'], 'binding': attempt['binding'],
            'recipe': RECIPE, 'environment': captured_environment, 'commands': executed,
            'cases': cases, 'criteria': required, 'artifacts': {name: artifact_identity(run, name)
                for name in ('cases.json', 'backend.json', 'backend.log', 'recipe.log', 'build.json')}, 'exclusions': EXCLUSIONS}


SPECIFICATION = 'CANONICAL-SPECIFICATION-V1'
SPECIFICATION_EXCLUSIONS = EXCLUSIONS + ['product-behaviour-acceptance', 'semantic-approval', 'profile-activation']
WEB = 'CANONICAL-WEB-V1'
NATIVE = 'CANONICAL-NATIVE-V1'
MULTISURFACE = 'CANONICAL-MULTISURFACE-V1'
SPEC_PATHS = frozenset({
    'docs/architecture/BLUEPRINT_RECONCILIATION.json',
    'docs/architecture/BLUEPRINT_RECONCILIATION.md',
    'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv', 'docs/product/PRODUCT_SPEC.md',
    'docs/product/BLUEPRINT_RECONCILIATION_TASKS.json'})
PREFIXES = {'backend': ('backend/src/', 'backend/test/', 'backend/prisma/'),
            'portal': ('apps/portal/',), 'marketing': ('apps/marketing/',),
            'native': ('apps/flutter/',), 'shared': ('packages/shared/',),
            'sdk': ('packages/dart-sdk/',), 'migration': ('supabase/migrations/',)}
ANCHORS = {'JEST-CASE': ('backend',), 'VITEST-CASE': ('portal',),
           'PLAYWRIGHT-CASE': ('portal', 'marketing'),
           'DART-CASE': ('native', 'sdk'), 'DEVICE-CASE': ('native',),
           'NODE-CASE': ('marketing', 'shared', 'sdk', 'migration'),
           'SPEC-CASE': ('specification',)}
SPEC_CASES = ('blueprint-structure', 'catalogue-freshness', 'requirement-trace')
# These are fixed source contracts, not arguments accepted from declarations.
CONTRACTS = ('package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml',
    'apps/portal/package.json', 'apps/marketing/package.json', 'packages/shared/package.json',
    'backend/package.json', 'backend/package-lock.json', 'backend/openapi.json',
    'apps/flutter/.fvmrc', 'apps/flutter/pubspec.lock', 'apps/flutter/ios/Podfile.lock',
    'packages/dart-sdk/mobile/pubspec.lock', 'openapitools.json')
SOURCE_INPUTS = (
    'scripts/canonical-backend-verification.mjs', 'scripts/check-openapi-freshness.mjs',
    'scripts/mobile-dart-sdk.sh', 'scripts/mobile-dart-sdk/extract-mobile-openapi.mjs',
    'scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs', 'scripts/mobile-dart-sdk/generator-config.json',
    'packages/dart-sdk/tool/regenerate_contract_apis.sh', 'packages/dart-sdk/tool/contract_surface.mjs',
    'packages/dart-sdk/tool/contract_surface.test.mjs', 'packages/dart-sdk/pubspec.yaml',
    'packages/dart-sdk/pubspec.lock', 'packages/dart-sdk/mobile/pubspec.yaml',
    'packages/dart-sdk/test/generated_contract_routing_test.dart',
    'scripts/portal-production-build.mjs', 'scripts/portal-typecheck-ratchet.sh',
    'apps/portal/vite.config.ts', 'apps/portal/vitest.config.ts', 'apps/portal/playwright.config.ts',
    'apps/portal/tsconfig.json', 'apps/portal/e2e/pwa-critical-precache.check.ts',
    'apps/marketing/next.config.ts', 'apps/marketing/tsconfig.json',
    'apps/marketing/playwright.config.ts', 'apps/marketing/src/lib/constants.test.ts',
    'apps/flutter/pubspec.yaml', 'apps/flutter/analysis_options.yaml',
    'backend/prisma/schema.prisma', 'backend/tsconfig.json', 'backend/tsconfig.build.json',
    'backend/nest-cli.json', 'backend/jest.config.js', 'packages/shared/tsconfig.json',
    'scripts/check-migration-only-ddl.mjs', 'scripts/migration-credential-scan.mjs',
    'scripts/run-migration-regression-gate.sh',
)


def source_inputs(root, value):
    """Fixed verification contracts, including exact absence and file modes.

    Publication and report replay additionally bind the full visible workspace.
    These inputs cannot disappear from the check binding by omission in task JSON.
    Read-only extensionless SDK pins do not widen the declaration write grammar.
    """
    from scripts.masterpiece import graph_workspace as workspace
    if not any(products.is_development_task(node) for node in value['nodes']):
        return {}
    result = {}
    for relative in sorted(set(CONTRACTS + SOURCE_INPUTS)):
        path = root / relative
        if any(root.joinpath(*Path(relative).parts[:i]).is_symlink()
               for i in range(1, len(Path(relative).parts) + 1)):
            raise graph.GraphError('verification contract symlink refused')
        if path.exists():
            safe_source_file(root, relative)
        result[relative] = workspace.identity(path)
    return result
NODE_REPORTER = """module.exports=async function*(events){for await(const e of events){
yield JSON.stringify(e, (k,v)=>v instanceof Error?{message:v.message}:v)+'\\n';}};"""


def classes(node):
    if not products.is_development_task(node):
        raise graph.GraphError('fixed product runner requires an actual typed development task')
    payload = node['payload']
    name, paths = payload['verification_recipe'], payload['write_paths']
    if name not in (RECIPE, SPECIFICATION, WEB, NATIVE, MULTISURFACE) or not paths:
        raise graph.GraphError('unregistered product recipe or empty write ceiling')
    if name == RECIPE:
        backend_recipe(node)  # Preserve the original backend/src contract verbatim.
        return ('backend',)
    from scripts.masterpiece import graph_workspace as workspace
    found = set()
    for path in paths:
        workspace.canonical_path(graph.ROOT, path)
        if workspace.protected(path):
            from scripts.masterpiece import graph_generated
            if (name == MULTISURFACE and payload['package'] == 'D3' and payload.get('generated_contract', {}).get('kind') == 'GENERATED-CONTRACT-V1'
                    and graph_generated.generated_path(path)):
                found.add('backend' if path == 'backend/openapi.json' else 'sdk')
                continue
            raise graph.GraphError('protected product target requires canonical generation, never a hand-written capsule: ' + path)
        if path in SPEC_PATHS:
            found.add('specification')
            continue
        selected = [key for key, prefixes in PREFIXES.items() if path.startswith(prefixes)]
        if len(selected) != 1:
            raise graph.GraphError('no fixed surface contract for ' + path)
        if selected[0] == 'migration' and not (re.fullmatch(r'supabase/migrations/[0-9]{14}_[A-Za-z0-9_]+\.sql', path)
                or re.fullmatch(r'supabase/migrations/tests/[A-Za-z0-9_./-]+\.(mjs|sql)', path)):
            raise graph.GraphError('migration requires canonical filename or regression fixture')
        found.add(selected[0])
    if 'specification' in found:
        if name != SPECIFICATION or payload['package'] != 'D1' or found != {'specification'}:
            raise graph.GraphError('D1 specification ceiling is exactly the five BP documents, never app writes')
    elif name == SPECIFICATION or (name == WEB and not found <= {'portal', 'marketing', 'shared'}):
        raise graph.GraphError('recipe does not cover the declared surfaces')
    elif name == NATIVE and found != {'native'}:
        raise graph.GraphError('native recipe does not cover the declared surfaces')
    # Consumer and generated-contract evidence is mandatory, even for shared-only
    # or backend API changes. Generated targets require a separately replayed
    # owned-process capsule before any ordinary scope can publish them.
    if 'shared' in found:
        found.update(('portal', 'marketing'))
    if 'migration' in found:
        found.add('backend')
    if found & {'native', 'backend', 'shared', 'sdk'}:
        found.add('sdk')
    if 'sdk' in found:
        found.update(('portal', 'native'))
    return tuple(sorted(found))


def recipe(node):
    if node.get('payload', {}).get('verification_recipe') == RECIPE:
        return backend_recipe(node)
    selected = classes(node)
    result, pairs = {}, set()
    for item in node['payload']['ac_map']:
        anchor = item['verification']['anchor']
        match = re.fullmatch(r'([A-Z-]+) ([^\r\n]+)', anchor)
        if not match or match[1] not in ANCHORS or not set(ANCHORS[match[1]]) & set(selected):
            raise graph.GraphError('AC needs an exact case anchor for an executed surface')
        kind, case = match.groups()
        if kind == 'SPEC-CASE':
            if case not in SPEC_CASES:
                raise graph.GraphError('unknown canonical specification case')
        else:
            file, separator, title = case.partition('::')
            if not separator or not title.strip() or any(ord(c) < 32 for c in title):
                raise graph.GraphError('case requires exact source file::fullName')
            from scripts.masterpiece import graph_workspace as workspace
            workspace.canonical_path(graph.ROOT, file)
            allowed = tuple(prefix for key in ANCHORS[kind] for prefix in PREFIXES[key])
            if not file.startswith(allowed) or not file.endswith(('.ts', '.tsx', '.mjs', '.dart')):
                raise graph.GraphError('case source escaped its surface')
        add_case(result, pairs, item, kind + ' ' + case, 'duplicate AC case mapping')
    if not result:
        raise graph.GraphError('nonempty per-AC case evidence required')
    return result


def capture_environment(node):
    if node['payload']['verification_recipe'] == RECIPE:
        return environment()
    from scripts.masterpiece import graph_workspace as workspace
    selected = classes(node)
    names = {'python3', 'node', 'pnpm', 'git'}
    if set(selected) & {'native', 'sdk'}:
        names.update(('flutter', 'dart', 'java', 'npx'))
    if 'native' in selected:
        names.update(('xcodebuild', 'pod'))
    if set(selected) & {'backend', 'migration'}:
        names.add('docker')
    result = {'tools': {}, 'environment': ENV, 'platform': sys.platform}
    for name in sorted(names):
        found = shutil.which(name, path=ENV['PATH'])
        if found is None:
            raise graph.GraphError('EXTERNAL executable absent: ' + name)
        path = Path(found).resolve(strict=True)
        result['tools'][name] = {'path': str(path), 'identity': workspace.identity(path)}
    def version(name, *args):
        process = subprocess.run([result['tools'][name]['path'], *args], env=ENV,
                                 capture_output=True, timeout=None, check=False)
        if process.returncode or not process.stdout.strip():
            raise graph.GraphError('EXTERNAL executable version unavailable: ' + name)
        return process.stdout.decode().strip()
    result['node_version'] = version('node', '--version')
    result['pnpm_version'] = version('pnpm', '--version').splitlines()[-1]
    package = graph.strict_json((graph.ROOT / 'package.json').read_bytes())
    if package.get('packageManager') != 'pnpm@' + result['pnpm_version']:
        raise graph.GraphError('pnpm does not match the repository packageManager pin')
    if set(selected) & {'native', 'sdk'}:
        flutter = Path(result['tools']['flutter']['path']).parent.parent
        # Read the installed cache manifest: discovery must not upgrade the SDK.
        metadata = flutter / 'bin/cache/flutter.version.json'
        value = graph.strict_json(metadata.read_bytes())
        pin = graph.strict_json((graph.ROOT / 'apps/flutter/.fvmrc').read_bytes())
        if value.get('frameworkVersion') != pin.get('flutter') or not re.fullmatch(r'[0-9a-f]{40}', value.get('frameworkRevision', '')):
            raise graph.GraphError('EXTERNAL Flutter SDK differs from .fvmrc')
        dart = flutter / 'bin/cache/dart-sdk/bin/dart'
        if Path(result['tools']['dart']['path']) != flutter / 'bin/dart':
            raise graph.GraphError('Dart launcher must belong to the pinned Flutter distribution')
        result['flutter'] = {'metadata': value, 'manifest': workspace.identity(metadata),
                             'dart_binary': workspace.identity(dart), 'root': str(flutter)}
        if not value.get('dartSdkVersion'):
            raise graph.GraphError('pinned Flutter distribution lacks Dart identity')
        result['flutter']['files'] = artifact_tree(flutter, ['bin', 'packages', '.git'])
    if 'native' in selected:
        android = Path.home() / 'Library/Android/sdk' if sys.platform == 'darwin' else Path('/opt/android-sdk')
        if not android.is_dir():
            raise graph.GraphError('EXTERNAL Android SDK absent at fixed platform location')
        result['android'] = {'root': str(android), 'files': artifact_tree(android,
            ['platform-tools', 'build-tools', 'platforms', 'licenses'])}
        result['xcode_version'] = version('xcodebuild', '-version')
        result['pod_version'] = version('pod', '--version')
    if set(selected) & {'backend', 'migration'}:
        result['backend'] = environment()  # Canonical Docker preflight stays authoritative.
    if 'migration' in selected:
        process = subprocess.run([result['tools']['docker']['path'], 'image', 'inspect', 'postgres:17-alpine',
            '--format', '{{.Id}}'], env=ENV, capture_output=True, timeout=None)
        if process.returncode or re.fullmatch(rb'sha256:[0-9a-f]{64}\s*', process.stdout) is None:
            raise graph.GraphError('EXTERNAL canonical PostgreSQL 17 image identity unavailable')
        result['postgres_image'] = process.stdout.decode().strip()
    result['contracts'] = {path: workspace.identity(graph.ROOT / path) for path in CONTRACTS}
    needed = {'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'}
    if 'native' in selected:
        needed.update(('apps/flutter/.fvmrc', 'apps/flutter/pubspec.lock', 'apps/flutter/ios/Podfile.lock'))
    if 'sdk' in selected:
        needed.update(('backend/openapi.json', 'packages/dart-sdk/mobile/pubspec.lock', 'openapitools.json'))
    if any(result['contracts'][path] is None for path in needed):
        raise graph.GraphError('required canonical package/lock/generation input absent')
    return result


@dataclass(frozen=True)
class Step:
    name: str
    cwd: str
    argv: tuple
    output: str | None = None
    variables: tuple = ()


def surface_steps(root, run, captured, node):
    """Code-owned argv/cwd/env. Task anchors are only matched after execution."""
    selected = classes(node)
    def executable(name):
        if name in {'flutter', 'dart'}:
            return str(run / 'toolchains/flutter/bin' / name)
        return captured['tools'][name]['path']
    node_exe, pnpm, python = (executable(key) for key in ('node', 'pnpm', 'python3'))
    steps = []
    def add(name, cwd, argv, output=None, variables=()):
        steps.append(Step(name, cwd, tuple(argv), output, tuple(variables)))
    if selected == ('specification',):
        add('blueprint-structure', '.', [python, '-B', 'scripts/masterpiece/blueprint_reconciliation.py', '--root', '.', '--structure'])
        add('catalogue-freshness', '.', [python, '-B', 'scripts/masterpiece/build_blueprint_task_catalog.py', '--root', '.', '--check'])
        return steps
    add('locked-workspace', '.', [pnpm, 'install', '--frozen-lockfile', '--ignore-scripts'])
    if set(selected) & {'backend', 'sdk', 'migration'}:
        add('prisma-generation', 'backend', [pnpm, 'exec', 'prisma', 'generate'])
        add('openapi-freshness', '.', [node_exe, 'scripts/check-openapi-freshness.mjs'])
    if 'sdk' in selected:
        add('mobile-sdk-freshness', '.', ['/bin/bash', 'scripts/mobile-dart-sdk.sh', '--check'])
        add('legacy-sdk-freshness', '.', ['/bin/bash', 'packages/dart-sdk/tool/regenerate_contract_apis.sh', '--check'])
        add('sdk-surface-tests', '.', [node_exe, '--test', '--test-reporter=' + str(run / 'node-reporter.cjs'),
            'packages/dart-sdk/tool/contract_surface.test.mjs', 'scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs'], 'sdk-node.jsonl')
        dart = executable('dart')
        add('legacy-sdk-dependencies', 'packages/dart-sdk', [dart, 'pub', 'get'])
        add('legacy-sdk-parts', 'packages/dart-sdk', [dart, 'run', 'build_runner', 'build'])
        add('legacy-sdk-analysis', 'packages/dart-sdk', [dart, 'analyze', '--no-fatal-warnings'])
        add('legacy-sdk-routing', 'packages/dart-sdk', [dart, 'test', '--reporter=json', 'test/generated_contract_routing_test.dart'], 'sdk-dart.jsonl')
    if 'shared' in selected:
        add('shared-types', 'packages/shared', [pnpm, 'run', 'typecheck'])
        add('shared-build', 'packages/shared', [pnpm, 'run', 'build'])
    if 'portal' in selected:
        add('portal-types', 'apps/portal', [pnpm, 'run', 'typecheck'])
        add('portal-build', 'apps/portal', [pnpm, 'run', 'build'], variables=(('VITE_ENABLE_PWA', 'true'),))
        add('portal-cases', 'apps/portal', [pnpm, 'exec', 'vitest', 'run', '--no-coverage', '--reporter=json',
            '--outputFile=' + str(run / 'portal.json')])
        add('portal-precache', 'apps/portal', [pnpm, 'exec', 'tsx', '--test', '--test-reporter=' + str(run / 'node-reporter.cjs'),
            'e2e/pwa-critical-precache.check.ts'], 'precache.jsonl')
        add('portal-browser', 'apps/portal', [pnpm, 'exec', 'playwright', 'test', '--reporter=json', '--retries=0'],
            'portal-browser.json', (('E2E_REQUIRE_SERVICE_WORKER', 'true'), ('E2E_SERVE_BUILD', 'true')))
    if 'marketing' in selected:
        add('marketing-build', 'apps/marketing', [pnpm, 'run', 'build'])
        add('marketing-types', 'apps/marketing', [pnpm, 'run', 'typecheck'])
        add('marketing-contracts', 'apps/marketing', [pnpm, 'exec', 'tsx', '--test',
            '--test-reporter=' + str(run / 'node-reporter.cjs'), 'src/lib/constants.test.ts'], 'marketing-node.jsonl')
        add('marketing-browser', 'apps/marketing', [pnpm, 'exec', 'playwright', 'test', '--reporter=json', '--retries=0'], 'marketing-browser.json')
    if 'native' in selected:
        flutter, dart = executable('flutter'), executable('dart')
        add('flutter-dependencies', 'apps/flutter', [flutter, 'pub', 'get', '--enforce-lockfile'])
        add('flutter-parts', 'apps/flutter', [dart, 'run', 'build_runner', 'build'])
        add('flutter-analysis', 'apps/flutter', [flutter, 'analyze', '--no-pub'])
        add('flutter-cases', 'apps/flutter', [flutter, 'test', '--no-pub', '--machine', '--coverage'], 'flutter.jsonl')
        add('flutter-apk', 'apps/flutter', [flutter, 'build', 'apk', '--debug', '--no-pub'])
        add('flutter-bundle', 'apps/flutter', [flutter, 'build', 'appbundle', '--release', '--no-pub'])
        add('flutter-ios', 'apps/flutter', [flutter, 'build', 'ios', '--release', '--no-codesign', '--no-pub'])
    if 'migration' in selected:
        add('migration-ddl', '.', [node_exe, 'scripts/check-migration-only-ddl.mjs'])
        add('migration-credentials', '.', [node_exe, 'scripts/migration-credential-scan.mjs'])
        add('migration-canonical-regression', '.', ['/bin/bash', 'scripts/run-migration-regression-gate.sh'])
        # Exact portable case identities supplement, never replace, the canonical
        # mandatory PostgreSQL floor/locking/recovery runner above.
        excluded = {'r124_finance_writer_lock_concurrency.test.mjs',
                    'r124_school_authorization_scope.postgres.test.mjs', 'r124_bulk_import_jobs.postgres.test.mjs'}
        files = sorted(str(p.relative_to(root)) for p in (root / 'supabase/migrations/tests').glob('*.test.mjs') if p.name not in excluded)
        if not files:
            raise graph.GraphError('empty canonical migration case inventory')
        add('migration-cases', '.', [node_exe, '--test', '--test-reporter=' + str(run / 'node-reporter.cjs'), *files], 'migration.jsonl')
    return steps


def materialize(root, run):
    """Copy Git-visible S1 bytes, never .git, ignored dependencies or secrets.

    The private index is solely for canonical generation's tracked-lock check.
    It is not a source checkpoint, commit, continuation or replacement binding.
    """
    from scripts.masterpiece import graph_workspace as workspace
    before = workspace.snapshot(root)
    work = run / 'workspace'
    work.mkdir(mode=0o700)
    copied = {}
    for relative, expected in before['files'].items():
        if expected is None or any(part.startswith('.env') for part in Path(relative).parts):
            continue
        safe_source_file(root, relative)
        if expected['kind'] != 'file':
            raise graph.GraphError('isolated materialization refuses source symlinks/special files')
        target = work / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(root / relative, target, follow_symlinks=False)
        target.chmod(expected['mode'])
        if workspace.identity(target, before['git']['object_format']) != expected:
            raise graph.GraphError('source changed while materializing')
        copied[relative] = expected
    if workspace.snapshot(root) != before:
        raise graph.GraphError('source changed during isolated materialization')
    for args in (('init', '-q'), ('add', '--all')):
        workspace.git(work, *args)
    (run / 'source.json').write_text(json.dumps({'snapshot': before, 'materialized': copied}, sort_keys=True))
    return work


def private_environment(run, captured):
    env = {**ENV, 'HOME': str(run / 'home'), 'TMPDIR': str(run / 'tmp'),
           'CI': 'true', 'NEXT_TELEMETRY_DISABLED': '1', 'FLUTTER_SUPPRESS_ANALYTICS': 'true',
           'PUB_CACHE': str(run / 'pub-cache'), 'npm_config_cache': str(run / 'npm-cache'),
           'GRADLE_USER_HOME': str(run / 'gradle'), 'PNPM_HOME': str(run / 'pnpm'),
           'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null'}
    # Launchers and their child executables resolve from the captured tool set.
    paths = [str(Path(tool['path']).parent) for tool in captured['tools'].values()]
    if 'flutter' in captured:
        paths.insert(0, str(run / 'toolchains/flutter/bin'))
    if 'android' in captured:
        env['ANDROID_HOME'] = env['ANDROID_SDK_ROOT'] = str(run / 'toolchains/android')
    env['PATH'] = ':'.join(dict.fromkeys(paths + ENV['PATH'].split(':')))
    return env


def execute_step(step, work, run, captured):
    env = {**private_environment(run, captured), **dict(step.variables)}
    stdout_name = step.output or step.name + '.stdout'
    stderr_name = step.name + '.stderr'
    with (run / stdout_name).open('xb') as out, (run / stderr_name).open('xb') as err:
        process = subprocess.run(list(step.argv), cwd=work / step.cwd, env=env,
                                 stdout=out, stderr=err, timeout=TIMEOUT,
                                 pass_fds=runtime.INHERITED_LEASES, check=False)
    if process.returncode:
        raise graph.GraphError('fixed surface step failed: ' + step.name + ' exit=' + str(process.returncode))
    return {'name': step.name, 'argv': list(step.argv), 'cwd': step.cwd, 'environment': env,
            'exit_code': 0, 'stdout': stdout_name, 'stderr': stderr_name}


def source_case(path, root):
    """Normalize reporter absolute paths only through the exact private root."""
    if path.startswith('file:'):
        parsed = urlparse(path)
        if parsed.netloc or parsed.query or parsed.fragment:
            raise graph.GraphError('invalid case URI')
        path = unquote(parsed.path)
    candidate = Path(path)
    if candidate.is_absolute():
        try:
            candidate = candidate.relative_to(root)
        except ValueError:
            raise graph.GraphError('case output names a source outside materialization') from None
    relative = candidate.as_posix()
    from scripts.masterpiece import graph_workspace as workspace
    workspace.canonical_path(root, relative)
    if not (root / relative).is_file():
        raise graph.GraphError('case output lacks its exact source file: ' + relative)
    return relative


def unique_cases(cases):
    if not cases or len(set(cases)) != len(cases):
        raise graph.GraphError('empty, partial or duplicate exact-case evidence')
    return sorted(cases)


def parse_vitest(value, root):
    # Vitest's JSON reporter emits Jest-compatible counters/fullName fields.
    if (not isinstance(value, dict) or value.get('success') is not True
            or any(value.get(key) != 0 for key in ('numFailedTests', 'numPendingTests', 'numTodoTests', 'numFailedTestSuites', 'numPendingTestSuites'))
            or type(value.get('numTotalTests')) is not int or value['numTotalTests'] <= 0
            or value.get('numPassedTests') != value['numTotalTests']):
        raise graph.GraphError('Vitest evidence failed, skipped, partial or empty')
    cases = []
    for suite in value.get('testResults', []):
        file = source_case(suite['name'], root)
        if not file.startswith('apps/portal/') or suite.get('status') != 'passed':
            raise graph.GraphError('Vitest suite source/status mismatch')
        for item in suite.get('assertionResults', []):
            if item.get('status') != 'passed' or not item.get('fullName', '').strip() or item.get('failureMessages'):
                raise graph.GraphError('Vitest nonpassing exact case')
            cases.append('VITEST-CASE ' + file + '::' + item['fullName'])
    if len(cases) != value['numTotalTests']:
        raise graph.GraphError('Vitest total differs from parsed cases')
    return unique_cases(cases)


def parse_playwright(value, root, surface):
    stats = value.get('stats', {})
    if value.get('errors') or any(stats.get(key) != 0 for key in ('unexpected', 'skipped', 'flaky')):
        raise graph.GraphError('Playwright errors, skips or retry/flaky evidence')
    cases = []
    def visit(suites, parents=()):
        for suite in suites:
            titles = parents if suite.get('file') == suite.get('title') else (*parents, suite.get('title', ''))
            for spec in suite.get('specs', []):
                relative = spec['file']
                if not Path(relative).is_absolute() and not relative.startswith('apps/'):
                    relative = 'apps/' + surface + '/e2e/' + relative
                file = source_case(relative, root)
                if not file.startswith('apps/' + surface + '/e2e/') or spec.get('ok') is not True:
                    raise graph.GraphError('Playwright case source/status mismatch')
                tests = spec.get('tests', [])
                if not tests:
                    raise graph.GraphError('Playwright spec has no project execution')
                for test in tests:
                    results = test.get('results', [])
                    if (test.get('expectedStatus') != 'passed' or test.get('status') != 'expected'
                            or len(results) != 1 or results[0].get('status') != 'passed'
                            or results[0].get('retry') != 0 or results[0].get('errors')
                            or test.get('projectName') != 'chromium'):
                        raise graph.GraphError('Playwright partial/skip/expected-failure/retry case')
                    title = ' '.join(x for x in (*titles, spec['title']) if x)
                    cases.append('PLAYWRIGHT-CASE ' + file + '::chromium::' + title)
            visit(suite.get('suites', []), titles)
    visit(value.get('suites', []))
    if type(stats.get('expected')) is not int or stats['expected'] != len(cases):
        raise graph.GraphError('Playwright total differs from parsed cases')
    return unique_cases(cases)


def json_lines(raw):
    if not raw or len(raw) > 64 * 1024 * 1024:
        raise graph.GraphError('bounded nonempty raw case stream required')
    try:
        return [graph.strict_json(line) for line in raw.splitlines() if line.strip()]
    except (ValueError, TypeError) as error:
        raise graph.GraphError('invalid raw JSON test stream') from error


def parse_dart(events, root, kind='DART-CASE'):
    suites, started, ended, cases = {}, {}, set(), []
    done = False
    for event in events:
        if done:
            raise graph.GraphError('Dart output continues after terminal done')
        tag = event.get('type')
        if tag == 'suite':
            suite = event['suite']
            if suite['id'] in suites:
                raise graph.GraphError('duplicate Dart suite')
            suites[suite['id']] = source_case(suite['path'], root)
        elif tag == 'testStart':
            test = event['test']
            if test['id'] in started or test.get('metadata', {}).get('skip') is True:
                raise graph.GraphError('duplicate or skipped Dart case')
            started[test['id']] = test
        elif tag == 'testDone':
            identifier = event['testID']
            if identifier not in started or identifier in ended or event.get('result') != 'success' or event.get('skipped') is not False:
                raise graph.GraphError('Dart test failed, skipped, unknown or duplicate')
            ended.add(identifier)
            test = started[identifier]
            # Reporter hidden load/setup events must also finish successfully,
            # but never count as acceptance cases.
            if event.get('hidden') is False:
                file = suites.get(test['suiteID'])
                if file is None or not test.get('name', '').strip():
                    raise graph.GraphError('Dart exact source case is incomplete')
                cases.append(kind + ' ' + file + '::' + test['name'])
            elif event.get('hidden') is not True:
                raise graph.GraphError('Dart case visibility absent')
        elif tag == 'error':
            raise graph.GraphError('Dart stream contains an error')
        elif tag == 'done':
            if event.get('success') is not True or ended != set(started):
                raise graph.GraphError('Dart stream has incomplete test lifecycle')
            done = True
        elif tag not in {'start', 'group', 'print', 'debug', 'allSuites'}:
            raise graph.GraphError('unknown Dart reporter event')
    if not done:
        raise graph.GraphError('Dart terminal evidence absent')
    return unique_cases(cases)


def parse_node(events, root):
    cases, summaries = [], []
    for event in events:
        tag, data = event.get('type'), event.get('data', {})
        if tag == 'test:fail' or data.get('skip') or data.get('todo'):
            raise graph.GraphError('Node test failed, skipped or todo')
        if tag == 'test:pass' and data.get('details', {}).get('type') != 'suite':
            file = source_case(data['file'], root)
            if not data.get('name', '').strip():
                raise graph.GraphError('Node exact case title absent')
            # Node emits full hierarchical names in test:complete on current
            # runtimes only; file + leaf is conservative and rejects collisions.
            cases.append('NODE-CASE ' + file + '::' + data['name'])
        if tag == 'test:summary' and data.get('file') is None:
            summaries.append(data)
    if len(summaries) != 1:
        raise graph.GraphError('Node aggregate terminal summary absent/duplicate')
    counts = summaries[0].get('counts', {})
    if (summaries[0].get('success') is not True or counts.get('tests') != len(cases)
            or counts.get('passed') != len(cases)
            or any(counts.get(k) != 0 for k in ('failed', 'cancelled', 'skipped', 'todo'))):
        raise graph.GraphError('Node total differs from passed exact cases')
    return unique_cases(cases)


def report(run, attempt, node, captured_environment, executed):
    if node['payload']['verification_recipe'] == RECIPE:
        return backend_report(run, attempt, node, captured_environment, executed)
    return surface_report(run, attempt, node, captured_environment, executed)


def safe_source_file(root, relative):
    """Read/artifact paths may be extensionless; declaration writes may not."""
    from scripts.masterpiece import graph_workspace as workspace
    path = Path(relative)
    if path.is_absolute() or '..' in path.parts or str(path) != relative:
        raise graph.GraphError('unsafe source/artifact path')
    current = root
    for part in path.parts:
        if current.is_dir():
            matches = [p.name for p in current.iterdir() if workspace.normalized(p.name) == workspace.normalized(part)]
            if matches != [part]:
                raise graph.GraphError('missing or aliased source/artifact path')
        current = current / part
        if current.is_symlink():
            raise graph.GraphError('source/artifact symlink refused')
    if not current.is_file() or current.stat().st_nlink != 1:
        raise graph.GraphError('source/artifact requires a regular unshared file')
    return current


def artifact_tree(work, prefixes):
    from scripts.masterpiece import graph_workspace as workspace
    files = {}
    for prefix in prefixes:
        target = work / prefix
        paths = sorted(target.rglob('*')) if target.is_dir() else [target]
        count = 0
        for path in paths:
            if path.is_symlink():
                raise graph.GraphError('symlink build artifact refused')
            if not path.is_file() or '.next/cache/' in path.as_posix():
                continue
            relative = path.relative_to(work).as_posix()
            safe_source_file(work, relative)
            files[relative] = workspace.identity(path)
            count += 1
        if not count:
            raise graph.GraphError('required build/generation artifact absent: ' + prefix)
    return files


def artifact_prefixes(selected):
    result = []
    if 'portal' in selected:
        result += ['apps/portal/dist']
    if 'marketing' in selected:
        result += ['apps/marketing/.next/BUILD_ID', 'apps/marketing/.next/server', 'apps/marketing/.next/static']
    if 'shared' in selected:
        result += ['packages/shared/dist']
    if 'native' in selected:
        result += ['apps/flutter/build/app/outputs/flutter-apk/app-debug.apk',
                   'apps/flutter/build/app/outputs/bundle/release/app-release.aab',
                   'apps/flutter/build/ios/iphoneos/Runner.app', 'apps/flutter/coverage/lcov.info']
    if 'sdk' in selected:
        result += ['packages/dart-sdk/lib', 'packages/dart-sdk/mobile/lib',
                   'packages/dart-sdk/pubspec.lock', 'backend/openapi.json']
    return result


def specification_cases(work, node):
    """Structural reconciliation is evidence of trace, never semantic approval."""
    from scripts.masterpiece import blueprint_reconciliation as reconciliation
    from scripts.masterpiece import build_blueprint_task_catalog as catalogue
    import csv
    import io
    value = reconciliation.validate_repository(work, mode='structure')
    if (work / catalogue.CATALOG_PATH).read_bytes() != catalogue.catalogue_bytes(work):
        raise graph.GraphError('specification generated catalogue is stale')
    rows = list(csv.DictReader(io.StringIO((work / 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv').read_text())))
    for ac in node['payload']['ac_map']:
        allocated = [row for row in rows if row.get('requirement_id') == ac['requirement_id']
                     and ac['acceptance_id'] in row.get('acceptance_ids', '').split('|')]
        # Product-register approval is distinct from Blueprint candidate states
        # and engineering completion (PRODUCT_SPEC.md, disposition vocabulary).
        if len(allocated) != 1 or allocated[0].get('disposition') != 'APPROVED_REQUIREMENT':
            raise graph.GraphError('specification AC lacks one approved product requirement trace')
    return {'cases': ['SPEC-CASE ' + key for key in SPEC_CASES], 'structure': value,
            'documents': artifact_tree(work, sorted(SPEC_PATHS))}


def surface_worker(root, run, captured, node):
    recipe(node)
    work = materialize(root, run)
    for name in ('home', 'tmp', 'pub-cache', 'npm-cache', 'gradle', 'pnpm'):
        (run / name).mkdir(mode=0o700)
    # Never let Flutter/Gradle mutate the operator's SDK/cache. No symlinks or
    # hardlinks back into the captured installation are used.
    for name in ('flutter', 'android'):
        if name in captured:
            tool_root = run / 'toolchains' / name
            tool_root.mkdir(parents=True, mode=0o700)
            for relative, expected in captured[name]['files'].items():
                target = tool_root / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(Path(captured[name]['root']) / relative, target, follow_symlinks=False)
                target.chmod(expected['mode'])
                from scripts.masterpiece import graph_workspace as workspace
                if workspace.identity(target) != expected:
                    raise graph.GraphError('toolchain changed during private materialization')
    (run / 'node-reporter.cjs').write_text(NODE_REPORTER)
    steps = surface_steps(work, run, captured, node)
    executed = []
    # Canonical backend still observes the actual S1 checkout, using its own
    # Docker isolation. It is not replaced by a host build or imported PASS.
    if 'backend' in classes(node):
        subrun = run / 'backend'
        subrun.mkdir(mode=0o700)
        backend_commands = fixed_worker(root, subrun, captured['backend'])
        (subrun / 'commands.json').write_text(json.dumps(backend_commands))
    with (run / 'recipe.log').open('xb') as log:
        for step in steps:
            log.write(('STEP ' + step.name + '\n').encode())
            log.flush()
            executed.append(execute_step(step, work, run, captured))
    if classes(node) == ('specification',):
        (run / 'specification.json').write_text(json.dumps(specification_cases(work, node), sort_keys=True))
    (run / 'build.json').write_text(json.dumps(artifact_tree(work, artifact_prefixes(classes(node))), sort_keys=True))
    return executed


def surface_report(run, attempt, node, captured, executed):
    from scripts.masterpiece import graph_workspace as workspace
    selected = classes(node)
    required = recipe(node)
    work = runtime.safe_directory(run / 'workspace')
    source = graph.strict_json(runtime.checked_file(run, 'source.json').read_bytes())
    if set(source) != {'snapshot', 'materialized'} or workspace.snapshot(graph.ROOT) != source['snapshot']:
        raise graph.GraphError('product S1 source drift after verification')
    expected_sources = {path: item for path, item in source['snapshot']['files'].items()
        if item is not None and not any(part.startswith('.env') for part in Path(path).parts)}
    if source['materialized'] != expected_sources:
        raise graph.GraphError('materialized source closure is partial or substituted')
    # Replay all copied inputs, including package/lock/scripts/test bytes. An
    # allowed build output cannot silently become a changed verification input.
    for path, expected in source['materialized'].items():
        if workspace.identity(work / path, source['snapshot']['git']['object_format']) != expected:
            raise graph.GraphError('materialized source changed during verification: ' + path)
    steps = surface_steps(work, run, captured, node)
    expected = [{'name': s.name, 'argv': list(s.argv), 'cwd': s.cwd,
                 'environment': {**private_environment(run, captured), **dict(s.variables)},
                 'exit_code': 0, 'stdout': s.output or s.name + '.stdout', 'stderr': s.name + '.stderr'} for s in steps]
    if executed != expected:
        raise graph.GraphError('surface execution differs from the fixed ordered recipe')
    # Empty stderr is legitimate; every exact log file is still sealed.
    artifacts = {}
    def seal(name, nonempty=False):
        path = runtime.checked_file(run, name)
        if not path.is_file() or path.stat().st_size > 64 * 1024 * 1024 or (nonempty and not path.stat().st_size):
            raise graph.GraphError('missing/oversized execution artifact: ' + name)
        artifacts[name] = hashlib.sha256(path.read_bytes()).hexdigest()
        return path.read_bytes()
    for item in executed:
        seal(item['stdout'])
        seal(item['stderr'])
    for name in ('source.json', 'recipe.log', 'build.json', 'node-reporter.cjs'):
        seal(name, True)
    if (run / 'node-reporter.cjs').read_text() != NODE_REPORTER:
        raise graph.GraphError('code-owned Node reporter was replaced')
    build = graph.strict_json((run / 'build.json').read_bytes())
    if build != artifact_tree(work, artifact_prefixes(selected)):
        raise graph.GraphError('build/generated artifact bytes changed')
    if 'portal' in selected and not {'apps/portal/dist/index.html', 'apps/portal/dist/sw.js'} <= set(build):
        raise graph.GraphError('portal production/PWA artifacts incomplete')
    cases, backend = [], None
    if 'backend' in selected:
        subrun = runtime.safe_directory(run / 'backend')
        # Backend report retains every canonical receipt, supplementary case,
        # build, log and run/check command invariant, even in a mixed task.
        backend_node = json.loads(json.dumps(node))
        backend_node['payload'].update(verification_recipe=RECIPE,
            write_paths=['backend/src/__verification_only__.ts'],
            ac_map=[ac for ac in node['payload']['ac_map'] if ac['verification']['anchor'].startswith('JEST-CASE ')])
        if not backend_node['payload']['ac_map']:
            observed = cases_from_jest(graph.strict_json((subrun / 'cases.json').read_bytes()))
            backend_node['payload']['ac_map'] = [{'acceptance_id': '__canonical_backend__',
                'verification': {'anchor': 'JEST-CASE ' + observed[0]}}]
        backend = backend_report(subrun, attempt, backend_node, captured['backend'],
            graph.strict_json((subrun / 'commands.json').read_bytes()))
        cases += ['JEST-CASE ' + case for case in backend['cases']]
        command = [captured['backend']['tools']['node']['path'], str(graph.ROOT / 'scripts/canonical-backend-verification.mjs'),
                   'check', '--receipt', str(subrun / 'backend.json')]
        checked = subprocess.run(command, cwd=graph.ROOT, env=ENV, capture_output=True, timeout=None)
        if checked.returncode or not checked.stdout:
            raise graph.GraphError('canonical backend check no longer admits mixed evidence')
    if selected == ('specification',):
        spec = graph.strict_json(seal('specification.json', True))
        if spec != specification_cases(work, node):
            raise graph.GraphError('specification evidence changed')
        cases += spec['cases']
    if 'portal' in selected:
        cases += parse_vitest(graph.strict_json(seal('portal.json', True)), work)
        cases += parse_node(json_lines(seal('precache.jsonl', True)), work)
        browser_cases = parse_playwright(graph.strict_json(seal('portal-browser.json', True)), work, 'portal')
        if not any(case.startswith('PLAYWRIGHT-CASE apps/portal/e2e/offline.spec.ts::') for case in browser_cases):
            raise graph.GraphError('portal production offline exact cases absent')
        cases += browser_cases
    if 'marketing' in selected:
        cases += parse_node(json_lines(seal('marketing-node.jsonl', True)), work)
        cases += parse_playwright(graph.strict_json(seal('marketing-browser.json', True)), work, 'marketing')
    if 'native' in selected:
        cases += parse_dart(json_lines(seal('flutter.jsonl', True)), work)
    if 'sdk' in selected:
        cases += parse_node(json_lines(seal('sdk-node.jsonl', True)), work)
        cases += parse_dart(json_lines(seal('sdk-dart.jsonl', True)), work)
    if 'migration' in selected:
        cases += parse_node(json_lines(seal('migration.jsonl', True)), work)
    cases = unique_cases(cases)
    if any(case not in cases for entries in required.values() for case in entries if not case.startswith('DEVICE-CASE ')):
        raise graph.GraphError('fixed surface runner did not execute every exact local AC case')
    external = []
    if 'native' in selected:
        external += ['ANDROID_DEVICE_OFFLINE_V1', 'IOS_DEVICE_OFFLINE_V1']
    if 'migration' in selected:
        external += ['STAGING_MIGRATION_RECOVERY_V1']
    evidence = {'kind': 'PRODUCT_CHECK_V1', 'attempt': attempt['id'], 'binding': attempt['binding'],
        'recipe': node['payload']['verification_recipe'], 'environment': captured, 'commands': executed,
        'source_sha256': graph.digest(source), 'build': build, 'backend': backend,
        'cases': cases, 'criteria': required, 'artifacts': artifacts, 'external_required': external,
        'exclusions': EXCLUSIONS}
    evidence['profile_ref'] = node['payload']['trace']['approved_spec']
    evidence['migration_sha256'] = graph.digest({path: item for path, item in source['materialized'].items()
        if path.startswith('supabase/migrations/') and path.endswith('.sql')})
    evidence['ac_evidence'] = {key: {'cases': values, 'classes': list(selected),
        'local_evidence_sha256': graph.digest(evidence), 'external_required': external} for key, values in required.items()}
    return evidence


def external_challenge(check):
    """No owner/device PASS import: ask for bounded raw observations and artifacts.

    Capture is deliberately separate from local suite admission. Independent
    completion must assess whether these observations actually prove each AC.
    The boundary attests operator provenance; it does not authenticate a device.
    """
    return {'kind': 'PRODUCT_EXTERNAL_CHALLENGE_V1', 'attempt': check['attempt'],
            'check_sha256': graph.digest(check), 'source_sha256': check['source_sha256'],
            'environment_sha256': graph.digest(check['environment']),
            'build_sha256': graph.digest(check['build']), 'required': check['external_required']}


def capture_external(check, captures):
    """Pure typed capture/replay boundary used by independent completion import.

    Only raw bounded artifacts and measured facts are accepted. No result,
    availability, command, environment override, shell or task receipt fields.
    Immutable completion storage and its existing lease own publication.
    """
    from scripts.masterpiece import graph_handoffs as handoffs
    if not isinstance(captures, list) or len(captures) != len(check['external_required']):
        raise graph.GraphError('EXTERNAL: complete device/offline or staging recovery captures required')
    challenge = external_challenge(check)
    retained = {}
    for value in captures:
        fields = {'kind', 'challenge', 'operator', 'criteria', 'facts', 'artifacts'}
        if not isinstance(value, dict) or set(value) != fields or value['challenge'] != challenge:
            raise graph.GraphError('external capture is not bound to this exact source/build/environment/attempt')
        kind = value['kind']
        if kind not in check['external_required'] or kind in retained:
            raise graph.GraphError('duplicate/unrequested external capture class')
        handoffs.owner_name(value['operator'])
        if value['criteria'] != list(check['criteria']):
            raise graph.GraphError('external observations must cover every affected AC explicitly')
        raw = {}
        if not isinstance(value['artifacts'], dict):
            raise graph.GraphError('raw external artifacts required')
        for name, artifact in value['artifacts'].items():
            if (not re.fullmatch(r'[a-z-]+\.(jsonl|log|json)', name) or not isinstance(artifact, dict)
                    or set(artifact) != {'sha256', 'base64'} or not isinstance(artifact['base64'], str)
                    or len(artifact['base64']) > 12 * 1024 * 1024):
                raise graph.GraphError('bounded raw capture artifact required')
            try:
                content = base64.b64decode(artifact['base64'], validate=True)
            except ValueError:
                raise graph.GraphError('invalid capture artifact encoding') from None
            if not content or hashlib.sha256(content).hexdigest() != artifact['sha256']:
                raise graph.GraphError('external raw artifact missing or substituted')
            raw[name] = content
        if kind in {'ANDROID_DEVICE_OFFLINE_V1', 'IOS_DEVICE_OFFLINE_V1'}:
            facts = value['facts']
            if (not isinstance(facts, dict) or set(facts) != {'device_id', 'model', 'os_version', 'physical',
                    'profile_ref', 'app_sha256', 'framework_revision', 'dart_version', 'observations'}
                    or facts['physical'] is not True or set(raw) != {'device.json', 'cases.jsonl', 'telemetry.jsonl'}):
                raise graph.GraphError('physical device, raw test and offline telemetry evidence required')
            device = graph.strict_json(raw['device.json'])
            if (device.get('id') != facts['device_id'] or device.get('isLocalEmulator') is not False
                    or device.get('targetPlatform', '').startswith('android') != (kind == 'ANDROID_DEVICE_OFFLINE_V1')
                    or device.get('isSupported') is not True):
                raise graph.GraphError('raw device discovery does not prove the named physical phone')
            for field in ('device_id', 'model', 'os_version'):
                handoffs.text(facts[field], 'device ' + field)
            if facts['profile_ref'] != check['profile_ref'] or (kind == 'IOS_DEVICE_OFFLINE_V1' and device.get('targetPlatform') != 'ios'):
                raise graph.GraphError('device/profile does not match the approved phone cohort')
            metadata = check['environment']['flutter']['metadata']
            if (facts['framework_revision'] != metadata['frameworkRevision']
                    or facts['dart_version'] != metadata['dartSdkVersion']
                    or facts['app_sha256'] != check['build'].get(
                        'apps/flutter/build/app/outputs/flutter-apk/app-debug.apk' if kind == 'ANDROID_DEVICE_OFFLINE_V1'
                        else 'apps/flutter/build/ios/iphoneos/Runner.app/Runner', {}).get('sha256')):
                raise graph.GraphError('device capture differs from the pinned SDK/build')
            # External reporters use the same exact source path normalization as
            # the private materialization; arbitrary host paths are not accepted.
            run_root = Path(check['commands'][0]['environment']['HOME']).parent / 'workspace'
            device_cases = parse_dart(json_lines(raw['cases.jsonl']), run_root, 'DEVICE-CASE')
            if any(not case.startswith('DEVICE-CASE apps/flutter/integration_test/') for case in device_cases):
                raise graph.GraphError('unit tests cannot substitute for device integration evidence')
            needed = {case for cases in check['criteria'].values() for case in cases if case.startswith('DEVICE-CASE ')}
            if not needed <= set(device_cases):
                raise graph.GraphError('device capture lacks exact required device AC cases')
            observations = json_lines(raw['telemetry.jsonl'])
            if observations != facts['observations']:
                raise graph.GraphError('offline facts differ from raw telemetry')
            phases = ['online', 'offline', 'process-restart-offline', 'reconnected', 'revoked']
            if len(observations) != len(phases):
                raise graph.GraphError('offline/restart/reconnect/revocation sequence incomplete')
            for phase, row in zip(phases, observations):
                if (set(row) != {'phase', 'challenge_sha256', 'case', 'elapsed_ms', 'rss_bytes', 'network_bytes',
                                 'durable_intents', 'lost_intents', 'duplicate_effects', 'private_rows_after_revocation'}
                        or row['phase'] != phase or row['challenge_sha256'] != graph.digest(challenge)
                        or row['case'] not in device_cases
                        or any(type(row[k]) is not int or row[k] < 0 for k in
                            ('elapsed_ms', 'rss_bytes', 'network_bytes', 'durable_intents', 'lost_intents', 'duplicate_effects', 'private_rows_after_revocation'))
                        or row['lost_intents'] or row['duplicate_effects']
                        or (phase == 'revoked' and row['private_rows_after_revocation'])):
                    raise graph.GraphError('invalid adverse-device/offline/recovery measurement')
            if not observations[1]['durable_intents'] or observations[2]['durable_intents'] != observations[1]['durable_intents']:
                raise graph.GraphError('no proved durable intent across offline process restart')
        else:
            facts = value['facts']
            fields = {'profile_ref', 'staging_identity', 'production_snapshot_sha256', 'postgres_version',
                      'migration_sha256', 'before_sha256', 'after_sha256', 'restored_sha256', 'observations'}
            if not isinstance(facts, dict) or set(facts) != fields or set(raw) != {'rehearsal.jsonl', 'database.log'}:
                raise graph.GraphError('production-representative staging migration/restore observations required')
            for key in ('staging_identity', 'postgres_version'):
                handoffs.text(facts[key], 'migration ' + key)
            if facts['profile_ref'] != check['profile_ref'] or facts['migration_sha256'] != check['migration_sha256']:
                raise graph.GraphError('staging capture differs from approved profile or exact migration closure')
            for key in ('production_snapshot_sha256', 'migration_sha256', 'before_sha256', 'after_sha256', 'restored_sha256'):
                if not isinstance(facts[key], str) or not re.fullmatch('[0-9a-f]{64}', facts[key]):
                    raise graph.GraphError('migration/recovery artifact identity absent')
            if facts['before_sha256'] != facts['restored_sha256'] or facts['before_sha256'] == facts['after_sha256']:
                raise graph.GraphError('migration rehearsal did not demonstrate change and exact restoration')
            observations = json_lines(raw['rehearsal.jsonl'])
            phases = ['restore-production-snapshot', 'apply', 'isolation', 'restore-backup', 'reapply']
            if observations != facts['observations'] or len(observations) != len(phases):
                raise graph.GraphError('staging recovery raw event sequence incomplete')
            for phase, row in zip(phases, observations):
                if (set(row) != {'phase', 'challenge_sha256', 'schema_sha256', 'data_sha256', 'violations', 'log_sha256'}
                        or row['phase'] != phase or row['challenge_sha256'] != graph.digest(challenge)
                        or row['violations'] != [] or row['log_sha256'] != hashlib.sha256(raw['database.log']).hexdigest()
                        or not all(isinstance(row[k], str) and re.fullmatch('[0-9a-f]{64}', row[k]) for k in ('schema_sha256', 'data_sha256'))):
                    raise graph.GraphError('staging isolation/recovery capture malformed or adverse')
            expected_states = [facts['before_sha256'], facts['after_sha256'], facts['after_sha256'],
                               facts['restored_sha256'], facts['after_sha256']]
            if [graph.digest({'schema': row['schema_sha256'], 'data': row['data_sha256']}) for row in observations] != expected_states:
                raise graph.GraphError('raw staging states do not prove the claimed apply/restore/reapply identity')
        retained[kind] = {'sha256': graph.digest(value), 'operator': value['operator'], 'criteria': value['criteria']}
    return retained


def admitted(directory, attempt, source):
    if (attempt is None or attempt['task'] != CHECK or attempt['state'] != 'PASSED'
            or attempt['exit_code'] != 0 or attempt['binding'] != source
            or runtime.group_alive(attempt['process_group'])):
        return None
    from scripts.masterpiece import graph_execution as execution
    from scripts.masterpiece import graph_repairs as repairs
    with runtime.connect(directory) as db:
        links = [item for item in execution.records(db) if any(link['attempt'] == attempt['id'] for link in item['checks'])]
        if len(links) != 1 or repairs.attempt_epoch(db, attempt['id']) != repairs.recovery_epoch(db):
            raise graph.GraphError('product attempt lacks exact execution/generation join')
        _, request = execution.scope_record(db, links[0]['base'])
    run = runtime.safe_directory(directory / attempt['id'])
    if (artifact_identity(run, 'result.json') != attempt['report_sha']
            or artifact_identity(run, 'output.log') != attempt['log_sha']):
        raise graph.GraphError('retained product output/result changed')
    retained = graph.strict_json((run / 'result.json').read_bytes())
    node = request['product_authority']['declaration']
    if retained['environment'] != capture_environment(node):
        raise graph.GraphError('product execution environment is stale')
    expected = report(run, attempt, request['product_authority']['declaration'], retained['environment'], retained['commands'])
    if retained != expected or any(c.get('exit_code') != 0 for c in retained['commands']):
        raise graph.GraphError('product executed evidence changed or incomplete')
    if retained['recipe'] != RECIPE:
        # Full replay re-parses raw cases, artifact bytes, source and environment;
        # no imported status or report digest can replace those observations.
        return retained
    # Re-run canonical read-only check: a hash alone is not backend authority.
    node = retained['environment']['tools']['node']['path']
    result = subprocess.run([node, str(graph.ROOT / 'scripts/canonical-backend-verification.mjs'), 'check',
                             '--receipt', str(run / 'backend.json')], cwd=graph.ROOT, env=ENV,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=None)
    if result.returncode != 0 or not result.stdout:
        raise graph.GraphError('canonical backend check no longer admits retained evidence')
    return retained


def check_locked(directory, lease, item, check_plan, owner, handoff, seq, *, retry):
    """Use existing attempts, generation map, execution join and writer lease."""
    from scripts.masterpiece import graph_execution as execution
    from scripts.masterpiece import graph_repairs as repairs
    key = item['base']['id']
    attempts = {r['id']: r for r in runtime.rows(directory)}
    prior = next((attempts[link['attempt']] for link in reversed(item['checks']) if link['task'] == CHECK), None)
    if prior and admitted(directory, prior, check_plan['source']):
        if execution.check_context(directory, key, owner, handoff, seq) != (item, check_plan):
            raise graph.GraphError('product reuse changed at terminal boundary')
        return {'reused': prior['id'], 'task': CHECK}
    if prior and not retry:
        raise graph.GraphError('failed or indeterminate product check requires explicit retry/recovery')
    with runtime.connect(directory) as db:
        _, request = execution.scope_record(db, item['base'])
    recipe(request['product_authority']['declaration'])
    declaration = request['product_authority']['declaration']
    captured_environment = capture_environment(declaration)
    identifier = str(uuid.uuid4())
    attempt = {'id': identifier, 'task': CHECK, 'binding': check_plan['source'], 'state': 'RUNNING',
               'exit_code': None, 'report_sha': None, 'log_sha': None, 'process_group': None}
    join = {'id': key, 'head': item['head'], 'plan': check_plan, 'owner': owner,
            'handoff': handoff, 'seq': seq, 'directory': str(directory)}
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        repairs.ensure_attempt_epochs(db)
        epoch = repairs.recovery_epoch(db)
        db.execute('INSERT INTO attempts VALUES (?,?,?,?,NULL,NULL,NULL,NULL)', (identifier, CHECK, attempt['binding'], 'RUNNING'))
        db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (identifier, epoch))
        execution.reserve_check(db, join, attempt, epoch)
    run = directory / identifier
    run.mkdir(mode=0o700)
    # Handshake and inherited lease prevent publication before durable PID.
    descriptors = (*runtime.INHERITED_LEASES, lease)
    argv = [sys.executable, '-I', '-B', str(Path(__file__).resolve()), str(directory), identifier,
            ','.join(str(fd) for fd in descriptors)]
    process = None
    code, result_sha, state = None, None, 'INDETERMINATE'
    with (run / 'output.log').open('xb') as log:
        try:
            process = subprocess.Popen(argv, cwd=graph.ROOT, env=ENV, stdin=subprocess.PIPE, stdout=log,
                stderr=subprocess.STDOUT, start_new_session=True, pass_fds=descriptors)
            with runtime.connect(directory, writable=True) as db:
                db.execute('UPDATE attempts SET process_group=? WHERE id=?', (process.pid, identifier))
            process.communicate((identifier + '\n').encode(), timeout=TIMEOUT)
            code = process.returncode
            if code == 0 and not runtime.group_alive(process.pid):
                commands = graph.strict_json((run / 'commands.json').read_bytes())
                evidence = report(run, attempt, request['product_authority']['declaration'], captured_environment, commands)
                if capture_environment(declaration) != captured_environment:
                    raise graph.GraphError('product environment changed during execution')
                # Check-context replays historical S0 + exact S1 + terminal controls.
                execution.check_context(directory, key, owner, handoff, seq)
                (run / 'result.json').write_text(json.dumps(evidence, sort_keys=True))
                result_sha = artifact_identity(run, 'result.json')
                state = 'PASSED'
            else:
                state = 'FAILED' if code is not None else 'INDETERMINATE'
        except (OSError, ValueError, subprocess.TimeoutExpired, KeyboardInterrupt) as error:
            log.write(('PRODUCT_CHECK_INDETERMINATE ' + str(error) + '\n').encode())
        finally:
            try:
                if process is not None and process.returncode is None:
                    runtime.stop_owned_worker(process, process.pid)
                if process is not None and runtime.group_alive(process.pid):
                    state, result_sha = 'INDETERMINATE', None
            except (OSError, ValueError, subprocess.TimeoutExpired, KeyboardInterrupt) as cleanup_error:
                state, result_sha = 'INDETERMINATE', None
                log.write(('PRODUCT_CHECK_CLEANUP_INDETERMINATE ' + str(cleanup_error) + '\n').encode())
            log.flush()
    # Never signal a retained PID or retry. Live child keeps inherited lease;
    # common attempts process fence prevents another writer after timeout.
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        if state == 'PASSED':
            execution.check_context(directory, key, owner, handoff, seq)
            if capture_environment(declaration) != captured_environment:
                raise graph.GraphError('product environment changed before final result admission')
        db.execute('UPDATE attempts SET state=?,exit_code=?,report_sha=?,log_sha=? WHERE id=? AND state=?',
                   (state, code, result_sha, artifact_identity(run, 'output.log'), identifier, 'RUNNING'))
    return {'attempt': identifier, 'task': CHECK, 'state': state, 'completion_authority': False}


def worker(directory, identifier, lease_fds):
    from scripts.masterpiece import graph_execution as execution
    if os.getpid() != os.getpgrp() or sys.stdin.readline() != identifier + '\n':
        raise graph.GraphError('product worker requires durable process handshake')
    if not lease_fds or len(set(lease_fds)) != len(lease_fds):
        raise graph.GraphError('product worker requires inherited execution leases')
    for fd in lease_fds:
        os.fstat(fd)
    runtime.INHERITED_LEASES = tuple(lease_fds)
    with runtime.connect(directory) as db:
        attempt = dict(db.execute('SELECT * FROM attempts WHERE id=?', (identifier,)).fetchone())
        linked = next(item for item in execution.records(db) if any(c['attempt'] == identifier for c in item['checks']))
        if attempt['process_group'] != os.getpid() or attempt['state'] != 'RUNNING':
            raise graph.GraphError('product worker process identity changed')
        row, request = execution.scope_record(db, linked['base'])
    execution.check_context(directory, linked['base']['id'], linked['base']['owner'], linked['base']['handoff'], linked['base']['seq'])
    run = runtime.safe_directory(directory / identifier)
    declaration = request['product_authority']['declaration']
    commands = fixed_worker(graph.ROOT, run, capture_environment(declaration), declaration)
    (run / 'commands.json').write_text(json.dumps(commands))
    print('Fixed product adapter finished; coordinator admission still required.', flush=True)


if __name__ == '__main__':
    worker(runtime.safe_directory(sys.argv[1]), str(uuid.UUID(sys.argv[2])),
           tuple(int(fd) for fd in sys.argv[3].split(',')))
