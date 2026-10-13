"""Prepare exact engineering change proposals; activation/review remains separate."""
import base64

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece.graph_tasks import is_capture_task


def prepare(directory, owner, identifier, seq, change_input):
    if type(seq) is not int or seq < 0:
        raise graph.GraphError("expected proposal sequence must be a nonnegative integer")
    handoffs.owner_name(owner)
    if not isinstance(change_input, dict) or set(change_input) != {"changes"} or not isinstance(change_input["changes"], list):
        raise graph.GraphError("proposal requires explicit prospective changes only")
    changes = {}
    for item in change_input["changes"]:
        if not isinstance(item, dict) or set(item) != {"path", "after_base64"} or not isinstance(item["path"], str):
            raise graph.GraphError("change requires exact path and prospective base64 bytes or null")
        if item["path"] in changes:
            raise graph.GraphError("duplicate prospective path")
        changes[item["path"]] = None if item["after_base64"] is None else base64.b64decode(item["after_base64"], validate=True)
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        handoffs.assert_no_processes(directory)
        value = graph.build()
        binding = runtime.binding(value)
        with runtime.connect(directory) as db:
            record = handoffs.current_record(db)
        if record is None or (record["id"], record["owner"], record["seq"]) != (identifier, owner, seq):
            raise graph.GraphError("proposal handoff ownership/sequence changed")
        nodes, _, _ = graph.validate(value)
        task = nodes.get(record["node"], {})
        setup_task = product_tasks.is_setup_task(task)
        reconciliation_task = product_tasks.is_reconciliation_task(task)
        development_task = product_tasks.is_development_task(task)
        if not (setup_task or reconciliation_task or development_task or is_capture_task(task)):
            raise graph.GraphError("no product or owner implementation adapter is admitted")
        if is_capture_task(task):
            raise graph.GraphError("use blueprint-capture-import for exact validated capture after-images")
        baseline = workspace.snapshot(graph.ROOT)
        capsule = workspace.propose(baseline, task["payload"]["write_paths"], changes)
        with runtime.connect(directory) as db:
            if handoffs.current_record(db)["head_sha"] != record["head_sha"]:
                raise graph.GraphError("handoff changed during scope proposal")
        if binding != runtime.binding(graph.build()):
            raise graph.GraphError("source changed during scope proposal")
        return {"kind": ("SPECIFICATION_PROPOSAL_V1" if product_tasks.declarations.specification_task(task.get("payload", {}))
                         else "PRODUCT_PROPOSAL_V1") if development_task else "ENGINEERING_PROPOSAL_ONLY",
                **({"product_binding": task["payload"]["declaration_binding"]} if development_task else {}),
                "task": record["node"], "handoff": identifier,
                "owner": owner, "seq": seq, "graph_sha256": graph.digest(value), "source_binding": binding,
                "baseline": baseline, "capsule": capsule, "independent_scope_review_required": True,
                "implementation_authority": False, "completion_authority": False}


def product_control(db):
    """Revocation inventory includes product findings, not only GRAPH-SETUP."""
    from scripts.masterpiece import graph_review_reference as references
    findings = []
    for row in db.execute('SELECT id FROM graph_handoffs ORDER BY rowid'):
        record = handoffs.read_record(db, row['id'])
        findings.extend({'handoff': row['id'], **item} for item in record['findings'])
    return {'findings': findings, 'reference': references._retained_snapshot(db)}


def product_authority(directory, proposal, *, review_round=None):
    """New S0 authority only. No availability or approved flag is an input."""
    import contextlib
    from scripts.masterpiece import control_plane as canonical
    from scripts.masterpiece import graph_authorities as authorities
    from scripts.masterpiece import graph_controller as controller
    from scripts.masterpiece import graph_completion as completion
    from scripts.masterpiece import graph_review_reference as references
    from scripts.masterpiece import graph_product_execution as product
    before = controller.control_snapshot(directory)
    value = graph.build()
    nodes, requires, _ = graph.validate(value)
    task = nodes[proposal['task']]
    product.recipe(task)
    if product_tasks.declarations.specification_task(task['payload']):
        return specification_authority(directory, proposal, value, before)
    if any(nodes[key]['payload'].get('disposition') not in {'ACCEPTED', 'IMPLEMENTED'}
           for key in task['payload']['requirement_ids']):
        raise graph.GraphError('pending product requirements are not semantic implementation authority')
    if review_round is None:
        retained = references.retained(directory)
        if retained is None:
            raise graph.GraphError('product admission requires an explicit retained canonical review reference')
        review_round = references.validate(retained[references.KEY])
    semantics = authorities.blueprint_review(graph.ROOT, review_round)
    proof = semantics['BLUEPRINT-SEMANTICS']
    ref = proof[references.KEY]
    replay = canonical.validate_blueprint_review_receipt(graph.ROOT, ref['round_dir'], require_current_source=True)
    if replay['receipt_sha256'] != ref['receipt_sha256']:
        raise graph.GraphError('canonical receipt replaced during product request')
    observation = controller.next_observation(directory, review_round=ref, include_scope=False)
    selected = observation['primary']
    if (selected.get('action') != 'RESUME_HANDOFF' or selected.get('node') != proposal['task']
            or selected.get('handoff', {}).get('id') != proposal['handoff']):
        raise graph.GraphError('actual graph prerequisites/ownership do not admit product scope')
    local = completion.observe(directory, value)
    available = authorities.compose_available(value, local['available'], observation['observations']['canonical'])
    if requires[proposal['task']] - available:
        raise graph.GraphError('product prerequisites lack actual current evidence')
    # Capture original semantic inputs. Historical replay below feeds these exact
    # bytes to the SAME canonical process validator, never current S1 trace bytes.
    ready = canonical.validate_blueprint_review_readiness(graph.ROOT)
    with contextlib.ExitStack() as stack:
        manifest, blueprint, bound, captures = canonical._blueprint_review_input_captures(stack, graph.ROOT, ready)
        inputs = {'manifest': base64.b64encode(manifest).decode(),
                  'blueprint': base64.b64encode(blueprint).decode(),
                  'bound': {p: base64.b64encode(b).decode() for p, b in bound.items()}}
        for _, capture in captures:
            capture.assert_unchanged(allow_parent_metadata_changes=True)
    with runtime.connect(directory) as db:
        control = product_control(db)
        receipts = [dict(row) for row in db.execute('SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')]
    result = {'kind': 'PRODUCT_S0_AUTHORITY_V1', 'reference': ref,
              'identity': {key: replay[key] for key in ('receipt_sha256', 'authorized_review_evidence_sha256',
                  'subject_id', 'matrix_id', 'review_id', 'source', 'binding')},
              'inputs': inputs, 'prerequisites': {key: local['available'].get(key, graph.digest(proof))
                  for key in sorted(requires[proposal['task']])},
              'prerequisite_receipts': receipts, 'revocation': control,
              'declaration': task, 'graph_sha256': graph.digest(value)}
    authorities.assert_current(graph.ROOT, semantics)
    if (proposal['source_binding'] != runtime.binding(graph.build())
            or proposal['baseline'] != workspace.snapshot(graph.ROOT)
            or before != controller.control_snapshot(directory)):
        raise graph.GraphError('product authority changed at terminal admission fence')
    return result


def replay_product(directory, request, *, current):
    """Historical exact S0 authorization never becomes a current S1 gate."""
    import contextlib
    from pathlib import Path
    from scripts.masterpiece import control_plane as canonical
    from scripts.masterpiece import graph_review_reference as references
    if current and 'generation' in request['proposal']['capsule']:
        from scripts.masterpiece import graph_generated
        graph_generated.current_proposal(request['proposal'])
    authority = request['product_authority']
    if authority['kind'] == 'SPECIFICATION_S0_AUTHORITY_V1':
        return replay_specification(directory, request, current=current)
    if current:
        from scripts.masterpiece import graph_authorities as authorities
        from scripts.masterpiece import graph_scopes as scopes
        proof = authorities.blueprint_review(graph.ROOT, authority['reference'])
        replay = canonical.validate_blueprint_review_receipt(graph.ROOT, authority['reference']['round_dir'],
            require_current_source=True, expected_source=authority['identity']['source'],
            expected_binding=authority['identity']['binding'])
        if any(replay[key] != value for key, value in authority['identity'].items()):
            raise graph.GraphError('product S0 semantic identity changed')
        with runtime.connect(directory) as db:
            if (product_control(db) != authority['revocation'] or scopes.witness(db) != request['authority_witness']
                    or [dict(row) for row in db.execute('SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')] != authority['prerequisite_receipts']):
                raise graph.GraphError('product S0 prerequisites/revocation witness changed')
            record = handoffs.current_record(db)
            scopes.ownership(record, request['proposal']['owner'], request['proposal']['handoff'], request['proposal']['seq'])
            if record['head_sha'] != request['handoff_head']:
                raise graph.GraphError('product S0 head changed')
        authorities.assert_current(graph.ROOT, proof)
        if (request['proposal']['source_binding'] != runtime.binding(graph.build())
                or request['proposal']['baseline'] != workspace.snapshot(graph.ROOT)):
            raise graph.GraphError('product S0 source/baseline changed before publication')
        return
    reference = references.validate(authority['reference'])
    round_dir = Path(reference['round_dir'])
    # Canonical retained capture and full process replay, including calibrated
    # shards, synthesis, exact raw evidence tree, journal and runtime pins.
    with contextlib.ExitStack() as stack:
        captures = [stack.enter_context(canonical.RetainedFileCapture(round_dir / name, 'historical product ' + name))
                    for name in (canonical.BLUEPRINT_REVIEW_RECEIPT_NAME,
                                 canonical.BLUEPRINT_REVIEW_CONTRACT_NAME, '_attempt-journal.ndjson')]
        receipt, contract, journal = captures
        evidence = stack.enter_context(canonical.RetainedTreeCapture(
            round_dir / canonical.BLUEPRINT_REVIEW_EVIDENCE_NAME, 'historical product raw review'))
        contract_value = canonical._validate_blueprint_review_execution_contract_value(contract.json())
        if contract.bytes != canonical.canonical_bytes(contract_value) + b'\n':
            raise graph.GraphError('historical review contract is not canonical')
        _, payloads = canonical._capture_blueprint_runtime(contract_value['protocol']['runtime'])
        protocol, reconciliation = canonical._load_blueprint_runtime(contract_value['protocol']['runtime'], payloads)
        inputs = authority['inputs']
        replay = canonical._validate_blueprint_review_evidence_core(
            receipt_payload=receipt.bytes, evidence=evidence, review_contract=contract_value,
            review_contract_sha256=contract.sha256, journal_payload=journal.bytes,
            manifest_payload=base64.b64decode(inputs['manifest'], validate=True),
            blueprint_payload=base64.b64decode(inputs['blueprint'], validate=True),
            bound_file_payloads={p: base64.b64decode(b, validate=True) for p, b in inputs['bound'].items()},
            expected_source=authority['identity']['source'], protocol_module=protocol, reconciliation_module=reconciliation)
        for key in ('receipt_sha256', 'authorized_review_evidence_sha256', 'subject_id', 'matrix_id', 'review_id', 'source'):
            if replay[key] != authority['identity'][key]:
                raise graph.GraphError('historical product semantic identity changed: ' + key)
        for capture in [*captures, evidence]:
            capture.assert_unchanged(allow_parent_metadata_changes=True)
    replay_continuation_controls(directory, request, authority)


def replay_continuation_controls(directory, request, authority):
    """Shared retained-prerequisite and contrary-review replay for one effect."""
    with runtime.connect(directory) as db:
        control = product_control(db)
        if control != authority['revocation']:
            raise graph.GraphError('product review reference/findings were revoked')
        from scripts.masterpiece import graph_completion as completion
        retained = completion.rows(db)
        from scripts.masterpiece import graph_bootstrap as bootstrap
        latest_bootstrap = bootstrap.latest(db)
        if latest_bootstrap and latest_bootstrap['response'] is not None:
            response = graph.strict_json(latest_bootstrap['response'])
            if response['findings'] or response['in_scope_limitations']:
                raise graph.GraphError('latest bootstrap review rejects product continuation')
        by_id = {row['id']: row for row in retained}
        for row in authority['prerequisite_receipts']:
            actual = by_id.get(row['id'], {})
            if {key: actual.get(key) for key in row} != row:
                raise graph.GraphError('historical prerequisite receipt was altered')
        latest = {row['task']: row for row in retained}
        from scripts.masterpiece import graph_repairs as repairs
        from scripts.masterpiece import graph_scopes as scopes
        row = next((row for row in scopes.rows(db) if row['id'] == request['id']), None)
        if row is None:
            raise graph.GraphError('historical product scope reference missing')
        historical = repairs.historical_graph(db, row)
        if graph.digest(historical) != authority['graph_sha256']:
            raise graph.GraphError('historical product authority graph changed')
        for key in completion.ancestors(historical, request['proposal']['task']):
            row = latest.get(key)
            if row and row['response'] is not None:
                response = graph.strict_json(row['response'])
                if response['findings'] or response['in_scope_limitations']:
                    raise graph.GraphError('latest prerequisite review rejects continuation')


def specification_authority(directory, proposal, value, before):
    """Current exact D1 document work, never canonical product semantics."""
    from scripts.masterpiece import graph_controller as controller
    from scripts.masterpiece import graph_completion as completion
    from scripts.masterpiece import graph_authorities as authorities
    nodes, requires, _ = graph.validate(value)
    task = nodes[proposal['task']]
    if (proposal['kind'] != 'SPECIFICATION_PROPOSAL_V1'
            or not product_tasks.declarations.specification_task(task['payload'])):
        raise graph.GraphError('presemantic authority requires the closed D1 specification task')
    observation = controller.next_observation(directory, include_scope=False)
    selected = observation['primary']
    if (selected.get('action') != 'RESUME_HANDOFF' or selected.get('node') != proposal['task']
            or selected.get('handoff', {}).get('id') != proposal['handoff']):
        raise graph.GraphError('actual prerequisites/ownership do not admit specification scope')
    local = completion.observe(directory, value)
    available = authorities.compose_available(value, local['available'], observation['observations']['canonical'])
    if requires[proposal['task']] - available:
        raise graph.GraphError('specification prerequisites lack current independent evidence')
    with runtime.connect(directory) as db:
        control = product_control(db)
        receipts = [dict(row) for row in db.execute('SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')]
    result = {'kind': 'SPECIFICATION_S0_AUTHORITY_V1', 'reference': None,
              'identity': {'source_binding': proposal['source_binding'],
                           'baseline_sha256': graph.digest(proposal['baseline'])},
              'inputs': {}, 'prerequisites': {key: local['available'].get(key, graph.digest(observation['observations']['canonical']))
                                for key in sorted(requires[proposal['task']])},
              'prerequisite_receipts': receipts, 'revocation': control,
              'declaration': task, 'graph_sha256': graph.digest(value)}
    if (proposal['source_binding'] != runtime.binding(graph.build())
            or proposal['baseline'] != workspace.snapshot(graph.ROOT)
            or before != controller.control_snapshot(directory)):
        raise graph.GraphError('specification source/prerequisites changed at terminal admission fence')
    return result


def replay_specification(directory, request, *, current):
    """Replay document scope without creating or replaying a semantic token."""
    from scripts.masterpiece import graph_scope_policy as policy
    from scripts.masterpiece import graph_scopes as scopes
    authority = request['product_authority']
    if request['kind'] != 'SPECIFICATION_SCOPE_V1' or not policy.product_request(request):
        raise graph.GraphError('specification continuation requires its closed typed request')
    with runtime.connect(directory) as db:
        if product_control(db) != authority['revocation']:
            raise graph.GraphError('specification findings/reference witness changed')
        if current:
            if (scopes.witness(db) != request['authority_witness']
                    or [dict(row) for row in db.execute('SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')]
                    != authority['prerequisite_receipts']):
                raise graph.GraphError('specification prerequisites changed')
            record = handoffs.current_record(db)
            scopes.ownership(record, request['proposal']['owner'], request['proposal']['handoff'], request['proposal']['seq'])
            if record['head_sha'] != request['handoff_head']:
                raise graph.GraphError('specification handoff head changed')
        else:
            row = next((row for row in scopes.rows(db) if row['id'] == request['id']), None)
            if row is None or graph.strict_json(row['request']) != request:
                raise graph.GraphError('historical specification request is absent or substituted')
            if row['response'] is None:
                raise graph.GraphError('historical specification requires actual independent scope review')
            response = graph.strict_json(row['response'])
            policy.review(response, request, row['request_sha'])
            if response['decision'] != 'ACCEPT' or response['findings'] or response['limitations']:
                raise graph.GraphError('historical specification review rejects continuation')
    if current:
        if (request['proposal']['source_binding'] != runtime.binding(graph.build())
                or request['proposal']['baseline'] != workspace.snapshot(graph.ROOT)):
            raise graph.GraphError('specification source/baseline changed before publication')
    else:
        replay_continuation_controls(directory, request, authority)
