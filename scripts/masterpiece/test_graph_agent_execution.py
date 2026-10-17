"""Byte-transport boundaries with real disposable Git and synthetic admission.

No provider, GE, Docker, semantic approval or canonical completion is exercised.
The explicit _accepted/config doubles cannot qualify real reservation authority.
"""
import copy
import base64
import json
import os
from pathlib import Path
import tempfile
import unittest
import uuid
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_agent_execution as transport
from scripts.masterpiece import graph_ge_bridge as bridge
from scripts.masterpiece import graph_workspace as workspace


class ReservationTransportBytesTests(unittest.TestCase):
    def setUp(self):
        self.temporary = self.enterContext(tempfile.TemporaryDirectory(prefix='bp-ge-transport-synthetic-'))
        self.home = Path(self.temporary).resolve()
        self.canonical = self.home / 'canonical'
        self.reserved = self.home / 'reserved'
        self.evidence = self.home / 'evidence'
        self.parent = self.home / 'transports'
        for root in (self.canonical, self.reserved, self.evidence, self.parent):
            root.mkdir(mode=0o700)
        self.config = {'version': '1.0.0', 'projectId': 'synthetic-original', 'name': 'Synthetic',
                       'policy': {'publication': 'none', 'requirePlanApproval': True,
                                  'requireInstalledWorkerIdentity': True, 'excludedPaths': ['.graph/**', '.agents/**']}}
        sources = {'src/a.py': b'original\n', 'docs/spec.md': b'SYNTHETIC SPEC ONLY\n',
                   'scripts/check.py': b'SYNTHETIC CHECK INPUT ONLY\n', '.gitignore': b'*.tmp\n',
                   '.graph/project.json': json.dumps(self.config).encode(),
                   '.graph/security-baseline.json': b'{"synthetic":true}\n'}
        for root in (self.canonical, self.reserved):
            for name, raw in sources.items():
                transport._write(root, name, raw, 0o644)
            transport._git(root, 'init', '-q', '--template=', '--initial-branch=fixture')
            transport._git(root, 'add', '-f', '--', *sorted(sources))
            transport._git(root, 'commit', '-q', '-m', 'Explicit synthetic source fixture')
        self.canonical_before = workspace.snapshot(self.canonical)
        self.reserved_before = workspace.snapshot(self.reserved)
        self.row = {'id': str(uuid.uuid4()), 'request_sha': 'a' * 64, 'head_sha': 'b' * 64,
                    'state': 'ACTIVE', 'response': {'response_sha256': 'c' * 64,
                    'response': {'review_process': {'sha256': 'd' * 64}}},
                    'request_value': {'owner': 'synthetic-writer', 'write_paths': ['src/a.py', 'src/new.py'],
                        'before_images': {'src/a.py': base64.b64encode(b'original\n').decode(), 'src/new.py': None},
                        'canonical_baseline': self.canonical_before, 'workspace_baseline': self.reserved_before,
                        'selection': {'node': 'SYNTHETIC-ONLY', 'inputs': {'input_paths': ['docs/spec.md']},
                            'workstream': 'product', 'graph_sha256': '1' * 64, 'source_binding': '2' * 64,
                            'prerequisites': {'SYNTHETIC-ONLY': '3' * 64}, 'feature_reference': None,
                            'integration_handoff': {'id': 'synthetic', 'owner': 'synthetic-integrator', 'seq': 0, 'head_sha': '4' * 64}}}}
        self.allowed = True
        self.enterContext(patch.object(transport, 'TRANSPORT_PARENT', self.parent))
        self.enterContext(patch.object(transport, '_accepted', side_effect=self.accepted))
        # Route only the two fixed policy reads; never mutate global graph.ROOT.
        regular = transport._regular
        def read(root, relative, expected=None, **kwargs):
            if root == graph.ROOT and relative in transport.CONTROL_PATHS:
                root = self.canonical
            return regular(root, relative, expected, **kwargs)
        self.enterContext(patch.object(transport, '_regular', side_effect=read))
        self.enterContext(patch.object(bridge, '_checked_config', side_effect=lambda value: value))

    def accepted(self, directory, owner, identifier, request_sha):
        if (directory != self.evidence or owner != 'synthetic-writer' or identifier != self.row['id']
                or request_sha != self.row['request_sha'] or not self.allowed):
            raise graph.GraphError('SYNTHETIC admission refused')
        if (workspace.snapshot(self.canonical) != self.canonical_before
                or workspace.snapshot(self.reserved) != self.reserved_before):
            raise graph.GraphError('SYNTHETIC current source changed')
        return copy.deepcopy(self.row), copy.deepcopy(self.reserved_before)

    def projection(self, **changes):
        values = {'write_paths': ['src/a.py'],
                  'source_paths': ['.gitignore', 'docs/spec.md', 'scripts/check.py', 'src/a.py'],
                  'verification_inputs': ['scripts/check.py']}
        values.update(changes)
        return transport.capture_projection(self.evidence, 'synthetic-writer', self.row['id'], self.row['request_sha'], **values)

    def seed(self):
        return transport.create_seed(self.evidence, 'synthetic-writer', self.projection(), str(uuid.uuid4()))

    def worktree(self, seed, run='synthetic-run-0001'):
        target = self.home / run
        transport._git(Path(seed['root']), 'worktree', 'add', '-b', 'graph/' + run, str(target), 'HEAD')
        return target, run

    def capture(self, seed, target, run):
        return transport.capture_capsule(self.evidence, 'synthetic-writer', seed, target, run)

    def test_real_seed_copies_exact_source_with_distinct_git_administration(self):
        seed = self.seed()
        result = workspace.snapshot(Path(seed['root']))
        self.assertEqual((Path(seed['root']) / 'src/a.py').read_bytes(), b'original\n')
        self.assertEqual(seed['project_id'], 'bp-' + seed['dispatch_uuid'])
        self.assertNotIn(result['git']['common_dir'],
                         {self.canonical_before['git']['common_dir'], self.reserved_before['git']['common_dir']})
        self.assertEqual(workspace.snapshot(self.canonical), self.canonical_before)
        self.assertEqual(workspace.snapshot(self.reserved), self.reserved_before)
        self.assertEqual(transport._git(Path(seed['root']), 'remote'), b'')
        self.assertFalse((Path(result['git']['common_dir']) / 'objects/info/alternates').exists())

    def test_source_copy_keeps_dot_and_extensionless_inputs_without_relaxing_writes(self):
        for name in ('.gitignore', '.npmrc', 'apps/portal/.typecheck-baseline', 'docs/NOTICE'):
            with self.subTest(name=name):
                target = self.home / ('source-' + str(uuid.uuid4())); target.mkdir(mode=0o700)
                transport._write(target, name, b'exact source input\n', 0o644)
                self.assertEqual(transport._regular(target, name)[0], b'exact source input\n')
                with self.assertRaises(graph.GraphError):
                    workspace.canonical_path(target, name)

    def test_source_copy_refuses_linked_parent_before_creating_directories(self):
        source = self.home / 'copy-source'; source.mkdir(mode=0o700)
        outside = self.home / 'outside'; outside.mkdir(mode=0o700)
        (source / 'alias').symlink_to(outside, target_is_directory=True)
        with self.assertRaisesRegex(graph.GraphError, 'symlink in transport source'):
            transport._write(source, 'alias/new-directory/file.py', b'never write\n', 0o644)
        self.assertEqual(list(outside.iterdir()), [])

    def test_required_private_or_secret_path_refuses_instead_of_copying(self):
        for name in ('.env.production', 'src/private.key', '.agents/private-context.md', '.graph/project.json'):
            with self.subTest(name=name), self.assertRaisesRegex(graph.GraphError, 'secret/private/excluded'):
                self.projection(source_paths=sorted(['docs/spec.md', 'scripts/check.py', 'src/a.py', name]))

    def test_missing_declared_or_verification_input_is_refused(self):
        for names in (['scripts/check.py', 'src/a.py'], ['docs/spec.md', 'src/a.py']):
            with self.subTest(names=names), self.assertRaisesRegex(graph.GraphError, 'omits a required'):
                self.projection(source_paths=names)

    def test_absence_only_permitted_for_selected_write_target(self):
        with self.assertRaisesRegex(graph.GraphError, 'input is absent'):
            self.projection(source_paths=['docs/spec.md', 'missing.py', 'scripts/check.py', 'src/a.py'],
                            verification_inputs=['missing.py', 'scripts/check.py'])
        projected = self.projection(write_paths=['src/a.py', 'src/new.py'],
                                   source_paths=['docs/spec.md', 'scripts/check.py', 'src/a.py', 'src/new.py'])
        self.assertEqual(projected['absent'], ['src/new.py'])

    def test_wrong_owner_or_changed_admission_cannot_create_seed(self):
        projection = self.projection()
        with self.assertRaisesRegex(graph.GraphError, 'admission refused'):
            transport.create_seed(self.evidence, 'other-writer', projection, str(uuid.uuid4()))
        self.allowed = False
        with self.assertRaisesRegex(graph.GraphError, 'admission refused'):
            transport.create_seed(self.evidence, 'synthetic-writer', projection, str(uuid.uuid4()))
        self.assertEqual(list(self.parent.iterdir()), [])

    def test_source_drift_between_capture_and_seed_refuses_before_copy(self):
        projection = self.projection()
        (self.reserved / 'src/a.py').write_bytes(b'foreign\n')
        with self.assertRaisesRegex(graph.GraphError, 'current source changed'):
            transport.create_seed(self.evidence, 'synthetic-writer', projection, str(uuid.uuid4()))
        self.assertEqual(list(self.parent.iterdir()), [])

    def test_existing_generation_is_never_reused(self):
        seed = self.seed()
        with self.assertRaises(FileExistsError):
            transport.create_seed(self.evidence, 'synthetic-writer', seed['projection'], seed['dispatch_uuid'])

    def test_parent_symlink_or_source_overlap_refuses(self):
        alias = self.home / 'alias'; alias.symlink_to(self.parent, target_is_directory=True)
        for parent in (alias, self.reserved):
            with self.subTest(parent=parent), patch.object(transport, 'TRANSPORT_PARENT', parent), self.assertRaises(graph.GraphError):
                self.seed()

    def test_hardlink_and_symlink_cannot_be_transport_source(self):
        source = self.reserved / 'src/a.py'
        linked = self.reserved / 'src/alias.py'
        os.link(source, linked)
        with self.assertRaises(graph.GraphError):
            transport._regular(self.reserved, 'src/a.py')
        linked.unlink()
        linked.symlink_to(source)
        with self.assertRaises(graph.GraphError):
            transport._regular(self.reserved, 'src/alias.py')

    def test_envelope_is_acyclic_and_never_grants_authority(self):
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'dispatch_uuid': str(uuid.uuid4())}
        original = copy.deepcopy(subject)
        review = {'subject_sha256': graph.digest(subject), 'request_sha256': '1' * 64,
                  'response_sha256': '2' * 64, 'record_sha256': '3' * 64}
        envelope = transport.reviewed_envelope(subject, review, review)
        self.assertEqual(subject, original)
        self.assertEqual(envelope['source_subject_sha256'], graph.digest(subject))
        self.assertFalse(envelope['implementation_authority'])
        self.assertFalse(envelope['completion_authority'])
        for field in transport.REVIEW_FIELDS:
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'review result pins'):
                transport.reviewed_envelope({**subject, field: '4' * 64}, review, review)

    def test_review_references_cannot_switch_subject_or_shape(self):
        subject = {'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1', 'dispatch_uuid': str(uuid.uuid4())}
        review = {'subject_sha256': graph.digest(subject), 'request_sha256': '1' * 64,
                  'response_sha256': '2' * 64, 'record_sha256': '3' * 64}
        for bad in ({**review, 'subject_sha256': '0' * 64}, {**review, 'approved': True}):
            with self.subTest(bad=bad), self.assertRaises(graph.GraphError):
                transport.reviewed_envelope(subject, review, bad)

    def test_source_subject_binds_actual_claim_and_distinct_generation_without_review_results(self):
        seed = self.seed()
        pins = {key: '5' * 64 for key in ('runtime_identity_sha256', 'launcher_sha256', 'providers_sha256',
                'decision_profile_sha256', 'verification_selection_sha256', 'worker_brief_sha256')}
        pins['ge_data_root'] = str(self.home / 'private-ge-data')
        subject = transport.source_subject(seed, 1, pins)
        self.assertEqual(subject['reservation']['id'], self.row['id'])
        self.assertEqual(subject['selection']['task'], 'SYNTHETIC-ONLY')
        self.assertEqual(subject['seed_commit'], seed['snapshot']['git']['head'])
        self.assertFalse(set(transport.REVIEW_FIELDS) & set(subject))
        self.assertNotEqual(graph.digest(subject), graph.digest(transport.source_subject(seed, 2, pins)))
        with self.assertRaisesRegex(graph.GraphError, 'closed runtime pins'):
            transport.source_subject(seed, 1, {**pins, 'approved': True})

    def test_candidate_capsule_uses_reserved_baseline_and_never_claims_ge_receipt(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        candidate = self.capture(seed, target, run)
        self.assertEqual(candidate['capsule']['baseline_sha256'], graph.digest(self.reserved_before))
        self.assertEqual(candidate['capsule']['changes'][0]['before'], self.reserved_before['files']['src/a.py'])
        self.assertFalse(candidate['ge_receipt_authenticated'])
        self.assertTrue(candidate['independent_capsule_review_required'])
        self.assertFalse(candidate['implementation_authority'])
        self.assertFalse(candidate['completion_authority'])
        self.assertEqual(workspace.snapshot(self.reserved), self.reserved_before)
        self.assertEqual(workspace.snapshot(self.canonical), self.canonical_before)

    def test_ignored_extra_file_is_not_hidden_by_git_or_ge_inventory(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        (target / 'hidden.tmp').write_bytes(b'unapproved\n')
        with self.assertRaisesRegex(graph.GraphError, 'outside reviewed scope'):
            self.capture(seed, target, run)

    def test_foreign_branch_or_changed_index_is_refused(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        transport._git(target, 'add', '--', 'src/a.py')
        with self.assertRaisesRegex(graph.GraphError, 'branch/base/index/config/ignore'):
            self.capture(seed, target, run)
        transport._git(target, 'reset', '-q', 'HEAD', '--', 'src/a.py')
        with self.assertRaisesRegex(graph.GraphError, 'branch/base/index/config/ignore'):
            self.capture(seed, target, 'other-run-00001')

    def test_seed_controls_or_projection_binding_cannot_be_rewritten(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        forged = copy.deepcopy(seed); forged['projection_sha256'] = '0' * 64
        with self.assertRaisesRegex(graph.GraphError, 'projection binding'):
            self.capture(forged, target, run)
        (Path(seed['root']) / '.gitignore').write_bytes(b'**\n')
        with self.assertRaisesRegex(graph.GraphError, 'seed controls'):
            self.capture(seed, target, run)

    def test_terminal_seed_read_precedes_final_source_replay(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        original = workspace.snapshot
        reads = 0
        def observe(root):
            nonlocal reads
            value = original(root)
            if Path(root) == Path(seed['root']):
                reads += 1
                if reads == 2:
                    (self.canonical / 'src/a.py').write_bytes(b'concurrent canonical change\n')
            return value
        with patch.object(workspace, 'snapshot', side_effect=observe), self.assertRaisesRegex(graph.GraphError, 'current source changed'):
            self.capture(seed, target, run)
        self.assertEqual((self.reserved / 'src/a.py').read_bytes(), b'original\n')

    def test_candidate_mode_change_or_link_is_refused(self):
        seed = self.seed(); target, run = self.worktree(seed)
        path = target / 'src/a.py'
        path.chmod(0o755)
        with self.assertRaisesRegex(graph.GraphError, 'file mode'):
            self.capture(seed, target, run)
        path.unlink(); path.symlink_to(self.reserved / 'src/a.py')
        with self.assertRaises(graph.GraphError):
            self.capture(seed, target, run)

    def test_seed_and_candidate_locations_cannot_alias_reserved_repository(self):
        seed = self.seed()
        forged = copy.deepcopy(seed); forged['root'] = str(self.reserved)
        with self.assertRaisesRegex(graph.GraphError, 'private generation'):
            self.capture(forged, self.reserved, 'synthetic-run-0001')
        with self.assertRaisesRegex(graph.GraphError, 'branch/base/index/config/ignore'):
            self.capture(seed, self.reserved, 'synthetic-run-0001')

    def test_foreign_git_alternates_or_extra_refs_are_refused(self):
        seed = self.seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        common = Path(seed['snapshot']['git']['common_dir'])
        link = common / 'objects/info/alternates'
        link.parent.mkdir(parents=True, exist_ok=True)
        link.write_text(str(Path(self.reserved_before['git']['common_dir']) / 'objects') + '\n')
        with self.assertRaisesRegex(graph.GraphError, 'alternates are prohibited'):
            self.capture(seed, target, run)
        link.unlink()
        transport._git(Path(seed['root']), 'branch', 'unreviewed-branch')
        with self.assertRaisesRegex(graph.GraphError, 'unexpected transport worktree or ref'):
            self.capture(seed, target, run)


class TaskProjectTransportTests(unittest.TestCase):
    """Real disposable copy/Git/capsule; admission and policy derivation are doubles.

    Parent bridge tests own the real closed variant policy validation. These
    tests exercise retained raw-template custody, versioning and exact derived
    seed bytes, never pretend synthetic config is an approved runtime.
    """
    accepted = ReservationTransportBytesTests.accepted
    projection = ReservationTransportBytesTests.projection
    worktree = ReservationTransportBytesTests.worktree
    capture = ReservationTransportBytesTests.capture

    def setUp(self):
        ReservationTransportBytesTests.setUp(self)
        self.config['tester'] = {'providerId': 'synthetic-tester', 'writes': ['tests/old.py']}
        self.config['verification'] = [{'id': 'base', 'image': 'synthetic@sha256:' + '1' * 64,
                                       'argv': ['python3', 'scripts/check.py']}]
        # Explicit local fixture baseline, not an alteration of installed policy.
        for root in (self.canonical, self.reserved):
            (root / '.graph/project.json').write_text(json.dumps(self.config, indent=3) + '\n')
        self.canonical_before = workspace.snapshot(self.canonical)
        self.reserved_before = workspace.snapshot(self.reserved)
        request = self.row['request_value']
        request['canonical_baseline'] = self.canonical_before
        request['workspace_baseline'] = self.reserved_before
        request['write_paths'] = sorted([*request['write_paths'], 'src/test_new.py'])
        request['before_images']['src/test_new.py'] = None
        self.variant = {'kind': 'GE_TASK_PROJECT_VARIANT_V1', 'tester_writes': ['src/test_new.py'],
                        'added_checks': [{'id': 'task-check', 'optional': True,
                                          'image': self.config['verification'][0]['image'],
                                          'argv': ['python3', 'src/test_new.py']}],
                        'check_ids': ['base', 'task-check']}
        self.enterContext(patch.object(bridge, '_task_project_config', side_effect=self.derive))

    @staticmethod
    def derive(base, variant, projection):
        # Named synthetic policy seam; the transport must still authenticate
        # exact retained bytes and compare the resulting control afterimage.
        value = copy.deepcopy(base)
        value['tester']['writes'] = copy.deepcopy(variant['tester_writes'])
        value['verification'].extend(copy.deepcopy(variant['added_checks']))
        return value

    def task_projection(self):
        return self.projection(write_paths=['src/a.py', 'src/test_new.py'],
            source_paths=['.gitignore', 'docs/spec.md', 'scripts/check.py', 'src/a.py', 'src/test_new.py'])

    def bound(self):
        projection = self.task_projection()
        raw = (self.canonical / '.graph/project.json').read_bytes()
        return projection, transport.task_project_binding(raw, self.variant, projection)

    def task_seed(self):
        projection, binding = self.bound()
        return transport.create_seed(self.evidence, 'synthetic-writer', projection,
                                     str(uuid.uuid4()), task_project=binding)

    def pins(self):
        result = {key: '5' * 64 for key in ('runtime_identity_sha256', 'launcher_sha256',
            'providers_sha256', 'decision_profile_sha256', 'verification_selection_sha256', 'worker_brief_sha256')}
        result['ge_data_root'] = str(self.home / 'private-ge-data')
        return result

    def test_v2_seed_subject_and_candidate_bind_exact_effective_project(self):
        seed = self.task_seed()
        self.assertEqual(seed['kind'], 'GE_SOURCE_SEED_V2')
        config = transport.task_project_seed_config(seed)
        self.assertEqual(config['projectId'], 'bp-' + seed['dispatch_uuid'])
        self.assertEqual(config['tester']['providerId'], self.config['tester']['providerId'])
        self.assertEqual(config['tester']['writes'], ['src/test_new.py'])
        self.assertEqual(config['policy'], self.config['policy'])
        self.assertEqual(config, json.loads((Path(seed['root']) / '.graph/project.json').read_bytes()))
        self.assertEqual(config['verification'], self.config['verification'] + self.variant['added_checks'])
        subject = transport.source_subject(seed, 1, self.pins())
        self.assertEqual(subject['kind'], 'GE_RESERVATION_SOURCE_SUBJECT_V2')
        self.assertEqual(subject['task_project_sha256'], graph.digest(seed['task_project']))
        self.assertEqual(subject['project_template_sha256'], seed['projection']['project_template_sha256'])
        review = {'subject_sha256': graph.digest(subject), 'request_sha256': '1' * 64,
                  'response_sha256': '2' * 64, 'record_sha256': '3' * 64}
        envelope = transport.reviewed_envelope(subject, review, review)
        self.assertEqual(envelope['kind'], 'GE_RESERVATION_REVIEWED_DISPATCH_V2')
        self.assertFalse(envelope['implementation_authority'])
        target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        (target / 'src/test_new.py').write_bytes(b'# synthetic prospective test bytes\n')
        candidate = self.capture(seed, target, run)
        self.assertEqual(candidate['kind'], 'GE_RESERVATION_UNREVIEWED_BYTES_V1')
        self.assertEqual(candidate['seed_sha256'], graph.digest(seed))
        self.assertEqual([row['path'] for row in candidate['capsule']['changes']], ['src/a.py', 'src/test_new.py'])
        self.assertFalse(candidate['completion_authority'])
        self.assertEqual(workspace.snapshot(self.canonical), self.canonical_before)
        self.assertEqual(workspace.snapshot(self.reserved), self.reserved_before)

    def test_binding_refuses_raw_template_variant_or_shape_substitution_before_seed(self):
        projection, binding = self.bound()
        changed_template = copy.deepcopy(binding)
        changed_template['project_template_base64'] = base64.b64encode(b'{}').decode()
        changed_variant = copy.deepcopy(binding)
        changed_variant['variant']['check_ids'] = ['base']
        missing = copy.deepcopy(binding); del missing['project_template_sha256']
        for bad in (changed_template, changed_variant, missing,
                    {**binding, 'approved': True},
                    {**binding, 'project_template_base64': binding['project_template_base64'] + '\n'},
                    {**binding, 'project_template_sha256': '0' * 64}):
            with self.subTest(binding=bad), self.assertRaises(graph.GraphError):
                transport.create_seed(self.evidence, 'synthetic-writer', projection,
                                      str(uuid.uuid4()), task_project=bad)
        self.assertEqual(list(self.parent.iterdir()), [])

    def test_historical_derivation_uses_retained_raw_template_without_current_reads(self):
        projection, binding = self.bound()
        original = (self.canonical / '.graph/project.json').read_bytes()
        self.assertNotEqual(original, json.dumps(self.config, sort_keys=True, separators=(',', ':')).encode())
        seed = transport.create_seed(self.evidence, 'synthetic-writer', projection,
                                     str(uuid.uuid4()), task_project=binding)
        (self.canonical / '.graph/project.json').write_bytes(b'{"newer":"unrelated"}\n')
        with patch.object(transport, '_regular', side_effect=AssertionError('historical proof must not read live config')):
            effective = transport.task_project_seed_config(seed)
        self.assertEqual(effective['policy'], self.config['policy'])
        self.assertEqual(base64.b64decode(seed['task_project']['project_template_base64']), original)
        with self.assertRaisesRegex(graph.GraphError, 'current source changed'):
            transport.create_seed(self.evidence, 'synthetic-writer', projection,
                                  str(uuid.uuid4()), task_project=binding)

    def test_derived_control_pin_and_inventory_cannot_be_relabelled(self):
        seed = self.task_seed()
        altered = copy.deepcopy(seed)
        altered['task_project']['variant']['tester_writes'] = ['src/new.py']
        altered['task_project']['variant_sha256'] = graph.digest(altered['task_project']['variant'])
        wrong_control = copy.deepcopy(seed); wrong_control['controls']['.graph/project.json'] = '0' * 64
        wrong_inventory = copy.deepcopy(seed); wrong_inventory['inventory']['.graph/project.json']['sha256'] = '0' * 64
        wrong_snapshot = copy.deepcopy(seed); wrong_snapshot['snapshot']['files']['.graph/project.json']['sha256'] = '0' * 64
        for bad in (altered, wrong_control, wrong_inventory, wrong_snapshot):
            with self.subTest(seed=bad), self.assertRaisesRegex(graph.GraphError, 'derived task project'):
                transport.source_subject(bad, 1, self.pins())

    def test_v1_replay_and_explicit_version_boundaries_remain_distinct(self):
        legacy = transport.create_seed(self.evidence, 'synthetic-writer', self.projection(), str(uuid.uuid4()))
        self.assertEqual(legacy['kind'], 'GE_SOURCE_SEED_V1')
        self.assertNotIn('task_project', legacy)
        old_subject = transport.source_subject(legacy, 1, self.pins())
        self.assertEqual(old_subject['kind'], 'GE_RESERVATION_SOURCE_SUBJECT_V1')
        review = {'subject_sha256': graph.digest(old_subject), 'request_sha256': '1' * 64,
                  'response_sha256': '2' * 64, 'record_sha256': '3' * 64}
        self.assertEqual(transport.reviewed_envelope(old_subject, review, review)['kind'],
                         'GE_RESERVATION_REVIEWED_DISPATCH_V1')
        seed = self.task_seed(); target, run = self.worktree(seed)
        for bad in ({**seed, 'kind': 'GE_SOURCE_SEED_V1'}, {**seed, 'approved': True},
                    {k: v for k, v in seed.items() if k != 'task_project'}):
            with self.subTest(seed=bad), self.assertRaisesRegex(graph.GraphError, 'closed source seed'):
                self.capture(bad, target, run)
        subject = transport.source_subject(seed, 1, self.pins())
        for bad in ({**subject, 'kind': 'GE_RESERVATION_SOURCE_SUBJECT_V1'},
                    {k: v for k, v in subject.items() if k != 'task_project_sha256'}):
            with self.subTest(subject=bad), self.assertRaises(graph.GraphError):
                transport.reviewed_envelope(bad, review, review)

    def test_v2_worktree_cannot_change_task_project_control(self):
        seed = self.task_seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        (target / '.graph/project.json').write_bytes(b'{}\n')
        with self.assertRaisesRegex(graph.GraphError, 'outside reviewed scope'):
            self.capture(seed, target, run)

    def test_v2_terminal_reads_still_precede_current_source_replay(self):
        seed = self.task_seed(); target, run = self.worktree(seed)
        (target / 'src/a.py').write_bytes(b'candidate\n')
        original = workspace.snapshot
        reads = 0
        def observe(root):
            nonlocal reads
            result = original(root)
            if Path(root) == Path(seed['root']):
                reads += 1
                if reads == 2:
                    (self.canonical / 'src/a.py').write_bytes(b'late source drift\n')
            return result
        with patch.object(workspace, 'snapshot', side_effect=observe), self.assertRaisesRegex(graph.GraphError, 'current source changed'):
            self.capture(seed, target, run)
        self.assertEqual((self.reserved / 'src/a.py').read_bytes(), b'original\n')


if __name__ == '__main__':
    unittest.main()
