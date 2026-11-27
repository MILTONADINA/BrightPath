"""Tests for features/check_specs.py using a temp-dir fixture repo.

Run: python3 features/test_check_specs.py
Serves features/README.md "Spec-driven development rule" (DC-1): an anchor file
must be one of the task's write paths or a declared new path.
"""
import ast
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
CHECKER = HERE / 'check_specs.py'
SRC = CHECKER.read_text()


def _literal(name):
    for node in ast.parse(SRC).body:
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == name for t in node.targets
        ):
            return ast.literal_eval(node.value)
    raise KeyError(name)


HEADER = _literal('HEADER')
SECTIONS = _literal('SECTIONS')

WRITE = 'apps/portal/src/a.test.ts'


def build_repo(root: Path, anchor: str, write_paths=(WRITE,), new_paths=None):
    (root / 'docs/product').mkdir(parents=True)
    (root / 'features/anchors').mkdir(parents=True)
    catalogue = {
        'tables': {
            'paths': list(write_paths),
            'requirements': ['REQ-1'],
            'acceptances': ['AC-1'],
        },
        'tasks': [
            {'id': 'PRODUCT-D1-alpha', 'ac_map': [[0, 0, 0]], 'write_paths': []},
            {'id': 'PRODUCT-D2-alpha', 'ac_map': [[0, 0, 0]],
             'write_paths': list(range(len(write_paths)))},
        ],
    }
    (root / 'docs/product/PRODUCT_DEVELOPMENT_TASKS.json').write_text(json.dumps(catalogue))
    lines = ['# alpha', '']
    for h in HEADER:
        value = 'alpha' if h == 'BrightPath feature' else 'x'
        lines.append(f'**{h}:** {value}')
    lines.append('')
    for s in SECTIONS:
        lines += [f'## {s}', 'AC-1', '']
    (root / 'features/feature-01-alpha.md').write_text('\n'.join(lines))
    anchors = {
        'tasks': {
            'PRODUCT-D1-alpha': [{'requirement': 'REQ-1', 'acceptance': 'AC-1',
                                  'anchor': 'SPEC-CASE requirement-trace'}],
            'PRODUCT-D2-alpha': [{'requirement': 'REQ-1', 'acceptance': 'AC-1', 'anchor': anchor}],
        },
        'new_paths': new_paths or {},
    }
    (root / 'features/anchors/alpha.json').write_text(json.dumps(anchors))


def run(root: Path, *selectors: str):
    proc = subprocess.run([sys.executable, str(CHECKER), str(root), *selectors],
                          capture_output=True, text=True)
    return proc.returncode, json.loads(proc.stdout)


class CheckSpecsTests(unittest.TestCase):
    def fixture(self, anchor, **kw):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        build_repo(root, anchor, **kw)
        return root

    def test_exact_write_path_passes(self):
        root = self.fixture(f'VITEST-CASE {WRITE}::works')
        code, out = run(root)
        self.assertEqual((code, out['problems'], out['features']), (0, 0, 1), out)

    def test_new_path_exact_passes(self):
        new = 'apps/portal/src/new.test.ts'
        root = self.fixture(f'VITEST-CASE {new}::works', new_paths={'PRODUCT-D2-alpha': [new]})
        code, out = run(root)
        self.assertEqual((code, out['problems']), (0, 0), out)

    def test_file_path_is_not_a_directory_prefix(self):
        root = self.fixture('NODE-CASE docs/spec.md/fake-test.mjs::x', write_paths=('docs/spec.md',))
        code, out = run(root)
        self.assertEqual(code, 1, out)
        self.assertIn('outside write paths', out['first'][0])

    def test_extensionless_file_entry_is_not_a_prefix(self):
        root = self.fixture('NODE-CASE scripts/tool/x.mjs::x', write_paths=('scripts/tool',))
        code, out = run(root)
        self.assertEqual(code, 1, out)

    def test_explicit_trailing_slash_prefix_passes(self):
        root = self.fixture('NODE-CASE scripts/tool/x.mjs::x', write_paths=('scripts/tool/',))
        code, out = run(root)
        self.assertEqual((code, out['problems']), (0, 0), out)

    def test_unknown_selector_is_an_error(self):
        root = self.fixture(f'VITEST-CASE {WRITE}::works')
        code, out = run(root, 'DOES-NOT-EXIST')
        self.assertEqual(code, 1, out)
        self.assertEqual(out['features'], 0)
        self.assertIn('DOES-NOT-EXIST', out['first'][0])

    def test_unknown_selector_beside_known_still_fails(self):
        root = self.fixture(f'VITEST-CASE {WRITE}::works')
        code, out = run(root, 'alpha', 'nope')
        self.assertEqual(code, 1, out)
        self.assertIn('nope', out['first'][0])
        self.assertNotIn('alpha', out['first'][0])

    def test_known_selector_counts_checked(self):
        root = self.fixture(f'VITEST-CASE {WRITE}::works')
        code, out = run(root, 'alpha')
        self.assertEqual((code, out['features']), (0, 1), out)


if __name__ == '__main__':
    unittest.main()
