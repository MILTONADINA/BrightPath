"""Read-only semantic comparison for the independently reviewed PR 918 head."""
import csv
import io
import json
import subprocess


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def source(ref, path):
    return git('show', f'{ref}:{path}')


def differences(before, after, path=''):
    if type(before) is not type(after):
        yield path, before, after
    elif isinstance(before, dict):
        for key in sorted(before.keys() | after.keys()):
            if key not in before or key not in after:
                yield f'{path}/{key}', before.get(key), after.get(key)
            else:
                yield from differences(before[key], after[key], f'{path}/{key}')
    elif isinstance(before, list):
        if len(before) != len(after):
            yield path + '/length', len(before), len(after)
        for index in range(min(len(before), len(after))):
            yield from differences(before[index], after[index], f'{path}/{index}')
    elif before != after:
        yield path, before, after


def main():
    head = 'HEAD'
    base = git('merge-base', 'origin/dev', head).strip()
    print('REVIEW_HEAD ' + git('rev-parse', head).strip())
    print('REVIEW_BASE ' + base)
    print('DEV_TIP ' + git('rev-parse', 'origin/dev').strip())
    paths = git('diff', '--name-only', f'{base}...{head}').splitlines()
    print(f'DIFF_FILES {len(paths)}')
    floors = [p for p in paths if 'baseline' in p.lower() or 'ratchet' in p.lower()]
    print('CHANGED_BASELINE_OR_RATCHET_PATHS ' + json.dumps(floors))
    removed = git('diff', '--diff-filter=D', '--name-only', f'{base}...{head}').splitlines()
    print('DELETED_PATHS ' + json.dumps(removed))
    for path in paths:
        if not path.endswith('.json'):
            continue
        try:
            before = json.loads(source(base, path))
        except subprocess.CalledProcessError:
            continue
        after = json.loads(source(head, path))
        if path == 'scripts/masterpiece/reachable_files.json':
            print('REACHABLE_ADDED ' + json.dumps(sorted(set(after) - set(before))))
            print('REACHABLE_REMOVED ' + json.dumps(sorted(set(before) - set(after))))
            print(f'REACHABLE_SORTED {after == sorted(after)}')
            continue
        changes = list(differences(before, after))
        print(f'JSON_LEAF_CHANGES {path} {len(changes)}')
        for location, old, new in changes:
            print(json.dumps({'path': location, 'old': old, 'new': new}, ensure_ascii=False))
    register = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'
    before = list(csv.DictReader(io.StringIO(source(base, register))))
    after = list(csv.DictReader(io.StringIO(source(head, register))))
    cells = list(differences(before, after))
    print(f'REGISTER_CHANGED_CELLS {len(cells)}')
    for path, old, new in cells:
        index = int(path.split('/')[1])
        print(f'REGISTER_CELL {after[index]["requirement_id"]} {path.split("/")[-1]} {old}->{new}')
    packet = 'docs/evidence/owner-cells-packet-20261218/cells.patch'
    local_packet = git('diff', 'HEAD', '--', packet)
    print(f'OWNER_BOUND_PACKET_LOCAL_DIFF_EMPTY {not local_packet}')
    first = source(head, 'deploy/selfhost/practice/practice-root-core.cjs')
    second = source(head, 'backend/test/fixtures/canonical-mount/deploy/selfhost/practice/practice-root-core.cjs')
    print(f'CANONICAL_PRACTICE_COPY_IDENTICAL {first == second}')
    diff = git('diff', f'{base}...{head}', '--', 'scripts/ci-local-gates.sh')
    for line in diff.splitlines():
        if line.startswith(('-', '+')) and 'node_test_floor ' in line:
            print('GATE_FLOOR_DIFF ' + line)


if __name__ == '__main__':
    main()
