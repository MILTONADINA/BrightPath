"""Graph-owned collaboration topology never becomes hidden execution authority."""
import unittest

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_agent_topology as topology


class AgentTopologyTests(unittest.TestCase):
    def setUp(self):
        self.value = graph.build()

    def test_declares_astra_and_distinct_luna_roles_without_live_claims(self):
        result = topology.projection(self.value)
        self.assertEqual(result["orchestrator"]["id"], "ASTRA-CTO")
        self.assertEqual(result["orchestrator"]["activity"], "NOT_OBSERVED")
        self.assertEqual(len({item["id"] for item in result["lanes"]}), 9)
        self.assertTrue(all(item["activity"] == "NOT_OBSERVED" for item in result["lanes"]))
        self.assertFalse(result["assignment"]["completion_authority"])
        self.assertFalse(result["assignment"]["release_authority"])

    def test_reconciliation_task_parallelizes_analysis_but_serializes_source_writes(self):
        selected = next(key for key in graph.validate(self.value)[0] if key.startswith("BP-RECON-"))
        assignment = topology.projection(self.value, selected)["assignment"]
        self.assertEqual(assignment["state"], "REVIEW_AND_EXACT_SCOPE")
        self.assertEqual(len(assignment["parallel_read_only_lanes"]), 7)
        self.assertEqual(assignment["writer_lane"], "LUNA-WRITER")
        self.assertEqual(assignment["independent_reviewer_lane"], "LUNA-INDEPENDENT-REVIEW")
        self.assertEqual(assignment["shared_workspace_writer_limit"], 1)

    def test_candidate_requirement_and_owner_nodes_never_receive_a_writer_lane(self):
        nodes = graph.validate(self.value)[0]
        for selected in ("BP-CAND-0001", next(key for key, node in nodes.items() if node["kind"] == "requirement"), "R1"):
            with self.subTest(selected=selected):
                assignment = topology.route(self.value, selected)
                self.assertEqual(assignment["state"], "NON_DISPATCHABLE")
                self.assertIsNone(assignment["writer_lane"])
                self.assertIsNone(assignment["independent_reviewer_lane"])

    def test_unknown_selected_node_refuses_instead_of_falling_back(self):
        with self.assertRaisesRegex(graph.GraphError, "absent from the current graph"):
            topology.projection(self.value, "NOT-A-GRAPH-NODE")
