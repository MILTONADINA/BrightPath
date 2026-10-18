"""Declared Astra/Luna topology for graph-owned, evidence-bound collaboration.

This module names roles and safe concurrency only.  It never starts workers,
changes source, accepts a review, or grants completion/release authority.
"""
from __future__ import annotations

from scripts.masterpiece import engineering_graph as graph


SCHEMA_VERSION = 1
ORCHESTRATOR = {
    "id": "ASTRA-CTO",
    "title": "Graph orchestrator",
    "mode": "CONTROL_ONLY",
    "may": ["select graph work", "request independent evidence", "route failures to recovery"],
    "may_not": ["self-approve a requirement", "self-review a scope", "claim a worker is live without evidence", "release production"],
}
READ_ONLY_LANES = (
    ("LUNA-SPEC", "Requirement and traceability analyst"),
    ("LUNA-DOMAIN", "Country, institution and provider policy analyst"),
    ("LUNA-ARCH", "Architecture, API, identity and offline-boundary analyst"),
    ("LUNA-TEST", "Acceptance and falsification test analyst"),
    ("LUNA-SECURITY", "Security, privacy and tenant-isolation adversary"),
    ("LUNA-OPERATIONS", "Reliability, observability and recovery analyst"),
    ("LUNA-UX", "Accessibility, device and adverse-network analyst"),
)
WRITE_LANE = ("LUNA-WRITER", "Exact-scope implementation writer")
REVIEW_LANE = ("LUNA-INDEPENDENT-REVIEW", "Independent scope/completion reviewer")


def role(identifier, title, mode, *, active="NOT_OBSERVED"):
    return {"id": identifier, "title": title, "mode": mode, "activity": active}


def dispatchable(node):
    """Only declared engineering tasks with exact write paths may need a writer."""
    return (node.get("kind") == "task" and node.get("authority") == "engineering"
            and isinstance(node.get("payload", {}).get("write_paths"), list)
            and bool(node["payload"]["write_paths"]))


def route(value, selected=None):
    nodes, _, _ = graph.validate(value)
    if selected is not None and selected not in nodes:
        raise graph.GraphError("agent topology selected node is absent from the current graph")
    node = nodes.get(selected) if selected is not None else None
    if node is None:
        state, read_only, writer, reviewer = "NO_SELECTED_TASK", [], None, None
    elif dispatchable(node):
        state = "REVIEW_AND_EXACT_SCOPE"
        read_only = [identifier for identifier, _ in READ_ONLY_LANES]
        writer, reviewer = WRITE_LANE[0], REVIEW_LANE[0]
    else:
        state, read_only, writer, reviewer = "NON_DISPATCHABLE", [], None, None
    return {
        "selected_node": selected,
        "state": state,
        "parallel_read_only_lanes": read_only,
        "writer_lane": writer,
        "independent_reviewer_lane": reviewer,
        "shared_workspace_writer_limit": 1,
        "completion_authority": False,
        "release_authority": False,
    }


def projection(value, selected=None):
    """Safe dashboard/adapter projection; declared roles are not live workers."""
    return {
        "schema_version": SCHEMA_VERSION,
        "orchestrator": {**ORCHESTRATOR, "activity": "NOT_OBSERVED"},
        "lanes": [
            *(role(identifier, title, "READ_ONLY_ANALYSIS") for identifier, title in READ_ONLY_LANES),
            role(*WRITE_LANE, "EXACT_SCOPE_WRITE"),
            role(*REVIEW_LANE, "INDEPENDENT_REVIEW"),
        ],
        "concurrency": {
            "read_only_parallel_limit": len(READ_ONLY_LANES),
            "shared_workspace_writer_limit": 1,
            "independent_reviewer_limit": 1,
            "rule": "Read-only lanes may analyse one selected task in parallel; source mutation stays one exact reviewed scope at a time.",
        },
        "assignment": route(value, selected),
        "truth": "Declared topology and routing only; activity remains NOT_OBSERVED until retained execution or handoff evidence proves it.",
    }
