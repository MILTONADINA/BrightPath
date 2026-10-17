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
    "graph_ordered_setup": "id,request_sha,response_sha,progress_sha",
    "graph_ordered_corrections": "id,request_sha",
    "graph_ordered_correction_events": "correction,seq,kind,previous_sha,sha",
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
        from scripts.masterpiece import graph_feature_semantics as features
        from scripts.masterpiece import graph_reservations as reservations
        state['graph_feature_semantics'] = features.control_snapshot(db)
        state['graph_reservations'] = reservations.control_snapshot(db)
        from scripts.masterpiece import graph_admission
        state['graph_native_starts'] = graph_admission.native_control_snapshot(db)
        from scripts.masterpiece import graph_execution
        state['graph_reservation_workers'] = graph_execution.reservation_control_snapshot(db)
    state['graph_ge_bridge'] = runtime.bridge_identity(directory)
    from scripts.masterpiece import graph_ge_bridge
    state['graph_ge_reservation_transports'] = graph_ge_bridge.transport_control_snapshot(directory)
    return state


def next_work(directory, *, review_round=None, include_handoff=True, include_scope=True,
              include_capture=True, include_lifecycle=True, include_bridge=True,
              workstream=None, for_reservation=False):
    return next_observation(directory, review_round=review_round,
                            include_handoff=include_handoff, include_scope=include_scope,
                            include_capture=include_capture, include_lifecycle=include_lifecycle,
                            include_bridge=include_bridge, workstream=workstream,
                            for_reservation=for_reservation)['primary']


def next_observation(directory, *, review_round=None, include_handoff=True, include_scope=True,
                     include_capture=True, include_lifecycle=True, include_bridge=True,
                     workstream=None, for_reservation=False):
    """One invocation's validated facts; never a reusable approval cache.

    Early branches leave unobserved components explicitly unavailable. Neither
    primary selection nor its subordinate projections escape the terminal fences.
    """
    directory = runtime.safe_directory(directory)
    if (type(for_reservation) is not bool or
            (workstream not in {'graph', 'product'} if for_reservation else workstream is not None)):
        raise graph.GraphError('workstream selection requires the closed reservation mode')
    before = control_snapshot(directory)
    source_observation = {}
    observations = {'bootstrap': None, 'completion': None, 'canonical': None}
    result = select_work(directory, source_observation, observations, review_round=review_round,
                         include_handoff=include_handoff, include_scope=include_scope,
                         include_capture=include_capture, include_lifecycle=include_lifecycle,
                            include_bridge=include_bridge, workstream=workstream,
                            for_reservation=for_reservation)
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
                include_scope=True, include_capture=True, include_lifecycle=True, include_bridge=True,
                workstream=None, for_reservation=False):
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
    from scripts.masterpiece import graph_execution
    ordered = graph_execution.ordered_selection(directory, include_handoff=include_handoff, include_scope=include_scope,
                                                source_observation=source_observation)
    if ordered is not None:
        return ordered
    if include_scope:
        isolated = graph_execution.reservation_fences(directory) if not for_reservation else []
        if isolated:
            return {'action': 'WAIT_ISOLATED_WORKERS' if all(v['state'] == 'RUNNING' for v in isolated)
                    else 'RECONCILE_ISOLATED_WORKERS', 'reservations': isolated,
                    'automatic_retry': False, 'implementation_authority': False, 'completion_authority': False}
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
    from scripts.masterpiece import graph_feature_semantics as features
    feature_status = features.observe(directory, value)
    observations['features'] = feature_status
    from scripts.masterpiece import graph_handoffs
    handoff = graph_handoffs.observe(directory, value)
    if include_handoff and handoff["storage"] == "NEEDS_INITIALIZATION":
        return {"action": "INITIALIZE_HANDOFF_STORAGE", "graph_sha256": graph.digest(value),
                "command": ["python3", "-B", "scripts/masterpiece/engineering_graph.py", "init-handoffs",
                            "--evidence-dir", str(directory)], "existing_attempts_preserved": True}
    active, owned_nodes = handoff.get("active"), None
    if for_reservation:
        if active is None or active['state'] != 'RESUMABLE':
            return {'action': 'BLOCKED', 'reason': 'current canonical integration ownership is required',
                    'graph_sha256': graph.digest(value), 'implementation_authority': False,
                    'completion_authority': False}
        with runtime.connect(directory) as db:
            record = graph_handoffs.current_record(db)
            integration = {key: record[key] for key in ('id', 'owner', 'seq', 'head_sha')}
        return _select_pending(directory, value, nodes, prerequisites, local, authority, available, None,
                               feature_status=feature_status, workstream=workstream,
                               integration_handoff=integration, completion=completion, bootstrap=bootstrap)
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
            feature_required, feature_proof = _feature_requirement(target, prerequisites, feature_status)
            feature_changed = feature_required and (feature_proof is None or
                active['selection'].get('feature_review_reference') != feature_proof['reference'])
            revalidate = active["state"] == "REVALIDATION_REQUIRED" or bool(waiting) or feature_changed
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
                if feature_changed:
                    result['feature_review'] = 'MISSING_STALE_OR_REBIND_REQUIRED'
                result["prerequisite_action"] = _select_pending(directory, value, nodes, prerequisites, local, authority,
                                                               available, owned_nodes, feature_status=feature_status)
            from scripts.masterpiece import graph_admission
            return graph_admission.native_guidance(directory, result, target, local['binding'])
    return _select_pending(directory, value, nodes, prerequisites, local, authority, available, owned_nodes,
                           feature_status=feature_status)


def _feature_requirement(node, prerequisites, status):
    """D1 document preparation remains presemantic; feature proof is task-local."""
    from scripts.masterpiece import graph_product_tasks as product
    if (not product.is_development_task(node)
            or product.declarations.specification_task(node['payload'])):
        return False, None
    recorded = any(item['id'] == node['id'] for item in status['tasks'])
    required = recorded or 'BLUEPRINT-SEMANTICS' not in prerequisites[node['id']]
    return required, status['available'].get(node['id'])


def _recipe_blockers(eligible):
    """Eligible product declarations that admission would refuse, by reason.

    Product admission derives the fixed verification recipe first, so such a
    declaration is reported and never selected (INV-VERIFY-052). This is the
    same derivation, over eligible development tasks only; only its declaration
    refusal is caught, and any other failure propagates.
    """
    from scripts.masterpiece import graph_product_tasks as product
    from scripts.masterpiece import graph_product_execution as execution
    blocked = {}
    for node in eligible:
        if product.is_development_task(node):
            try:
                execution.recipe(node)
            except graph.GraphError as error:
                blocked.setdefault(str(error), []).append(node['id'])
    return {reason: sorted(keys) for reason, keys in sorted(blocked.items())}


def _disposition_blockers(nodes, prerequisites, eligible):
    """Eligible core-route product declarations whose requirement dispositions admission refuses.

    Feature admission accepts only the dispositions that
    `graph_admission.refused_requirement_dispositions` leaves unrefused, and
    selection consults that same function, so such a declaration is reported by
    refused disposition and never selected (INV-VERIFY-052, owner decision D8).
    Specification tasks take the document route and declarations that still
    require BLUEPRINT-SEMANTICS take the canonical route, so neither is filtered.
    """
    from scripts.masterpiece import graph_admission as admission
    from scripts.masterpiece import graph_product_tasks as product
    blocked = {}
    for node in eligible:
        if (product.is_development_task(node) and not product.declarations.specification_task(node['payload'])
                and 'BLUEPRINT-SEMANTICS' not in prerequisites[node['id']]):
            refused = admission.refused_requirement_dispositions(nodes, node)
            for disposition in {str(item) for item in refused.values()}:
                blocked.setdefault(disposition, []).append(node['id'])
    return {disposition: sorted(keys) for disposition, keys in sorted(blocked.items())}


def _prerequisite_bindings(keys, nodes, prerequisites, completion, authority):
    """Bind the selected dependencies, without including unrelated task receipts."""
    retained = dict(completion['available'])
    canonical = {item['id']: item for item in authority['authority_evidence']}
    derived = {}

    def bind(key):
        node = nodes[key]
        children = [child for child in prerequisites[key]
                    if nodes[child].get('payload', {}).get('package') == key]
        if node['kind'] == 'task' and 'write_paths' not in node.get('payload', {}) and children:
            # completed_packages derives aggregates from all declared inputs;
            # their retained node-only digest cannot bind changing child receipts.
            if key not in derived:
                derived[key] = graph.digest({'node': node,
                    'prerequisites': {child: bind(child) for child in sorted(prerequisites[key])}})
            return derived[key]
        if key in retained:
            return retained[key]
        if key in canonical:
            result = graph.digest(canonical[key])
        else:
            raise graph.GraphError('selected prerequisite has no current receipt identity: ' + key)
        retained[key] = result
        return result

    return {key: bind(key) for key in sorted(keys)}


def _select_pending(directory, value, nodes, prerequisites, local, authority, available, owned_nodes,
                    *, feature_status=None, workstream=None, integration_handoff=None,
                    completion=None, bootstrap=None):
    """Final decision from this invocation's observations, not admission."""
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
    from scripts.masterpiece import graph_product_tasks as product
    eligible = [node for key, node in nodes.items() if key not in available and node["kind"] == "task"
                and node["authority"] == "engineering" and node.get("payload", {}).get("write_paths")
                and not prerequisites[key] - available
                and (owned_nodes is None or key in owned_nodes)]
    if workstream is not None:
        eligible = [node for node in eligible if
                    (product.is_development_task(node) if workstream == 'product'
                     else product.is_setup_task(node))]
    # Product admissibility and reachability (owner decisions D1 and D8,
    # INV-VERIFY-052). A declaration whose fixed recipe does not derive, or whose
    # requirement dispositions feature admission refuses, is reported under its
    # own key and never selected in any lane. With no retained owner and no
    # reservation lane, an admissible product precedes every other eligible task,
    # the matrix branch and lifecycle gates, all outside its prerequisite closure,
    # even before its feature receipt exists. Ordering only: `available` is
    # unchanged and BLUEPRINT-SEMANTICS keeps gating D1/CENTRAL.
    blocked = _recipe_blockers(eligible)
    unadmitted = _disposition_blockers(nodes, prerequisites, eligible)
    refused = {key for keys in (*blocked.values(), *unadmitted.values()) for key in keys}
    eligible = [node for node in eligible if node["id"] not in refused]
    reachable = (workstream is None and owned_nodes is None
                 and any(product.is_development_task(node) for node in eligible))
    reported = {**({'recipe_blockers': blocked} if blocked else {}),
                **({'disposition_blockers': unadmitted} if unadmitted else {})}
    # Gates require their registered authorities, not a generic agent handoff.
    # Separate canonical review handoff, only after actual local predecessors
    # and explicit owner release. This does not supply semantic authority.
    if (not reachable and workstream is None and owned_nodes is None and "BLUEPRINT-SEMANTICS" in nodes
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
    if workstream is None and (graph.ROOT / 'scripts/masterpiece/graph_lifecycle.py').is_file():
        from scripts.masterpiece import graph_lifecycle
        lifecycle = graph_lifecycle.pending(value, available, owned_nodes=owned_nodes)
    eligible.sort(key=lambda node: (not (reachable and product.is_development_task(node)),
                                    -node["priority"], node["id"]))
    if (lifecycle is not None and not reachable
            and (not eligible or nodes[lifecycle['node']]['priority'] > eligible[0]['priority'])):
        return lifecycle
    if not eligible:
        return {"action": "BLOCKED", "graph_sha256": graph.digest(value),
                "authority_blockers": authority["blockers"], "automatic_scope_reduction": False, **reported}
    selected = eligible[0]
    feature_status = feature_status or {'tasks': [], 'available': {}}
    feature_required, feature_proof = _feature_requirement(selected, prerequisites, feature_status)
    if feature_required and feature_proof is None:
        if workstream is None:
            # Establish ordinary review ownership before asking for semantics.
            # This handoff has no write scope; admission still requires the exact
            # accepted feature reference and an explicit handoff rebind.
            return {'action': 'REVIEW_OR_DECOMPOSE', 'node': selected['id'],
                'graph_sha256': graph.digest(value), 'source_binding': local['binding'],
                'inputs': selected['payload'], 'unresolved': selected['gaps'],
                'authority': 'engineering review/decomposition only', 'adapter': 'feature-prepare',
                'feature_review_required': True, 'implementation_approval': False,
                'completion_authority': False, 'authority_blockers': authority['blockers'], **reported}
        return {'action': 'PREPARE_FEATURE_REVIEW', 'node': selected['id'],
                'graph_sha256': graph.digest(value), 'source_binding': local['binding'],
                'inputs': selected['payload'], 'adapter': 'feature-prepare',
                'implementation_authority': False, 'completion_authority': False,
                **({'workstream': workstream, 'feature_reference': None,
                    'prerequisites': _prerequisite_bindings(prerequisites[selected['id']], nodes,
                                                           prerequisites, completion, authority),
                    'integration_handoff': integration_handoff} if workstream is not None else {})}
    if workstream is not None:
        return {'action': 'RESERVE_TASK', 'node': selected['id'], 'workstream': workstream,
                'graph_sha256': graph.digest(value), 'source_binding': local['binding'],
                'inputs': selected['payload'],
                'prerequisites': _prerequisite_bindings(prerequisites[selected['id']], nodes,
                                                       prerequisites, completion, authority),
                'feature_reference': feature_proof['reference'] if feature_proof is not None else None,
                'integration_handoff': integration_handoff,
                'implementation_authority': False, 'completion_authority': False}
    return {"action": "REVIEW_OR_DECOMPOSE", "node": selected["id"],
            "graph_sha256": graph.digest(value), "source_binding": local["binding"], "inputs": selected["payload"],
            "unresolved": selected["gaps"], "authority": "engineering review/decomposition only",
            "implementation_approval": False, "completion_authority": False,
            "authority_blockers": authority["blockers"], **reported,
            **({'feature_review_reference': feature_proof['reference']} if feature_proof is not None else {})}
