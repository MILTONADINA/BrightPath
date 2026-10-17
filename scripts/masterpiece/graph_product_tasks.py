"""Source-bound Blueprint reconciliation and unapproved product declarations.

This adapter deliberately admits a narrow documentation lane.  It does not
admit generic D1–D5 product implementation, semantic Blueprint approval,
deployment, or sweep work.
"""
from __future__ import annotations

import csv
import copy
import io
import json
import re
from hashlib import sha256
from pathlib import Path

try:
    from scripts.masterpiece import build_blueprint_task_catalog as catalogue
    from scripts.masterpiece.blueprint_reconciliation import ANCHOR_TERMINAL_DISPOSITIONS
except ModuleNotFoundError:
    import build_blueprint_task_catalog as catalogue
    from blueprint_reconciliation import ANCHOR_TERMINAL_DISPOSITIONS


CATALOG_PATH = catalogue.CATALOG_PATH
PACKAGE = catalogue.PACKAGE
WORK_KIND = "BLUEPRINT_RECONCILIATION"
TASK_FIELDS = {
    "id", "title", "package", "requires", "authority", "priority", "source",
    "candidate_ids", "requirement_ids", "acceptance_ids", "write_paths", "trace",
    "review_allocation",
}
SOURCE_FIELDS = {"blueprint", "manifest", "register", "product_spec"}
SOURCE_PATHS = {
    "blueprint": catalogue.BLUEPRINT_PATH,
    "manifest": catalogue.MANIFEST_PATH,
    "register": catalogue.REGISTER_PATH,
    "product_spec": catalogue.PRODUCT_SPEC_PATH,
}
TRACE_FIELDS = {"outcome", "acceptance", "decision", "verification", "signal", "recovery"}
CASE_GROUPS = (
    ("test_graph_product_tasks.BlueprintTaskCatalogTests.test_generated_catalog_is_current_and_exhaustive",
     'test_engineering_graph.TaskDeclarationTests.test_product_core_dependencies_preserve_global_and_full_setup_gates',
     'test_graph_product_declarations.CorePrerequisiteDeclarationTests.test_explicit_core_route_preserves_complete_legacy_and_real_node_checks',
     'test_graph_product_declarations.CorePrerequisiteDeclarationTests.test_core_route_cannot_omit_task_specific_boundary_dependencies_or_scope',
     'test_graph_product_declarations.ProductDeclarationTests.test_extensionless_material_inputs_are_bound_read_only',
     'test_graph_product_declarations.ProductDeclarationTests.test_extensionless_material_inputs_refuse_unsafe_or_write_use',
     "test_graph_completion.ReadOnlyChapterTests.test_existing_chapter_needs_no_fabricated_mutation_but_other_tasks_do"),
    ("test_graph_product_tasks.BlueprintTaskCatalogTests.test_projection_binds_every_candidate_requirement_and_acceptance",
     "test_graph_completion.ReadOnlyChapterTests.test_chapter_subject_rejects_reallocation_changed_trace_and_nonterminal_source"),
    ("test_graph_product_tasks.BlueprintTaskCatalogTests.test_only_documentation_reconciliation_tasks_are_dispatchable",
     "test_graph_completion.ReadOnlyChapterTests.test_open_or_rejected_history_cannot_be_treated_as_untouched_chapter"),
    ("test_graph_product_tasks.BlueprintTaskCatalogTests.test_nonterminal_or_untraced_candidate_refuses_task_completion",
     "test_graph_completion.ReadOnlyChapterTests.test_typed_public_completion_and_invalid_history_never_grant_semantic_authority"),
)


def _fail(error, message):
    raise error(message)


def _csv_rows(raw: bytes, error):
    try:
        rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8"))))
    except (UnicodeDecodeError, csv.Error) as failure:
        _fail(error, f"invalid requirement register: {failure}")
    if not rows or any(not row.get("requirement_id") for row in rows):
        _fail(error, "requirement register has no stable requirement identifiers")
    return rows


def _expected(root: Path, error) -> bytes:
    try:
        return catalogue.catalogue_bytes(root)
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as failure:
        _fail(error, f"cannot derive Blueprint reconciliation catalogue: {failure}")


def load(root, read_source, error):
    """Return a verified generated catalogue; no hand-authored task bytes pass."""
    root = Path(root).resolve()
    raw, _ = read_source(root, CATALOG_PATH)
    expected = _expected(root, error)
    if raw != expected:
        _fail(error, "Blueprint reconciliation task catalogue is stale or hand-edited")
    try:
        value = json.loads(raw)
    except (UnicodeDecodeError, json.JSONDecodeError) as failure:
        _fail(error, f"Blueprint reconciliation task catalogue is invalid JSON: {failure}")
    if set(value) != {"schema_version", "kind", "source", "tasks"}:
        _fail(error, "Blueprint reconciliation task catalogue has unexpected fields")
    if value["schema_version"] != 1 or value["kind"] != catalogue.KIND:
        _fail(error, "unsupported Blueprint reconciliation task catalogue")
    if not isinstance(value["source"], dict) or set(value["source"]) != SOURCE_FIELDS:
        _fail(error, "Blueprint reconciliation catalogue source binding is incomplete")
    for key, relative in SOURCE_PATHS.items():
        binding = value["source"][key]
        if not isinstance(binding, dict) or binding.get("path") != relative or not isinstance(binding.get("sha256"), str):
            _fail(error, f"invalid {key} source binding")
        source, sha = read_source(root, relative)
        if binding["sha256"] != sha:
            _fail(error, f"stale {key} source binding")
        if key == "manifest" and not isinstance(binding.get("manifest_id"), str):
            _fail(error, "manifest source binding lacks manifest id")
        if key != "manifest" and set(binding) != {"path", "sha256"}:
            _fail(error, f"invalid {key} source binding fields")
        if key == "manifest" and set(binding) != {"path", "sha256", "manifest_id"}:
            _fail(error, "invalid manifest source binding fields")
    return value


def _identifiers(value, label, error):
    if not isinstance(value, list) or any(not isinstance(item, str) or not item for item in value):
        _fail(error, f"{label} must be a string array")
    if len(value) != len(set(value)):
        _fail(error, f"{label} has duplicates")
    return value


def validate(catalogue_value, manifest, register_raw, root, read_source, error):
    """Validate the cross-source task allocation, never its semantic outcome."""
    tasks = catalogue_value.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        _fail(error, "Blueprint reconciliation task catalogue has no tasks")
    packages = {PACKAGE}
    candidates = [item["id"] for item in manifest.get("candidates", [])]
    rows = _csv_rows(register_raw, error)
    requirements = [row["requirement_id"] for row in rows]
    acceptances = sorted({item for row in rows for item in row.get("acceptance_ids", "").split("|") if item})
    seen = {"task": [], "candidate": [], "requirement": [], "acceptance": []}
    task_ids = set()
    for index, task in enumerate(tasks, start=1):
        if not isinstance(task, dict) or set(task) != TASK_FIELDS:
            _fail(error, "Blueprint reconciliation task fields are not exact")
        identifier = task["id"]
        if identifier != f"BP-RECON-{index:03d}" or identifier in task_ids:
            _fail(error, "Blueprint reconciliation task IDs are not stable and ordered")
        task_ids.add(identifier)
        seen["task"].append(identifier)
        if (task["package"] not in packages or task["requires"] != list(catalogue.CORE_PREREQUISITES)
                or task["authority"] != "engineering" or type(task["priority"]) is not int):
            _fail(error, "Blueprint reconciliation task escaped its narrow graph authority")
        source = task["source"]
        if not isinstance(source, dict) or set(source) != {"segment_id", "chapter_index", "chapter_heading", "sha256"}:
            _fail(error, "Blueprint reconciliation task source segment is malformed")
        if not isinstance(task["title"], str) or not task["title"].strip() or not isinstance(task["review_allocation"], str):
            _fail(error, "Blueprint reconciliation task title/allocation is malformed")
        if "not a semantic disposition" not in task["review_allocation"]:
            _fail(error, "Blueprint reconciliation allocation misstates approval authority")
        if task["write_paths"] != list(catalogue.DOCUMENTATION_WRITE_PATHS):
            _fail(error, "Blueprint reconciliation task has an unsafe or broadened write path")
        trace = task["trace"]
        if not isinstance(trace, dict) or set(trace) != TRACE_FIELDS:
            _fail(error, "Blueprint reconciliation task trace is incomplete")
        for reference in trace.values():
            if not isinstance(reference, dict) or set(reference) != {"path", "anchor"}:
                _fail(error, "Blueprint reconciliation task trace reference is malformed")
            raw, _ = read_source(root, reference["path"])
            if not isinstance(reference["anchor"], str) or reference["anchor"] not in raw.decode("utf-8"):
                _fail(error, "Blueprint reconciliation task trace anchor is stale")
        for kind, field in (("candidate", "candidate_ids"), ("requirement", "requirement_ids"), ("acceptance", "acceptance_ids")):
            seen[kind].extend(_identifiers(task[field], f"task {identifier} {field}", error))
    expected = {"candidate": candidates, "requirement": requirements, "acceptance": acceptances}
    for kind, identifiers in expected.items():
        if sorted(seen[kind]) != sorted(identifiers):
            _fail(error, f"Blueprint reconciliation tasks do not cover every {kind} exactly once")
    if len(seen["task"]) != len(tasks):
        _fail(error, "Blueprint reconciliation task coverage is inconsistent")
    return tasks


def project(root, manifest, register_raw, packages, add, link, read_source, error):
    """Project deterministic documentation tasks and typed trace edges into the graph."""
    package = next((item for item in packages if item.get("id") == PACKAGE), None)
    if package is None or package.get("authority") != "engineering":
        _fail(error, "Blueprint reconciliation package is absent or has wrong authority")
    value = load(root, read_source, error)
    tasks = validate(value, manifest, register_raw, root, read_source, error)
    for task in tasks:
        payload = {**task, "work_kind": WORK_KIND}
        add(task["id"], "task", payload, priority=task["priority"], authority="engineering",
            gaps=["reviewed candidate disposition and complete requirement trace", "validated documentation-only completion evidence"])
        link(PACKAGE, task["id"])
        for prerequisite in task["requires"]:
            link(task["id"], prerequisite)
        link(task["id"], "source:reconciliation_catalog", "derived_from")
        link(task["id"], "source:manifest", "derived_from")
        link(task["id"], "source:register", "derived_from")
        link(task["id"], "source:product", "derived_from")
        for candidate in task["candidate_ids"]:
            link(task["id"], candidate, "derived_from")
        for requirement in task["requirement_ids"]:
            link(task["id"], requirement, "derived_from")
        for acceptance in task["acceptance_ids"]:
            link(task["id"], acceptance, "derived_from")
    return tasks


def is_reconciliation_task(node) -> bool:
    payload = node.get("payload") if isinstance(node, dict) else None
    return bool(
        isinstance(payload, dict)
        and isinstance(node.get("id"), str)
        and re.fullmatch(r"BP-RECON-[0-9]{3}", node["id"])
        and payload.get("id") == node["id"]
        and set(payload) == TASK_FIELDS | {"work_kind"}
        and node.get("kind") == "task"
        and node.get("authority") == "engineering"
        and payload.get("work_kind") == WORK_KIND
        and payload.get("package") == PACKAGE
        and payload.get("write_paths") == list(catalogue.DOCUMENTATION_WRITE_PATHS)
    )


def task_cases(task, error):
    if not isinstance(task, str) or not task.startswith("BP-RECON-"):
        _fail(error, "unregistered Blueprint reconciliation completion target")
    return [list(group) for group in CASE_GROUPS]


def completion_ready(nodes, task, error):
    """A local graph receipt cannot call an unresolved chapter reconciled."""
    node = nodes.get(task, {})
    if not is_reconciliation_task(node):
        _fail(error, "completion target is not a Blueprint reconciliation task")
    payload = node["payload"]
    for candidate_id in payload["candidate_ids"]:
        candidate = nodes.get(candidate_id, {}).get("payload")
        if not isinstance(candidate, dict) or candidate.get("disposition") not in ANCHOR_TERMINAL_DISPOSITIONS:
            _fail(error, f"Blueprint candidate remains nonterminal: {candidate_id}")
        if not candidate.get("requirement") or not candidate.get("acceptance_criteria"):
            _fail(error, f"Blueprint candidate lacks requirement/acceptance trace: {candidate_id}")
    for requirement_id in payload["requirement_ids"]:
        requirement = nodes.get(requirement_id, {}).get("payload")
        if not isinstance(requirement, dict) or requirement.get("disposition") == "PENDING_OWNER_DECISION":
            _fail(error, f"requirement remains pending disposition: {requirement_id}")
    return True


def documentation_path(path) -> bool:
    return isinstance(path, str) and path in catalogue.DOCUMENTATION_WRITE_PATHS


# Product declarations are review input; the existing BP lane above is separate.
import importlib

_DECLARATIONS_MODULE = ("scripts.masterpiece.graph_product_declarations"
                        if __package__ else "graph_product_declarations")
try:
    declarations = importlib.import_module(_DECLARATIONS_MODULE)
except ModuleNotFoundError as failure:
    if failure.name != _DECLARATIONS_MODULE:
        raise  # A missing transitive dependency is not an absent provider.
    declarations = None


def require_declarations(error):
    # Inverse publication may remove the helper before restoring this importer.
    # Only bootstrap import survives; product behavior never degrades to absence.
    if declarations is None:
        _fail(error, "product declaration implementation is incomplete")

DEVELOPMENT_PATH = "docs/product/PRODUCT_DEVELOPMENT_TASKS.json"
BOUNDARIES_PATH = "docs/product/PRODUCT_TASK_BOUNDARIES.json"
DEVELOPMENT_KIND = "PRODUCT_DEVELOPMENT_DECLARATION"
BOUNDARY_FIELDS = {"package", "authority", "requirement_ids", "input_paths", "write_paths", "source", "requires"}


def _optional_source(root, relative, read_source, error):
    require_declarations(error)
    declarations.path(relative, root, read_only=True)
    if not (root / relative).exists():
        return None, None
    return read_source(root, relative)


def load_boundaries(value, error):
    """Closed source-pinned envelopes. No field can confer semantic approval."""
    require_declarations(error)
    try:
        value = declarations.expand_catalogue(value)
    except ValueError as failure:
        _fail(error, str(failure))
    if (not isinstance(value, dict) or set(value) != {"schema_version", "kind", "boundaries"}
            or type(value["schema_version"]) is not int or value["schema_version"] != 1
            or value["kind"] != "PRODUCT_TASK_BOUNDARIES"
            or not isinstance(value["boundaries"], list) or not value["boundaries"]):
        _fail(error, "closed nonempty product boundary catalogue required")
    result = []
    for entry in value["boundaries"]:
        if not isinstance(entry, dict) or set(entry) != BOUNDARY_FIELDS:
            _fail(error, "closed product boundary fields required; approval is not data")
        for field in ("requirement_ids", "input_paths", "write_paths", "requires"):
            declarations.strings(entry[field], field)
        if not declarations.mandatory_prerequisites(entry, boundary=True) <= set(entry["requires"]):
            _fail(error, "boundary requires declared core or complete legacy prerequisites")
        source = entry["source"]
        if not isinstance(source, dict) or set(source) != {"path", "sha256", "anchor"}:
            _fail(error, "source-bound boundary reference required")
        result.append(declarations.PackageBoundary(
            entry["package"], entry["authority"], tuple(entry["requirement_ids"]),
            tuple(entry["input_paths"]), tuple(entry["write_paths"]),
            declarations.SourceRef(**source), tuple(entry["requires"])))
    return tuple(result)


def project_development(root, value, read_source, strict_json, validate_graph, error):
    """Extend the primary graph from canonical files; return all reread bindings."""
    root = Path(root).resolve()
    nodes, prerequisites, _ = validate_graph(value)
    retained = {}
    parsed = {}
    for relative in (DEVELOPMENT_PATH, BOUNDARIES_PATH):
        raw, sha = _optional_source(root, relative, read_source, error)
        retained[relative] = sha
        parsed[relative] = strict_json(raw) if raw is not None else None
        if raw is not None and not isinstance(parsed[relative], dict):
            _fail(error, "present product catalogue requires an object; null is not absence")
    boundaries = load_boundaries(parsed[BOUNDARIES_PATH], error) if parsed[BOUNDARIES_PATH] is not None else None
    missing = [path for path, sha in retained.items() if sha is None]
    tasks, review = [], None
    if not missing:
        review = declarations.validate_catalogue(parsed[DEVELOPMENT_PATH], root=root,
            nodes=nodes, prerequisites=prerequisites, boundaries=boundaries)
        tasks = strict_json(review.canonical_json)["tasks"]
        retained.update(review.source_bindings)
    else:
        retained.update(declarations.unpaired_sources(parsed[DEVELOPMENT_PATH], boundaries,
                            root=root, nodes=nodes, prerequisites=prerequisites))
    def link(source, target, relation="requires"):
        value["edges"].append({"from": source, "to": target, "type": relation})
    for relative, sha in sorted(retained.items()):
        value["nodes"].append({"id": "product-source:" + relative, "kind": "artifact",
            "authority": "engineering", "priority": 50, "gaps": [],
            "payload": {"path": relative, "sha256": sha, "present": sha is not None}})
    # One content-addressed source group retains the exact conservative closure.
    # Tasks keep phase-local AC ownership; this artifact grants no completion.
    group_id = "product-source:__shared_declaration_context__"
    group = {"kind": "PRODUCT_DECLARATION_SOURCE_GROUP_V1", "schema_version": 1,
             "catalogue_sha256": review.declaration_sha256 if review else None,
             "context_sha256": review.context_sha256 if review else None,
             "source_bindings": dict(sorted(retained.items())),
             "base_artifact_ids": sorted(key for key, node in nodes.items() if node["kind"] == "artifact")}
    group_sha = sha256(json.dumps(group, sort_keys=True, separators=(",", ":"),
                                  ensure_ascii=False, allow_nan=False).encode()).hexdigest()
    value["nodes"].append({"id": group_id, "kind": "artifact", "authority": "engineering",
                           "priority": 50, "gaps": [], "payload": group})
    for relative in sorted(retained):
        link(group_id, "product-source:" + relative, "derived_from")
    for key in group["base_artifact_ids"]:
        link(group_id, key, "derived_from")
    for package in sorted(declarations.PACKAGES & nodes.keys()):
        link(package, group_id, "derived_from")
        if missing:
            nodes[package]["gaps"].extend("product decomposition gap: missing " + path for path in missing)
    for task in tasks:
        payload = {**task, "declaration_binding": {
            "catalogue_sha256": review.declaration_sha256,
            "context_sha256": review.context_sha256,
            "source_group_id": group_id, "source_group_sha256": group_sha}}
        value["nodes"].append({"id": task["id"], "kind": "task", "authority": "engineering",
            "priority": nodes[task["package"]]["priority"], "gaps": list(review.gaps), "payload": payload})
        link(task["package"], task["id"])
        for required in task["requires"]:
            link(task["id"], required)
        for requirement in task["requirement_ids"]:
            link(task["id"], requirement, "implements")
        for acceptance in sorted({entry["acceptance_id"] for entry in task["ac_map"]}):
            link(task["id"], acceptance, "derived_from")
        link(task["id"], group_id, "derived_from")
    validate_graph(value)
    recheck_development(root, retained, read_source, error)
    return retained


def recheck_development(root, retained, read_source, error):
    for relative, expected in retained.items():
        if _optional_source(root, relative, read_source, error)[1] != expected:
            _fail(error, "product source changed during graph construction: " + relative)


def is_development_task(node):
    require_declarations(ValueError)
    payload = node.get("payload") if isinstance(node, dict) else None
    return bool(isinstance(payload, dict) and "declaration_binding" in payload and declarations.task_fields({key: item for key, item in payload.items() if key != "declaration_binding"})
        and isinstance(node.get("id"), str) and re.fullmatch(r"PRODUCT-[A-Z0-9]+(?:-[A-Z0-9]+)*", node["id"])
        and payload.get("id") == node["id"] and node.get("kind") == "task"
        and node.get("authority") == payload.get("authority") == "engineering"
        and payload.get("work_kind") == DEVELOPMENT_KIND and payload.get("package") in declarations.PACKAGES)


def is_setup_task(node):
    try:
        from scripts.masterpiece.graph_tasks import SETUP_TASKS, FIELDS
    except ModuleNotFoundError:
        from graph_tasks import SETUP_TASKS, FIELDS
    payload = node.get("payload") if isinstance(node, dict) else None
    return bool(isinstance(payload, dict) and set(payload) == FIELDS
        and node.get("id") in SETUP_TASKS and payload.get("id") == node["id"]
        and node.get("kind") == "task" and node.get("authority") == payload.get("authority") == "engineering"
        and payload.get("package") == "GRAPH-SETUP")


def development_sources(root, value, read_source, strict_json, validate_graph, error):
    """Rederive canonical declaration inputs; never trust payload path claims.

    Remove only this projector's contribution, preserving the original package
    prerequisites and priorities. Reproject against current canonical bytes so
    stale task payloads or forged source lists cannot narrow runtime closure.
    """
    require_declarations(error)
    base = copy.deepcopy(value)
    contributed = {node["id"] for node in base["nodes"]
                   if node["id"].startswith(("product-source:", "PRODUCT-"))}
    base["nodes"] = [node for node in base["nodes"] if node["id"] not in contributed]
    base["edges"] = [edge for edge in base["edges"]
                     if edge["from"] not in contributed and edge["to"] not in contributed]
    for node in base["nodes"]:
        if node["id"] in declarations.PACKAGES:
            node["gaps"] = [gap for gap in node["gaps"] if not gap.startswith("product decomposition gap:")]
    retained = project_development(root, base, read_source, strict_json, validate_graph, error)
    # A graph without a product contribution is permissible only while both
    # canonical catalogues are absent. It still binds their exact absence.
    if contributed:
        old = {node["id"]: node for node in value["nodes"] if node["id"] in contributed}
        new = {node["id"]: node for node in base["nodes"]
               if node["id"].startswith(("product-source:", "PRODUCT-"))}
        old_edges = [edge for edge in value["edges"]
                     if edge["from"] in contributed or edge["to"] in contributed]
        new_ids = set(new)
        new_edges = [edge for edge in base["edges"] if edge["from"] in new_ids or edge["to"] in new_ids]
        ordered = lambda edges: sorted(edges, key=lambda edge: (edge["from"], edge["type"], edge["to"]))
        if old != new or ordered(old_edges) != ordered(new_edges):
            _fail(error, "product declaration projection is stale or substituted")
    elif any(retained[path] is not None for path in (DEVELOPMENT_PATH, BOUNDARIES_PATH)):
        _fail(error, "canonical product declaration projection is missing")
    return retained
