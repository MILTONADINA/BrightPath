"""Blueprint-reconciliation task projection: exhaustive, narrow and non-approving."""
from __future__ import annotations

import copy
import csv
import io
import json
import re
import unittest

from scripts.masterpiece import build_blueprint_task_catalog as catalogue
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece import graph_product_tasks as product_tasks


def unresolved_blueprint_fixture(root):
    """Explicit synthetic source; never borrow the live Blueprint's admission."""
    if root.resolve() == graph.ROOT.resolve():
        raise AssertionError('synthetic Blueprint fixture must not modify the installed repository')
    from scripts.masterpiece import blueprint_reconciliation as bp
    manifest_path = root / bp.CANONICAL_MANIFEST_PATH
    manifest = json.loads(manifest_path.read_bytes())
    ledger_path = root / manifest['ledger']['path']
    ledger = ledger_path.read_bytes().replace(
        b'BRIGHTPATH_BLUEPRINT_RECONCILIATION_STATUS: COMPLETE',
        b'BRIGHTPATH_BLUEPRINT_RECONCILIATION_STATUS: INCOMPLETE')
    ledger_path.write_bytes(ledger)
    manifest.update(status='INCOMPLETE', independent_review=None, preparer_id='synthetic-fixture')
    manifest['ledger'].update(status='INCOMPLETE', sha256=bp.sha256_bytes(ledger))
    for candidate in manifest['candidates']:
        candidate.update(disposition='CANDIDATE', authoritative_outcome=None,
                         requirement=None, successor=None, owner_decision=None,
                         reason='Explicit synthetic unresolved fixture; no source approval',
                         blocking_phase='D1')
        for key in bp.TRACE_ARRAY_KEYS:
            candidate[key] = []
    manifest_path.write_bytes(bp.canonical_bytes(bp.seal_manifest(manifest)))


class BlueprintTaskCatalogTests(unittest.TestCase):
    def test_prospective_generator_preserves_allocations_and_refuses_other_inputs(self):
        expected = catalogue.catalogue_bytes(graph.ROOT)
        manifest = (graph.ROOT / catalogue.MANIFEST_PATH).read_bytes()
        ledger = (graph.ROOT / catalogue.LEDGER_PATH).read_bytes()
        self.assertEqual(catalogue.catalogue_bytes(graph.ROOT, payloads={
            catalogue.MANIFEST_PATH: manifest, catalogue.LEDGER_PATH: ledger,
        }), expected)
        for payloads in (
            {catalogue.REGISTER_PATH: b'forged'},
            {catalogue.PRODUCT_SPEC_PATH: b'forged'},
            {'../outside.json': b'forged'},
            {catalogue.MANIFEST_PATH: 'not bytes'},
            {catalogue.MANIFEST_PATH: b'{}'},
        ):
            with self.subTest(paths=tuple(payloads)):
                with self.assertRaises((ValueError, KeyError)):
                    catalogue.catalogue_bytes(graph.ROOT, payloads=payloads)

    def setUp(self):
        self.root = graph.ROOT
        self.value = graph.build()
        self.nodes, self.requires, _ = graph.validate(self.value)
        self.catalogue = json.loads((self.root / catalogue.CATALOG_PATH).read_bytes())
        self.tasks = self.catalogue["tasks"]

    def test_generated_catalog_is_current_and_exhaustive(self):
        self.assertEqual((self.root / catalogue.CATALOG_PATH).read_bytes(), catalogue.catalogue_bytes(self.root))
        manifest = json.loads((self.root / catalogue.MANIFEST_PATH).read_bytes())
        rows = list(csv.DictReader(io.StringIO((self.root / catalogue.REGISTER_PATH).read_text())))
        candidates = [item for task in self.tasks for item in task["candidate_ids"]]
        requirements = [item for task in self.tasks for item in task["requirement_ids"]]
        acceptance = [item for task in self.tasks for item in task["acceptance_ids"]]
        expected_acceptance = sorted({item for row in rows for item in row["acceptance_ids"].split("|") if item})
        self.assertEqual(len(self.tasks), len(manifest["segments"]))
        self.assertEqual(sorted(candidates), sorted(item["id"] for item in manifest["candidates"]))
        self.assertEqual(sorted(requirements), sorted(row["requirement_id"] for row in rows))
        self.assertEqual(sorted(acceptance), expected_acceptance)
        self.assertEqual(len(acceptance), len(set(acceptance)))
        self.assertTrue(all("not a semantic disposition" in task["review_allocation"] for task in self.tasks))

    def test_projection_binds_every_candidate_requirement_and_acceptance(self):
        projected = [key for key, node in self.nodes.items() if product_tasks.is_reconciliation_task(node)]
        self.assertEqual(projected, [task["id"] for task in self.tasks])
        self.assertEqual(self.requires["BLUEPRINT-RECONCILIATION"], set(projected) | {"GRAPH-TOOL-PARITY", "source:contract", "BP-REVIEW-CAPTURE"})
        self.assertIn("BLUEPRINT-RECONCILIATION", self.requires["BLUEPRINT-SEMANTICS"])
        first = self.tasks[0]
        self.assertEqual(self.requires[first["id"]], {"GRAPH-TOOL-PARITY"})
        self.assertNotIn('GRAPH-SETUP', self.requires[first['id']])
        self.assertEqual(self.requires['D1'] & {'BLUEPRINT-SEMANTICS'}, {'BLUEPRINT-SEMANTICS'})
        for candidate in first["candidate_ids"]:
            self.assertIn({"from": first["id"], "to": candidate, "type": "derived_from"}, self.value["edges"])
        for requirement in first["requirement_ids"]:
            self.assertIn({"from": first["id"], "to": requirement, "type": "derived_from"}, self.value["edges"])
        for acceptance in first["acceptance_ids"]:
            self.assertIn({"from": first["id"], "to": acceptance, "type": "derived_from"}, self.value["edges"])
        self.assertNotIn(first["candidate_ids"][0], self.requires["D1"])
        self.assertNotIn(first["requirement_ids"][0], self.requires["D1"])

    def test_requirement_allocation_uses_first_real_blueprint_chapter(self):
        rows = list(csv.DictReader(io.StringIO((self.root / catalogue.REGISTER_PATH).read_text())))
        allocation = {requirement: task for task in self.tasks for requirement in task["requirement_ids"]}
        nonempty = set()
        for row in rows:
            matches = re.findall(r"BLUEPRINT\.md§(\d+)", row["source_refs"])
            expected = int(matches[0]) if matches else 0
            task = allocation[row["requirement_id"]]
            self.assertEqual(task["source"]["chapter_index"], expected, row["requirement_id"])
            nonempty.add(task["id"])
        self.assertGreater(len(nonempty), 1, "all requirements must not collapse into the preamble task")

    def test_only_documentation_reconciliation_tasks_are_dispatchable(self):
        first = self.tasks[0]["id"]
        payload = completion.target(self.value, first)
        self.assertEqual(payload["work_kind"], product_tasks.WORK_KIND)
        self.assertEqual(payload["write_paths"], list(catalogue.DOCUMENTATION_WRITE_PATHS))
        self.assertTrue(all(product_tasks.documentation_path(path) for path in payload["write_paths"]))
        self.assertFalse(any(path.startswith(("apps/", "backend/", "supabase/", ".github/"))
                             for path in payload["write_paths"]))
        with self.assertRaisesRegex(graph.GraphError, "unregistered setup|product or owner"):
            completion.target(self.value, "D1")
        altered = (self.root / catalogue.CATALOG_PATH).read_bytes().replace(b'"schema_version": 1', b'"schema_version": 2', 1)
        with self.assertRaisesRegex(graph.GraphError, "stale or hand-edited"):
            product_tasks.load(self.root, lambda root, path: (altered, "fixture")
                               if path == catalogue.CATALOG_PATH else graph.read_source(root, path), graph.GraphError)

    def test_nonterminal_or_untraced_candidate_refuses_task_completion(self):
        manifest_path = self.root / catalogue.MANIFEST_PATH
        before = manifest_path.read_bytes()
        with self.assertRaisesRegex(AssertionError, 'must not modify the installed repository'):
            unresolved_blueprint_fixture(self.root)
        self.assertEqual(manifest_path.read_bytes(), before)
        first = self.tasks[0]
        unfinished = copy.deepcopy(self.nodes)
        unfinished[first["candidate_ids"][0]]["payload"]["disposition"] = "CANDIDATE"
        with self.assertRaisesRegex(graph.GraphError, "nonterminal"):
            product_tasks.completion_ready(unfinished, first["id"], graph.GraphError)
        forged = copy.deepcopy(self.nodes)
        for candidate_id in first["candidate_ids"]:
            candidate = forged[candidate_id]["payload"]
            candidate.update(disposition="ACCEPTED", requirement={"id": "fixture"}, acceptance_criteria=[{"id": "fixture"}])
        forged[first["candidate_ids"][0]]["payload"]["requirement"] = None
        with self.assertRaisesRegex(graph.GraphError, "lacks requirement/acceptance trace"):
            product_tasks.completion_ready(forged, first["id"], graph.GraphError)



"""Private synthetic integration. No real product approval or retained store.

Primary build uses copied repository sources and the real BP generator. Only the
explicit synthetic register row/tasks below are added to those disposable files.
Admission observations are doubles; filesystem/capsule validation is real.
"""
import ast
import base64
import copy
import csv
from contextlib import nullcontext, redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_product_tasks as products
from scripts.masterpiece import graph_product_declarations as declarations
from scripts.masterpiece import graph_admission as admission
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_authorities as authorities


class ProductConsumerFixture(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='synthetic-consumers-')
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        syntax = ast.parse((graph.ROOT / 'scripts/masterpiece/engineering_graph.py').read_text())
        paths = next(ast.literal_eval(item.value) for item in ast.walk(syntax)
                     if isinstance(item, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'paths' for t in item.targets))
        for relative in paths.values():
            source = graph.ROOT / relative
            self.write(relative, source.read_bytes())
        contract = json.loads((self.root / paths['contract']).read_bytes())
        for task in contract['tasks']:
            for ref in task['trace'].values():
                self.write(ref['path'], (graph.ROOT / ref['path']).read_bytes())
        for relative in declarations.RECIPE_INPUTS:
            self.write(relative, (graph.ROOT / relative).read_bytes())
        register = self.root / products.catalogue.REGISTER_PATH
        reader = csv.DictReader(io.StringIO(register.read_text()))
        rows, fields = list(reader), reader.fieldnames
        row = dict.fromkeys(fields, '')
        row.update(requirement_id='REQ-SYNTHETIC', acceptance_ids='AC-SYNTHETIC',
                   disposition='PENDING_OWNER_DECISION')
        stream = io.StringIO()
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows + [row])
        register.write_text(stream.getvalue())
        unresolved_blueprint_fixture(self.root)
        self.write(products.CATALOG_PATH, products.catalogue.catalogue_bytes(self.root))
        self.source = 'docs/synthetic/review.md'
        self.write(self.source, ('SYNTHETIC ONLY; NO APPROVAL\nBoundary envelope\nAC-SYNTHETIC verification\n'
                                + '\n'.join(sorted(declarations.TRACE)) + '\n').encode())
        self.target = 'backend/src/synthetic.ts'
        self.write(self.target, b'SYNTHETIC ORIGINAL\n')
        inputs = [self.source, self.target, *declarations.RECIPE_INPUTS]
        self.task = {'id': 'PRODUCT-SYNTHETIC', 'title': 'Synthetic review fixture only',
            'work_kind': products.DEVELOPMENT_KIND, 'authority': 'engineering', 'package': 'D1',
            'requires': ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'], 'requirement_ids': ['REQ-SYNTHETIC'],
            'input_paths': inputs, 'write_paths': [self.target, 'backend/src/absent-synthetic.ts'],
            'trace': {key: self.ref('\n' + key + '\n') for key in declarations.TRACE},
            'verification_recipe': declarations.RECIPE,
            'ac_map': [{'requirement_id': 'REQ-SYNTHETIC', 'acceptance_id': 'AC-SYNTHETIC',
                        'verification': self.ref('AC-SYNTHETIC verification')}]}
        self.catalogue = {'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [self.task]}
        self.boundary = {'package': 'D1', 'authority': 'engineering', 'requirement_ids': ['REQ-SYNTHETIC'],
            'input_paths': inputs[:], 'write_paths': self.task['write_paths'][:],
            'requires': self.task['requires'][:], 'source': self.ref('Boundary envelope')}
        self.boundaries = {'schema_version': 1, 'kind': 'PRODUCT_TASK_BOUNDARIES', 'boundaries': [self.boundary]}

    def write(self, relative, raw):
        target = self.root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)

    def ref(self, anchor):
        return {'path': self.source, 'sha256': sha256((self.root / self.source).read_bytes()).hexdigest(), 'anchor': anchor}

    def install_synthetic_catalogues(self):
        self.write(products.DEVELOPMENT_PATH, json.dumps(self.catalogue).encode())
        self.write(products.BOUNDARIES_PATH, json.dumps(self.boundaries).encode())


class CanonicalDelegationTests(unittest.TestCase):
    def test_real_adapter_requires_process_replay_and_anchor_reconciliation(self):
        # Only canonical process-evidence validators are doubled. This checks the
        # real authority adapter's calls, not genuine canonical semantic approval.
        temporary = tempfile.TemporaryDirectory(prefix='synthetic-canonical-delegation-')
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name).resolve()
        round_dir = root / 'synthetic-unused-round'
        round_dir.mkdir(mode=0o700)
        with patch.object(authorities.canonical, 'validate_blueprint_review_readiness') as readiness, \
             patch.object(authorities.canonical, 'validate_blueprint_review_receipt', return_value={
                 'receipt_sha256': 'a' * 64, 'authorized_review_evidence_sha256': 'b' * 64,
                 'review_id': 'synthetic-review', 'source': {}}) as replay, \
             patch.object(authorities.canonical, 'validate_blueprint_reconciliation', return_value={
                 'manifest_id': 'synthetic-manifest'}) as reconciliation, \
             patch.object(authorities.canonical, 'load_reachable', return_value=['synthetic-source']):
            with self.assertRaisesRegex(ValueError, 'round directory is required'):
                authorities.blueprint_review(root, None)
            replay.assert_not_called()
            result = authorities.blueprint_review(root, round_dir)
            replay.assert_called_once_with(root, round_dir, require_current_source=True)
            reconciliation.assert_called_once_with(root, mode='anchor',
                verified_review_execution_receipts=('b' * 64,))
            self.assertNotEqual(result['BLUEPRINT-SEMANTICS']['receipt_sha256'],
                                result['BLUEPRINT-SEMANTICS']['authorized_review_evidence_sha256'])
            self.assertEqual(result['BLUEPRINT-SEMANTICS']['_source_paths'], ['synthetic-source'])
            self.assertEqual(readiness.call_count, 2)



class ProductBindingTests(ProductConsumerFixture):
    def binding(self, value):
        from scripts.masterpiece import engineering_graph_runtime as runtime
        with patch.object(runtime, "ROOT", self.root):
            return runtime.binding(value)

    def test_runtime_binds_both_absent_catalogues_and_rejects_stale_projection(self):
        value = graph.build(self.root)
        before = self.binding(value)
        self.install_synthetic_catalogues()
        with self.assertRaisesRegex(ValueError, "stale or substituted"):
            self.binding(value)
        self.assertNotEqual(before, self.binding(graph.build(self.root)))

    def test_runtime_binds_exact_modes_of_rederived_sources(self):
        self.install_synthetic_catalogues()
        for relative in (self.source, self.target, products.DEVELOPMENT_PATH,
                         products.BOUNDARIES_PATH, *declarations.RECIPE_INPUTS,
                         "scripts/masterpiece/graph_product_declarations.py"):
            value = graph.build(self.root)
            before = self.binding(value)
            target = self.root / relative
            mode = target.stat().st_mode & 0o7777
            target.chmod(mode ^ 0o100)
            with self.subTest(path=relative):
                self.assertNotEqual(before, self.binding(value))
            target.chmod(mode)

    def test_runtime_rederives_sources_instead_of_trusting_payload_list(self):
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        task = next(node for node in value["nodes"] if node["id"] == self.task["id"])
        group_id = task["payload"]["declaration_binding"]["source_group_id"]
        group = next(node for node in value["nodes"] if node["id"] == group_id)
        group["payload"]["source_bindings"].pop(self.source)
        with self.assertRaisesRegex(ValueError, "stale or substituted"):
            self.binding(value)

    def test_shared_group_retains_global_invalidation_without_task_map_copies(self):
        second = copy.deepcopy(self.task)
        second.update(id='PRODUCT-SYNTHETIC-D2', package='D2')
        extra = 'backend/src/second-only-synthetic.ts'
        self.write(extra, b'second consumer input\n')
        second['input_paths'].append(extra)
        bound = copy.deepcopy(self.boundary)
        bound.update(package='D2', input_paths=second['input_paths'])
        self.catalogue['tasks'].append(second)
        self.boundaries['boundaries'].append(bound)
        self.install_synthetic_catalogues()
        before = graph.build(self.root)
        groups = [n for n in before['nodes'] if n['payload'].get('kind') == 'PRODUCT_DECLARATION_SOURCE_GROUP_V1']
        self.assertEqual(len(groups), 1)
        group = groups[0]
        self.assertIn(extra, group['payload']['source_bindings'])
        self.assertIn('backend/src/absent-synthetic.ts', group['payload']['source_bindings'])
        ids = {self.task['id'], second['id']}
        for node in before['nodes']:
            if node['id'] in ids:
                binding = node['payload']['declaration_binding']
                self.assertNotIn('source_bindings', binding)
                self.assertEqual(binding['source_group_id'], group['id'])
                self.assertIn({'from': node['id'], 'to': group['id'], 'type': 'derived_from'}, before['edges'])
        self.write(extra, b'changed second consumer input\n')
        after = graph.build(self.root)
        self.assertTrue(ids <= set(graph.impact(before, after)['invalidated']))
        with self.assertRaisesRegex(ValueError, 'stale or substituted'):
            self.binding(before)
        self.assertNotEqual(graph.digest(before), graph.digest(after))

    def test_missing_tampered_and_retargeted_group_refuse_current_replay(self):
        self.install_synthetic_catalogues()
        original = graph.build(self.root)
        task = next(n for n in original['nodes'] if n['id'] == self.task['id'])
        group_id = task['payload']['declaration_binding']['source_group_id']
        changes = [
            lambda v: next(n for n in v['nodes'] if n['id'] == group_id)['payload']['source_bindings'].pop(self.source),
            lambda v: next(n for n in v['nodes'] if n['id'] == self.task['id'])['payload']['declaration_binding'].update(source_group_sha256='0'*64),
            lambda v: next(n for n in v['nodes'] if n['id'] == self.task['id'])['payload']['declaration_binding'].update(source_group_id='source:product'),
            lambda v: (v.update(nodes=[n for n in v['nodes'] if n['id'] != group_id]),
                       v.update(edges=[e for e in v['edges'] if group_id not in (e['from'], e['to'])])),
        ]
        for index, change in enumerate(changes):
            with self.subTest(mutation=index):
                value = copy.deepcopy(original)
                change(value)
                with self.assertRaisesRegex(ValueError, 'stale or substituted'):
                    self.binding(value)
        # Recognition remains compatible with retained old payloads. Current
        # replay still requires exact rederivation; this is no new admission.
        legacy = copy.deepcopy(task)
        legacy['payload']['declaration_binding'] = {'catalogue_sha256': '1'*64,
            'context_sha256': '2'*64, 'source_bindings': {self.source: '3'*64}}
        self.assertTrue(products.is_development_task(legacy))

    def test_runtime_absent_write_creation_and_schema_bytes_change_binding(self):
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        before = self.binding(value)
        self.write("backend/src/absent-synthetic.ts", b"new source\n")
        with self.assertRaises(ValueError):
            self.binding(value)
        value = graph.build(self.root)
        self.assertNotEqual(before, self.binding(value))
        before = self.binding(value)
        path = "scripts/masterpiece/graph_product_declarations.py"
        self.write(path, (self.root / path).read_bytes() + b"\n# fixture schema source drift\n")
        self.assertNotEqual(before, self.binding(graph.build(self.root)))

    def test_late_rederived_input_drift_refuses_runtime_capture(self):
        from scripts.masterpiece import engineering_graph_runtime as runtime
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        original = products.development_sources
        def changed(*args, **kwargs):
            result = original(*args, **kwargs)
            self.write(self.target, b"changed after declaration rederivation\n")
            return result
        with patch.object(products, "development_sources", side_effect=changed):
            with self.assertRaisesRegex(ValueError, "input changed during capture"):
                self.binding(value)

    def test_late_mode_drift_cannot_hide_behind_unchanged_source_bytes(self):
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        original = products.recheck_development
        calls = 0
        def changed(*args, **kwargs):
            nonlocal calls
            original(*args, **kwargs)
            calls += 1
            if calls == 2:
                target = self.root / self.source
                target.chmod((target.stat().st_mode & 0o7777) ^ 0o100)
        with patch.object(products, "recheck_development", side_effect=changed):
            with self.assertRaisesRegex(ValueError, "mode/identity changed"):
                self.binding(value)


class ProductPublicationRecoveryTests(ProductConsumerFixture):
    """Synthetic legacy authority; source binding is not ordinary admission."""

    binding = ProductBindingTests.binding

    def legacy(self):
        value = graph.build(self.root)
        removed = {node['id'] for node in value['nodes'] if
                   node['id'] == 'source:product_declarations' or
                   node['id'].startswith(('product-source:', 'PRODUCT-'))}
        value['nodes'] = [node for node in value['nodes'] if node['id'] not in removed]
        value['edges'] = [edge for edge in value['edges'] if
                          edge['from'] not in removed and edge['to'] not in removed]
        graph.validate(value)
        return value

    def test_missing_provider_functions_preserve_only_legacy_binding(self):
        current, legacy = graph.build(self.root), self.legacy()
        for name in ('project_development', 'development_sources', 'recheck_development'):
            with self.subTest(function=name), patch.object(products, name, None):
                self.assertEqual(len(self.binding(legacy)), 64)
                with self.assertRaisesRegex(graph.GraphError, 'implementation is incomplete'):
                    graph.build(self.root)
                with self.assertRaises((graph.GraphError, ValueError)):
                    self.binding(current)

    def test_inverse_scope_policy_import_does_not_need_new_adapter_constants(self):
        # Real policy source runs with the two new provider constants removed,
        # matching inverse cut 11. This tests importability, not scope admission.
        import runpy
        with patch.object(products, 'DEVELOPMENT_PATH'), patch.object(products, 'BOUNDARIES_PATH'):
            del products.DEVELOPMENT_PATH
            del products.BOUNDARIES_PATH
            loaded = runpy.run_path(str(graph.ROOT / 'scripts/masterpiece/graph_scope_policy.py'))
        self.assertEqual(loaded['TASK_CATALOGUES'], frozenset({
            products.CATALOG_PATH, products.DEVELOPMENT_PATH, products.BOUNDARIES_PATH}))

    def test_missing_helper_preserves_bootstrap_but_refuses_product_behavior(self):
        current, legacy = graph.build(self.root), self.legacy()
        with patch.object(products, 'declarations', None):
            self.assertEqual(len(self.binding(legacy)), 64)
            for operation in (lambda: graph.build(self.root), lambda: self.binding(current),
                              lambda: products.is_development_task({})):
                with self.assertRaisesRegex(ValueError, 'implementation is incomplete'):
                    operation()

    def test_legacy_present_paired_unpaired_and_null_catalogues_refuse(self):
        legacy = self.legacy()
        for contents in (b'null', b'{}', b'invalid JSON'):
            for paths in ((products.DEVELOPMENT_PATH,), (products.BOUNDARIES_PATH,),
                          (products.DEVELOPMENT_PATH, products.BOUNDARIES_PATH)):
                with self.subTest(contents=contents, paths=paths):
                    for path in paths:
                        self.write(path, contents)
                    with self.assertRaisesRegex(graph.GraphError, 'requires absent product catalogues'):
                        self.binding(legacy)
                    for path in paths:
                        (self.root / path).unlink()
        self.install_synthetic_catalogues()
        with self.assertRaisesRegex(graph.GraphError, 'requires absent product catalogues'):
            self.binding(legacy)
        self.assertEqual(len(self.binding(graph.build(self.root))), 64)

    def test_legacy_declared_sources_are_required_and_actual_bytes_modes_bound(self):
        legacy = self.legacy()
        target = self.root / 'BLUEPRINT.md'
        before = self.binding(legacy)
        target.write_bytes(target.read_bytes() + b'\nSYNTHETIC CURRENT DRIFT\n')
        changed = self.binding(legacy)
        self.assertNotEqual(before, changed)
        target.chmod(target.stat().st_mode ^ 0o100)
        self.assertNotEqual(changed, self.binding(legacy))
        target.unlink()
        with self.assertRaisesRegex(graph.GraphError, 'missing or unsafe source'):
            self.binding(legacy)

    def test_legacy_absence_and_late_source_mode_or_catalogue_drift_refuse(self):
        from scripts.masterpiece import engineering_graph_runtime as runtime
        legacy = self.legacy()
        original = runtime.sqlite_engine_identity
        for drift in ('catalogue', 'mode', 'bytes'):
            target = self.root / ('BLUEPRINT.md' if drift != 'catalogue' else products.DEVELOPMENT_PATH)
            raw = target.read_bytes() if target.exists() else None
            mode = target.stat().st_mode if target.exists() else None
            def changed(*_):
                if drift == 'mode':
                    target.chmod(mode ^ 0o100)
                else:
                    self.write(str(target.relative_to(self.root)), b'SYNTHETIC LATE DRIFT')
                return original()
            # Drift before the terminal input witness, not after binding returns.
            from scripts.masterpiece import graph_dashboard
            with patch.object(graph_dashboard, 'toolchain_binding', side_effect=changed):
                # The consumer fixture has no dashboard module at this root;
                # install its real bytes to exercise the real terminal ordering.
                path = 'scripts/masterpiece/graph_dashboard.py'
                self.write(path, (graph.ROOT / path).read_bytes())
                with self.assertRaisesRegex(graph.GraphError, 'changed during capture'):
                    self.binding(legacy)
            if raw is None:
                target.unlink()
            else:
                target.write_bytes(raw)
                target.chmod(mode)
            (self.root / path).unlink()

    def test_product_markers_cannot_fall_back_to_legacy_binding(self):
        value = graph.build(self.root)
        value['nodes'] = [node for node in value['nodes'] if node['id'] != 'source:product_declarations']
        value['edges'] = [edge for edge in value['edges'] if 'source:product_declarations' not in
                          (edge['from'], edge['to'])]
        with patch.object(products, 'development_sources', None):
            with self.assertRaisesRegex(graph.GraphError, 'implementation is incomplete'):
                self.binding(value)

    def test_strict_json_preserves_first_duplicate_and_nonfinite_errors(self):
        for raw, message in (
            ('{"a":1,"b":1,"b":2,"a":2}', 'duplicate JSON key: b'),
            ('{"x":{"a":1,"a":2},"x":3}', 'duplicate JSON key: a'),
            ('{"x":NaN}', 'nonfinite JSON value: NaN'),
            ('{"x":Infinity}', 'nonfinite JSON value: Infinity'),
            ('{"x":-Infinity}', 'nonfinite JSON value: -Infinity')):
            with self.assertRaisesRegex(graph.GraphError, message):
                graph.strict_json(raw)
        self.assertEqual(graph.strict_json('{"a":1,"b":[{},true,null]}'),
                         {'a': 1, 'b': [{}, True, None]})


class ProductProjectionTests(ProductConsumerFixture):
    def test_present_unpaired_catalogues_remain_gaps_and_bind_available_sources(self):
        for path, contents in ((products.DEVELOPMENT_PATH, self.catalogue),
                               (products.BOUNDARIES_PATH, self.boundaries)):
            self.write(path, json.dumps(contents).encode())
            value = graph.build(self.root)
            nodes = graph.validate(value)[0]
            self.assertNotIn(self.task["id"], nodes)
            self.assertIn("product-source:" + self.source, nodes)
            self.assertTrue(any("decomposition gap" in gap for gap in nodes["D1"]["gaps"]))
            (self.root / path).unlink()

    def test_malformed_unpaired_catalogues_refuse(self):
        for field, replacement in (("trace", {}), ("authority", "owner"), ("write_paths", ["../bad.ts"]),
                                    ("verification_recipe", "shell"), ("requires", []), ("ac_map", [])):
            original = self.task[field]
            self.task[field] = replacement
            self.write(products.DEVELOPMENT_PATH, json.dumps(self.catalogue).encode())
            with self.subTest(field=field), self.assertRaises(ValueError):
                graph.build(self.root)
            self.task[field] = original
        (self.root / products.DEVELOPMENT_PATH).unlink()
        self.boundary["source"]["sha256"] = "0" * 64
        self.write(products.BOUNDARIES_PATH, json.dumps(self.boundaries).encode())
        with self.assertRaisesRegex(ValueError, "stale"):
            graph.build(self.root)

    def test_present_scalar_catalogues_never_mean_absence(self):
        for path in (products.DEVELOPMENT_PATH, products.BOUNDARIES_PATH):
            for raw in (b'null', b'[]', b'""', b'0', b'true'):
                with self.subTest(path=path, raw=raw):
                    self.write(path, raw)
                    with self.assertRaises(ValueError):
                        graph.build(self.root)
                    (self.root / path).unlink()

    def test_direct_cli_refuses_null_catalogue_with_absent_counterpart(self):
        import subprocess
        import sys
        for path in (products.DEVELOPMENT_PATH, products.BOUNDARIES_PATH):
            with self.subTest(path=path):
                self.write(path, b'null\n')
                result = subprocess.run(
                    [sys.executable, '-B', str(graph.ROOT / 'scripts/masterpiece/engineering_graph.py'),
                     'snapshot', '--root', str(self.root)],
                    capture_output=True, timeout=20,
                )
                self.assertNotEqual(result.returncode, 0, 'present null catalogue became an absent-input gap')
                (self.root / path).unlink()

    def test_unpaired_cycles_and_duplicate_boundary_refuse(self):
        self.task["requires"].append(self.task["id"])
        self.write(products.DEVELOPMENT_PATH, json.dumps(self.catalogue).encode())
        with self.assertRaisesRegex(ValueError, "cycle"):
            graph.build(self.root)
        (self.root / products.DEVELOPMENT_PATH).unlink()
        self.boundaries["boundaries"].append(copy.deepcopy(self.boundary))
        self.write(products.BOUNDARIES_PATH, json.dumps(self.boundaries).encode())
        with self.assertRaisesRegex(ValueError, "duplicate package"):
            graph.build(self.root)

    def test_existing_primary_selector_keeps_review_and_actual_prerequisites_separate(self):
        # INV-VERIFY-052: a built declaration whose fixed recipe does not derive is
        # reported and never selected; admission would refuse it first.
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        nodes, dependencies, _ = graph.validate(value)
        local = {'checks': [], 'binding': graph.digest(value)}
        authority = {'blockers': []}
        available = set(nodes) - {self.task['id'], 'D1'}
        refused = controller._select_pending(self.root, value, nodes, dependencies, local, authority, available, None)
        self.assertEqual(refused['action'], 'BLOCKED')
        self.assertEqual(len(refused['recipe_blockers']), 1)
        self.assertEqual(set().union(*map(set, refused['recipe_blockers'].values())), {self.task['id']})
        # The same declaration with an exact executed case anchor is selectable.
        anchor = 'JEST-CASE backend/src/synthetic.spec.ts::synthetic exact case'
        self.write(self.source, (self.root / self.source).read_bytes() + (anchor + '\n').encode())
        self.task['trace'] = {key: self.ref('\n' + key + '\n') for key in declarations.TRACE}
        self.task['ac_map'][0]['verification'] = self.ref(anchor)
        self.boundary['source'] = self.ref('Boundary envelope')
        self.install_synthetic_catalogues()
        value = graph.build(self.root)
        nodes, dependencies, _ = graph.validate(value)
        local = {'checks': [], 'binding': graph.digest(value)}
        # Explicit synthetic availability exercises the real selector, never
        # represents replayed completion of these repository nodes.
        available = set(nodes) - {self.task['id'], 'D1'}
        for missing in ('GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'):
            result = controller._select_pending(self.root, value, nodes, dependencies, local, authority,
                                                available - {missing}, None)
            if missing == 'BLUEPRINT-SEMANTICS':
                self.assertEqual(result['action'], 'PREPARE_BLUEPRINT_MATRIX')
                self.assertEqual(result['node'], 'BLUEPRINT-SEMANTICS')
                self.assertFalse(result['implementation_authority'])
                self.assertFalse(result['completion_authority'])
                self.assertFalse(result['anchor_authority'])
            else:
                self.assertEqual(result['action'], 'BLOCKED')
        result = controller._select_pending(self.root, value, nodes, dependencies, local, authority, available, None)
        self.assertEqual(result['node'], self.task['id'])
        self.assertEqual(result['action'], 'REVIEW_OR_DECOMPOSE')
        self.assertFalse(result['implementation_approval'])

    def test_late_creation_of_missing_catalogue_refuses_mixed_projection(self):
        original = products._optional_source
        calls = 0
        def changing(root, relative, read_source, error):
            nonlocal calls
            if relative == products.DEVELOPMENT_PATH:
                calls += 1
                if calls == 2:
                    self.install_synthetic_catalogues()
            return original(root, relative, read_source, error)
        with patch.object(products, '_optional_source', side_effect=changing):
            with self.assertRaisesRegex(ValueError, 'source changed during graph construction'):
                graph.build(self.root)

    def test_primary_snapshot_projects_real_setup_bp_and_synthetic_product(self):
        missing = graph.build(self.root)
        self.install_synthetic_catalogues()
        output = io.StringIO()
        with redirect_stdout(output):
            self.assertEqual(graph.main(['snapshot', '--root', str(self.root)]), 0)
        value = json.loads(output.getvalue())
        nodes, dependencies, _ = graph.validate(value)
        self.assertIn(self.task['id'], dependencies['D1'])
        self.assertEqual(dependencies[self.task['id']], set(self.task['requires']))
        self.assertIn({'from': self.task['id'], 'to': 'REQ-SYNTHETIC', 'type': 'implements'}, value['edges'])
        self.assertTrue(products.is_development_task(nodes[self.task['id']]))
        self.assertFalse(products.is_reconciliation_task(nodes[self.task['id']]))
        with self.assertRaises(ValueError):
            products.task_cases(self.task['id'], ValueError)
        with self.assertRaises(ValueError):
            products.completion_ready(nodes, self.task['id'], ValueError)
        old = graph.validate(missing)[0]
        for key in old:
            if key.startswith(('GRAPH-', 'BP-RECON-')):
                self.assertEqual(old[key], nodes[key])
        self.assertTrue(products.is_setup_task(nodes['GRAPH-ADMISSION']))
        self.assertTrue(products.is_reconciliation_task(nodes['BP-RECON-001']))
        self.assertNotIn(self.task['id'], graph.completed_packages(value, set()))
        self.assertEqual(graph.status(value)['verified_deliverables'], 0)

    def test_absent_catalogues_expose_gaps_and_keep_primary_usable(self):
        value = graph.build(self.root)
        nodes = graph.validate(value)[0]
        self.assertTrue(any('product decomposition gap: missing' in item for item in nodes['D1']['gaps']))
        self.assertIsNone(nodes['product-source:' + products.DEVELOPMENT_PATH]['payload']['sha256'])
        self.assertNotIn('D1', graph.completed_packages(value, set(nodes) - {'D1', 'D2', 'D3', 'D4', 'D5', 'BP-RECON-001'}))
        self.assertIsInstance(graph.status(value)['blocked'], list)

    def test_closed_boundaries_require_source_refs_and_prerequisites(self):
        for field, replacement in [('source', {'path': self.source}), ('requires', []), ('authority', 'owner')]:
            original = self.boundary[field]
            self.boundary[field] = replacement
            self.install_synthetic_catalogues()
            with self.subTest(field=field), self.assertRaises(ValueError):
                graph.build(self.root)
            self.boundary[field] = original
        self.boundary['approved'] = True
        self.install_synthetic_catalogues()
        with self.assertRaises(ValueError):
            graph.build(self.root)

    def test_boundary_prerequisite_cannot_disappear_from_child(self):
        self.boundary['requires'].append('GRAPH-RUNTIME')
        self.install_synthetic_catalogues()
        with self.assertRaisesRegex(ValueError, 'omits declared boundary prerequisites'):
            graph.build(self.root)

    def test_owner_and_coarse_dependencies_are_preserved(self):
        self.task['requires'].extend(['D2', 'R1'])
        self.install_synthetic_catalogues()
        # R1 depends on D1 transitively: refusing this cycle preserves the graph.
        with self.assertRaisesRegex(ValueError, 'cycle'):
            graph.build(self.root)

    def test_duplicate_json_command_fields_and_stale_boundary_refuse(self):
        self.install_synthetic_catalogues()
        self.write(products.BOUNDARIES_PATH, b'{"schema_version":1,"schema_version":1}')
        with self.assertRaisesRegex(ValueError, 'duplicate JSON'):
            graph.build(self.root)
        self.task['command'] = 'UNEXECUTABLE SYNTHETIC INPUT'
        self.install_synthetic_catalogues()
        with self.assertRaises(ValueError):
            graph.build(self.root)
        self.task.pop('command')
        self.boundary['source']['sha256'] = '0' * 64
        self.install_synthetic_catalogues()
        with self.assertRaisesRegex(ValueError, 'stale'):
            graph.build(self.root)

    def test_context_source_and_absence_change_invalidate_product(self):
        self.install_synthetic_catalogues()
        before = graph.build(self.root)
        self.write('backend/src/absent-synthetic.ts', b'SYNTHETIC NEW FILE\n')
        after = graph.build(self.root)
        self.assertIn(self.task['id'], graph.impact(before, after)['invalidated'])
        self.assertIn('D1', graph.impact(before, after)['invalidated'])

    def test_catalogue_and_boundary_symlinks_refused_even_when_dangling(self):
        for relative in (products.DEVELOPMENT_PATH, products.BOUNDARIES_PATH):
            path = self.root / relative
            path.symlink_to(self.root / 'missing.json')
            with self.assertRaises(ValueError):
                graph.build(self.root)
            path.unlink()

    def test_product_cannot_spoof_bp_or_setup_class(self):
        self.install_synthetic_catalogues()
        nodes = graph.validate(graph.build(self.root))[0]
        for key, classify in [('GRAPH-ADMISSION', products.is_setup_task),
                              ('BP-RECON-001', products.is_reconciliation_task)]:
            hostile = copy.deepcopy(nodes[key])
            hostile['id'] = self.task['id']
            hostile['payload']['id'] = self.task['id']
            self.assertFalse(classify(hostile))
            hostile = copy.deepcopy(nodes[key])
            hostile['payload']['work_kind'] = products.DEVELOPMENT_KIND
            self.assertFalse(classify(hostile))
        for field, replacement in [('id', 'BP-RECON-001'), ('work_kind', 'BLUEPRINT_RECONCILIATION'),
                                   ('package', 'GRAPH-SETUP')]:
            original = self.task[field]
            self.task[field] = replacement
            self.install_synthetic_catalogues()
            with self.assertRaises(ValueError):
                graph.build(self.root)
            self.task[field] = original
