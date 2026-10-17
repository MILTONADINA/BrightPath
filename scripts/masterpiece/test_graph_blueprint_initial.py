"""Synthetic protocol adversaries; never actual Blueprint approval evidence."""
import base64
import copy
import contextlib
import json
import os
import signal
from pathlib import Path
import unittest
from unittest.mock import patch
from scripts.masterpiece import blueprint_initial_units as units
from scripts.masterpiece import graph_blueprint_initial as initial
from scripts.masterpiece import graph_blueprint_capture as cap
from scripts.masterpiece import test_graph_blueprint_capture as legacy

SYNTHETIC = legacy.SYNTHETIC[:legacy.SYNTHETIC.index('result = dict(identity')] + r'''
identity.pop('required_global_challenges')
child = request['initial_child']
result = dict(identity, unit_reviews=[dict(v, verdict='CONFIRMED') for v in child['assigned']],
    summary='Synthetic fixture inspected all assigned bytes and relationships; not an actual semantic review.',
    challenge_attestations=(['authority_conflicts', 'unsupported_assumptions', 'stale_claims', 'implementation_as_intent']
       if child['node']['kind'] == 'GLOBAL' else []), findings=[], limitations=[],
    conclusion='NO_OBJECTION_IN_ASSIGNED_SCOPE')
MUTATION
''' + legacy.SYNTHETIC[legacy.SYNTHETIC.index('payload = json.dumps'):]
# Use the actual canonical challenge spellings, not independently invented ones.
SYNTHETIC = SYNTHETIC.replace("['authority_conflicts', 'unsupported_assumptions', 'stale_claims', 'implementation_as_intent']",
                             repr(list(cap.bp.REVIEW_CHALLENGES)))


class FixtureWitness:
    """Explicit synthetic authority double; real Witness is tested separately."""
    def __init__(self, directory, request, lease):
        self.directory, self.request = directory, request
        self.identity = cap.lease_identity(directory)
    def check(self):
        c = self.request['context']
        if cap.context(self.directory, c['owner'], c['handoff'], c['seq']) != c:
            cap.fail('synthetic witness changed')
        cap.detector(self.request['detector'])
        if cap.lease_identity(self.directory) != self.identity:
            cap.fail('synthetic lease changed')


class InitialTests(unittest.TestCase):
    setUp = legacy.CaptureTests.setUp
    put = legacy.CaptureTests.put
    make_candidate = legacy.CaptureTests.make_candidate
    baseline = legacy.CaptureTests.baseline
    observation = legacy.CaptureTests.observation
    wait_for = legacy.RecoveryTests.wait_for
    child = legacy.RecoveryTests.child
    reap_owned = legacy.RecoveryTests.reap_owned
    quiescent = legacy.RecoveryTests.quiescent

    def configure(self, mutation='pass'):
        with patch.object(legacy, 'SYNTHETIC', SYNTHETIC):
            result = legacy.CaptureTests.configure(self, mutation)
        self.stack.enter_context(patch.object(initial, 'Witness', FixtureWitness))
        return result

    def prepare(self):
        # Force the new protocol only in this tiny synthetic test. Production
        # selects it exclusively from actual total mounted input size.
        with patch.object(cap, 'mounted_input_bytes', return_value=1_000_000):
            return legacy.CaptureTests.prepare(self)

    def run_capture(self, mutation='pass'):
        self.configure(mutation)
        p = self.prepare()
        result = cap.execute(self.directory, p['request_id'], p['request_sha256'])
        return p, result, cap.request_path(self.directory, p['request_id'])

    def test_complete_initial_plan_exact_sources_candidates_spans_and_trace(self):
        manifest, files, subject = cap.candidate(self.root)
        plan = units.derive(manifest, files, subject)
        self.assertEqual(initial.reconstruct(plan), files)
        self.assertEqual({u['kind'] for u in plan['units']}, {'SOURCE', 'SPAN', 'CANDIDATE', 'TRACE'})
        self.assertEqual(sum(u['kind'] == 'SPAN' for u in plan['units']), len(subject['span_reviews']))
        self.assertEqual(sum(u['kind'] == 'CANDIDATE' for u in plan['units']), len(manifest['candidates']))
        self.assertIsNone(manifest['independent_review'])
        # Trace projections retain every semantic field and the complete
        # candidate hash; full trace arrays retain their CANDIDATE unit.
        candidates = {c['id']: c for c in manifest['candidates']}
        for unit in (u for u in plan['units'] if u['kind'] == 'TRACE'):
            for joined in unit['joins']:
                complete = candidates[joined['candidate_context']['id']]
                self.assertEqual(joined['candidate_context'],
                                 {k: v for k, v in complete.items() if k not in cap.bp.TRACE_ARRAY_KEYS})
                self.assertEqual(joined['complete_candidate_sha256'], cap.identity(complete))
                self.assertTrue(joined['declarations'])
                self.assertTrue(joined['blueprint_sources'])
        for i in range(len(plan['chunks'])):
            self.assertLessEqual(len(cap.encoded(units.payload(plan, i))), units.CONTENT_BOUND)
        with self.assertRaises(cap.review.BlueprintReviewError):
            cap.review.derive_subject(files[cap.bp.CANONICAL_MANIFEST_PATH], files[cap.bp.CANONICAL_BLUEPRINT_PATH],
                bound_file_payloads={p: b for p, b in files.items() if p not in {cap.bp.CANONICAL_MANIFEST_PATH, cap.bp.CANONICAL_BLUEPRINT_PATH}})

    def test_plan_substitution_omission_reorder_and_overbounds_refuse(self):
        manifest, files, subject = cap.candidate(self.root)
        plan = units.derive(manifest, files, subject)
        changes = [lambda p: p['units'].pop(), lambda p: p['units'].reverse(),
                   lambda p: p['chunks'][0].reverse(), lambda p: p['files'][0].update(sha256='0' * 64),
                   lambda p: p.update(domain='CANONICAL_REVIEW'),
                   lambda p: p['units'][0]['source'].update(text='x' * (units.CONTENT_BOUND + 1))]
        for change in changes:
            value = copy.deepcopy(plan)
            change(value)
            with self.assertRaises(ValueError):
                units.validate(value, manifest, files, subject)
        for index in (False, -1, len(plan['chunks']), '0'):
            with self.assertRaises(ValueError):
                units.payload(plan, index)
        with patch.object(units, 'MAX_PLAN_BYTES', 4096):
            with self.assertRaisesRegex(ValueError, 'byte budget|join count/bytes'):
                units.derive(manifest, files, subject)
        with patch.object(units, 'MAX_UNITS', 1):
            with self.assertRaisesRegex(ValueError, 'count'):
                units.derive(manifest, files, subject)
        with patch.object(units, 'MAX_JOIN_ITEMS', 0):
            with self.assertRaisesRegex(ValueError, 'join count/bytes'):
                units.derive(manifest, files, subject)
        # Exact UTF-8 source partition includes empty and boundary-spanning IDs.
        for data in [b'', ('é' * 40_000).encode(), b'x' * 24_010]:
            self.assertEqual(b''.join(data[a:b] for a, b in units.ranges(data)), data)

    def test_complete_declaration_regions_preserve_nested_fenced_and_multiline_bytes(self):
        markdown = (b'# Prelude\nID-1 reference\n## XID-1\nwrong prefix\n## ID-10\nwrong suffix\n'
                    b'  ## ID-1 contract\nbody\n### Nested\nmore\n```python\n'
                    b'## Fake ID-1\n``` still fenced\n## Also fake\n```\nlast\n'
                    b'## Next\nexcluded\n## ID-1 repeated\nsecond definition\n')
        found, header = units.declaration_regions('a.md', markdown, 'ID-1')
        self.assertIsNone(header)
        first = markdown.index(b'  ## ID-1 contract')
        end = markdown.index(b'## Next')
        second = markdown.index(b'## ID-1 repeated')
        self.assertEqual(found, [(first, end, 'COMPLETE_MARKDOWN_SECTION'),
                                 (second, len(markdown), 'COMPLETE_MARKDOWN_SECTION')])
        body = b'# A\nintro\n## Contract\nEXACT-ID body\n### Nested\nkeep\n## Other\n'
        self.assertEqual(units.declaration_regions('a.md', body, 'EXACT-ID')[0],
                         [(body.index(b'## Contract'), body.index(b'## Other'), 'COMPLETE_MARKDOWN_SECTION')])
        csv_bytes = ('id,text,refs\r\nID-10,exclude,none\r\n'
                     'ID-1,"é\r\nsecond\vline",other\r\nID-2,also,ID-1|x\r\n').encode()
        rows, header = units.declaration_regions('a.csv', csv_bytes, 'ID-1')
        self.assertEqual(csv_bytes[slice(*header)], b'id,text,refs\r\n')
        self.assertEqual([csv_bytes[a:b] for a, b, _ in rows],
                         [('ID-1,"é\r\nsecond\vline",other\r\n').encode(), b'ID-2,also,ID-1|x\r\n'])
        self.assertTrue(all(scope == 'COMPLETE_CSV_RECORD' for _, _, scope in rows))
        owner = ('é' * (units.SOURCE_CHUNK * 4)).encode()
        regions, header = units.declaration_regions('owner.json', owner, '@ENTIRE_BOUND_OWNER_DECISION')
        self.assertEqual(regions, [(0, len(owner), 'ENTIRE_OWNER_DECISION')])
        pieces = [owner[start + a:start + b] for start, end, _ in regions
                  for a, b in units.ranges(owner[start:end])]
        self.assertEqual(b''.join(pieces), owner)
        self.assertGreater(len(pieces), 4)
        other = b'x' * (units.SOURCE_CHUNK + 1) + b'ID-1' + b'y' * units.SOURCE_CHUNK
        partial, _ = units.declaration_regions('a.json', other, 'ID-1')
        self.assertTrue(all(scope == 'IDENTIFIER_NEIGHBORHOOD_NOT_COMPLETE_DECLARATION'
                            for _, _, scope in partial))
        self.assertIn(b'ID-1', b''.join(other[a:b] for a, b, _ in partial))
        # Actual TRACE units may slice a complete syntactic declaration. Their
        # completeness labels must describe only the bytes mounted in that unit.
        manifest, _, _ = cap.candidate(self.root)
        trace_path = 'docs/product/trace.md'
        trace = (b'# REQ-1 AC-1 ADR-1 BOUNDARY-1 EVIDENCE-1 SIGNAL-1 RECOVERY-1\n'
                 + ('é' * 36_000).encode() + b'\n')
        for candidate in manifest['candidates']:
            for value in candidate.values():
                for binding in value if isinstance(value, list) else [value]:
                    if isinstance(binding, dict) and binding.get('path') == trace_path:
                        binding['sha256'] = cap.bp.sha256_bytes(trace)
        self.put(trace_path, trace)
        self.put(cap.bp.CANONICAL_MANIFEST_PATH, cap.encoded(cap.bp.seal_manifest(manifest)))
        manifest, files, subject = cap.candidate(self.root)
        plan = units.derive(manifest, files, subject)
        trace_units = [u for u in plan['units'] if u['kind'] == 'TRACE' and u['source']['path'] == trace_path]
        self.assertGreater(len(trace_units), 1)
        self.assertEqual(b''.join(u['source']['text'].encode() for u in trace_units), trace)
        for unit in trace_units:
            for joined in unit['joins']:
                for binding in joined['declarations']:
                    self.assertEqual(binding['context_scope'], 'SLICE_OF_COMPLETE_MARKDOWN_SECTION')
                    self.assertEqual((binding['complete_context_start'], binding['complete_context_end']), (0, len(trace)))

    def test_real_owned_tree_compact_import_and_raw_replay(self):
        prepared, result, path = self.run_capture()
        request = cap.load(path / 'request.json')
        captured, response, raw = cap.replay(path, request, result['terminal_sha256'])
        self.assertEqual(len(captured['children']), 2)
        children = [path / 'children' / c['request_id'] for c in captured['children']]
        pids = [cap.load(p / 'owned.json')['process']['pid'] for p in children]
        self.assertEqual(len(pids), len(set(pids)))
        self.assertEqual(response['span_reviews'], request['subject']['span_reviews'])
        proposal = cap.import_proposal(self.directory, prepared['request_id'], prepared['request_sha256'], result['terminal_sha256'])
        after = {c['path']: base64.b64decode(c['after_base64']) for c in proposal['capsule']['changes']}
        compact = cap.bp.strict_json(after[cap.CAPTURE], 'compact capture')
        self.assertEqual(compact['protocol'], initial.PROTOCOL)
        self.assertEqual(compact['children'], captured['children'])
        self.assertNotIn('raw', compact)
        self.assertTrue(all(len(b) <= cap.MAX_FILE for b in after.values()))
        cap.scope_provenance(self.directory, proposal)
        # The compact object cannot hide raw-child substitution.
        (children[0] / 'events.ndjson').write_text('substituted\n')
        with self.assertRaises(ValueError):
            cap.scope_provenance(self.directory, proposal)

    def test_child_domain_nonce_coverage_and_summary_substitution_refuse(self):
        prepared, result, path = self.run_capture()
        terminal = cap.load(path / 'terminal.json')
        child_path = path / 'children' / terminal['children'][0]['request_id']
        request = cap.load(child_path / 'request.json')
        actual = cap.load(child_path / 'artifact.json')
        changes = [lambda r: r.update(domain='OWNED_CAPTURE_V1'), lambda r: r.update(nonce='0' * 64),
                   lambda r: r.update(plan_sha256='0' * 64), lambda r: r['unit_reviews'].pop(),
                   lambda r: r['unit_reviews'].reverse(), lambda r: r['unit_reviews'].append(r['unit_reviews'][0]),
                   lambda r: r.update(summary='x' * 1025), lambda r: r.update(findings=['unresolved'])]
        for change in changes:
            bad = copy.deepcopy(actual)
            change(bad)
            with self.assertRaises(ValueError):
                initial.validate_response(bad, request)

    def test_cross_chunk_objection_cannot_be_erased_or_retried(self):
        self.configure("\nif child['node']['kind'] == 'GLOBAL':\n result.update(conclusion='OBJECTION', findings=['Cross-chunk authority contradiction'], challenge_attestations=[])\n")
        prepared = self.prepare()
        path = cap.request_path(self.directory, prepared['request_id'])
        with self.assertRaisesRegex(ValueError, 'objection'):
            cap.execute(self.directory, prepared['request_id'], prepared['request_sha256'])
        self.assertTrue((path / 'failure.json').exists())
        self.assertFalse((path / 'terminal.json').exists())
        responses = [cap.load(p / 'artifact.json') for p in (path / 'children').iterdir()]
        self.assertTrue(any(v['findings'] == ['Cross-chunk authority contradiction'] for v in responses))
        with self.assertRaises(ValueError):
            cap.execute(self.directory, prepared['request_id'], prepared['request_sha256'])

    def test_all_mounted_bytes_count_and_oversized_preflight_never_launches(self):
        self.configure()
        prepared = self.prepare()
        path = cap.request_path(self.directory, prepared['request_id'])
        request = cap.load(path / 'request.json')
        manifest, files, subject = cap.candidate(self.root)
        plan = cap.load(path / 'plan.json')
        dispatch = initial.schedule(plan)
        payload = units.payload(plan, 0)
        child = initial.child_request(request, dispatch, dispatch['nodes'][0], payload)
        count = cap.mounted_input_bytes(child, files={'UNIT.json': cap.encoded(payload)})
        self.assertGreater(count, len(cap.prompt(child)) + len(cap.encoded(payload)))
        contract = cap.detector(request['detector'])
        contract['limits']['max_production_input_bytes'] = count - 1
        with self.assertRaisesRegex(ValueError, 'preflight'):
            initial.preflight(plan, request, dispatch, contract)
        self.assertFalse((path / 'intent.json').exists())

    def test_synthesis_tree_contains_every_child_once_and_refuses_missing_or_reordered_raw(self):
        prepared, result, path = self.run_capture()
        request = cap.load(path / 'request.json')
        terminal = cap.load(path / 'terminal.json')
        before = (path / 'terminal.json').read_bytes()
        terminal['children'].reverse()
        (path / 'terminal.json').write_bytes(cap.encoded(terminal))
        with self.assertRaisesRegex(ValueError, 'ordered raw'):
            cap.replay(path, request, cap.identity(terminal))
        (path / 'terminal.json').write_bytes(before)
        dispatch = cap.load(path / 'dispatch.json')
        dispatch['nodes'][-1]['children'] = []
        (path / 'dispatch.json').write_bytes(cap.encoded(dispatch))
        with self.assertRaises(ValueError):
            cap.replay(path, request, result['terminal_sha256'])
        plan = {'plan_sha256': 'a' * 64, 'chunks': [[]] * 145}
        tree = initial.schedule(plan)
        consumed = [i for n in tree['nodes'] for i in n['children']]
        self.assertEqual(len(consumed), len(set(consumed)))
        self.assertEqual(set(consumed), {n['id'] for n in tree['nodes'][:-1]})
        self.assertTrue(all(len(n['children']) <= units.SYNTHESIS_FANIN for n in tree['nodes']))

    def test_interruption_before_and_after_owned_handshake_retains_tree_recovery(self):
        for phase in ('initial_v2_after_intent', 'before_handshake', 'after_handshake'):
            with self.subTest(phase=phase):
                fixture = InitialTests('test_interruption_before_and_after_owned_handshake_retains_tree_recovery')
                fixture.setUp()
                self.addCleanup(fixture.doCleanups)
                fixture.configure()
                prepared = fixture.prepare()
                pid = fixture.child(prepared, phase)
                path = cap.request_path(fixture.directory, prepared['request_id'])
                fixture.reap_owned(pid)
                fixture.quiescent(path)
                recovered = cap.reconcile(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                self.assertEqual(recovered['protocol'], initial.PROTOCOL)
                self.assertFalse(recovered['automatic_retry'])
                self.assertFalse((path / 'terminal.json').exists())
                self.assertEqual(cap.fences(fixture.directory), [])
                # Mutating any retained partial assignment breaks recovery.
                request = cap.load(path / 'request.json')
                plan = cap.load(path / 'plan.json')
                plan['chunks'].reverse()
                plan['units'].reverse()
                (path / 'plan.json').write_bytes(cap.encoded(plan))
                with self.assertRaises(ValueError):
                    initial.recovery_record(path, request)

    def test_prepare_publishes_only_complete_history_and_retains_exact_staging(self):
        self.configure()
        with patch.object(units, 'MAX_PLAN_BYTES', 4096):
            with self.assertRaisesRegex(ValueError, 'byte budget|join count/bytes'):
                self.prepare()
        self.assertEqual(cap.history(self.directory), [])
        self.assertFalse((self.directory / 'blueprint-capture-preparation').exists())
        for phase, unknown in (('prepare_after_staged_request', False),
                               ('prepare_after_staged_plan', False),
                               ('prepare_after_staged_request', True)):
            with self.subTest(phase=phase, unknown=unknown):
                fixture = InitialTests('test_prepare_publishes_only_complete_history_and_retains_exact_staging')
                fixture.setUp()
                self.addCleanup(fixture.doCleanups)
                fixture.configure()
                pid = os.fork()
                if pid == 0:
                    def stop(name):
                        if name == phase:
                            os._exit(19)
                    try:
                        with patch.object(cap, 'point', side_effect=stop):
                            fixture.prepare()
                    except BaseException:
                        os._exit(3)
                    os._exit(4)
                _, status = os.waitpid(pid, 0)
                self.assertEqual(os.waitstatus_to_exitcode(status), 19)
                self.assertEqual(cap.history(fixture.directory), [])
                self.assertEqual(cap.fences(fixture.directory), [])
                stage = next((fixture.directory / 'blueprint-capture-preparation').iterdir())
                retained = (stage / 'request.json').read_bytes()
                self.assertFalse((stage / 'intent.json').exists())
                self.assertFalse((stage / 'terminal.json').exists())
                if unknown:
                    (stage / 'unknown').write_bytes(b'preserve unknown retained bytes')
                    with self.assertRaisesRegex(ValueError, 'unknown preparation'):
                        fixture.prepare()
                    self.assertEqual((stage / 'unknown').read_bytes(), b'preserve unknown retained bytes')
                    self.assertEqual((stage / 'request.json').read_bytes(), retained)
                    self.assertEqual(cap.history(fixture.directory), [])
                    continue
                prepared = fixture.prepare()
                path = cap.request_path(fixture.directory, prepared['request_id'])
                self.assertEqual((path / 'request.json').read_bytes(), retained)
                self.assertEqual(set(p.name for p in path.iterdir()), {'request.json', 'plan.json'})
                self.assertFalse(stage.exists())
                self.assertEqual(cap.fences(fixture.directory), [])
        # A concurrent destination is never replaced by the atomic publication.
        fixture = InitialTests('test_prepare_publishes_only_complete_history_and_retains_exact_staging')
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        fixture.configure()
        collision = []
        def obstruct(name):
            if name == 'prepare_before_history_publish':
                stage = next((fixture.directory / 'blueprint-capture-preparation').iterdir())
                target = cap.area(fixture.directory) / stage.name
                target.mkdir()
                (target / 'unknown').write_bytes(b'never clobber')
                collision.append(target)
        with patch.object(cap, 'point', side_effect=obstruct):
            with self.assertRaises(ValueError):
                fixture.prepare()
        self.assertEqual((collision[0] / 'unknown').read_bytes(), b'never clobber')
        with self.assertRaisesRegex(ValueError, 'atomically published request'):
            cap.fences(fixture.directory)

    def test_prelaunch_interruption_replays_exact_prefix_without_losing_unknown_children(self):
        for phase, inject_unknown in (('initial_v2_after_dispatch', False),
                                      ('initial_v2_after_children', False),
                                      ('initial_v2_after_children', True)):
            with self.subTest(phase=phase, inject_unknown=inject_unknown):
                fixture = InitialTests('test_prelaunch_interruption_replays_exact_prefix_without_losing_unknown_children')
                fixture.setUp()
                self.addCleanup(fixture.doCleanups)
                fixture.configure()
                prepared = fixture.prepare()
                pid = fixture.child(prepared, phase)
                path = cap.request_path(fixture.directory, prepared['request_id'])
                fixture.reap_owned(pid)
                fixture.quiescent(path)
                before = (path / 'dispatch.json').read_bytes()
                self.assertFalse((path / 'intent.json').exists())
                self.assertEqual(cap.fences(fixture.directory), [])
                if inject_unknown:
                    unknown = path / 'children' / 'unknown-owned-process'
                    unknown.mkdir()
                    with self.assertRaisesRegex(ValueError, 'unknown prelaunch'):
                        cap.fences(fixture.directory)
                    with self.assertRaises(ValueError):
                        cap.execute(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                    self.assertTrue(unknown.exists())
                    continue  # Never erase an unknown process assignment.
                result = cap.execute(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                self.assertEqual((path / 'dispatch.json').read_bytes(), before)
                self.assertEqual(result['state'], 'CAPTURED_UNTRUSTED_SEED')

    def test_child_and_root_terminal_failure_remain_recoverable_but_never_importable(self):
        for phase in ('after_terminal', 'initial_v2_after_terminal'):
            with self.subTest(phase=phase):
                fixture = InitialTests('test_child_and_root_terminal_failure_remain_recoverable_but_never_importable')
                fixture.setUp()
                self.addCleanup(fixture.doCleanups)
                fixture.configure()
                prepared = fixture.prepare()
                path = cap.request_path(fixture.directory, prepared['request_id'])
                pid = os.fork()
                if pid == 0:
                    def fail_after_terminal(name):
                        if name == phase:
                            raise RuntimeError('synthetic retained terminal interruption')
                    try:
                        with patch.object(cap, 'point', side_effect=fail_after_terminal):
                            cap.execute(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                    except BaseException:
                        os._exit(0)
                    os._exit(3)
                _, status = os.waitpid(pid, 0)
                self.assertEqual(os.waitstatus_to_exitcode(status), 0)
                self.assertTrue((path / 'failure.json').exists())
                self.assertTrue(any((p / 'terminal.json').exists() for p in (path / 'children').iterdir()))
                target = path if phase == 'initial_v2_after_terminal' else next((path / 'children').iterdir())
                saved = (target / 'terminal.json').read_bytes()
                bad = cap.load(target / 'terminal.json')
                bad['state'] = 'FORGED'
                (target / 'terminal.json').write_bytes(cap.encoded(bad))
                with self.assertRaises(ValueError):
                    cap.reconcile(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                (target / 'terminal.json').write_bytes(saved)
                request = cap.load(path / 'request.json')
                with self.assertRaises(ValueError):
                    cap.replay(path, request, cap.identity(cap.load(path / 'terminal.json')) if (path / 'terminal.json').exists() else '0' * 64)
                recovered = cap.reconcile(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                self.assertFalse(recovered['anchor_authority'])
                self.assertFalse(recovered['automatic_retry'])
                self.assertEqual((target / 'terminal.json').read_bytes(), saved)
                self.assertTrue((path / 'failure.json').exists())
                self.assertEqual(cap.fences(fixture.directory), [])

    def test_real_witness_refuses_source_control_owner_and_tool_drift(self):
        # This test uses the actual fast witness with finite explicit authority
        # doubles, and tests each dependency independently.
        self.configure()
        prepared = self.prepare()
        request = cap.load(cap.request_path(self.directory, prepared['request_id']) / 'request.json')
        request_path = cap.request_path(self.directory, prepared['request_id'])
        request['context']['control'] = {'synthetic_rows': [[1, 'owner']]}
        (request_path / 'request.json').write_bytes(cap.encoded(request))
        cap.write_new(request_path / 'dispatch.json', initial.schedule(cap.load(request_path / 'plan.json')))
        owner = {'node': cap.TASK, 'head_sha': self.head}
        with contextlib.ExitStack() as stack:
            stack.enter_context(patch.object(cap.runtime, 'connect', return_value=contextlib.nullcontext(object())))
            stack.enter_context(patch.object(cap.scopes, 'assert_closed'))
            stack.enter_context(patch.object(cap.scopes, 'ownership'))
            stack.enter_context(patch.object(cap.handoffs, 'current_record', return_value=owner))
            control = stack.enter_context(patch.object(cap.controller, 'control_snapshot', return_value={'synthetic_rows': [(1, 'owner')]}))
            fd = os.open(self.directory / 'execution.lock', os.O_RDONLY)
            self.addCleanup(os.close, fd)
            # Resolve the actual class saved before configure installed its double.
            witness = REAL_WITNESS(self.directory, request, fd)
            witness.check()
            request_raw = (request_path / 'request.json').read_bytes()
            changed = copy.deepcopy(request)
            changed['reviewer'] = 'different-reviewer'
            (request_path / 'request.json').write_bytes(cap.encoded(changed))
            with self.assertRaises(ValueError): witness.check()
            (request_path / 'request.json').write_bytes(request_raw)
            control.return_value = {'changed': True}
            with self.assertRaises(ValueError): witness.check()
            control.return_value = request['context']['control']
            owner['node'] = 'OTHER'
            with self.assertRaises(ValueError): witness.check()
            owner['node'] = cap.TASK
            source = self.root / cap.bp.CANONICAL_BLUEPRINT_PATH
            source.write_bytes(source.read_bytes() + b'changed')
            with self.assertRaises(ValueError): witness.check()
            source.write_bytes(source.read_bytes()[:-7])
            with patch.object(cap, 'detector', side_effect=ValueError('tool changed')):
                with self.assertRaises(ValueError): witness.check()

    def test_historical_capture_fences_import_without_new_helper(self):
        # New helper is loaded only when a V2 request is actually encountered.
        with patch.object(cap, 'initial_helper', side_effect=ValueError('unavailable')):
            self.assertEqual(cap.fences(self.directory), [])
            self.assertFalse(cap.initial_v2({'schema_version': 1}))
            self.assertEqual(cap.response_schema()['type'], 'object')

    def test_reboot_renumbered_tree_reconciles_but_replaced_lock_refuses(self):
        for replaced in (False, True):
            with self.subTest(replaced=replaced):
                fixture = InitialTests('test_reboot_renumbered_tree_reconciles_but_replaced_lock_refuses')
                fixture.setUp()
                self.addCleanup(fixture.doCleanups)
                fixture.configure()
                prepared = fixture.prepare()
                pid = fixture.child(prepared, 'before_handshake')
                path = cap.request_path(fixture.directory, prepared['request_id'])
                fixture.reap_owned(pid)
                fixture.quiescent(path)
                if replaced:
                    legacy.replace_lock(fixture.directory)
                    with self.assertRaisesRegex(ValueError, 'execution lease substituted'):
                        cap.reconcile(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                    self.assertFalse((path / 'reconciled.json').exists())
                    continue
                recorded = cap.load(path / 'intent.json')['lease']
                with legacy.renumbered_lock(fixture.directory):
                    self.assertNotEqual(cap.lease_identity(fixture.directory)['device'], recorded['device'])
                    recovered = cap.reconcile(fixture.directory, prepared['request_id'], prepared['request_sha256'])
                    self.assertEqual(recovered['protocol'], initial.PROTOCOL)
                    self.assertEqual(cap.fences(fixture.directory), [])
                # A launch-time check stays exact: a descriptor that reports a
                # different device from the lock's path is not this lease.
                request = cap.load(path / 'request.json')
                fd = os.open(fixture.directory / 'execution.lock', os.O_RDONLY)
                self.addCleanup(os.close, fd)
                real_fstat = os.fstat
                with patch.object(os, 'fstat', lambda *a, **k: legacy._renumbered(real_fstat(*a, **k))):
                    with self.assertRaisesRegex(ValueError, 'invocation lease differs'):
                        REAL_WITNESS(fixture.directory, request, fd)


REAL_WITNESS = initial.Witness
if __name__ == '__main__':
    unittest.main()
