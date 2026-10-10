"""Lossless closed v2 factoring for product declarations; no new authority.

Canonical v1 validation remains authoritative after expansion. Tables encode
only repeated literals. They cannot add fields, approve requirements or supply
commands. Actual index bytes remain part of the graph's retained source closure.
"""
from __future__ import annotations
import copy
import json

TABLES = frozenset({'paths', 'references', 'requirements', 'acceptances'})
TASK_FIELDS = frozenset({'id', 'title', 'work_kind', 'package', 'authority',
    'requires', 'requirement_ids', 'ac_map', 'input_paths', 'write_paths',
    'trace', 'verification_recipe'})
BOUNDARY_FIELDS = frozenset({'package', 'authority', 'requires',
    'requirement_ids', 'input_paths', 'write_paths', 'source'})
TRACE_FIELDS = frozenset({'approved_spec', 'outcome', 'decision',
    'verification', 'production_signal', 'recovery'})
# Raw compact bytes equal the per-path catalogue bound in graph_workspace.
MAX_COMPACT_BYTES = 8 * 1024 * 1024
MAX_EXPANDED_BYTES = 16 * 1024 * 1024


def expand(value, fail):
    """Return an equivalent v1 value; reject every malformed present v2 table."""
    if not isinstance(value, dict) or value.get('schema_version') != 2:
        return value
    if type(value['schema_version']) is not int:
        fail('compact schema version must be an integer')
    encoded_size = len(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode())
    if encoded_size > MAX_COMPACT_BYTES:
        fail('compact product input exceeds its finite byte bound')
    kind = value.get('kind')
    collection = {'PRODUCT_TASK_DECLARATIONS': 'tasks',
                  'PRODUCT_TASK_BOUNDARIES': 'boundaries'}.get(kind)
    if collection is None or set(value) != {'schema_version', 'kind', 'tables', collection}:
        fail('closed compact product envelope required')
    tables = value['tables']
    if not isinstance(tables, dict) or set(tables) != TABLES:
        fail('closed compact product tables required')
    for name, items in tables.items():
        if not isinstance(items, list):
            fail('compact table must be a list: ' + name)
        keys = []
        for item in items:
            if name == 'references':
                if (not isinstance(item, dict) or set(item) != {'path', 'sha256', 'anchor'}
                        or type(item['path']) is not int
                        or not isinstance(item['sha256'], str)
                        or not isinstance(item['anchor'], str)):
                    fail('closed compact source reference required')
            elif not isinstance(item, str) or not item.strip():
                fail('compact literal must be a nonempty string')
            keys.append(json.dumps(item, sort_keys=True, ensure_ascii=False, separators=(',', ':')))
        if len(keys) != len(set(keys)):
            fail('duplicate compact literal: ' + name)
    used = {name: set() for name in tables}

    def item(name, index):
        if type(index) is not int or index < 0 or index >= len(tables[name]):
            fail('invalid compact ' + name + ' index')
        used[name].add(index)
        return tables[name][index]

    def source(index):
        ref = item('references', index)
        return {**ref, 'path': item('paths', ref['path'])}

    def indices(name, items):
        if not isinstance(items, list):
            fail('compact index array required')
        return [item(name, index) for index in items]

    def string_size(value):
        if not isinstance(value, str) or not value.strip():
            fail('compact scalar must be a nonempty string')
        # Match the authoritative canonical v1 ensure_ascii=True encoding.
        return len(json.dumps(value, ensure_ascii=True).encode('ascii'))

    def object_size(fields):
        return 2 + max(0, len(fields) - 1) + sum(string_size(key) + 1 + size for key, size in fields.items())

    def array_size(sizes):
        result, count = 2, 0
        for size in sizes:
            result += size + bool(count)
            count += 1
            if result > MAX_EXPANDED_BYTES:
                fail('compact product expansion exceeds its finite byte bound')
        return result

    def index_array_size(name, values):
        if not isinstance(values, list):
            fail('compact index array required')
        return array_size(string_size(item(name, index)) for index in values)

    def reference_size(index):
        ref = item('references', index)
        return object_size({'path': string_size(item('paths', ref['path'])),
                            'sha256': string_size(ref['sha256']), 'anchor': string_size(ref['anchor'])})

    entries = value[collection]
    if not isinstance(entries, list) or not entries:
        fail('nonempty compact product collection required')
    # Complete type/index/size traversal occurs BEFORE deepcopy or expansion.
    # Every introduced key, punctuation byte and array separator is charged.
    total = object_size({'schema_version': 1, 'kind': string_size(kind), collection: 2})
    for ordinal, entry in enumerate(entries):
        expected = TASK_FIELDS if collection == 'tasks' else BOUNDARY_FIELDS
        if not isinstance(entry, dict) or (set(entry) not in (expected, expected | {'generated_contract'}) if collection == 'tasks' else set(entry) != expected):
            fail('closed compact product entry required')
        measured = {}
        for key in expected - {'requires', 'requirement_ids', 'input_paths', 'write_paths', 'source', 'trace', 'ac_map'}:
            measured[key] = string_size(entry[key])
        if not isinstance(entry['requires'], list):
            fail('compact requires must be a string array')
        measured['requires'] = array_size(string_size(value) for value in entry['requires'])
        for key in ('input_paths', 'write_paths'):
            measured[key] = index_array_size('paths', entry[key])
        measured['requirement_ids'] = index_array_size('requirements', entry['requirement_ids'])
        if collection == 'boundaries':
            measured['source'] = reference_size(entry['source'])
        else:
            if not isinstance(entry['trace'], dict) or set(entry['trace']) != TRACE_FIELDS:
                fail('closed compact trace required')
            measured['trace'] = object_size({key: reference_size(index) for key, index in entry['trace'].items()})
            if not isinstance(entry['ac_map'], list):
                fail('compact acceptance array required')
            def acceptance_sizes():
                for triple in entry['ac_map']:
                    if not isinstance(triple, list) or len(triple) != 3:
                        fail('exact compact acceptance triple required')
                    req, ac, ref = triple
                    yield object_size({'requirement_id': string_size(item('requirements', req)),
                        'acceptance_id': string_size(item('acceptances', ac)), 'verification': reference_size(ref)})
            measured['ac_map'] = array_size(acceptance_sizes())
        if 'generated_contract' in entry:
            generated = entry['generated_contract']
            if not isinstance(generated, dict) or set(generated) != {'kind', 'catalogue'}:
                fail('closed compact generated contract required')
            measured['generated_contract'] = object_size({'kind': string_size(generated['kind']),
                'catalogue': reference_size(generated['catalogue'])})
        total += object_size(measured) + bool(ordinal)
        if total > MAX_EXPANDED_BYTES:
            fail('compact product expansion exceeds its finite byte bound')
    if any(used[name] != set(range(len(items))) for name, items in tables.items()):
        fail('unused compact literal is not an admitted input')

    expanded = []
    for entry in entries:
        expected = TASK_FIELDS if collection == 'tasks' else BOUNDARY_FIELDS
        if not isinstance(entry, dict) or (set(entry) not in (expected, expected | {'generated_contract'}) if collection == 'tasks' else set(entry) != expected):
            fail('closed compact product entry required')
        row = copy.deepcopy(entry)
        for name in ('input_paths', 'write_paths'):
            row[name] = indices('paths', entry[name])
        row['requirement_ids'] = indices('requirements', entry['requirement_ids'])
        if collection == 'boundaries':
            row['source'] = source(entry['source'])
        else:
            if not isinstance(entry['trace'], dict) or set(entry['trace']) != TRACE_FIELDS:
                fail('closed compact trace required')
            row['trace'] = {name: source(index) for name, index in entry['trace'].items()}
            if not isinstance(entry['ac_map'], list):
                fail('compact acceptance array required')
            row['ac_map'] = []
            for triple in entry['ac_map']:
                if not isinstance(triple, list) or len(triple) != 3:
                    fail('exact compact acceptance triple required')
                req, ac, ref = triple
                row['ac_map'].append({'requirement_id': item('requirements', req),
                    'acceptance_id': item('acceptances', ac), 'verification': source(ref)})
        if 'generated_contract' in entry:
            row['generated_contract'] = {'kind': entry['generated_contract']['kind'], 'catalogue': source(entry['generated_contract']['catalogue'])}
        expanded.append(row)
    if any(used[name] != set(range(len(items))) for name, items in tables.items()):
        fail('unused compact literal is not an admitted input')
    return {'schema_version': 1, 'kind': kind, collection: expanded}


def compact(value):
    """Deterministically factor a v1 object without changing any semantic value."""
    if type(value.get('schema_version')) is not int or value.get('schema_version') != 1:
        raise ValueError('only canonical v1 product objects can be factored')
    result = copy.deepcopy(value)
    collection = {'PRODUCT_TASK_DECLARATIONS': 'tasks',
                  'PRODUCT_TASK_BOUNDARIES': 'boundaries'}[value['kind']]
    tables = {key: [] for key in ('paths', 'references', 'requirements', 'acceptances')}
    lookup = {key: {} for key in tables}

    def intern(name, value):
        key = json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
        if key not in lookup[name]:
            lookup[name][key] = len(tables[name])
            tables[name].append(value)
        return lookup[name][key]

    def source(ref):
        return intern('references', {**ref, 'path': intern('paths', ref['path'])})

    for row in result[collection]:
        for name in ('input_paths', 'write_paths'):
            row[name] = [intern('paths', path) for path in row[name]]
        row['requirement_ids'] = [intern('requirements', rid) for rid in row['requirement_ids']]
        if collection == 'boundaries':
            row['source'] = source(row['source'])
        else:
            row['trace'] = {key: source(ref) for key, ref in row['trace'].items()}
            row['ac_map'] = [[intern('requirements', ac['requirement_id']),
                intern('acceptances', ac['acceptance_id']), source(ac['verification'])]
                for ac in row['ac_map']]
        if 'generated_contract' in row:
            row['generated_contract']['catalogue'] = source(row['generated_contract']['catalogue'])
    result.update(schema_version=2, tables=tables)
    return result
