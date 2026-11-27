"""Read-only graph adapters to existing canonical evidence authorities."""
from __future__ import annotations

from pathlib import Path

from scripts.masterpiece import control_plane as canonical
from scripts.masterpiece import convergence_decision
from scripts.masterpiece import engineering_graph as graph


def blueprint_review(root, round_dir):
    from scripts.masterpiece import graph_review_reference as references
    canonical.validate_blueprint_review_readiness(root)
    if round_dir is None:
        raise graph.GraphError("current independent Blueprint review round directory is required")
    expected = references.validate(round_dir) if isinstance(round_dir, dict) else None
    round_dir = Path(expected['round_dir'] if expected else references.normalize(round_dir))
    replay = canonical.validate_blueprint_review_receipt(root, round_dir, require_current_source=True)
    # The digest comes ONLY from process-evidence replay, never a graph input.
    receipt_sha = replay["receipt_sha256"]
    reference = references.validate({'round_dir': str(round_dir), 'receipt_sha256': receipt_sha})
    if expected is not None and reference != expected:
        raise graph.GraphError('canonical Blueprint review receipt identity changed; explicit rebind required')
    # The envelope identifies the captured process replay; anchor admission
    # instead consumes the external evidence digest authorized BY that replay.
    # These identities are distinct and neither comes from the caller.
    authorized_sha = replay['authorized_review_evidence_sha256']
    reconciled = canonical.validate_blueprint_reconciliation(
        root, mode="anchor", verified_review_execution_receipts=(authorized_sha,))
    return {"BLUEPRINT-SEMANTICS": {
        "authority": "canonical Blueprint process replay + anchor reconciliation",
        "review_id": replay["review_id"], "receipt_sha256": receipt_sha,
        "authorized_review_evidence_sha256": authorized_sha,
        "manifest_id": reconciled["manifest_id"], "source": replay["source"],
        references.KEY: reference,
        "_source_paths": canonical.load_reachable(root / canonical.CANONICAL_REACHABLE_PATH),
    }}


def convergence(root, evidence_dir=None):
    state_path = root / "scripts/masterpiece/state.json"
    state = canonical.validate_masterpiece_state(state_path, root, require_complete=False)
    control = state["masterpiece_control"]
    anchor = canonical.validate_anchor(control["active_anchor"]["path"])
    snapshot = canonical.require_clean_snapshot(root, explicit_paths=canonical.anchor_source_paths(anchor))
    inputs = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    if canonical.audit_input_fingerprint(inputs) != anchor["origin"]["audit_input_fingerprint"]:
        raise graph.GraphError("canonical anchor is historical; current audit inputs differ")
    repeats = control["qualified_repeats"]
    # Current-source qualification has stronger requirements than historical replay.
    if repeats:
        try:
            canonical.validate_qualification_receipt(
                root, repeats[-1]["round_dir"], control["active_anchor"]["path"],
                control["r122_reconciliation"]["path"], state_path)
        except canonical.ContractError:
            if evidence_dir is None:
                raise
            from scripts.masterpiece import graph_lifecycle
            replay = graph_lifecycle.validate_current_qualification_after_control_publication(evidence_dir,root)
            if replay['state']!=state or replay['anchor']!=anchor or replay['source']!=snapshot:
                raise graph.GraphError('current qualification lineage changed the aggregate or source')
    base = {"authority": "canonical current-state/anchor/qualification replay",
            "anchor_id": anchor["anchor_id"], "source_fingerprint": snapshot["fingerprint"],
            "_source_paths": [item["path"] for item in snapshot["manifest"]]}
    evidence = {"ZERO": dict(base)}
    if repeats:
        first = repeats[0]
        evidence["REPEAT-1"] = {**base, "round": first["round"],
                                "qualification_sha256": first["qualification_sha256"]}
        # INV-VERIFY-053: REPEAT-2 is a convergence gate, never a repeat count.
        # It exists only when the module decision is COMPLETE; the latest qualified
        # repeat is the evidence it cites.
        decision = convergence_decision.module_convergence(state, root)
        if decision["decision"] == convergence_decision.COMPLETE:
            latest = repeats[-1]
            evidence["REPEAT-2"] = {**base, "round": latest["round"],
                                    "qualification_sha256": latest["qualification_sha256"],
                                    "convergence_decision": decision["decision"],
                                    "convergence_head": decision["head"]}
    return evidence


def project(value, evidence, blockers):
    nodes, prerequisites, order = graph.validate(value)
    if set(evidence) - {"BLUEPRINT-SEMANTICS", "ZERO", "REPEAT-1", "REPEAT-2", "CENTRAL", "GIT-AUTHORITY"}:
        raise graph.GraphError("unregistered canonical graph authority")
    available = {key for key, node in nodes.items() if node["kind"] == "artifact"}
    results = []
    for key in order:
        if key not in evidence:
            continue
        waiting = sorted(prerequisites[key] - available)
        owner = nodes[key]["authority"] == "owner" and key != "GIT-AUTHORITY"
        state = "EVIDENCED_WITH_GRAPH_GAPS" if waiting or owner else "CURRENT_CANONICAL_EVIDENCE"
        results.append({"id": key, "state": state, "waiting_on": waiting,
                        "owner_gated": owner, "evidence": {k: v for k, v in evidence[key].items() if k != "_source_paths"}})
        if not waiting and not owner:
            available.add(key)
    return {"graph_sha256": graph.digest(value), "authority_evidence": results,
            "blockers": blockers, "writes_state": False, "dispatch_authority": False,
            "product_complete": False, "setup_complete": False}


def assert_current(root, evidence):
    # Check the full authority input scope, not only the graph's source documents.
    # For example a bound ADR can change while the second authority is replaying.
    snapshots = {}
    for item in evidence.values():
        paths = tuple(sorted(item["_source_paths"]))
        if paths not in snapshots:
            snapshots[paths] = canonical.require_clean_snapshot(root, explicit_paths=paths)
        current = snapshots[paths]
        expected = item.get("source", {}).get("fingerprint", item.get("source_fingerprint"))
        if current["fingerprint"] != expected:
            raise graph.GraphError("canonical evidence inputs changed during authority observation")


def compose_available(value, available, projection):
    """Combine already-replayed proof with actual graph prerequisites.

    This private selection calculation imports no evidence and grants no write
    authority. The primary observer must still fence source/control changes.
    Canonical replay alone cannot prove engineering package completion, and an
    engineering receipt alone cannot prove a canonical gate.
    """
    nodes, requires, _ = graph.validate(value)
    gates = {'BLUEPRINT-SEMANTICS', 'ZERO', 'REPEAT-1', 'REPEAT-2', 'CENTRAL', 'GIT-AUTHORITY'}
    if projection.get('graph_sha256') != graph.digest(value):
        raise graph.GraphError('canonical projection belongs to a different graph')
    result = set(available) - gates
    if result - nodes.keys():
        raise graph.GraphError('unknown prerequisite evidence in composition')
    proofs = {}
    for item in projection['authority_evidence']:
        if (not isinstance(item, dict) or set(item) != {'id', 'state', 'waiting_on', 'owner_gated', 'evidence'}
                or item['id'] not in gates or item['id'] in proofs):
            raise graph.GraphError('invalid or duplicate canonical projection entry')
        proofs[item['id']] = item
    while True:
        before = set(result)
        result = graph.completed_packages(value, result)
        for key, item in proofs.items():
            if ((nodes[key]['authority'] == 'engineering' or key == 'GIT-AUTHORITY') and item['owner_gated'] is False
                    and item['state'] in {'CURRENT_CANONICAL_EVIDENCE', 'EVIDENCED_WITH_GRAPH_GAPS'}
                    and requires[key] <= result):
                result.add(key)
        if result == before:
            return result


def status(root=graph.ROOT, *, review_round=None, evidence_dir=None):
    root = Path(root).resolve()
    value = graph.build(root)
    state_before = graph.read_source(root, "scripts/masterpiece/state.json")[0]
    evidence, blockers = {}, []
    for name, check in (("BLUEPRINT-SEMANTICS", lambda: blueprint_review(root, review_round)),
                        ("CONVERGENCE", lambda: convergence(root, evidence_dir))):
        try:
            evidence.update(check())
        except (canonical.ContractError, graph.GraphError, OSError, KeyError, TypeError) as error:
            blockers.append({"authority": name, "reason": str(error), "state": "NOT_ADMITTED"})
    if evidence_dir is not None:
        from scripts.masterpiece import graph_lifecycle
        if graph_lifecycle.metadata_present(evidence_dir):
            additional, failures = graph_lifecycle.current_authorities(evidence_dir, root)
            evidence.update(additional); blockers.extend(failures)
    if graph.build(root) != value or graph.read_source(root, "scripts/masterpiece/state.json")[0] != state_before:
        raise graph.GraphError("graph or canonical state changed during authority observation")
    assert_current(root, evidence)
    return project(value, evidence, blockers)
