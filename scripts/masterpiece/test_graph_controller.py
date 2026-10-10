"""Primary-controller selection tests; review handoffs never imply approval."""
import json
from contextlib import ExitStack, contextmanager
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece.graph_tasks import SETUP_TASKS


class ControllerTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-graph-controller-test-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        self.local = runtime.observe(self.directory)
        self.authority = {"graph_sha256": graph.digest(self.value), "authority_evidence": [],
                          "blockers": [{"authority": "BLUEPRINT-SEMANTICS", "state": "NOT_ADMITTED"}]}

    def select(self):
        with patch.object(controller.runtime, "observe", return_value=self.local), \
             patch.object(controller.graph_authorities, "status", return_value=self.authority):
            return controller.next_work(self.directory)

    @contextmanager
    def renewal_evidence(self, completed=(), *, historical=False, bootstrap=True):
        # Explicit receipt doubles: exercise the real selector/assignment/rebind
        # composition, not independent approval or registered check admission.
        local = {**self.local, 'checks': [{**item, 'state': 'VERIFIED_LOCAL_CHECK'}
                                        for item in self.local['checks']]}
        if historical:
            local['binding'] = '0' * 64
        with ExitStack() as stack:
            if historical:
                stack.enter_context(patch.object(runtime, 'binding', return_value=local['binding']))
            stack.enter_context(patch.object(runtime, 'observe', return_value=local))
            stack.enter_context(patch.object(controller.graph_authorities, 'status', return_value=self.authority))
            stack.enter_context(patch.object(controller.graph_bootstrap, 'observe', return_value={
                'state': 'CURRENT_ENGINEERING_EVIDENCE' if bootstrap else 'NOT_ADMITTED', 'id': 'GRAPH-TASKS'}))
            stack.enter_context(patch.object(controller.graph_completion, 'observe', return_value={
                'binding': local['binding'], 'tasks': [
                    {'id': task, 'state': 'CURRENT_ENGINEERING_COMPLETION', 'review_sha256': 'fixture-only'}
                    for task in completed]}))
            yield local

    def retained_execution(self):
        handoffs.initialize(self.directory)
        with self.renewal_evidence(('GRAPH-DASHBOARD', 'GRAPH-COMPLETION', 'GRAPH-ADMISSION'), historical=True):
            assigned = handoffs.assign(self.directory, 'codex-main', expected_graph=graph.digest(self.value))
        self.assertEqual(assigned['active']['node'], 'GRAPH-EXECUTION')
        return assigned['active']['id']

    def test_retained_revalidation_ignores_higher_priority_siblings(self):
        identifier = self.retained_execution()
        with self.renewal_evidence():
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['action'], 'REVALIDATE_HANDOFF')
            self.assertEqual(selected['handoff']['id'], identifier)
            self.assertEqual(selected['waiting_on'], ['GRAPH-ADMISSION'])
            self.assertEqual(selected['prerequisite_action']['node'], 'GRAPH-ADMISSION')
        with self.renewal_evidence(bootstrap=False):
            self.assertEqual(controller.next_work(self.directory)['prerequisite_action']['node'], 'GRAPH-TASKS')

    def test_prerequisite_selection_observes_each_boundary_once(self):
        self.retained_execution()
        with self.renewal_evidence(bootstrap=False), \
             patch.object(handoffs, 'observe', wraps=handoffs.observe) as ownership:
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['prerequisite_action']['node'], 'GRAPH-TASKS')
            for observer in (runtime.observe, controller.graph_authorities.status,
                             controller.graph_bootstrap.observe, controller.graph_completion.observe,
                             ownership):
                self.assertEqual(observer.call_count, 1)

    def test_observation_bundle_preserves_primary_and_fixed_components(self):
        with self.renewal_evidence():
            observed = controller.next_observation(self.directory)
            self.assertEqual(observed['primary']['node'], 'GRAPH-DASHBOARD')
            self.assertEqual(set(observed), {'primary', 'observations'})
            self.assertEqual(set(observed['observations']), {'bootstrap', 'completion', 'canonical', 'features'})
            self.assertEqual(observed['observations']['bootstrap']['id'], 'GRAPH-TASKS')
            self.assertEqual(observed['observations']['completion']['tasks'], [])
            self.assertEqual(observed['observations']['canonical'], self.authority)
            for observer in (runtime.observe, controller.graph_authorities.status,
                             controller.graph_bootstrap.observe, controller.graph_completion.observe):
                self.assertEqual(observer.call_count, 1)

    def test_primary_combines_canonical_proof_with_completed_blueprint_prerequisites(self):
        # Receipt doubles test the installed selector, not Blueprint approval.
        from scripts.masterpiece import graph_authorities
        self.authority = graph_authorities.project(self.value, {
            'BLUEPRINT-SEMANTICS': {'authority': 'synthetic canonical proof only'}}, [])
        completed = set(SETUP_TASKS) - {'GRAPH-TASKS'}
        completed.update(node['id'] for node in self.value['nodes']
                         if node.get('payload', {}).get('package') == 'BLUEPRINT-RECONCILIATION')
        with self.renewal_evidence(completed), \
                patch.object(controller, '_select_pending', wraps=controller._select_pending) as select:
            controller.next_work(self.directory)
        available = select.call_args.args[6]
        self.assertIn('BLUEPRINT-RECONCILIATION', available)
        self.assertIn('BLUEPRINT-SEMANTICS', available)
        self.assertNotIn('D1', available)

    def test_second_observation_replays_changed_evidence(self):
        with self.renewal_evidence():
            first = controller.next_observation(self.directory)
            controller.graph_bootstrap.observe.return_value = {'id': 'GRAPH-TASKS', 'state': 'NOT_ADMITTED'}
            second = controller.next_observation(self.directory)
            self.assertEqual(first['primary']['node'], 'GRAPH-DASHBOARD')
            self.assertEqual(second['primary']['node'], 'GRAPH-TASKS')
            self.assertEqual(first['observations']['bootstrap']['state'], 'CURRENT_ENGINEERING_EVIDENCE')
            self.assertEqual(second['observations']['bootstrap']['state'], 'NOT_ADMITTED')
            self.assertEqual(controller.graph_completion.observe.call_count, 2)

    def test_live_worker_bundle_leaves_unobserved_components_unavailable(self):
        with self.renewal_evidence() as local:
            local['live_process_attempts'] = ['fixture-live-worker']
            observed = controller.next_observation(self.directory)
            self.assertEqual(observed['primary']['action'], 'OBSERVE_EXISTING_EXECUTION')
            self.assertIsNone(observed['observations']['bootstrap'])
            self.assertIsNone(observed['observations']['completion'])
            self.assertEqual(observed['observations']['canonical'], self.authority)
            controller.graph_bootstrap.observe.assert_not_called()
            controller.graph_completion.observe.assert_not_called()

    def test_execution_bundle_preserves_early_source_witness(self):
        from scripts.masterpiece import graph_execution
        early = {'action': 'OBSERVE_EXISTING_EXECUTION', 'execution': 'fixture-execution'}
        with patch.object(graph_execution, 'recommendation', return_value=early), \
             patch.object(graph_execution, 'source_witness', return_value='fixture-binding') as witness, \
             patch.object(graph, 'build', side_effect=AssertionError('early execution must not build graph')):
            observed = controller.next_observation(self.directory)
            self.assertEqual(observed['primary'], early)
            self.assertEqual(observed['observations'], {'bootstrap': None, 'completion': None, 'canonical': None})
            self.assertEqual(witness.call_count, 2)

    def test_bundle_terminal_checkpoint_refuses_publication(self):
        active = self.assign_checkpoint_fixture()
        with self.renewal_evidence():
            def changed_completion(*args, **kwargs):
                self.checkpoint_fixture(active)
                return {'tasks': [], 'available': {}}
            controller.graph_completion.observe.side_effect = changed_completion
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                controller.next_observation(self.directory)

    def test_bundle_terminal_source_drift_refuses_publication(self):
        with self.renewal_evidence(), \
             patch.object(runtime, 'binding', side_effect=[self.local['binding'], 'changed']):
            with self.assertRaisesRegex(graph.GraphError, 'source changed during primary'):
                controller.next_observation(self.directory)

    def test_bundle_early_execution_terminal_drift_refuses_publication(self):
        from scripts.masterpiece import graph_execution
        with patch.object(graph_execution, 'recommendation', return_value={
                'action': 'OBSERVE_EXISTING_EXECUTION', 'execution': 'fixture-execution'}), \
             patch.object(graph_execution, 'source_witness', side_effect=['before', 'changed']):
            with self.assertRaisesRegex(graph.GraphError, 'source changed during primary'):
                controller.next_observation(self.directory)

    def test_bundle_refuses_changed_terminal_control_identities(self):
        for field in ('attempts', 'graph_bootstrap', 'graph_completion', 'graph_setup_installations', 'graph_scopes'):
            with self.subTest(field=field), self.renewal_evidence(), \
                 patch.object(controller, 'control_snapshot', side_effect=[{}, {field: 'changed'}]):
                with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                    controller.next_observation(self.directory)

    def test_late_installation_review_refuses_primary_selection(self):
        from scripts.masterpiece import graph_execution
        with self.renewal_evidence():
            def late_installation(*args, **kwargs):
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute(graph_execution.INSTALL_TABLE)
                    db.execute('INSERT INTO graph_setup_installations VALUES (?,?,?,NULL,NULL)',
                               ('fixture-installation', '{}', 'fixture-request'))
                return {'tasks': [], 'available': {}}
            controller.graph_completion.observe.side_effect = late_installation
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                controller.next_observation(self.directory)

    def test_open_scope_bundle_does_not_observe_completion(self):
        from scripts.masterpiece import graph_execution, graph_scopes, graph_repairs
        with self.renewal_evidence(), \
             patch.object(graph_execution, 'recommendation', return_value=None), \
             patch.object(graph_repairs, 'recovery_recommendation', return_value=None), \
             patch.object(graph_scopes, 'observe', return_value={
                 'state': 'RECONCILE_GRAPH_SCOPE', 'implementation_authority': False}):
            observed = controller.next_observation(self.directory)
            self.assertEqual(observed['primary']['action'], 'RECONCILE_GRAPH_SCOPE')
            self.assertIsNone(observed['observations']['bootstrap'])
            self.assertIsNone(observed['observations']['completion'])
            controller.graph_completion.observe.assert_not_called()

    def test_invalid_graph_recovery_bundle_keeps_historical_source_fence(self):
        from scripts.masterpiece import graph_execution, graph_scopes
        with patch.object(graph_execution, 'recommendation', return_value=None), \
             patch.object(graph, 'build', side_effect=graph.GraphError('fixture invalid graph')), \
             patch.object(graph_scopes, 'observe', return_value={
                 'state': 'RECONCILE_GRAPH_SCOPE', 'scope': 'fixture-scope',
                 'recovery_source_binding': 'fixture-binding', 'implementation_authority': False}), \
             patch.object(graph_scopes, 'current_source_binding', return_value='fixture-binding') as witness:
            observed = controller.next_observation(self.directory)
            self.assertEqual(observed['primary']['action'], 'RECONCILE_GRAPH_SCOPE')
            self.assertEqual(observed['primary']['current_graph_error'], 'fixture invalid graph')
            self.assertEqual(observed['observations'], {'bootstrap': None, 'completion': None, 'canonical': None})
            witness.assert_called_once_with(self.directory, 'fixture-scope')

    def test_ready_stale_owner_rebinds_without_sibling_renewal(self):
        identifier = self.retained_execution()
        with self.renewal_evidence(('GRAPH-ADMISSION',)):
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['waiting_on'], [])
            self.assertEqual(selected['prerequisite_action']['node'], 'GRAPH-EXECUTION')
            rebound = handoffs.rebind(self.directory, identifier, 'codex-main', 0,
                expected_graph=graph.digest(self.value), reason='Actual prerequisites current; siblings remain stale')
            self.assertEqual((rebound['event'], rebound['seq']), ('REBOUND', 1))
            resumed = controller.next_work(self.directory)
            self.assertEqual((resumed['action'], resumed['node']), ('RESUME_HANDOFF', 'GRAPH-EXECUTION'))
            self.assertEqual(resumed['handoff']['id'], identifier)

    def test_no_owner_assignment_keeps_global_priority(self):
        handoffs.initialize(self.directory)
        with self.renewal_evidence():
            self.assertEqual(controller.next_work(self.directory)['node'], 'GRAPH-DASHBOARD')
            assigned = handoffs.assign(self.directory, 'codex-main', expected_graph=graph.digest(self.value))
            self.assertEqual(assigned['active']['node'], 'GRAPH-DASHBOARD')
            handoffs.append(self.directory, assigned['active']['id'], 'codex-main', 0,
                            'RELEASED', {'reason': 'Fixture-only nonterminal transfer'})
            self.assertEqual(controller.next_work(self.directory)['node'], 'GRAPH-DASHBOARD')

    def test_evidenced_owner_requires_release_for_nested_selection(self):
        identifier = self.retained_execution()
        with self.renewal_evidence(('GRAPH-ADMISSION', 'GRAPH-EXECUTION')):
            for include_handoff in (True, False):
                selected = controller.next_work(self.directory, include_handoff=include_handoff)
                self.assertEqual(selected['action'], 'RELEASE_EVIDENCED_HANDOFF')
                self.assertEqual(selected['handoff']['id'], identifier)
            with self.assertRaisesRegex(graph.GraphError, 'prerequisites'):
                handoffs.rebind(self.directory, identifier, 'codex-main', 0,
                    expected_graph=graph.digest(self.value), reason='Cannot rebind completed ownership')

    def test_removed_or_nonengineering_owner_refuses_global_fallback(self):
        self.retained_execution()
        with self.renewal_evidence():
            for node in ('REMOVED-RETAINED-TASK', 'ZERO'):
                with patch.object(handoffs, 'observe', return_value={'storage': 'READY', 'active': {
                        'node': node, 'state': 'REVALIDATION_REQUIRED'}}):
                    for include_handoff in (True, False):
                        with self.assertRaisesRegex(graph.GraphError, 'retained handoff'):
                            controller.next_work(self.directory, include_handoff=include_handoff)

    def test_owned_renewal_preserves_failed_check_and_live_worker_precedence(self):
        self.retained_execution()
        with self.renewal_evidence() as local:
            local['checks'][0].update(state='RETRY_REQUIRED', attempt='retained-failed-check')
            selected = controller.next_work(self.directory)['prerequisite_action']
            self.assertEqual((selected['action'], selected['node']), ('INSPECT_AND_REPAIR_CHECK', 'GRAPH-PROJECTION'))
            local['live_process_attempts'] = ['fixture-live-worker']
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['action'], 'OBSERVE_EXISTING_EXECUTION')
            self.assertFalse(selected['automatic_restart'])

    def test_first_action_is_a_graph_selected_registered_check(self):
        result = self.select()
        self.assertEqual(result["action"], "RUN_REGISTERED_CHECK")
        self.assertEqual(result["node"], "GRAPH-PROJECTION")
        self.assertIn("scripts/masterpiece/engineering_graph.py", result["command"])

    def test_current_user_graph_setup_priority_precedes_unrelated_product_work(self):
        for item in self.local["checks"]:
            item["state"] = "VERIFIED_LOCAL_CHECK"
        result = self.select()
        self.assertEqual(result["node"], "GRAPH-TASKS")
        self.assertEqual(result["action"], "REVIEW_OR_DECOMPOSE")
        self.assertFalse(result["implementation_approval"])
        self.assertFalse(result["completion_authority"])
        self.assertTrue(result["unresolved"])

    def test_completed_setup_selects_first_source_bound_blueprint_task(self):
        with self.renewal_evidence(tuple(sorted(SETUP_TASKS))):
            result = controller.next_work(self.directory)
        self.assertEqual((result["action"], result["node"]), ("REVIEW_OR_DECOMPOSE", "BP-RECON-001"))
        self.assertFalse(result["implementation_approval"])
        self.assertFalse(result["completion_authority"])
        self.assertIn("reviewed candidate disposition", result["unresolved"][0])

    def test_declaration_only_agent_task_is_selected_before_setup_package(self):
        # Synthetic predecessor receipts exercise scheduling only; they do not
        # create a completion handler or supply real completion authority.
        pending = {'GRAPH-AGENT-LAUNCH', 'GRAPH-PR-PUBLICATION', 'GRAPH-DETECTOR-COMPAT'}
        completed = SETUP_TASKS - pending
        with self.renewal_evidence(tuple(sorted(completed))):
            selected = controller.next_work(self.directory)
        # Core setup makes the higher-priority reconciliation lane eligible;
        # unfinished agent declarations must not starve that product work.
        self.assertEqual((selected['action'], selected['node']),
                         ('REVIEW_OR_DECOMPOSE', 'BP-RECON-001'))
        self.assertFalse(selected['implementation_approval'])
        self.assertFalse(selected['completion_authority'])
        # Isolate the remaining graph-lane ordering with explicit receipt doubles,
        # as in the combined Blueprint-prerequisite fixture above.
        completed.update(node['id'] for node in self.value['nodes']
                         if node.get('payload', {}).get('package') == 'BLUEPRINT-RECONCILIATION')
        with self.renewal_evidence(tuple(sorted(completed))):
            result = controller.next_work(self.directory)
        self.assertEqual((result['action'], result['node']),
                         ('PREPARE_BLUEPRINT_MATRIX', 'BLUEPRINT-SEMANTICS'))
        self.assertFalse(result['implementation_authority'])
        self.assertFalse(result['completion_authority'])
        # Reconciliation receipts cannot substitute for semantic approval. Supply
        # that separate authority double before checking the graph-lane ordering.
        self.authority = controller.graph_authorities.project(self.value, {
            'BLUEPRINT-SEMANTICS': {'authority': 'synthetic canonical proof only'}}, [])
        with self.renewal_evidence(tuple(sorted(completed))):
            result = controller.next_work(self.directory)
        self.assertEqual((result['action'], result['node']),
                         ('REVIEW_OR_DECOMPOSE', 'GRAPH-AGENT-LAUNCH'))
        self.assertFalse(result['implementation_approval'])
        self.assertFalse(result['completion_authority'])

    def test_failed_check_routes_to_repair_not_automatic_retry(self):
        self.local["checks"][0].update(state="RETRY_REQUIRED", attempt="retained")
        result = self.select()
        self.assertEqual(result["action"], "INSPECT_AND_REPAIR_CHECK")
        self.assertEqual(result["attempt"], "retained")
        self.assertFalse(result["automatic_retry"])

    def test_scoped_bootstrap_evidence_unlocks_successor_not_parent_or_product(self):
        for item in self.local["checks"]:
            item["state"] = "VERIFIED_LOCAL_CHECK"
        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}):
            result = self.select()
        self.assertEqual(result["node"], "GRAPH-DASHBOARD")
        self.assertFalse(result["implementation_approval"])
        self.assertFalse(result["completion_authority"])

    def test_evidenced_dashboard_selection_fixture_advances_to_completion(self):
        # Catalogue selection only. Synthetic availability is not an actual review.
        for item in self.local["checks"]:
            item["state"] = "VERIFIED_LOCAL_CHECK"
        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(controller.graph_completion, "observe", return_value={"tasks": [
                 {"id": "GRAPH-DASHBOARD", "state": "CURRENT_ENGINEERING_COMPLETION", "review_sha256": "fixture-only"}
             ], "available": {"GRAPH-DASHBOARD": "fixture-only"}}):
            result = self.select()
        self.assertEqual(result["node"], "GRAPH-COMPLETION")
        self.assertFalse(result["implementation_approval"])
        self.assertFalse(result["completion_authority"])

    def test_completion_construction_does_not_steal_active_admission_handoff(self):
        for item in self.local["checks"]:
            item["state"] = "VERIFIED_LOCAL_CHECK"
        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(handoffs, "observe", return_value={"storage": "READY", "active": {"node": "GRAPH-ADMISSION", "state": "RESUMABLE"}}):
            result = self.select()
        self.assertEqual(result["action"], "RESUME_HANDOFF")
        self.assertEqual(result["node"], "GRAPH-ADMISSION")

    def test_evidenced_active_task_requires_explicit_coordination_release(self):
        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(handoffs, "observe", return_value={"storage": "READY", "active": {"node": "GRAPH-TASKS", "state": "RESUMABLE"}}):
            result = self.select()
        self.assertEqual(result["action"], "RELEASE_EVIDENCED_HANDOFF")
        self.assertFalse(result["automatic_release"])

    def test_unchanged_handoff_cannot_resume_after_prerequisite_evidence_loss(self):
        with patch.object(handoffs, "observe", return_value={"storage": "READY", "active": {"node": "GRAPH-TASKS", "state": "RESUMABLE"}}):
            result = self.select()
        self.assertEqual(result["action"], "REVALIDATE_HANDOFF")
        self.assertEqual(result["waiting_on"], ["GRAPH-RUNTIME"])
        self.assertEqual(result["prerequisite_action"]["node"], "GRAPH-PROJECTION")

    def test_live_descendants_route_to_observation_not_another_task(self):
        self.local["live_process_attempts"] = ["owned-process"]
        result = self.select()
        self.assertEqual(result["action"], "OBSERVE_EXISTING_EXECUTION")
        self.assertEqual(result["attempts"], ["owned-process"])
        self.assertFalse(result["automatic_restart"])

    def test_changed_graph_rejects_mixed_selection_evidence(self):
        self.authority["graph_sha256"] = "stale"
        with self.assertRaisesRegex(graph.GraphError, "changed"):
            self.select()

    def test_stale_local_binding_rejects_mixed_selection_evidence(self):
        self.local["binding"] = "stale"
        with self.assertRaisesRegex(graph.GraphError, "changed"):
            self.select()

    def assign_checkpoint_fixture(self):
        selected = {"action": "REVIEW_OR_DECOMPOSE", "node": "GRAPH-TASKS",
                    "graph_sha256": graph.digest(self.value), "source_binding": self.local["binding"],
                    "implementation_approval": False, "completion_authority": False}
        with patch.object(controller, "next_work", return_value=selected):
            return handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))["active"]

    def checkpoint_fixture(self, active):
        handoffs.append(self.directory, active["id"], "codex-main", 0, "CHECKPOINT",
                        {"summary": "Late fixture observation", "next_action": "Re-review", "findings": []})

    def test_late_handoff_checkpoint_refuses_mixed_primary_selection(self):
        active = self.assign_checkpoint_fixture()
        observe = handoffs.observe

        def checkpoint_during_handoff(*args, **kwargs):
            self.checkpoint_fixture(active)
            return observe(*args, **kwargs)

        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(handoffs, "observe", side_effect=checkpoint_during_handoff):
            with self.assertRaisesRegex(graph.GraphError, "control evidence changed"):
                self.select()
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)

    def test_late_completion_checkpoint_refuses_stale_bootstrap_aggregate(self):
        active = self.assign_checkpoint_fixture()

        def checkpoint_during_completion(*args, **kwargs):
            self.checkpoint_fixture(active)
            return {"tasks": [], "available": {}}

        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(controller.graph_completion, "observe", side_effect=checkpoint_during_completion):
            with self.assertRaisesRegex(graph.GraphError, "control evidence changed"):
                self.select()
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)

    def test_terminal_source_replay_checkpoint_refuses_primary_selection(self):
        active = self.assign_checkpoint_fixture()
        binding = runtime.binding
        calls = 0

        def checkpoint_during_terminal_binding(value):
            nonlocal calls
            calls += 1
            current = binding(value)
            if calls == 3:
                self.checkpoint_fixture(active)
            return current

        with patch.object(controller.graph_bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS"}), \
             patch.object(runtime, "binding", side_effect=checkpoint_during_terminal_binding):
            with self.assertRaisesRegex(graph.GraphError, "control evidence changed"):
                self.select()
        self.assertEqual(calls, 3)
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)

    def test_primary_cli_runs_selected_check_and_then_selects_its_dependent(self):
        command = [sys.executable, "-B", str(graph.ROOT / "scripts/masterpiece/engineering_graph.py")]
        selected = subprocess.run([*command, "next", "--evidence-dir", str(self.directory)], capture_output=True, text=True, timeout=None)
        self.assertEqual(selected.returncode, 0, selected.stderr)
        self.assertEqual(json.loads(selected.stdout)["node"], "GRAPH-PROJECTION")
        executed = subprocess.run([*command, "run", "--evidence-dir", str(self.directory), "--task", "GRAPH-PROJECTION"], capture_output=True, text=True, timeout=None)
        self.assertEqual(executed.returncode, 0, executed.stderr)
        self.assertEqual(json.loads(executed.stdout)["state"], "PASSED")
        following = subprocess.run([*command, "next", "--evidence-dir", str(self.directory)], capture_output=True, text=True, timeout=None)
        self.assertEqual(following.returncode, 0, following.stderr)
        self.assertEqual(json.loads(following.stdout)["node"], "GRAPH-RUNTIME")


if __name__ == "__main__":
    unittest.main()


# Explicit protocol fixtures. These tests exercise owned journal/schema
# boundaries and never claim canonical producer, native or product approval.
def lifecycle_request(operation='CENTRAL'):
    from scripts.masterpiece import graph_lifecycle as life
    return {'kind':life.KIND,'id':'11111111-1111-4111-8111-111111111111',
        'operation':operation,'node':life.OPERATIONS[operation]['node'],'owner':'fixture-owner',
        'ownership':None,'selection':{},'graph_sha256':'a'*64,'source_binding':'b'*64,
        'control':{},'canonical_before':{},'inputs':{},
        'stages':list(life.OPERATIONS[operation]['stages']),'exclusions':list(life.EXCLUSIONS)}


class LifecycleBoundaryTests(unittest.TestCase):
    def test_closed_harness_routes_never_expand_setup_or_owner_authority(self):
        from scripts.masterpiece import graph_lifecycle as life, graph_tasks as tasks
        self.assertNotIn('H1-HARNESS',tasks.SETUP_TASKS)
        self.assertNotIn('H2-LAUNCHER-RECOVERY',tasks.SETUP_TASKS)
        self.assertEqual(life.OPERATIONS['HARNESS_RUN']['stages'],('H1_AGGREGATE',))
        self.assertEqual(life.OPERATIONS['OWNER_RELEASE']['stages'],('OWNER_OBSERVE',))
        self.assertEqual(life.RELEASE_CONSUMERS,())
        with self.assertRaises(graph.GraphError): life.validate_inputs('CENTRAL',{'argv':['true']},current=False)
        with self.assertRaises(graph.GraphError): life.validate_inputs('CENTRAL',{'timeout':None},current=False)

    def test_proof_inputs_and_predecessor_never_supply_terminal_authority(self):
        from scripts.masterpiece import graph_lifecycle as life
        self.assertEqual(life.OPERATIONS['PROOF_EXECUTION']['stages'],('PROTOCOL_PROOFS',))
        self.assertEqual(life.OPERATIONS['LAUNCHER_RECOVERY']['stages'],('PROTOCOL_TERMINALS','ROLL_FORWARD'))
        with self.assertRaises(graph.GraphError):
            life.validate_inputs('PROOF_EXECUTION',{'proof_plan':{},'expected_candidates':1},current=False)
        with patch.object(life,'records',return_value=[{'request':{'operation':'PROOF_EXECUTION'},'state':'CLOSED'}]):
            with self.assertRaisesRegex(graph.GraphError,'actual owned producer'):
                life.harness_subject(Path('/unused'),'H2-LAUNCHER-RECOVERY')

    def test_preparation_prefix_holds_writer_and_unknown_event_never_closes(self):
        from scripts.masterpiece import graph_lifecycle as life
        import copy
        with tempfile.TemporaryDirectory() as temporary:
            directory=Path(temporary).resolve();runtime.initialize(directory)
            request=lifecycle_request()
            with runtime.connect(directory,writable=True) as db:
                life.initialize_tables(db)
                db.execute(f'INSERT INTO {life.RECORDS} VALUES (?,?,?)',(request['id'],json.dumps(request),life.digest(request)))
            self.assertEqual(life.active(directory)['state'],'PREPARED')
            self.assertFalse(life.operation_path(directory,request['id']).exists())
            with self.assertRaisesRegex(graph.GraphError,'LIFECYCLE_HELD'):
                life.assert_idle(directory)
            life.assert_idle(directory,operation=request['id'])
            with self.assertRaises(graph.GraphError):
                life.append_event(directory,request,'CLOSED',{'replay_sha256':'c'*64})
            with self.assertRaises(graph.GraphError):
                life.append_event(directory,request,'PASS',{'value':True})
            self.assertEqual(life.get_record(directory,request['id'])['events'],[])
            forged=copy.deepcopy(request);forged['stages']=['OWNER_OBSERVE']
            with self.assertRaises(graph.GraphError): life.validate_request(forged)

    def test_finite_p_namespace_still_requires_exact_task_ceiling(self):
        # Fixture paths are drawn only from the BASE engineering control
        # namespace, so this EXECUTION-owned case depends on nothing the
        # ADMISSION scope installs. The widened allowlist is pinned separately,
        # in the ADMISSION-owned test_graph_scopes.ScopePolicyNamespaceTests.
        from scripts.masterpiece import graph_scope_policy as policy
        paths=['AGENTS.md','CLAUDE.md','.github/workflows/code-quality-gates.yml']
        for path in paths:
            self.assertTrue(policy.engineering_path(path))
        node={'id':'GRAPH-TOOL-PARITY','kind':'task','authority':'engineering',
              'payload':{'id':'GRAPH-TOOL-PARITY','title':'Explicit fixture task','requires':[],
                         'authority':'engineering','priority':1,'trace':{},'package':'GRAPH-SETUP','write_paths':paths}}
        record={'node':node['id'],'id':'owned','owner':'fixture-owner','seq':0}
        proposal={key:None for key in policy.PROPOSAL_FIELDS}
        proposal.update(kind='ENGINEERING_PROPOSAL_ONLY',implementation_authority=False,completion_authority=False,
            independent_scope_review_required=True,seq=0,task=node['id'],handoff='owned',owner='fixture-owner',
            graph_sha256=graph.digest({}),source_binding='source',baseline={},
            capsule={'schema_version':1,'changes':[{'path':p} for p in paths]})
        with patch.object(policy.graph,'validate',return_value=({node['id']:node},{},[])), \
             patch.object(policy.workspace,'compare',return_value={'state':'NOT_APPLIED'}), \
             patch.object(policy.workspace,'ignored',return_value=False):
            policy.candidate(proposal,{},'source',record,{})
            node['payload']['write_paths']=paths[:-1]
            with self.assertRaisesRegex(graph.GraphError,'graph-declared'):
                policy.candidate(proposal,{},'source',record,{})
            node['id']='UNREGISTERED-OWNER';record['node']=node['id'];proposal['task']=node['id']
            with self.assertRaises(graph.GraphError): policy.candidate(proposal,{},'source',record,{})
        for neighbor in ['AGENTS-other.md','CLAUDE-other.md',
                '.github/workflows/code-quality-gates-other.yml']:
            self.assertFalse(policy.engineering_path(neighbor))

    def test_lifecycle_prologue_is_fenced_by_an_absent_control_store(self):
        # Regression pin: the lifecycle prologue must observe the same lazy store
        # fence as the capture branch. Opening the runtime database before that
        # fence breaks primary selection on an interrupted or not-yet-initialised
        # evidence directory.
        from scripts.masterpiece import graph_blueprint_capture as capture
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary).resolve()
            (directory / 'blueprint-capture').mkdir()
            self.assertFalse((directory / 'attempts.sqlite3').exists())
            observations = {'bootstrap': None, 'completion': None, 'canonical': None}
            with patch.object(capture, 'fences', return_value=['explicit-fixture-capture']):
                result = controller.select_work(directory, {}, observations)
        self.assertEqual(result['action'], 'RECONCILE_BLUEPRINT_CAPTURE')
        self.assertFalse(result['implementation_authority'])
        self.assertFalse(result['completion_authority'])


class FeatureConsumerSelectionTests(unittest.TestCase):
    """Real selection logic over synthetic receipt facts; never live approvals."""
    @classmethod
    def setUpClass(cls):
        from scripts.masterpiece import graph_product_tasks as product
        cls.source = graph.build()
        cls.behavior = next(node for node in cls.source['nodes']
            if product.is_development_task(node) and node['payload']['package'] == 'D3')
        cls.documents = next(node for node in cls.source['nodes']
            if product.is_development_task(node) and product.declarations.specification_task(node['payload']))

    def fixture(self, node=None, *, global_gate=False):
        import copy
        node = copy.deepcopy(node or self.behavior)
        node['payload']['requires'] = ['GRAPH-TOOL-PARITY'] + (['BLUEPRINT-SEMANTICS'] if global_gate else [])
        dependencies = {node['id']: set(node['payload']['requires']), 'GRAPH-TOOL-PARITY': set(),
                        'BLUEPRINT-SEMANTICS': set()}
        nodes = {node['id']: node,
            'GRAPH-TOOL-PARITY': {'id': 'GRAPH-TOOL-PARITY', 'kind': 'task', 'authority': 'engineering',
                                 'priority': 1, 'gaps': [], 'payload': {'write_paths': ['synthetic']}},
            'BLUEPRINT-SEMANTICS': {'id': 'BLUEPRINT-SEMANTICS', 'kind': 'gate', 'payload': {}}}
        self.integration = {'id': '00000000-0000-4000-8000-000000000009', 'owner': 'integrator',
                            'seq': 2, 'head_sha': 'd' * 64}
        return node, nodes, dependencies

    def select(self, fixture, status, *, available=None, receipts=None):
        node, nodes, dependencies = fixture
        return controller._select_pending(Path('/synthetic-unused-evidence'), {'fixture': 'selection-only'}, nodes,
            dependencies, {'checks': [], 'binding': 'a' * 64},
            {'blockers': [], 'authority_evidence': []},
            available if available is not None else {'GRAPH-TOOL-PARITY'}, None,
            feature_status=status, workstream='product', integration_handoff=self.integration,
            completion={'available': receipts or {'GRAPH-TOOL-PARITY': 'b' * 64}}, bootstrap={})

    def test_primary_feature_review_to_reservation_and_supersession_refusal(self):
        fixture = self.fixture(); task = fixture[0]['id']
        pending = self.select(fixture, {'tasks': [], 'available': {}})
        self.assertEqual((pending['action'], pending['node']), ('PREPARE_FEATURE_REVIEW', task))
        reference = {'request_id': '00000000-0000-4000-8000-000000000010',
                     'request_sha256': 'c' * 64, 'review_sha256': 'e' * 64}
        accepted = self.select(fixture, {'tasks': [{'id': task}], 'available': {task: {'reference': reference}}})
        self.assertEqual(accepted['action'], 'RESERVE_TASK')
        self.assertEqual(accepted['feature_reference'], reference)
        self.assertEqual(accepted['integration_handoff'], self.integration)
        self.assertFalse(accepted['implementation_authority']); self.assertFalse(accepted['completion_authority'])
        superseded = self.select(fixture, {'tasks': [{'id': task, 'state': 'REVIEW_PENDING'}], 'available': {}})
        self.assertEqual(superseded['action'], 'PREPARE_FEATURE_REVIEW')

    def test_feature_receipt_cannot_supply_missing_local_or_global_prerequisites(self):
        fixture = self.fixture(global_gate=True); task = fixture[0]['id']
        status = {'tasks': [{'id': task}], 'available': {task: {'reference': {'synthetic': 'not-authority'}}}}
        self.assertEqual(self.select(fixture, status)['action'], 'BLOCKED')
        fixture = self.fixture(); self.assertEqual(self.select(fixture, status, available=set())['action'], 'BLOCKED')

    def test_presemantic_document_task_still_uses_explicit_document_route(self):
        fixture = self.fixture(self.documents)
        selected = self.select(fixture, {'tasks': [], 'available': {}})
        self.assertEqual(selected['action'], 'RESERVE_TASK')
        self.assertIsNone(selected['feature_reference'])
        self.assertFalse(selected['completion_authority'])

    def test_aggregate_binding_changes_with_child_receipt_without_node_change(self):
        nodes = {'D1': {'kind': 'task', 'payload': {}},
                 'A': {'kind': 'task', 'payload': {'write_paths': ['a'], 'package': 'D1'}},
                 'B': {'kind': 'task', 'payload': {'write_paths': ['b'], 'package': 'D1'}}}
        dependencies = {'D1': {'A', 'B'}, 'A': set(), 'B': set()}
        completion = {'available': {'D1': 'same-node-only-digest', 'A': 'a' * 64, 'B': 'b' * 64}}
        first = controller._prerequisite_bindings({'D1'}, nodes, dependencies, completion, {'authority_evidence': []})
        completion['available']['B'] = 'c' * 64
        second = controller._prerequisite_bindings({'D1'}, nodes, dependencies, completion, {'authority_evidence': []})
        self.assertNotEqual(first, second)
        self.assertNotEqual(first['D1'], completion['available']['D1'])
        del completion['available']['A']
        with self.assertRaisesRegex(graph.GraphError, 'no current receipt'):
            controller._prerequisite_bindings({'D1'}, nodes, dependencies, completion, {'authority_evidence': []})

    def test_review_handoff_bootstraps_feature_approval_then_requires_explicit_rebind(self):
        import copy
        from scripts.masterpiece import graph_feature_semantics as features
        from scripts.masterpiece import graph_scopes as scopes
        value = copy.deepcopy(self.source)
        target = next(n for n in value['nodes'] if n['id'] == self.behavior['id'])
        target['priority'] = 1000000  # Isolate the task, never operational priority.
        target['payload']['requires'] = ['GRAPH-TOOL-PARITY']
        value['edges'] = [e for e in value['edges'] if not (e['from'] == target['id'] and e['type'] == 'requires')]
        value['edges'].append({'from': target['id'], 'to': 'GRAPH-TOOL-PARITY', 'type': 'requires'})
        with tempfile.TemporaryDirectory(prefix='synthetic-feature-handoff-') as temporary:
            directory = Path(temporary).resolve()
            runtime.initialize(directory); handoffs.initialize(directory)
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64):
                local = runtime.observe(directory)
            local.update(binding='d' * 64, checks=[{**c, 'state': 'VERIFIED_LOCAL_CHECK'} for c in local['checks']])
            completed = {'binding': local['binding'], 'tasks': [{'id': key, 'state': 'CURRENT_ENGINEERING_COMPLETION'}
                         for key in SETUP_TASKS if key != 'GRAPH-TASKS'],
                         'available': {key: 'a' * 64 for key in SETUP_TASKS}}
            semantic = {'tasks': [], 'available': {}}
            authority = {'graph_sha256': graph.digest(value), 'authority_evidence': [], 'blockers': []}
            # Source/check/semantic producers are explicit fixture doubles.
            # Primary selection and persistent handoff event transitions are real.
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64), \
                 patch.object(runtime, 'observe', return_value=local), \
                 patch.object(controller.graph_bootstrap, 'observe', return_value={'id': 'GRAPH-TASKS', 'state': 'CURRENT_ENGINEERING_EVIDENCE'}), \
                 patch.object(controller.graph_completion, 'observe', return_value=completed), \
                 patch.object(controller.graph_authorities, 'status', return_value=authority), \
                 patch.object(features, 'observe', side_effect=lambda *a, **k: copy.deepcopy(semantic)):
                selected = controller.next_work(directory)
                self.assertEqual(selected['action'], 'REVIEW_OR_DECOMPOSE')
                self.assertEqual(selected['adapter'], 'feature-prepare')
                assigned = handoffs.assign(directory, 'feature-owner', expected_graph=graph.digest(value))['active']
                self.assertEqual(assigned['write_scope'], [])
                pending = controller.next_work(directory)
                self.assertEqual(pending['action'], 'REVALIDATE_HANDOFF')
                with runtime.connect(directory) as db:
                    record = handoffs.current_record(db)
                with self.assertRaises(graph.GraphError):
                    scopes.eligible(directory, record)
                primary = controller.next_work(directory, workstream='product', for_reservation=True)
                self.assertEqual(primary['action'], 'PREPARE_FEATURE_REVIEW')
                self.assertEqual(primary['integration_handoff']['id'], assigned['id'])
                self.assertEqual(primary['integration_handoff']['owner'], 'feature-owner')
                reference = {'request_id': '00000000-0000-4000-8000-000000000011',
                             'request_sha256': 'b' * 64, 'review_sha256': 'c' * 64}
                semantic.update(tasks=[{'id': target['id']}], available={target['id']: {'reference': reference}})
                self.assertEqual(controller.next_work(directory)['action'], 'REVALIDATE_HANDOFF')
                handoffs.rebind(directory, assigned['id'], 'feature-owner', 0, expected_graph=graph.digest(value),
                                reason='Bind exact independently reviewed feature reference; fixture only')
                resumed = controller.next_work(directory)
                self.assertEqual(resumed['action'], 'RESUME_HANDOFF')
                self.assertEqual(resumed['handoff']['selection']['feature_review_reference'], reference)
                self.assertEqual(resumed['handoff']['write_scope'], [])
                self.assertFalse(resumed['handoff']['completion_authority'])

    def test_isolated_worker_allows_read_only_check_observation_but_no_canonical_writer(self):
        from scripts.masterpiece import graph_execution as execution
        with tempfile.TemporaryDirectory(prefix='synthetic-reservation-observation-') as temporary:
            directory = Path(temporary).resolve()
            runtime.initialize(directory)
            # Only source and isolated process facts are fixture doubles. The
            # SQLite projection, read-only observer and writer lease are real.
            with patch.object(runtime, 'binding', return_value='d' * 64), \
                 patch.object(graph, 'build', return_value=self.source):
                for state, action in [('RUNNING', 'WAIT_ISOLATED_WORKERS'),
                                      ('RECONCILIATION_REQUIRED', 'RECONCILE_ISOLATED_WORKERS')]:
                    fence = [{'reservation_id': 'fixture-only', 'state': state,
                              'head_sha256': 'e' * 64}]
                    with self.subTest(state=state), \
                         patch.object(execution, 'reservation_fences', return_value=fence):
                        observed = runtime.observe(directory)
                        self.assertEqual(observed['live_process_attempts'], [])
                        self.assertFalse(observed['semantic_approval_authority'])
                        self.assertTrue(all(c['state'] != 'VERIFIED_LOCAL_CHECK' for c in observed['checks']))
                        for admit_work in (True, False):
                            with self.assertRaisesRegex(graph.GraphError, 'ISOLATED_HELD'):
                                with runtime.lease(directory, admit_work=admit_work):
                                    self.fail('Isolated worker must still fence every canonical writer')
                        selected = controller.select_work(directory, {},
                            {'bootstrap': None, 'completion': None, 'canonical': None})
                        self.assertEqual(selected['action'], action)
                        self.assertFalse(selected['implementation_authority'])
                        self.assertFalse(selected['completion_authority'])
