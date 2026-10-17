"""Source-addressed task decomposition. Structure never creates authority."""
from pathlib import PurePosixPath
import json
import re


TRACE = {"outcome", "acceptance", "decision", "verification", "signal", "recovery"}
FIELDS = {"id", "title", "package", "requires", "authority", "priority", "write_paths", "trace"}
SETUP_TASKS = {"GRAPH-TASKS", "GRAPH-ADMISSION", "GRAPH-EXECUTION", "GRAPH-COMPLETION",
               "GRAPH-INTEGRATION", "GRAPH-TOOL-PARITY", "GRAPH-DASHBOARD",
               "GRAPH-AGENT-LAUNCH", "GRAPH-PR-PUBLICATION", "GRAPH-DETECTOR-COMPAT"}
CAPTURE_TASK = "BP-REVIEW-CAPTURE"
CAPTURE_WORK_KIND = "blueprint_initial_review_capture"
CAPTURE_WRITE_PATHS = (
    "docs/architecture/BLUEPRINT_RECONCILIATION.json",
    "docs/architecture/BLUEPRINT_RECONCILIATION.md",
    "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json",
    "docs/architecture/evidence/BLUEPRINT_REVIEW.json",
    "docs/architecture/evidence/BLUEPRINT_REVIEW.capture.json",
)


HARNESS_TASKS = {'H1-HARNESS': ('H1', ('GRAPH-SETUP',)),
                 'H2-LAUNCHER-RECOVERY': ('H2', ('GRAPH-SETUP', 'H1', 'GIT-AUTHORITY'))}
HARNESS_WORK_KIND = 'canonical_harness_lifecycle'
HARNESS_PATHS = frozenset({
    'scripts/masterpiece/control_plane.py', 'scripts/masterpiece/run-round.sh',
    'scripts/masterpiece/graph_lifecycle.py', 'scripts/masterpiece/graph_authorities.py',
    'scripts/masterpiece/vitest-proof-reporter.mjs',
    'scripts/masterpiece/vitest-proof-reporter.test.mjs',
    'scripts/masterpiece/vitest-proof-reporter.mutation.test.mjs',
    'scripts/masterpiece/fixtures/vitest-proof/native.fixture.mjs',
    'scripts/masterpiece/fixtures/vitest-proof/vitest.config.mjs',
    'scripts/masterpiece/test_graph_authorities.py',
    'docs/architecture/ENGINEERING_GRAPH.md',
    'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md',
    'docs/audit/VERIFICATION.md', 'scripts/masterpiece/README.md',
})


def is_harness_task(node):
    if not isinstance(node, dict) or node.get('id') not in HARNESS_TASKS:
        return False
    payload = node.get('payload', {})
    parent, requires = HARNESS_TASKS[node['id']]
    paths = payload.get('write_paths')
    return (node.get('kind') == 'task' and node.get('authority') == 'engineering'
            and payload.get('package') == parent and payload.get('requires') == list(requires)
            and payload.get('work_kind') == HARNESS_WORK_KIND
            and isinstance(paths, list) and bool(paths) and len(paths) == len(set(paths))
            and set(paths) <= HARNESS_PATHS
            and not any(payload.get(k) for k in ('candidate_ids', 'requirement_ids', 'acceptance_ids')))


def is_capture_task(node):
    """Declaration shape only; importing a process executor grants no authority."""
    if not isinstance(node, dict) or not isinstance(node.get("payload"), dict):
        return False
    payload = node["payload"]
    return (node.get("id") == CAPTURE_TASK and node.get("kind") == "task"
            and node.get("authority") == "engineering"
            and payload.get("work_kind") == CAPTURE_WORK_KIND
            and payload.get("package") == "BLUEPRINT-RECONCILIATION"
            and payload.get("write_paths") == list(CAPTURE_WRITE_PATHS)
            and not any(payload.get(k) for k in ("candidate_ids", "requirement_ids", "acceptance_ids")))


EXACT_EXTENSIONLESS_INPUTS = frozenset({
    '.npmrc', 'apps/portal/.typecheck-baseline',
    'apps/portal/.typecheck-diagnostics-baseline',
})


def exact_path(value, root, error):
    """Strict write/declaration path; read-only material leaves add no writes."""
    return _exact_path(value, root, error, read_only=False)


def exact_input_path(value, root, error):
    """Only the three declared material leaves additionally qualify for reads."""
    return _exact_path(value, root, error, read_only=True)


def _exact_path(value, root, error, *, read_only):
    if (not isinstance(value, str) or not value or "\\" in value
            or any(char in value for char in "*?[]\x00\n\r")):
        raise error("task path must be an exact repository-relative file")
    path = PurePosixPath(value)
    if path.is_absolute() or (not path.suffix and value not in {"packages/dart-sdk/mobile/.openapi-generator/FILES", "packages/dart-sdk/mobile/.openapi-generator/VERSION"} and not (read_only and value in EXACT_EXTENSIONLESS_INPUTS)) or any(part in {".", "..", ".git"} for part in path.parts) or str(path) != value:
        raise error("unsafe or broad task path")
    target = root / value
    if any(root.joinpath(*path.parts[:n]).is_symlink() for n in range(1, len(path.parts) + 1)):
        raise error("symlink in task path")
    if target.exists() and not target.is_file():
        raise error("task write path names a directory")
    return value


def nonempty_list(value, label, error):
    if not isinstance(value, list) or not value or any(not isinstance(item, str) or not item.strip() for item in value):
        raise error(f"nonempty {label} required")
    if len(value) != len(set(value)):
        raise error(f"duplicate {label}")


def project(tasks, packages, root, add, link, read_source, error):
    """Emit declarations and their actual source inputs; return bytes for recheck."""
    if not isinstance(tasks, list) or not tasks:
        raise error("nonempty concrete task catalogue required")
    package_map = {item["id"]: item for item in packages}
    retained, ids = {}, set()
    for task in tasks:
        if not isinstance(task, dict) or set(task) != FIELDS:
            raise error("invalid task fields; declaration is not approval or a command")
        key = task["id"]
        if not isinstance(key, str) or not re.fullmatch(r"[A-Z][A-Z0-9-]+", key) or key in ids:
            raise error("invalid or duplicate task identifier")
        ids.add(key)
        if not isinstance(task["package"], str):
            raise error("invalid task parent")
        package = package_map.get(task["package"])
        if package is None or task["authority"] != package["authority"]:
            raise error("missing parent package or task authority escalation")
        if key in SETUP_TASKS and task["package"] != "GRAPH-SETUP":
            raise error("required setup task cannot be reparented")
        if not isinstance(task["title"], str) or not task["title"].strip() or type(task["priority"]) is not int:
            raise error("invalid task title/priority")
        nonempty_list(task["requires"], "task prerequisites", error)
        if task["package"] in task["requires"]:
            raise error("child cannot require parent completion")
        if key == CAPTURE_TASK:
            generated = json.loads((root / "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json").read_bytes())
            expected = [item["id"] for item in generated["tasks"]]
            paths = list(CAPTURE_WRITE_PATHS)
            if (task["package"] != "BLUEPRINT-RECONCILIATION"
                    or task["authority"] != "engineering"
                    or task["requires"] != expected or task["write_paths"] != paths):
                raise error("Blueprint capture declaration differs from its exact task/path boundary")
        nonempty_list(task["write_paths"], "intended write paths", error)
        if key in HARNESS_TASKS:
            parent, requires = HARNESS_TASKS[key]
            if (task['package'] != parent or task['authority'] != 'engineering'
                    or task['requires'] != list(requires)
                    or not set(task['write_paths']) <= HARNESS_PATHS):
                raise error('harness child changed its closed parent/prerequisite/path boundary')
        for path in task["write_paths"]:
            exact_path(path, root, error)
        trace = task["trace"]
        if not isinstance(trace, dict) or set(trace) != TRACE:
            raise error("complete task trace references required")
        payload = ({**task, "work_kind": CAPTURE_WORK_KIND} if key == CAPTURE_TASK else
                   {**task, "work_kind": HARNESS_WORK_KIND} if key in HARNESS_TASKS else task)
        add(key, "task", payload, priority=task["priority"], authority=task["authority"],
            gaps=["independent semantic/implementation admission", "validated task completion evidence"])
        link(task["package"], key)
        link(key, "source:contract", "derived_from")
        for prerequisite in task["requires"]:
            link(key, prerequisite)
        linked = set()
        for field, reference in trace.items():
            if not isinstance(reference, dict) or set(reference) != {"path", "anchor"}:
                raise error("task reference requires exact path and anchor")
            path, anchor = reference["path"], reference["anchor"]
            exact_path(path, root, error)
            if not isinstance(anchor, str) or not anchor.strip():
                raise error("nonempty task reference anchor required")
            if path not in retained:
                raw, sha = read_source(root, path)
                retained[path] = raw
                add(f"task-source:{path}", "artifact", {"path": path, "sha256": sha})
            if anchor not in retained[path].decode("utf-8"):
                raise error(f"task {key} {field} anchor missing from {path}")
            if path not in linked:
                link(key, f"task-source:{path}", "derived_from")
                linked.add(path)
    if not SETUP_TASKS <= ids:
        raise error("required setup task removed or renamed without governed contract change")
    if "BLUEPRINT-RECONCILIATION" in package_map and "BP-REVIEW-CAPTURE" not in ids:
        raise error("required Blueprint capture task removed without governed contract change")
    return retained
