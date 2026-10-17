"""Prospective product decomposition only. No graph, authority or execution writes.

The caller supplies the canonical validated graph and separately source-bound
package boundaries. Neither those inputs nor this result are approval receipts.
"""
from __future__ import annotations

from dataclasses import dataclass
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
from typing import Literal, TypedDict

if __package__:
    from .graph_tasks import exact_input_path, exact_path, nonempty_list
else:
    from graph_tasks import exact_input_path, exact_path, nonempty_list


class DeclarationError(ValueError):
    pass


@dataclass(frozen=True)
class SourceRef:
    path: str
    sha256: str
    anchor: str


class ReferenceDeclaration(TypedDict):
    path: str
    sha256: str
    anchor: str


class AcceptanceMapping(TypedDict):
    requirement_id: str
    acceptance_id: str
    verification: ReferenceDeclaration


class TraceDeclaration(TypedDict):
    approved_spec: ReferenceDeclaration
    outcome: ReferenceDeclaration
    decision: ReferenceDeclaration
    verification: ReferenceDeclaration
    production_signal: ReferenceDeclaration
    recovery: ReferenceDeclaration


class ProductTaskDeclaration(TypedDict):
    id: str
    title: str
    work_kind: Literal["PRODUCT_DEVELOPMENT_DECLARATION"]
    package: Literal["D1", "D2", "D3", "D4", "D5"]
    authority: Literal["engineering"]
    requires: list[str]
    requirement_ids: list[str]
    ac_map: list[AcceptanceMapping]
    input_paths: list[str]
    write_paths: list[str]
    trace: TraceDeclaration
    verification_recipe: str  # Closed code-owned vocabulary is validated below.


@dataclass(frozen=True)
class PackageBoundary:
    """External decomposition envelope; never accepted from task JSON."""
    package: str
    authority: Literal["engineering"]
    requirement_ids: tuple[str, ...]
    input_paths: tuple[str, ...]
    write_paths: tuple[str, ...]
    source: SourceRef
    requires: tuple[str, ...] = ()


@dataclass(frozen=True)
class ReviewCatalogue:
    """Immutable structure/source receipt, deliberately not a task graph node."""
    canonical_json: bytes
    declaration_sha256: str
    context_sha256: str
    source_bindings: tuple[tuple[str, str | None], ...]
    package_children: tuple[tuple[str, tuple[str, ...]], ...]
    gaps: tuple[str, ...]
    state: Literal["SCHEMA_VALID_REVIEW_ONLY"] = "SCHEMA_VALID_REVIEW_ONLY"


TRACE = {"approved_spec", "outcome", "decision", "verification", "production_signal", "recovery"}
FIELDS = {"id", "title", "work_kind", "package", "authority", "requires",
          "requirement_ids", "ac_map", "input_paths", "write_paths", "trace", "verification_recipe"}
PACKAGES = frozenset({"D1", "D2", "D3", "D4", "D5"})
MANDATORY = frozenset({"GRAPH-SETUP", "BLUEPRINT-SEMANTICS"})
CORE_PREREQUISITES = frozenset({"GRAPH-TOOL-PARITY"})
# Name and source closure only: no argv, shell, environment or caller parameters.
# Recipe suitability for a particular AC remains an independent C review duty.
RECIPE = "CANONICAL-BACKEND-V1"
RECIPE_INPUTS = ("scripts/canonical-backend-verification.mjs", "scripts/ci-local-gates.sh",
                 "docs/audit/VERIFICATION.md")
PRODUCT_ROOTS = ("backend/", "apps/", "packages/", "supabase/migrations/")
SPECIFICATION_PATHS = frozenset({
    "docs/architecture/BLUEPRINT_RECONCILIATION.json",
    "docs/architecture/BLUEPRINT_RECONCILIATION.md",
    "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv", "docs/product/PRODUCT_SPEC.md",
    "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json",
})
# Declaration vocabulary, not an execution registry. Admission must independently
# find and validate an implemented, suitable runner; a name never runs a command.
RECIPE_SOURCES = {
    RECIPE: RECIPE_INPUTS,
    "CANONICAL-SPECIFICATION-V1": (
        "scripts/masterpiece/blueprint_reconciliation.py", "docs/audit/VERIFICATION.md"),
    "CANONICAL-WEB-V1": (
        "scripts/ci-local-gates.sh", "pnpm-lock.yaml", "docs/audit/VERIFICATION.md"),
    "CANONICAL-NATIVE-V1": (
        "apps/flutter/pubspec.yaml", "apps/flutter/pubspec.lock", "docs/audit/VERIFICATION.md"),
    "CANONICAL-MULTISURFACE-V1": (
        *RECIPE_INPUTS, "pnpm-lock.yaml", "apps/flutter/pubspec.yaml", "apps/flutter/pubspec.lock"),
}


def specification_boundary(value):
    """Only D1's finite documentation ceiling can precede semantic approval."""
    return (isinstance(value, dict) and value.get('package') == 'D1'
            and value.get('authority') == 'engineering'
            and isinstance(value.get('write_paths'), (list, tuple))
            and bool(value['write_paths'])
            and all(isinstance(path, str) and path in SPECIFICATION_PATHS for path in value['write_paths']))


def specification_task(value):
    return (specification_boundary(value)
            and value.get('verification_recipe') == 'CANONICAL-SPECIFICATION-V1'
            and value.get('work_kind') == 'PRODUCT_DEVELOPMENT_DECLARATION')


def mandatory_prerequisites(value, *, boundary=False):
    # Explicit prospective declarations use the current core capability closure.
    # Feature authority is separately replayed by admission, never supplied by
    # this schema. Retain the exact legacy route for old declaration/receipt
    # replay, including its global semantic gate for product behaviour.
    if isinstance(value, dict) and 'GRAPH-TOOL-PARITY' in value.get('requires', ()):
        return CORE_PREREQUISITES
    before_semantics = specification_boundary(value) if boundary else specification_task(value)
    return frozenset({'GRAPH-SETUP'}) if before_semantics else MANDATORY


def product_write_path(package, relative):
    return relative.startswith(PRODUCT_ROOTS) or (package == "D1" and relative in SPECIFICATION_PATHS)


def recipe_valid(task):
    name = task["verification_recipe"]
    if not isinstance(name, str) or name not in RECIPE_SOURCES:
        return False
    if not set(RECIPE_SOURCES[name]) <= set(task["input_paths"]):
        return False
    has_specification = any(path in SPECIFICATION_PATHS for path in task["write_paths"])
    return not has_specification or (
        task["package"] == "D1" and name == "CANONICAL-SPECIFICATION-V1"
        and set(task["write_paths"]) <= SPECIFICATION_PATHS)


def fail(message):
    raise DeclarationError(message)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def strings(value, label):
    nonempty_list(value, label, DeclarationError)
    return value


def path(value, root, *, read_only=False):
    (exact_input_path if read_only else exact_path)(value, root, DeclarationError)
    if any(ord(c) < 32 or ord(c) == 127 for c in value) or ":" in value:
        fail("unsafe task path")
    return value


def validate_dependencies(nodes, dependencies, children):
    visiting, visited = set(), set()

    def visit(identifier):
        if identifier in visiting:
            fail("task prerequisite cycle")
        if identifier in visited:
            return
        if identifier not in nodes and identifier not in children:
            fail("unresolved prerequisite: " + identifier)
        visiting.add(identifier)
        for required in dependencies.get(identifier, ()):
            visit(required)
        visiting.remove(identifier)
        visited.add(identifier)

    for identifier in dependencies:
        visit(identifier)


def unpaired_sources(value, boundaries, *, root, nodes, prerequisites):
    """Validate a present catalogue even without its counterpart; project none.

    Cross-catalogue allocation remains a decomposition gap. All available shape,
    graph references and source references must already be valid and bound.
    """
    value = expand_catalogue(value)
    retained = {}

    def bind(relative, required=True):
        path(relative, root, read_only=True)
        target = root / relative
        if not target.exists() and required:
            fail("unresolved source/input: " + relative)
        raw = target.read_bytes() if target.exists() else None
        digest = sha256(raw).hexdigest() if raw is not None else None
        if relative in retained and retained[relative] != digest:
            fail("source changed during declaration validation")
        retained[relative] = digest
        return raw, digest

    def reference(ref):
        if not isinstance(ref, dict) or set(ref) != {"path", "sha256", "anchor"}:
            fail("closed source-addressed reference required")
        raw, digest = bind(ref["path"])
        try:
            valid = (isinstance(ref["anchor"], str) and ref["anchor"].strip()
                     and raw.decode("utf-8").count(ref["anchor"]) == 1)
        except UnicodeDecodeError:
            valid = False
        if not valid or ref["sha256"] != digest:
            fail("stale or unresolved/ambiguous reference")

    def lists(entry):
        for field in ("requires", "requirement_ids", "input_paths", "write_paths"):
            strings(entry[field], field)
        if (not isinstance(entry["package"], str) or entry["package"] not in PACKAGES
                or entry["authority"] != "engineering"
                or nodes.get(entry["package"], {}).get("authority") != "engineering"
                or not mandatory_prerequisites(entry, boundary="verification_recipe" not in entry) <= set(entry["requires"]) or entry["package"] in entry["requires"]):
            fail("invalid unpaired package/authority/prerequisites")
        for requirement in entry["requirement_ids"]:
            if nodes.get(requirement, {}).get("kind") != "requirement":
                fail("unresolved requirement")
        for field in ("input_paths", "write_paths"):
            for relative in entry[field]:
                if field == "write_paths":
                    path(relative, root)
                bind(relative, required=field == "input_paths")
                if field == "write_paths" and not product_write_path(entry["package"], relative):
                    fail("product declaration cannot own control-plane or owner files")

    packages, requirements = set(), set()
    for boundary in boundaries or ():
        entry = {key: list(item) if isinstance(item, tuple) else item
                 for key, item in vars(boundary).items()}
        lists(entry)
        if boundary.package in packages:
            fail("duplicate package boundary")
        packages.add(boundary.package)
        requirements.update((boundary.package, req) for req in boundary.requirement_ids)
        reference(vars(boundary.source))
    if value is not None:
        if (not isinstance(value, dict) or set(value) != {"schema_version", "kind", "tasks"}
                or type(value["schema_version"]) is not int or value["schema_version"] != 1
                or value["kind"] != "PRODUCT_TASK_DECLARATIONS"
                or not isinstance(value["tasks"], list) or not value["tasks"]):
            fail("closed product declaration envelope required")
        ids, allocated = set(), set()
        for task in value["tasks"]:
            if not task_fields(task):
                fail("closed task fields required")
            identifier = task["id"]
            if (not isinstance(identifier, str) or not re.fullmatch(r"PRODUCT-[A-Z0-9]+(?:-[A-Z0-9]+)*", identifier)
                    or identifier in ids or identifier in nodes):
                fail("duplicate, reserved or invalid product task id")
            ids.add(identifier)
            lists(task)
            if (task["work_kind"] != "PRODUCT_DEVELOPMENT_DECLARATION"
                    or not isinstance(task["title"], str) or not task["title"].strip()
                    or not recipe_valid(task)):
                fail("invalid task class/title/recipe")
            if not isinstance(task["trace"], dict) or set(task["trace"]) != TRACE:
                fail("complete typed trace required")
            if not isinstance(task["ac_map"], list) or not task["ac_map"]:
                fail("nonempty AC map required")
            references = list(task["trace"].values())
            mapped = set()
            for entry in task["ac_map"]:
                if not isinstance(entry, dict) or set(entry) != {"requirement_id", "acceptance_id", "verification"}:
                    fail("closed AC map entry required")
                req, ac = entry["requirement_id"], entry["acceptance_id"]
                if (not isinstance(req, str) or not isinstance(ac, str) or req not in task["requirement_ids"]
                        or ac not in nodes[req]["payload"].get("acceptance_ids", "").split("|")
                        or req not in nodes.get(ac, {}).get("payload", {}).get("requirement_ids", [])
                        or (task["package"], req, ac) in allocated):
                    fail("invalid or duplicate AC allocation")
                allocated.add((task["package"], req, ac))
                mapped.add(req)
                references.append(entry["verification"])
            if mapped != set(task["requirement_ids"]):
                fail("requirement has no AC mapping")
            bind_generated(task, root, bind, reference, retained)
            for ref in references:
                reference(ref)
                if ref["path"] not in task["input_paths"]:
                    fail("reference outside declared inputs")
        dependencies = {key: set(items) for key, items in prerequisites.items()}
        for task in value["tasks"]:
            if any(item not in nodes and item not in ids for item in task["requires"]):
                fail("unresolved prerequisite")
            dependencies[task["id"]] = set(task["requires"])
            dependencies.setdefault(task["package"], set()).add(task["id"])
        validate_dependencies(nodes, dependencies, ids)
    for relative, digest in tuple(retained.items()):
        bind(relative, required=digest is not None)
    return retained


def validate_catalogue(value, *, root: Path, nodes: dict, prerequisites: dict,
                       boundaries: tuple[PackageBoundary, ...]) -> ReviewCatalogue:
    """Validate a complete *selected-package* decomposition against real nodes.

    Nodes/prerequisites must come from canonical graph.validate, never task JSON.
    Untouched packages remain outside this declaration and retain their gaps.
    Even exhaustive AC allocation here says nothing about semantic completeness.
    """
    value = expand_catalogue(value)
    root = Path(root)
    if not root.is_absolute() or root != root.resolve() or not root.is_dir():
        fail("canonical existing repository root required")
    if (not isinstance(value, dict) or set(value) != {"schema_version", "kind", "tasks"}
            or type(value["schema_version"]) is not int or value["schema_version"] != 1
            or value["kind"] != "PRODUCT_TASK_DECLARATIONS"):
        fail("closed product declaration envelope required")
    retained = {}
    # Reuse bytes only inside this validation. Every reuse observes the live
    # no-follow path and exact file identity; the final pass rereads all bytes.
    components, bound, decoded, references = {}, {}, {}, set()

    def witness(relative):
        if not isinstance(relative, str) or relative not in components:
            path(relative, root, read_only=True)
            parts = Path(relative).parts
            components[relative] = tuple(str(root.joinpath(*parts[:n]))
                                         for n in range(1, len(parts) + 1))
        item = None
        for component in components[relative]:
            try:
                item = os.lstat(component)
            except (FileNotFoundError, NotADirectoryError):
                item = None
            if item is not None and stat.S_ISLNK(item.st_mode):
                fail("symlink in task path")
        if item is None:
            return None
        if not stat.S_ISREG(item.st_mode):
            fail("task write path names a directory")
        return (item.st_dev, item.st_ino, item.st_mode, item.st_size,
                item.st_mtime_ns, item.st_ctime_ns)

    def bind(relative, *, required=True, refresh=False):
        current = witness(relative)
        if relative in bound:
            raw, digest, previous = bound[relative]
            if current != previous:
                fail("source changed during declaration validation")
        if current is None and required:
            fail("unresolved source/input: " + relative)
        if relative not in bound or refresh:
            raw = (root / relative).read_bytes() if current is not None else None
            digest = sha256(raw).hexdigest() if raw is not None else None
            if witness(relative) != current:
                fail("source changed during declaration validation")
            if relative in retained and retained[relative] != digest:
                fail("source changed during declaration validation")
            bound[relative] = (raw, digest, current)
            retained[relative] = digest
        return raw, digest

    def reference(ref):
        if not isinstance(ref, dict) or set(ref) != {"path", "sha256", "anchor"}:
            fail("closed source-addressed reference required")
        if (not isinstance(ref["sha256"], str) or not re.fullmatch(r"[0-9a-f]{64}", ref["sha256"])
                or not isinstance(ref["anchor"], str) or not ref["anchor"].strip()):
            fail("reference hash and anchor required")
        raw, digest = bind(ref["path"])
        identity = (ref["path"], ref["sha256"], ref["anchor"])
        if identity in references:
            return
        try:
            if ref["path"] not in decoded:
                decoded[ref["path"]] = raw.decode("utf-8")
            matches = decoded[ref["path"]].count(ref["anchor"])
        except UnicodeDecodeError:
            fail("reference source must be UTF-8")
        if digest != ref["sha256"] or matches != 1:
            fail("stale or unresolved/ambiguous reference")
        references.add(identity)

    def node(identifier, kind=None):
        item = nodes.get(identifier)
        if (not isinstance(item, dict) or item.get("id") != identifier
                or (kind and item.get("kind") != kind)):
            fail("unresolved or wrong-kind graph node: " + str(identifier))
        return item

    limits = {}
    allocated_requirements = set()
    if not isinstance(boundaries, tuple) or not boundaries:
        fail("separate package boundaries required")
    for boundary in boundaries:
        if (not isinstance(boundary, PackageBoundary) or not isinstance(boundary.package, str)
                or boundary.package not in PACKAGES):
            fail("closed product package boundary required")
        if boundary.package in limits:
            fail("duplicate package boundary")
        parent = node(boundary.package, "task")
        if boundary.authority != "engineering" or parent.get("authority") != "engineering":
            fail("package owner/authority escalation")
        if not isinstance(boundary.source, SourceRef):
            fail("typed package source reference required")
        reference(vars(boundary.source))
        if not isinstance(boundary.requires, tuple):
            fail("immutable boundary prerequisites required")
        if boundary.requires:
            strings(list(boundary.requires), "boundary prerequisites")
            # Cross-task prerequisites resolve in the augmented DAG below.
        for label in ("requirement_ids", "input_paths", "write_paths"):
            items = getattr(boundary, label)
            if not isinstance(items, tuple):
                fail("immutable package boundary required")
            strings(list(items), label)
            if label == "requirement_ids":
                for identifier in items:
                    node(identifier, "requirement")
                    phase_requirement = (boundary.package, identifier)
                    if phase_requirement in allocated_requirements:
                        fail("requirement repeats within one package boundary")
                    allocated_requirements.add(phase_requirement)
            else:
                for relative in items:
                    if label == "write_paths":
                        path(relative, root)
                    bind(relative, required=label == "input_paths")
        limits[boundary.package] = boundary
    tasks = value["tasks"]
    if not isinstance(tasks, list) or not tasks:
        fail("undecomposed package: nonempty tasks required")
    children = {key: [] for key in limits}
    allocations = {key: set() for key in limits}
    dependencies = {key: set(items) for key, items in prerequisites.items()}
    for task in tasks:
        if not task_fields(task):
            fail("closed task fields required; commands/approval/completion forbidden")
        identifier = task["id"]
        if (not isinstance(identifier, str) or not re.fullmatch(r"PRODUCT-[A-Z0-9]+(?:-[A-Z0-9]+)*", identifier)
                or identifier in nodes or identifier in dependencies):
            fail("duplicate, reserved or invalid product task id")
        if not isinstance(task["package"], str) or task["package"] not in limits:
            fail("task exceeds package boundary")
        boundary = limits[task["package"]]
        if task["authority"] != boundary.authority or task["work_kind"] != "PRODUCT_DEVELOPMENT_DECLARATION":
            fail("task owner/work-kind escalation")
        if not isinstance(task["title"], str) or not task["title"].strip():
            fail("task title required")
        requires = strings(task["requires"], "prerequisites")
        if not mandatory_prerequisites(task) <= set(requires) or task["package"] in requires:
            fail("declared core or complete legacy prerequisites required; parent completion is cyclic")
        if not set(boundary.requires) <= set(requires):
            fail("task omits declared boundary prerequisites")
        required_nodes = CORE_PREREQUISITES if 'GRAPH-TOOL-PARITY' in requires else MANDATORY
        for mandatory in required_nodes:
            node(mandatory, 'gate' if mandatory == 'BLUEPRINT-SEMANTICS' else 'task')
        dependencies[identifier] = set(requires)
        dependencies.setdefault(task["package"], set()).add(identifier)
        children[task["package"]].append(identifier)
        requirements = strings(task["requirement_ids"], "requirements")
        if not set(requirements) <= set(boundary.requirement_ids):
            fail("requirement scope escalation")
        for field in ("input_paths", "write_paths"):
            paths = strings(task[field], field)
            if not set(paths) <= set(getattr(boundary, field)):
                fail("file scope escalation")
            for relative in paths:
                if field == "write_paths":
                    path(relative, root)
                bind(relative, required=field == "input_paths")
                if field == "write_paths" and not product_write_path(task["package"], relative):
                    fail("product declaration cannot own control-plane or owner files")
        bind_generated(task, root, bind, reference, retained)
        if not recipe_valid(task):
            fail("unknown verification recipe or missing fixed recipe inputs")
        trace = task["trace"]
        if not isinstance(trace, dict) or set(trace) != TRACE:
            fail("complete typed trace required")
        for ref in trace.values():
            reference(ref)
            if ref["path"] not in task["input_paths"]:
                fail("trace source outside declared inputs")
        ac_map = task["ac_map"]
        if not isinstance(ac_map, list) or not ac_map:
            fail("nonempty AC map required")
        mapped = set()
        for entry in ac_map:
            if not isinstance(entry, dict) or set(entry) != {"requirement_id", "acceptance_id", "verification"}:
                fail("closed AC map entry required")
            req, ac = entry["requirement_id"], entry["acceptance_id"]
            if not isinstance(req, str) or not isinstance(ac, str) or req not in requirements:
                fail("unmapped requirement")
            req_node = node(req, "requirement")
            ac_node = node(ac, "acceptance")
            if (ac not in req_node.get("payload", {}).get("acceptance_ids", "").split("|")
                    or req not in ac_node.get("payload", {}).get("requirement_ids", [])):
                fail("AC does not belong to requirement")
            pair = (req, ac)
            if pair in allocations[task["package"]]:
                fail("duplicate AC allocation")
            allocations[task["package"]].add(pair)
            mapped.add(req)
            reference(entry["verification"])
            if entry["verification"]["path"] not in task["input_paths"]:
                fail("AC verification outside inputs")
        if mapped != set(requirements):
            fail("requirement has no AC mapping")
    for package, boundary in limits.items():
        expected = {(req, ac) for req in boundary.requirement_ids
                    for ac in node(req, "requirement").get("payload", {}).get("acceptance_ids", "").split("|") if ac}
        if not children[package] or not expected or expected != allocations[package]:
            fail("undecomposed package or incomplete AC coverage")
    # Check the augmented requires DAG, preserving all existing package edges.
    validate_dependencies(nodes, dependencies, {item for ids in children.values() for item in ids})
    gaps = ["independent semantic admission", "reviewed exact execution scope",
            "registered recipe execution adapter", "independent criterion completion",
            "production observation and recovery evidence"]
    for required in sorted({r for deps in dependencies.values() for r in deps}):
        if nodes.get(required, {}).get("authority") == "owner":
            gaps.append("owner-prerequisite:" + required)
    for package in sorted(PACKAGES - set(limits)):
        if any(package in deps for deps in dependencies.values()):
            gaps.append("undecomposed-package:" + package)
    for relative in tuple(retained):
        bind(relative, required=retained[relative] is not None, refresh=True)
    raw = canonical(value)
    context = canonical({"nodes": nodes, "prerequisites": {k: sorted(v) for k, v in prerequisites.items()},
                         "boundaries": [{**vars(b), "source": vars(b.source)} for b in boundaries]})
    return ReviewCatalogue(raw, sha256(raw).hexdigest(), sha256(context).hexdigest(),
                           tuple(sorted(retained.items())),
                           tuple((k, tuple(v)) for k, v in sorted(children.items())), tuple(gaps))


def expand_catalogue(value):
    """Expand closed lossless literals; semantic v1 validation remains mandatory."""
    if not isinstance(value, dict) or value.get('schema_version') != 2:
        return value
    try:
        from scripts.masterpiece.graph_product_compact import expand
    except ModuleNotFoundError as failure:
        if failure.name != 'scripts.masterpiece.graph_product_compact':
            raise
        fail('compact product decoder unavailable; restore the exact implementation before v2 projection')
    return expand(value, fail)


def task_fields(value):
    return isinstance(value, dict) and set(value) in (FIELDS, FIELDS | {'generated_contract'})


def bind_generated(task, root, bind, reference, retained):
    if 'generated_contract' not in task:
        return ()
    if task['generated_contract'] is None:
        fail('null generated contract is not absence')
    try:
        from scripts.masterpiece.graph_product_generated import resolve
    except ModuleNotFoundError as failure:
        if failure.name != 'scripts.masterpiece.graph_product_generated':
            raise
        fail('generated catalogue resolver unavailable; restore its exact implementation')
    def generated_bind(relative, required=True):
        # Every output is captured once, then the existing final reread validates
        # the full set. Repeated task consumers cannot multiply source reads.
        if not required and relative in retained:
            return None, retained[relative]
        return bind(relative, required=required)
    return resolve(task, root=root, bind=generated_bind, reference=reference, fail=fail)


def generated_paths(task, *, root):
    if 'generated_contract' not in task:
        return ()
    root = Path(root).resolve()
    retained = {}
    def bind(relative, required=True):
        path(relative, root)
        target = root / relative
        if required and not target.is_file():
            fail('missing generated catalogue source: ' + relative)
        data = target.read_bytes() if target.exists() else None
        digest = sha256(data).hexdigest() if data is not None else None
        if relative in retained and retained[relative] != digest:
            fail('generated source changed during resolution')
        retained[relative] = digest
        return data, digest
    def reference(value):
        data, digest = bind(value['path'])
        if digest != value['sha256'] or data.decode('utf-8').count(value['anchor']) != 1:
            fail('stale or ambiguous generated catalogue reference')
    result = bind_generated(task, root, bind, reference, retained)
    for relative, digest in tuple(retained.items()):
        if bind(relative, required=digest is not None)[1] != digest:
            fail('generated output changed during resolution')
    return result
