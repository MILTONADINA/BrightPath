"""Closed exact-change review contract; independence is operator-attested."""
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece.graph_tasks import exact_path
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece.graph_tasks import is_capture_task, CAPTURE_WRITE_PATHS

EXCLUSIONS = ["product-work", "deployment", "task-completion", "sweep-qualification",
              "sandbox-enforcement", "authenticated-reviewer-identity"]
PROPOSAL_FIELDS = {"kind", "task", "handoff", "owner", "seq", "graph_sha256", "source_binding",
                   "baseline", "capsule", "independent_scope_review_required",
                   "implementation_authority", "completion_authority"}
REVIEW_FIELDS = {"request_id", "request_sha256", "reviewer", "decision", "changes",
                 "findings", "limitations", "exclusions"}
PRODUCT_EXCLUSIONS = [item for item in EXCLUSIONS if item != "product-work"]
SPECIFICATION_EXCLUSIONS = PRODUCT_EXCLUSIONS + [
    'product-behaviour-acceptance', 'semantic-approval', 'profile-activation']
PRODUCT_PROPOSALS = frozenset({'PRODUCT_PROPOSAL_V1', 'SPECIFICATION_PROPOSAL_V1'})
# This finite policy namespace must remain importable during inverse publication
# after the product adapter is restored but before this policy file is restored.
# The ordinary candidate path still validates current task/source authority.
TASK_CATALOGUES = frozenset({"docs/product/BLUEPRINT_RECONCILIATION_TASKS.json",
                             "docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                             "docs/product/PRODUCT_TASK_BOUNDARIES.json"})
TASK_SUPPORT_PATHS = TASK_CATALOGUES | {'docs/product/PRODUCT_DEVELOPMENT_PLAN.md',
    'docs/product/GENERATED_CONTRACT_PATHS.json',
    'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
    'docs/architecture/BLUEPRINT_RECONCILIATION.json',
    'docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md'}


def product_request(request):
    """Closed tagged variant; old engineering request bytes keep their format."""
    if request.get('kind') == 'PRODUCT_INVERSE_V1':
        if (set(request) != {'kind', 'id', 'reviewer', 'proposal', 'handoff_head', 'authority_witness', 'exclusions', 'recovery'}
                or request['proposal']['kind'] != 'PRODUCT_RECOVERY_PROPOSAL_V1'
                or request['exclusions'] != PRODUCT_EXCLUSIONS):
            raise graph.GraphError('invalid closed product inverse request')
        return False
    if request.get("kind") not in {"PRODUCT_SCOPE_V1", "SPECIFICATION_SCOPE_V1"}:
        if "product_authority" in request or request.get("proposal", {}).get("kind") in PRODUCT_PROPOSALS:
            raise graph.GraphError("product request requires its closed tagged authority")
        return False
    fields = {"kind", "id", "reviewer", "proposal", "handoff_head", "authority_witness",
              "exclusions", "product_authority"}
    specification = request.get('kind') == 'SPECIFICATION_SCOPE_V1'
    expected_exclusions = SPECIFICATION_EXCLUSIONS if specification else PRODUCT_EXCLUSIONS
    if set(request) != fields or request["exclusions"] != expected_exclusions:
        raise graph.GraphError("invalid closed product scope request")
    authority = request["product_authority"]
    if (not isinstance(authority, dict) or set(authority) != {"kind", "reference", "identity", "inputs",
            "prerequisites", "prerequisite_receipts", "revocation", "declaration", "graph_sha256"}
            or authority["kind"] not in ({"SPECIFICATION_S0_AUTHORITY_V1"} if specification else
                {"PRODUCT_S0_AUTHORITY_V1", "FEATURE_PRODUCT_S0_AUTHORITY_V1"})
            or not product_tasks.is_development_task(authority["declaration"])
            or authority["declaration"]["id"] != request["proposal"]["task"]
            or request["reviewer"] == request["proposal"]["owner"]):
        raise graph.GraphError("invalid product source authority or self-review")
    if specification:
        if (not product_tasks.declarations.specification_task(authority['declaration']['payload'])
                or authority['reference'] is not None or authority['inputs'] != {}
                or authority['identity'] != {'source_binding': request['proposal']['source_binding'],
                    'baseline_sha256': graph.digest(request['proposal']['baseline'])}
                or request['proposal']['kind'] != 'SPECIFICATION_PROPOSAL_V1'
                or request['proposal']['product_binding'] != authority['declaration']['payload']['declaration_binding']
                or authority['graph_sha256'] != request['proposal']['graph_sha256']):
            raise graph.GraphError('specification authority escaped its closed documentation/source boundary')
        return True
    if product_tasks.declarations.specification_task(authority['declaration']['payload']):
        raise graph.GraphError('specification scope cannot be relabelled product implementation')
    if authority['kind'] == 'FEATURE_PRODUCT_S0_AUTHORITY_V1':
        from scripts.masterpiece import graph_feature_semantics as features
        proof = features.validate_proof(authority['identity'], current=True)
        payload = authority['declaration']['payload']
        if (authority['inputs'] != {} or authority['reference'] != proof['reference']
                or proof['task'] != request['proposal']['task']
                or proof['declaration_sha256'] != graph.digest({
                    key: value for key, value in payload.items() if key != 'declaration_binding'})
                or request['proposal']['kind'] != 'PRODUCT_PROPOSAL_V1'
                or request['proposal']['product_binding'] != payload['declaration_binding']
                or authority['graph_sha256'] != request['proposal']['graph_sha256']):
            raise graph.GraphError('feature authority escaped its exact task/declaration/source boundary')
        return True
    if (set(authority['identity']) != {'receipt_sha256', 'authorized_review_evidence_sha256', 'subject_id',
            'matrix_id', 'review_id', 'source', 'binding'} or set(authority['inputs']) != {'manifest', 'blueprint', 'bound'}
            or authority['reference']['receipt_sha256'] != authority['identity']['receipt_sha256']
            or request['proposal']['kind'] != 'PRODUCT_PROPOSAL_V1'
            or request['proposal']['product_binding'] != authority['declaration']['payload']['declaration_binding']
            or authority['graph_sha256'] != request['proposal']['graph_sha256']):
        raise graph.GraphError('product request changed semantic identity, typed inputs or source graph')
    for field in ('subject_id', 'matrix_id', 'review_id'):
        handoffs.text(authority['identity'][field], 'product ' + field)
    return True


def canonical_review_reference(request, default=None):
    """A feature reference is never a canonical Blueprint round location."""
    authority = request.get('product_authority')
    if authority is None:
        return default
    if authority.get('kind') == 'FEATURE_PRODUCT_S0_AUTHORITY_V1':
        return None
    return authority.get('reference', default)


def exclusions(request):
    product = product_request(request)
    return (SPECIFICATION_EXCLUSIONS if request.get('kind') == 'SPECIFICATION_SCOPE_V1' else
            PRODUCT_EXCLUSIONS if product or request.get('kind') == 'PRODUCT_INVERSE_V1' else EXCLUSIONS)


def engineering_path(path):
    return (path.startswith(("scripts/masterpiece/", ".cursor/rules/", ".claude/hooks/", ".claude/commands/"))
            or path in {"AGENTS.md", "CLAUDE.md", "scripts/ci-local-gates.sh", "docs/audit/VERIFICATION.md",
                        "docs/architecture/ENGINEERING_GRAPH.md", "docs/architecture/MASTERPIECE_WORKFLOW.md",
                        "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md",
                        ".github/workflows/code-quality-gates.yml",
                        ".github/brightpath-pr-contract.json", ".graph/project.json",
                        ".graph/security-baseline.json",
                        "scripts/ge-images/backend.Dockerfile",
                        "scripts/ge-images/portal.Dockerfile",
                        "scripts/ge-images/edge.Dockerfile",
                        "scripts/ge-images/python.Dockerfile"})


def candidate(proposal, value, binding, record, current):
    product = isinstance(proposal, dict) and proposal.get("kind") in PRODUCT_PROPOSALS
    native = isinstance(proposal, dict) and "task_start" in proposal
    if native:
        from scripts.masterpiece.graph_admission import task_start_reference
        task_start_reference(proposal['task_start'])
    ordered = isinstance(proposal, dict) and "ordered_setup" in proposal
    if ordered:
        from scripts.masterpiece.graph_execution import ordered_reference
        ordered_reference(proposal["ordered_setup"])
        if product:
            raise graph.GraphError("ordered setup cannot authorize product scope")
    if (not isinstance(proposal, dict) or set(proposal) != PROPOSAL_FIELDS | ({"product_binding"} if product else set()) | ({"ordered_setup"} if ordered else set()) | ({"task_start"} if native else set())
            or (proposal["kind"] not in PRODUCT_PROPOSALS if product else proposal["kind"] != "ENGINEERING_PROPOSAL_ONLY")
            or proposal["implementation_authority"] is not False or proposal["completion_authority"] is not False
            or proposal["independent_scope_review_required"] is not True
            or type(proposal["seq"]) is not int):
        raise graph.GraphError("invalid proposal authority or fields")
    if (proposal["task"], proposal["handoff"], proposal["owner"], proposal["seq"]) != (
            record["node"], record["id"], record["owner"], record["seq"]):
        raise graph.GraphError("proposal ownership or sequence changed")
    nodes, _, _ = graph.validate(value)
    task = nodes.get(record["node"], {})
    setup_task = product_tasks.is_setup_task(task)
    reconciliation_task = product_tasks.is_reconciliation_task(task)
    development_task = product_tasks.is_development_task(task)
    if product:
        from scripts.masterpiece import graph_product_execution
        graph_product_execution.recipe(task)
        if not development_task or proposal["product_binding"] != task["payload"]["declaration_binding"]:
            raise graph.GraphError("product declaration binding changed")
        if (proposal['kind'] == 'SPECIFICATION_PROPOSAL_V1') != product_tasks.declarations.specification_task(task['payload']):
            raise graph.GraphError('specification proposal tag does not match its exact D1 document task')
    elif not (setup_task or reconciliation_task or is_capture_task(task)):
        raise graph.GraphError("scope adapter does not admit product or owner work")
    if (proposal["graph_sha256"] != graph.digest(value) or proposal["source_binding"] != binding
            or proposal["baseline"] != current):
        raise graph.GraphError("proposal source or original workspace baseline changed")
    capsule = proposal["capsule"]
    if "generation" in capsule:
        from scripts.masterpiece import graph_generated
        graph_generated.current_proposal(proposal)
    if capsule.get("schema_version") != 1:
        raise graph.GraphError("inverse-mode capsules require separate recovery admission")
    if workspace.compare(current, capsule, current)["state"] != "NOT_APPLIED":
        raise graph.GraphError("scope request requires an unapplied exact proposal")
    intended_paths = set(task["payload"]["write_paths"])
    if "generation" in capsule:
        intended_paths.update(product_tasks.declarations.generated_paths(task["payload"], root=graph.ROOT))
    for change in capsule["changes"]:
        path = change["path"]
        exact_path(path, graph.ROOT, graph.GraphError)
        task_catalogue = setup_task and task['id'] == 'GRAPH-TASKS' and path in TASK_SUPPORT_PATHS
        if product:
            if not product_tasks.declarations.product_write_path(task['payload']['package'], path):
                raise graph.GraphError("product scope escaped its namespace")
        elif is_capture_task(task):
            if path not in CAPTURE_WRITE_PATHS:
                raise graph.GraphError("initial Blueprint capture escaped its exact documentation ceiling")
        elif reconciliation_task:
            if not product_tasks.documentation_path(path):
                raise graph.GraphError("Blueprint reconciliation proposal is outside its documentation-only namespace")
        elif not (engineering_path(path) or task_catalogue):
            raise graph.GraphError("proposal is outside the engineering control namespace")
        if path not in intended_paths or workspace.ignored(graph.ROOT, path):
            raise graph.GraphError("proposal exceeds current graph-declared scope")


def image_digest(item):
    return graph.digest(item) if item is not None else None


def review(response, request, request_sha):
    if "ordered_setup" in request["proposal"]:
        from scripts.masterpiece.graph_execution import ordered_reference
        ordered_reference(request["proposal"]["ordered_setup"])
        if request["proposal"]["kind"] != "ENGINEERING_PROPOSAL_ONLY":
            raise graph.GraphError("ordered setup review cannot grant product authority")
    product = product_request(request)
    fields = REVIEW_FIELDS | ({"repair_assessment"} if "repair" in request else set()) | ({"recovery_assessment"} if "recovery" in request else set())
    if product:
        fields |= {"product_assessment"}
    if not isinstance(response, dict) or set(response) != fields:
        raise graph.GraphError("invalid exact-scope review fields")
    if (response["request_id"] != request["id"] or response["request_sha256"] != request_sha
            or response["reviewer"] != request["reviewer"] or response["exclusions"] != exclusions(request)
            or response["decision"] not in ("ACCEPT", "REJECT")):
        raise graph.GraphError("scope review identity, decision or exclusions changed")
    for field in ("findings", "limitations"):
        if not isinstance(response[field], list):
            raise graph.GraphError("explicit review findings and limitations required")
        for item in response[field]:
            handoffs.text(item, field)
    if not isinstance(response["changes"], list):
        raise graph.GraphError("exact change assessments required")
    expected = request["proposal"]["capsule"]["changes"]
    if response["decision"] == "REJECT":
        if not response["findings"] and not response["limitations"]:
            raise graph.GraphError("rejected review requires its reason")
        return False
    if response["findings"] or response["limitations"] or len(response["changes"]) != len(expected):
        raise graph.GraphError("accepted review has unresolved or missing assessments")
    if product:
        assessment = response["product_assessment"]
        if (not isinstance(assessment, dict) or set(assessment) != {
                "authority_sha256", "product_binding_sha256", "scope_fit", "prerequisite_fit", "trace_fit", "recipe_fit", "falsifier"}
                or assessment["authority_sha256"] != graph.digest(request["product_authority"])
                or assessment["product_binding_sha256"] != graph.digest(request["proposal"]["product_binding"])):
            raise graph.GraphError("product assessment lacks exact semantic/declaration identities")
        for field in ("scope_fit", "prerequisite_fit", "trace_fit", "recipe_fit", "falsifier"):
            handoffs.text(assessment[field], "independent product " + field)
    if "repair" in request:
        assessment = response["repair_assessment"]
        if (not isinstance(assessment, dict) or set(assessment) != {"repair_sha256", "criterion", "diagnosis", "falsifier"}
                or assessment["repair_sha256"] != graph.digest(request["repair"])
                or assessment["criterion"] != request["repair"]["criterion"]):
            raise graph.GraphError("independent repair diagnosis is missing or not bound to this failure/criterion")
        handoffs.text(assessment["diagnosis"], "independently inspected repair diagnosis")
        handoffs.text(assessment["falsifier"], "independent repair falsifier")
    if "recovery" in request:
        assessment = response["recovery_assessment"]
        if (not isinstance(assessment, dict) or set(assessment) != {"recovery_sha256", "purpose", "preservation", "falsifier"}
                or assessment["recovery_sha256"] != graph.digest(request["recovery"])
                or assessment["purpose"] != "RESTORE_TO_REVIEW"):
            raise graph.GraphError("independent inverse recovery assessment is missing or changed")
        handoffs.text(assessment["preservation"], "independent current/original edit preservation")
        handoffs.text(assessment["falsifier"], "independent inverse recovery falsifier")
    for assessment, change in zip(response["changes"], expected):
        if not isinstance(assessment, dict) or set(assessment) != {"path", "before", "after", "preservation", "reason"}:
            raise graph.GraphError("invalid exact change assessment")
        preservation = "PRESERVED" if change["dirty_preservation_review_required"] else "NOT_APPLICABLE"
        if (assessment["path"] != change["path"] or assessment["before"] != image_digest(change["before"])
                or assessment["after"] != image_digest(change["after"]) or assessment["preservation"] != preservation):
            raise graph.GraphError("reviewed delta or dirty preservation does not match")
        handoffs.text(assessment["reason"], "independently inspected change/preservation reason")
    return True
