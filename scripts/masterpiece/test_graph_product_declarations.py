"""Explicitly synthetic graph/source fixtures. Never install or mutate real state."""
import copy
from dataclasses import FrozenInstanceError, replace
from hashlib import sha256
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import graph_product_declarations as product
from scripts.masterpiece import graph_tasks as setup


class GeneratorPublicationTests(unittest.TestCase):
    """Prospective capture must preserve the default source containment boundary."""

    def test_default_and_same_byte_overrides_preserve_catalogue(self):
        from scripts.masterpiece import build_blueprint_task_catalog as catalogue
        root = Path(catalogue.__file__).resolve().parents[2]
        expected = (root / catalogue.CATALOG_PATH).read_bytes()
        for overrides in (None, {}, {catalogue.MANIFEST_PATH: (root / catalogue.MANIFEST_PATH).read_bytes()},
                          {catalogue.LEDGER_PATH: (root / catalogue.LEDGER_PATH).read_bytes()}):
            self.assertEqual(catalogue.catalogue_bytes(root, payloads=overrides), expected)

    def test_override_paths_and_value_types_are_closed(self):
        from scripts.masterpiece import build_blueprint_task_catalog as catalogue
        for relative in (catalogue.BLUEPRINT_PATH, catalogue.REGISTER_PATH, catalogue.PRODUCT_SPEC_PATH,
                         catalogue.CATALOG_PATH, '../outside.json', '/tmp/outside.json'):
            with self.subTest(path=relative), self.assertRaises(ValueError):
                catalogue.catalogue_bytes(payloads={relative: b'{}'})
        for value in (None, '{}', bytearray(b'{}'), {}, True):
            with self.subTest(value=type(value).__name__), self.assertRaises(ValueError):
                catalogue.catalogue_bytes(payloads={catalogue.MANIFEST_PATH: value})

    def fixture(self, base):
        from scripts.masterpiece import blueprint_reconciliation as blueprint
        from scripts.masterpiece.test_blueprint_reconciliation import BlueprintFixture
        fixture = BlueprintFixture(base)
        fixture.manifest.update(status='INCOMPLETE', independent_review=None)
        fixture.ledger_path.write_bytes(blueprint.incomplete_ledger_marker() + b'# Synthetic ledger\n')
        fixture.manifest['ledger'].update(status='INCOMPLETE',
            sha256=blueprint.sha256_bytes(fixture.ledger_path.read_bytes()))
        fixture.reseal()
        product = fixture.root / 'docs/product'
        product.mkdir()
        (product / 'PRODUCT_REQUIREMENT_REGISTER.csv').write_text(
            'requirement_id,acceptance_ids,source_refs,disposition\n'
            'BP-IMPORT-001,BP-IMPORT-AC-001,BLUEPRINT.md§0,PENDING_OWNER_DECISION\n')
        (product / 'PRODUCT_SPEC.md').write_text('Synthetic specification; no approval.\n')
        return fixture

    def test_prospective_binding_refuses_parent_symlink_escape(self):
        from scripts.masterpiece import build_blueprint_task_catalog as catalogue
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            fixture = self.fixture(base)
            outside = base / 'outside'
            outside.mkdir()
            original = fixture.root / 'docs/architecture/fixture-traceability.md'
            (outside / 'trace.md').write_bytes(original.read_bytes())
            (fixture.root / 'docs/linked').symlink_to(outside, target_is_directory=True)
            def redirect(value):
                if isinstance(value, dict):
                    if value.get('path') == 'docs/architecture/fixture-traceability.md':
                        value['path'] = 'docs/linked/trace.md'
                    for item in value.values():
                        redirect(item)
                elif isinstance(value, list):
                    for item in value:
                        redirect(item)
            redirect(fixture.manifest)
            fixture.reseal()
            for overrides in (None, {catalogue.LEDGER_PATH: fixture.ledger_path.read_bytes()}):
                with self.subTest(prospective=overrides is not None), self.assertRaisesRegex(
                        ValueError, 'escapes the repository root'):
                    catalogue.catalogue_bytes(fixture.root, payloads=overrides)

    def test_prospective_binding_rejects_stale_trace_and_ledger(self):
        from scripts.masterpiece import build_blueprint_task_catalog as catalogue
        with tempfile.TemporaryDirectory() as directory:
            fixture = self.fixture(Path(directory))
            overrides = {catalogue.LEDGER_PATH: fixture.ledger_path.read_bytes()}
            catalogue.catalogue_bytes(fixture.root, payloads=overrides)
            (fixture.root / 'docs/architecture/fixture-traceability.md').write_text('changed')
            with self.assertRaises(ValueError):
                catalogue.catalogue_bytes(fixture.root, payloads=overrides)
            with self.assertRaises(ValueError):
                catalogue.catalogue_bytes(fixture.root, payloads={catalogue.LEDGER_PATH: b'stale'})



class ProductDeclarationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='synthetic-declarations-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.source = 'docs/synthetic/spec.md'
        self.inputs = [self.source, 'backend/src/synthetic.ts', *product.RECIPE_INPUTS]
        self.writes = ['backend/src/synthetic.ts', 'backend/src/new-synthetic.ts']
        for relative in self.inputs:
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text('SYNTHETIC ONLY; no product approval.\n' + '\n'.join(sorted(product.TRACE))
                              + '\nAC-SYNTHETIC-1 verification\nAC-SYNTHETIC-2 verification\nBoundary envelope\n')
        self.nodes = {}
        for identifier, kind, payload in (
            ('D1', 'task', {}), ('GRAPH-SETUP', 'task', {}), ('BLUEPRINT-SEMANTICS', 'gate', {}),
            ('REQ-SYNTHETIC', 'requirement', {'acceptance_ids': 'AC-SYNTHETIC-1|AC-SYNTHETIC-2',
                                           'disposition': 'PENDING_OWNER_DECISION'}),
            ('AC-SYNTHETIC-1', 'acceptance', {'requirement_ids': ['REQ-SYNTHETIC']}),
            ('AC-SYNTHETIC-2', 'acceptance', {'requirement_ids': ['REQ-SYNTHETIC']})):
            self.nodes[identifier] = {'id': identifier, 'kind': kind, 'authority': 'engineering', 'payload': payload}
        self.prerequisites = {'D1': {'BLUEPRINT-SEMANTICS'}}
        self.boundaries = (product.PackageBoundary('D1', 'engineering', ('REQ-SYNTHETIC',),
                           tuple(self.inputs), tuple(self.writes), product.SourceRef(**self.ref('Boundary envelope'))),)
        self.task = {'id': 'PRODUCT-SYNTHETIC-1', 'title': 'Explicit synthetic declaration; no real work',
                     'work_kind': 'PRODUCT_DEVELOPMENT_DECLARATION', 'package': 'D1', 'authority': 'engineering',
                     'requires': ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'], 'requirement_ids': ['REQ-SYNTHETIC'],
                     'input_paths': self.inputs[:], 'write_paths': self.writes[:],
                     'verification_recipe': product.RECIPE,
                     'trace': {k: self.ref('\n' + k + '\n') for k in product.TRACE},
                     'ac_map': [{'requirement_id': 'REQ-SYNTHETIC', 'acceptance_id': f'AC-SYNTHETIC-{n}',
                                 'verification': self.ref(f'AC-SYNTHETIC-{n} verification')} for n in (1, 2)]}
        self.value = {'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [self.task]}

    def ref(self, anchor):
        return {'path': self.source, 'sha256': sha256((self.root / self.source).read_bytes()).hexdigest(), 'anchor': anchor}

    def validate(self):
        return product.validate_catalogue(self.value, root=self.root, nodes=self.nodes,
                                         prerequisites=self.prerequisites, boundaries=self.boundaries)

    def refused(self):
        with self.assertRaises(product.DeclarationError):
            self.validate()

    def test_valid_explicitly_synthetic_declaration_is_review_only(self):
        before = copy.deepcopy((self.value, self.nodes, self.prerequisites))
        result = self.validate()
        self.assertEqual(result.state, 'SCHEMA_VALID_REVIEW_ONLY')
        self.assertEqual(result.package_children, (('D1', ('PRODUCT-SYNTHETIC-1',)),))
        self.assertIn(('backend/src/new-synthetic.ts', None), result.source_bindings)
        self.assertEqual(before, (self.value, self.nodes, self.prerequisites))
        self.assertGreaterEqual(len(result.gaps), 5)

    def test_no_implicit_completion_or_admission_even_pending_requirement(self):
        result = self.validate()
        for field in ('approved', 'done', 'admitted', 'dispatchable', 'complete'):
            self.assertFalse(hasattr(result, field))
            self.task[field] = True
            self.refused()
            del self.task[field]
        with self.assertRaises(FrozenInstanceError):
            result.state = 'COMPLETE'

    def test_every_trace_is_required(self):
        for field in product.TRACE:
            original = self.task['trace'].pop(field)
            self.refused()
            self.task['trace'][field] = original

    def test_unresolved_reference_hash_anchor_path_and_ambiguous_anchor(self):
        for field, value in [('path', 'docs/missing.md'), ('sha256', '0' * 64), ('anchor', 'missing'), ('anchor', '')]:
            original = self.task['trace']['decision'][field]
            self.task['trace']['decision'][field] = value
            self.refused()
            self.task['trace']['decision'][field] = original
        self.task['trace']['decision'] = self.ref('verification')
        self.refused()

    def test_real_node_resolution_and_both_ac_relationship_directions(self):
        for identifier in ('REQ-SYNTHETIC', 'AC-SYNTHETIC-1', 'GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'):
            original = self.nodes.pop(identifier)
            self.refused()
            self.nodes[identifier] = original
        self.nodes['AC-SYNTHETIC-1']['payload']['requirement_ids'] = ['OTHER']
        self.refused()

    def test_owner_and_parent_scope_escalation(self):
        for field, value in [('authority', 'owner'), ('package', 'R1'), ('work_kind', 'BLUEPRINT_RECONCILIATION')]:
            original = self.task[field]
            self.task[field] = value
            self.refused()
            self.task[field] = original
        self.nodes['D1']['authority'] = 'owner'
        self.refused()

    def test_file_and_requirement_scope_escalation(self):
        for field, value in [('write_paths', 'backend/src/unowned.ts'), ('input_paths', 'docs/unowned.md'),
                             ('requirement_ids', 'REQ-UNOWNED')]:
            self.task[field].append(value)
            self.refused()
            self.task[field].pop()

    def test_extensionless_material_inputs_are_bound_read_only(self):
        from scripts.masterpiece import engineering_graph as graph
        from scripts.masterpiece import graph_product_tasks as tasks
        material = sorted(setup.EXACT_EXTENSIONLESS_INPUTS)
        self.assertEqual(material, ['.npmrc', 'apps/portal/.typecheck-baseline',
                                    'apps/portal/.typecheck-diagnostics-baseline'])
        for relative in material:
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(b'SYNTHETIC pinned material input\n')
        self.task['input_paths'].extend(material)
        self.boundaries = (replace(self.boundaries[0],
            input_paths=tuple(self.task['input_paths']), requires=tuple(self.task['requires'])),)
        expected = {relative: sha256((self.root / relative).read_bytes()).hexdigest()
                    for relative in material}
        self.assertLessEqual(expected.items(), dict(self.validate().source_bindings).items())
        for catalogue, boundaries in ((self.value, None), (None, self.boundaries)):
            bound = product.unpaired_sources(catalogue, boundaries, root=self.root,
                nodes=self.nodes, prerequisites=self.prerequisites)
            self.assertLessEqual(expected.items(), bound.items())
        for relative in material:
            self.assertEqual(setup.exact_input_path(relative, self.root, product.DeclarationError), relative)
            with self.assertRaises(product.DeclarationError):
                setup.exact_path(relative, self.root, product.DeclarationError)
            raw, digest = tasks._optional_source(self.root, relative, graph.read_source, graph.GraphError)
            self.assertEqual(digest, expected[relative])
            self.assertEqual(raw, (self.root / relative).read_bytes())

    def test_extensionless_material_inputs_refuse_unsafe_or_write_use(self):
        material = sorted(setup.EXACT_EXTENSIONLESS_INPUTS)
        for relative in material:
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(b'SYNTHETIC material input\n')
        self.task['input_paths'].extend(material)
        self.boundaries = (replace(self.boundaries[0], input_paths=tuple(self.task['input_paths']), requires=tuple(self.task['requires'])),)
        original = self.boundaries[0]
        for relative in ('apps/portal/.unknown-baseline', 'apps/portal', '../.npmrc',
                         'apps/portal/../.typecheck-baseline', '/tmp/.npmrc',
                         'apps/portal//.typecheck-baseline', 'apps/portal/.typecheck-*'):
            with self.subTest(path=relative), self.assertRaises(product.DeclarationError):
                setup.exact_input_path(relative, self.root, product.DeclarationError)
        for relative in material:
            with self.subTest(path=relative):
                old_writes = self.task['write_paths']
                self.task['write_paths'] = [relative]
                self.boundaries = (replace(original, write_paths=(relative,)),)
                self.refused()
                for catalogue, boundaries in ((self.value, None), (None, self.boundaries)):
                    with self.assertRaises(product.DeclarationError):
                        product.unpaired_sources(catalogue, boundaries, root=self.root,
                            nodes=self.nodes, prerequisites=self.prerequisites)
                self.task['write_paths'] = old_writes
                self.boundaries = (original,)
                target = self.root / relative
                raw = target.read_bytes()
                target.unlink()
                self.refused()  # Required material is never an intended absent write.
                target.symlink_to(self.root / self.source)
                self.refused()
                target.unlink()
                target.mkdir()
                self.refused()
                target.rmdir()
                target.write_bytes(raw)
        directory = self.root / 'apps/portal'
        directory.rename(self.root / 'actual-portal')
        directory.symlink_to(self.root / 'actual-portal', target_is_directory=True)
        with self.assertRaisesRegex(product.DeclarationError, 'symlink'):
            setup.exact_input_path('apps/portal/.typecheck-baseline', self.root, product.DeclarationError)

    def test_unsafe_exact_paths_even_in_external_boundary(self):
        for relative in ('/tmp/x.ts', '../x.ts', 'backend/../x.ts', 'backend//x.ts', './x.ts',
                         'backend/*.ts', 'backend/[x].ts', 'backend/x?.ts', 'backend\\x.ts',
                         'backend/x\t.ts', '.git/config.txt', 'backend/x.ts/', 'backend/x:stream.ts'):
            with self.subTest(path=relative):
                self.boundaries = (replace(self.boundaries[0], write_paths=(relative,)),)
                self.task['write_paths'] = [relative]
                self.refused()

    def test_symlink_file_parent_dangling_input_and_root(self):
        for relative in ('backend/src/synthetic.ts', self.source):
            target = self.root / relative
            raw = target.read_bytes()
            target.unlink()
            target.symlink_to(self.root / 'absent.ts')
            self.refused()
            target.unlink()
            target.write_bytes(raw)
        link = self.root / 'linked'
        link.symlink_to(self.root / 'backend', target_is_directory=True)
        self.boundaries = (replace(self.boundaries[0], write_paths=('linked/src/new.ts',)),)
        self.task['write_paths'] = ['linked/src/new.ts']
        self.refused()
        with self.assertRaises(product.DeclarationError):
            product.validate_catalogue(self.value, root=link, nodes=self.nodes,
                                       prerequisites=self.prerequisites, boundaries=self.boundaries)

    def test_directory_and_missing_input(self):
        target = self.root / self.inputs[1]
        target.unlink()
        self.refused()
        target.mkdir()
        self.refused()

    def test_control_plane_write_even_in_boundary_refused(self):
        self.boundaries = (replace(self.boundaries[0], write_paths=('scripts/masterpiece/state.json',)),)
        self.task['write_paths'] = ['scripts/masterpiece/state.json']
        self.refused()

    def test_arbitrary_commands_unknown_recipes_and_recipe_parameters(self):
        for command in ('echo PASS', ['sh', '-c', 'true'], {'name': product.RECIPE, 'argv': ['true']}):
            self.task['verification_recipe'] = command
            self.refused()
        self.task['verification_recipe'] = product.RECIPE
        self.task['command'] = 'true'
        self.refused()

    def test_recipe_requires_bound_inputs(self):
        self.task['input_paths'].remove(product.RECIPE_INPUTS[0])
        self.refused()

    def specification_task(self):
        writes = sorted(product.SPECIFICATION_PATHS)
        inputs = self.inputs + list(product.RECIPE_SOURCES['CANONICAL-SPECIFICATION-V1'])
        inputs = list(dict.fromkeys(inputs))
        for relative in inputs:
            target = self.root / relative
            if not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text('SYNTHETIC fixed recipe source; no approval.')
        self.boundaries = (replace(self.boundaries[0], write_paths=tuple(writes),
                                   input_paths=tuple(inputs)),)
        self.task.update(write_paths=writes, input_paths=inputs,
                         verification_recipe='CANONICAL-SPECIFICATION-V1')

    def test_d1_exact_specification_lane_projects_without_execution_authority(self):
        self.specification_task()
        result = self.validate()
        self.assertEqual(result.state, 'SCHEMA_VALID_REVIEW_ONLY')
        self.assertEqual(set(self.task['write_paths']), product.SPECIFICATION_PATHS)
        self.assertFalse(hasattr(result, 'approved'))

    def test_specification_lane_cannot_expand_mix_or_use_backend_recipe(self):
        self.specification_task()
        original = copy.deepcopy(self.task)
        for bad in ('docs/unowned.md', 'backend/src/synthetic.ts',
                    'scripts/masterpiece/state.json'):
            with self.subTest(path=bad):
                self.task['write_paths'] = original['write_paths'] + [bad]
                self.boundaries = (replace(self.boundaries[0], write_paths=tuple(self.task['write_paths'])),)
                self.refused()
        self.task.update(original)
        self.task['verification_recipe'] = product.RECIPE
        self.refused()

    def test_d1_documentation_exception_cannot_be_borrowed_by_d2(self):
        self.specification_task()
        self.nodes['D2'] = dict(self.nodes['D1'], id='D2')
        self.task['package'] = 'D2'
        self.boundaries = (replace(self.boundaries[0], package='D2'),)
        self.refused()

    def test_reserved_surface_recipes_require_exact_code_owned_inputs(self):
        for name, sources in product.RECIPE_SOURCES.items():
            with self.subTest(recipe=name):
                declaration = dict(self.task, verification_recipe=name, input_paths=list(sources))
                self.assertTrue(product.recipe_valid(declaration))
                declaration['input_paths'] = []
                self.assertFalse(product.recipe_valid(declaration))
        for unknown in (True, [], {}, 'echo PASS', 'CANONICAL-FUTURE-V9'):
            self.assertFalse(product.recipe_valid(dict(self.task, verification_recipe=unknown)))

    def test_empty_duplicate_and_incomplete_ac_maps(self):
        original = copy.deepcopy(self.task['ac_map'])
        for entries in ([], [original[0]], original + [original[0]]):
            self.task['ac_map'] = entries
            self.refused()

    def test_undecomposed_selected_package_refused(self):
        self.value['tasks'] = []
        self.refused()

    def test_undecomposed_external_package_remains_explicit_gap(self):
        self.nodes['D2'] = {'id': 'D2', 'kind': 'task', 'authority': 'engineering', 'payload': {}}
        self.prerequisites['D1'].add('D2')
        self.assertIn('undecomposed-package:D2', self.validate().gaps)

    def test_prerequisites_missing_dangling_parent_and_cycles(self):
        original = self.task['requires'][:]
        for requires in (['GRAPH-SETUP'], original + ['MISSING'], original + ['D1'],
                         original + [self.task['id']], original + ['GRAPH-SETUP']):
            self.task['requires'] = requires
            self.refused()

    def test_duplicate_task_and_cross_task_ac_allocation(self):
        second = copy.deepcopy(self.task)
        self.value['tasks'].append(second)
        self.refused()
        second['id'] = 'PRODUCT-SYNTHETIC-2'
        self.refused()

    def test_two_concrete_children_cover_package_with_explicit_handoff(self):
        second = copy.deepcopy(self.task)
        second['id'] = 'PRODUCT-SYNTHETIC-2'
        second['requires'].append(self.task['id'])
        self.task['ac_map'] = self.task['ac_map'][:1]
        second['ac_map'] = second['ac_map'][1:]
        self.value['tasks'].append(second)
        self.assertEqual(self.validate().package_children,
                         (('D1', ('PRODUCT-SYNTHETIC-1', 'PRODUCT-SYNTHETIC-2')),))
        self.task['requires'].append(second['id'])
        self.refused()

    def test_empty_duplicate_lists_unknown_envelope_and_reference_fields(self):
        for field in ('requires', 'requirement_ids', 'input_paths', 'write_paths'):
            original = self.task[field]
            for entries in ([], original + original[:1]):
                self.task[field] = entries
                self.refused()
            self.task[field] = original
        self.value['schema_version'] = True
        self.refused()
        self.value['schema_version'] = 1
        self.task['trace']['outcome']['approved'] = True
        self.refused()

    def test_owner_prerequisite_is_preserved_as_gap(self):
        self.nodes['OWNER-SYNTHETIC'] = {'id': 'OWNER-SYNTHETIC', 'kind': 'gate',
                                         'authority': 'owner', 'payload': {}}
        self.task['requires'].append('OWNER-SYNTHETIC')
        self.assertIn('owner-prerequisite:OWNER-SYNTHETIC', self.validate().gaps)

    def test_cross_package_requirement_scope_overlap_refused(self):
        self.nodes['D2'] = {'id': 'D2', 'kind': 'task', 'authority': 'engineering', 'payload': {}}
        self.boundaries += (replace(self.boundaries[0], package='D2'),)
        self.refused()

    def test_changed_source_during_validation_refused(self):
        read = Path.read_bytes
        target = self.root / self.inputs[1]
        count = 0

        def changing(path):
            nonlocal count
            raw = read(path)
            if path == target:
                count += 1
                if count == 2:
                    return raw + b'changed during validation'
            return raw

        with patch.object(Path, 'read_bytes', changing):
            with self.assertRaisesRegex(product.DeclarationError, 'source changed'):
                self.validate()

        # A reused binding still observes identity/custody changes before its
        # next reference, and the unchanged-metadata mock above reaches the
        # mandatory final byte reread. These remain one registered criterion.
        for mutation in ('same-size-restored-mtime', 'same-bytes-new-inode',
                         'mode-change', 'file-symlink', 'parent-symlink',
                         'deleted-input', 'absent-write-created', 'ancestor-file'):
            with self.subTest(mutation=mutation):
                fixture = ProductDeclarationTests('test_changed_source_during_validation_refused')
                fixture.setUp()
                original_recipe = product.recipe_valid
                def mutate(task):
                    target = fixture.root / fixture.source
                    before = target.stat()
                    if mutation == 'same-size-restored-mtime':
                        raw = target.read_bytes()
                        target.write_bytes(b'X' + raw[1:])
                        product.os.utime(target, ns=(before.st_atime_ns, before.st_mtime_ns))
                    elif mutation == 'same-bytes-new-inode':
                        replacement = target.with_name('replacement.md')
                        replacement.write_bytes(target.read_bytes())
                        replacement.chmod(before.st_mode & 0o777)
                        product.os.utime(replacement, ns=(before.st_atime_ns, before.st_mtime_ns))
                        replacement.replace(target)
                    elif mutation == 'mode-change':
                        target.chmod((before.st_mode & 0o777) ^ 0o100)
                    elif mutation == 'file-symlink':
                        replacement = target.with_name('replacement.md')
                        replacement.write_bytes(target.read_bytes())
                        target.unlink(); target.symlink_to(replacement)
                    elif mutation == 'parent-symlink':
                        parent = target.parent
                        replacement = parent.with_name('replacement')
                        parent.rename(replacement); parent.symlink_to(replacement, target_is_directory=True)
                    elif mutation == 'deleted-input':
                        target.unlink()
                    elif mutation == 'ancestor-file':
                        parent = target.parent
                        parent.rename(parent.with_name('retained-directory'))
                        parent.write_text('ancestor is now a regular file')
                    else:
                        (fixture.root / fixture.writes[1]).write_text('new intended output')
                    return original_recipe(task)
                try:
                    with patch.object(product, 'recipe_valid', mutate):
                        with fixture.assertRaises(product.DeclarationError):
                            fixture.validate()
                finally:
                    fixture.doCleanups()

    def test_binding_changes_when_sources_nodes_or_absent_writes_change(self):
        original = self.validate()
        (self.root / self.writes[1]).write_text('synthetic newly present')
        self.assertNotEqual(original.source_bindings, self.validate().source_bindings)
        self.nodes['REQ-SYNTHETIC']['payload']['extra'] = 'changed'
        self.assertNotEqual(original.context_sha256, self.validate().context_sha256)

    def test_existing_setup_contract_stays_closed(self):
        def project(task_list):
            return setup.project(task_list, [{'id': 'GRAPH-SETUP', 'authority': 'engineering'}], self.root,
                lambda *a, **kw: None, lambda *a: None,
                lambda root, path: ((root / path).read_bytes(), sha256((root / path).read_bytes()).hexdigest()), ValueError)
        tasks = [{'id': name, 'title': name, 'package': 'GRAPH-SETUP', 'requires': ['GRAPH-RUNTIME'],
                  'authority': 'engineering', 'priority': 1, 'write_paths': ['scripts/example.py'],
                  'trace': {key: {'path': self.source, 'anchor': 'SYNTHETIC ONLY'} for key in setup.TRACE}}
                 for name in sorted(setup.SETUP_TASKS)]
        self.assertIn(self.source, project(tasks))
        tasks[0]['approved'] = True
        with self.assertRaises(ValueError):
            project(tasks)
        tasks[0].pop('approved')
        with self.assertRaises(ValueError):
            project(tasks[1:])

    def test_canonical_setup_and_bp_still_refuse_generic_work(self):
        from scripts.masterpiece import graph_product_tasks as bp
        self.assertEqual(setup.FIELDS, {"id", "title", "package", "requires", "authority",
                                       "priority", "write_paths", "trace"})
        node = {'kind': 'task', 'authority': 'engineering', 'payload': self.task}
        self.assertFalse(bp.is_reconciliation_task(node))
        with self.assertRaises(ValueError):
            bp.completion_ready({self.task['id']: node}, self.task['id'], ValueError)
        with self.assertRaises(ValueError):
            bp.task_cases(self.task['id'], ValueError)
        with patch.object(bp, '_expected', return_value=b'canonical synthetic bytes'):
            with self.assertRaises(ValueError):
                bp.load(self.root, lambda *args: (b'caller edited bytes', 'ignored'), ValueError)


class CorePrerequisiteDeclarationTests(unittest.TestCase):
    """Prospective structure is review-only; feature authority is a separate replay."""

    def fixture(self):
        case = ProductDeclarationTests()
        case.setUp()
        self.addCleanup(case.doCleanups)
        return case

    def test_explicit_core_route_preserves_complete_legacy_and_real_node_checks(self):
        case = self.fixture()
        self.assertEqual(case.validate().state, 'SCHEMA_VALID_REVIEW_ONLY')
        case.task['requires'] = ['GRAPH-SETUP']
        case.refused()  # Legacy product behaviour still needs global semantics.
        case.task['requires'] = ['GRAPH-TOOL-PARITY']
        case.refused()  # A name without the actual core capability is insufficient.
        case.nodes['GRAPH-TOOL-PARITY'] = {
            'id': 'GRAPH-TOOL-PARITY', 'kind': 'gate', 'authority': 'engineering', 'payload': {}}
        case.refused()
        case.nodes['GRAPH-TOOL-PARITY']['kind'] = 'task'
        self.assertEqual(case.validate().state, 'SCHEMA_VALID_REVIEW_ONLY')
        self.assertEqual(case.prerequisites['D1'], {'BLUEPRINT-SEMANTICS'})
        self.assertEqual(case.nodes['BLUEPRINT-SEMANTICS']['kind'], 'gate')
        case.task['requires'] = []
        case.refused()

    def test_core_route_cannot_omit_task_specific_boundary_dependencies_or_scope(self):
        case = self.fixture()
        for key in ('GRAPH-TOOL-PARITY', 'TASK-SPECIFIC-PREREQUISITE'):
            case.nodes[key] = {'id': key, 'kind': 'task', 'authority': 'engineering', 'payload': {}}
        case.task['requires'] = ['GRAPH-TOOL-PARITY']
        case.boundaries = (replace(case.boundaries[0],
                                   requires=('GRAPH-TOOL-PARITY', 'TASK-SPECIFIC-PREREQUISITE')),)
        case.refused()
        case.task['requires'].append('TASK-SPECIFIC-PREREQUISITE')
        result = case.validate()
        self.assertEqual(result.state, 'SCHEMA_VALID_REVIEW_ONLY')
        case.task['write_paths'].append('backend/src/unowned.ts')
        case.refused()


class PhaseOwnershipTests(ProductDeclarationTests):
    def phases(self,count=2):
        self.task['id']='PRODUCT-D1-SYNTHETIC'
        first=copy.deepcopy(self.task)
        self.value['tasks']=[self.task]
        bounds=[replace(self.boundaries[0],requires=('GRAPH-SETUP','BLUEPRINT-SEMANTICS'))]
        for n in range(2,count+1):
            package='D'+str(n)
            prior='PRODUCT-D'+str(n-1)+'-SYNTHETIC'
            self.nodes[package]=dict(self.nodes['D1'],id=package)
            self.prerequisites[package]={'D'+str(n-1)}
            second=copy.deepcopy(first)
            second.update(id='PRODUCT-'+package+'-SYNTHETIC',package=package)
            second['requires'].append(prior)
            self.value['tasks'].append(second)
            bounds.append(replace(self.boundaries[0],package=package,
                requires=('GRAPH-SETUP','BLUEPRINT-SEMANTICS',prior)))
        self.boundaries=tuple(bounds)

    def unpaired(self,value=True,bounds=False):
        return product.unpaired_sources(self.value if value else None,
            self.boundaries if bounds else None,root=self.root,nodes=self.nodes,
            prerequisites=self.prerequisites)

    def test_same_stable_requirement_and_acs_cross_all_five_phases(self):
        self.phases(5)
        before=copy.deepcopy((self.value,self.nodes,self.prerequisites))
        result=self.validate()
        self.assertEqual(result.state,'SCHEMA_VALID_REVIEW_ONLY')
        self.assertEqual(len(result.package_children),5)
        self.assertEqual(before,(self.value,self.nodes,self.prerequisites))
        self.assertTrue(self.unpaired())
        self.assertTrue(self.unpaired(value=False,bounds=True))



    def test_duplicate_same_phase_task_and_ac_refused_paired_and_unpaired(self):
        self.phases()
        extra=copy.deepcopy(self.value['tasks'][1])
        extra['id']='PRODUCT-D2-DUPLICATE'
        self.value['tasks'].append(extra)
        with self.assertRaisesRegex(product.DeclarationError,'duplicate AC'):
            self.validate()
        with self.assertRaisesRegex(product.DeclarationError,'duplicate AC'):
            self.unpaired()

    def test_duplicate_phase_boundary_refused_with_stable_requirement(self):
        self.phases()
        self.boundaries += (self.boundaries[1],)
        with self.assertRaisesRegex(product.DeclarationError,'duplicate package'):
            self.validate()
        with self.assertRaisesRegex(product.DeclarationError,'duplicate package'):
            self.unpaired(value=False,bounds=True)

    def test_phase_cannot_omit_its_explicit_predecessor(self):
        self.phases()
        self.value['tasks'][1]['requires'].remove('PRODUCT-D1-SYNTHETIC')
        with self.assertRaisesRegex(product.DeclarationError,'boundary prerequisites'):
            self.validate()

    def test_shared_id_does_not_transfer_write_authority(self):
        self.phases()
        self.value['tasks'][1]['write_paths'].append('backend/src/d1-only.ts')
        with self.assertRaisesRegex(product.DeclarationError,'file scope escalation'):
            self.validate()

    def test_shared_id_does_not_transfer_owner_authority(self):
        self.phases()
        self.value['tasks'][1]['authority']='owner'
        with self.assertRaisesRegex(product.DeclarationError,'owner/work-kind'):
            self.validate()
        with self.assertRaises(product.DeclarationError):
            self.unpaired()

    def test_shared_id_does_not_transfer_d1_specification_exception(self):
        self.specification_task()
        self.phases()
        with self.assertRaises(product.DeclarationError):
            self.validate()
        with self.assertRaises(product.DeclarationError):
            self.unpaired()

    def test_cross_phase_cycle_is_not_hidden_by_duplicate_ids(self):
        self.phases()
        self.value['tasks'][0]['requires'].append('PRODUCT-D2-SYNTHETIC')
        with self.assertRaisesRegex(product.DeclarationError,'cycle'):
            self.validate()
        with self.assertRaisesRegex(product.DeclarationError,'cycle'):
            self.unpaired()

    def test_each_phase_must_cover_its_full_ac_inventory(self):
        self.phases()
        self.value['tasks'][1]['ac_map'].pop()
        with self.assertRaisesRegex(product.DeclarationError,'incomplete AC coverage'):
            self.validate()

    def test_no_declared_product_approval_is_created(self):
        self.phases()
        result=self.validate()
        self.assertEqual(self.nodes['REQ-SYNTHETIC']['payload']['disposition'],'PENDING_OWNER_DECISION')
        self.assertIn('independent semantic admission',result.gaps)
        self.assertIn('independent criterion completion',result.gaps)
        self.assertFalse(hasattr(result,'approved'))


if __name__ == '__main__':
    unittest.main()
