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


def recipe_valid_copy(node):
    """Fixture double only: the same declaration with one executable case anchor per AC.

    Selection never offers a declaration that fixed-recipe admission refuses
    (INV-VERIFY-052), so selection fixtures carry derivable anchors.
    """
    import copy
    from scripts.masterpiece import graph_product_tasks as product
    from scripts.masterpiece import graph_product_execution as execution
    node = copy.deepcopy(node)
    payload = node['payload']
    if product.declarations.specification_task(payload):
        anchor = lambda item: 'SPEC-CASE requirement-trace'
    else:
        payload['verification_recipe'] = execution.WEB
        payload['write_paths'] = ['apps/portal/src/synthetic-selection-fixture.ts']
        anchor = lambda item: ('VITEST-CASE apps/portal/src/synthetic-selection-fixture.test.ts::synthetic '
                               + item['acceptance_id'])
    for item in payload['ac_map']:
        item['verification']['anchor'] = anchor(item)
    execution.recipe(node)
    return node


def admissible_products(value, completed):
    """Recipe-derivable product declarations that become eligible once `completed`
    (and each other) are current; fixtures mark them complete to isolate order."""
    from scripts.masterpiece import graph_product_tasks as product
    from scripts.masterpiece import graph_product_execution as execution
    nodes, requires, _ = graph.validate(value)
    base = {key for key, node in nodes.items() if node['kind'] == 'artifact'}
    result, derives = set(), {}

    def derivable(node):
        if node['id'] not in derives:
            try:
                execution.recipe(node)
                derives[node['id']] = True
            except graph.GraphError:
                derives[node['id']] = False
        return derives[node['id']]
    while True:
        available = graph.completed_packages(value, base | {'GRAPH-PROJECTION', 'GRAPH-RUNTIME'}
                                             | set(completed) | result)
        found = {key for key, node in nodes.items() if key not in available
                 and product.is_development_task(node) and not requires[key] - available and derivable(node)}
        if not found:
            return result
        result |= found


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
        # Admissible product tasks precede chapters (owner decision D1); their
        # explicit receipt doubles isolate the unchanged chapter order.
        completed = set(SETUP_TASKS) | admissible_products(self.value, SETUP_TASKS)
        with self.renewal_evidence(tuple(sorted(completed))):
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
        # Admissible product tasks precede every node outside their prerequisite
        # closure (owner decision D1); receipt doubles isolate the setup order.
        completed |= admissible_products(self.value, completed)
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
    def test_local_control_publication_branch_is_feature_only(self):
        from scripts.masterpiece import graph_lifecycle as life
        self.assertTrue(life.owned_work_branch('feature/owned-work'))
        for retired in ('fix/x', 'chore/x', 'release/x', 'hotfix/x', 'dependabot/npm/x', 'dev', 'main', 'feature/', None):
            with self.subTest(branch=retired):
                self.assertFalse(life.owned_work_branch(retired))

    def test_publication_call_sites_gate_on_the_feature_only_branch_predicate(self):
        # producer() refuses to write, and replay_stage() refuses to accept, a
        # local control publication off an owned feature/* branch. Both go
        # through owned_work_branch; neither may carry its own prefix test.
        import ast
        import inspect
        from scripts.masterpiece import graph_lifecycle as life
        from scripts.masterpiece import graph_git_publication as publication
        tree = ast.parse(inspect.getsource(life))
        for name in ('producer', 'replay_stage'):
            function = next(n for n in ast.walk(tree)
                            if isinstance(n, ast.FunctionDef) and n.name == name)
            called = {n.func.id for n in ast.walk(function)
                      if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)}
            self.assertIn('owned_work_branch', called, name)
            literals = {n.value for n in ast.walk(function)
                        if isinstance(n, ast.Constant) and isinstance(n.value, str)}
            self.assertFalse({'fix/', 'chore/', 'release/', 'hotfix/'} & literals, name)
        self.assertEqual(
            inspect.signature(publication.Publisher.reserve).parameters['kind'].default, 'feature')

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
        cls.behavior = recipe_valid_copy(next(node for node in cls.source['nodes']
            if product.is_development_task(node) and node['payload']['package'] == 'D3'))
        cls.documents = recipe_valid_copy(next(node for node in cls.source['nodes']
            if product.is_development_task(node) and product.declarations.specification_task(node['payload'])))

    def fixture(self, node=None, *, global_gate=False):
        import copy
        node = copy.deepcopy(node or self.behavior)
        node['payload']['requires'] = ['GRAPH-TOOL-PARITY'] + (['BLUEPRINT-SEMANTICS'] if global_gate else [])
        dependencies = {node['id']: set(node['payload']['requires']), 'GRAPH-TOOL-PARITY': set(),
                        'BLUEPRINT-SEMANTICS': set()}
        # Selection reads the dispositions of the declaration's own requirement nodes.
        requirements = {item['id']: item for item in self.source['nodes']
                        if item['id'] in node['payload']['requirement_ids']}
        nodes = {node['id']: node, **requirements,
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
        target['payload'] = copy.deepcopy(self.behavior['payload'])  # recipe-derivable fixture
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

    def test_released_owner_next_assign_and_product_lane_reach_low_priority_product(self):
        # Owner decision D1 (INV-VERIFY-052): composed real selection, assignment,
        # product-lane feature selection and nonterminal release. Source, check,
        # receipt and semantic producers are explicit fixture doubles, never approvals.
        import copy
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_feature_semantics as features
        from scripts.masterpiece import graph_product_tasks as product
        value = copy.deepcopy(self.source)
        target = next(n for n in value['nodes'] if product.is_development_task(n)
                      and n['payload']['package'] == 'D5' and n['priority'] < 70)
        target['payload'] = recipe_valid_copy(target)['payload']
        target['payload']['requires'] = ['GRAPH-TOOL-PARITY']
        value['edges'] = [e for e in value['edges'] if not (e['from'] == target['id'] and e['type'] == 'requires')]
        value['edges'].append({'from': target['id'], 'to': 'GRAPH-TOOL-PARITY', 'type': 'requires'})
        core = {key for key in completion.ancestors(value, 'GRAPH-TOOL-PARITY') if key in SETUP_TASKS}
        done = core | (admissible_products(value, core) - {target['id']})
        with tempfile.TemporaryDirectory(prefix='synthetic-product-reachability-') as temporary:
            directory = Path(temporary).resolve()
            runtime.initialize(directory); handoffs.initialize(directory)
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64):
                local = runtime.observe(directory)
            local.update(binding='d' * 64, checks=[{**c, 'state': 'VERIFIED_LOCAL_CHECK'} for c in local['checks']])
            completed = {'binding': local['binding'], 'tasks': [{'id': key, 'state': 'CURRENT_ENGINEERING_COMPLETION'}
                         for key in sorted(done) if key != 'GRAPH-TASKS'],
                         'available': {key: 'a' * 64 for key in sorted(done)}}
            authority = {'graph_sha256': graph.digest(value), 'authority_evidence': [], 'blockers': []}
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64), \
                 patch.object(runtime, 'observe', return_value=local), \
                 patch.object(controller.graph_bootstrap, 'observe', return_value={'id': 'GRAPH-TASKS', 'state': 'CURRENT_ENGINEERING_EVIDENCE'}), \
                 patch.object(controller.graph_completion, 'observe', return_value=completed), \
                 patch.object(controller.graph_authorities, 'status', return_value=authority), \
                 patch.object(features, 'observe', side_effect=lambda *a, **k: {'tasks': [], 'available': {}}):
                # A priority-60 product outranks chapters, non-core setup and GIT-AUTHORITY.
                selected = controller.next_work(directory)
                self.assertEqual((selected['action'], selected['node']), ('REVIEW_OR_DECOMPOSE', target['id']))
                self.assertEqual(selected['adapter'], 'feature-prepare')
                self.assertTrue(selected['feature_review_required'])
                self.assertFalse(selected['implementation_approval'])
                assigned = handoffs.assign(directory, 'feature-owner', expected_graph=graph.digest(value))['active']
                self.assertEqual((assigned['node'], assigned['write_scope']), (target['id'], []))
                pending = controller.next_work(directory)
                self.assertEqual((pending['action'], pending['prerequisite_action']['node']),
                                 ('REVALIDATE_HANDOFF', target['id']))
                lane = controller.next_work(directory, workstream='product', for_reservation=True)
                self.assertEqual((lane['action'], lane['node']), ('PREPARE_FEATURE_REVIEW', target['id']))
                self.assertEqual(lane['integration_handoff']['id'], assigned['id'])
                handoffs.append(directory, assigned['id'], 'feature-owner', 0, 'RELEASED',
                                {'reason': 'Fixture-only nonterminal transfer'})
                self.assertEqual(controller.next_work(directory)['node'], target['id'])
                again = handoffs.assign(directory, 'feature-owner', expected_graph=graph.digest(value))['active']
                self.assertEqual(again['node'], target['id'])
                handoffs.append(directory, again['id'], 'feature-owner', 0, 'RELEASED',
                                {'reason': 'Fixture-only nonterminal transfer'})
                # Without an admissible product the unchanged global order returns;
                # recipe-invalid declarations are reported, never assigned.
                completed['tasks'].append({'id': target['id'], 'state': 'CURRENT_ENGINEERING_COMPLETION'})
                completed['available'][target['id']] = 'a' * 64
                legacy = controller.next_work(directory)
                self.assertEqual((legacy['action'], legacy['node']), ('REVIEW_OR_DECOMPOSE', 'BP-RECON-001'))
                refused = {key for keys in legacy.get('recipe_blockers', {}).values() for key in keys}
                self.assertTrue(all(product.is_development_task(next(n for n in value['nodes'] if n['id'] == key))
                                    for key in refused))
                self.assertEqual(handoffs.assign(directory, 'feature-owner',
                                                 expected_graph=graph.digest(value))['active']['node'], 'BP-RECON-001')

    def test_revalidation_nests_the_reports_of_a_retained_declaration_that_now_fails_both_tests(self):
        # INV-VERIFY-052, D8: a handoff retained on a declaration that stops passing the recipe and disposition
        # tests is revalidated as before, never offered anew, and the REVALIDATE_HANDOFF result carries the
        # reports in its nested prerequisite_action (the result itself carries none). Real selection, assignment
        # and handoff storage; source, check and receipt producers are fixture doubles, never approvals.
        import copy
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_feature_semantics as features
        from scripts.masterpiece import graph_product_tasks as product
        value = copy.deepcopy(self.source)
        target = next(n for n in value['nodes'] if product.is_development_task(n)
                      and n['payload']['package'] == 'D5' and n['priority'] < 70)
        target['payload'] = recipe_valid_copy(target)['payload']
        target['payload']['requires'] = ['GRAPH-TOOL-PARITY']
        value['edges'] = [e for e in value['edges'] if not (e['from'] == target['id'] and e['type'] == 'requires')]
        value['edges'].append({'from': target['id'], 'to': 'GRAPH-TOOL-PARITY', 'type': 'requires'})
        requirement = next(n for n in value['nodes'] if n['id'] == target['payload']['requirement_ids'][0])
        core = {key for key in completion.ancestors(value, 'GRAPH-TOOL-PARITY') if key in SETUP_TASKS}
        done = core | (admissible_products(value, core) - {target['id']})
        reports = {'recipe_blockers', 'disposition_blockers'}
        with tempfile.TemporaryDirectory(prefix='synthetic-nested-reports-') as temporary:
            directory = Path(temporary).resolve()
            runtime.initialize(directory); handoffs.initialize(directory)
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64):
                local = runtime.observe(directory)
            local.update(binding='d' * 64, checks=[{**c, 'state': 'VERIFIED_LOCAL_CHECK'} for c in local['checks']])
            completed = {'binding': local['binding'], 'tasks': [{'id': key, 'state': 'CURRENT_ENGINEERING_COMPLETION'}
                         for key in sorted(done) if key != 'GRAPH-TASKS'],
                         'available': {key: 'a' * 64 for key in sorted(done)}}
            authority = {'graph_sha256': graph.digest(value), 'authority_evidence': [], 'blockers': []}
            with patch.object(graph, 'build', return_value=value), \
                 patch.object(runtime, 'binding', return_value='d' * 64), \
                 patch.object(runtime, 'observe', return_value=local), \
                 patch.object(controller.graph_bootstrap, 'observe', return_value={'id': 'GRAPH-TASKS', 'state': 'CURRENT_ENGINEERING_EVIDENCE'}), \
                 patch.object(controller.graph_completion, 'observe', return_value=completed), \
                 patch.object(controller.graph_authorities, 'status', return_value=authority), \
                 patch.object(features, 'observe', side_effect=lambda *a, **k: {'tasks': [], 'available': {}}):
                selected = controller.next_work(directory)
                self.assertEqual((selected['action'], selected['node']), ('REVIEW_OR_DECOMPOSE', target['id']))
                handoffs.assign(directory, 'feature-owner', expected_graph=graph.digest(value))
                # Control: while the declaration passes both tests, the nested decision is that same task, unreported.
                control = controller.next_work(directory)
                self.assertEqual((control['action'], control['node']), ('REVALIDATE_HANDOFF', target['id']))
                nested = control['prerequisite_action']
                self.assertEqual((nested['action'], nested['node']), ('REVIEW_OR_DECOMPOSE', target['id']))
                self.assertFalse(reports & (set(control) | set(nested)))
                # The retained declaration now fails both tests: its recipe does not derive and a requirement is refused.
                for item in target['payload']['ac_map']:
                    item['verification']['anchor'] = 'not an exact case anchor'
                requirement['payload']['disposition'] = 'ROADMAP_CANDIDATE'
                authority['graph_sha256'] = graph.digest(value)
                refused = controller.next_work(directory)
                self.assertEqual((refused['action'], refused['node']), ('REVALIDATE_HANDOFF', target['id']))
                self.assertFalse(reports & set(refused))  # Only the nested decision carries the reports.
                nested = refused['prerequisite_action']
                self.assertEqual(nested['action'], 'BLOCKED')  # Never offered anew, and nothing else is in its closure.
                self.assertEqual(nested['disposition_blockers'], {'ROADMAP_CANDIDATE': [target['id']]})
                self.assertEqual(sorted(key for keys in nested['recipe_blockers'].values() for key in keys), [target['id']])
                self.assertTrue(all(type(reason) is str for reason in nested['recipe_blockers']))
                self.assertEqual(handoffs.observe(directory, value)['active']['node'], target['id'])  # Explicit release is still needed.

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


class ProductReachabilityTests(unittest.TestCase):
    """Owner decisions D1 and D8 (INV-VERIFY-052): the real selector over the real graph
    with synthetic availability, receipts and recipe-derivable fixture copies.
    Real derivable declarations are marked complete, so the result never depends
    on which catalogue entries currently derive. Doubles are never approvals."""
    REFERENCE = {'request_id': '00000000-0000-4000-8000-000000000031',
                 'request_sha256': 'c' * 64, 'review_sha256': 'e' * 64}

    @classmethod
    def setUpClass(cls):
        import copy
        from scripts.masterpiece import graph_product_tasks as product
        from scripts.masterpiece import graph_completion as completion
        cls.value = graph.build()
        nodes, requires, _ = graph.validate(cls.value)
        cls.nodes, cls.requires = dict(nodes), {key: set(item) for key, item in requires.items()}
        cls.base = {k for k, n in nodes.items() if n['kind'] == 'artifact'} | {'GRAPH-PROJECTION', 'GRAPH-RUNTIME'}
        cls.core = {k for k in completion.ancestors(cls.value, 'GRAPH-TOOL-PARITY') if k in SETUP_TASKS}
        cls.chapters = {k for k, n in nodes.items() if product.is_reconciliation_task(n)}
        cls.first_chapter = min(cls.chapters, key=lambda k: (-nodes[k]['priority'], k))
        cls.real = admissible_products(cls.value, SETUP_TASKS | {'H1-HARNESS'})

        def add(identifier, package, *, valid=True, priority=None):
            source = next(n for k, n in sorted(nodes.items()) if product.is_development_task(n)
                          and n['payload']['package'] == package
                          and not product.declarations.specification_task(n['payload']))
            node = recipe_valid_copy(source) if valid else copy.deepcopy(source)
            node['id'] = node['payload']['id'] = identifier
            node['payload']['requires'] = ['GRAPH-TOOL-PARITY']
            if priority is not None:
                node['priority'] = priority
            cls.nodes[identifier] = node
            cls.requires[identifier] = {'GRAPH-TOOL-PARITY'}
            return identifier
        cls.high = add('PRODUCT-D2-SYNTHETIC-ADMISSIBLE', 'D2')
        cls.low = add('PRODUCT-D5-SYNTHETIC-ADMISSIBLE', 'D5')
        cls.invalid = add('PRODUCT-D2-SYNTHETIC-RECIPE-INVALID', 'D2', valid=False, priority=1000000)
        assert cls.nodes[cls.low]['priority'] < cls.nodes['GIT-AUTHORITY']['priority'] < cls.nodes[cls.high]['priority']

    def available(self, *groups):
        result = set(self.base) | self.real
        for group in groups:
            result |= set(group)
        return graph.completed_packages(self.value, result) - {'D1', 'D2', 'D3', 'D4', 'D5'}

    def receipts(self, *tasks):
        return {'tasks': [{'id': t} for t in tasks],
                'available': {t: {'reference': self.REFERENCE} for t in tasks}}

    def with_requirement(self, task, disposition, nodes=None):
        """A node map where `task` references one synthetic requirement carrying `disposition`."""
        import copy
        nodes = dict(nodes or self.nodes)
        nodes['REQ-SYNTHETIC-DISPOSITION'] = {
            'id': 'REQ-SYNTHETIC-DISPOSITION', 'kind': 'requirement', 'authority': 'engineering',
            'priority': 0, 'gaps': [], 'payload': {'disposition': disposition}}
        nodes[task] = node = copy.deepcopy(nodes[task])
        node['payload']['requirement_ids'] = ['REQ-SYNTHETIC-DISPOSITION']
        return nodes

    def admission_admits(self, nodes):
        """Whether the real `feature_authority` passes its disposition gate for `self.high` over `nodes`."""
        from scripts.masterpiece import graph_admission as admission
        from scripts.masterpiece import graph_feature_semantics as features

        class Reached(Exception):
            """feature_authority passed its disposition gate and asked for the feature receipt."""

        with patch.object(graph, 'validate', return_value=(nodes, self.requires, sorted(nodes))), \
             patch.object(features, 'evidence_for_task', side_effect=Reached):
            try:
                admission.feature_authority(Path('/synthetic-unused-evidence'),
                                            {'task': self.high}, self.value, {})
            except Reached:
                return True
            except graph.GraphError as error:
                self.assertIn('cannot override owner-pending, roadmap', str(error))
                return False
        self.fail('feature_authority returned without a feature receipt')

    def selection_offers(self, nodes):
        """Whether primary selection offers `self.high` over `nodes` (the admissible `self.low` is complete)."""
        return self.select(self.available(self.core, {self.low}), nodes=nodes)['node'] == self.high

    def with_requirements(self, task, *dispositions):
        """A node map where `task` references one synthetic requirement per disposition, in the order given.

        The requirements are REQ-SYNTHETIC-0, REQ-SYNTHETIC-1 and so on.
        """
        import copy
        nodes = dict(self.nodes)
        identifiers = []
        for index, disposition in enumerate(dispositions):
            identifiers.append('REQ-SYNTHETIC-%d' % index)
            nodes[identifiers[-1]] = {'id': identifiers[-1], 'kind': 'requirement', 'authority': 'engineering',
                                      'priority': 0, 'gaps': [], 'payload': {'disposition': disposition}}
        nodes[task] = node = copy.deepcopy(nodes[task])
        node['payload']['requirement_ids'] = identifiers
        return nodes

    def select(self, available, status=None, *, owned=None, workstream=None, requires=None, nodes=None):
        import copy
        before = copy.deepcopy(available)
        result = controller._select_pending(
            Path('/synthetic-unused-evidence'), self.value, nodes or self.nodes, requires or self.requires,
            {'checks': [], 'binding': 'a' * 64}, {'blockers': [], 'authority_evidence': []},
            available, owned, feature_status=status, workstream=workstream,
            integration_handoff=({'id': '00000000-0000-4000-8000-000000000032', 'owner': 'integrator',
                                  'seq': 1, 'head_sha': 'd' * 64} if workstream else None),
            completion={'available': {k: 'b' * 64 for k in available
                                      if k in self.nodes and self.nodes[k]['kind'] != 'artifact'}}, bootstrap={})
        # Ordering only: availability is never mutated or inflated by selection.
        self.assertEqual(available, before)
        return result

    def refused(self, result):
        return {key for keys in result.get('recipe_blockers', {}).values() for key in keys}

    def unadmitted(self, result):
        return {key for keys in result.get('disposition_blockers', {}).values() for key in keys}

    def assert_review_only(self, result, node):
        self.assertEqual((result['action'], result['node']), ('REVIEW_OR_DECOMPOSE', node))
        self.assertFalse(result['implementation_approval'])
        self.assertFalse(result['completion_authority'])

    def test_admissible_product_precedes_every_node_outside_its_prerequisite_closure(self):
        core = self.available(self.core)
        outside = set()
        for done in ((), ('GRAPH-DASHBOARD',), ('GRAPH-DASHBOARD', 'GRAPH-AGENT-LAUNCH')):
            state = self.available(self.core, done)
            outside |= {k for k in (self.first_chapter, 'GRAPH-DASHBOARD', 'GRAPH-AGENT-LAUNCH',
                                    'GRAPH-PR-PUBLICATION', 'GRAPH-DETECTOR-COMPAT')
                        if k not in state and not self.requires[k] - state}
            selected = self.select(state)
            self.assert_review_only(selected, self.high)
            self.assertEqual(selected['adapter'], 'feature-prepare')
            self.assertTrue(selected['feature_review_required'])
        self.assertEqual(len(outside), 5, 'every higher-priority node outside the closure was eligible once')
        self.assert_review_only(self.select(self.available(self.core, {self.high})), self.low)
        # Matrix preconditions satisfied: the admissible product still comes first.
        matrix = self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters, {'BP-REVIEW-CAPTURE'})
        self.assertFalse(self.requires['BLUEPRINT-SEMANTICS'] - matrix)
        self.assert_review_only(self.select(matrix), self.high)
        for available in (core, matrix):
            self.assertNotIn('D1', graph.completed_packages(self.value, available))
            self.assertNotIn('CENTRAL', graph.completed_packages(self.value, available))

    def test_recipe_invalid_declaration_is_reported_and_never_selected(self):
        core = self.available(self.core)
        selected = self.select(core)
        self.assertEqual(selected['node'], self.high)
        self.assertIn(self.invalid, self.refused(selected))
        legacy = self.select(self.available(self.core, {self.high, self.low}))
        self.assert_review_only(legacy, self.first_chapter)
        self.assertIn(self.invalid, self.refused(legacy))
        lane = self.select(self.available(self.core, {self.high, self.low}), workstream='product')
        self.assertEqual(lane['action'], 'BLOCKED')
        self.assertIs(lane['automatic_scope_reduction'], False)  # Blocking never narrows scope.
        self.assertEqual(lane['authority_blockers'], [])
        self.assertIn(self.invalid, self.refused(lane))
        owned = self.select(core, owned={self.invalid} | self.core)
        self.assertEqual(owned['action'], 'BLOCKED')
        self.assertEqual(self.refused(owned), {self.invalid})

    ADMITTED = ('APPROVED_REQUIREMENT', 'ACCEPTED', 'IMPLEMENTED', 'PENDING_INDEPENDENT_SEMANTIC_REVIEW')
    REFUSED = ('ROADMAP_CANDIDATE', 'PENDING_OWNER_DECISION', 'OUT_OF_SCOPE', 'N/A', 'REJECTED',
               'CONFLICT', 'UNRECOGNIZED_DISPOSITION', '', None)

    def test_disposition_refused_declaration_is_reported_and_never_selected(self):
        # INV-VERIFY-052, owner decision D8: admissible also means every referenced
        # requirement carries a disposition that feature admission accepts. Admission
        # refuses a recipe-valid ROADMAP_CANDIDATE declaration only after selection,
        # which would wedge the lane.
        state = self.available(self.core, {self.low})
        roadmap = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        control = self.select(state)
        self.assert_review_only(control, self.high)
        self.assertNotIn(self.high, self.unadmitted(control))
        result = self.select(state, nodes=roadmap)
        self.assert_review_only(result, self.first_chapter)
        self.assertIn(self.high, result['disposition_blockers']['ROADMAP_CANDIDATE'])
        self.assertNotIn(self.high, self.refused(result))  # Its own key, never a recipe blocker.
        self.assertIn(self.invalid, self.refused(result))
        self.assertNotIn(self.invalid, self.unadmitted(result))
        lane = self.select(state, nodes=roadmap, workstream='product')
        self.assertEqual(lane['action'], 'BLOCKED')
        self.assertIn(self.high, self.unadmitted(lane))
        owned = self.select(self.available(self.core), nodes=roadmap, owned={self.high} | self.core)
        self.assertEqual(owned['action'], 'BLOCKED')
        self.assertEqual(self.unadmitted(owned), {self.high})
        self.assertNotIn('recipe_blockers', owned)
        # Reports ride only on REVIEW_OR_DECOMPOSE and BLOCKED, never on a lane selection,
        # although the refused declarations are eligible in these lane states too.
        from scripts.masterpiece import graph_reservations as reservations
        opened = self.select(self.available(self.core), nodes=roadmap, workstream='product')
        self.assertEqual((opened['action'], opened['node']), ('PREPARE_FEATURE_REVIEW', self.low))
        reserved = self.select(self.available(self.core), self.receipts(self.low), nodes=roadmap,
                               workstream='product')
        self.assertEqual((reserved['action'], reserved['node']), ('RESERVE_TASK', self.low))
        reservations.validate_selection(reserved)  # closed shape: no report fields
        for lane_result in (opened, reserved):
            self.assertFalse({'recipe_blockers', 'disposition_blockers'} & set(lane_result))

    def test_admitted_dispositions_and_specification_tasks_remain_selectable(self):
        # INV-VERIFY-052, D8: the filter refuses exactly what feature admission refuses.
        from scripts.masterpiece import graph_product_tasks as product
        state = self.available(self.core, {self.low})
        for disposition in self.ADMITTED:
            with self.subTest(disposition=disposition):
                selected = self.select(state, nodes=self.with_requirement(self.high, disposition))
                self.assert_review_only(selected, self.high)
                self.assertNotIn(self.high, self.unadmitted(selected))
        # A specification task takes admission's document route, which has no disposition predicate.
        source = next(n for k, n in sorted(self.nodes.items()) if product.is_development_task(n)
                      and product.declarations.specification_task(n['payload']))
        document = recipe_valid_copy(source)
        document['id'] = document['payload']['id'] = 'PRODUCT-D1-SYNTHETIC-SPECIFICATION'
        document['payload']['requires'] = ['GRAPH-TOOL-PARITY']
        nodes = self.with_requirement(document['id'], 'ROADMAP_CANDIDATE', {**self.nodes, document['id']: document})
        requires = {**self.requires, document['id']: {'GRAPH-TOOL-PARITY'}}
        selected = self.select(self.available(self.core, {self.high, self.low}), nodes=nodes, requires=requires)
        self.assert_review_only(selected, document['id'])
        self.assertNotIn(document['id'], self.unadmitted(selected))

    def test_selection_and_feature_admission_apply_one_disposition_predicate(self):
        # INV-VERIFY-052, D8: one shared function decides for selection and feature_authority.
        from scripts.masterpiece import graph_admission as admission
        by_admission, by_selection = self.admission_admits, self.selection_offers
        for disposition in (*self.ADMITTED, *self.REFUSED):
            with self.subTest(disposition=disposition):
                nodes = self.with_requirement(self.high, disposition)
                self.assertEqual(by_selection(nodes), by_admission(nodes))
                self.assertEqual(by_selection(nodes), disposition in self.ADMITTED)
        # One function decides for both: replacing it changes both outcomes together.
        nodes = self.with_requirement(self.high, 'APPROVED_REQUIREMENT')
        self.assertTrue(by_selection(nodes) and by_admission(nodes))
        with patch.object(admission, 'refused_requirement_dispositions',
                          return_value={'REQ-SYNTHETIC-DISPOSITION': 'ONLY-THE-SHARED-FUNCTION'}):
            self.assertFalse(by_selection(nodes) or by_admission(nodes))

    def test_without_admissible_product_global_order_is_unchanged(self):
        done = {self.high, self.low}
        self.assert_review_only(self.select(self.available(self.core, done)), self.first_chapter)
        capture = self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters, done)
        self.assert_review_only(self.select(capture), 'BP-REVIEW-CAPTURE')
        matrix = self.select(self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters,
                                            {'BP-REVIEW-CAPTURE'}, done))
        self.assertEqual((matrix['action'], matrix['node']), ('PREPARE_BLUEPRINT_MATRIX', 'BLUEPRINT-SEMANTICS'))
        self.assertFalse(matrix['anchor_authority'])
        self.assertNotIn('recipe_blockers', matrix)
        self.assertNotIn('disposition_blockers', matrix)

    def test_lifecycle_owner_gate_never_preempts_admissible_product(self):
        # BLUEPRINT-SEMANTICS is injected directly as a fixture shortcut for the
        # compose_available projection; this asserts ordering, never approval.
        settled = self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters, {'BP-REVIEW-CAPTURE'},
                                 {self.high}) | {'BLUEPRINT-SEMANTICS'}
        self.assert_review_only(self.select(settled), self.low)
        gate = self.select(settled | {self.low})
        self.assertEqual((gate['action'], gate['node']), ('PREPARE_CANONICAL_LIFECYCLE', 'GIT-AUTHORITY'))
        self.assertFalse(gate['implementation_authority'])
        self.assertFalse({'recipe_blockers', 'disposition_blockers'} & set(gate))

    def test_reservation_lanes_and_retained_closure_keep_their_order(self):
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_reservations as reservations
        core = self.available(self.core)
        lane = self.select(core, workstream='product')
        self.assertEqual((lane['action'], lane['node']), ('PREPARE_FEATURE_REVIEW', self.high))
        reserved = self.select(core, self.receipts(self.high), workstream='product')
        self.assertEqual((reserved['action'], reserved['node']), ('RESERVE_TASK', self.high))
        self.assertEqual(reserved['feature_reference'], self.REFERENCE)
        reservations.validate_selection(reserved)  # closed shape: no report fields
        setup = self.select(core, workstream='graph')
        self.assertEqual((setup['action'], setup['node']), ('RESERVE_TASK', 'GRAPH-DASHBOARD'))
        owned = completion.ancestors(self.value, self.first_chapter) | {self.high}
        self.assert_review_only(self.select(core, owned=owned), self.first_chapter)

    def test_feature_receipt_never_supplies_global_semantics(self):
        core = self.available(self.core)
        selected = self.select(core, self.receipts(self.high))
        self.assert_review_only(selected, self.high)
        self.assertEqual(selected['feature_review_reference'], self.REFERENCE)
        self.assertNotIn('BLUEPRINT-SEMANTICS', core)
        legacy = {k: set(v) for k, v in self.requires.items()}
        legacy[self.high] = {'GRAPH-TOOL-PARITY', 'BLUEPRINT-SEMANTICS'}
        self.assert_review_only(self.select(core, self.receipts(self.high), requires=legacy), self.low)

    def test_canonical_route_declaration_is_not_disposition_filtered(self):
        # INV-VERIFY-052, D8: a declaration that still requires BLUEPRINT-SEMANTICS takes the
        # canonical route, whose own stricter guard applies at admission; selection must not
        # filter it by the feature disposition predicate, which is not that route's rule.
        settled = self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters, {'BP-REVIEW-CAPTURE'}) | {'BLUEPRINT-SEMANTICS'}
        requires = {**self.requires, self.high: {'GRAPH-TOOL-PARITY', 'BLUEPRINT-SEMANTICS'}}
        nodes = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        selected = self.select(settled, nodes=nodes, requires=requires)
        self.assert_review_only(selected, self.high)
        self.assertNotIn(self.high, self.unadmitted(selected))
        # The same disposition on the reviewed core route is refused.
        core = self.select(self.available(self.core, {self.low}), nodes=nodes)
        self.assertIn(self.high, self.unadmitted(core))

    def test_non_product_task_does_not_suppress_the_matrix_branch(self):
        # Reachability concerns admissible PRODUCT tasks only: any other eligible task keeps
        # the unchanged global order, so the matrix branch still yields no product to preempt.
        nodes = dict(self.nodes)
        nodes['SYNTHETIC-NON-PRODUCT'] = {'id': 'SYNTHETIC-NON-PRODUCT', 'kind': 'task', 'authority': 'engineering',
                                          'priority': 1, 'gaps': [], 'payload': {'write_paths': ['synthetic']}}
        requires = {**self.requires, 'SYNTHETIC-NON-PRODUCT': {'GRAPH-TOOL-PARITY'}}
        state = self.available(SETUP_TASKS, {'H1-HARNESS'}, self.chapters, {'BP-REVIEW-CAPTURE'}, {self.high, self.low})
        selected = self.select(state, nodes=nodes, requires=requires)
        self.assertEqual((selected['action'], selected['node']), ('PREPARE_BLUEPRINT_MATRIX', 'BLUEPRINT-SEMANTICS'))

    @staticmethod
    def inserted_last(nodes, *keys):
        """The same nodes with `keys` re-inserted last: selection iterates in insertion order."""
        reordered = {key: value for key, value in nodes.items() if key not in keys}
        reordered.update({key: nodes[key] for key in keys})
        return reordered

    @staticmethod
    def only(report, *keys):
        """A blocker report as ordered (reason, task identifiers) pairs for `keys`; real declarations are reported too."""
        trimmed = [(reason, [key for key in ids if key in keys]) for reason, ids in report.items()]
        return [(reason, ids) for reason, ids in trimmed if ids]

    def test_reachability_does_not_depend_on_where_an_eligible_non_product_task_sits(self):
        # INV-VERIFY-052, D1: an admissible product is reachable whenever one is eligible, wherever it sits in the
        # node iteration order. The real catalogue visits every product after every other task, so only an eligible
        # non-product task visited after the products (or before them) can tell a decision over every eligible task
        # from one taken at a single position.
        nodes = dict(self.nodes)
        nodes['SYNTHETIC-NON-PRODUCT'] = {'id': 'SYNTHETIC-NON-PRODUCT', 'kind': 'task', 'authority': 'engineering',
                                          'priority': 1, 'gaps': [], 'payload': {'write_paths': ['synthetic']}}
        requires = {**self.requires, 'SYNTHETIC-NON-PRODUCT': {'GRAPH-TOOL-PARITY'}}
        after = self.inserted_last(nodes, 'SYNTHETIC-NON-PRODUCT')
        before = self.inserted_last(nodes, *(key for key in nodes if key != 'SYNTHETIC-NON-PRODUCT'))
        self.assertEqual((list(after)[-1], list(before)[0]), ('SYNTHETIC-NON-PRODUCT',) * 2)
        for order, ordered in (('after every product', after), ('before every product', before)):
            with self.subTest(visited=order):
                selected = self.select(self.available(self.core), nodes=ordered, requires=requires)
                self.assert_review_only(selected, self.high)

    def test_task_with_several_refused_requirements_is_reported_once_in_sorted_order(self):
        import copy
        nodes = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        nodes['REQ-SYNTHETIC-SECOND'] = {**nodes['REQ-SYNTHETIC-DISPOSITION'], 'id': 'REQ-SYNTHETIC-SECOND'}
        nodes[self.low] = low = copy.deepcopy(nodes[self.low])
        low['payload']['requirement_ids'] = ['REQ-SYNTHETIC-DISPOSITION', 'REQ-SYNTHETIC-SECOND']
        # `low` is visited before `high`, and carries two requirements sharing one refused disposition.
        nodes = self.inserted_last(nodes, self.high)
        result = self.select(self.available(self.core), nodes=nodes)
        self.assertEqual(self.only(result['disposition_blockers'], self.high, self.low),
                         [('ROADMAP_CANDIDATE', [self.high, self.low])])

    def test_missing_disposition_is_reported_under_a_string_key(self):
        # A requirement without an admitted disposition is reported and JSON-safe, never under a None key.
        import copy
        nodes = self.with_requirement(self.high, None)
        result = self.select(self.available(self.core, {self.low}), nodes=nodes)
        self.assertEqual(self.only(result['disposition_blockers'], self.high), [('None', [self.high])])
        self.assertTrue(all(type(reason) is str for reason in result['disposition_blockers']))
        json.dumps(result['disposition_blockers'], sort_keys=True)
        # A missing and an unrecognised disposition are separate keys, listed in sorted order.
        nodes['REQ-SYNTHETIC-ROADMAP'] = {**nodes['REQ-SYNTHETIC-DISPOSITION'], 'id': 'REQ-SYNTHETIC-ROADMAP',
                                          'payload': {'disposition': 'ROADMAP_CANDIDATE'}}
        nodes[self.low] = low = copy.deepcopy(nodes[self.low])
        low['payload']['requirement_ids'] = ['REQ-SYNTHETIC-ROADMAP']
        nodes = self.inserted_last(nodes, self.high)  # Visited after `low`, so visit order is not sorted order.
        result = self.select(self.available(self.core), nodes=nodes)
        self.assertEqual(self.only(result['disposition_blockers'], self.high, self.low),
                         [('None', [self.high]), ('ROADMAP_CANDIDATE', [self.low])])

    def test_recipe_blockers_are_grouped_by_message_and_listed_in_sorted_order(self):
        import copy
        from scripts.masterpiece import graph_product_execution as execution
        def refusal(node):
            with self.assertRaises(graph.GraphError) as raised:
                execution.recipe(node)
            return str(raised.exception)
        second = copy.deepcopy(self.nodes[self.invalid])
        second['id'] = second['payload']['id'] = 'PRODUCT-D1-SYNTHETIC-RECIPE-INVALID'
        other = recipe_valid_copy(self.nodes[self.high])
        other['id'] = other['payload']['id'] = 'PRODUCT-D6-SYNTHETIC-RECIPE-UNSPLIT'
        for item in other['payload']['ac_map']:
            item['verification']['anchor'] = 'VITEST-CASE apps/portal/src/synthetic-selection-fixture.test.ts'
        groups = {refusal(second): [second['id'], self.invalid], refusal(other): [other['id']]}
        self.assertEqual(refusal(self.nodes[self.invalid]), refusal(second))
        self.assertEqual(len(groups), 2, 'two distinct refusal reasons')
        expected = [(reason, groups[reason]) for reason in sorted(groups)]
        # Visit order is the opposite of the sorted order, for the reasons and for the task identifiers.
        visit = [key for reason in reversed(sorted(groups)) for key in reversed(groups[reason])]
        nodes = self.inserted_last({**self.nodes, second['id']: second, other['id']: other}, *visit)
        requires = {**self.requires, second['id']: {'GRAPH-TOOL-PARITY'}, other['id']: {'GRAPH-TOOL-PARITY'}}
        result = self.select(self.available(self.core), nodes=nodes, requires=requires)
        self.assertTrue(all(type(reason) is str for reason in result['recipe_blockers']))
        self.assertEqual(self.only(result['recipe_blockers'], *visit), expected)

    def test_recipe_derivation_failure_other_than_refusal_propagates(self):
        from scripts.masterpiece import graph_product_execution as execution
        with patch.object(execution, 'recipe', side_effect=OSError('synthetic unreadable declaration input')):
            with self.assertRaises(OSError):
                self.select(self.available(self.core))

    def test_every_referenced_requirement_must_be_admitted_not_only_the_first_or_last(self):
        # INV-VERIFY-052, D8: a declaration is admissible only if EVERY referenced requirement carries an
        # accepted disposition, so one refused requirement refuses it wherever it sits (first, middle or last),
        # for the shared predicate, for feature_authority and for primary selection alike.
        from scripts.masterpiece import graph_admission as admission
        cases = ((('ACCEPTED', 'IMPLEMENTED'), {}),
                 (('ACCEPTED', 'ROADMAP_CANDIDATE'), {'REQ-SYNTHETIC-1': 'ROADMAP_CANDIDATE'}),
                 (('ROADMAP_CANDIDATE', 'ACCEPTED'), {'REQ-SYNTHETIC-0': 'ROADMAP_CANDIDATE'}),
                 (('ACCEPTED', 'ROADMAP_CANDIDATE', 'IMPLEMENTED'), {'REQ-SYNTHETIC-1': 'ROADMAP_CANDIDATE'}))
        for dispositions, refused in cases:
            with self.subTest(dispositions=dispositions):
                nodes = self.with_requirements(self.high, *dispositions)
                self.assertEqual(admission.refused_requirement_dispositions(nodes, nodes[self.high]), refused)
                self.assertEqual(self.admission_admits(nodes), not refused)
                self.assertEqual(self.selection_offers(nodes), not refused)
                if refused:
                    result = self.select(self.available(self.core, {self.low}), nodes=nodes)
                    self.assert_review_only(result, self.first_chapter)
                    self.assertEqual(self.only(result['disposition_blockers'], self.high),
                                     [('ROADMAP_CANDIDATE', [self.high])])

    def test_two_distinct_refused_dispositions_of_one_declaration_are_both_reported(self):
        # INV-VERIFY-052, D8: a declaration refused under two different dispositions appears under each of them.
        nodes = self.with_requirements(self.high, 'ROADMAP_CANDIDATE', 'OUT_OF_SCOPE', 'ACCEPTED')
        result = self.select(self.available(self.core, {self.low}), nodes=nodes)
        self.assert_review_only(result, self.first_chapter)
        self.assertEqual(self.only(result['disposition_blockers'], self.high),
                         [('OUT_OF_SCOPE', [self.high]), ('ROADMAP_CANDIDATE', [self.high])])

    def test_every_refused_group_is_excluded_from_selection(self):
        # INV-VERIFY-052, D8: declarations refused under different dispositions are ALL excluded and reported.
        # `high` outranks `other` and carries the later-sorted disposition, so excluding only the first, or only
        # the last, disposition group would still offer one of them ahead of the admissible `low`.
        import copy
        nodes = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        nodes['REQ-SYNTHETIC-OUT-OF-SCOPE'] = {**nodes['REQ-SYNTHETIC-DISPOSITION'],
                                               'id': 'REQ-SYNTHETIC-OUT-OF-SCOPE',
                                               'payload': {'disposition': 'OUT_OF_SCOPE'}}
        other = copy.deepcopy(self.nodes[self.high])
        other['id'] = other['payload']['id'] = 'PRODUCT-D2-SYNTHETIC-OUT-OF-SCOPE'
        other['priority'] = self.nodes[self.high]['priority'] - 1  # Below `high`, above `low` (asserted below).
        other['payload']['requirement_ids'] = ['REQ-SYNTHETIC-OUT-OF-SCOPE']
        nodes[other['id']] = other
        requires = {**self.requires, other['id']: {'GRAPH-TOOL-PARITY'}}
        self.assertGreater(other['priority'], self.nodes[self.low]['priority'])
        result = self.select(self.available(self.core), nodes=nodes, requires=requires)
        self.assert_review_only(result, self.low)  # Never a refused declaration of either group.
        self.assertEqual(self.only(result['disposition_blockers'], self.high, other['id']),
                         [('OUT_OF_SCOPE', [other['id']]), ('ROADMAP_CANDIDATE', [self.high])])

    def test_declaration_failing_both_tests_is_reported_under_both_fields(self):
        # INV-VERIFY-052, D8: a declaration whose recipe does not derive AND whose requirement is refused is
        # listed under recipe_blockers and under disposition_blockers; neither report is computed over the
        # other's survivors. The same holds for a BLOCKED decision inside a retained owner's closure.
        nodes = self.with_requirement(self.invalid, 'ROADMAP_CANDIDATE')
        result = self.select(self.available(self.core), nodes=nodes)
        self.assert_review_only(result, self.high)
        self.assertIn(self.invalid, self.refused(result))
        self.assertEqual(self.only(result['disposition_blockers'], self.invalid),
                         [('ROADMAP_CANDIDATE', [self.invalid])])
        owned = self.select(self.available(self.core), nodes=nodes, owned={self.invalid} | self.core)
        self.assertEqual(owned['action'], 'BLOCKED')
        self.assertEqual((self.refused(owned), self.unadmitted(owned)), ({self.invalid}, {self.invalid}))

    def test_disposition_reasons_are_listed_in_sorted_order_whatever_the_visit_order(self):
        # INV-VERIFY-052: the reasons of disposition_blockers are sorted, not listed in visit order. `high` is
        # visited first and carries the later-sorted reason; `low` is visited last.
        import copy
        nodes = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        nodes['REQ-SYNTHETIC-PENDING'] = {**nodes['REQ-SYNTHETIC-DISPOSITION'], 'id': 'REQ-SYNTHETIC-PENDING',
                                          'payload': {'disposition': 'PENDING_OWNER_DECISION'}}
        nodes[self.low] = low = copy.deepcopy(nodes[self.low])
        low['payload']['requirement_ids'] = ['REQ-SYNTHETIC-PENDING']
        nodes = self.inserted_last(nodes, self.low)
        self.assertEqual([key for key in nodes if key in (self.high, self.low)], [self.high, self.low])
        result = self.select(self.available(self.core), nodes=nodes)
        self.assertEqual(self.only(result['disposition_blockers'], self.high, self.low),
                         [('PENDING_OWNER_DECISION', [self.low]), ('ROADMAP_CANDIDATE', [self.high])])

    def test_admissible_products_keep_priority_then_identifier_order(self):
        # INV-VERIFY-052: admissible products precede every other eligible node and keep their (-priority, id)
        # order among themselves. The two added products outrank `high`; the larger identifier is inserted first.
        import copy
        nodes, requires = dict(self.nodes), dict(self.requires)
        for identifier in ('PRODUCT-D2-SYNTHETIC-ZZZ', 'PRODUCT-D2-SYNTHETIC-AAA'):
            node = copy.deepcopy(nodes[self.high])
            node['id'] = node['payload']['id'] = identifier
            node['priority'] = nodes[self.high]['priority'] + 1
            nodes[identifier], requires[identifier] = node, {'GRAPH-TOOL-PARITY'}
        done = set()
        for want in ('PRODUCT-D2-SYNTHETIC-AAA', 'PRODUCT-D2-SYNTHETIC-ZZZ', self.high, self.low):
            with self.subTest(want=want):
                result = self.select(self.available(self.core, done), nodes=nodes, requires=requires)
                self.assert_review_only(result, want)
            done.add(want)

    def test_ineligible_declarations_are_not_reported(self):
        # INV-VERIFY-052: both reports cover ELIGIBLE declarations only (their prerequisites are current).
        # Before GRAPH-TOOL-PARITY is current no product is eligible, so the refusals that are reported once it is
        # current ride on nothing.
        roadmap = self.with_requirement(self.high, 'ROADMAP_CANDIDATE')
        ready, waiting = self.available(self.core), self.available()
        self.assertIn('GRAPH-TOOL-PARITY', ready)
        self.assertNotIn('GRAPH-TOOL-PARITY', waiting)
        eligible = self.select(ready, nodes=roadmap)
        self.assertIn(self.invalid, self.refused(eligible))
        self.assertIn(self.high, self.unadmitted(eligible))
        ineligible = self.select(waiting, nodes=roadmap)
        self.assertNotIn(self.invalid, self.refused(ineligible))
        self.assertNotIn(self.high, self.unadmitted(ineligible))
