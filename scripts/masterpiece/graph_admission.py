"""Prepare exact engineering change proposals; activation/review remains separate."""
import base64
from pathlib import Path

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece.graph_tasks import is_capture_task


def change_bytes(change_input):
    if not isinstance(change_input, dict) or set(change_input) != {"changes"} or not isinstance(change_input["changes"], list):
        raise graph.GraphError("proposal requires explicit prospective changes only")
    changes = {}
    for item in change_input["changes"]:
        if not isinstance(item, dict) or set(item) != {"path", "after_base64"} or not isinstance(item["path"], str):
            raise graph.GraphError("change requires exact path and prospective base64 bytes or null")
        if item["path"] in changes:
            raise graph.GraphError("duplicate prospective path")
        changes[item["path"]] = None if item["after_base64"] is None else base64.b64decode(item["after_base64"], validate=True)
    return changes


def prepare(directory, owner, identifier, seq, change_input, *, task_start=None, repair=None):
    if type(seq) is not int or seq < 0:
        raise graph.GraphError("expected proposal sequence must be a nonnegative integer")
    handoffs.owner_name(owner)
    changes = change_bytes(change_input)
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
        proposal = {"kind": ("SPECIFICATION_PROPOSAL_V1" if product_tasks.declarations.specification_task(task.get("payload", {}))
                         else "PRODUCT_PROPOSAL_V1") if development_task else "ENGINEERING_PROPOSAL_ONLY",
                **({"product_binding": task["payload"]["declaration_binding"]} if development_task else {}),
                "task": record["node"], "handoff": identifier,
                "owner": owner, "seq": seq, "graph_sha256": graph.digest(value), "source_binding": binding,
                "baseline": baseline, "capsule": capsule, "independent_scope_review_required": True,
                "implementation_authority": False, "completion_authority": False}
        if task_start is not None:
            proposal['task_start'] = task_start_reference(task_start)
        if repair is None:
            proposal_task_start(directory, proposal, current=True, fresh=True)
        else:
            if task_start is not None:
                raise graph.GraphError('closed failure repair and fresh native start are separate routes')
            from scripts.masterpiece import graph_repairs as repairs
            repairs.validate(directory, proposal, record, value, baseline, repair)
        if binding != runtime.binding(graph.build()) or baseline != workspace.snapshot(graph.ROOT):
            raise graph.GraphError('source changed at terminal native/repair proposal fence')
        return proposal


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
    from scripts.masterpiece import graph_feature_semantics as features
    feature_status = features.observe(directory, value)
    feature_recorded = any(item['id'] == proposal['task'] for item in feature_status['tasks'])
    if feature_recorded or 'BLUEPRINT-SEMANTICS' not in requires[proposal['task']]:
        return feature_authority(directory, proposal, value, before)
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
    if authority['kind'] == 'FEATURE_PRODUCT_S0_AUTHORITY_V1':
        return replay_feature(directory, request, current=current)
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


FEATURE_REQUIREMENT_DISPOSITIONS = frozenset({
    'APPROVED_REQUIREMENT', 'ACCEPTED', 'IMPLEMENTED', 'PENDING_INDEPENDENT_SEMANTIC_REVIEW'})


def refused_requirement_dispositions(nodes, task):
    """Requirement id to disposition for each requirement of `task` that feature admission refuses.

    The one disposition predicate of the feature route (INV-VERIFY-052, owner decision D8):
    `feature_authority` raises on any result, and primary selection never offers a core-route
    product declaration with one, because admission would refuse it after selection. A missing
    or unrecognised disposition is refused.
    """
    return {key: nodes[key]['payload'].get('disposition') for key in task['payload']['requirement_ids']
            if nodes[key]['payload'].get('disposition') not in FEATURE_REQUIREMENT_DISPOSITIONS}


def feature_authority(directory, proposal, value, before):
    """Current feature approval admits only its named product task."""
    from scripts.masterpiece import graph_controller as controller
    from scripts.masterpiece import graph_completion as completion
    from scripts.masterpiece import graph_authorities as authorities
    from scripts.masterpiece import graph_feature_semantics as features
    nodes, requires, _ = graph.validate(value)
    task = nodes[proposal['task']]
    if 'BLUEPRINT-SEMANTICS' in requires[proposal['task']]:
        raise graph.GraphError('feature admission requires the separately reviewed declaration transition')
    if refused_requirement_dispositions(nodes, task):
        raise graph.GraphError('feature receipt cannot override owner-pending, roadmap or excluded requirement disposition')
    proof = features.evidence_for_task(directory, value, proposal['task'])
    features.validate_proof(proof, current=True)
    observation = controller.next_observation(directory, include_scope=False)
    selected = observation['primary']
    if (selected.get('action') != 'RESUME_HANDOFF' or selected.get('node') != proposal['task']
            or selected.get('handoff', {}).get('id') != proposal['handoff']):
        raise graph.GraphError('actual prerequisites/ownership do not admit feature product scope')
    local = completion.observe(directory, value)
    available = authorities.compose_available(value, local['available'], observation['observations']['canonical'])
    # A prospective feature receipt cannot remove any still-declared global gate.
    if requires[proposal['task']] - available:
        raise graph.GraphError('feature product prerequisites lack current independent evidence')
    with runtime.connect(directory) as db:
        control = product_control(db)
        receipts = [dict(row) for row in db.execute(
            'SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')]
    result = {'kind': 'FEATURE_PRODUCT_S0_AUTHORITY_V1', 'reference': proof['reference'],
              'identity': proof, 'inputs': {},
              'prerequisites': {key: local['available'].get(key, graph.digest(observation['observations']['canonical']))
                               for key in sorted(requires[proposal['task']])},
              'prerequisite_receipts': receipts, 'revocation': control,
              'declaration': task, 'graph_sha256': graph.digest(value)}
    if (features.evidence_for_task(directory, value, proposal['task'], reference=proof['reference']) != proof
            or proposal['source_binding'] != runtime.binding(graph.build())
            or proposal['baseline'] != workspace.snapshot(graph.ROOT)
            or before != controller.control_snapshot(directory)):
        raise graph.GraphError('feature source/approval/prerequisites changed at terminal admission fence')
    return result


def replay_feature(directory, request, *, current):
    """Retained feature approval may continue only the original reviewed effect."""
    from scripts.masterpiece import graph_feature_semantics as features
    from scripts.masterpiece import graph_scope_policy as policy
    from scripts.masterpiece import graph_scopes as scopes
    from scripts.masterpiece import graph_repairs as repairs
    from scripts.masterpiece import graph_controller as controller
    control_before = controller.control_snapshot(directory)
    if request.get('kind') != 'PRODUCT_SCOPE_V1' or not policy.product_request(request):
        raise graph.GraphError('feature continuation requires its closed product request')
    authority = request['product_authority']
    with runtime.connect(directory) as db:
        if product_control(db) != authority['revocation']:
            raise graph.GraphError('feature product findings/reference witness changed')
        if current:
            if (scopes.witness(db) != request['authority_witness']
                    or [dict(row) for row in db.execute(
                        'SELECT id,task,request_sha,response_sha FROM graph_completion ORDER BY rowid')]
                    != authority['prerequisite_receipts']):
                raise graph.GraphError('feature product prerequisites changed')
            record = handoffs.current_record(db)
            scopes.ownership(record, request['proposal']['owner'], request['proposal']['handoff'], request['proposal']['seq'])
            if record['head_sha'] != request['handoff_head']:
                raise graph.GraphError('feature product handoff head changed')
            historical = None
        else:
            row = next((row for row in scopes.rows(db) if row['id'] == request['id']), None)
            if row is None or graph.strict_json(row['request']) != request or row['response'] is None:
                raise graph.GraphError('historical feature product scope/review is absent or substituted')
            if not policy.review(graph.strict_json(row['response']), request, row['request_sha']):
                raise graph.GraphError('historical feature scope review rejects continuation')
            historical = repairs.historical_graph(db, row)
            if graph.digest(historical) != authority['graph_sha256']:
                raise graph.GraphError('historical feature source graph changed')
    value = graph.build() if current else historical
    proof = features.evidence_for_task(directory, value, request['proposal']['task'],
                                       current=current, reference=authority['reference'])
    features.validate_proof(proof, current=current)
    immutable = {key: item for key, item in proof.items() if key != 'state'}
    if immutable != {key: item for key, item in authority['identity'].items() if key != 'state'}:
        raise graph.GraphError('retained feature semantic identity changed')
    if current:
        if (request['proposal']['source_binding'] != runtime.binding(graph.build())
                or request['proposal']['baseline'] != workspace.snapshot(graph.ROOT)):
            raise graph.GraphError('feature product source/baseline changed before publication')
    else:
        replay_continuation_controls(directory, request, authority)
    if control_before != controller.control_snapshot(directory):
        raise graph.GraphError('feature authority or reservation changed during product replay')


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


def prepare_reserved_candidate(directory, owner, identifier, seq, reservation_id, request_sha):
    """Translate retained bytes into an ordinary proposal for current canonical review.

    The reservation's old integration cursor is provenance, not transferable
    canonical ownership. A newly selected handoff and fresh scope review are still
    required; changed target preimages are never silently rebased.
    """
    from scripts.masterpiece import graph_reservations as reservations
    from scripts.masterpiece import graph_controller as controller
    from scripts.masterpiece import graph_execution as execution
    directory = runtime.safe_directory(directory)
    before = controller.control_snapshot(directory)
    with runtime.connect(directory) as db:
        row = next((r for r in reservations.rows(db) if r['id'] == reservation_id), None)
    if row is None or row['request_sha'] != request_sha or row['candidate'] is None:
        raise graph.GraphError('integration requires the exact retained reservation candidate')
    request, candidate = row['request_value'], row['candidate']
    reservations.process_proof(directory, request, request_sha, row['response']['response'])
    worker = execution.reservation_worker_state(directory, reservation_id, request_sha,
                                                request['workspace_baseline']['root'])
    if worker != candidate['worker'] or worker['state'] != 'TERMINAL':
        raise graph.GraphError('reservation candidate lost its actual terminal worker evidence')
    actual = workspace.snapshot(Path(request['workspace_baseline']['root']))
    if (graph.digest(actual) != candidate['workspace_sha256']
            or workspace.compare(request['workspace_baseline'], candidate['capsule'], actual)['state'] != 'MATCHES_PROPOSAL'):
        raise graph.GraphError('retained isolated candidate changed')
    change_input = {'changes': [{'path': c['path'], 'after_base64': c['after_base64']}
                               for c in candidate['capsule']['changes']]}
    with runtime.connect(directory) as db:
        actual_worker = next(r for r in execution._reservation_workers(db) if r['reservation'] == reservation_id)
    start = {'kind': NATIVE_RESERVATION_REF, 'reservation_id': reservation_id,
             'request_sha256': request_sha, 'plan_sha256': actual_worker['plan_sha']}
    proposal = prepare(directory, owner, identifier, seq, change_input, task_start=start)
    if proposal['task'] != request['selection']['node']:
        raise graph.GraphError('current canonical handoff selects a different task')
    for retained, proposed in zip(candidate['capsule']['changes'], proposal['capsule']['changes']):
        if any(retained[key] != proposed[key] for key in ('path', 'before', 'after', 'before_base64', 'after_base64')):
            raise graph.GraphError('candidate target source changed; explicit reconciliation required')
    if before != controller.control_snapshot(directory):
        raise graph.GraphError('reservation/canonical authority changed during integration proposal')
    return {'kind': 'RESERVATION_INTEGRATION_PROPOSAL_V1', 'reservation_id': reservation_id,
            'request_sha256': request_sha, 'candidate_sha256': graph.digest(candidate),
            'proposal': proposal, 'implementation_authority': False, 'completion_authority': False}


# Native coordination records authorize one exact task start, not a model launch.
# A Laya/Jev consultation is optional shadow advice (owner decision D5): a
# request plans one exactly as before or plans none, and no start waits for it.
# Historical receipts are immutable; neither an old scope nor an ACTIVE slot is
# a new start.
NATIVE_REQUEST_KIND = 'NATIVE_TASK_START_REQUEST_V1'
NATIVE_REF_KIND = 'NATIVE_TASK_START_REFERENCE_V1'
NATIVE_RESERVATION_REF = 'RESERVATION_TASK_START_REFERENCE_V1'
NATIVE_TABLES = {
    'graph_native_requests': 'CREATE TABLE graph_native_requests (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL)',
    'graph_native_grants': 'CREATE TABLE graph_native_grants (id TEXT PRIMARY KEY, grant TEXT NOT NULL, grant_sha TEXT NOT NULL)',
}
NATIVE_EXCLUSIONS = ['model-launch', 'authenticated-operator-identity', 'semantic-approval',
                     'scope-approval', 'completion-authority', 'publication-authority']
NATIVE_GRANT_V1 = 'NATIVE_TASK_START_GRANT_V1'  # Retired mandatory-consultation history.
NATIVE_GRANT_V2 = 'NATIVE_TASK_START_GRANT_V2'
NATIVE_CONSULT_FIELDS = ('decision_export', 'decision_policy', 'profiles_sha256', 'manifest_sha256', 'service')
NATIVE_ADVICE_FIELDS = {'dual_request', 'attempt_directory', 'result_sha256'}


def _native_consult_planned(request):
    """All five consultation fields are present (planned) or all absent."""
    planned = [request[key] is not None for key in NATIVE_CONSULT_FIELDS]
    if any(planned) and not all(planned):
        raise graph.GraphError('native advisory consultation plan is partial')
    return all(planned)


def _native_canonical(value):
    import json
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)


def _native_sha(value):
    import re
    if not isinstance(value, str) or not re.fullmatch('[0-9a-f]{64}', value):
        raise graph.GraphError('native task identity requires an exact SHA256')
    return value


def native_reference(value):
    if (not isinstance(value, dict) or set(value) != {'kind', 'id', 'request_sha256', 'grant_sha256'}
            or value['kind'] != NATIVE_REF_KIND):
        raise graph.GraphError('closed native task-start reference required')
    from scripts.masterpiece import graph_reservations as reservations
    reservations.identifier(value['id'])
    _native_sha(value['request_sha256']); _native_sha(value['grant_sha256'])
    return value


def task_start_reference(value):
    if isinstance(value, dict) and value.get('kind') == NATIVE_REF_KIND:
        return native_reference(value)
    if (not isinstance(value, dict) or set(value) != {'kind', 'reservation_id', 'request_sha256', 'plan_sha256'}
            or value['kind'] != NATIVE_RESERVATION_REF):
        raise graph.GraphError('closed native or retained reservation task-start reference required')
    from scripts.masterpiece import graph_reservations as reservations
    reservations.identifier(value['reservation_id'])
    _native_sha(value['request_sha256']); _native_sha(value['plan_sha256'])
    return value


def _native_request_shape(request):
    from scripts.masterpiece import graph_reservations as reservations
    fields = {'kind', 'id', 'reviewer', 'subject', 'decision_export', 'decision_policy',
              'profiles_sha256', 'manifest_sha256', 'service', 'exclusions'}
    if not isinstance(request, dict) or set(request) != fields or request['kind'] != NATIVE_REQUEST_KIND:
        raise graph.GraphError('closed native task-start request required')
    reservations.identifier(request['id']); handoffs.owner_name(request['reviewer'])
    subject = request['subject']
    if (not isinstance(subject, dict) or set(subject) != {'kind', 'generation', 'owner', 'task', 'declaration',
            'graph_sha256', 'source_binding', 'handoff', 'selection', 'baseline', 'reservation',
            'write_paths', 'runner', 'controls', 'project_id'} or subject['kind'] != 'NATIVE_TASK_SUBJECT_V1'
            or type(subject['generation']) is not int or subject['generation'] < 1
            or request['exclusions'] != NATIVE_EXCLUSIONS or subject['owner'] == request['reviewer']
            or subject['declaration'].get('id') != subject['task']
            or subject['write_paths'] != subject['declaration']['payload']['write_paths']):
        raise graph.GraphError('native selected task/source/declaration changed')
    cursor = subject['handoff']
    if (not isinstance(cursor, dict) or set(cursor) != {'id', 'owner', 'seq', 'head_sha'}
            or type(cursor['seq']) is not int or cursor['seq'] < 0 or cursor['owner'] == request['reviewer']):
        raise graph.GraphError('native task requires exact owner and independent reviewer')
    reservations.identifier(cursor['id']); handoffs.owner_name(cursor['owner'])
    for key in ('graph_sha256', 'source_binding'):
        _native_sha(subject[key])
    _native_sha(cursor['head_sha'])
    if _native_consult_planned(request):
        for key in ('profiles_sha256', 'manifest_sha256'):
            _native_sha(request[key])
    if subject['reservation'] is not None:
        ref = subject['reservation']
        if set(ref) != {'id', 'request_sha256', 'review_sha256', 'workspace_baseline'}:
            raise graph.GraphError('native reservation identity changed')
        reservations.identifier(ref['id']); _native_sha(ref['request_sha256']); _native_sha(ref['review_sha256'])
    runner = subject['runner']
    if (not isinstance(runner, dict) or set(runner) != {'tool', 'provider', 'model', 'effort', 'identity_path', 'identity_sha256'}
            or runner['tool'] not in {'codex', 'claude', 'cursor'}):
        raise graph.GraphError('actual reviewed native coordinator identity required')
    _native_sha(runner['identity_sha256'])
    return request


def _native_review(response, request, request_sha):
    fields = {'kind', 'request_id', 'request_sha256', 'reviewer', 'decision', 'subject_sha256',
              'export_sha256', 'runner_sha256', 'reasoning', 'findings', 'limitations', 'exclusions'}
    if (not isinstance(response, dict) or set(response) != fields or response['kind'] != 'NATIVE_TASK_REVIEW_V1'
            or response['request_id'] != request['id'] or response['request_sha256'] != request_sha
            or response['reviewer'] != request['reviewer'] or response['decision'] not in {'ACCEPT', 'REJECT'}
            or response['subject_sha256'] != graph.digest(request['subject'])
            or response['export_sha256'] != graph.digest(request['decision_export'])
            or response['runner_sha256'] != graph.digest(request['subject']['runner'])
            or response['exclusions'] != NATIVE_EXCLUSIONS):
        raise graph.GraphError('native independent subject/export/runtime review changed')
    handoffs.text(response['reasoning'], 'native source/export reasoning')
    for field in ('findings', 'limitations'):
        if not isinstance(response[field], list):
            raise graph.GraphError('native review findings must be explicit lists')
        for finding in response[field]:
            handoffs.text(finding, 'native review finding')
    if response['decision'] != 'ACCEPT' or response['findings'] or response['limitations']:
        raise graph.GraphError('native task start lacks independent clear acceptance')


def native_rows(db):
    import hashlib
    definitions = dict(db.execute("SELECT name,sql FROM sqlite_master WHERE type='table'"))
    names = set(NATIVE_TABLES)
    if not names.intersection(definitions):
        return []
    if not names <= definitions.keys() or any(' '.join(definitions[k].split()) != v for k, v in NATIVE_TABLES.items()):
        raise graph.GraphError('native task-start storage is partial or changed')
    grants = {}
    for row in db.execute('SELECT * FROM graph_native_grants ORDER BY rowid'):
        if hashlib.sha256(row['grant'].encode()).hexdigest() != row['grant_sha']:
            raise graph.GraphError('retained native grant bytes changed')
        grants[row['id']] = dict(row)
    result = []
    for row in db.execute('SELECT * FROM graph_native_requests ORDER BY rowid'):
        if hashlib.sha256(row['request'].encode()).hexdigest() != row['request_sha']:
            raise graph.GraphError('retained native request bytes changed')
        request = _native_request_shape(graph.strict_json(row['request']))
        if request['id'] != row['id']:
            raise graph.GraphError('native request identity changed')
        stored = grants.pop(row['id'], None)
        grant = None if stored is None else graph.strict_json(stored['grant'])
        if grant is not None:
            _native_grant_shape(grant, request, row['request_sha'])
            _native_review(grant['review'], request, row['request_sha'])
        result.append({**dict(row), 'value': request, 'grant': grant,
                       'grant_sha': None if stored is None else stored['grant_sha']})
    if grants:
        raise graph.GraphError('orphan native task-start grant')
    return result


def _native_grant_shape(grant, request, request_sha):
    common = {'kind', 'request_sha256', 'review_path', 'review_sha256', 'review', 'model_launched',
              'implementation_authority', 'completion_authority', 'exclusions'}
    kind = grant.get('kind') if isinstance(grant, dict) else None
    extra = ({'dual_request', 'attempt_directory', 'result_sha256'} if kind == NATIVE_GRANT_V1
             else {'advice', 'advice_authority'} if kind == NATIVE_GRANT_V2 else None)
    if (extra is None or set(grant) != common | extra or grant['request_sha256'] != request_sha
            or any(grant[key] is not False for key in ('model_launched', 'implementation_authority', 'completion_authority'))
            or grant['exclusions'] != NATIVE_EXCLUSIONS):
        raise graph.GraphError('native grant authority/provenance changed')
    _native_sha(grant['review_sha256'])
    if kind == NATIVE_GRANT_V1:
        if grant['dual_request'] != native_dual_request(request, grant['review_sha256']):
            raise graph.GraphError('native grant authority/provenance changed')
        _native_sha(grant['result_sha256'])
        return
    advice = grant['advice']
    if grant['advice_authority'] is not False or advice is not None and (
            not isinstance(advice, dict) or set(advice) != NATIVE_ADVICE_FIELDS
            or advice['dual_request'] != native_dual_request(request, grant['review_sha256'])):
        raise graph.GraphError('native grant authority/provenance changed')
    if advice is not None:
        _native_sha(advice['result_sha256'])


def native_control_snapshot(db):
    return [(r['id'], r['request_sha'], r['grant_sha']) for r in native_rows(db)]


def _native_controls(directory):
    from scripts.masterpiece import graph_controller as controller
    # Own append-only receipts do not revoke their own subject. All other
    # primary source/ownership/prerequisite/custody controls remain exact.
    return graph.strict_json(_native_canonical({k: v for k, v in controller.control_snapshot(directory).items() if k != 'graph_native_starts'}))


def _native_profile():
    from scripts.masterpiece import graph_ge_bridge as bridge
    root = bridge.DUAL_RUNTIME_DIRECTORY
    binding = graph.strict_json(bridge._transport_private_bytes(root / 'decision-profile-binding.json', bridge.DUAL_PROFILE_BINDING_SHA256))
    manifest = graph.strict_json(bridge._transport_private_bytes(root / 'dual-runtime-manifest.json', bridge.DUAL_MANIFEST_SHA256))
    if (binding['manifest_sha256'] != bridge.DUAL_MANIFEST_SHA256
            or any(binding[k] != manifest[k] for k in ('policy_sha256', 'profiles_sha256', 'model_identity_sha256'))):
        raise graph.GraphError('native consultation must use the reviewed dual profile')
    return {'binding': binding, 'manifest': manifest,
            'policy': graph.strict_json(bridge._transport_private_bytes(root / 'decision-policy.json', binding['policy_sha256'])),
            'profiles': graph.strict_json(bridge._transport_private_bytes(Path(manifest['profiles_path']), binding['profiles_sha256']))}


def _native_identity(runner):
    from scripts.masterpiece import graph_ge_bridge as bridge
    # This is reviewed retained operator evidence, not an authentication claim.
    return bridge._transport_private_bytes(Path(runner['identity_path']), runner['identity_sha256'])


def _native_subject(directory, owner, handoff, seq, data):
    from scripts.masterpiece import graph_controller as controller
    from scripts.masterpiece import graph_reservations as reservations
    from scripts.masterpiece import graph_scopes as scopes
    before = _native_controls(directory)
    value = graph.build(); source = runtime.binding(value)
    with runtime.connect(directory) as db:
        active = handoffs.current_record(db)
    if active is None or (active['id'], active['seq']) != (handoff, seq):
        raise graph.GraphError('native integration cursor changed')
    selected, reserved = None, None
    if data['reservation'] is None:
        scopes.ownership(active, owner, handoff, seq)
        selected = controller.next_work(directory, include_scope=False)
        if (selected.get('action') != 'RESUME_HANDOFF' or selected.get('node') != active['node']
                or selected.get('handoff', {}).get('id') != handoff):
            raise graph.GraphError('primary graph does not admit this native task start')
        task_id = active['node']
    else:
        ref = data['reservation']
        if not isinstance(ref, dict) or set(ref) != {'id', 'request_sha256'}:
            raise graph.GraphError('exact native reservation reference required')
        row = reservations.get(directory, ref['id'], ref['request_sha256'], owner)
        if row['state'] != 'ACTIVE' or reservations.worker_state(directory, row)['state'] != 'NOT_STARTED':
            raise graph.GraphError('native task start requires an unused accepted reservation')
        request = row['request_value']
        reservations.process_proof(directory, request, row['request_sha'], row['response']['response'])
        reservations.current(directory, request, unchanged_workspace=True)
        selected = request['selection']; task_id = selected['node']
        if selected['integration_handoff'] != {key: active[key] for key in ('id', 'owner', 'seq', 'head_sha')}:
            raise graph.GraphError('native reservation changed its actual integration cursor')
        reserved = {**ref, 'review_sha256': row['response']['response_sha256'], 'workspace_baseline': request['workspace_baseline']}
    nodes, _, _ = graph.validate(value); task = nodes[task_id]
    if not (product_tasks.is_development_task(task) or product_tasks.is_setup_task(task)
            or product_tasks.is_reconciliation_task(task)):
        raise graph.GraphError('selected node is not native scoped development')
    baseline = workspace.snapshot(graph.ROOT)
    subject = {'kind': 'NATIVE_TASK_SUBJECT_V1', 'generation': data['generation'], 'owner': owner, 'task': task_id,
        'declaration': task, 'graph_sha256': graph.digest(value), 'source_binding': source,
        'handoff': {key: active[key] for key in ('id', 'owner', 'seq', 'head_sha')}, 'selection': selected,
        'baseline': baseline, 'reservation': reserved, 'write_paths': task['payload']['write_paths'],
        'runner': data['runner'], 'controls': before, 'project_id': data['project_id']}
    if (source != runtime.binding(graph.build()) or baseline != workspace.snapshot(graph.ROOT)
            or before != _native_controls(directory)):
        raise graph.GraphError('native task/source/control changed during preparation')
    return subject


def native_prepare(directory, owner, reviewer, handoff, seq, data):
    import uuid
    from scripts.masterpiece import graph_ge_bridge as bridge
    handoffs.owner_name(owner); handoffs.owner_name(reviewer)
    if (owner == reviewer or not isinstance(data, dict) or set(data) != {'generation', 'runner', 'summary',
            'project_id', 'reservation', 'service'} or type(data['generation']) is not int or data['generation'] < 1):
        raise graph.GraphError('closed native preparation with distinct reviewer required')
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory, reservation_operation=data['reservation'] is not None):
        if data['project_id'] != bridge._config()['projectId']:
            raise graph.GraphError('native project identity differs from canonical reviewed configuration')
        subject = _native_subject(directory, owner, handoff, seq, data)
        _native_identity(data['runner'])
        consult = dict.fromkeys(NATIVE_CONSULT_FIELDS)
        if data['service'] is not None:
            # Optional advisory consultation plan, validated exactly as before.
            dual = _native_profile()
            bridge._transport_service_profile(data['service'], dual)
            bridge._transport_service_status(data['service'])
            payload = subject['declaration']['payload']
            export = bridge._decision_export({'task': subject['task'], 'source_sha256': subject['source_binding'],
                'paths': subject['write_paths'], 'acceptance_count': len(payload.get('acceptance_ids', [])) or len(payload.get('ac_map', [])) or 1,
                'source_dirty': bool(subject['baseline']['dirty_paths']), 'text_only_coverage': all(
                    Path(p).suffix in {'.md', '.csv', '.json'} for p in subject['write_paths']),
                'title': data['summary'], 'task_kind': 'product' if product_tasks.is_development_task(subject['declaration']) else 'engineering'},
                {'worker': data['runner']})
            consult = {'decision_export': export, 'decision_policy': dual['policy'],
                'profiles_sha256': dual['binding']['profiles_sha256'], 'manifest_sha256': bridge.DUAL_MANIFEST_SHA256,
                'service': data['service']}
        request = {'kind': NATIVE_REQUEST_KIND, 'id': str(uuid.uuid4()), 'reviewer': reviewer,
            'subject': subject, **consult, 'exclusions': NATIVE_EXCLUSIONS}
        _native_request_shape(request)
        with runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            values = native_rows(db)
            # Identical preparation is a lost-ack replay, never another generation.
            match = [r for r in values if r['value']['subject']['handoff']['id'] == handoff
                     and r['value']['subject']['task'] == subject['task']
                     and r['value']['subject']['generation'] == data['generation']]
            if match:
                existing = match[-1]['value']
                if {k: v for k, v in existing.items() if k != 'id'} != {k: v for k, v in request.items() if k != 'id'}:
                    raise graph.GraphError('native generation already binds different preparation')
                request = existing
            elif subject != _native_subject(directory, owner, handoff, seq, data):
                raise graph.GraphError('native source changed before request retention')
            else:
                for name, sql in NATIVE_TABLES.items():
                    if not db.execute('SELECT name FROM sqlite_master WHERE name=?', (name,)).fetchone():
                        db.execute(sql)
                db.execute('INSERT INTO graph_native_requests VALUES (?,?,?)',
                           (request['id'], _native_canonical(request), graph.digest(request)))
        return {'state': 'NATIVE_TASK_REVIEW_REQUIRED', 'request': request, 'request_sha256': graph.digest(request),
                'task_start_authority': False, 'model_launched': False}


def native_dual_request(request, review_sha):
    _native_sha(review_sha)
    if not _native_consult_planned(request):
        raise graph.GraphError('native request planned no advisory consultation')
    subject = request['subject']
    envelope = {'kind': 'NATIVE_CONSULTATION_ENVELOPE_V1', 'subject_sha256': graph.digest(subject),
        'request_sha256': graph.digest(request), 'review_sha256': review_sha, 'exclusions': NATIVE_EXCLUSIONS}
    cloud = {**request['decision_export']['cloudState'], 'exportReviewSha256': review_sha}
    return {'kind': 'BRIGHTPATH_DUAL_DISPATCH_REQUEST_V1', 'dispatch_id': 'native-' + request['id'],
        'generation': subject['generation'], 'project_id': subject['project_id'],
        'subject_sha256': graph.digest(subject), 'approved_envelope_sha256': graph.digest(envelope),
        'binding': {'taskId': subject['task'], 'sourceSha256': subject['source_binding']},
        'state': {**cloud, 'outcomeHistory': None}, 'cloud_state': cloud,
        'questions': request['decision_export']['questions'], 'export_review_sha256': review_sha,
        'policy': request['decision_policy'], 'profiles_sha256': request['profiles_sha256']}


def _native_get(directory, identifier, sha):
    with runtime.connect(directory) as db:
        rows = native_rows(db)
    row = next((r for r in rows if r['id'] == identifier), None)
    if row is None or row['request_sha'] != sha:
        raise graph.GraphError('exact retained native request required')
    return row


def _native_current(directory, request, *, before_start=False):
    subject = request['subject']
    with runtime.connect(directory) as db:
        active = handoffs.current_record(db)
    if (active is None or {k: active[k] for k in ('id', 'owner', 'seq', 'head_sha')} != subject['handoff']
            or runtime.binding(graph.build()) != subject['source_binding']
            or workspace.snapshot(graph.ROOT) != subject['baseline']):
        raise graph.GraphError('native owner/source/workspace changed; new start review required')
    if before_start and _native_controls(directory) != subject['controls']:
        raise graph.GraphError('native prerequisites/control changed before task start')
    if subject['reservation'] is not None:
        from scripts.masterpiece import graph_reservations as reservations
        ref = subject['reservation']; row = reservations.get(directory, ref['id'], ref['request_sha256'], subject['owner'])
        if row['response'] is None or row['response']['response_sha256'] != ref['review_sha256']:
            raise graph.GraphError('native reservation review changed')
        reservations.current(directory, row['request_value'], unchanged_workspace=before_start)
    else:
        from scripts.masterpiece import graph_controller as controller
        selected = controller.next_work(directory, include_scope=False)
        if (selected.get('action') != 'RESUME_HANDOFF' or selected.get('node') != subject['task']
                or selected.get('handoff', {}).get('id') != subject['handoff']['id']):
            raise graph.GraphError('native primary prerequisites no longer admit this task')
    _native_identity(subject['runner'])


def _native_review_file(directory, path, sha):
    from scripts.masterpiece import graph_ge_bridge as bridge
    path = Path(path)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError('native review must be directly retained in private evidence')
    return graph.strict_json(bridge._transport_private_bytes(path, sha))


def _native_replay(directory, row):
    from scripts.masterpiece import graph_ge_bridge as bridge
    grant = row['grant']; request = row['value']
    if grant is None:
        raise graph.GraphError('native task has no independently reviewed start grant')
    response = _native_review_file(directory, grant['review_path'], grant['review_sha256'])
    if response != grant['review']:
        raise graph.GraphError('native independent review changed')
    _native_review(response, request, row['request_sha'])
    if grant['kind'] == NATIVE_GRANT_V1:
        # Retired mandatory-consultation history keeps its original replay.
        # V2 advice is validated once at intake and never replayed as authority.
        bridge.native_dual_replay(Path(grant['attempt_directory']), grant['dual_request'],
            expected_request_sha256=graph.digest(grant['dual_request']), expected_result_sha256=grant['result_sha256'])
        if _native_review_file(directory, grant['review_path'], grant['review_sha256']) != response:
            raise graph.GraphError('native review changed during retained BOTH replay')
    return grant


def _native_advice(request, review_sha, evidence):
    """Supplied advice is validated exactly; a proceed or pause verdict grants nothing."""
    from scripts.masterpiece import graph_ge_bridge as bridge
    dual_request = native_dual_request(request, review_sha)
    bridge.native_dual_replay(Path(evidence['attempt_directory']), dual_request,
        expected_request_sha256=graph.digest(dual_request), expected_result_sha256=evidence['result_sha256'],
        advisory=True)
    return {'dual_request': dual_request, **evidence}


def native_start(directory, owner, identifier, request_sha, review_sha, review_path, evidence=None):
    directory = runtime.safe_directory(directory); handoffs.owner_name(owner); _native_sha(review_sha)
    if evidence is not None:
        if not isinstance(evidence, dict) or set(evidence) != {'attempt_directory', 'result_sha256'}:
            raise graph.GraphError('supplied native advice requires exact retained terminal evidence')
        _native_sha(evidence['result_sha256'])
    row = _native_get(directory, identifier, request_sha); request = row['value']; stored = row['grant']
    if request['subject']['owner'] != owner:
        raise graph.GraphError('native task-start owner changed')
    if evidence is not None and not _native_consult_planned(request):
        raise graph.GraphError('native request planned no advisory consultation; start without advice')
    with runtime.lease(directory, reservation_operation=request['subject']['reservation'] is not None):
        before = _native_controls(directory)
        response = _native_review_file(directory, review_path, review_sha)
        _native_review(response, request, request_sha)
        common = {'request_sha256': request_sha, 'review_path': str(review_path), 'review_sha256': review_sha,
            'review': response, 'model_launched': False, 'implementation_authority': False,
            'completion_authority': False, 'exclusions': NATIVE_EXCLUSIONS}
        if stored is not None and stored['kind'] == NATIVE_GRANT_V1:
            grant = {'kind': NATIVE_GRANT_V1, **common, 'dual_request': native_dual_request(request, review_sha),
                     **(evidence or {})}  # Unchanged historical lost-ack replay.
        elif stored is not None:
            retained = stored['advice']
            same = evidence == (None if retained is None else {k: retained[k] for k in ('attempt_directory', 'result_sha256')})
            grant = {'kind': NATIVE_GRANT_V2, **common, 'advice': retained if same else evidence,
                     'advice_authority': False}  # A lost ack never re-validates advice.
        else:
            grant = {'kind': NATIVE_GRANT_V2, **common, 'advice_authority': False,
                     'advice': None if evidence is None else _native_advice(request, review_sha, evidence)}
        if stored is not None and grant != stored:
            raise graph.GraphError('native task-start is immutable; recover its original acknowledgment')
        provisional = {**row, 'grant': grant}
        _native_replay(directory, provisional)
        _native_current(directory, request, before_start=stored is None)
        with _native_custody(directory, grant, request['subject']['runner'], intake=stored is None) as captures, runtime.connect(directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            if (next(r for r in native_rows(db) if r['id'] == identifier) != row
                    or before != _native_controls(directory)):
                raise graph.GraphError('native authority changed before start retention')
            _native_replay(directory, provisional)
            if stored is None and grant['advice'] is not None and _native_advice(request, review_sha, evidence) != grant['advice']:
                raise graph.GraphError('supplied native advice changed before start retention')
            _native_current(directory, request, before_start=stored is None)
            for capture in captures:
                capture.assert_unchanged(allow_parent_metadata_changes=True)
            if stored is None:
                db.execute('INSERT INTO graph_native_grants VALUES (?,?,?)',
                           (identifier, _native_canonical(grant), graph.digest(grant)))
            for capture in captures:
                capture.assert_unchanged(allow_parent_metadata_changes=True)
        return {'state': 'NATIVE_TASK_START_AUTHORIZED', 'reference': {'kind': NATIVE_REF_KIND,
            'id': identifier, 'request_sha256': request_sha, 'grant_sha256': graph.digest(grant)},
            'model_launched': False, 'implementation_authority': False, 'completion_authority': False}


def native_replay(directory, reference, *, task, owner, source, baseline, current=False, reservation=None):
    native_reference(reference)
    row = _native_get(directory, reference['id'], reference['request_sha256'])
    if row['grant_sha'] != reference['grant_sha256']:
        raise graph.GraphError('native start reference does not name retained grant')
    subject = row['value']['subject']
    if (subject['task'] != task or subject['owner'] != owner
            or subject['source_binding'] != source or subject['baseline'] != baseline
            or (None if subject['reservation'] is None else subject['reservation']['id']) != reservation):
        raise graph.GraphError('native start belongs to different task/source/writer/workspace')
    _native_replay(directory, row)
    if current:
        _native_current(directory, row['value'])
    if _native_get(directory, row['id'], row['request_sha']) != row:
        raise graph.GraphError('native start changed during terminal replay')
    return subject


def _native_ordered(directory, proposal):
    from scripts.masterpiece import graph_execution as execution
    capability = execution._ORDERED_CAPABILITY.get()
    if capability is None:
        return False
    row = execution._ordered_current(directory, capability[1])
    if capability != (str(Path(directory).resolve()), row['id'], row['request_sha'], row['progress_sha']):
        raise graph.GraphError('finite ordered proposal capability changed')
    ordinal = len(row['decoded_progress']['completed'])
    execution._ordered_proposal(row, {**proposal, 'ordered_setup': execution._ordered_ref(row, ordinal)}, ordinal)
    return True


def materialization_task_start(directory, claim, capsule, reference=None, *, current=True):
    """Native grant or actual managed candidate, never a caller route boolean."""
    request = claim['request_value']
    if reference is None:
        from scripts.masterpiece import graph_ge_bridge as bridge
        return bridge.managed_candidate_authorization(directory, claim['id'], claim['request_sha'], capsule)
    native_reference(reference)
    native_replay(directory, reference, task=request['selection']['node'], owner=request['owner'],
        source=request['selection']['source_binding'], baseline=request['canonical_baseline'],
        current=current, reservation=claim['id'])
    return reference


def replay_materialization_task_start(directory, claim, plan, *, current):
    reference = plan.get('task_start')
    if reference is None:
        # Pre-gate retained workers remain readable. This function is never used
        # to authorize a new plan without materialization_task_start above.
        return
    if reference.get('kind') == NATIVE_REF_KIND:
        actual = materialization_task_start(directory, claim, plan['capsule'], reference, current=current)
    else:
        actual = materialization_task_start(directory, claim, plan['capsule'], current=current)
    if actual != reference:
        raise graph.GraphError('materializer task-start provenance changed')


def reserved_task_start(directory, reference, proposal):
    from scripts.masterpiece import graph_execution as execution
    from scripts.masterpiece import graph_reservations as reservations
    task_start_reference(reference)
    with runtime.connect(directory) as db:
        item = next((r for r in execution._reservation_workers(db) if r['reservation'] == reference['reservation_id']), None)
        claim = next((r for r in reservations.rows(db) if r['id'] == reference['reservation_id']), None)
    if (item is None or claim is None or claim['request_sha'] != reference['request_sha256']
            or item['plan_sha'] != reference['plan_sha256'] or item['plan'].get('task_start') is None
            or claim['candidate'] is None or claim['request_value']['selection']['node'] != proposal['task']
            or item['terminal'] is None or item['terminal']['exit_code'] != 0 or not item['terminal']['quiescent']):
        raise graph.GraphError('fresh integration lacks an authorized terminal reservation candidate')
    candidate = claim['candidate']
    if candidate['capsule'] != item['plan']['capsule']:
        raise graph.GraphError('reservation candidate differs from authorized materialization')
    keys = ('path', 'before', 'after', 'before_base64', 'after_base64')
    if ([{k: c[k] for k in keys} for c in proposal['capsule']['changes']]
            != [{k: c[k] for k in keys} for c in candidate['capsule']['changes']]):
        raise graph.GraphError('native/managed reservation bytes changed before integration')
    replay_materialization_task_start(directory, claim, item['plan'], current=False)
    return reference


def proposal_task_start(directory, proposal, *, current, fresh=False):
    reference = proposal.get('task_start')
    if reference is None:
        if fresh and not _native_ordered(directory, proposal):
            raise graph.GraphError('fresh native development requires primary native-task-start before preparation')
        return
    task_start_reference(reference)
    if reference['kind'] == NATIVE_RESERVATION_REF:
        return reserved_task_start(directory, reference, proposal)
    native_replay(directory, reference, task=proposal['task'], owner=proposal['owner'],
        source=proposal['source_binding'], baseline=proposal['baseline'], current=current)


def native_status(directory, identifier, request_sha):
    directory = runtime.safe_directory(directory)
    row = _native_get(directory, identifier, request_sha)
    if row['grant'] is None:
        return {'state': 'NATIVE_TASK_REVIEW_REQUIRED', 'task_start_authority': False, 'model_launched': False}
    _native_replay(directory, row)
    return {'state': 'RETAINED_NATIVE_TASK_START', 'reference': {'kind': NATIVE_REF_KIND,
        'id': row['id'], 'request_sha256': row['request_sha'], 'grant_sha256': row['grant_sha']},
        'task_start_authority': False, 'model_launched': False,
        'note': 'Historical custody only; current owner/source and scope admission are separate.'}


def native_consultation_request(directory, identifier, request_sha, review_sha, review_path):
    """Read-only reviewed request export. This never calls either provider."""
    from scripts.masterpiece import graph_ge_bridge as bridge
    directory = runtime.safe_directory(directory)
    row = _native_get(directory, identifier, request_sha); request = row['value']
    if not _native_consult_planned(request):
        raise graph.GraphError('native request planned no advisory consultation; start needs none')
    before = _native_controls(directory)
    response = _native_review_file(directory, review_path, review_sha)
    _native_review(response, request, request_sha)
    bridge._transport_service_profile(request['service'], _native_profile())
    bridge._transport_service_status(request['service'])
    _native_current(directory, request, before_start=True)
    if (_native_review_file(directory, review_path, review_sha) != response
            or _native_get(directory, identifier, request_sha) != row or _native_controls(directory) != before):
        raise graph.GraphError('native consultation review/source changed')
    return {'state': 'NATIVE_CONSULTATION_REVIEWED', 'request': native_dual_request(request, review_sha),
            'request_sha256': graph.digest(native_dual_request(request, review_sha)),
            'task_start_authority': False, 'model_launched': False}


from contextlib import contextmanager as _native_contextmanager


@_native_contextmanager
def _native_custody(directory, grant, runner, *, intake):
    from contextlib import ExitStack
    from scripts.masterpiece import control_plane as canonical
    if grant['kind'] == NATIVE_GRANT_V1:
        attempt = grant['attempt_directory']
    else:
        attempt = grant['advice']['attempt_directory'] if intake and grant['advice'] is not None else None
    with ExitStack() as stack:
        captures = [stack.enter_context(canonical.RetainedFileCapture(Path(grant['review_path']), 'native review')),
            stack.enter_context(canonical.RetainedFileCapture(Path(runner['identity_path']), 'native runtime identity'))]
        if attempt is not None:
            captures.append(stack.enter_context(canonical.RetainedTreeCapture(Path(attempt), 'native advice custody')))
        yield captures


def native_guidance(directory, selected, task, source):
    """Read-only primary guidance. A retained pointer is not fresh authority."""
    if (selected.get('action') != 'RESUME_HANDOFF'
            or not (product_tasks.is_setup_task(task) or product_tasks.is_development_task(task)
                    or product_tasks.is_reconciliation_task(task))):
        return selected
    with runtime.connect(directory) as db:
        active = handoffs.current_record(db)
        values = native_rows(db)
    if active is None:
        return selected
    cursor = {k: active[k] for k in ('id', 'owner', 'seq', 'head_sha')}
    matches = [r for r in values if r['value']['subject']['task'] == task['id']
        and r['value']['subject']['handoff'] == cursor
        and r['value']['subject']['reservation'] is None
        and r['value']['subject']['source_binding'] == source and r['grant'] is not None]
    latest = matches[-1] if matches else None
    return {**selected, 'native_development': {
        'action': 'REPLAY_NATIVE_TASK_START' if latest else 'PREPARE_NATIVE_TASK_START',
        'reference': None if latest is None else {'kind': NATIVE_REF_KIND, 'id': latest['id'],
            'request_sha256': latest['request_sha'], 'grant_sha256': latest['grant_sha']},
        'before_scoped_work': True, 'model_launched': False, 'task_start_authority': False,
        'applies_to': 'fresh native scoped development; checks, observation, completion renewal and closed recovery remain separate',
        'managed_route': 'existing reservation transport with actual reservation/review/owner-plan evidence; Laya/Jev advice is never required'}}


def native_resume(directory, owner, identifier, request_sha):
    row = _native_get(runtime.safe_directory(directory), identifier, request_sha)
    grant = row['grant']
    if grant is None:
        raise graph.GraphError('no retained native grant to resume; run native-task-start with its independent review')
    retained = grant if grant['kind'] == NATIVE_GRANT_V1 else grant['advice']
    return native_start(directory, owner, identifier, request_sha, grant['review_sha256'], Path(grant['review_path']),
        None if retained is None else {key: retained[key] for key in ('attempt_directory', 'result_sha256')})
