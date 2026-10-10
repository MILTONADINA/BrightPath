"""Lossless compact transport cannot replace product authority validation."""
import copy
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
from pathlib import Path
from scripts.masterpiece import graph_product_compact as compact
from scripts.masterpiece import graph_product_declarations as product


def refuse(message):
    raise ValueError(message)


class CompactProductTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        source = 'docs/product/PRODUCT_DEVELOPMENT_PLAN.md'
        content = '\n'.join(['criterion-marker'] + ['trace-' + name for name in sorted(product.TRACE)]).encode()
        digest = hashlib.sha256(content).hexdigest()
        inputs = sorted({source, *product.RECIPE_SOURCES['CANONICAL-SPECIFICATION-V1']})
        for relative in inputs:
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content if relative == source else b'fixed verification input\n')
        trace = {name: {'path': source, 'sha256': digest, 'anchor': 'trace-' + name}
                 for name in product.TRACE}
        self.value = {'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [{
            'id': 'PRODUCT-D1-EXAMPLE', 'title': 'Prepare exact specification',
            'work_kind': 'PRODUCT_DEVELOPMENT_DECLARATION', 'package': 'D1',
            'authority': 'engineering', 'requires': ['GRAPH-SETUP'],
            'requirement_ids': ['BP-EXAMPLE-001'],
            'ac_map': [{'requirement_id': 'BP-EXAMPLE-001', 'acceptance_id': 'BP-EXAMPLE-AC-001',
                        'verification': {'path': source, 'sha256': digest, 'anchor': 'criterion-marker'}}],
            'input_paths': inputs, 'write_paths': sorted(product.SPECIFICATION_PATHS),
            'trace': trace, 'verification_recipe': 'CANONICAL-SPECIFICATION-V1'}]}
        self.nodes = {key: {'id': key, 'kind': kind, 'authority': 'engineering', 'payload': {}}
                      for key, kind in [('D1', 'task'), ('GRAPH-SETUP', 'task'),
                                        ('BLUEPRINT-SEMANTICS', 'gate'),
                                        ('BP-EXAMPLE-001', 'requirement'), ('BP-EXAMPLE-AC-001', 'acceptance')]}
        self.nodes['BP-EXAMPLE-001']['payload'] = {'acceptance_ids': 'BP-EXAMPLE-AC-001', 'disposition': 'PENDING_OWNER_DECISION'}
        self.nodes['BP-EXAMPLE-AC-001']['payload'] = {'requirement_ids': ['BP-EXAMPLE-001']}
        self.boundaries = (product.PackageBoundary('D1', 'engineering', ('BP-EXAMPLE-001',),
            tuple(inputs), tuple(sorted(product.SPECIFICATION_PATHS)),
            product.SourceRef(source, digest, 'trace-decision'), ('GRAPH-SETUP',)),)
        self.prerequisites = {'D1': {'BLUEPRINT-SEMANTICS'}}

    def validate(self, value):
        return product.validate_catalogue(value, root=self.root, nodes=self.nodes,
            prerequisites=self.prerequisites, boundaries=self.boundaries)

    def test_roundtrip_and_actual_paired_unpaired_validation(self):
        factored = compact.compact(self.value)
        self.assertEqual(compact.expand(factored, refuse), self.value)
        self.assertEqual(self.validate(factored).canonical_json, self.validate(self.value).canonical_json)
        self.assertEqual(product.unpaired_sources(factored, None, root=self.root,
            nodes=self.nodes, prerequisites=self.prerequisites),
            product.unpaired_sources(self.value, None, root=self.root,
                nodes=self.nodes, prerequisites=self.prerequisites))

    def test_authority_hash_scope_recipe_and_duplicate_ac_still_refuse(self):
        def duplicate(value):
            second = copy.deepcopy(value['tasks'][0]);second['id'] = 'PRODUCT-D1-DUPLICATE';value['tasks'].append(second)
        changes = [lambda x: x['tasks'][0].update(authority='owner'),
                   lambda x: x['tasks'][0]['trace']['outcome'].update(sha256='0' * 64),
                   lambda x: x['tasks'][0].update(write_paths=['backend/src/unauthorized.ts']),
                   lambda x: x['tasks'][0].update(verification_recipe='CANONICAL-BACKEND-V1'),
                   lambda x: x['tasks'][0].update(requires=[]), duplicate]
        for index, change in enumerate(changes):
            with self.subTest(mutation=index):
                value = copy.deepcopy(self.value);change(value)
                with self.assertRaises(ValueError):self.validate(compact.compact(value))

    def test_invalid_and_ambiguous_table_references_refuse(self):
        changes = [lambda x: x.update(schema_version=2.0),
                   lambda x: x.update(approved=True),
                   lambda x: x['tables'].update(commands=[]),
                   lambda x: x['tables']['paths'].append(x['tables']['paths'][0]),
                   lambda x: x['tables']['paths'].append('unused-path'),
                   lambda x: x['tables']['references'][0].update(path=True),
                   lambda x: x['tables']['references'][0].update(path=-1),
                   lambda x: x['tables']['references'][0].update(path=10 ** 12),
                   lambda x: x['tasks'][0]['ac_map'].__setitem__(0, [0, 0]),
                   lambda x: x['tasks'][0]['ac_map'].__setitem__(0, [True, 0, 0]),
                   lambda x: x['tasks'][0]['ac_map'].__setitem__(0, [0, -1, 0]),
                   lambda x: x['tasks'][0]['ac_map'].__setitem__(0, [0, 0, 10 ** 12])]
        for index, change in enumerate(changes):
            with self.subTest(mutation=index):
                value = compact.compact(self.value);change(value)
                with self.assertRaises(ValueError):compact.expand(value, refuse)

    def test_hostile_amplification_is_refused_before_full_expansion(self):
        value = compact.compact(self.value)
        value['tables']['paths'][0] = 'x' * 100_000
        value['tasks'][0]['input_paths'] = [0] * 1000
        self.assertLess(len(json.dumps(value).encode()), compact.MAX_COMPACT_BYTES)
        with self.assertRaisesRegex(ValueError, 'expansion exceeds its finite byte bound'):
            compact.expand(value, refuse)

    def test_oversized_input_refuses_before_table_walk(self):
        value = compact.compact(self.value)
        value['tables']['paths'][0] = 'x' * (compact.MAX_COMPACT_BYTES + 1)
        with self.assertRaisesRegex(ValueError, 'input exceeds its finite byte bound'):
            compact.expand(value, refuse)

    def test_raw_bound_is_the_closed_catalogue_file_bound(self):
        from scripts.masterpiece import graph_workspace
        self.assertEqual(compact.MAX_COMPACT_BYTES, 8 * 1024 * 1024)
        self.assertEqual(compact.MAX_COMPACT_BYTES, graph_workspace.CATALOGUE_FILE_BYTES)
        self.assertEqual(compact.MAX_EXPANDED_BYTES, 16 * 1024 * 1024)

    def large_literal(self, size):
        value = compact.compact(self.value)
        value['tables']['paths'].append('x' * size)
        value['tasks'][0]['input_paths'].append(len(value['tables']['paths']) - 1)
        return value

    def test_catalogue_above_former_two_mib_raw_bound_expands_losslessly(self):
        value = self.large_literal(3 * 1024 * 1024)
        self.assertGreater(len(json.dumps(value, separators=(',', ':')).encode()), 2 * 1024 * 1024)
        expanded = compact.expand(value, refuse)
        self.assertEqual(expanded['tasks'][0]['input_paths'][-1], 'x' * (3 * 1024 * 1024))

    def test_raw_input_above_eight_mib_refuses_before_expansion(self):
        value = self.large_literal(8 * 1024 * 1024 + 1)
        with mock.patch.object(compact.copy, 'deepcopy', side_effect=AssertionError('allocated before preflight')):
            with self.assertRaisesRegex(ValueError, 'input exceeds its finite byte bound'):
                compact.expand(value, refuse)

    def test_repeated_ac_object_syntax_is_charged_before_materialization(self):
        value = compact.compact(self.value)
        value['tables'] = {'paths': ['p'], 'requirements': ['r'], 'acceptances': ['a'],
            'references': [{'path': 0, 'sha256': 'h', 'anchor': 'x'}]}
        task = value['tasks'][0]
        task.update(input_paths=[0], write_paths=[0], requirement_ids=[0],
                    trace={name: 0 for name in product.TRACE}, ac_map=[[0, 0, 0]] * 210_000)
        self.assertLess(len(json.dumps(value, separators=(',', ':')).encode()), compact.MAX_COMPACT_BYTES)
        with mock.patch.object(compact.copy, 'deepcopy', side_effect=AssertionError('allocated before preflight')):
            with self.assertRaisesRegex(ValueError, 'expansion exceeds its finite byte bound'):
                compact.expand(value, refuse)

    def test_fresh_process_missing_helper_preserves_v1_and_refuses_v2(self):
        from scripts.masterpiece import graph_tasks
        isolated = self.root / 'isolated'
        package = isolated / 'scripts' / 'masterpiece'
        package.mkdir(parents=True)
        for directory in [isolated / 'scripts', package]:
            (directory / '__init__.py').write_text('')
        shutil.copyfile(product.__file__, package / 'graph_product_declarations.py')
        shutil.copyfile(graph_tasks.__file__, package / 'graph_tasks.py')
        bound = self.boundaries[0]
        context = {'root': str(self.root), 'v1': self.value, 'v2': compact.compact(self.value),
            'nodes': self.nodes, 'prerequisites': {'D1': ['BLUEPRINT-SEMANTICS']},
            'boundary': {**vars(bound), 'source': vars(bound.source)}}
        subject = isolated / 'context.json'
        subject.write_text(json.dumps(context))
        script = """
import json,sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from scripts.masterpiece import graph_product_declarations as p
c=json.loads(Path(sys.argv[2]).read_text());b=c['boundary']
boundary=p.PackageBoundary(b['package'],b['authority'],tuple(b['requirement_ids']),
    tuple(b['input_paths']),tuple(b['write_paths']),p.SourceRef(**b['source']),tuple(b['requires']))
assert p.validate_catalogue(c['v1'],root=Path(c['root']),nodes=c['nodes'],
    prerequisites={k:set(v) for k,v in c['prerequisites'].items()},boundaries=(boundary,)).canonical_json
assert p.expand_catalogue(None) is None
try:
    p.expand_catalogue(c['v2'])
except ValueError as failure:
    assert 'decoder unavailable' in str(failure)
else:
    raise AssertionError('v2 silently survived a missing decoder')
"""
        result = subprocess.run([sys.executable, '-I', '-c', script, str(isolated), str(subject)],
                                capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == '__main__':
    unittest.main()
