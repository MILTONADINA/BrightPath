"""Primary graph work selection; executors never select unrelated product work."""
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_authorities
from scripts.masterpiece import graph_bootstrap
from scripts.masterpiece import graph_completion
from pathlib import Path
import os


# Fixed local control identities, not validation or authority by themselves.
# Full payload/hash validation remains in the existing subordinate observers.
CONTROL_IDENTITIES = {
    "attempts": "id,task,binding,state,exit_code,report_sha,log_sha,process_group",
    "graph_handoffs": "id,base_sha,seq,head_sha",
    "graph_handoff_cursor": "singleton,handoff",
    "graph_bootstrap": "id,request_sha,response_sha",
    "graph_completion": "id,task,request_sha,response_sha",
    "graph_setup_installations": "id,request_sha,response_sha",
    "graph_scopes": "id,request_sha,response_sha,closure_sha",
    "graph_attempt_epochs": "attempt,epoch",
    "graph_executions": "id,scope,base_sha",
    "graph_execution_events": "execution,seq,kind,previous_sha,sha",
    "graph_execution_checks": "execution,attempt,task",
    "graph_lifecycle_records": "id,request_sha",
    "graph_lifecycle_events": "operation,seq,kind,previous_sha,sha",
}


def control_snapshot(directory):
    with runtime.connect(directory) as db:
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        state = {name: [tuple(row) for row in db.execute(f"SELECT {columns} FROM {name} ORDER BY rowid")]
                 if name in tables else None for name, columns in CONTROL_IDENTITIES.items()}
    state['graph_ge_bridge'] = runtime.bridge_identity(directory)
    return state


def next_work(directory, *, review_round=None, include_handoff=True, include_scope=True,
              include_capture=True, include_lifecycle=True, include_bridge=True):
    return next_observation(directory, review_round=review_round,
                            include_handoff=include_handoff, include_scope=include_scope,
                            include_capture=include_capture, include_lifecycle=include_lifecycle,
                            include_bridge=include_bridge)['primary']


def next_observation(directory, *, review_round=None, include_handoff=True, include_scope=True,
                     include_capture=True, include_lifecycle=True, include_bridge=True):
    """One invocation's validated facts; never a reusable approval cache.

    Early branches leave unobserved components explicitly unavailable. Neither
    primary selection nor its subordinate projections escape the terminal fences.
    """
    directory = runtime.safe_directory(directory)
    before = control_snapshot(directory)
    source_observation = {}
    observations = {'bootstrap': None, 'completion': None, 'canonical': None}
    result = select_work(directory, source_observation, observations, review_round=review_round,
                         include_handoff=include_handoff, include_scope=include_scope,
                         include_capture=include_capture, include_lifecycle=include_lifecycle,
                         include_bridge=include_bridge)
    # Source replay precedes the last control read. This is an observation,
    # never permission to bypass subsequent lease/owner/source checks.
    if "execution" in source_observation:
        from scripts.masterpiece import graph_execution
        current_source = graph_execution.source_witness(directory, source_observation['execution'])
    elif "recovery_origin" in source_observation:
        from scripts.masterpiece import graph_repairs
        current_source = graph_repairs.recovery_source_binding(directory, source_observation["recovery_origin"])
    elif "recovery_scope" in source_observation:
        from scripts.masterpiece import graph_scopes
        current_source = graph_scopes.current_source_binding(directory, source_observation["recovery_scope"])
    else:
        current_source = runtime.binding(graph.build()) if source_observation else None
    if source_observation and source_observation["binding"] != current_source:
        raise graph.GraphError("source changed during primary work selection")
    if before != control_snapshot(directory):
        raise graph.GraphError("control evidence changed during primary work selection")
    if result.get('action') == 'REVIEW_OR_DECOMPOSE':
        from scripts.masterpiece import graph_review_reference as references
        if references.KEY in source_observation:
            # Existing assign/rebind hash this selection. Persist identity, never PASS.
            result = {**result, references.KEY: source_observation[references.KEY]}
    return {'primary': result, 'observations': observations}


def select_work(directory, source_observation, observations, *, review_round=None, include_handoff=True,
                include_scope=True, include_capture=True, include_lifecycle=True, include_bridge=True):
    if include_bridge:
        bridge = runtime.bridge_record(directory)
        if bridge is not None and bridge['state'] in runtime.BRIDGE_FENCED_STATES:
            waiting = runtime.bridge_controller_alive(bridge)
            return {'action': 'WAIT_GE_BRIDGE' if waiting else 'RECONCILE_GE_BRIDGE',
                    'task': bridge.get('request', {}).get('task'),
                    'stage': bridge.get('process', {}).get('stage') if bridge.get('process') else None,
                    'state': bridge['state'], 'automatic_retry': False,
                    'implementation_authority': False, 'completion_authority': False}
    # Lazy, like the capture branch below: an absent or unadmitted control store
    # leaves the lifecycle component explicitly unobserved instead of opening a
    # database this invocation has no fence for.
    if include_lifecycle and (graph.ROOT / 'scripts/masterpiece/graph_lifecycle.py').is_file():
        from scripts.masterpiece import graph_lifecycle
        if graph_lifecycle.metadata_present(directory) and graph_lifecycle.active(directory) is not None:
            return graph_lifecycle.observe(directory)
    if include_capture and os.path.lexists(Path(directory) / 'blueprint-capture'):
        from scripts.masterpiece import graph_blueprint_capture
        blocked = graph_blueprint_capture.fences(directory)
        if blocked:
            return {'action': 'RECONCILE_BLUEPRINT_CAPTURE', 'node': graph_blueprint_capture.TASK,
                    'captures': blocked, 'adapter': 'blueprint-capture-reconcile',
                    'implementation_authority': False, 'completion_authority': False,
                    'anchor_authority': False}
    unfinished_generated = [row for row in runtime.rows(directory)
        if row['task'] == 'GRAPH-GENERATED-CAPTURE' and row['state'] == 'RUNNING']
    if unfinished_generated:
        row = unfinished_generated[-1]
        live = runtime.group_alive(row.get('process_group'))
        return {'action': 'WAIT_GENERATED_CAPTURE' if live else 'RECONCILE_GENERATED_CAPTURE',
            'attempt': row['id'], 'adapter': 'generated-reconcile',
            'automatic_retry': False, 'implementation_authority': False, 'completion_authority': False}
    if include_scope:
        from scripts.masterpiece import graph_execution
        execution = graph_execution.recommendation(directory)
        if execution is not None:
            source_observation.update(execution=execution['execution'],
                                      binding=graph_execution.source_witness(directory, execution['execution']))
            return execution
    try:
        value = graph.build()
    except (graph.GraphError, ValueError, OSError) as error:
        if include_scope:
            from scripts.masterpiece import graph_scopes
            scope = graph_scopes.observe(directory)
            if "recovery_source_binding" in scope:
                source_observation.update(binding=scope["recovery_source_binding"], recovery_scope=scope["scope"])
                return {"action": scope["state"], "scope": scope, "current_graph_error": str(error),
                        "implementation_authority": scope["implementation_authority"], "completion_authority": False}
            if scope["state"] != "NO_OPEN_SCOPE":
                return {"action": "RECONCILE_GRAPH_SCOPE", "scope": scope, "reason": str(error),
                        "implementation_authority": False, "completion_authority": False}
            from scripts.masterpiece import graph_repairs
            recovery = graph_repairs.recovery_recommendation(directory, invalid_graph=True)
            if recovery:
                if "recovery_source_binding" in recovery:
                    source_observation.update(binding=recovery["recovery_source_binding"], recovery_origin=recovery["origin_scope"])
                return {**recovery, "current_graph_error": str(error)}
        raise
    if include_scope:
        from scripts.masterpiece import graph_repairs
        recovery = graph_repairs.recovery_recommendation(directory)
        if recovery:
            if "recovery_source_binding" in recovery:
                source_observation.update(binding=recovery["recovery_source_binding"], recovery_origin=recovery["origin_scope"])
            return recovery
    local = runtime.observe(directory)
    from scripts.masterpiece import graph_review_reference as references
    retained = references.retained(directory)
    if review_round is None and retained is not None:
        # Presence is significant: an explicit null must not become legacy absence.
        review_round = references.validate(retained[references.KEY])
    authority = graph_authorities.status(review_round=review_round, evidence_dir=directory) if (graph.ROOT / 'scripts/masterpiece/graph_lifecycle.py').is_file() else graph_authorities.status(review_round=review_round)
    if graph.digest(value) != authority["graph_sha256"] or runtime.binding(value) != local["binding"]:
        raise graph.GraphError("graph changed during primary work selection")
    observations['canonical'] = authority
    reference = next((item['evidence'].get(references.KEY) for item in authority['authority_evidence']
                      if item['id'] == 'BLUEPRINT-SEMANTICS'), None)
    if reference is not None:
        source_observation[references.KEY] = references.validate(reference)
    source_observation["binding"] = local["binding"]
    nodes, prerequisites, _ = graph.validate(value)
    if local["live_process_attempts"] or any(item["state"] == "RUNNING" for item in local["checks"]):
        return {"action": "OBSERVE_EXISTING_EXECUTION", "graph_sha256": graph.digest(value),
                "attempts": local["live_process_attempts"], "automatic_restart": False}
    if include_scope:
        from scripts.masterpiece import graph_scopes
        scope = graph_scopes.observe(directory)
        if scope["state"] != "NO_OPEN_SCOPE":
            return {"action": scope["state"], "scope": scope, "graph_sha256": graph.digest(value),
                    "implementation_authority": scope["implementation_authority"], "completion_authority": False}
    bootstrap = graph_bootstrap.observe(directory, value)
    available = {key for key, node in nodes.items() if node["kind"] == "artifact"}
    available.update(item["id"] for item in local["checks"] if item["state"] == "VERIFIED_LOCAL_CHECK")
    if bootstrap["state"] == "CURRENT_ENGINEERING_EVIDENCE":
        available.add(bootstrap["id"])
    completion = graph_completion.observe(directory, value)
    if completion.get("binding", local["binding"]) != local["binding"]:
        raise graph.GraphError("completion source changed during primary selection")
    observations.update(bootstrap=bootstrap, completion=completion)
    evidenced = {}
    if bootstrap["state"] == "CURRENT_ENGINEERING_EVIDENCE":
        evidenced[bootstrap["id"]] = bootstrap
    for item in completion["tasks"]:
        if item["state"] == "CURRENT_ENGINEERING_COMPLETION":
            available.add(item["id"])
            evidenced[item["id"]] = item
    available = graph_authorities.compose_available(value, available, authority)
    from scripts.masterpiece import graph_handoffs
    handoff = graph_handoffs.observe(directory, value)
    if include_handoff and handoff["storage"] == "NEEDS_INITIALIZATION":
        return {"action": "INITIALIZE_HANDOFF_STORAGE", "graph_sha256": graph.digest(value),
                "command": ["python3", "-B", "scripts/masterpiece/engineering_graph.py", "init-handoffs",
                            "--evidence-dir", str(directory)], "existing_attempts_preserved": True}
    active, owned_nodes = handoff.get("active"), None
    if active is not None:
        target = nodes.get(active["node"], {})
        if target.get("kind") not in {"candidate", "requirement", "task"} or target.get("authority") != "engineering":
            raise graph.GraphError("retained handoff target is absent or no longer engineering-owned")
        # Suppressing the response wrapper must not suppress retained ownership.
        # Reuse the same prerequisite closure that bounds completion renewal.
        owned_nodes = graph_completion.ancestors(value, active["node"])
        if active["node"] in evidenced:
            return {"action": "RELEASE_EVIDENCED_HANDOFF", "node": active["node"], "handoff": active,
                    "evidence": evidenced[active["node"]], "graph_sha256": graph.digest(value), "automatic_release": False}
        if include_handoff:
            waiting = sorted(prerequisites.get(active["node"], {"removed-task"}) - available)
            revalidate = active["state"] == "REVALIDATION_REQUIRED" or bool(waiting)
            result = {"action": "REVALIDATE_HANDOFF" if revalidate else "RESUME_HANDOFF",
                      "node": active["node"], "handoff": active, "graph_sha256": graph.digest(value)}
            if not revalidate and active['node'] == 'H1-HARNESS':
                result['lifecycle_operations'] = ['HARNESS_RUN']
            if not revalidate and active['node'] == 'H2-LAUNCHER-RECOVERY':
                result['lifecycle_operations'] = ['PROOF_EXECUTION', 'LAUNCHER_RECOVERY']
            if not revalidate and target.get('payload', {}).get('generated_contract') is not None:
                result['adapter'] = 'generated-propose'
                result['generated_contract'] = target['payload']['generated_contract']
                result['automatic_retry'] = False
            if revalidate:
                result["waiting_on"] = waiting
                result["prerequisite_action"] = _select_pending(directory, value, nodes, prerequisites, local, authority,
                                                               available, owned_nodes)
            return result
    return _select_pending(directory, value, nodes, prerequisites, local, authority, available, owned_nodes)


def _select_pending(directory, value, nodes, prerequisites, local, authority, available, owned_nodes):
    """Pure final decision from this invocation's observations, not admission."""
    for item in local["checks"]:
        if item["state"] in {"RETRY_REQUIRED", "INDETERMINATE"}:
            return {"action": "INSPECT_AND_REPAIR_CHECK", "node": item["id"],
                    "attempt": item["attempt"], "automatic_retry": False,
                    **({'diagnostic': item['diagnostic']} if 'diagnostic' in item else {}),
                    "graph_sha256": graph.digest(value)}
        if item["state"] in {"READY", "STALE"}:
            return {"action": "RUN_REGISTERED_CHECK", "node": item["id"],
                    "graph_sha256": graph.digest(value),
                    "command": ["python3", "-B", "scripts/masterpiece/engineering_graph.py", "run",
                                "--evidence-dir", str(directory), "--task", item["id"]]}
    # Gates require their registered authorities, not a generic agent handoff.
    # Separate canonical review handoff, only after actual local predecessors
    # and explicit owner release. This does not supply semantic authority.
    if (owned_nodes is None and "BLUEPRINT-SEMANTICS" in nodes
            and "BLUEPRINT-SEMANTICS" not in available
            and not prerequisites["BLUEPRINT-SEMANTICS"] - available
            and "BP-REVIEW-CAPTURE" in available):
        return {"action": "PREPARE_BLUEPRINT_MATRIX", "node": "BLUEPRINT-SEMANTICS",
                "graph_sha256": graph.digest(value), "source_binding": local["binding"],
                "adapter": "blueprint-matrix-handoff", "implementation_authority": False,
                "completion_authority": False, "anchor_authority": False}
    # Canonical and owner gates have closed producers; they never enter the
    # generic engineering handoff namespace. Priority is compared below.
    lifecycle = None
    if (graph.ROOT / 'scripts/masterpiece/graph_lifecycle.py').is_file():
        from scripts.masterpiece import graph_lifecycle
        lifecycle = graph_lifecycle.pending(value, available, owned_nodes=owned_nodes)
    eligible = [node for key, node in nodes.items() if key not in available and node["kind"] == "task"
                and node["authority"] == "engineering" and node.get("payload", {}).get("write_paths")
                and not prerequisites[key] - available
                and (owned_nodes is None or key in owned_nodes)]
    eligible.sort(key=lambda node: (-node["priority"], node["id"]))
    if lifecycle is not None and (not eligible or nodes[lifecycle['node']]['priority'] > eligible[0]['priority']):
        return lifecycle
    if not eligible:
        return {"action": "BLOCKED", "graph_sha256": graph.digest(value),
                "authority_blockers": authority["blockers"], "automatic_scope_reduction": False}
    selected = eligible[0]
    return {"action": "REVIEW_OR_DECOMPOSE", "node": selected["id"],
            "graph_sha256": graph.digest(value), "source_binding": local["binding"], "inputs": selected["payload"],
            "unresolved": selected["gaps"], "authority": "engineering review/decomposition only",
            "implementation_approval": False, "completion_authority": False,
            "authority_blockers": authority["blockers"]}
