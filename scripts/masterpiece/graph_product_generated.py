"""Closed generated-output catalogue binding; no generator execution authority."""
import json
from hashlib import sha256
from pathlib import Path

KIND = 'GENERATED-CONTRACT-V1'
CATALOGUE = 'docs/product/GENERATED_CONTRACT_PATHS.json'
MAX_PATHS = 4096
MAX_CATALOGUE_BYTES = 512 * 1024


def resolve(task, *, root, bind, reference, fail):
    value = task.get('generated_contract')
    if value is None:
        return ()
    if (not isinstance(value, dict) or set(value) != {'kind', 'catalogue'}
            or value['kind'] != KIND or task.get('package') != 'D3'
            or task.get('verification_recipe') != 'CANONICAL-MULTISURFACE-V1'
            or not any(p.startswith(('backend/src/', 'packages/shared/')) for p in task.get('write_paths', []))):
        fail('generated contract requires the closed D3 multi-surface source-authoring boundary')
    source = value['catalogue']
    if (not isinstance(source, dict) or set(source) != {'path', 'sha256', 'anchor'}
            or source.get('path') != CATALOGUE or source.get('anchor') != KIND
            or source['path'] not in task['input_paths']):
        fail('generated contract requires its exact declared source catalogue')
    reference(source)
    raw, digest = bind(CATALOGUE)
    if raw is None or len(raw) > MAX_CATALOGUE_BYTES or digest != source['sha256']:
        fail('generated contract catalogue exceeds bounds or changed')

    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                fail('duplicate generated catalogue JSON key')
            result[key] = value
        return result
    try:
        catalogue = json.loads(raw, object_pairs_hook=pairs)
    except (UnicodeDecodeError, json.JSONDecodeError) as failure:
        fail('invalid generated catalogue encoding: ' + str(failure))
    if (not isinstance(catalogue, dict) or set(catalogue) != {'schema_version', 'kind', 'paths'}
            or type(catalogue['schema_version']) is not int or catalogue['schema_version'] != 1
            or catalogue['kind'] != KIND or not isinstance(catalogue['paths'], list)
            or not 1 <= len(catalogue['paths']) <= MAX_PATHS
            or any(not isinstance(p, str) for p in catalogue['paths'])
            or catalogue['paths'] != sorted(set(catalogue['paths']))):
        fail('closed sorted unique generated catalogue required')
    try:
        from scripts.masterpiece.graph_generated import generated_path
    except ModuleNotFoundError as failure:
        if failure.name != 'scripts.masterpiece.graph_generated':
            raise
        fail('generated publication adapter unavailable; restore its exact implementation')
    for path in catalogue['paths']:
        if not generated_path(path):
            fail('generated catalogue escaped its code-owned output namespace')
        bind(path, required=False)
    # The exact resolver and generator predicate are control inputs too.
    for path in ['scripts/masterpiece/graph_product_generated.py', 'scripts/masterpiece/graph_generated.py']:
        bind(path)
    return tuple(catalogue['paths'])
