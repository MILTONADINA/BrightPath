"""Durable exact engineering scopes. No arbitrary executor or completion authority."""
import hashlib
import json
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece.graph_tasks import CAPTURE_TASK


def rows(db):
    if db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_scopes'").fetchone() is None:
        return []
    result = [dict(row) for row in db.execute("SELECT * FROM graph_scopes ORDER BY rowid")]
    for row in result:
        for field in ("request", "response", "closure"):
            raw = row[field]
            if (raw is None) != (row[field + "_sha"] is None):
                raise graph.GraphError("partial scope record")
            if raw is not None and hashlib.sha256(raw.encode()).hexdigest() != row[field + "_sha"]:
                raise graph.GraphError("retained scope bytes changed")
        request = graph.strict_json(row["request"])
        if request["id"] != row["id"] or request["exclusions"] != policy.exclusions(request):
            raise graph.GraphError("retained scope identity or exclusions changed")
    if sum(row["closure"] is None for row in result) > 1:
        raise graph.GraphError("overlapping unclosed scope records")
    return result


def opened(db):
    return next((row for row in rows(db) if row["closure"] is None), None)


def assert_closed(db):
    if opened(db) is not None:
        raise graph.GraphError("close the retained scope explicitly before changing handoff ownership")


def witness(db):
    # Bind external authority state too: a source match alone is insufficient.
    return graph.digest({"bootstrap": bootstrap.latest(db), "findings": bootstrap.finding_inventory(db),
                         "attempts": [dict(row) for row in db.execute("SELECT * FROM attempts ORDER BY rowid")],
                         "recovery_epoch": repairs.recovery_epoch(db),
                         "attempt_epochs": [tuple(row) for row in db.execute("SELECT * FROM graph_attempt_epochs ORDER BY rowid")]
                             if db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone() else None})


def ownership(record, owner, identifier, seq):
    handoffs.owner_name(owner)
    if type(seq) is not int or seq < 0:
        raise graph.GraphError("scope sequence must be a nonnegative integer")
    if record is None or (record["owner"], record["id"], record["seq"]) != (owner, identifier, seq):
        raise graph.GraphError("scope handoff ownership/sequence changed")


def eligible(directory, proposal, *, review_round=None):
    from scripts.masterpiece import graph_controller
    selected = graph_controller.next_work(directory, include_scope=False, review_round=review_round)
    if (selected["action"] != "RESUME_HANDOFF" or selected["node"] != proposal["task"]
            or selected["handoff"]["id"] != proposal["handoff"]):
        raise graph.GraphError("current graph prerequisites do not admit implementation scope")


def create(directory, owner, identifier, seq, reviewer, proposal, *, repair=None, recovery=None, review_round=None):
    if repair is not None and recovery is not None:
        raise graph.GraphError("repair and inverse recovery are separate authorities")
    directory = runtime.safe_directory(directory)
    handoffs.owner_name(reviewer)
    if owner == reviewer:
        raise graph.GraphError("independent scope review cannot be self-review")
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            assert_closed(db)
            record = handoffs.current_record(db)
            ownership(record, owner, identifier, seq)
            authority = witness(db)
        current = workspace.snapshot(graph.ROOT)
        recovered = None
        if recovery is None:
            value = graph.build()
            binding = runtime.binding(value)
            policy.candidate(proposal, value, binding, record, current)
            from scripts.masterpiece import graph_admission
            if 'ordered_setup' in proposal:
                if not graph_admission._native_ordered(directory, proposal):
                    raise graph.GraphError('fresh ordered scope requires its real finite-stage producer')
            elif proposal['task'] != CAPTURE_TASK and repair is None:
                graph_admission.proposal_task_start(directory, proposal, current=True, fresh=True)
            if proposal["task"] == CAPTURE_TASK:
                from scripts.masterpiece import graph_blueprint_capture as blueprint_capture
                blueprint_capture.scope_provenance(directory, proposal)
        else:
            recovered = repairs.validate_recovery(directory, proposal, record, current, recovery)
            value = recovered["historical_graph"]
            binding = (repairs.product_inverse_source(value, recovered['root_request_sha256'], current)
                if proposal['kind'] == 'PRODUCT_RECOVERY_PROPOSAL_V1' else runtime.inverse_binding(value))
            with runtime.connect(directory, writable=True) as db:
                db.execute("BEGIN IMMEDIATE")
                repairs.ensure_attempt_epochs(db)
                authority = witness(db)
        request = {"id": str(uuid.uuid4()), "reviewer": reviewer, "proposal": proposal,
                   "handoff_head": record["head_sha"], "authority_witness": authority, "exclusions": policy.EXCLUSIONS}
        if proposal.get("kind") in policy.PRODUCT_PROPOSALS:
            if repair is not None or recovery is not None:
                raise graph.GraphError("product correction uses independently reviewed exact inverse then fresh admission")
            from scripts.masterpiece import graph_admission
            specification = proposal["kind"] == "SPECIFICATION_PROPOSAL_V1"
            request.update(kind="SPECIFICATION_SCOPE_V1" if specification else "PRODUCT_SCOPE_V1",
                           exclusions=policy.SPECIFICATION_EXCLUSIONS if specification else policy.PRODUCT_EXCLUSIONS,
                           product_authority=graph_admission.product_authority(directory, proposal, review_round=review_round))
        if recovery is not None:
            request["recovery"] = recovered
            if proposal['kind'] == 'PRODUCT_RECOVERY_PROPOSAL_V1':
                request.update(kind='PRODUCT_INVERSE_V1', exclusions=policy.PRODUCT_EXCLUSIONS)
        elif repair is None:
            eligible(directory, proposal, review_round=policy.canonical_review_reference(request, review_round))
        else:
            request["repair"] = repairs.validate(directory, proposal, record, value, current, repair)
        raw = json.dumps(request, sort_keys=True, separators=(",", ":"))
        sha = hashlib.sha256(raw.encode()).hexdigest()
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            assert_closed(db)
            if witness(db) != authority or handoffs.current_record(db)["head_sha"] != record["head_sha"]:
                raise graph.GraphError("authority changed during scope request")
            if repair is not None:
                repairs.replay(directory, request, proposal, record, value, current, request["id"])
            if recovery is not None:
                repairs.replay_recovery(directory, request, record, current, request["id"])
            if policy.product_request(request):
                graph_admission.replay_product(directory, request, current=True)
            if binding != source_binding(request) or current != workspace.snapshot(graph.ROOT):
                raise graph.GraphError("source/workspace changed during scope request")
            db.execute("CREATE TABLE IF NOT EXISTS graph_scopes (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT, closure TEXT, closure_sha TEXT)")
            db.execute("INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,NULL,NULL)", (request["id"], raw, sha))
        return {"state": "SCOPE_REVIEW_PENDING", "request": request, "request_sha256": sha,
                "implementation_authority": False, "completion_authority": False}


def source_binding(request):
    if request.get('kind') == 'PRODUCT_INVERSE_V1':
        return repairs.product_inverse_source(request['recovery']['historical_graph'],
            request['recovery']['root_request_sha256'], workspace.snapshot(graph.ROOT))
    return runtime.inverse_binding(request["recovery"]["historical_graph"]) if "recovery" in request else runtime.binding(graph.build())


def current_source_binding(directory, identifier):
    with runtime.connect(directory) as db:
        row = opened(db)
    if row is None or row["id"] != identifier:
        raise graph.GraphError("recovery source ownership changed")
    return source_binding(graph.strict_json(row["request"]))


def inspect(directory, row):
    request = graph.strict_json(row["request"])
    proposal = request["proposal"]
    with runtime.connect(directory) as db:
        record = handoffs.current_record(db)
        if (record is None or record["id"] != proposal["handoff"] or record["owner"] != proposal["owner"]
                or record["head_sha"] != request["handoff_head"] or witness(db) != request["authority_witness"]):
            raise graph.GraphError("scope ownership/checkpoint or prerequisite witness changed")
    observation_binding = source_binding(request) if "recovery" in request else None
    current = workspace.snapshot(graph.ROOT)
    conformance = workspace.compare(proposal["baseline"], proposal["capsule"], current)
    if 'task_start' in proposal:
        from scripts.masterpiece import graph_admission
        graph_admission.proposal_task_start(directory, proposal, current=conformance['state'] == 'NOT_APPLIED')
    if policy.product_request(request):
        from scripts.masterpiece import graph_admission
        graph_admission.replay_product(directory, request, current=conformance["state"] == "NOT_APPLIED")
    if conformance["state"] == "DIVERGED":
        raise graph.GraphError("scope workspace diverged: " + ", ".join(conformance["violations"][:10]))
    if conformance["state"] == "NOT_APPLIED":
        if proposal["source_binding"] != source_binding(request):
            raise graph.GraphError("scope source changed before implementation")
        if "recovery" in request:
            repairs.replay_recovery(directory, request, record, current, row["id"])
        elif "repair" in request:
            repairs.replay(directory, request, proposal, record, graph.build(), current, row["id"])
        else:
            eligible(directory, proposal, review_round=policy.canonical_review_reference(request))
    if row["response"] is None:
        state = "SCOPE_REVIEW_PENDING"
    elif not policy.review(graph.strict_json(row["response"]), request, row["request_sha"]):
        state = "SCOPE_REVIEW_REJECTED"
    else:
        state = {"NOT_APPLIED": "IMPLEMENT_EXACT_SCOPE", "MATCHES_PROPOSAL": "VERIFY_SCOPED_CHANGE",
                 "PARTIALLY_APPLIED": "RECONCILE_PARTIAL_SCOPE"}[conformance["state"]]
    if "recovery" in request:
        state = {"IMPLEMENT_EXACT_SCOPE": "IMPLEMENT_EXACT_RECOVERY", "VERIFY_SCOPED_CHANGE": "VERIFY_RECOVERED_WORKSPACE",
                 "RECONCILE_PARTIAL_SCOPE": "RECONCILE_PARTIAL_RECOVERY"}.get(state, state)
    if conformance["state"] == "NOT_APPLIED" and "repair" in request:
        repairs.replay(directory, request, proposal, record, graph.build(), current, row["id"])
    if current != workspace.snapshot(graph.ROOT):
        raise graph.GraphError("workspace changed during scope observation")
    if conformance["state"] == "NOT_APPLIED" and proposal["source_binding"] != source_binding(request):
        raise graph.GraphError("source changed during scope observation")
    if observation_binding is not None and observation_binding != source_binding(request):
        raise graph.GraphError("recovery source changed during observation")
    if proposal["task"] == CAPTURE_TASK and "recovery" not in request:
        from scripts.masterpiece import graph_blueprint_capture as blueprint_capture
        blueprint_capture.scope_provenance(directory, proposal)
    # Terminal reread closes concurrent checkpoint/evidence changes during capture.
    with runtime.connect(directory) as db:
        if opened(db) != row or handoffs.current_record(db)["head_sha"] != request["handoff_head"] or witness(db) != request["authority_witness"]:
            raise graph.GraphError("scope authority changed during observation")
    return {"state": state, "scope": row["id"], "node": proposal["task"], "owner": proposal["owner"],
            "conformance": conformance, "request_sha256": row["request_sha"], "review_sha256": row["response_sha"],
            "write_paths": [item["path"] for item in proposal["capsule"]["changes"]],
            **({"recovery_source_binding": observation_binding} if "recovery" in request else {}),
            "implementation_authority": state in {"IMPLEMENT_EXACT_SCOPE", "IMPLEMENT_EXACT_RECOVERY"}, "completion_authority": False,
            "exclusions": policy.exclusions(request)}


def observe(directory):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        row = opened(db)
    if row is None:
        return {"state": "NO_OPEN_SCOPE", "implementation_authority": False, "completion_authority": False}
    try:
        return inspect(directory, row)
    except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as error:
        return {"state": "SCOPE_REVALIDATION_REQUIRED", "scope": row["id"], "reason": str(error),
                "implementation_authority": False, "completion_authority": False}


def record_review(directory, identifier, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    if path.parent != directory or path != runtime.checked_file(directory, path.name):
        raise graph.GraphError("review artifact must be directly inside retained private evidence")
    raw = path.read_bytes()
    if len(raw) > 1024 * 1024 or hashlib.sha256(raw).hexdigest() != review_sha:
        raise graph.GraphError("independent scope review artifact hash/size mismatch")
    response = graph.strict_json(raw)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        with runtime.connect(directory) as db:
            row = opened(db)
        if row is None or (row["id"], row["request_sha"]) != (identifier, request_sha):
            raise graph.GraphError("scope request changed or already closed")
        request = graph.strict_json(row["request"])
        accepted = policy.review(response, request, request_sha)
        if row["response"] is not None:
            if row["response_sha"] != review_sha or row["response"].encode() != raw:
                raise graph.GraphError("independent response is already retained; cannot replace it")
            return observe(directory)
        if accepted:
            state = inspect(directory, row)
            if state["conformance"]["state"] != "NOT_APPLIED":
                raise graph.GraphError("cannot approve changes already applied before review")
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            if opened(db) != row:
                raise graph.GraphError("scope changed before retaining review")
            if accepted:
                if witness(db) != request["authority_witness"] or handoffs.current_record(db)["head_sha"] != request["handoff_head"]:
                    raise graph.GraphError("scope authority changed before activation")
                if "repair" in request:
                    repairs.replay(directory, request, request["proposal"], handoffs.current_record(db),
                                   graph.build(), request["proposal"]["baseline"], row["id"])
                if "recovery" in request:
                    repairs.replay_recovery(directory, request, handoffs.current_record(db),
                                            request["proposal"]["baseline"], row["id"])
                if policy.product_request(request):
                    from scripts.masterpiece import graph_admission
                    graph_admission.replay_product(directory, request, current=True)
                if (request["proposal"]["baseline"] != workspace.snapshot(graph.ROOT)
                        or request["proposal"]["source_binding"] != source_binding(request)):
                    raise graph.GraphError("original scope baseline changed before activation")
            db.execute("UPDATE graph_scopes SET response=?,response_sha=? WHERE id=? AND response IS NULL",
                       (raw.decode(), review_sha, identifier))
        return observe(directory)


def close(directory, owner, identifier, seq, scope_id, reason):
    directory = runtime.safe_directory(directory)
    handoffs.text(reason, "nonterminal scope close reason")
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        observed = observe(directory)
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            record = handoffs.current_record(db)
            ownership(record, owner, identifier, seq)
            row = opened(db)
            if row is None:
                prior = next((item for item in rows(db) if item["id"] == scope_id), None)
                if (prior and prior["closure"] is not None
                        and graph.strict_json(prior["request"])["proposal"]["handoff"] == identifier):
                    return {"state": "SCOPE_CLOSED_NONTERMINAL", "scope": scope_id, "reused": True,
                            "implementation_authority": False, "completion_authority": False,
                            "observation": graph.strict_json(prior["closure"])["observed"]}
            if row is None or row["id"] != scope_id or graph.strict_json(row["request"])["proposal"]["handoff"] != identifier:
                raise graph.GraphError("scope close ownership changed")
            proposal = graph.strict_json(row["request"])["proposal"]
            try:
                # Application history is not prerequisite or completion authority.
                # A failed check may revoke the witness without undoing the delta.
                terminal = workspace.snapshot(graph.ROOT)
                application = workspace.compare(proposal["baseline"], proposal["capsule"], terminal)
            except (graph.GraphError, OSError, ValueError) as error:
                application = {"state": "UNOBSERVED", "reason": str(error), "implementation_authority": False}
            request = graph.strict_json(row["request"])
            restoration = {}
            if ("recovery" in request and application["state"] == "MATCHES_PROPOSAL" and row["response"] is not None
                    and policy.review(graph.strict_json(row["response"]), request, row["request_sha"])):
                recovered = request["recovery"]
                if any(terminal["files"].get(path) != image for path, image in recovered["restored_images"].items()):
                    raise graph.GraphError("exact inverse did not restore every root target")
                restoration["restoration"] = {"recovery_sha256": graph.digest(recovered),
                                              "restored_images": recovered["restored_images"],
                                              "capsule_sha256": graph.digest(proposal["capsule"])}
            closure = json.dumps({**restoration, "reason": reason, "observed": observed, "handoff_head": record["head_sha"],
                                  "application": application,
                                  "completion_authority": False}, sort_keys=True)
            db.execute("UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=? AND closure IS NULL",
                       (closure, hashlib.sha256(closure.encode()).hexdigest(), scope_id))
            if restoration:
                repairs.recovery_epoch(db)  # Validate proof/generation in the same close transaction.
        return {"state": "SCOPE_CLOSED_NONTERMINAL", "scope": scope_id, "implementation_authority": False,
                "completion_authority": False, "observation": observed}
