"""Attempt-bound reviewed repairs. Never manufacture passing prerequisite evidence."""
import base64
import copy
import struct
import hashlib

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_product_tasks as products

INPUT_FIELDS = {"origin_scope", "failed_attempt", "clause", "diagnosis"}


def retained_snapshot(value):
    # Mixed publication/inverse code may lack the new decoder. Historical raw
    # graphs keep their existing interpretation; present encoded data cannot.
    if isinstance(value, dict) and value.get("kind") == "GRAPH_SNAPSHOT_ZLIB_V1":
        decoder = getattr(handoffs, "unpack_snapshot", None)
        if not callable(decoder):
            raise graph.GraphError("retained graph decoder unavailable; restore its exact implementation")
        return decoder(value)
    graph.validate(value)
    return value


def historical_ceiling(db, root):
    request = graph.strict_json(root["request"])
    proposal = request["proposal"]
    handoffs.read_record(db, proposal["handoff"])  # Validate the entire retained chain first.
    base = db.execute("SELECT * FROM graph_handoffs WHERE id=?", (proposal["handoff"],)).fetchone()
    snapshots = [retained_snapshot(graph.strict_json(base["base"])["graph"])]
    head = base["base_sha"]
    for event in db.execute("SELECT * FROM graph_handoff_events WHERE handoff=? AND seq<=? ORDER BY seq",
                            (proposal["handoff"], proposal["seq"])):
        head = event["sha"]
        if event["kind"] == "REBOUND":
            snapshots.append(retained_snapshot(graph.strict_json(event["payload"])["graph"]))
    if head != request["handoff_head"]:
        raise graph.GraphError("repair origin historical handoff head changed")
    for snapshot in snapshots:
        if graph.digest(snapshot) == proposal["graph_sha256"]:
            return set(graph.validate(snapshot)[0][proposal["task"]]["payload"]["write_paths"])
    raise graph.GraphError("repair origin has no exact historical authority graph; explicit recovery required")


def failure_evidence(directory, attempt, binding):
    if (attempt["task"] not in runtime.TASKS or attempt["binding"] != binding
            or attempt["state"] not in {"FAILED", "INDETERMINATE"}
            or runtime.group_alive(attempt["process_group"])):
        raise graph.GraphError("repair requires a current terminated failed/indeterminate attempt")
    log = runtime.artifact(directory, attempt, "output.log").read_bytes()
    if not log or hashlib.sha256(log).hexdigest() != attempt["log_sha"]:
        raise graph.GraphError("repair retained failure diagnostics changed or missing")
    path = runtime.artifact(directory, attempt, "result.json")
    raw = path.read_bytes() if path.exists() else None
    sha = hashlib.sha256(raw).hexdigest() if raw is not None else None
    if attempt["state"] == "INDETERMINATE":
        if (attempt["exit_code"] is not None and type(attempt["exit_code"]) is not int
                or attempt["report_sha"] is not None and sha != attempt["report_sha"]):
            raise graph.GraphError("indeterminate retained result metadata changed")
    else:
        if raw is None or sha != attempt["report_sha"]:
            raise graph.GraphError("repair retained failure report changed or missing")
        report = graph.strict_json(raw)
        counts = {"tests_run", "failures", "errors", "skipped", "expected_failures", "unexpected_successes"}
        fields = counts | {"schema_version", "check", "attempt", "binding", "planned", "successes"}
        viewer_failed = False
        if attempt["task"] == "GRAPH-RUNTIME":
            from scripts.masterpiece.graph_check_worker import viewer_report_shape_valid, viewer_report_valid
            fields.add("viewer_coexistence")
            viewer = report.get("viewer_coexistence") if isinstance(report, dict) else None
            if not viewer_report_shape_valid(viewer):
                raise graph.GraphError("repair runtime failure lacks coherent viewer evidence")
            viewer_failed = not viewer_report_valid(viewer)
        expected = runtime.collect(runtime.TASKS[attempt["task"]]["check"])[1]
        if (not isinstance(report, dict) or set(report) != fields
                or type(report["schema_version"]) is not int or report["schema_version"] != 1
                or report["check"] != runtime.TASKS[attempt["task"]]["check"]
                or report["attempt"] != attempt["id"] or report["binding"] != binding
                or report["planned"] != expected or not expected
                or any(type(report[key]) is not int or report[key] < 0 for key in counts)
                or report["tests_run"] > len(expected)
                or not isinstance(report["successes"], list)
                or any(not isinstance(item, str) for item in report["successes"])
                or len(set(report["successes"])) != len(report["successes"])
                or not set(report["successes"]) <= set(expected)
                or len(report["successes"]) > report["tests_run"]
                or len(report["successes"]) == len(expected) and any(
                    report[key] for key in ("failures", "skipped", "expected_failures", "unexpected_successes"))
                or len(report["successes"]) == len(expected) and not report["errors"] and not viewer_failed
                or report["tests_run"] < len(expected) and not (report["errors"] or report["skipped"])
                or not sum(report[key] for key in counts - {"tests_run"}) and not viewer_failed
                or type(attempt["exit_code"]) is not int or attempt["exit_code"] == 0):
            raise graph.GraphError("repair failure report is not a coherent current failing check")
    return {"state": attempt["state"], "log_sha256": attempt["log_sha"],
            "result_sha256": sha, "missing_result": raw is None}


def validate(directory, proposal, record, value, current, repair_input, *, scope_id=None):
    from scripts.masterpiece import graph_controller, graph_scopes
    if (not isinstance(repair_input, dict) or set(repair_input) != INPUT_FIELDS
            or repair_input["clause"] != "INV-VERIFY-052"):
        raise graph.GraphError("repair requires exact origin, attempt, clause and diagnosis")
    for key in INPUT_FIELDS:
        handoffs.text(repair_input[key], "repair " + key)
    selected = graph_controller.next_work(directory, include_scope=False)
    if (selected["action"] != "REVALIDATE_HANDOFF" or selected.get("node") != proposal["task"]
            or selected.get("handoff", {}).get("id") != proposal["handoff"]):
        raise graph.GraphError("repair is not selected for the current handoff")
    pending = selected.get("prerequisite_action", {})
    if pending.get("action") != "INSPECT_AND_REPAIR_CHECK" or pending.get("attempt") != repair_input["failed_attempt"]:
        raise graph.GraphError("repair must address the graph-selected failing attempt")
    with runtime.connect(directory) as db:
        attempts = [dict(row) for row in db.execute("SELECT * FROM attempts ORDER BY rowid")]
        attempt = next((row for row in reversed(attempts) if row["task"] == pending.get("node")), None)
        if attempt is None or attempt["id"] != repair_input["failed_attempt"]:
            raise graph.GraphError("repair failed attempt is missing or no longer latest")
        accepted = []
        for row in graph_scopes.rows(db):
            request = graph.strict_json(row["request"])
            origin = request["proposal"]
            if (row["id"] == scope_id or row["response"] is None or
                    (origin["task"], origin["handoff"], origin["owner"]) !=
                    (proposal["task"], record["id"], record["owner"])):
                continue
            if policy.review(graph.strict_json(row["response"]), request, row["request_sha"]):
                accepted.append(row)
        origin = None
        for candidate in reversed(accepted):
            if candidate["closure"] is None:
                raise graph.GraphError("repair origin remains open; explicit reconciliation required")
            closure = graph.strict_json(candidate["closure"])
            applied = closure.get("application", closure.get("observed", {}).get("conformance", {})).get("state")
            if applied == "NOT_APPLIED":
                continue  # Abandoned approval is retained but did not change the workspace.
            if applied != "MATCHES_PROPOSAL":
                raise graph.GraphError("repair lineage application is partial or unknown; explicit reconciliation required")
            origin = candidate
            break
        if origin is None or origin["id"] != repair_input["origin_scope"]:
            raise graph.GraphError("repair origin must be the latest applied accepted closed scope")
        origin_request = graph.strict_json(origin["request"])
        original = origin_request["proposal"]
        if workspace.compare(original["baseline"], original["capsule"], current)["state"] != "MATCHES_PROPOSAL":
            raise graph.GraphError("repair origin after-image has unexplained outside changes")
        parent = origin_request.get("repair")
        if parent and parent["failed_attempt"] == repair_input["failed_attempt"]:
            raise graph.GraphError("an applied repair requires a new failed attempt before further repair")
        root_id = parent["root_scope"] if parent else origin["id"]
        root = next((row for row in accepted if row["id"] == root_id), None)
        if root is None or "repair" in graph.strict_json(root["request"]):
            raise graph.GraphError("repair root lineage is missing or not an original scope")
        ceiling = historical_ceiling(db, root)
        if parent:
            ceiling &= set(parent["declared_write_paths"])
    task = graph.validate(value)[0][proposal["task"]]["payload"]
    ceiling &= set(task["write_paths"])
    if any(item["path"] not in ceiling for item in proposal["capsule"]["changes"]):
        raise graph.GraphError("repair exceeds original/current declared scope ceiling")
    evidence = failure_evidence(directory, attempt, proposal["source_binding"])
    return {**repair_input, "root_scope": root_id, "origin_sha256": origin["request_sha"],
            "origin_review_sha256": origin["response_sha"], "origin_closure_sha256": origin["closure_sha"],
            "attempt": attempt, "failure_evidence": evidence, "criterion": task["trace"]["acceptance"],
            "declared_write_paths": sorted(ceiling)}


def replay(directory, request, proposal, record, value, current, scope_id):
    retained = request["repair"]
    inputs = {key: retained[key] for key in INPUT_FIELDS}
    if validate(directory, proposal, record, value, current, inputs, scope_id=scope_id) != retained:
        raise graph.GraphError("retained repair authority or failure evidence changed")


# Recovery is a separate inverse-only authority. These helpers never call the
# current graph builder or turn retained source into passing evidence.
RECOVERY_FIELDS = {"origin_scope", "clause", "diagnosis"}


def historical_graph(db, row):
    request = graph.strict_json(row["request"])
    proposal = request["proposal"]
    if "repair" in request:
        from scripts.masterpiece import graph_scopes
        root = next((item for item in graph_scopes.rows(db) if item["id"] == request["repair"]["root_scope"]), None)
        if root is None or "repair" in graph.strict_json(root["request"]):
            raise graph.GraphError("repair recovery lost its original authority graph")
        historical_ceiling(db, root)
        return historical_graph(db, root)
    handoffs.read_record(db, proposal["handoff"])
    base = db.execute("SELECT * FROM graph_handoffs WHERE id=?", (proposal["handoff"],)).fetchone()
    snapshots = [retained_snapshot(graph.strict_json(base["base"])["graph"])]
    head = base["base_sha"]
    for event in db.execute("SELECT * FROM graph_handoff_events WHERE handoff=? AND seq<=? ORDER BY seq",
                            (proposal["handoff"], proposal["seq"])):
        head = event["sha"]
        if event["kind"] == "REBOUND":
            snapshots.append(retained_snapshot(graph.strict_json(event["payload"])["graph"]))
    if head != request["handoff_head"]:
        raise graph.GraphError("recovery historical handoff head changed")
    for value in snapshots:
        if graph.digest(value) == proposal["graph_sha256"]:
            graph.validate(value)
            return value
    raise graph.GraphError("recovery requires the exact retained historical graph")


def recovery_origin(db, record, recovery_input, *, scope_id=None):
    from scripts.masterpiece import graph_scopes
    if (not isinstance(recovery_input, dict) or set(recovery_input) != RECOVERY_FIELDS
            or recovery_input["clause"] != "INV-VERIFY-052"):
        raise graph.GraphError("recovery requires exact origin, clause and diagnosis")
    for key in RECOVERY_FIELDS:
        handoffs.text(recovery_input[key], "recovery " + key)
    retained = graph_scopes.rows(db)
    origin = None
    for row in reversed(retained):
        req = graph.strict_json(row["request"])
        p = req["proposal"]
        if row["id"] == scope_id or (p["task"], p["handoff"], p["owner"]) != (
                record["node"], record["id"], record["owner"]):
            continue
        if row["closure"] is None:
            raise graph.GraphError("close the origin nonterminally before requesting recovery")
        closed = graph.strict_json(row["closure"])
        state = closed.get("application", closed.get("observed", {}).get("conformance", {})).get("state")
        if state == "NOT_APPLIED":
            continue
        if (row["response"] is None or not policy.review(graph.strict_json(row["response"]), req, row["request_sha"])
                or state not in {"MATCHES_PROPOSAL", "PARTIALLY_APPLIED", "DIVERGED"}):
            raise graph.GraphError("recovery lineage contains unapproved or unknown application")
        origin = row
        break
    if origin is None or origin["id"] != recovery_input["origin_scope"]:
        raise graph.GraphError("recovery must name the latest causally applied origin")
    req = graph.strict_json(origin["request"])
    root_id = req.get("recovery", {}).get("root_scope", origin["id"])
    root = next((row for row in retained if row["id"] == root_id), None)
    if root is None:
        raise graph.GraphError("recovery root is missing")
    root_request = graph.strict_json(root["request"])
    if ("recovery" in root_request or root["response"] is None
            or not policy.review(graph.strict_json(root["response"]), root_request, root["request_sha"])):
        raise graph.GraphError("recovery root must be an independently accepted ordinary change")
    return origin, root, historical_graph(db, root)


def rollback_delta(root, current, supplied):
    """Only root targets at known before/after images; outside CURRENT is kept."""
    request = graph.strict_json(root["request"])
    p = request["proposal"]
    baseline = p["baseline"]
    # Validate retained original bytes/capsule independently of current drift.
    workspace.compare(baseline, p["capsule"], baseline)
    if any(baseline[key] != current[key] for key in ("root", "git", "ignore_inputs")):
        raise graph.GraphError("recovery cannot replace Git/root/index/ignore authority")
    if not isinstance(supplied, dict) or set(supplied) != {"before_images"} or not isinstance(supplied["before_images"], list):
        raise graph.GraphError("explicit legacy before_images list required")
    originals = {}
    for item in supplied["before_images"]:
        if not isinstance(item, dict) or set(item) != {"path", "before_base64"} or not isinstance(item["path"], str) or item["path"] in originals:
            raise graph.GraphError("invalid or duplicate legacy original image")
        originals[item["path"]] = item["before_base64"]
    targets = {item["path"]: item for item in p["capsule"]["changes"]}
    if not originals.keys() <= targets.keys():
        raise graph.GraphError("recovery original bytes exceed root targets")
    changes, modes = {}, {}
    for path, item in targets.items():
        actual = current["files"].get(path)
        if actual not in (item["before"], item["after"]):
            raise graph.GraphError("unknown or torn recovery target; preserve bytes and obtain explicit reconciliation")
        if path in originals and "before_base64" in item and originals[path] != item["before_base64"]:
            raise graph.GraphError("supplied original bytes contradict retained bytes")
        if actual == item["before"]:
            continue
        encoded = originals.get(path, item.get("before_base64"))
        if item["before"] is not None and encoded is None:
            raise graph.GraphError("original dirty bytes missing; never reconstruct from HEAD")
        data = None if encoded is None else base64.b64decode(encoded, validate=True)
        if workspace.after_identity(data, item["before"], baseline["git"]["object_format"], generated="generation" in p["capsule"] and workspace.protected(path), path=path) != item["before"]:
            raise graph.GraphError("supplied original bytes do not match retained identity")
        changes[path] = data
        modes[path] = item["before"]["mode"] if item["before"] else 0o644
    if not changes:
        raise graph.GraphError("root targets already restored; no new write authority")
    return changes, modes


def prepare_recovery(directory, owner, identifier, seq, recovery_input, originals):
    from scripts.masterpiece import graph_scopes
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            graph_scopes.assert_closed(db)
            record = handoffs.current_record(db)
            graph_scopes.ownership(record, owner, identifier, seq)
            origin, root, historical = recovery_origin(db, record, recovery_input)
        current = workspace.snapshot(graph.ROOT)
        delta, modes = rollback_delta(root, current, originals)
        product = products.is_development_task(graph.validate(historical)[0].get(record['node'], {}))
        proposal = {"kind": "PRODUCT_RECOVERY_PROPOSAL_V1" if product else "ENGINEERING_RECOVERY_PROPOSAL_ONLY", "task": record["node"],
                    "handoff": identifier, "owner": owner, "seq": seq,
                    "graph_sha256": graph.digest(historical), "source_binding": inverse_source_binding(historical, root, current),
                    "baseline": current, "capsule": workspace.propose(current, list(delta), delta, restore_modes=modes,
                        generation=graph.strict_json(root["request"])["proposal"]["capsule"].get("generation")),
                    "independent_scope_review_required": True, "implementation_authority": False, "completion_authority": False}
        validate_recovery(directory, proposal, record, current, recovery_input)
        return proposal


def inverse_source_binding(historical, root, current):
    """An exact inverse binds retained authority plus today's complete bytes.

    Frozen T correctly refuses to project S0 declarations as current S1. Inverse
    recovery is historical authority to restore exact bytes, never a new-scope
    current semantic gate. Keep ordinary engineering binding unchanged.
    """
    original = graph.strict_json(root['request'])['proposal']
    if not products.is_development_task(graph.validate(historical)[0].get(original['task'], {})):
        return runtime.inverse_binding(historical)
    return product_inverse_source(historical, root['request_sha'], current)


def product_inverse_source(historical, root_sha, current):
    return graph.digest({'kind': 'PRODUCT_INVERSE_SOURCE_V1', 'root_request_sha256': root_sha,
        'historical_graph_sha256': graph.digest(historical), 'current_workspace': current})


def validate_recovery(directory, proposal, record, current, recovery_input, *, scope_id=None):
    from scripts.masterpiece import graph_scopes
    from scripts.masterpiece.graph_tasks import SETUP_TASKS
    with runtime.connect(directory) as db:
        origin, root, historical = recovery_origin(db, record, recovery_input, scope_id=scope_id)
        current_head = handoffs.current_record(db)["head_sha"]
    task = graph.validate(historical)[0].get(record['node'], {})
    product = products.is_development_task(task)
    if (set(proposal) != policy.PROPOSAL_FIELDS or proposal["kind"] != ("PRODUCT_RECOVERY_PROPOSAL_V1" if product else "ENGINEERING_RECOVERY_PROPOSAL_ONLY")
            or proposal["implementation_authority"] is not False or proposal["completion_authority"] is not False
            or proposal["independent_scope_review_required"] is not True
            or type(proposal["seq"]) is not int
            or (proposal["task"], proposal["handoff"], proposal["owner"], proposal["seq"]) !=
               (record["node"], record["id"], record["owner"], record["seq"])
            or current_head != record["head_sha"] or not (product or record["node"] in SETUP_TASKS)):
        raise graph.GraphError("recovery proposal identity/authority changed")
    task = graph.validate(historical)[0].get(record["node"], {})
    if not product and (task.get("authority") != "engineering" or task.get("payload", {}).get("package") != "GRAPH-SETUP"):
        raise graph.GraphError("historical recovery authority is not engineering setup")
    if (proposal["graph_sha256"] != graph.digest(historical) or proposal["source_binding"] != inverse_source_binding(historical, root, current)
            or proposal["baseline"] != current or proposal["capsule"]["schema_version"] != 2):
        raise graph.GraphError("recovery historical/current source or baseline changed")
    root_proposal = graph.strict_json(root["request"])["proposal"]
    supplied = {"before_images": [{"path": c["path"], "before_base64": c["after_base64"]}
                                   for c in proposal["capsule"]["changes"]]}
    delta, modes = rollback_delta(root, current, supplied)
    expected = workspace.propose(current, list(delta), delta, restore_modes=modes,
                        generation=graph.strict_json(root["request"])["proposal"]["capsule"].get("generation"))
    historical_paths = set(task["payload"]["write_paths"])
    if "generation" in root_proposal["capsule"]:
        from scripts.masterpiece import graph_generated
        captured, _ = graph_generated.proof(root_proposal["capsule"]["generation"])
        historical_paths.update(captured["context"]["intended_paths"])
    def inverse_path(path):
        if product:
            return path in historical_paths and products.declarations.product_write_path(task["payload"]["package"], path)
        return (policy.engineering_path(path) or record["node"] == "GRAPH-TASKS"
                and path in getattr(policy, "TASK_SUPPORT_PATHS", policy.TASK_CATALOGUES |
                                {"docs/product/PRODUCT_DEVELOPMENT_PLAN.md", "docs/product/GENERATED_CONTRACT_PATHS.json"}) and path in historical_paths)
    if expected != proposal["capsule"] or any(not inverse_path(path) for path in delta):
        raise graph.GraphError("recovery must be the complete exact inverse, not new implementation")
    outside = sorted(path for path in set(root_proposal["baseline"]["files"]) | set(current["files"])
                     if path not in {c["path"] for c in root_proposal["capsule"]["changes"]}
                     and root_proposal["baseline"]["files"].get(path) != current["files"].get(path))
    return {**recovery_input, "root_scope": root["id"], "root_request_sha256": root["request_sha"],
            "origin_sha256": origin["request_sha"], "origin_review_sha256": origin["response_sha"],
            "origin_closure_sha256": origin["closure_sha"], "historical_graph": historical,
            "outside_current_edits": outside,
            "restored_images": {c["path"]: c["before"] for c in root_proposal["capsule"]["changes"]}}


def replay_recovery(directory, request, record, current, scope_id):
    retained = request["recovery"]
    inputs = {key: retained[key] for key in RECOVERY_FIELDS}
    if validate_recovery(directory, request["proposal"], record, current, inputs, scope_id=scope_id) != retained:
        raise graph.GraphError("retained recovery provenance or current baseline changed")



def historical_inverse(db, row, root, origin, retained):
    """Validate a retained inverse without consulting today's worktree."""
    return _historical_inverse(db, row, root, origin, retained,
                               lambda current: historical_graph(db, current))


def _historical_inverse(db, row, root, origin, retained, read_graph):
    request = graph.strict_json(row["request"])
    proposal, rel = request["proposal"], request["recovery"]
    original = graph.strict_json(root["request"])["proposal"]
    product = products.is_development_task(graph.validate(rel['historical_graph'])[0].get(proposal['task'], {}))
    if (proposal["kind"] != ("PRODUCT_RECOVERY_PROPOSAL_V1" if product else "ENGINEERING_RECOVERY_PROPOSAL_ONLY")
            or set(proposal) != policy.PROPOSAL_FIELDS
            or proposal["implementation_authority"] is not False or proposal["completion_authority"] is not False
            or proposal["independent_scope_review_required"] is not True
            or rel["historical_graph"] != read_graph(root)
            or proposal["graph_sha256"] != graph.digest(rel["historical_graph"])):
        raise graph.GraphError("historical inverse authority graph changed")
    read_graph(row)  # Also replays this continuation's exact owner/head.
    positions = {item["id"]: i for i, item in enumerate(retained)}
    if not positions[root["id"]] <= positions[origin["id"]] < positions[row["id"]]:
        raise graph.GraphError("historical recovery causal order changed")
    for intervening in retained[positions[origin["id"]] + 1:positions[row["id"]]]:
        p = graph.strict_json(intervening["request"])["proposal"]
        if (p["task"], p["handoff"], p["owner"]) == (proposal["task"], proposal["handoff"], proposal["owner"]):
            closure = graph.strict_json(intervening["closure"]) if intervening["closure"] else {}
            if closure.get("application", closure.get("observed", {}).get("conformance", {})).get("state") != "NOT_APPLIED":
                raise graph.GraphError("historical recovery skipped an unexplained scope")
    baseline, capsule = proposal["baseline"], proposal["capsule"]
    if (set(capsule) != {"schema_version", "baseline_sha256", "changes", "implementation_authority", "completion_authority"} | ({"generation"} if "generation" in capsule else set())
            or type(capsule["schema_version"]) is not int or capsule["schema_version"] != 2
            or capsule["baseline_sha256"] != graph.digest(baseline)
            or capsule["implementation_authority"] is not False or capsule["completion_authority"] is not False
            or not isinstance(capsule["changes"], list) or not capsule["changes"]
            or any(baseline[key] != original["baseline"][key] for key in ("root", "git", "ignore_inputs"))):
        raise graph.GraphError("historical inverse baseline/capsule changed")
    if capsule.get("generation") != original["capsule"].get("generation"):
        raise graph.GraphError("historical inverse generated origin changed")
    if "generation" in capsule:
        from scripts.masterpiece import graph_generated
        graph_generated.validate_capsule(baseline, capsule)
    targets = {c["path"]: c for c in original["capsule"]["changes"]}
    changed = {}
    for c in capsule["changes"]:
        if (not isinstance(c, dict) or set(c) != {"path", "before", "after", "before_base64", "after_base64", "after_mode", "dirty_preservation_review_required"}
                or c["path"] not in targets or c["path"] in changed):
            raise graph.GraphError("historical inverse targets changed")
        path = c["path"]
        expected = targets[path]["before"]
        before_bytes = None if c["before_base64"] is None else base64.b64decode(c["before_base64"], validate=True)
        after_bytes = None if c["after_base64"] is None else base64.b64decode(c["after_base64"], validate=True)
        if (c["before"] != baseline["files"].get(path) or c["before"] not in (expected, targets[path]["after"])
                or workspace.after_identity(before_bytes, c["before"], baseline["git"]["object_format"], generated="generation" in capsule and workspace.protected(path), path=path) != c["before"]
                or workspace.after_identity(after_bytes, expected, baseline["git"]["object_format"], generated="generation" in capsule and workspace.protected(path), path=path) != expected
                or c["after"] != expected or c["before"] == expected
                or type(c["after_mode"]) is not int or c["after_mode"] != (expected["mode"] if expected else 0o644)
                or type(c["dirty_preservation_review_required"]) is not bool
                or c["dirty_preservation_review_required"] != (path in baseline["dirty_paths"])):
            raise graph.GraphError("historical recovery is not the exact preserved inverse")
        changed[path] = c
    if any(path not in changed and baseline["files"].get(path) != c["before"] for path, c in targets.items()):
        raise graph.GraphError("historical inverse omitted a root target")
    outside = sorted(path for path in set(original["baseline"]["files"]) | set(baseline["files"])
                     if path not in targets and original["baseline"]["files"].get(path) != baseline["files"].get(path))
    if outside != rel["outside_current_edits"]:
        raise graph.GraphError("historical outside-edit preservation inventory changed")


def _recovery_history_fingerprint(db):
    """Fresh raw bytes only; unusual schemas take the original validation path."""
    tables = ("graph_scopes", "graph_handoffs", "graph_handoff_events")
    marks = ",".join("?" for _ in tables)
    if db.execute(f"SELECT 1 FROM sqlite_temp_master WHERE lower(name) IN ({marks}) OR lower(tbl_name) IN ({marks})",
                  tables + tables).fetchone():
        return None  # Unqualified legacy readers must not see a temp shadow.
    schema = list(db.execute(f"SELECT rowid,type,name,tbl_name,rootpage,sql FROM main.sqlite_master "
                             f"WHERE lower(name) IN ({marks}) OR lower(tbl_name) IN ({marks}) ORDER BY rowid", tables + tables))
    ordinary = {row[2].lower() for row in schema if row[1] == "table" and isinstance(row[5], str)
                and "VIRTUAL TABLE" not in row[5].upper() and "WITHOUT ROWID" not in row[5].upper()}
    if not set(tables) <= ordinary:
        return None  # Missing, attached-only, virtual and view inputs are not reused.
    digest = hashlib.sha256(b"RECOVERY_LINKS_EXACT_DB_V1")

    def atom(value):
        if value is None:
            kind, raw = b"n", b""
        elif type(value) is int:
            kind, raw = b"i", str(value).encode("ascii")
        elif type(value) is float:
            kind, raw = b"f", struct.pack(">d", value)
        elif type(value) is str:
            kind, raw = b"s", value.encode("utf-8")
        elif type(value) is bytes:
            kind, raw = b"b", value
        else:
            raise graph.GraphError("unsupported retained history storage type")
        digest.update(kind + len(raw).to_bytes(8, "big"))
        digest.update(raw)

    atom(len(schema))
    for row in schema:
        for value in row:
            atom(value)
    for table in tables:
        columns = list(db.execute(f"PRAGMA main.table_xinfo({table})"))
        if any(row[1].lower() in {"rowid", "_rowid_", "oid"} for row in columns):
            return None
        atom(table)
        cursor = db.execute(f"SELECT rowid,* FROM main.{table} ORDER BY rowid")
        atom(len(cursor.description))
        for column in cursor.description:
            atom(column[0])
        count = 0
        for row in cursor:
            count += 1
            for value in row:
                atom(value)
        atom(count)
    return ("RECOVERY_LINKS_EXACT_DB_V1", digest.hexdigest())


def recovery_links(db):
    """Immutable historical reconciliation, not a current workspace comparison."""
    owned_snapshot = not db.in_transaction
    if owned_snapshot:
        db.execute("BEGIN")
    try:
        context = getattr(graph, "_HISTORY_REUSE", None)
        cache = context.get() if context is not None else None
        key = _recovery_history_fingerprint(db) if cache is not None else None
        if key is not None and key in cache:
            return copy.deepcopy(cache[key])
        reusable = [True]
        result = _recovery_links_snapshot(db, reusable=reusable)
        if key is not None and reusable[0]:
            preserved = copy.deepcopy(result)
            if len(cache) >= 2:
                cache.pop(next(iter(cache)))
            cache[key] = preserved
        return result
    finally:
        if owned_snapshot:
            db.rollback()


def _recovery_links_snapshot(db, *, reusable=None):
    from scripts.masterpiece import graph_scopes
    retained = graph_scopes.rows(db)
    by_id = {row["id"]: row for row in retained}
    graphs = {}

    def read_graph(row):
        # Historical graph identity includes the exact sequence and owner/head
        # witness, not just the graph digest. All links still prove their own
        # reviews, provenance and inverse effects against this read snapshot.
        request = graph.strict_json(row["request"])
        proposal = request.get("proposal") if isinstance(request, dict) else None
        if (not isinstance(proposal, dict) or "repair" in request
                or type(proposal.get("handoff")) is not str
                or type(proposal.get("seq")) is not int
                or type(proposal.get("graph_sha256")) is not str
                or type(request.get("handoff_head")) is not str):
            return historical_graph(db, row)  # Preserve repair/error semantics.
        key = (proposal["handoff"], proposal["seq"],
               proposal["graph_sha256"], request["handoff_head"])
        if key not in graphs:
            graphs[key] = historical_graph(db, row)  # Replays the whole chain.
        return graphs[key]

    links = {}
    for row in retained:
        request = graph.strict_json(row["request"])
        if reusable is not None:
            proposal = request.get("proposal") if isinstance(request, dict) else None
            capsule = proposal.get("capsule") if isinstance(proposal, dict) else None
            if not isinstance(capsule, dict) or "generation" in capsule:
                reusable[0] = False  # Generator proof reads external artifacts; always replay it.
        if "recovery" not in request or row["closure"] is None:
            continue
        closure = graph.strict_json(row["closure"])
        proof = closure.get("restoration")
        if proof is None:
            continue  # A partial/abandoned continuation is not reconciliation.
        recovery = request["recovery"]
        if (row["response"] is None or not policy.review(graph.strict_json(row["response"]), request, row["request_sha"])
                or closure.get("application", {}).get("state") != "MATCHES_PROPOSAL"
                or proof != {"recovery_sha256": graph.digest(recovery), "restored_images": recovery["restored_images"],
                             "capsule_sha256": graph.digest(request["proposal"]["capsule"])}):
            raise graph.GraphError("invalid historical recovery restoration proof")
        root = by_id.get(recovery["root_scope"])
        if root is None or root["request_sha"] != recovery["root_request_sha256"]:
            raise graph.GraphError("historical recovery root changed")
        root_request = graph.strict_json(root["request"])
        expected = {c["path"]: c["before"] for c in root_request["proposal"]["capsule"]["changes"]}
        if "recovery" in root_request or expected != recovery["restored_images"]:
            raise graph.GraphError("historical recovery inverse identity changed")
        chain, cursor = [], row
        seen = set()
        while True:
            if cursor["id"] in seen:
                raise graph.GraphError("recovery continuation cycle")
            seen.add(cursor["id"])
            req = graph.strict_json(cursor["request"])
            if "recovery" not in req:
                if cursor["id"] != root["id"]:
                    raise graph.GraphError("recovery continuation escaped its root")
                break
            rel = req["recovery"]
            origin = by_id.get(rel["origin_scope"])
            if (rel["root_scope"] != root["id"] or origin is None or origin["closure"] is None
                    or (origin["request_sha"], origin["response_sha"], origin["closure_sha"]) !=
                       (rel["origin_sha256"], rel["origin_review_sha256"], rel["origin_closure_sha256"])
                    or cursor["response"] is None or not policy.review(graph.strict_json(cursor["response"]), req, cursor["request_sha"])):
                raise graph.GraphError("recovery continuation provenance changed")
            origin_request = graph.strict_json(origin["request"])
            if (origin["response"] is None or not policy.review(graph.strict_json(origin["response"]), origin_request, origin["request_sha"])
                    or any(req["proposal"][key] != origin_request["proposal"][key] for key in ("task", "owner", "handoff"))):
                raise graph.GraphError("recovery origin approval or ownership changed")
            _historical_inverse(db, cursor, root, origin, retained, read_graph)
            chain.append({"scope": cursor["id"], "request": cursor["request_sha"],
                          "review": cursor["response_sha"], "closure": cursor["closure_sha"]})
            cursor = origin
        links[row["id"]] = {"root": root["id"], "origin": recovery["origin_scope"], "chain": chain,
                           "restored_images": expected}
    return links


def recovery_epoch(db):
    links = recovery_links(db)
    present = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone()
    if links and present is None:
        raise graph.GraphError("recovery attempt mapping disappeared")
    if present is not None:
        if {row["name"] for row in db.execute("PRAGMA table_info(graph_attempt_epochs)")} != {"attempt", "epoch"}:
            raise graph.GraphError("partial recovery attempt mapping schema")
        mappings = {row["attempt"]: row["epoch"] for row in db.execute("SELECT attempt,epoch FROM graph_attempt_epochs")}
        if set(mappings) != {row[0] for row in db.execute("SELECT id FROM attempts")}:
            raise graph.GraphError("recovery attempt mapping is partial or orphaned")
        prefix, allowed = {}, {graph.digest({})}
        for key, value in links.items():
            prefix[key] = value
            allowed.add(graph.digest(prefix))
        if any(epoch not in allowed for epoch in mappings.values()):
            raise graph.GraphError("attempt names an unknown recovery generation")
    return graph.digest(links)


def ensure_attempt_epochs(db):
    """Explicit recovery request initializes additive mappings, never read-only status."""
    present = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone()
    if present is None:
        if recovery_links(db):
            raise graph.GraphError("recovery attempt mapping missing after recovery")
        initial = recovery_epoch(db)
        db.execute("CREATE TABLE graph_attempt_epochs (attempt TEXT PRIMARY KEY, epoch TEXT NOT NULL)")
        db.execute("INSERT INTO graph_attempt_epochs SELECT id,? FROM attempts", (initial,))


def attempt_epoch(db, identifier):
    present = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone()
    if present is None:
        if recovery_links(db):
            raise graph.GraphError("recovery attempt mapping disappeared")
        return recovery_epoch(db)
    recovery_epoch(db)  # Validate the complete mapping, including empty/orphaned stores.
    row = db.execute("SELECT epoch FROM graph_attempt_epochs WHERE attempt=?", (identifier,)).fetchone()
    if row is None:
        raise graph.GraphError("attempt lacks retained recovery generation")
    return row["epoch"]


def recovery_source_binding(directory, origin_id):
    from scripts.masterpiece import graph_scopes
    with runtime.connect(directory) as db:
        row = next((row for row in graph_scopes.rows(db) if row["id"] == origin_id), None)
        if row is None:
            raise graph.GraphError("recovery origin disappeared")
        value = historical_graph(db, row)
    return inverse_source_binding(value, row, workspace.snapshot(graph.ROOT))


def recovery_recommendation(directory, *, invalid_graph=False):
    """Primary preparation recommendation only; never permission to restore."""
    from scripts.masterpiece import graph_scopes
    with runtime.connect(directory) as db:
        if not handoffs.schema_ready(db):
            return None
        record = handoffs.current_record(db)
        live = [row["id"] for row in db.execute("SELECT id,process_group FROM attempts") if runtime.group_alive(row["process_group"])]
        if live:
            return {"action": "OBSERVE_EXISTING_EXECUTION", "attempts": live, "automatic_restart": False,
                    "implementation_authority": False, "completion_authority": False}
        if record is None or graph_scopes.opened(db) is not None:
            return None
        for row in reversed(graph_scopes.rows(db)):
            req = graph.strict_json(row["request"])
            p = req["proposal"]
            if (p["handoff"], p["task"], p["owner"]) != (record["id"], record["node"], record["owner"]):
                continue
            closure = graph.strict_json(row["closure"])
            state = closure.get("application", closure.get("observed", {}).get("conformance", {})).get("state")
            if state == "NOT_APPLIED":
                continue
            if (row["response"] is None or not policy.review(graph.strict_json(row["response"]), req, row["request_sha"])
                    or state not in {"MATCHES_PROPOSAL", "PARTIALLY_APPLIED", "DIVERGED"}):
                return {"action": "RECONCILE_UNKNOWN_SCOPE_HISTORY", "origin_scope": row["id"],
                        "node": record["node"], "implementation_authority": False, "completion_authority": False}
            if not invalid_graph and state == "MATCHES_PROPOSAL":
                return None
            if "recovery" in req and closure.get("restoration"):
                return {"action": "RECONCILE_PRESERVED_OUTSIDE_STATE", "origin_scope": row["id"],
                        "node": record["node"], "implementation_authority": False, "completion_authority": False}
            return {"action": "PREPARE_EXACT_RECOVERY", "origin_scope": row["id"],
                    "node": record["node"], "handoff": record["id"], "owner": record["owner"], "seq": record["seq"],
                    "recovery_source_binding": inverse_source_binding(historical_graph(db, row), row, workspace.snapshot(graph.ROOT)),
                    "implementation_authority": False, "completion_authority": False}
    return None
