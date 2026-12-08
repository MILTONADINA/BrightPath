#!/usr/bin/env python3
"""Every path a product declaration names must resolve at HEAD (INV-VERIFY-083).

Reads docs/product/PRODUCT_DEVELOPMENT_TASKS.json and
docs/product/PRODUCT_TASK_BOUNDARIES.json through the closed v1/v2 decoder
in scripts/masterpiece/product_compact.expand, so the gate sees the expanded paths.

Read paths (task input_paths, trace and AC verification references, generated
catalogue; boundary input_paths and source) MUST be tracked files at HEAD. Write
paths are outputs a task may create, so each MUST have a parent directory that
exists at HEAD and MUST NOT name an existing directory. The working tree is never
consulted. Glob or otherwise non-exact paths are refused.

Exit 0: every declared path resolves. Exit 1: at least one declared path is
missing at HEAD (each is printed with its task or package id). Exit 2: an input is
unreadable, malformed, empty, or HEAD cannot be listed, so the gate fails closed.

Usage: check-declared-paths-exist.py [--root DIR] | --selftest

Runbook links (production concern #157). Every runbook path a tracked Markdown file under
docs/ops/ names (a token containing 'RUNBOOKS/' and ending in '.md') MUST be a tracked file at
HEAD. A token starting 'docs/' is root-relative; any other token is resolved against the
directory of the file that names it. A broken link is printed with the naming file. Placeholder
tokens (angle brackets, wildcards) do not match the pattern and are ignored.

--selftest (INV-VERIFY-001) builds throwaway git repositories, one clean and several
hostile, and fails unless each is classified as it must be; the gate runs it first.
"""
import importlib
import json
import posixpath
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import NoReturn

REPO = Path(__file__).resolve().parent.parent
DECLARATIONS = 'docs/product/PRODUCT_DEVELOPMENT_TASKS.json'
BOUNDARIES = 'docs/product/PRODUCT_TASK_BOUNDARIES.json'
GLOB_CHARS = frozenset('*?[]\\')
# The retired engineering graph's two generated-contract modules. Both catalogues
# are content-bound to the Blueprint reconciliation manifest, so they cannot be
# edited outside the governed rebind; the removal is recorded under INV-VERIFY-052.
# This closed set is exact: any other missing path still fails.
RETIRED_PATHS = frozenset({
    'scripts/masterpiece/graph_generated.py',
    'scripts/masterpiece/graph_product_generated.py',
})


RUNBOOK_SCAN_PREFIX = 'docs/ops/'
RUNBOOK_TOKEN = re.compile(r'[A-Za-z0-9_./-]*RUNBOOKS/[A-Za-z0-9_.-]+\.md')


class GateError(Exception):
    pass


def fail(message: str) -> NoReturn:
    raise GateError(message)


def expand(value):
    """The closed v2 decoder; v1 values pass through unchanged."""
    sys.path.insert(0, str(REPO / 'scripts' / 'masterpiece'))
    decoder = importlib.import_module('product_compact')
    return decoder.expand(value, fail)


def head_listing(root):
    """Return (tracked file set, directory set) for HEAD of the repository at root."""
    try:
        top = subprocess.run(['git', '-C', str(root), 'rev-parse', '--show-toplevel'],
                             capture_output=True, check=True).stdout.decode('utf-8').strip()
        listing = subprocess.run(['git', '-C', str(root), 'ls-tree', '-r', '-z', '--name-only', 'HEAD'],
                                 capture_output=True, check=True).stdout.decode('utf-8')
    except (OSError, UnicodeDecodeError, subprocess.CalledProcessError) as error:
        fail(f'cannot list tracked files at HEAD: {error}')
    if Path(top).resolve() != root.resolve():
        fail(f'root {root} is not the top of a git repository')
    tracked = {name for name in listing.split('\0') if name}
    if not tracked:
        fail('HEAD tracks no files')
    directories = set()
    for name in tracked:
        parent = posixpath.dirname(name)
        while parent and parent not in directories:
            directories.add(parent)
            parent = posixpath.dirname(parent)
    return tracked, directories


def head_blob(root, relative):
    """Return the committed bytes of a catalogue at HEAD; never the working tree."""
    try:
        return subprocess.run(['git', '-C', str(root), 'cat-file', 'blob', f'HEAD:{relative}'],
                              capture_output=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError) as error:
        fail(f'unreadable declaration input {relative} at HEAD: {error}')


def load_catalogue(root, relative, kind, collection):
    try:
        value = json.loads(head_blob(root, relative).decode('utf-8'))
    except (OSError, UnicodeDecodeError, ValueError) as error:
        fail(f'unreadable declaration input {relative}: {error}')
    value = expand(value)
    if (not isinstance(value, dict) or value.get('schema_version') != 1
            or value.get('kind') != kind or not isinstance(value.get(collection), list)
            or not value[collection]):
        fail(f'{relative} must be a closed v1 or v2 {kind} catalogue with at least one entry')
    return value[collection]


def strings(value, label):
    if not isinstance(value, list) or not value or not all(isinstance(item, str) and item for item in value):
        fail(f'{label} must be a nonempty list of nonempty strings')
    return value


def declared(owner, entry, reads, writes):
    """Collect (owner, field, path) rows for one declaration entry."""
    if not isinstance(entry, dict):
        fail(f'{owner}: declaration entry must be an object')
    for path in strings(entry.get('input_paths'), owner + ' input_paths'):
        reads.append((owner, 'input_paths', path))
    for path in strings(entry.get('write_paths'), owner + ' write_paths'):
        writes.append((owner, 'write_paths', path))
    if 'source' in entry:
        reads.append((owner, 'source', entry['source']['path']))
    for name, reference in (entry.get('trace') or {}).items():
        reads.append((owner, 'trace.' + name, reference['path']))
    for mapping in entry.get('ac_map') or []:
        reads.append((owner, 'ac_map.verification', mapping['verification']['path']))
    if 'generated_contract' in entry:
        reads.append((owner, 'generated_contract.catalogue', entry['generated_contract']['catalogue']['path']))


def runbook_link_problems(root, tracked):
    """Return one problem line for each runbook path a docs/ops Markdown file names that is not tracked at HEAD."""
    problems = []
    for name in sorted(tracked):
        if not (name.startswith(RUNBOOK_SCAN_PREFIX) and name.endswith('.md')):
            continue
        try:
            text = head_blob(root, name).decode('utf-8')
        except UnicodeDecodeError as error:
            fail(f'unreadable runbook-link source {name} at HEAD: {error}')
        for token in sorted(set(RUNBOOK_TOKEN.findall(text))):
            target = posixpath.normpath(token if token.startswith('docs/')
                                        else posixpath.join(posixpath.dirname(name), token))
            if target not in tracked:
                problems.append(f'{name} names runbook {token} (missing at HEAD: {target})')
    return problems


def check(root=REPO):
    """Return (problems, read_count, write_count, tasks, boundaries); raise GateError on unreadable input."""
    root = Path(root).resolve()
    tracked, directories = head_listing(root)
    tasks = load_catalogue(root, DECLARATIONS, 'PRODUCT_TASK_DECLARATIONS', 'tasks')
    boundaries = load_catalogue(root, BOUNDARIES, 'PRODUCT_TASK_BOUNDARIES', 'boundaries')
    reads, writes = [], []
    for entry in tasks:
        if not isinstance(entry, dict) or not isinstance(entry.get('id'), str):
            fail('task entry must be an object with a string id')
        declared(entry['id'], entry, reads, writes)
    for entry in boundaries:
        if not isinstance(entry, dict) or not isinstance(entry.get('package'), str):
            fail('boundary entry must be an object with a string package')
        declared(entry['package'], entry, reads, writes)
    if not reads:
        fail('no declared read paths; an empty declaration cannot pass')
    problems = []
    for owner, field, path in reads:
        if any(char in GLOB_CHARS for char in path) or path.startswith('/') or '..' in path.split('/'):
            problems.append(f'{owner} {field} {path} (not an exact repository path)')
        elif path not in tracked and path not in RETIRED_PATHS:
            problems.append(f'{owner} {field} {path} (missing at HEAD)')
    for owner, field, path in writes:
        if any(char in GLOB_CHARS for char in path) or path.startswith('/') or '..' in path.split('/'):
            problems.append(f'{owner} {field} {path} (not an exact repository path)')
        elif path in directories:
            problems.append(f'{owner} {field} {path} (names a directory at HEAD)')
        elif posixpath.dirname(path) and posixpath.dirname(path) not in directories:
            problems.append(f'{owner} {field} {path} (parent directory missing at HEAD)')
    problems.extend(runbook_link_problems(root, tracked))
    return problems, len(reads), len(writes), len(tasks), len(boundaries)


def selftest():
    """Hostile and clean declaration repositories; returns the failed case names."""
    failures = []
    made = []

    def build(reads, writes, tasks=True, extra=None):
        tmp = tempfile.mkdtemp(prefix='declared-paths-selftest-')
        made.append(tmp)
        git = ['git', '-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid',
               '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-C', tmp]
        subprocess.run(['git', 'init', '-q', tmp], check=True)
        (Path(tmp) / 'docs/product').mkdir(parents=True)
        (Path(tmp) / 'present.txt').write_text('x\n')
        entry = {'input_paths': reads, 'write_paths': writes}
        task = {'id': 'T1', **entry}
        boundary = {'package': 'P1', **entry}
        (Path(tmp) / DECLARATIONS).write_text(json.dumps({
            'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [task] if tasks else []}))
        (Path(tmp) / BOUNDARIES).write_text(json.dumps({
            'schema_version': 1, 'kind': 'PRODUCT_TASK_BOUNDARIES', 'boundaries': [boundary]}))
        for relative, text in (extra or {}).items():
            (Path(tmp) / relative).parent.mkdir(parents=True, exist_ok=True)
            (Path(tmp) / relative).write_text(text)
        subprocess.run(git + ['add', '-A'], check=True, capture_output=True)
        subprocess.run(git + ['commit', '-q', '-m', 'fixture'], check=True, capture_output=True)
        return tmp

    def problems_for(reads, writes):
        return check(build(reads, writes))[0]

    clean = ['present.txt'], ['docs/product/out.txt']
    if problems_for(*clean):
        failures.append('a resolvable declaration is clean')
    if not any('missing at HEAD' in p for p in problems_for(['absent.txt'], clean[1])):
        failures.append('a read path missing at HEAD is a problem')
    if not any('not an exact repository path' in p for p in problems_for(['*.txt'], clean[1])):
        failures.append('a glob read path is refused')
    if not any('not an exact repository path' in p for p in problems_for(clean[0], ['../escape.txt'])):
        failures.append('a parent-escaping write path is refused')
    if not any('names a directory' in p for p in problems_for(clean[0], ['docs/product'])):
        failures.append('a write path naming a directory is a problem')
    if not any('parent directory missing' in p for p in problems_for(clean[0], ['nodir/out.txt'])):
        failures.append('a write path with no HEAD parent is a problem')
    def runbook_problems(extra):
        return check(build(*clean, extra=extra))[0]

    docs_ok = {'docs/ops/RUNBOOKS/A.md': '# a\n',
               'docs/ops/INDEX.md': 'see `docs/ops/RUNBOOKS/A.md` and [a](RUNBOOKS/A.md#top) and `RUNBOOKS/A.md`\n'}
    if runbook_problems(docs_ok):
        failures.append('resolvable runbook links are clean')
    if not any('names runbook' in p for p in runbook_problems({**docs_ok, 'docs/ops/INDEX.md': 'see `docs/ops/RUNBOOKS/GONE.md`\n'})):
        failures.append('a root-relative runbook link to a missing file is a problem')
    if not any('names runbook' in p for p in runbook_problems({**docs_ok, 'docs/ops/INDEX.md': '[x](RUNBOOKS/GONE.md)\n'})):
        failures.append('a relative runbook link to a missing file is a problem')
    if not any('names runbook' in p for p in runbook_problems({**docs_ok, 'docs/ops/INDEX.md': 'see `docs/ops/RUNBOOKS/a.md`\n'})):
        failures.append('a runbook link differing only in letter case is a problem')
    if runbook_problems({**docs_ok, 'docs/other/NOTE.md': 'see `docs/ops/RUNBOOKS/GONE.md`\n'}):
        failures.append('a file outside docs/ops is not scanned for runbook links')
    try:
        check(build(clean[0], clean[1], tasks=False))
        failures.append('an empty task catalogue cannot pass')
    except GateError:
        pass
    finally:
        for tmp in made:
            shutil.rmtree(tmp, ignore_errors=True)
    return failures


def main(argv):
    if argv == ['--selftest']:
        failures = selftest()
        for name in failures:
            print(f'check-declared-paths-exist: SELFTEST FAIL {name}')
        if failures:
            return 1
        print('check-declared-paths-exist: SELFTEST PASS 12 hostile and clean repositories classified')
        return 0
    root = REPO
    if argv[:1] == ['--root'] and len(argv) == 2:
        root = Path(argv[1])
    elif argv:
        print('usage: check-declared-paths-exist.py [--root DIR]', file=sys.stderr)
        return 2
    try:
        problems, reads, writes, tasks, boundaries = check(root)
    except GateError as error:
        print(f'FAIL: declared-path gate cannot run: {error}')
        return 2
    for problem in problems:
        print('FAIL: declared path not resolvable at HEAD: ' + problem)
    if problems:
        print(f'FAIL: {len(problems)} declared path problem(s) across {tasks} tasks and {boundaries} boundaries')
        return 1
    print(f'PASS: {reads} declared read paths exist at HEAD; {writes} write paths have HEAD parent directories '
          f'({tasks} tasks, {boundaries} boundaries)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
