"""Fixture proofs for scripts/check-declared-paths-exist.py (INV-VERIFY-083).

Each case builds a real git repository whose HEAD is committed, writes both
product catalogues into it, and runs the gate's own check()/main() against it.
"""
# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_declared_paths_exist.DeclaredPathsTests.test_uncommitted_catalogue_edit_does_not_change_verdict
import contextlib
import importlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent
GATE_PATH = REPO / 'scripts' / 'check-declared-paths-exist.py'
spec = importlib.util.spec_from_file_location('check_declared_paths_exist', GATE_PATH)
assert spec is not None and spec.loader is not None
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
sys.path.insert(0, str(REPO / 'scripts' / 'masterpiece'))
compact = importlib.import_module('product_compact')

TRACE = ('approved_spec', 'outcome', 'decision', 'verification', 'production_signal', 'recovery')
TASKS_PATH = 'docs/product/PRODUCT_DEVELOPMENT_TASKS.json'
BOUNDARIES_PATH = 'docs/product/PRODUCT_TASK_BOUNDARIES.json'


def reference(path):
    return {'path': path, 'sha256': '0' * 64, 'anchor': 'anchor'}


def task(identifier, inputs, writes=('src/new.ts',), trace_path='docs/spec.md'):
    return {
        'id': identifier, 'title': 'fixture task', 'work_kind': 'PRODUCT_DEVELOPMENT_DECLARATION',
        'package': 'D1', 'authority': 'engineering', 'requires': [],
        'requirement_ids': ['REQ-1'],
        'ac_map': [{'requirement_id': 'REQ-1', 'acceptance_id': 'AC-1', 'verification': reference(trace_path)}],
        'input_paths': list(inputs), 'write_paths': list(writes),
        'trace': {name: reference(trace_path) for name in TRACE},
        'verification_recipe': 'CANONICAL-BACKEND-V1',
    }


def boundary(package, inputs, writes=('src/new.ts',), source='docs/spec.md'):
    return {
        'package': package, 'authority': 'engineering', 'requires': [],
        'requirement_ids': ['REQ-1'], 'input_paths': list(inputs), 'write_paths': list(writes),
        'source': reference(source),
    }


def git(root, *args):
    subprocess.run(['git', '-C', str(root), '-c', 'user.name=t', '-c', 'user.email=t@t',
                    '-c', 'commit.gpgsign=false', *args], check=True, capture_output=True)


class DeclaredPathsTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        git(self.root, 'init', '-q')
        for relative in ('src/a.ts', 'docs/spec.md', 'docs/ref.md'):
            (self.root / relative).parent.mkdir(parents=True, exist_ok=True)
            (self.root / relative).write_text('content of ' + relative + '\n')
        (self.root / 'docs' / 'product').mkdir(parents=True)
        self.commit()
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts', 'docs/spec.md'])]
        self.boundaries = [boundary('D1', ['src/a.ts'])]
        self.write_catalogues()

    def commit(self, message='fixture'):
        git(self.root, 'add', '-A')
        git(self.root, 'commit', '-q', '--allow-empty', '-m', message)

    def commit_catalogues_only(self):
        git(self.root, 'add', '-A', '--', 'docs/product')
        git(self.root, 'commit', '-q', '--allow-empty', '-m', 'declarations only')

    def write_catalogues(self, tasks=None, boundaries=None, version=1, commit=True):
        tasks = self.tasks if tasks is None else tasks
        boundaries = self.boundaries if boundaries is None else boundaries
        product = self.root / 'docs' / 'product'
        for name, kind, collection, entries in (
                ('PRODUCT_DEVELOPMENT_TASKS.json', 'PRODUCT_TASK_DECLARATIONS', 'tasks', tasks),
                ('PRODUCT_TASK_BOUNDARIES.json', 'PRODUCT_TASK_BOUNDARIES', 'boundaries', boundaries)):
            value = {'schema_version': 1, 'kind': kind, collection: entries}
            if version == 2:
                value = compact.compact(value)
            (product / name).write_text(json.dumps(value))
        if commit:
            self.commit('declarations')

    def run_main(self):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = gate.main(['--root', str(self.root)])
        return code, output.getvalue()

    def test_clean_declarations_pass(self):
        problems, reads, writes, tasks, boundaries = gate.check(self.root)
        self.assertEqual(problems, [])
        self.assertEqual((tasks, boundaries), (1, 1))
        code, text = self.run_main()
        self.assertEqual(code, 0, text)
        self.assertIn('PASS: ', text)

    def test_declared_input_missing_at_head_fails_with_task_id(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts', 'src/gone.ts'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE input_paths src/gone.ts (missing at HEAD)', text)

    def test_declared_source_and_trace_references_are_checked(self):
        self.boundaries = [boundary('D1', ['src/a.ts'], source='docs/gone-source.md')]
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts'], trace_path='docs/gone-trace.md')]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('D1 source docs/gone-source.md (missing at HEAD)', text)
        self.assertIn('PRODUCT-X-ONE trace.approved_spec docs/gone-trace.md (missing at HEAD)', text)

    def test_retired_graph_paths_are_exempt_but_no_other_missing_path_is(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts', *sorted(gate.RETIRED_PATHS)])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 0, text)
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts', 'scripts/masterpiece/graph_other.py'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE input_paths scripts/masterpiece/graph_other.py (missing at HEAD)', text)

    def test_uncommitted_file_does_not_satisfy_head(self):
        (self.root / 'src' / 'uncommitted.ts').write_text('not committed\n')
        self.tasks = [task('PRODUCT-X-ONE', ['src/uncommitted.ts'])]
        self.write_catalogues(commit=False)
        self.commit_catalogues_only()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE input_paths src/uncommitted.ts (missing at HEAD)', text)

    def test_uncommitted_catalogue_edit_does_not_change_verdict(self):
        self.write_catalogues(tasks=[task('PRODUCT-X-ONE', ['src/a.ts', 'src/gone.ts'])], commit=False)
        problems, _, _, _, _ = gate.check(self.root)
        self.assertEqual(problems, [])
        code, text = self.run_main()
        self.assertEqual(code, 0, text)
        (self.root / TASKS_PATH).write_text('{not json')
        code, text = self.run_main()
        self.assertEqual(code, 0, text)

    def test_locally_deleted_catalogue_does_not_fail_valid_head(self):
        (self.root / TASKS_PATH).unlink()
        (self.root / BOUNDARIES_PATH).unlink()
        code, text = self.run_main()
        self.assertEqual(code, 0, text)

    def test_working_tree_deletion_does_not_fail_a_committed_file(self):
        (self.root / 'src' / 'a.ts').unlink()
        code, text = self.run_main()
        self.assertEqual(code, 0, text)

    def test_glob_declaration_is_refused(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/*.ts'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('src/*.ts (not an exact repository path)', text)

    def test_empty_declarations_fail_closed(self):
        self.boundaries = [boundary('D1', ['src/a.ts'])]
        self.tasks = []
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 2, text)
        self.assertIn('cannot run', text)

    def test_empty_declared_input_list_fails_closed(self):
        self.tasks = [task('PRODUCT-X-ONE', [])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 2, text)

    def test_unreadable_or_malformed_input_fails_closed(self):
        product = self.root / 'docs' / 'product'
        (product / 'PRODUCT_DEVELOPMENT_TASKS.json').write_text('{not json')
        self.commit('malformed catalogue')
        code, text = self.run_main()
        self.assertEqual(code, 2, text)
        git(self.root, 'rm', '-q', '--', TASKS_PATH)
        self.commit('catalogue removed')
        code, text = self.run_main()
        self.assertEqual(code, 2, text)

    def test_non_repository_root_fails_closed(self):
        bare = tempfile.TemporaryDirectory()
        self.addCleanup(bare.cleanup)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = gate.main(['--root', bare.name])
        self.assertEqual(code, 2, output.getvalue())

    def test_compacted_v2_declaration_missing_path_fails_with_task_id(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts', 'src/gone.ts'])]
        self.write_catalogues(version=2)
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE input_paths src/gone.ts (missing at HEAD)', text)

    def test_write_path_with_missing_parent_directory_fails(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts'], writes=['nodir/new.ts'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE write_paths nodir/new.ts (parent directory missing at HEAD)', text)

    def test_write_path_creating_a_new_file_in_an_existing_directory_passes(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts'], writes=['src/new.ts'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 0, text)

    def test_write_path_naming_an_existing_directory_fails(self):
        self.tasks = [task('PRODUCT-X-ONE', ['src/a.ts'], writes=['src'])]
        self.write_catalogues()
        code, text = self.run_main()
        self.assertEqual(code, 1, text)
        self.assertIn('PRODUCT-X-ONE write_paths src (names a directory at HEAD)', text)


if __name__ == '__main__':
    unittest.main()
