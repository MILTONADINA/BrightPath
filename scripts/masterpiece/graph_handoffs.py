"""Durable graph review handoffs; checkpoints never certify completion."""
from __future__ import annotations

import json
import base64
import hashlib
import zlib
import re
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime


# Transport bounds for this version only; existing 8 MiB activity records remain
# unchanged. Decoding restores the exact original graph and grants no authority.
SNAPSHOT_KIND = "GRAPH_SNAPSHOT_ZLIB_V1"
SNAPSHOT_ENCODED_LIMIT = 4 * 1024 * 1024
SNAPSHOT_COMPRESSED_LIMIT = 3 * 1024 * 1024
SNAPSHOT_EXPANDED_LIMIT = 32 * 1024 * 1024
HANDOFF_RECORD_LIMIT = 8 * 1024 * 1024


def pack_snapshot(value):
    graph.validate(value)
    raw = json.dumps(value, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False, allow_nan=False).encode()
    if len(raw) > SNAPSHOT_EXPANDED_LIMIT:
        raise graph.GraphError("graph snapshot exceeds its declared expanded transport bound")
    compressed = zlib.compress(raw, 9)
    if len(compressed) > SNAPSHOT_COMPRESSED_LIMIT:
        raise graph.GraphError("graph snapshot exceeds its declared compressed transport bound")
    encoded = base64.b64encode(compressed).decode("ascii")
    if len(encoded) > SNAPSHOT_ENCODED_LIMIT:
        raise graph.GraphError("graph snapshot exceeds its declared encoded transport bound")
    return {"schema_version": 1, "kind": SNAPSHOT_KIND, "uncompressed_bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(), "data_base64": encoded,
            "compressed_bytes": len(compressed), "compressed_sha256": hashlib.sha256(compressed).hexdigest()}


def unpack_snapshot(value):
    # Historical raw snapshots remain byte-addressed by their original record.
    if isinstance(value, dict) and value.get("kind") != SNAPSHOT_KIND:
        graph.validate(value)
        return value
    fields = {"schema_version", "kind", "uncompressed_bytes", "sha256", "data_base64",
              "compressed_bytes", "compressed_sha256"}
    if (not isinstance(value, dict) or set(value) != fields
            or type(value["schema_version"]) is not int or value["schema_version"] != 1
            or type(value["uncompressed_bytes"]) is not int
            or not 0 < value["uncompressed_bytes"] <= SNAPSHOT_EXPANDED_LIMIT
            or type(value["compressed_bytes"]) is not int
            or not 0 < value["compressed_bytes"] <= SNAPSHOT_COMPRESSED_LIMIT
            or not isinstance(value["compressed_sha256"], str) or not re.fullmatch(r"[0-9a-f]{64}", value["compressed_sha256"])
            or not isinstance(value["sha256"], str) or not re.fullmatch(r"[0-9a-f]{64}", value["sha256"])
            or not isinstance(value["data_base64"], str)
            or not 0 < len(value["data_base64"]) <= SNAPSHOT_ENCODED_LIMIT):
        raise graph.GraphError("invalid bounded graph snapshot envelope")
    try:
        compressed = base64.b64decode(value["data_base64"], validate=True)
        if (len(compressed) != value["compressed_bytes"]
                or hashlib.sha256(compressed).hexdigest() != value["compressed_sha256"]):
            raise graph.GraphError("graph snapshot compressed length or digest mismatch")
        decoder = zlib.decompressobj()
        raw = decoder.decompress(compressed, value["uncompressed_bytes"] + 1)
        if (len(raw) != value["uncompressed_bytes"] or not decoder.eof
                or decoder.unused_data or decoder.unconsumed_tail
                or hashlib.sha256(raw).hexdigest() != value["sha256"]):
            raise graph.GraphError("graph snapshot stream, length or digest mismatch")
        decoded = graph.strict_json(raw)
        graph.validate(decoded)
        if graph.digest(decoded) != value["sha256"]:
            raise graph.GraphError("graph snapshot does not retain canonical graph bytes")
        return decoded
    except (ValueError, UnicodeError, RecursionError, zlib.error) as failure:
        raise graph.GraphError("invalid graph snapshot transport: " + str(failure)) from failure


def snapshot_record_json(value):
    raw = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    if len(raw.encode()) > HANDOFF_RECORD_LIMIT:
        raise graph.GraphError("retained handoff snapshot exceeds the existing activity record bound")
    return raw


def create_tables(db):
    db.execute("CREATE TABLE IF NOT EXISTS graph_handoffs (id TEXT PRIMARY KEY, base TEXT NOT NULL, base_sha TEXT NOT NULL, seq INTEGER NOT NULL, head_sha TEXT NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS graph_handoff_events (handoff TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, previous_sha TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(handoff,seq))")
    db.execute("CREATE TABLE IF NOT EXISTS graph_handoff_cursor (singleton INTEGER PRIMARY KEY CHECK(singleton=1), handoff TEXT)")
    db.execute("INSERT OR IGNORE INTO graph_handoff_cursor (singleton,handoff) VALUES (1,NULL)")


def initialize(directory):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute("BEGIN IMMEDIATE")
        if schema_ready(db):
            current_record(db)
        else:
            create_tables(db)
    return {"handoff_storage": "INITIALIZED", "existing_attempts_preserved": True}


def schema_ready(db):
    names = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    expected = {"graph_handoffs", "graph_handoff_events", "graph_handoff_cursor"}
    if names & expected and not expected <= names:
        raise graph.GraphError("partial handoff schema; explicit repair required")
    return expected <= names


def text(value, label, maximum=8000):
    if not isinstance(value, str) or not value.strip() or len(value.encode("utf-8")) > maximum:
        raise graph.GraphError(f"invalid {label}")
    return value


def owner_name(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.:/-]{0,119}", value):
        raise graph.GraphError("invalid logical handoff owner")
    return value


def checkpoint_data(value, *, require_current_clauses=False):
    if not isinstance(value, dict) or set(value) != {"summary", "next_action", "findings"}:
        raise graph.GraphError("checkpoint requires summary, next_action and findings only; no completion flags")
    text(value["summary"], "checkpoint summary")
    text(value["next_action"], "checkpoint next action")
    if not isinstance(value["findings"], list):
        raise graph.GraphError("checkpoint findings must be a list")
    ids = set()
    known = None
    if require_current_clauses:
        from scripts.masterpiece.corpus_contract import extract_spec_clauses
        known = set(extract_spec_clauses(graph.read_source(graph.ROOT, "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md")[0]))
    for finding in value["findings"]:
        if not isinstance(finding, dict) or set(finding) != {"id", "clause", "detail"}:
            raise graph.GraphError("finding requires id, clause and detail only")
        identifier = owner_name(finding["id"])
        if identifier in ids:
            raise graph.GraphError("duplicate checkpoint finding")
        ids.add(identifier)
        if not isinstance(finding["clause"], str) or not re.fullmatch(r"INV-[A-Z]+-[0-9]{3}|NEW-CLAUSE", finding["clause"]):
            raise graph.GraphError("finding must name a normative clause or NEW-CLAUSE")
        if known is not None and finding["clause"] != "NEW-CLAUSE" and finding["clause"] not in known:
            raise graph.GraphError("unknown normative clause; record NEW-CLAUSE instead")
        text(finding["detail"], "finding detail")
    return value


def event_digest(handoff, seq, kind, payload, previous):
    return graph.digest({"handoff": handoff, "seq": seq, "kind": kind,
                         "payload": payload, "previous_sha": previous})


def finding_ancestors(snapshot, node):
    nodes, _, _ = graph.validate(snapshot)
    result = set()
    while node is not None:
        if node in result or node not in nodes:
            raise graph.GraphError("invalid handoff task ancestry")
        result.add(node)
        node = nodes[node]["payload"].get("package")
    return result


def read_record(db, identifier):
    row = db.execute("SELECT * FROM graph_handoffs WHERE id=?", (identifier,)).fetchone()
    if row is None:
        raise graph.GraphError("handoff record is missing")
    base = graph.strict_json(row["base"])
    if graph.digest(base) != row["base_sha"] or base["id"] != identifier:
        raise graph.GraphError("handoff base digest/identity mismatch")
    events = list(db.execute("SELECT * FROM graph_handoff_events WHERE handoff=? ORDER BY seq", (identifier,)))
    prior, findings, checkpoint, selection = row["base_sha"], {}, None, base["selection"]
    snapshot, source_binding, released = unpack_snapshot(base["graph"]), base["source_binding"], False
    finding_nodes = finding_ancestors(snapshot, selection["node"])
    for seq, event in enumerate(events, 1):
        payload = graph.strict_json(event["payload"])
        if (event["seq"] != seq or event["previous_sha"] != prior or released
                or event["sha"] != event_digest(identifier, seq, event["kind"], payload, prior)):
            raise graph.GraphError("handoff event history is incomplete, altered or follows release")
        if event["kind"] == "CHECKPOINT":
            checkpoint = checkpoint_data(payload)
            for finding in checkpoint["findings"]:
                if finding["id"] in findings and findings[finding["id"]] != finding:
                    raise graph.GraphError("checkpoint rewrites a retained finding")
                findings[finding["id"]] = finding
        elif event["kind"] == "REBOUND":
            if set(payload) != {"graph", "source_binding", "selection", "reason"}:
                raise graph.GraphError("invalid rebound event")
            snapshot, source_binding, selection = unpack_snapshot(payload["graph"]), payload["source_binding"], payload["selection"]
            finding_nodes.update(finding_ancestors(snapshot, selection["node"]))
            text(payload["reason"], "rebind reason")
        elif event["kind"] == "RELEASED":
            if set(payload) != {"reason"}:
                raise graph.GraphError("release is coordination only, not completion")
            text(payload["reason"], "release reason")
            released = True
        else:
            raise graph.GraphError("unregistered handoff event")
        prior = event["sha"]
    if row["seq"] != len(events) or row["head_sha"] != prior:
        raise graph.GraphError("handoff event head does not match retained history")
    graph.validate(snapshot)
    if selection["node"] != base["selection"]["node"] or selection["action"] != "REVIEW_OR_DECOMPOSE":
        raise graph.GraphError("handoff changed task or authority class")
    return {"id": identifier, "owner": base["owner"], "seq": row["seq"], "head_sha": prior,
            "node": selection["node"], "selection": selection, "graph": snapshot,
            "source_binding": source_binding, "checkpoint": checkpoint,
            "finding_nodes": sorted(finding_nodes),
            "findings": list(findings.values()), "released": released,
            "write_scope": [], "completion_authority": False}


def current_record(db):
    cursor = db.execute("SELECT handoff FROM graph_handoff_cursor WHERE singleton=1").fetchone()
    if cursor is None:
        raise graph.GraphError("handoff cursor is missing")
    if cursor["handoff"] is None:
        return None
    record = read_record(db, cursor["handoff"])
    if record["released"]:
        raise graph.GraphError("released handoff remains active")
    return record


def task_findings(db, node, finding_nodes=None):
    """An ownership release must not hide unresolved findings from the next agent."""
    findings = {}
    for header in db.execute("SELECT id,base FROM graph_handoffs ORDER BY rowid"):
        base = graph.strict_json(header["base"])
        if base["selection"]["node"] not in (finding_nodes or [node]):
            continue
        record = read_record(db, header["id"])
        for finding in record["findings"]:
            if finding["id"] in findings and findings[finding["id"]] != finding:
                raise graph.GraphError("handoff histories disagree on a retained task finding")
            findings[finding["id"]] = finding
    return list(findings.values())


def observe(directory, value=None):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        if not schema_ready(db):
            return {"storage": "NEEDS_INITIALIZATION", "active": None}
        record = current_record(db)
        if record is not None:
            record["findings"] = task_findings(db, record["node"], record["finding_nodes"])
    if record is None:
        return {"storage": "READY", "active": None}
    value = value or graph.build()
    changed = record["source_binding"] != runtime.binding(value)
    result = {key: item for key, item in record.items() if key not in {"graph", "head_sha"}}
    result["state"] = "REVALIDATION_REQUIRED" if changed else "RESUMABLE"
    result["impact"] = graph.impact(record["graph"], value) if changed else None
    return {"storage": "READY", "active": result}


def assert_no_processes(directory):
    if any(runtime.group_alive(row.get("process_group")) for row in runtime.rows(directory)):
        raise graph.GraphError("retained worker descendants prohibit handoff mutation")


def assign(directory, owner, *, expected_graph, review_round=None):
    from scripts.masterpiece import graph_controller
    owner = owner_name(owner)
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        assert_no_processes(directory)
        with runtime.connect(directory) as db:
            if not schema_ready(db):
                raise graph.GraphError("initialize handoff storage explicitly first")
            if current_record(db) is not None:
                raise graph.GraphError("an active handoff must be resumed, not replaced")
        selected = graph_controller.next_work(directory, review_round=review_round, include_handoff=False)
        if selected["action"] != "REVIEW_OR_DECOMPOSE" or selected["graph_sha256"] != expected_graph:
            raise graph.GraphError("selected work is stale or not eligible for review handoff")
        value = graph.build()
        if graph.digest(value) != expected_graph:
            raise graph.GraphError("graph changed before handoff assignment")
        identifier = str(uuid.uuid4())
        base = {"id": identifier, "owner": owner, "selection": selected, "graph": pack_snapshot(value),
                "source_binding": runtime.binding(value), "write_scope": [],
                "instructions": ["AGENTS.md", "docs/architecture/MASTERPIECE_WORKFLOW.md",
                                 "docs/architecture/ENGINEERING_GRAPH.md"]}
        if base["source_binding"] != selected["source_binding"]:
            raise graph.GraphError("source changed before handoff persistence")
        digest = graph.digest(base)
        serialized = snapshot_record_json(base)
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("INSERT INTO graph_handoffs VALUES (?,?,?,?,?)", (identifier, serialized, digest, 0, digest))
            updated = db.execute("UPDATE graph_handoff_cursor SET handoff=? WHERE singleton=1 AND handoff IS NULL", (identifier,))
            if updated.rowcount != 1:
                raise graph.GraphError("active handoff changed before assignment")
        return observe(directory, value)


def write_event(db, record, kind, payload):
    identifier, seq = record["id"], record["seq"] + 1
    digest = event_digest(identifier, seq, kind, payload, record["head_sha"])
    serialized = snapshot_record_json(payload) if kind == "REBOUND" else json.dumps(payload)
    db.execute("INSERT INTO graph_handoff_events VALUES (?,?,?,?,?,?)",
               (identifier, seq, kind, serialized, record["head_sha"], digest))
    updated = db.execute("UPDATE graph_handoffs SET seq=?,head_sha=? WHERE id=? AND seq=?",
                         (seq, digest, identifier, record["seq"]))
    if updated.rowcount != 1:
        raise graph.GraphError("handoff event CAS failed")
    if kind == "RELEASED":
        db.execute("UPDATE graph_handoff_cursor SET handoff=NULL WHERE singleton=1 AND handoff=?", (identifier,))
    return {"handoff": identifier, "seq": seq, "event": kind, "task_complete": False}


def rebind(directory, identifier, owner, expected_seq, *, expected_graph, reason, review_round=None):
    from scripts.masterpiece import graph_controller
    owner_name(owner)
    text(reason, "rebind reason")
    if type(expected_seq) is not int or expected_seq < 0:
        raise graph.GraphError("expected sequence must be a nonnegative integer")
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        assert_no_processes(directory)
        from scripts.masterpiece import graph_scopes
        with runtime.connect(directory) as db:
            graph_scopes.assert_closed(db)
        selected = graph_controller.next_work(directory, review_round=review_round, include_handoff=False)
        if selected["action"] != "REVIEW_OR_DECOMPOSE" or selected["graph_sha256"] != expected_graph:
            raise graph.GraphError("current prerequisites do not admit handoff rebinding")
        value = graph.build()
        current_binding = runtime.binding(value)
        if graph.digest(value) != expected_graph or current_binding != selected["source_binding"]:
            raise graph.GraphError("source changed before handoff rebinding")
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            record = current_record(db)
            if record is None or (record["id"], record["owner"], record["seq"]) != (identifier, owner, expected_seq):
                raise graph.GraphError("handoff identity, logical owner or sequence changed")
            if selected["node"] != record["node"]:
                raise graph.GraphError("rebinding cannot replace the selected task")
            return write_event(db, record, "REBOUND", {"graph": pack_snapshot(value), "source_binding": current_binding,
                                                       "selection": selected, "reason": reason})


def append(directory, identifier, owner, expected_seq, kind, payload):
    if type(expected_seq) is not int or expected_seq < 0:
        raise graph.GraphError("expected sequence must be a nonnegative integer")
    owner_name(owner)
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        assert_no_processes(directory)
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            record = current_record(db)
            if record is None or (record["id"], record["owner"], record["seq"]) != (identifier, owner, expected_seq):
                raise graph.GraphError("handoff identity, logical owner or sequence changed")
            if kind == "CHECKPOINT":
                checkpoint_data(payload, require_current_clauses=True)
                old = {finding["id"]: finding for finding in task_findings(db, record["node"], record["finding_nodes"])}
                if any(item["id"] in old and old[item["id"]] != item for item in payload["findings"]):
                    raise graph.GraphError("checkpoint cannot rewrite a retained finding")
            elif kind == "RELEASED":
                from scripts.masterpiece import graph_scopes
                graph_scopes.assert_closed(db)
                if not isinstance(payload, dict) or set(payload) != {"reason"}:
                    raise graph.GraphError("release requires a nonterminal reason only")
                text(payload["reason"], "release reason")
            else:
                raise graph.GraphError("event is not admitted by this handoff adapter")
            return write_event(db, record, kind, payload)
