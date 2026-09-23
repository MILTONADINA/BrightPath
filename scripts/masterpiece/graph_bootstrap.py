"""Operator-attested GRAPH-TASKS evidence. Not product or signed authority."""
import hashlib
import json
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece.graph_tasks import is_harness_task, is_capture_task

TASK = "GRAPH-TASKS"
CRITERIA = ["GE-TASKS-001", "GE-TASKS-002", "GE-TASKS-003", "GE-TASKS-004"]
EXCLUSIONS = ["product-approval", "blueprint-approval", "sweep-qualification", "full-graph-setup",
              "implementation-permission", "production-release", "authenticated-reviewer-identity"]
REQUEST_FIELDS = {"id", "task", "reviewer", "owner", "handoff", "seq", "head_sha", "graph_sha256",
                  "binding", "attempts", "criteria", "exclusions", "findings"}
RESPONSE_FIELDS = {"request_id", "request_sha256", "reviewer", "binding", "criteria", "findings",
                   "in_scope_limitations", "exclusions"}


def schema(db):
    return db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_bootstrap'").fetchone() is not None


def latest(db):
    if not schema(db):
        return None
    row = db.execute("SELECT * FROM graph_bootstrap ORDER BY rowid DESC LIMIT 1").fetchone()
    return dict(row) if row else None


def finding_inventory(db):
    retained = []
    for row in db.execute("SELECT id FROM graph_handoffs ORDER BY rowid"):
        record = handoffs.read_record(db, row["id"])
        if "GRAPH-SETUP" in record["finding_nodes"]:
            retained.extend({"handoff": record["id"], "node": record["node"], **finding}
                            for finding in record["findings"])
    return retained


def checks(directory, value):
    binding = runtime.binding(value)
    local = runtime.project(directory, value, binding)
    if local["live_process_attempts"] or any(item["state"] != "VERIFIED_LOCAL_CHECK" for item in local["checks"]):
        raise graph.GraphError("bootstrap requires current complete registered checks and no live workers")
    return binding, {item["id"]: item["attempt"] for item in local["checks"]}


def permitted_handoff(record, value):
    nodes, prerequisites, _ = graph.validate(value)
    node = nodes[TASK]
    if (node["authority"] != "engineering" or node["kind"] != "task"
            or node["payload"].get("package") != "GRAPH-SETUP"
            or prerequisites[TASK] - {key for key, item in nodes.items() if item["kind"] == "artifact"} != {"GRAPH-RUNTIME"}):
        raise graph.GraphError("bootstrap task authority/prerequisite contract changed")
    if record is None or record["released"]:
        raise graph.GraphError("bootstrap requires retained active engineering ownership")
    active = nodes.get(record["node"], {})
    setup = (active.get("authority") == "engineering"
             and active.get("kind") == "task"
             and active.get("payload", {}).get("package") == "GRAPH-SETUP")
    # Renew only this bootstrap prerequisite, not the descendant's semantics
    # or implementation permission. Graph construction validates the generated
    # closed Blueprint catalogue before this predicate is reached.
    reconciliation = product_tasks.is_reconciliation_task(active)
    if not (setup or reconciliation or product_tasks.is_development_task(active) or is_capture_task(active) or is_harness_task(active)):
        raise graph.GraphError("bootstrap cannot borrow product or owner authority")
    pending, seen = [record["node"]], set()
    while pending:
        key = pending.pop()
        if key not in seen:
            seen.add(key)
            pending.extend(prerequisites[key])
    if TASK not in seen:
        raise graph.GraphError("active handoff does not depend on bootstrap task")


def validate_request(request):
    if not isinstance(request, dict) or set(request) != REQUEST_FIELDS or request["task"] != TASK:
        raise graph.GraphError("invalid fixed-task bootstrap request")
    if str(uuid.UUID(request["id"])) != request["id"]:
        raise graph.GraphError("invalid bootstrap nonce")
    for key in ("owner", "reviewer"):
        handoffs.owner_name(request[key])
    if request["owner"] == request["reviewer"]:
        raise graph.GraphError("bootstrap forbids self-review identity")
    if type(request["seq"]) is not int or request["seq"] < 0:
        raise graph.GraphError("invalid review handoff sequence")
    if request["criteria"] != CRITERIA or request["exclusions"] != EXCLUSIONS:
        raise graph.GraphError("bootstrap scope/criterion inventory changed")


def validate_response(response, request, request_sha):
    if not isinstance(response, dict) or set(response) != RESPONSE_FIELDS:
        raise graph.GraphError("invalid independent engineering review fields")
    if (response["request_id"] != request["id"] or response["request_sha256"] != request_sha
            or response["reviewer"] != request["reviewer"] or response["binding"] != request["binding"]
            or response["exclusions"] != EXCLUSIONS):
        raise graph.GraphError("independent review request/reviewer/source/scope mismatch")
    if not isinstance(response["criteria"], list):
        raise graph.GraphError("review criterion records required")
    ids = []
    for criterion in response["criteria"]:
        if not isinstance(criterion, dict) or set(criterion) != {"id", "boundary", "evidence", "falsifier"}:
            raise graph.GraphError("review requires inspected boundary, evidence and falsifier")
        ids.append(criterion["id"])
        for field in ("boundary", "evidence", "falsifier"):
            handoffs.text(criterion[field], f"review {field}")
    if ids != CRITERIA:
        raise graph.GraphError("missing, duplicate or changed review criteria")
    for field in ("findings", "in_scope_limitations"):
        if not isinstance(response[field], list):
            raise graph.GraphError("review findings/limitations must be explicit lists")
        for item in response[field]:
            handoffs.text(item, field)


def unchanged_handoff(record, request, *, transitions=()):
    # Replay read_record has already checked the complete event hash chain.
    if record is None or record["id"] != request["handoff"] or record["owner"] != request["owner"]:
        raise graph.GraphError("review handoff identity changed")
    if record["seq"] == request["seq"] and record["head_sha"] == request["head_sha"]:
        return
    previous, seq = request["head_sha"], request["seq"]
    for event in transitions:
        if event["previous_sha"] != previous or event["seq"] != seq + 1:
            raise graph.GraphError("review transition history is incomplete")
        if event["kind"] == "REBOUND":
            payload = graph.strict_json(event["payload"])
            snapshot = payload["graph"]
            if isinstance(snapshot, dict) and snapshot.get("kind") == "GRAPH_SNAPSHOT_ZLIB_V1":
                decoder = getattr(handoffs, "unpack_snapshot", None)
                if not callable(decoder):
                    raise graph.GraphError("retained graph decoder unavailable; restore its exact implementation")
                snapshot = decoder(snapshot)
            if (payload["source_binding"] != request["binding"] or graph.digest(snapshot) != request["graph_sha256"]
                    or payload["selection"]["node"] != record["node"]):
                raise graph.GraphError("rebind differs from reviewed source/task")
        elif event["kind"] != "RELEASED":
            raise graph.GraphError("review is older than the handoff checkpoint; re-review required")
        previous, seq = event["sha"], event["seq"]
    if previous != record["head_sha"] or seq != record["seq"]:
        raise graph.GraphError("review is older than the handoff checkpoint; re-review required")


def prepare(directory, owner, reviewer, identifier, seq, *, retry=False):
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(owner)
    handoffs.owner_name(reviewer)
    if type(seq) is not int or seq < 0:
        raise graph.GraphError("expected review sequence must be a nonnegative integer")
    with runtime.lease(directory):
        value = graph.build()
        binding, attempts = checks(directory, value)
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            record = handoffs.current_record(db)
            permitted_handoff(record, value)
            if (record["id"], record["owner"], record["seq"]) != (identifier, owner, seq):
                raise graph.GraphError("bootstrap handoff ownership/sequence changed")
            request = {"id": str(uuid.uuid4()), "task": TASK, "reviewer": reviewer, "owner": owner,
                       "handoff": identifier, "seq": seq, "head_sha": record["head_sha"],
                       "graph_sha256": graph.digest(value), "binding": binding, "attempts": attempts,
                       "criteria": CRITERIA, "exclusions": EXCLUSIONS, "findings": finding_inventory(db)}
            validate_request(request)
            previous = latest(db)
            if previous and not retry:
                retained = graph.strict_json(previous["request"])
                if retained == {**request, "id": retained["id"]} and previous["response"] is None:
                    return {"request": retained, "request_sha256": previous["request_sha"], "reused": True}
                raise graph.GraphError("prior review retained; explicit --retry required for a new request")
            if binding != runtime.binding(graph.build()):
                raise graph.GraphError("source changed during bootstrap preparation")
            db.execute("CREATE TABLE IF NOT EXISTS graph_bootstrap (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT)")
            sha = graph.digest(request)
            db.execute("INSERT INTO graph_bootstrap VALUES (?,?,?,NULL,NULL)", (request["id"], json.dumps(request), sha))
        return {"request": request, "request_sha256": sha, "reused": False}


def replay(directory, value, row, record, findings, transitions=()):
    request = graph.strict_json(row["request"])
    validate_request(request)
    if graph.digest(request) != row["request_sha"] or request["id"] != row["id"]:
        raise graph.GraphError("bootstrap request altered")
    if request["findings"] != findings:
        raise graph.GraphError("setup findings changed after review request; re-review required")
    binding, attempts = checks(directory, value)
    if (request["binding"] != binding or request["graph_sha256"] != graph.digest(value)
            or request["attempts"] != attempts):
        raise graph.GraphError("bootstrap source or exact check attempts are stale")
    unchanged_handoff(record, request, transitions=transitions)
    if row["response"] is None:
        return {"state": "REVIEW_PENDING", "request": request, "request_sha256": row["request_sha"]}
    raw = row["response"].encode()
    if hashlib.sha256(raw).hexdigest() != row["response_sha"]:
        raise graph.GraphError("review response altered")
    response = graph.strict_json(raw)
    validate_response(response, request, row["request_sha"])
    if response["findings"] or response["in_scope_limitations"]:
        return {"state": "REVIEW_REJECTED", "findings": response["findings"], "limitations": response["in_scope_limitations"]}
    return {"state": "CURRENT_ENGINEERING_EVIDENCE", "id": TASK, "request_id": request["id"],
            "review_sha256": row["response_sha"], "binding": binding,
            "authority": "operator-attested engineering review plus replayed local checks", "exclusions": EXCLUSIONS}


def observe(directory, value=None):
    directory = runtime.safe_directory(directory)
    value = value or graph.build()
    try:
        with runtime.connect(directory) as db:
            row = latest(db)
            if row is None:
                return {"state": "NOT_ADMITTED", "reason": "no bootstrap review requested"}
            request = graph.strict_json(row["request"])
            record = handoffs.read_record(db, request["handoff"])
            transitions = list(db.execute("SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? ORDER BY seq",
                                          (record["id"], request["seq"])))
            findings = finding_inventory(db)
        result = replay(directory, value, row, record, findings, transitions)
        if request["binding"] != runtime.binding(graph.build()):
            raise graph.GraphError("source changed during bootstrap admission")
        with runtime.connect(directory) as db:
            if (latest(db) != row or handoffs.read_record(db, record["id"])["head_sha"] != record["head_sha"]
                    or finding_inventory(db) != findings):
                raise graph.GraphError("review history changed during admission")
        return result
    except (ValueError, OSError, KeyError, TypeError) as error:
        return {"state": "NOT_ADMITTED", "reason": str(error)}


def record_review(directory, identifier, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    path = runtime.checked_file(directory, path.name) if path.parent == directory else None
    if path is None:
        raise graph.GraphError("review input must be a regular file directly in the private evidence directory")
    raw = path.read_bytes()
    if len(raw) > 256 * 1024 or hashlib.sha256(raw).hexdigest() != review_sha:
        raise graph.GraphError("review size or pinned digest mismatch")
    response = graph.strict_json(raw)
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute("BEGIN IMMEDIATE")
        row = latest(db)
        if row is None or row["id"] != identifier or row["request_sha"] != request_sha or row["response"] is not None:
            raise graph.GraphError("review request changed or response already retained")
        request = graph.strict_json(row["request"])
        validate_request(request)
        validate_response(response, request, request_sha)
        value = graph.build()
        active = handoffs.current_record(db)
        permitted_handoff(active, value)
        unchanged_handoff(active, request)
        replay(directory, value, row, active, finding_inventory(db))
        if request["binding"] != runtime.binding(graph.build()):
            raise graph.GraphError("source changed before retaining independent review")
        db.execute("UPDATE graph_bootstrap SET response=?,response_sha=? WHERE id=? AND response IS NULL",
                   (raw.decode(), review_sha, identifier))
    return observe(directory)
