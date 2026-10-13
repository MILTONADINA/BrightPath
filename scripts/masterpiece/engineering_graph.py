"""Primary dependency graph entry point. Local execution never qualifies sweeps."""
from __future__ import annotations

import argparse
from collections import OrderedDict
from contextlib import contextmanager
from contextvars import ContextVar
import csv
import hashlib
import heapq
import io
import json
from pathlib import Path
import sys

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

try:
    from scripts.masterpiece.blueprint_reconciliation import validate_manifest_data
    from scripts.masterpiece.graph_tasks import project as project_tasks
    from scripts.masterpiece.graph_product_tasks import project as project_reconciliation_tasks
    from scripts.masterpiece import graph_product_tasks as product_tasks
except ModuleNotFoundError:
    from blueprint_reconciliation import validate_manifest_data
    from graph_tasks import project as project_tasks
    from graph_product_tasks import project as project_reconciliation_tasks
    import graph_product_tasks as product_tasks

ROOT = Path(__file__).resolve().parents[2]
RELATIONS = {"requires", "derived_from", "implements", "verifies", "observes", "recovers"}
KINDS = {"artifact", "candidate", "requirement", "acceptance", "task", "gate"}
EXECUTION_MODES = {"PLANNING_ONLY", "REVIEWED_SCOPED_EXECUTION"}
TRACE_FIELDS = ("requirement", "acceptance_criteria", "architecture_decisions",
                "implementation_boundaries", "independent_evidence", "production_signals", "recovery_controls")


class GraphError(ValueError):
    pass


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"),
                                     ensure_ascii=False, allow_nan=False).encode()).hexdigest()


_JSON_SUCCESSES = ContextVar('graph_json_successes', default=None)
_HISTORY_REUSE = ContextVar('graph_history_reuse', default=None)
_JSON_CACHE_ENTRIES = 4096


@contextmanager
def json_parse_reuse():
    """Reuse strict syntax validation by content identity within one invocation.

    Every parse still yields a fresh tree. Historical structural reuse has
    a separate bounded cache whose callers must fingerprint all current raw
    inputs afresh. Neither cache retains current approval or survives this call.
    """
    if _JSON_SUCCESSES.get() is not None:
        yield
        return
    token = _JSON_SUCCESSES.set(OrderedDict())
    history_token = _HISTORY_REUSE.set({})
    try:
        yield
    finally:
        _HISTORY_REUSE.reset(history_token)
        _JSON_SUCCESSES.reset(token)


def strict_json(raw):
    cache = _JSON_SUCCESSES.get()
    eligible = cache is not None and type(raw) in (str, bytes)
    if eligible:
        encoded = raw.encode('utf-8', errors='surrogatepass') if type(raw) is str else raw
        key = (type(raw), len(encoded), hashlib.sha256(encoded).digest())
        if key in cache:
            cache.move_to_end(key)
            return json.loads(raw)
    def pairs(items):
        result = dict(items)
        if len(result) != len(items):
            seen = set()
            for key, _ in items:
                if key in seen:
                    raise GraphError(f"duplicate JSON key: {key}")
                seen.add(key)
        return result
    def invalid(value):
        raise GraphError(f"nonfinite JSON value: {value}")
    value = json.loads(raw, object_pairs_hook=pairs, parse_constant=invalid)
    if eligible:
        # Keep only fixed-size successful syntax identities. SHA-256 is the
        # existing graph content-identity boundary; no payload or tree persists.
        if len(cache) >= _JSON_CACHE_ENTRIES:
            cache.popitem(last=False)
        cache[key] = None
    return value


def validate(graph):
    if not isinstance(graph, dict):
        raise GraphError("graph must be an object")
    if graph.get("schema_version") != 1 or graph.get("execution") not in EXECUTION_MODES:
        raise GraphError("unsupported graph contract")
    nodes = graph.get("nodes")
    edges = graph.get("edges")
    if not isinstance(nodes, list) or not nodes or not isinstance(edges, list):
        raise GraphError("nonempty nodes and explicit edges required")
    by_id = {}
    for node in nodes:
        if not isinstance(node, dict) or not isinstance(node.get("id"), str) or not node["id"]:
            raise GraphError("invalid node")
        if node["id"] in by_id:
            raise GraphError(f"duplicate node: {node['id']}")
        if node.get("kind") not in KINDS or node.get("authority") not in {"engineering", "owner"}:
            raise GraphError("invalid node kind/authority")
        if type(node.get("priority")) is not int or not isinstance(node.get("gaps"), list):
            raise GraphError("invalid node priority/gaps")
        if "status" in node or "done" in node:
            raise GraphError("self-declared completion is not evidence")
        by_id[node["id"]] = node
    seen = set()
    prerequisites = {key: set() for key in by_id}
    consumers = {key: set() for key in by_id}
    for edge in edges:
        if not isinstance(edge, dict) or set(edge) != {"from", "to", "type"}:
            raise GraphError("invalid edge")
        source, target, relation = edge["from"], edge["to"], edge["type"]
        if source not in by_id or target not in by_id or relation not in RELATIONS:
            raise GraphError("dangling or untyped edge")
        identity = (source, target, relation)
        if identity in seen:
            raise GraphError("duplicate edge")
        seen.add(identity)
        if relation == "requires":
            prerequisites[source].add(target)
            consumers[target].add(source)
    degree = {key: len(value) for key, value in prerequisites.items()}
    queue = [key for key, value in degree.items() if value == 0]
    heapq.heapify(queue)
    ordered = []
    while queue:
        key = heapq.heappop(queue)
        ordered.append(key)
        for consumer in sorted(consumers[key]):
            degree[consumer] -= 1
            if degree[consumer] == 0:
                heapq.heappush(queue, consumer)
    if len(ordered) != len(by_id):
        raise GraphError("scheduling dependency cycle")
    return by_id, prerequisites, ordered


def completed_packages(graph, available):
    """Derive only packages with declared children; empty D-packages stay open.

    A package is a scheduling summary, never a mutable completion flag. It is
    available only when every declared child/prerequisite is already evidenced.
    This intentionally cannot make an undecomposed product package such as D2
    look complete merely because it has no prerequisites.
    """
    nodes, prerequisites, _ = validate(graph)
    result = set(available)
    while True:
        additions = []
        for key, node in nodes.items():
            payload = node.get("payload", {})
            if key in result or node["kind"] != "task" or "write_paths" in payload:
                continue
            children = [item for item in prerequisites[key]
                        if nodes[item].get("payload", {}).get("package") == key]
            if children and prerequisites[key] <= result:
                additions.append(key)
        if not additions:
            return result
        result.update(additions)


def fingerprints(graph):
    by_id, _, _ = validate(graph)
    outgoing = {key: [] for key in by_id}
    for edge in graph["edges"]:
        outgoing[edge["from"]].append(edge)
    return {key: digest({"node": node, "edges": sorted(outgoing[key], key=lambda e: (e["type"], e["to"]))})
            for key, node in by_id.items()}


def impact(previous, current):
    before, after = fingerprints(previous), fingerprints(current)
    changed = {key for key in before.keys() | after.keys() if before.get(key) != after.get(key)}
    consumers = {}
    # Keep OLD edges too: deleting a relationship must not hide its prior impact.
    for graph in (previous, current):
        for edge in graph["edges"]:
            consumers.setdefault(edge["to"], set()).add(edge["from"])
    affected, pending = set(changed), list(changed)
    while pending:
        for node in consumers.get(pending.pop(), ()):
            if node not in affected:
                affected.add(node)
                pending.append(node)
    return {"changed": sorted(changed), "invalidated": sorted(affected),
            "removed": sorted(before.keys() - after.keys())}


def read_source(root, relative):
    if Path(relative).is_absolute() or ".." in Path(relative).parts:
        raise GraphError("source path must be repository-relative")
    path = root / relative
    components = [root.joinpath(*Path(relative).parts[:index]) for index in range(1, len(Path(relative).parts) + 1)]
    if any(part.is_symlink() for part in components) or not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
        raise GraphError(f"missing or unsafe source: {relative}")
    raw = path.read_bytes()
    return raw, hashlib.sha256(raw).hexdigest()


def parent_ids(value):
    """The register encodes multiple parents with pipes, never a composite ID."""
    if not value:
        return []
    parents = [part.strip() for part in value.split("|")]
    if not all(parents) or len(parents) != len(set(parents)):
        raise GraphError("empty or duplicate requirement parent")
    return parents


def build(root=ROOT):
    root = Path(root).resolve()
    # Publication can install this caller before its provider. Keep imports and
    # historical recovery usable, but never construct a reduced ordinary graph.
    if any(not callable(getattr(product_tasks, name, None)) for name in
           ("project_development", "development_sources", "recheck_development")):
        raise GraphError("product declaration implementation is incomplete")
    nodes, edges = [], []
    def add(key, kind, payload, *, priority=50, authority="engineering", gaps=None):
        nodes.append({"id": key, "kind": kind, "authority": authority, "priority": priority,
                      "payload": payload, "gaps": gaps or []})
    def link(source, target, relation="requires"):
        edges.append({"from": source, "to": target, "type": relation})
    paths = {
        "blueprint": "BLUEPRINT.md",
        "manifest": "docs/architecture/BLUEPRINT_RECONCILIATION.json",
        "ledger": "docs/architecture/BLUEPRINT_RECONCILIATION.md",
        "register": "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv",
        "product": "docs/product/PRODUCT_SPEC.md",
        "plan": "docs/product/DELIVERY_PLAN.md",
        "workflow": "docs/architecture/MASTERPIECE_WORKFLOW.md",
        "contract": "scripts/masterpiece/engineering-graph.json",
        "invariants": "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md",
        "graph_policy": "docs/architecture/ENGINEERING_GRAPH.md",
        "planner": "scripts/masterpiece/engineering_graph.py",
        "runtime": "scripts/masterpiece/engineering_graph_runtime.py",
        "execution": "scripts/masterpiece/graph_execution.py",
        "worker": "scripts/masterpiece/graph_check_worker.py",
        "authorities": "scripts/masterpiece/graph_authorities.py",
        "review_reference": "scripts/masterpiece/graph_review_reference.py",
        "controller": "scripts/masterpiece/graph_controller.py",
        "handoffs": "scripts/masterpiece/graph_handoffs.py",
        "tasks": "scripts/masterpiece/graph_tasks.py",
        "bootstrap": "scripts/masterpiece/graph_bootstrap.py",
        "admission": "scripts/masterpiece/graph_admission.py",
        "workspace": "scripts/masterpiece/graph_workspace.py",
        "scopes": "scripts/masterpiece/graph_scopes.py",
        "scope_policy": "scripts/masterpiece/graph_scope_policy.py",
        "repairs": "scripts/masterpiece/graph_repairs.py",
        "completion": "scripts/masterpiece/graph_completion.py",
        "canonical_control": "scripts/masterpiece/control_plane.py",
        "canonical_blueprint": "scripts/masterpiece/blueprint_reconciliation.py",
        "canonical_review": "scripts/masterpiece/blueprint_review.py",
        "canonical_corpus": "scripts/masterpiece/corpus_contract.py",
        "reconciliation_catalog": "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json",
        "reconciliation_generator": "scripts/masterpiece/build_blueprint_task_catalog.py",
        "reconciliation_tasks": "scripts/masterpiece/graph_product_tasks.py",
        "product_declarations": "scripts/masterpiece/graph_product_declarations.py",
        "agent_topology": "scripts/masterpiece/graph_agent_topology.py",
    }
    sources = {}
    for name, path in paths.items():
        raw, sha = read_source(root, path)
        sources[name] = raw
        add(f"source:{name}", "artifact", {"path": path, "sha256": sha})
    manifest = strict_json(sources["manifest"])
    if manifest.get("source", {}).get("sha256") != hashlib.sha256(sources["blueprint"]).hexdigest():
        raise GraphError("Blueprint manifest is stale")
    validate_manifest_data(manifest, sources["blueprint"], mode="structure", root=root,
                           ledger_payload=sources["ledger"])
    candidates = manifest.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        raise GraphError("missing Blueprint candidates")
    for candidate in candidates:
        key = candidate["id"]
        add(key, "candidate", candidate, priority=100,
            gaps=[field for field in TRACE_FIELDS if not candidate.get(field)] + ["independent disposition validation"])
        link(key, "source:manifest")
        link(key, "source:blueprint", "derived_from")
        link("D1", key, "derived_from")
    reader = csv.DictReader(io.StringIO(sources["register"].decode("utf-8")))
    required = {"requirement_id", "acceptance_ids", "parent_id", "disposition", "profile_id"}
    if not required.issubset(reader.fieldnames or []) or len(reader.fieldnames) != len(set(reader.fieldnames)):
        raise GraphError("invalid requirement register header")
    rows = list(reader)
    if not rows or any(None in row or any(value is None for value in row.values()) for row in rows):
        raise GraphError("empty or malformed requirement register")
    row_ids = {row["requirement_id"] for row in rows}
    acceptance = {}
    for row in rows:
        key = row["requirement_id"]
        gaps = ["reviewed Blueprint-candidate mapping", "validated acceptance evidence", "production signal", "recovery control"]
        parents = parent_ids(row["parent_id"])
        gaps.extend(f"unresolved parent: {parent}" for parent in parents if parent not in row_ids)
        add(key, "requirement", row, priority=95, gaps=gaps)
        link(key, "source:register")
        link(key, "source:product", "derived_from")
        for parent in parents:
            if parent in row_ids:
                link(key, parent, "derived_from")
        link("D1", key, "derived_from")
        for ac in filter(None, row["acceptance_ids"].split("|")):
            acceptance.setdefault(ac, []).append(key)
    for ac, owners in sorted(acceptance.items()):
        add(ac, "acceptance", {"requirement_ids": sorted(owners)}, gaps=["independent test/review evidence"])
        for owner in owners:
            link(ac, owner)
    contract = strict_json(sources["contract"])
    if contract.get("schema_version") != 1 or contract.get("execution") not in EXECUTION_MODES:
        raise GraphError("unsupported graph declaration")
    packages = contract.get("packages")
    if not isinstance(packages, list) or not packages:
        raise GraphError("missing delivery packages")
    for package in packages:
        key = package["id"]
        add(key, "gate" if key in {"BLUEPRINT-SEMANTICS", "CENTRAL", "ZERO", "REPEAT-1", "REPEAT-2", "R1"} else "task",
            package, priority=package["priority"], authority=package["authority"],
            gaps=["reviewed vertical-task decomposition", "validated completion receipt"])
        link(key, "source:contract")
        link(key, "source:plan", "derived_from")
        for prerequisite in package["requires"]:
            link(key, prerequisite)
    for check in contract.get("local_checks", []):
        add(check["id"], "gate", check, priority=check["priority"], authority=check["authority"],
            gaps=["validated local-check receipt; not product or semantic approval"])
        link(check["id"], "source:contract")
        link(check["id"], "source:runtime", "derived_from")
        link(check["id"], "source:worker", "derived_from")
        for prerequisite in check["requires"]:
            link(check["id"], prerequisite)
    task_sources = project_tasks(contract.get("tasks"), packages, root, add, link, read_source, GraphError)
    project_reconciliation_tasks(root, manifest, sources["register"], packages, add, link, read_source, GraphError)
    for node in nodes:
        if node["kind"] != "artifact":
            for authority in ("workflow", "invariants", "graph_policy", "planner", "controller", "review_reference", "handoffs", "tasks", "bootstrap", "admission", "workspace", "scopes", "scope_policy", "repairs", "completion", "execution"):
                link(node["id"], f"source:{authority}", "derived_from")
    for key in ("BLUEPRINT-SEMANTICS", "ZERO", "REPEAT-1", "REPEAT-2"):
        link(key, "source:authorities", "derived_from")
        for name in ("canonical_control", "canonical_blueprint", "canonical_review", "canonical_corpus"):
            link(key, f"source:{name}", "derived_from")
    for name in ("manifest", "ledger", "blueprint"):
        link("BLUEPRINT-SEMANTICS", f"source:{name}")
    graph = {"schema_version": 1, "execution": contract["execution"], "nodes": sorted(nodes, key=lambda n: n["id"]),
             "edges": sorted(edges, key=lambda e: (e["from"], e["type"], e["to"]))}
    product_sources = product_tasks.project_development(root, graph, read_source, strict_json, validate, GraphError)
    graph["nodes"].sort(key=lambda node: node["id"])
    graph["edges"].sort(key=lambda edge: (edge["from"], edge["type"], edge["to"]))
    validate(graph)
    for name, path in paths.items():
        if read_source(root, path)[0] != sources[name]:
            raise GraphError(f"source changed during graph construction: {path}")
    for path, raw in task_sources.items():
        if read_source(root, path)[0] != raw:
            raise GraphError(f"task source changed during graph construction: {path}")
    product_tasks.recheck_development(root, product_sources, read_source, GraphError)
    return graph


def status(graph):
    by_id, prerequisites, _ = validate(graph)
    # This adapter proves source availability only. No unvalidated PASS admission.
    available = {key for key, node in by_id.items() if node["kind"] == "artifact"}
    frontier, blocked = [], []
    for key, node in by_id.items():
        if key in available:
            continue
        waiting = sorted(prerequisites[key] - available)
        item = {"id": key, "kind": node["kind"], "priority": node["priority"], "gaps": node["gaps"]}
        if node["authority"] == "owner" or waiting:
            blocked.append({**item, "owner_gated": node["authority"] == "owner", "waiting_on": waiting})
        else:
            frontier.append({**item, "action": "review/decompose; not automatic implementation approval"})
    return {"graph_sha256": digest(graph), "execution": graph["execution"], "nodes": len(by_id),
            "edges": len(graph["edges"]), "available_sources": len(available), "verified_deliverables": 0,
            "completion_percentage": None, "critical_path_duration": None,
            "frontier": sorted(frontier, key=lambda n: (-n["priority"], n["id"])),
            "blocked": sorted(blocked, key=lambda n: n["id"]),
            "limitations": ["Only setup and source-bound Blueprint reconciliation documentation tasks are dispatchable; product implementation remains closed pending reviewed vertical declarations", "Missing trace links are open work", "No graph result qualifies a clean sweep"]}


def main(argv=None):
    # Direct CLI execution also imports the canonical module through observers.
    # Open their shared parsing context, rather than an isolated __main__ cache.
    from scripts.masterpiece import engineering_graph as canonical
    with canonical.json_parse_reuse():
        return _main(argv)


def _main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("status", "snapshot", "impact", "authority-status", "init", "run", "next", "execution-status",
                                            "init-handoffs", "assign", "handoff-status", "checkpoint", "release", "rebind",
                                            "bootstrap-prepare", "bootstrap-record", "bootstrap-status", "scope-propose",
                                            "native-task-prepare", "native-task-request", "native-task-start", "native-task-status",
                            "feature-prepare", "feature-record", "feature-status",
                                            "reservation-prepare", "reservation-record", "reservation-status", "reservation-capture", "reservation-release", "reservation-materialize", "reservation-reconcile", "reservation-propose",
                                            "setup-install-prepare", "setup-install-record", "setup-install-status",
                                            "ordered-correction-status", "ordered-correction-reconcile", "ordered-setup-prepare", "ordered-setup-record", "ordered-setup-bind", "ordered-setup-propose", "ordered-setup-request", "ordered-setup-advance", "ordered-setup-finish", "ordered-setup-recover",
                                            "scope-request", "scope-record", "scope-status", "scope-close",
                                            "completion-prepare", "completion-record", "completion-status", "recovery-propose",
                                            "storage-wal", "storage-reconcile", "storage-checkpoint",
                                            "init-executions", "scope-execute", "execution-reconcile", "execution-check", "execution-revalidate", "scope-execution-status",
                                            "generated-propose", "generated-reconcile", "blueprint-capture-prepare", "blueprint-capture-execute", "blueprint-capture-reconcile", "blueprint-capture-import", "blueprint-matrix-handoff", "blueprint-matrix-run", "lifecycle-prepare", "lifecycle-execute", "lifecycle-observe", "lifecycle-recover-produced", "lifecycle-reconcile", "lifecycle-close", "lifecycle-owner-update", "lifecycle-settlement-reference"))
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--previous", type=Path)
    parser.add_argument("--review-round", type=Path)
    parser.add_argument("--evidence-dir", type=Path)
    parser.add_argument("--task")
    parser.add_argument("--operation")
    parser.add_argument("--retry", action="store_true")
    parser.add_argument("--owner")
    parser.add_argument("--expected-graph")
    parser.add_argument("--handoff")
    parser.add_argument("--expected-seq", type=int)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--reason")
    parser.add_argument("--reviewer")
    parser.add_argument("--request-id")
    parser.add_argument("--request-sha")
    parser.add_argument("--review-sha")
    parser.add_argument("--task-start-file", type=Path)
    parser.add_argument("--task-start-sha256")
    parser.add_argument("--dual-evidence", type=Path)
    parser.add_argument("--scope-id")
    parser.add_argument("--execution-id")
    parser.add_argument("--transaction-id")
    parser.add_argument("--failed-attempt")
    parser.add_argument("--reservation-id")
    parser.add_argument("--expected-worker-head")
    parser.add_argument("--workstream", choices=('graph', 'product'))
    parser.add_argument("--workspace", type=Path)
    parser.add_argument("--repair-input", type=Path)
    parser.add_argument("--recovery-input", type=Path)
    args = parser.parse_args(argv)
    try:
        task_start = None
        if (args.task_start_file is None) != (args.task_start_sha256 is None):
            raise GraphError('task-start file and SHA256 must be supplied together')
        if args.task_start_file is not None:
            if args.command not in {'scope-propose', 'generated-propose', 'reservation-materialize'}:
                raise GraphError('task-start reference applies only to native preparation/materialization')
            raw_start = args.task_start_file.read_bytes()
            if hashlib.sha256(raw_start).hexdigest() != args.task_start_sha256:
                raise GraphError('task-start input changed')
            task_start = strict_json(raw_start)
        if args.dual_evidence is not None and args.command != 'native-task-start':
            raise GraphError('dual-evidence applies only to native-task-start')
        if args.failed_attempt is not None and args.command != "ordered-setup-recover":
            raise GraphError("failed-attempt applies only to ordered-setup-recover")
        if ((args.workspace is not None or args.workstream is not None)
                and args.command != 'reservation-prepare'):
            raise GraphError('workspace/workstream apply only to reservation-prepare')
        if args.reservation_id is not None and args.command not in {
                'reservation-record', 'reservation-capture', 'reservation-release', 'reservation-materialize', 'reservation-reconcile', 'reservation-propose'}:
            raise GraphError('reservation-id applies only to reservation operations')
        if args.expected_worker_head is not None and args.command != 'reservation-reconcile':
            raise GraphError('expected-worker-head applies only to reservation-reconcile')
        if args.recovery_input is not None and args.command not in {"scope-request", "recovery-propose"}:
            raise GraphError("recovery-input applies only to recovery-propose/scope-request")
        if args.repair_input is not None and args.recovery_input is not None:
            raise GraphError("repair and inverse recovery cannot be combined")
        if args.repair_input is not None and args.command not in {"scope-propose", "scope-request"}:
            raise GraphError("repair-input applies only to scope-propose/scope-request")
        if args.command in {"init", "run", "next", "execution-status", "init-handoffs", "assign", "handoff-status", "checkpoint", "release", "rebind",
                            "bootstrap-prepare", "bootstrap-record", "bootstrap-status", "scope-propose",
                            "native-task-prepare", "native-task-request", "native-task-start", "native-task-status",
                            "feature-prepare", "feature-record", "feature-status",
                            "reservation-prepare", "reservation-record", "reservation-status", "reservation-capture", "reservation-release", "reservation-materialize", "reservation-reconcile", "reservation-propose",
                            "setup-install-prepare", "setup-install-record", "setup-install-status",
                                            "ordered-correction-status", "ordered-correction-reconcile", "ordered-setup-prepare", "ordered-setup-record", "ordered-setup-bind", "ordered-setup-propose", "ordered-setup-request", "ordered-setup-advance", "ordered-setup-finish", "ordered-setup-recover",
                            "scope-request", "scope-record", "scope-status", "scope-close",
                            "completion-prepare", "completion-record", "completion-status", "recovery-propose",
                            "storage-wal", "storage-reconcile", "storage-checkpoint",
                            "init-executions", "scope-execute", "execution-reconcile", "execution-check", "execution-revalidate", "scope-execution-status",
                            "generated-propose", "generated-reconcile", "blueprint-capture-prepare", "blueprint-capture-execute", "blueprint-capture-reconcile", "blueprint-capture-import", "blueprint-matrix-handoff", "blueprint-matrix-run", "lifecycle-prepare", "lifecycle-execute", "lifecycle-observe", "lifecycle-recover-produced", "lifecycle-reconcile", "lifecycle-close", "lifecycle-owner-update", "lifecycle-settlement-reference"}:
            if args.root.resolve() != ROOT or args.evidence_dir is None:
                raise GraphError("primary execution requires this repository and --evidence-dir")
            if args.command not in {"run", "completion-prepare", "execution-check"} and args.task or args.command not in {"run", "bootstrap-prepare", "feature-prepare", "completion-prepare", "setup-install-prepare", "scope-execute", "execution-check", "generated-propose"} and args.retry:
                raise GraphError("task applies to run/completion-prepare; retry applies to run or review preparation")
            import sys
            sys.path.insert(0, str(ROOT))
            from scripts.masterpiece import engineering_graph_runtime as runtime
            from scripts.masterpiece import graph_handoffs
            from scripts.masterpiece import graph_bootstrap
            from scripts.masterpiece import graph_scopes
            from scripts.masterpiece import graph_completion
            if args.command.startswith('native-task-'):
                from scripts.masterpiece import graph_admission
                if args.command == 'native-task-prepare':
                    if args.input is None:
                        raise GraphError('native-task-prepare requires exact runtime/export --input')
                    result = graph_admission.native_prepare(args.evidence_dir, args.owner, args.reviewer,
                        args.handoff, args.expected_seq, strict_json(args.input.read_bytes()))
                elif args.command == 'native-task-start':
                    if args.input is None and args.dual_evidence is None and args.review_sha is None:
                        result = graph_admission.native_resume(args.evidence_dir, args.owner, args.request_id, args.request_sha)
                    else:
                        if args.input is None or args.review_sha is None:
                            raise GraphError('native-task-start requires its independent review; Laya/Jev --dual-evidence is optional advice')
                        result = graph_admission.native_start(args.evidence_dir, args.owner, args.request_id,
                            args.request_sha, args.review_sha, args.input,
                            None if args.dual_evidence is None else strict_json(args.dual_evidence.read_bytes()))
                elif args.command == 'native-task-request':
                    if args.input is None:
                        raise GraphError('native-task-request requires independent --input review')
                    result = graph_admission.native_consultation_request(args.evidence_dir, args.request_id,
                        args.request_sha, args.review_sha, args.input)
                else:
                    result = graph_admission.native_status(args.evidence_dir, args.request_id, args.request_sha)
            elif args.command in {'reservation-prepare', 'reservation-record', 'reservation-status',
                                'reservation-capture', 'reservation-release', 'reservation-materialize', 'reservation-reconcile', 'reservation-propose'}:
                from scripts.masterpiece import graph_reservations as reservations
                if args.command == 'reservation-prepare':
                    if args.workspace is None or args.workstream is None:
                        raise GraphError('reservation preparation requires --workspace and --workstream')
                    result = reservations.reserve(args.evidence_dir, args.owner, args.reviewer,
                                                  args.workstream, args.workspace, args.expected_graph)
                elif args.command == 'reservation-record':
                    if args.input is None:
                        raise GraphError('reservation recording requires independent review --input')
                    result = reservations.record_review(args.evidence_dir, args.reservation_id,
                                                        args.request_sha, args.review_sha, args.input)
                elif args.command == 'reservation-materialize':
                    from scripts.masterpiece import graph_execution, graph_admission
                    if args.input is None:
                        raise GraphError('reservation materialization requires exact afterimage --input')
                    result = graph_execution.reservation_materialize(args.evidence_dir, args.owner,
                        args.reservation_id, args.request_sha, graph_admission.change_bytes(strict_json(args.input.read_bytes())), task_start=task_start)
                elif args.command == 'reservation-reconcile':
                    from scripts.masterpiece import graph_execution
                    result = graph_execution.reservation_reconcile_unchanged(args.evidence_dir, args.owner,
                        args.reservation_id, args.request_sha, args.expected_worker_head, args.reason)
                elif args.command == 'reservation-propose':
                    from scripts.masterpiece import graph_admission
                    result = graph_admission.prepare_reserved_candidate(args.evidence_dir, args.owner,
                        args.handoff, args.expected_seq, args.reservation_id, args.request_sha)
                elif args.command == 'reservation-capture':
                    result = reservations.capture_candidate(args.evidence_dir, args.owner,
                                                            args.reservation_id, args.request_sha)
                elif args.command == 'reservation-release':
                    result = reservations.release(args.evidence_dir, args.owner, args.reservation_id,
                                                  args.request_sha, args.reason)
                else:
                    result = reservations.observe(args.evidence_dir)
            elif args.command in {'feature-prepare', 'feature-record', 'feature-status'}:
                from scripts.masterpiece import graph_feature_semantics as features
                if args.command == 'feature-prepare':
                    if args.input is None:
                        raise GraphError('feature preparation requires the exact --input subject')
                    result = features.prepare(args.evidence_dir, args.owner, args.reviewer,
                                              strict_json(args.input.read_bytes()), retry=args.retry)
                elif args.command == 'feature-record':
                    if args.input is None:
                        raise GraphError('feature recording requires the independent review --input')
                    result = features.record_review(args.evidence_dir, args.request_id,
                                                    args.request_sha, args.review_sha, args.input)
                else:
                    result = features.observe(args.evidence_dir)
            elif args.command.startswith('ordered-correction-'):
                from scripts.masterpiece import graph_execution as execution
                if args.command == 'ordered-correction-status':
                    result = execution.correction_status(args.evidence_dir)
                else:
                    if args.input is None:
                        raise GraphError('correction reconciliation requires retained independent --input')
                    result = execution.correction_apply(args.evidence_dir, args.request_id, args.request_sha,
                        args.review_sha, args.input, reconcile=True)
            elif args.command.startswith('ordered-setup-'):
                from scripts.masterpiece import graph_execution as execution
                if args.command in {'ordered-setup-prepare', 'ordered-setup-record', 'ordered-setup-request'} and args.input is None:
                    raise GraphError('ordered setup command requires exact --input')
                if args.command == 'ordered-setup-prepare':
                    result = execution.ordered_prepare(args.evidence_dir, args.owner, args.reviewer,
                        args.handoff, args.expected_seq, strict_json(args.input.read_bytes()))
                elif args.command == 'ordered-setup-record':
                    result = execution.ordered_record(args.evidence_dir, args.request_id, args.request_sha,
                        args.review_sha, args.input)
                elif args.command == 'ordered-setup-bind':
                    result = execution.ordered_bind(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq)
                elif args.command == 'ordered-setup-propose':
                    result = execution.ordered_propose(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq)
                elif args.command == 'ordered-setup-request':
                    result = execution.ordered_request(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq, args.reviewer, strict_json(args.input.read_bytes()))
                elif args.command == 'ordered-setup-recover':
                    result = execution.ordered_recover(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq, args.failed_attempt, args.reason)
                elif args.command == 'ordered-setup-advance':
                    result = execution.ordered_advance(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq, args.execution_id)
                else:
                    result = execution.ordered_finish(args.evidence_dir, args.transaction_id, args.owner,
                        args.handoff, args.expected_seq)
            elif args.command in {'setup-install-prepare', 'setup-install-record', 'setup-install-status'}:
                from scripts.masterpiece import graph_execution
                if args.command == 'setup-install-prepare':
                    if args.input is None:
                        raise GraphError('setup-install-prepare requires the five-stage --input manifest')
                    result = graph_execution.prepare_installation(args.evidence_dir, args.owner, args.reviewer,
                                                                 args.handoff, args.expected_seq,
                                                                 strict_json(args.input.read_bytes()), retry=args.retry)
                elif args.command == 'setup-install-record':
                    if args.input is None:
                        raise GraphError('setup-install-record requires independent --input')
                    result = graph_execution.record_installation(args.evidence_dir, args.request_id,
                                                                 args.request_sha, args.review_sha, args.input)
                else:
                    result = graph_execution.installation_observe(args.evidence_dir)
            elif args.command.startswith('lifecycle-'):
                from scripts.masterpiece import graph_lifecycle
                if args.command == 'lifecycle-prepare':
                    if args.input is None:
                        raise GraphError('lifecycle preparation requires the closed exact input object')
                    result = graph_lifecycle.prepare(args.evidence_dir, args.owner, args.operation, strict_json(args.input.read_bytes()))
                elif args.command == 'lifecycle-observe':
                    result = graph_lifecycle.observe(args.evidence_dir)
                elif args.command == 'lifecycle-execute':
                    result = graph_lifecycle.execute(args.evidence_dir, args.owner, args.request_id)
                elif args.command == 'lifecycle-recover-produced':
                    result = graph_lifecycle.recover_produced(args.evidence_dir, args.owner, args.request_id)
                elif args.command == 'lifecycle-reconcile':
                    result = graph_lifecycle.reconcile(args.evidence_dir, args.owner, args.request_id, args.reason)
                elif args.command == 'lifecycle-close':
                    result = graph_lifecycle.close(args.evidence_dir, args.owner, args.request_id)
                elif args.command in {'lifecycle-owner-update', 'lifecycle-settlement-reference'}:
                    if args.input is None:
                        raise GraphError('typed owner update requires exact input')
                    function = graph_lifecycle.record_owner_update if args.command == 'lifecycle-owner-update' else graph_lifecycle.record_settlement_reference
                    result = function(args.evidence_dir, args.owner, args.request_id, args.expected_seq, strict_json(args.input.read_bytes()))
            elif args.command in {'generated-propose', 'generated-reconcile'}:
                from scripts.masterpiece import graph_generated
                if args.command == 'generated-reconcile':
                    result = graph_generated.reconcile(args.evidence_dir, args.request_id)
                else:
                    result = graph_generated.proposal(args.evidence_dir, args.owner, args.handoff, args.expected_seq,
                        strict_json(args.input.read_bytes()) if args.input else None, retry=args.retry, task_start=task_start)
            elif args.command in ('blueprint-capture-prepare', 'blueprint-capture-execute', 'blueprint-capture-reconcile', 'blueprint-capture-import', 'blueprint-matrix-handoff', 'blueprint-matrix-run'):
                from scripts.masterpiece import graph_blueprint_capture
                result = graph_blueprint_capture.dispatch(args)
            elif args.command in {'init-executions', 'scope-execute', 'execution-reconcile', 'execution-check', 'execution-revalidate', 'scope-execution-status'}:
                from scripts.masterpiece import graph_execution
                if args.command == 'init-executions':
                    result = graph_execution.initialize(args.evidence_dir)
                elif args.command == 'scope-execute':
                    result = graph_execution.apply(args.evidence_dir, args.owner, args.handoff, args.expected_seq, args.scope_id, retry=args.retry)
                elif args.command == 'execution-reconcile':
                    result = graph_execution.reconcile(args.evidence_dir, args.owner, args.handoff, args.expected_seq, args.execution_id)
                elif args.command == 'execution-revalidate':
                    result = graph_execution.record_revalidation(args.evidence_dir, args.owner, args.handoff, args.expected_seq,
                        args.execution_id, args.input, args.request_sha, args.review_sha)
                elif args.command == 'execution-check':
                    result = graph_execution.check(args.evidence_dir, args.owner, args.handoff, args.expected_seq, args.execution_id, args.task, retry=args.retry)
                else:
                    result = graph_execution.observe(args.evidence_dir, args.execution_id)
            elif args.command == 'storage-checkpoint':
                try:
                    result = runtime.storage_checkpoint(args.evidence_dir, args.owner, args.handoff, args.expected_seq)
                except runtime.sqlite3.Error as error:
                    raise GraphError('storage checkpoint refused: ' + str(error)) from error
            elif args.command in {'storage-wal', 'storage-reconcile'}:
                # GRAPH-WAL-TRANSITION-V1 execution or explicit V2 completion.
                if (args.execution_id is None) == (args.request_id is None):
                    raise GraphError('storage transition requires exactly one of --execution-id or --request-id')
                try:
                    result = runtime.storage_wal(args.evidence_dir, args.owner, args.handoff,
                                                 args.expected_seq, args.execution_id,
                                                 request_id=args.request_id,
                                                 reconcile=args.command == 'storage-reconcile')
                except runtime.sqlite3.Error as error:
                    raise GraphError('storage SQLite operation refused: ' + str(error)) from error
            elif args.command == "recovery-propose":
                if args.input is None or args.recovery_input is None:
                    raise GraphError("recovery-propose requires original-image --input and --recovery-input")
                from scripts.masterpiece import graph_repairs
                result = graph_repairs.prepare_recovery(args.evidence_dir, args.owner, args.handoff,
                            args.expected_seq, strict_json(args.recovery_input.read_bytes()), strict_json(args.input.read_bytes()))
            elif args.command == "completion-prepare":
                if args.task == 'GRAPH-DETECTOR-COMPAT':
                    if args.input is None:
                        raise GraphError('detector completion requires --input with retained contract and calibration pins')
                    detector_input = strict_json(args.input.read_bytes())
                else:
                    if args.input is not None:
                        raise GraphError('--input is reserved for detector completion preparation')
                    detector_input = None
                result = graph_completion.prepare(args.evidence_dir, args.owner, args.reviewer, args.handoff,
                                                  args.expected_seq, args.task, retry=args.retry,
                                                  detector_input=detector_input)
            elif args.command == "completion-record":
                if args.input is None:
                    raise GraphError("completion-record requires independent --input")
                result = graph_completion.record_review(args.evidence_dir, args.request_id, args.request_sha, args.review_sha, args.input)
            elif args.command == "completion-status":
                result = graph_completion.observe(args.evidence_dir)
            elif args.command == "scope-request":
                if args.input is None:
                    raise GraphError("scope-request requires the original --input proposal")
                result = graph_scopes.create(args.evidence_dir, args.owner, args.handoff, args.expected_seq,
                                             args.reviewer, strict_json(args.input.read_bytes()),
                                             repair=strict_json(args.repair_input.read_bytes()) if args.repair_input else None,
                                             recovery=strict_json(args.recovery_input.read_bytes()) if args.recovery_input else None)
            elif args.command == "scope-record":
                if args.input is None:
                    raise GraphError("scope-record requires an independent --input review")
                result = graph_scopes.record_review(args.evidence_dir, args.request_id, args.request_sha, args.review_sha, args.input)
            elif args.command == "scope-status":
                result = graph_scopes.observe(args.evidence_dir)
            elif args.command == "scope-close":
                result = graph_scopes.close(args.evidence_dir, args.owner, args.handoff, args.expected_seq, args.scope_id, args.reason)
            elif args.command == "scope-propose":
                if args.input is None:
                    raise GraphError("scope-propose requires --input")
                from scripts.masterpiece import graph_admission
                result = graph_admission.prepare(args.evidence_dir, args.owner, args.handoff, args.expected_seq,
                                                 strict_json(args.input.read_bytes()), task_start=task_start,
                                                 repair=strict_json(args.repair_input.read_bytes()) if args.repair_input else None)
            elif args.command == "bootstrap-prepare":
                result = graph_bootstrap.prepare(args.evidence_dir, args.owner, args.reviewer, args.handoff,
                                                 args.expected_seq, retry=args.retry)
            elif args.command == "bootstrap-record":
                if args.input is None:
                    raise GraphError("bootstrap-record requires --input")
                result = graph_bootstrap.record_review(args.evidence_dir, args.request_id, args.request_sha, args.review_sha, args.input)
            elif args.command == "bootstrap-status":
                result = graph_bootstrap.observe(args.evidence_dir)
            elif args.command == "init-handoffs":
                result = graph_handoffs.initialize(args.evidence_dir)
            elif args.command == "assign":
                result = graph_handoffs.assign(args.evidence_dir, args.owner, expected_graph=args.expected_graph, review_round=args.review_round)
            elif args.command == "handoff-status":
                result = graph_handoffs.observe(args.evidence_dir)
            elif args.command == "checkpoint":
                if args.input is None:
                    raise GraphError("checkpoint requires --input")
                result = graph_handoffs.append(args.evidence_dir, args.handoff, args.owner, args.expected_seq,
                                              "CHECKPOINT", strict_json(args.input.read_bytes()))
            elif args.command == "release":
                result = graph_handoffs.append(args.evidence_dir, args.handoff, args.owner, args.expected_seq,
                                              "RELEASED", {"reason": args.reason})
            elif args.command == "rebind":
                result = graph_handoffs.rebind(args.evidence_dir, args.handoff, args.owner, args.expected_seq,
                                              expected_graph=args.expected_graph, reason=args.reason, review_round=args.review_round)
            elif args.command == "next":
                from scripts.masterpiece import graph_controller
                result = graph_controller.next_work(args.evidence_dir, review_round=args.review_round)
            elif args.command == "init":
                result = runtime.initialize(args.evidence_dir)
            elif args.command == "run":
                result = runtime.execute(args.evidence_dir, args.task, retry=args.retry)
            else:
                result = runtime.observe(args.evidence_dir)
            print(json.dumps(result, indent=2, sort_keys=True))
            if args.command == 'scope-execute':
                return 0 if result.get('executions') and all(
                    item.get('state') == 'MATCHES_PROPOSAL' and item.get('graph_error') is None
                    for item in result['executions']) else 1
            if args.command == 'execution-check':
                checked = result.get('check', {})
                return 0 if checked.get('state') == 'PASSED' or checked.get('reused') else 1
            refused = {"FAILED", "STALE", "INDETERMINATE", "NOT_ADMITTED", "REVIEW_REJECTED", "BLOCKED",
                       "SCOPE_REVIEW_REJECTED", "SCOPE_REVALIDATION_REQUIRED", "RECONCILE_PARTIAL_SCOPE", "RECONCILE_GRAPH_SCOPE", "RECONCILE_PARTIAL_RECOVERY", "RECONCILE_UNKNOWN_SCOPE_HISTORY", "RECONCILE_PRESERVED_OUTSIDE_STATE"}
            return 1 if result.get("state") in refused or result.get("action") in refused else 0
        if args.command == "authority-status":
            import sys
            sys.path.insert(0, str(ROOT))
            from scripts.masterpiece import graph_authorities
            result = graph_authorities.status(args.root, review_round=args.review_round)
            print(json.dumps(result, indent=2, sort_keys=True))
            return 0 if not result["blockers"] else 1
        if args.review_round is not None:
            raise GraphError("--review-round applies only to authority-status")
        graph = build(args.root)
        if args.command == "impact":
            if args.previous is None:
                raise GraphError("impact requires --previous")
            result = impact(strict_json(args.previous.read_bytes()), graph)
        else:
            result = status(graph) if args.command == "status" else graph
        print(json.dumps(result, indent=2, sort_keys=True, ensure_ascii=False))
        return 0
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"error": str(error), "execution": "REFUSED"}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
