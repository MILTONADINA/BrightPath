"""Behavioral graph tests; no product or sweep completion is mocked as earned."""
import copy
import csv
import hashlib
import io
import json
import os
import re
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_tasks


def node(key, kind="task", authority="engineering", **payload):
    return {"id": key, "kind": kind, "authority": authority, "priority": 50,
            "gaps": ["receipt missing"] if kind != "artifact" else [], "payload": payload}


def edge(source, target, relation="requires"):
    return {"from": source, "to": target, "type": relation}


def fixture():
    return {"schema_version": 1, "execution": "PLANNING_ONLY",
            "nodes": [node("spec", "artifact", sha256="a"), node("implement"), node("test"),
                      node("release", "gate", "owner"), node("independent")],
            "edges": [edge("implement", "spec"), edge("test", "implement"), edge("release", "test")]}


class GraphCoreTests(unittest.TestCase):
    def test_parent_lists_are_individual_validated_identifiers(self):
        self.assertEqual(graph.parent_ids("a| b"), ["a", "b"])
        self.assertEqual(graph.parent_ids(""), [])
        for value in ["a|", "|a", "a||b", "a|a", "a| a", " "]:
            with self.assertRaises(graph.GraphError):
                graph.parent_ids(value)

    def test_dependency_order_is_deterministic(self):
        value = fixture()
        order = graph.validate(value)[2]
        self.assertLess(order.index("spec"), order.index("implement"))
        self.assertLess(order.index("implement"), order.index("test"))
        self.assertLess(order.index("test"), order.index("release"))
        value["nodes"].reverse()
        value["edges"].reverse()
        self.assertEqual(order, graph.validate(value)[2])

    def test_frontier_respects_dependencies_and_authority(self):
        value = fixture()
        value["nodes"].append(node("external-approval", authority="owner"))
        result = graph.status(value)
        self.assertEqual({n["id"] for n in result["frontier"]}, {"implement", "independent"})
        blocked = {n["id"]: n for n in result["blocked"]}
        self.assertEqual(blocked["test"]["waiting_on"], ["implement"])
        self.assertTrue(blocked["external-approval"]["owner_gated"])
        self.assertEqual(result["verified_deliverables"], 0)
        self.assertIsNone(result["completion_percentage"])
        self.assertIsNone(result["critical_path_duration"])

    def test_rejects_duplicate_nodes(self):
        value = fixture()
        value["nodes"].append(copy.deepcopy(value["nodes"][0]))
        with self.assertRaisesRegex(graph.GraphError, "duplicate node"):
            graph.validate(value)

    def test_rejects_duplicate_edges(self):
        value = fixture()
        value["edges"].append(copy.deepcopy(value["edges"][0]))
        with self.assertRaisesRegex(graph.GraphError, "duplicate edge"):
            graph.validate(value)

    def test_rejects_dangling_edges(self):
        value = fixture()
        value["edges"].append(edge("test", "missing"))
        with self.assertRaisesRegex(graph.GraphError, "dangling"):
            graph.validate(value)

    def test_rejects_unknown_relations(self):
        value = fixture()
        value["edges"].append(edge("test", "spec", "trust-me"))
        with self.assertRaisesRegex(graph.GraphError, "untyped"):
            graph.validate(value)

    def test_rejects_dependency_cycles(self):
        value = fixture()
        value["edges"].append(edge("implement", "release"))
        with self.assertRaisesRegex(graph.GraphError, "cycle"):
            graph.validate(value)

    def test_rejects_self_dependency(self):
        value = fixture()
        value["edges"].append(edge("test", "test"))
        with self.assertRaisesRegex(graph.GraphError, "cycle"):
            graph.validate(value)

    def test_trace_cycles_do_not_deadlock_impact_walk(self):
        before = fixture()
        before["edges"].extend([edge("spec", "test", "observes"), edge("test", "spec", "verifies")])
        after = copy.deepcopy(before)
        after["nodes"][0]["payload"]["sha256"] = "b"
        result = graph.impact(before, after)
        self.assertEqual(result["invalidated"], ["implement", "release", "spec", "test"])
        self.assertNotIn("independent", result["invalidated"])

    def test_content_change_invalidates_all_transitive_dependents(self):
        before, after = fixture(), fixture()
        after["nodes"][0]["payload"]["sha256"] = "changed"
        self.assertEqual(graph.impact(before, after), {
            "changed": ["spec"], "invalidated": ["implement", "release", "spec", "test"], "removed": []})

    def test_deleted_edge_preserves_prior_dependency_impact(self):
        before, after = fixture(), fixture()
        after["edges"] = [e for e in after["edges"] if e != edge("test", "implement")]
        after["nodes"][1]["payload"]["revision"] = 2
        result = graph.impact(before, after)
        self.assertEqual(result["invalidated"], ["implement", "release", "test"])

    def test_deleted_node_invalidates_former_consumers(self):
        before, after = fixture(), fixture()
        after["nodes"] = [n for n in after["nodes"] if n["id"] != "implement"]
        after["edges"] = [e for e in after["edges"] if "implement" not in (e["from"], e["to"])]
        result = graph.impact(before, after)
        self.assertEqual(result["removed"], ["implement"])
        self.assertEqual(result["invalidated"], ["implement", "release", "test"])

    def test_reordering_does_not_invalidate_nodes(self):
        before, after = fixture(), fixture()
        after["nodes"].reverse()
        after["edges"].reverse()
        self.assertEqual(graph.impact(before, after)["invalidated"], [])

    def test_new_node_is_explicitly_changed(self):
        before, after = fixture(), fixture()
        after["nodes"].append(node("new-work"))
        self.assertEqual(graph.impact(before, after)["changed"], ["new-work"])

    def test_completion_flags_are_not_admitted(self):
        for flag, value in [("done", True), ("status", "PASS")]:
            candidate = fixture()
            candidate["nodes"][1][flag] = value
            with self.assertRaisesRegex(graph.GraphError, "completion"):
                graph.validate(candidate)

    def test_rejects_empty_or_unknown_graph_contract(self):
        for value in [None, [], {}, {**fixture(), "nodes": []}, {**fixture(), "execution": "EXECUTE"}]:
            with self.assertRaises(graph.GraphError):
                graph.validate(value)

    def test_duplicate_json_keys_and_nonfinite_numbers_fail(self):
        for _ in range(2):
            with graph.json_parse_reuse():
                graph.strict_json('{"id":1}')
                for raw in ['{"id":1,"id":2}', '{"x":NaN}', '{"x":Infinity}']:
                    for value in (raw, raw.encode(), bytearray(raw.encode())):
                        with self.assertRaises(graph.GraphError):
                            graph.strict_json(value)

    def test_json_reuse_is_independent_bounded_and_invocation_local(self):
        raw = '{"nested":[{"value":1}]}'
        with graph.json_parse_reuse():
            first = graph.strict_json(raw)
            first['nested'][0]['value'] = 99
            with graph.json_parse_reuse():
                self.assertEqual(graph.strict_json(raw)['nested'][0]['value'], 1)
                self.assertEqual(graph.strict_json(raw.replace(':1', ':2'))['nested'][0]['value'], 2)
            self.assertEqual(graph.strict_json(raw.encode()), {'nested': [{'value': 1}]})
            mutable = bytearray(b'{"value":1}')
            self.assertEqual(graph.strict_json(mutable), {'value': 1})
            mutable[-2] = ord('2')
            self.assertEqual(graph.strict_json(mutable), {'value': 2})
        self.assertIsNone(graph._JSON_SUCCESSES.get())
        self.assertIsNone(graph._HISTORY_REUSE.get())
        with self.assertRaisesRegex(RuntimeError, 'teardown'):
            with graph.json_parse_reuse():
                graph.strict_json(raw)
                raise RuntimeError('teardown')
        self.assertIsNone(graph._JSON_SUCCESSES.get())
        self.assertIsNone(graph._HISTORY_REUSE.get())
        with patch.object(graph, '_JSON_CACHE_ENTRIES', 2):
            with graph.json_parse_reuse():
                for value in ('1', '2', '3', raw):
                    graph.strict_json(value)
                entries = graph._JSON_SUCCESSES.get()
                self.assertEqual(len(entries), 2)
                self.assertTrue(all(type(key[2]) is bytes and len(key[2]) == 32 for key in entries))
        with graph.json_parse_reuse():
            self.assertEqual(graph.strict_json('"\\ud800"'), '\ud800')
            self.assertEqual(graph.strict_json('"\ud800"'), '\ud800')

    def test_source_reader_rejects_missing_and_parent_aliases(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-graph-test-") as directory:
            root = Path(directory)
            with self.assertRaises(graph.GraphError):
                graph.read_source(root, "missing")
            with self.assertRaises(graph.GraphError):
                graph.read_source(root, "../outside")
            real = root / "real"
            real.mkdir()
            (real / "data").write_bytes(b"fixture")
            (root / "alias").symlink_to(real, target_is_directory=True)
            with self.assertRaises(graph.GraphError):
                graph.read_source(root, "alias/data")


class TaskDeclarationTests(unittest.TestCase):
    def setUp(self):
        self.contract = graph.strict_json((graph.ROOT / "scripts/masterpiece/engineering-graph.json").read_bytes())

    def build(self, *, catalogue_inputs=None):
        original = graph.read_source
        def read(root, path):
            if path == "scripts/masterpiece/engineering-graph.json":
                raw = json.dumps(self.contract).encode()
                return raw, hashlib.sha256(raw).hexdigest()
            if catalogue_inputs is not None and path in catalogue_inputs:
                raw = catalogue_inputs[path]
                return raw, hashlib.sha256(raw).hexdigest()
            return original(root, path)
        with patch.object(graph, "read_source", side_effect=read):
            return graph.build()

    def test_all_setup_children_are_required_without_implicit_approval(self):
        value = self.build()
        nodes, prerequisites, _ = graph.validate(value)
        self.assertTrue(graph_tasks.SETUP_TASKS <= prerequisites["GRAPH-SETUP"])
        for key in graph_tasks.SETUP_TASKS:
            self.assertNotIn("GRAPH-SETUP", prerequisites[key])
            self.assertIn("independent semantic/implementation admission", nodes[key]["gaps"])
        self.assertEqual(graph.status(value)["verified_deliverables"], 0)

    def test_blueprint_capture_follows_all_chapters_without_duplicate_allocation(self):
        value = self.build()
        nodes, prerequisites, _ = graph.validate(value)
        expected = {key for key in nodes if re.fullmatch(r"BP-RECON-[0-9]{3}", key)}
        self.assertEqual(prerequisites["BP-REVIEW-CAPTURE"], expected)
        self.assertIn("BP-REVIEW-CAPTURE", prerequisites["BLUEPRINT-RECONCILIATION"])
        self.assertNotIn("candidate_ids", nodes["BP-REVIEW-CAPTURE"]["payload"])
        self.assertEqual(nodes["BP-REVIEW-CAPTURE"]["authority"], "engineering")

    def test_product_core_dependencies_preserve_global_and_full_setup_gates(self):
        from scripts.masterpiece import graph_product_tasks as product
        # Scope-mechanics fixtures deliberately replace these two reads with a
        # legacy synthetic declaration, including in real Projection children.
        # This transition case explicitly supplies the actual catalogue inputs;
        # the real projector and every dependency/gate assertion remain active.
        catalogues = {path: (graph.ROOT / path).read_bytes()
                      for path in (product.DEVELOPMENT_PATH, product.BOUNDARIES_PATH)}
        nodes, prerequisites, _ = graph.validate(self.build(catalogue_inputs=catalogues))
        tasks = [node for node in nodes.values() if product.is_development_task(node)]
        self.assertTrue(tasks)
        for node in tasks:
            with self.subTest(task=node['id']):
                self.assertIn('GRAPH-TOOL-PARITY', prerequisites[node['id']])
                self.assertNotIn('GRAPH-SETUP', prerequisites[node['id']])
                self.assertNotIn('BLUEPRINT-SEMANTICS', prerequisites[node['id']])
        portal = nodes['PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT']['payload']
        self.assertIn('BLUEPRINT.md', portal['input_paths'])
        self.assertNotIn('BLUEPRINT.md', portal['write_paths'])
        self.assertEqual(len(portal['ac_map']), 8)
        self.assertEqual(set(portal['write_paths']), {
            'apps/portal/src/lib/monitoring/errorReporting/reporter.ts',
            'apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts'})
        self.assertTrue(graph_tasks.SETUP_TASKS <= prerequisites['GRAPH-SETUP'])
        self.assertIn('BLUEPRINT-SEMANTICS', prerequisites['D1'])
        self.assertIn('BLUEPRINT-RECONCILIATION', prerequisites['BLUEPRINT-SEMANTICS'])
        self.assertTrue({'D1', 'D2', 'D3', 'D4', 'D5', 'H2'} <= prerequisites['CENTRAL'])
        self.assertIn('CENTRAL', prerequisites['ZERO'])
        self.assertIn('REPEAT-2', prerequisites['R1'])

    def test_capture_classification_is_source_bound_without_importing_its_executor(self):
        nodes = graph.validate(self.build())[0]
        capture = nodes[graph_tasks.CAPTURE_TASK]
        with patch.dict(sys.modules, {'scripts.masterpiece.graph_blueprint_capture': None}):
            self.assertTrue(graph_tasks.is_capture_task(capture))
            for field, changed in (('id', 'GRAPH-TASKS'), ('kind', 'artifact'), ('authority', 'owner')):
                forged = copy.deepcopy(capture)
                forged[field] = changed
                self.assertFalse(graph_tasks.is_capture_task(forged))
            for field, changed in (('package', 'D1'), ('work_kind', 'product'),
                                   ('write_paths', list(reversed(graph_tasks.CAPTURE_WRITE_PATHS))),
                                   ('candidate_ids', ['BP-CAND-0001'])):
                forged = copy.deepcopy(capture)
                forged['payload'][field] = changed
                self.assertFalse(graph_tasks.is_capture_task(forged))
            self.assertFalse(graph_tasks.is_capture_task(None))
            self.assertFalse(graph_tasks.is_capture_task({'payload': None}))

    def test_blueprint_capture_inventory_or_path_substitution_is_refused(self):
        original = copy.deepcopy(self.contract)
        for field, value in (
                ("requires", ["BP-RECON-001"]),
                ("requires", ["BLUEPRINT-RECONCILIATION"]),
                ("write_paths", ["docs/product/PRODUCT_SPEC.md"]),
                ("package", "GRAPH-SETUP")):
            with self.subTest(field=field, value=value):
                self.contract = copy.deepcopy(original)
                task = next(item for item in self.contract["tasks"] if item["id"] == "BP-REVIEW-CAPTURE")
                task[field] = value
                with self.assertRaises(graph.GraphError):
                    self.build()

    def test_blueprint_capture_cannot_be_removed_from_canonical_package(self):
        self.contract["tasks"] = [task for task in self.contract["tasks"] if task["id"] != "BP-REVIEW-CAPTURE"]
        with self.assertRaisesRegex(graph.GraphError, "required Blueprint capture task removed"):
            self.build()

    def test_dashboard_is_required_owned_observation_not_product_authority(self):
        value = self.build()
        nodes, prerequisites, _ = graph.validate(value)
        self.assertIn("GRAPH-DASHBOARD", graph_tasks.SETUP_TASKS)
        task = nodes["GRAPH-DASHBOARD"]
        self.assertEqual(prerequisites["GRAPH-DASHBOARD"], {"GRAPH-TASKS"})
        self.assertEqual(task["authority"], "engineering")
        self.assertGreater(task["priority"], nodes["GRAPH-COMPLETION"]["priority"])
        self.assertIn("validated task completion evidence", task["gaps"])
        declared = set(task["payload"]["write_paths"])
        self.assertTrue({"scripts/masterpiece/graph_dashboard.py",
                         "scripts/masterpiece/test_graph_dashboard.py",
                         "scripts/masterpiece/test_graph_handoffs.py",
                         "scripts/masterpiece/graph_execution.py",
                         "scripts/masterpiece/test_graph_execution.py",
                         "scripts/masterpiece/graph_completion.py",
                         "scripts/masterpiece/test_graph_completion.py",
                         "scripts/masterpiece/graph_agent_topology.py",
                         "scripts/masterpiece/test_graph_agent_topology.py",
                         "scripts/masterpiece/dashboard/server.mjs",
                         "scripts/masterpiece/dashboard/server.test.mjs",
                         "scripts/masterpiece/dashboard/browser.test.mjs",
                         "scripts/masterpiece/graph_product_execution.py",
                         "scripts/masterpiece/graph_generated.py",
                         "scripts/masterpiece/control_plane.py",
                         "scripts/masterpiece/graph_workspace.py",
                         "scripts/masterpiece/graph_blueprint_capture.py",
                         "scripts/masterpiece/test_graph_controller.py",
                         "scripts/masterpiece/test_graph_authorities.py",
                         "scripts/masterpiece/test_graph_generated.py",
                         "scripts/masterpiece/test_graph_product_execution.py"} <= declared)
        self.assertFalse(any(path.startswith(("apps/", "backend/", "supabase/")) for path in declared))
        contract = (graph.ROOT / "docs/architecture/ENGINEERING_GRAPH.md").read_text()
        for requirement in ("The dashboard is an observer, never a second planner or approval authority.",
                            "Serve only on IPv4 loopback", "Recorded outcomes and freshly validated evidence",
                            "Stopping or restarting the viewer must preserve all graph and evidence state."):
            self.assertIn(requirement, contract)
        normalized_contract = " ".join(contract.split())
        for boundary in (
            "validate the complete scope inventory once per existing execution-record snapshot",
            "D must obtain a separate exact implementation scope before changing the executor",
            "Preserve validation of malformed unrelated scopes, original validation order, first-match lookup semantics",
            "an empty execution population must not acquire a new validation precondition",
            "The public scope-record observer still validates independently",
            "Each invocation and each initial/terminal observation retains its own fresh validation",
            "Actual retained-state timing must cover the previously slow continuation path",
            "This amendment changes no task paths, priorities or dependencies",
            "TASKS owns this supporting-purpose declaration and its declaration assertion",
        ):
            self.assertIn(boundary, normalized_contract)

    def test_agent_pr_and_detector_route_are_required_declaration_only(self):
        value = self.build()
        nodes, prerequisites, _ = graph.validate(value)
        contract = (graph.ROOT / "docs/architecture/ENGINEERING_GRAPH.md").read_text()
        self.assertIn("A provider profile pins the observed executable realpath, binary digest,", contract)
        self.assertIn("version or protocol drift fails closed", contract)
        self.assertEqual(prerequisites["GRAPH-AGENT-LAUNCH"],
                         {"GRAPH-TOOL-PARITY", "GRAPH-DASHBOARD"})
        self.assertEqual(prerequisites["GRAPH-PR-PUBLICATION"],
                         {"GRAPH-AGENT-LAUNCH"})
        self.assertEqual(prerequisites["GRAPH-DETECTOR-COMPAT"],
                         {"GRAPH-AGENT-LAUNCH"})
        for key, helper, test in (
                ("GRAPH-AGENT-LAUNCH", "graph_agent_execution.py", "test_graph_agent_execution.py"),
                ("GRAPH-PR-PUBLICATION", "graph_git_publication.py", "test_graph_git_publication.py"),
                ("GRAPH-DETECTOR-COMPAT", "control_plane.py", "test_detector_contract.py")):
            with self.subTest(task=key):
                task = nodes[key]
                self.assertIn(key, graph_tasks.SETUP_TASKS)
                self.assertIn(key, prerequisites["GRAPH-SETUP"])
                self.assertEqual(task["authority"], "engineering")
                paths = task["payload"]["write_paths"]
                self.assertIn("scripts/masterpiece/" + helper, paths)
                self.assertIn("scripts/masterpiece/" + test, paths)
                self.assertFalse(any(path.startswith(("apps/", "backend/", "supabase/")) for path in paths))
                self.assertFalse(any(field in task["payload"] for field in
                                     ("approved", "complete", "command", "model", "worker_live")))

    def test_registered_worker_budget_matches_current_spec_and_workflow(self):
        from scripts.masterpiece import engineering_graph_runtime as runtime
        spec = (graph.ROOT / "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md").read_text()
        section = spec.split("### INV-VERIFY-052 ", 1)[1].split("### INV-VERIFY-053 ", 1)[0]
        workflow = (graph.ROOT / "docs/architecture/ENGINEERING_GRAPH.md").read_text()
        expected = {"GRAPH-PROJECTION": None, "GRAPH-RUNTIME": None}
        self.assertEqual(runtime.WORKER_TIMEOUT_SECONDS, expected)
        self.assertEqual(set(runtime.WORKER_TIMEOUT_SECONDS), set(runtime.TASKS))
        for document in (section, workflow):
            normalized = " ".join(document.split())
            for task in expected:
                self.assertIn(f"`{task}` has no elapsed execution deadline", normalized)
            self.assertIn("completion, actual failure or explicit cancellation", normalized)
        for task in expected:
            self.assertIsNone(runtime.worker_timeout(task))
        with self.assertRaises(graph.GraphError):
            runtime.worker_timeout("UNREGISTERED")
        with patch.dict(runtime.WORKER_TIMEOUT_SECONDS, {"GRAPH-RUNTIME": 3600}):
            with self.assertRaises(graph.GraphError):
                runtime.worker_timeout("GRAPH-RUNTIME")

    def test_removing_any_required_setup_task_is_refused(self):
        original = copy.deepcopy(self.contract)
        for key in graph_tasks.SETUP_TASKS:
            with self.subTest(key=key):
                self.contract = copy.deepcopy(original)
                self.contract["tasks"] = [task for task in self.contract["tasks"] if task["id"] != key]
                with self.assertRaisesRegex(graph.GraphError, "removed or renamed"):
                    self.build()

    def test_reparenting_cannot_shrink_setup_or_escalate_authority(self):
        for parent in ("D1", "GIT-AUTHORITY", "unknown"):
            self.contract["tasks"][0]["package"] = parent
            with self.assertRaises(graph.GraphError):
                self.build()

    def test_child_parent_and_indirect_scheduling_cycles_are_refused(self):
        for prerequisite in ("GRAPH-SETUP", "GRAPH-ADMISSION", "GRAPH-TASKS"):
            self.contract["tasks"][0]["requires"] = [prerequisite]
            with self.assertRaises(graph.GraphError):
                self.build()

    def test_missing_prerequisite_is_not_interpreted_as_ready(self):
        self.contract["tasks"][0]["requires"] = ["nonexistent"]
        with self.assertRaisesRegex(graph.GraphError, "dangling"):
            self.build()

    def test_flags_commands_and_unknown_handlers_cannot_create_authority(self):
        for name, value in (("approved", True), ("done", True), ("command", "anything"), ("handler", "unregistered")):
            self.contract["tasks"][0][name] = value
            with self.assertRaisesRegex(graph.GraphError, "invalid task fields"):
                self.build()
            del self.contract["tasks"][0][name]

    def test_missing_trace_link_is_refused(self):
        del self.contract["tasks"][0]["trace"]["recovery"]
        with self.assertRaisesRegex(graph.GraphError, "complete task trace"):
            self.build()

    def test_stale_or_absent_reference_is_refused(self):
        reference = self.contract["tasks"][0]["trace"]["acceptance"]
        reference["anchor"] = "this required source text does not exist"
        with self.assertRaisesRegex(graph.GraphError, "anchor missing"):
            self.build()
        reference["path"] = "docs/missing-spec.md"
        with self.assertRaisesRegex(graph.GraphError, "missing or unsafe"):
            self.build()

    def test_unsafe_and_broad_write_paths_are_refused(self):
        for path in ("/tmp/escape.py", "../escape.py", "scripts", "scripts/", "scripts/../escape.py",
                     "scripts/*.py", "scripts//example.py", ".git/config", "scripts/./example.py"):
            with self.subTest(path=path):
                self.contract["tasks"][0]["write_paths"] = [path]
                with self.assertRaises(graph.GraphError):
                    self.build()

    def test_symlink_write_path_is_refused_and_future_file_is_only_intent(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "alias").symlink_to(graph.ROOT, target_is_directory=True)
            with self.assertRaisesRegex(graph.GraphError, "symlink"):
                graph_tasks.exact_path("alias/example.py", root, graph.GraphError)
            self.assertEqual(graph_tasks.exact_path("new/output.py", root, graph.GraphError), "new/output.py")
        future = 'scripts/masterpiece/not_implemented_fixture_only.py'
        self.assertFalse((graph.ROOT / future).exists())
        self.contract['tasks'][0]['write_paths'].append(future)
        nodes = self.build()["nodes"]
        self.assertFalse(any(node["kind"] == "artifact" and node["payload"].get("path") == future for node in nodes))
        # Execution now has actual source and an explicit source-artifact edge;
        # this is availability, still not task completion or write permission.
        actual = next(node for node in nodes if node['id'] == 'source:execution')
        self.assertEqual(actual['payload']['sha256'], hashlib.sha256((graph.ROOT / 'scripts/masterpiece/graph_execution.py').read_bytes()).hexdigest())
        self.assertEqual(graph.status(self.build())['verified_deliverables'], 0)

    def test_duplicate_and_empty_work_lists_are_refused(self):
        for field in ("requires", "write_paths"):
            original = self.contract["tasks"][0][field]
            for value in ([], [original[0], original[0]]):
                self.contract["tasks"][0][field] = value
                with self.assertRaises(graph.GraphError):
                    self.build()
            self.contract["tasks"][0][field] = original

    def test_harness_children_reject_malformed_write_paths(self):
        original = copy.deepcopy(self.contract)
        for task_id in ('H1-HARNESS', 'H2-LAUNCHER-RECOVERY'):
            with self.subTest(task_id=task_id):
                self.contract = copy.deepcopy(original)
                task = next(item for item in self.contract['tasks'] if item['id'] == task_id)
                task['write_paths'] = [{}]
                with self.assertRaisesRegex(graph.GraphError, 'nonempty intended write paths'):
                    self.build()

    def test_reference_bytes_invalidate_task_and_package(self):
        before = self.build()
        after = copy.deepcopy(before)
        target = "task-source:docs/architecture/ENGINEERING_GRAPH.md"
        next(node for node in after["nodes"] if node["id"] == target)["payload"]["sha256"] = "changed"
        invalidated = set(graph.impact(before, after)["invalidated"])
        self.assertTrue(graph_tasks.SETUP_TASKS | {"GRAPH-SETUP"} <= invalidated)

    def test_setup_scopes_include_spec_test_and_registration_dependencies(self):
        common = {"scripts/masterpiece/engineering_graph.py", "scripts/masterpiece/graph_check_worker.py",
                  "scripts/masterpiece/engineering_graph_runtime.py",
                  "scripts/masterpiece/test_engineering_graph.py",
                  "scripts/ci-local-gates.sh", "docs/architecture/ENGINEERING_GRAPH.md",
                  "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md", "docs/audit/VERIFICATION.md"}
        supporting = {
            "GRAPH-TASKS": {"test_engineering_graph.py", "test_graph_bootstrap.py", "test_graph_controller.py",
                            "test_graph_completion.py", "build_blueprint_task_catalog.py",
                            "graph_product_declarations.py", "test_graph_product_declarations.py",
                            "graph_scope_policy.py", "test_graph_scopes.py",
                            "graph_product_tasks.py", "test_graph_product_tasks.py",
                            "graph_completion.py"},
            "GRAPH-ADMISSION": {"graph_repairs.py", "graph_bootstrap.py", "test_graph_admission.py", "test_graph_scopes.py",
                                "graph_product_execution.py", "test_graph_product_execution.py",
                                "graph_blueprint_capture.py", "test_graph_blueprint_capture.py",
                                "graph_execution.py", "test_graph_execution.py",
                                "graph_completion.py", "test_graph_completion.py",
                                "test_graph_workspace.py", "test_graph_controller.py", "test_graph_handoffs.py",
                                "graph_product_tasks.py", "test_graph_product_tasks.py",
                                "graph_feature_semantics.py", "test_graph_feature_semantics.py",
                                "graph_reservations.py", "test_graph_reservations.py",
                                "graph_authorities.py", "test_graph_authorities.py",
                                "graph_review_reference.py", "test_graph_integration.py"},
            "GRAPH-COMPLETION": {"test_graph_completion.py", "test_graph_controller.py", "test_graph_authorities.py",
                                  "test_graph_product_execution.py", "test_graph_blueprint_capture.py",
                                  "graph_review_reference.py",
                                  "graph_product_tasks.py", "test_graph_product_tasks.py"},
            "GRAPH-EXECUTION": {"test_graph_execution.py", "test_engineering_graph_runtime.py", "test_graph_controller.py",
                                "graph_product_execution.py", "test_graph_product_execution.py"},
            "GRAPH-INTEGRATION": {"test_graph_integration.py", "test_graph_product_execution.py",
                                  "test_graph_blueprint_capture.py", "test_graph_product_tasks.py", "test_graph_authorities.py"},
            "GRAPH-TOOL-PARITY": {"test_graph_integration.py", "graph_scope_policy.py", "test_graph_scopes.py",
                                  "graph_completion.py", "test_graph_completion.py"},
            "GRAPH-AGENT-LAUNCH": {"graph_agent_topology.py", "graph_agent_execution.py",
                                   "graph_ge_bridge.py", "test_graph_ge_bridge.py",
                                   "graph_scope_policy.py", "test_graph_scopes.py",
                                   "test_graph_agent_topology.py", "test_graph_agent_execution.py",
                                   "graph_controller.py", "test_graph_controller.py",
                                   "graph_handoffs.py", "test_graph_handoffs.py",
                                   "graph_workspace.py", "test_graph_workspace.py",
                                   "graph_dashboard.py", "test_graph_dashboard.py",
                                   "graph_completion.py", "test_graph_completion.py",
                                   "test_engineering_graph_runtime.py"},
            "GRAPH-PR-PUBLICATION": {"graph_git_publication.py", "test_graph_git_publication.py",
                                     "graph_controller.py", "test_graph_controller.py",
                                     "graph_handoffs.py", "test_graph_handoffs.py",
                                     "graph_workspace.py", "test_graph_workspace.py",
                                     "graph_scopes.py", "test_graph_scopes.py",
                                     "graph_scope_policy.py", "graph_execution.py", "test_graph_execution.py",
                                     "graph_completion.py", "test_graph_completion.py",
                                     "graph_product_execution.py", "test_graph_product_execution.py",
                                     "test_engineering_graph_runtime.py"},
            "GRAPH-DETECTOR-COMPAT": {"control_plane.py", "detector_profiles.py",
                                      "test_control_plane.py",
                                       "detector-provider-profiles.json", "test_detector_contract.py",
                                       "graph_completion.py", "test_graph_completion.py",
                                       "test_engineering_graph_runtime.py"},
            "GRAPH-DASHBOARD": {"graph_dashboard.py", "test_graph_dashboard.py",
                                "graph_repairs.py", "test_graph_scopes.py",
                                "engineering_graph_runtime.py", "test_engineering_graph_runtime.py",
                                "graph_execution.py", "test_graph_execution.py",
                                "graph_completion.py", "test_graph_completion.py",
                                "test_graph_integration.py",
                                "graph_agent_topology.py", "test_graph_agent_topology.py",
                                "dashboard/server.test.mjs", "dashboard/browser.test.mjs"},
        }
        # Closed lifecycle-harness children are not setup scopes: they never own
        # the graph projection machinery, so instead of the setup wiring they
        # must keep the exact declared ceiling reviewed for them here.
        harness = {
            "H1-HARNESS": {"scripts/masterpiece/control_plane.py", "scripts/masterpiece/run-round.sh",
                           "scripts/masterpiece/graph_lifecycle.py", "scripts/masterpiece/graph_authorities.py",
                           "scripts/masterpiece/test_graph_authorities.py",
                           "scripts/masterpiece/vitest-proof-reporter.mjs",
                           "scripts/masterpiece/vitest-proof-reporter.test.mjs",
                           "scripts/masterpiece/vitest-proof-reporter.mutation.test.mjs",
                           "scripts/masterpiece/fixtures/vitest-proof/native.fixture.mjs",
                           "scripts/masterpiece/fixtures/vitest-proof/vitest.config.mjs",
                           "docs/architecture/ENGINEERING_GRAPH.md",
                           "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md",
                           "docs/audit/VERIFICATION.md", "scripts/masterpiece/README.md"},
            "H2-LAUNCHER-RECOVERY": {"scripts/masterpiece/control_plane.py", "scripts/masterpiece/run-round.sh",
                                     "scripts/masterpiece/graph_lifecycle.py", "scripts/masterpiece/graph_authorities.py",
                                     "scripts/masterpiece/test_graph_authorities.py",
                                     "docs/architecture/ENGINEERING_GRAPH.md",
                                     "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md",
                                     "docs/audit/VERIFICATION.md", "scripts/masterpiece/README.md"},
        }
        projection = {"scripts/masterpiece/engineering_graph.py", "scripts/masterpiece/engineering-graph.json",
                      "scripts/masterpiece/graph_check_worker.py", "scripts/masterpiece/graph_tasks.py",
                      "scripts/masterpiece/engineering_graph_runtime.py", "scripts/masterpiece/graph_completion.py",
                      "scripts/masterpiece/graph_scope_policy.py", "scripts/masterpiece/graph_admission.py",
                      "scripts/masterpiece/graph_controller.py", "scripts/masterpiece/test_engineering_graph.py",
                      "scripts/ci-local-gates.sh"}
        for task in self.contract["tasks"]:
            if task["id"] == "BP-REVIEW-CAPTURE":
                self.assertNotIn(task["id"], graph_tasks.SETUP_TASKS)
                continue  # Its exact documentation ceiling is tested separately above.
            if task["id"] in harness:
                with self.subTest(task=task["id"]):
                    self.assertNotIn(task["id"], graph_tasks.SETUP_TASKS)
                    self.assertEqual(set(task["write_paths"]), harness[task["id"]],
                                     "harness child must keep its exact reviewed write ceiling")
                    self.assertFalse(set(task["write_paths"]) & projection,
                                     "harness work must not claim graph projection authority")
                continue
            self.assertIn(task["id"], supporting,
                          "every declared task needs a reviewed supporting-path ceiling")
            with self.subTest(task=task["id"]):
                required = common | {f"scripts/masterpiece/{path}" for path in supporting[task["id"]]}
                if task["id"] == "GRAPH-TASKS":
                    required.update({"docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                                     "docs/product/PRODUCT_TASK_BOUNDARIES.json",
                                     "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv",
                                     "docs/architecture/BLUEPRINT_RECONCILIATION.json",
                                     "docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md"})
                if task["id"] == "GRAPH-TOOL-PARITY":
                    required.add(".github/workflows/code-quality-gates.yml")
                if task["id"] == "GRAPH-AGENT-LAUNCH":
                    required.update({".graph/project.json", ".graph/security-baseline.json",
                                     "scripts/ge-images/backend.Dockerfile",
                                     "scripts/ge-images/portal.Dockerfile",
                                     "scripts/ge-images/edge.Dockerfile",
                                     "scripts/ge-images/python.Dockerfile"})
                if task["id"] == "GRAPH-PR-PUBLICATION":
                    required.add(".github/brightpath-pr-contract.json")
                self.assertFalse(required - set(task["write_paths"]), "declared work must include its verification wiring")

        by_id = {task["id"]: set(task["write_paths"]) for task in self.contract["tasks"]}
        for path in (".graph/security-baseline.json",
                     "scripts/ge-images/backend.Dockerfile", "scripts/ge-images/portal.Dockerfile",
                     "scripts/ge-images/edge.Dockerfile", "scripts/ge-images/python.Dockerfile"):
            with self.subTest(path=path):
                self.assertEqual({key for key, paths in by_id.items() if path in paths},
                                 {"GRAPH-AGENT-LAUNCH"},
                                 "baseline and check images belong only to the reviewed agent-launch scope")
        prospective = {"scripts/masterpiece/" + name for name in (
            "graph_feature_semantics.py", "test_graph_feature_semantics.py",
            "graph_reservations.py", "test_graph_reservations.py")}
        for path in prospective:
            self.assertEqual({key for key, paths in by_id.items() if path in paths},
                             {"GRAPH-ADMISSION"},
                             "prospective authority helpers require a separate admission scope")
        for task in self.contract["tasks"]:
            self.assertFalse(set(task["write_paths"]) & {
                "scripts/masterpiece/graph_feature_semantics_extra.py",
                "scripts/masterpiece/graph_reservations_extra.py"})
        policy = (graph.ROOT / "docs/architecture/ENGINEERING_GRAPH.md").read_text()
        for boundary in (
            "This declaration stage does not change current task dependencies",
            "the current global semantic and ownership guards remain in force",
            "Canonical integration is serialized through the retained integration owner",
            "The ordinary TASKS-only catalogue publication boundary remains unchanged",
            "ADMISSION installs the complete feature-receipt and reservation producer",
            "TASKS publishes the coherent prerequisite/catalogue transition",
            "The final combined source must have complete current joined checks",
        ):
            self.assertIn(boundary, " ".join(policy.split()))
        self.assertIn("scripts/masterpiece/graph_completion.py", by_id["GRAPH-TASKS"])
        self.assertFalse({"scripts/masterpiece/graph_admission.py",
                          "scripts/masterpiece/graph_handoffs.py"} & by_id["GRAPH-TASKS"],
                         "projection support must not reserve admission or handoff implementation")
        self.assertFalse({"docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                          "docs/product/PRODUCT_TASK_BOUNDARIES.json"} & by_id["GRAPH-ADMISSION"],
                         "feature adapters do not gain product catalogue publication")
        from scripts.masterpiece import graph_scope_policy
        specification = "docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md"
        self.assertEqual({key for key, paths in by_id.items() if specification in paths},
                         {"GRAPH-TASKS"})
        self.assertIn(specification, graph_scope_policy.TASK_SUPPORT_PATHS)
        self.assertNotIn("docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC_EXTRA.md",
                         graph_scope_policy.TASK_SUPPORT_PATHS)
        register = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'
        manifest = 'docs/architecture/BLUEPRINT_RECONCILIATION.json'
        self.assertEqual({key for key, paths in by_id.items() if register in paths}, {'GRAPH-TASKS'})
        self.assertEqual({key for key, paths in by_id.items() if manifest in paths},
                         {'GRAPH-TASKS', graph_tasks.CAPTURE_TASK})
        self.assertIn(register, graph_scope_policy.TASK_SUPPORT_PATHS)
        self.assertIn(manifest, graph_scope_policy.TASK_SUPPORT_PATHS)
        self.assertFalse(graph_scope_policy.engineering_path(manifest))
        self.assertNotIn('docs/architecture/BLUEPRINT_RECONCILIATION_EXTRA.json',
                         graph_scope_policy.TASK_SUPPORT_PATHS)
        self.assertNotIn('docs/product/PRODUCT_REQUIREMENT_REGISTER_EXTRA.csv', graph_scope_policy.TASK_SUPPORT_PATHS)
        self.assertFalse(graph_scope_policy.engineering_path(specification),
                         "the exact TASKS support exception must not open a global namespace")
        schema = {"scripts/masterpiece/graph_product_declarations.py",
                  "scripts/masterpiece/test_graph_product_declarations.py"}
        self.assertTrue(schema <= by_id["GRAPH-TASKS"])
        self.assertTrue(schema <= by_id["GRAPH-ADMISSION"])
        policy = (graph.ROOT / "docs/architecture/ENGINEERING_GRAPH.md").read_text()
        self.assertIn("ADMISSION may update only the closed recipe vocabulary", policy)
        self.assertIn("It cannot change task fields,", policy)
        for key in ("GRAPH-EXECUTION", "GRAPH-COMPLETION", "GRAPH-INTEGRATION"):
            self.assertFalse(schema & by_id[key], "consumption must not grant schema ownership")
        for key in ("GRAPH-EXECUTION", "GRAPH-COMPLETION", "GRAPH-INTEGRATION"):
            self.assertFalse({"scripts/masterpiece/graph_scopes.py", "scripts/masterpiece/graph_scope_policy.py",
                              "scripts/masterpiece/graph_admission.py"} & by_id[key])
        for paths in by_id.values():
            self.assertNotIn("scripts/masterpiece/", paths)

    def test_existing_declared_test_modules_are_really_discovered_and_removal_fails(self):
        from scripts.masterpiece import graph_check_worker as worker
        from scripts.masterpiece import engineering_graph_runtime as runtime
        modules = {path[:-3].replace("/", ".") for task in self.contract["tasks"]
                   for path in task["write_paths"] if Path(path).name.startswith("test_")
                   and path.endswith(".py") and (graph.ROOT / path).is_file()}
        executable = {item["check"] for item in runtime.check_graph(self.build()).values()}

        def verify_discovery():
            identities = {identity for check in executable for identity in worker.collect(check)[1]}
            missing = {module for module in modules if not any(identity.startswith(module + ".") for identity in identities)}
            self.assertFalse(missing, "existing declared tests must run in registered evidence")

        verify_discovery()
        for module in sorted(modules):
            changed = {key: [item for item in values if item != module] for key, values in worker.CHECKS.items()}
            with self.subTest(removed=module), patch.object(worker, "CHECKS", changed):
                with self.assertRaises((AssertionError, ValueError)):
                    verify_discovery()
            changed["unreachable-review-only-check"] = [module]
            with self.subTest(orphaned=module), patch.object(worker, "CHECKS", changed):
                with self.assertRaises((AssertionError, ValueError)):
                    verify_discovery()


class RepositoryProjectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.value = graph.build()

    def test_imports_every_current_candidate_and_register_record_without_approval(self):
        manifest = json.loads((graph.ROOT / "docs/architecture/BLUEPRINT_RECONCILIATION.json").read_bytes())
        rows = list(csv.DictReader(io.StringIO((graph.ROOT / "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv").read_text())))
        nodes = {n["id"]: n for n in self.value["nodes"]}
        candidates = {n["id"] for n in self.value["nodes"] if n["kind"] == "candidate"}
        requirements = {n["id"] for n in self.value["nodes"] if n["kind"] == "requirement"}
        self.assertEqual(candidates, {n["id"] for n in manifest["candidates"]})
        self.assertEqual(requirements, {r["requirement_id"] for r in rows})
        for row in rows:
            self.assertEqual(nodes[row["requirement_id"]]["payload"], row)
        self.assertEqual(graph.status(self.value)["verified_deliverables"], 0)

    def test_preserves_full_zero_and_repeat_dependency_chain(self):
        _, prerequisites, _ = graph.validate(self.value)
        self.assertIn("CENTRAL", prerequisites["ZERO"])
        self.assertIn("ZERO", prerequisites["REPEAT-1"])
        self.assertIn("REPEAT-1", prerequisites["REPEAT-2"])
        self.assertTrue({"D1", "D2", "D3", "D4", "D5", "H2"}.issubset(prerequisites["CENTRAL"]))
        self.assertEqual({n["id"] for n in self.value["nodes"] if n["authority"] == "owner"}, {"GIT-AUTHORITY", "R1"})

    def test_multi_parent_relations_preserve_known_edges_and_change_impact(self):
        child, parent = "BP-FILE-REVOCATION-BOUNDARY-001", "BP-EXPORT-DOWNLOAD-001"
        self.assertIn(edge(child, parent, "derived_from"), self.value["edges"])
        after = copy.deepcopy(self.value)
        next(n for n in after["nodes"] if n["id"] == parent)["payload"]["test_revision"] = 1
        self.assertIn(child, graph.impact(self.value, after)["invalidated"])
        nodes = {n["id"]: n for n in self.value["nodes"]}
        for item in nodes.values():
            if item["kind"] != "requirement":
                continue
            for parent in graph.parent_ids(item["payload"]["parent_id"]):
                if parent in nodes:
                    self.assertIn(edge(item["id"], parent, "derived_from"), self.value["edges"])
                else:
                    self.assertIn(f"unresolved parent: {parent}", item["gaps"])
            self.assertFalse(any("|" in gap for gap in item["gaps"] if gap.startswith("unresolved parent:")))

    def test_repeated_build_is_identical(self):
        self.assertEqual(self.value, graph.build())

    def test_primary_controller_change_invalidates_every_work_node(self):
        for source in ("source:controller", "source:repairs", "source:completion"):
            with self.subTest(source=source):
                after = copy.deepcopy(self.value)
                next(node for node in after["nodes"] if node["id"] == source)["payload"]["sha256"] = "changed-control"
                affected = set(graph.impact(self.value, after)["invalidated"])
                work = {node["id"] for node in self.value["nodes"] if node["kind"] != "artifact"}
                self.assertEqual(work - affected, set(), "control authority changes must invalidate all dependent work")

    def test_cli_status_does_not_modify_the_audit_ledger(self):
        state = graph.ROOT / "scripts/masterpiece/state.json"
        before = hashlib.sha256(state.read_bytes()).hexdigest()
        result = subprocess.run([sys.executable, "-B", str(graph.ROOT / "scripts/masterpiece/engineering_graph.py"), "status"],
                                capture_output=True, text=True, env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)
        output = json.loads(result.stdout)
        self.assertEqual(output["execution"], "REVIEWED_SCOPED_EXECUTION")
        self.assertEqual(output["graph_sha256"], graph.digest(self.value))
        self.assertEqual(before, hashlib.sha256(state.read_bytes()).hexdigest())


if __name__ == "__main__":
    unittest.main()
