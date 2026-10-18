"""Real Git/SQLite scope tests; prerequisite admission is explicitly doubled."""
import copy
from contextlib import redirect_stdout
import hashlib
import io
import json
import unittest
import uuid
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import test_graph_admission as fixtures


class TaskCatalogueScopeTests(unittest.TestCase):
    """Actual Git/SQLite proposal/review; prerequisite evidence is doubled.

    Catalogue contents and reviewer prose are explicit synthetic fixtures, never
    product approval. The real policy, baseline, capsule and review import run.
    """
    def setUp(self):
        import tempfile
        from pathlib import Path
        from scripts.masterpiece import test_graph_product_tasks as product_fixtures
        from scripts.masterpiece import graph_workspace as workspace
        from scripts.masterpiece import graph_admission as admission
        product_fixtures.ProductConsumerFixture.setUp(self)
        native = fixtures.synthetic_native_prerequisite()
        native.__enter__(); self.addCleanup(native.__exit__, None, None, None)
        self.workspace, self.admission = workspace, admission
        # Source-copy helpers are only fixture construction, not an import hook.
        self.build_source = graph.build
        self.value = self.build_source(self.root)
        workspace.git(self.root, "init", "-q")
        workspace.git(self.root, "add", ".")
        workspace.git(self.root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                      "commit", "-qm", "Disposable catalogue scope fixture")
        self.write("backend/src/outside-synthetic.ts", b"UNRELATED DIRTY WORK\n")
        temporary = tempfile.TemporaryDirectory(prefix="catalogue-scope-evidence-")
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        runtime.initialize(self.directory)
        for context in (patch.object(graph, "ROOT", self.root),
                        patch.object(graph, "build", return_value=self.value),
                        patch.object(runtime, "binding", side_effect=graph.digest),
                        patch.object(scopes, "eligible", return_value=None)):
            context.start()
            self.addCleanup(context.stop)
        selected = {"action": "REVIEW_OR_DECOMPOSE", "node": "GRAPH-TASKS",
                    "graph_sha256": graph.digest(self.value), "source_binding": graph.digest(self.value)}
        with patch.object(controller, "next_work", return_value=selected):
            self.active = handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))["active"]

    def write(self, relative, raw):
        target = self.root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)

    def ref(self, anchor):
        from scripts.masterpiece.test_graph_product_tasks import ProductConsumerFixture
        return ProductConsumerFixture.ref(self, anchor)

    def prepare(self, path=None, raw=None):
        import base64
        from scripts.masterpiece import graph_product_tasks as products
        changes = ({products.DEVELOPMENT_PATH: json.dumps(self.catalogue).encode(),
                    products.BOUNDARIES_PATH: json.dumps(self.boundaries).encode()}
                   if path is None else {path: raw or b"Synthetic proposal\n"})
        return self.admission.prepare(self.directory, "codex-main", self.active["id"], 0,
            {"changes": [{"path": name, "after_base64": base64.b64encode(data).decode()}
                         for name, data in changes.items()]})

    response = lambda self, requested, **kwargs: ScopeTests.response(self, requested, **kwargs)
    record = lambda self, requested, **kwargs: ScopeTests.record(self, requested, **kwargs)

    def candidate(self, proposal, value=None):
        with runtime.connect(self.directory) as db:
            record = handoffs.current_record(db)
        value = value or self.value
        proposal = {**proposal, "graph_sha256": graph.digest(value), "source_binding": graph.digest(value)}
        return policy.candidate(proposal, value, graph.digest(value), record, self.workspace.snapshot(self.root))

    def test_actual_tasks_proposal_and_review_admit_exact_catalogues(self):
        before = self.workspace.snapshot(self.root)
        proposal = self.prepare()
        requested = scopes.create(self.directory, "codex-main", self.active["id"], 0,
                                  "independent-fixture-reviewer", proposal)
        result = self.record(requested)
        self.assertEqual(result["state"], "IMPLEMENT_EXACT_SCOPE")
        self.assertEqual(set(result["write_paths"]), set(policy.TASK_CATALOGUES) - {policy.product_tasks.CATALOG_PATH})
        self.assertFalse(result["completion_authority"])
        self.assertEqual(self.workspace.snapshot(self.root), before)
        self.assertEqual((self.root / "backend/src/outside-synthetic.ts").read_bytes(), b"UNRELATED DIRTY WORK\n")

    def test_all_three_exact_names_are_t_only_not_global_engineering_paths(self):
        for path in sorted(policy.TASK_CATALOGUES):
            self.assertFalse(policy.engineering_path(path))
            self.candidate(self.prepare(path))
        for task_id in ("GRAPH-ADMISSION", "GRAPH-EXECUTION", "GRAPH-COMPLETION"):
            value = copy.deepcopy(self.value)
            node = next(node for node in value["nodes"] if node["id"] == task_id)
            node["payload"]["write_paths"].extend(sorted(policy.TASK_CATALOGUES))
            proposal = self.prepare()
            proposal["task"] = task_id
            with runtime.connect(self.directory) as db:
                record = handoffs.current_record(db)
            record["node"] = task_id
            proposal.update(graph_sha256=graph.digest(value), source_binding=graph.digest(value))
            with self.subTest(task=task_id), self.assertRaisesRegex(graph.GraphError, "namespace"):
                policy.candidate(proposal, value, graph.digest(value), record, self.workspace.snapshot(self.root))

    def test_owner_kind_class_and_payload_identity_spoofs_refuse(self):
        for field, replacement, payload in (("authority", "owner", False), ("kind", "gate", False),
                ("authority", "owner", True), ("package", "D1", True),
                ("id", "GRAPH-ADMISSION", True), ("work_kind", "PRODUCT_DEVELOPMENT_DECLARATION", True)):
            value = copy.deepcopy(self.value)
            node = next(node for node in value["nodes"] if node["id"] == "GRAPH-TASKS")
            (node["payload"] if payload else node)[field] = replacement
            with self.subTest(field=field, payload=payload), self.assertRaises(graph.GraphError):
                self.candidate(self.prepare(), value)

    def test_undeclared_catalogue_and_declared_unrelated_document_refuse(self):
        proposal = self.prepare()
        value = copy.deepcopy(self.value)
        task = next(node for node in value["nodes"] if node["id"] == "GRAPH-TASKS")
        task["payload"]["write_paths"].remove(policy.product_tasks.DEVELOPMENT_PATH)
        with self.assertRaisesRegex(graph.GraphError, "declared scope"):
            self.candidate(proposal, value)
        for path in ("docs/product/PRODUCT_SPEC.md", "docs/product/OTHER_TASKS.json"):
            actual = next(node for node in self.value["nodes"] if node["id"] == "GRAPH-TASKS")
            actual["payload"]["write_paths"].append(path)
            with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, "namespace"):
                self.candidate(self.prepare(path))

    def test_ignored_and_unsafe_catalogue_paths_refuse(self):
        path = policy.product_tasks.DEVELOPMENT_PATH
        self.write(".gitignore", (path + "\n").encode())
        with self.assertRaises(graph.GraphError):
            self.candidate(self.prepare(path))
        for unsafe in ("docs/product/../product/PRODUCT_DEVELOPMENT_TASKS.json",
                       "docs/product//PRODUCT_DEVELOPMENT_TASKS.json", "docs/product/*.json"):
            with self.subTest(path=unsafe), self.assertRaises(graph.GraphError):
                self.prepare(unsafe)
        (self.root / path).symlink_to(self.root / "absent.json")
        with self.assertRaises(graph.GraphError):
            self.prepare(path)

    def test_dirty_catalogue_review_requires_exact_preservation(self):
        path = policy.product_tasks.DEVELOPMENT_PATH
        self.write(path, b"SYNTHETIC PREEXISTING UNTRACKED DRAFT\n")
        proposal = self.prepare(path, b"SYNTHETIC PREEXISTING UNTRACKED DRAFT\nreviewed addition\n")
        requested = scopes.create(self.directory, "codex-main", self.active["id"], 0,
                                  "independent-fixture-reviewer", proposal)
        response = self.response(requested)
        response["changes"][0]["preservation"] = "NOT_APPLICABLE"
        with self.assertRaisesRegex(graph.GraphError, "dirty preservation"):
            self.record(requested, response=response)
        self.assertTrue(self.record(requested)["implementation_authority"])
        self.assertEqual((self.root / path).read_bytes(), b"SYNTHETIC PREEXISTING UNTRACKED DRAFT\n")

    def test_stale_workspace_and_generation_refuse_without_restoration(self):
        proposal = self.prepare()
        self.write("backend/src/outside-synthetic.ts", b"LATER DIRTY WORK\n")
        with self.assertRaisesRegex(graph.GraphError, "baseline"):
            self.candidate(proposal)
        products = policy.product_tasks
        raw = (self.root / products.CATALOG_PATH).read_bytes()
        self.write(products.CATALOG_PATH, raw + b"\n")
        with self.assertRaisesRegex(graph.GraphError, "stale or hand-edited"):
            products.load(self.root, graph.read_source, graph.GraphError)
        self.assertEqual((self.root / "backend/src/outside-synthetic.ts").read_bytes(), b"LATER DIRTY WORK\n")

    def test_existing_setup_bp_and_product_refusal_are_preserved(self):
        for key, path in (("GRAPH-ADMISSION", "scripts/masterpiece/graph_admission.py"),
                          ("BP-RECON-001", "docs/product/PRODUCT_SPEC.md")):
            proposal = self.prepare("scripts/masterpiece/graph_tasks.py")
            with runtime.connect(self.directory) as db:
                record = handoffs.current_record(db)
            record["node"] = key
            task = next(node for node in self.value["nodes"] if node["id"] == key)
            baseline = self.workspace.snapshot(self.root)
            proposal.update(task=key, capsule=self.workspace.propose(baseline, task["payload"]["write_paths"], {path: b"fixture delta\n"}))
            policy.candidate(proposal, self.value, graph.digest(self.value), record, baseline)
        with runtime.connect(self.directory) as db:
            record = handoffs.current_record(db)
        proposal = self.prepare()
        record["node"] = proposal["task"] = "D1"
        with self.assertRaisesRegex(graph.GraphError, "product or owner"):
            policy.candidate(proposal, self.value, graph.digest(self.value), record, self.workspace.snapshot(self.root))

    def test_actual_product_declaration_cannot_prepare_or_activate_scope(self):
        proposal = self.prepare()
        self.write(policy.product_tasks.DEVELOPMENT_PATH, json.dumps(self.catalogue).encode())
        self.write(policy.product_tasks.BOUNDARIES_PATH, json.dumps(self.boundaries).encode())
        self.value.update(self.build_source(self.root))
        with runtime.connect(self.directory) as db:
            record = handoffs.current_record(db)
        record["node"] = self.task["id"]
        proposal["task"] = self.task["id"]
        proposal.update(graph_sha256=graph.digest(self.value), source_binding=graph.digest(self.value))
        with patch.object(handoffs, "current_record", return_value=record):
            # A typed declaration now permits a review-only proposal. It cannot
            # supply the separately replayed canonical semantic process proof.
            product_proposal = self.prepare(self.target)
            self.assertEqual(product_proposal["kind"], "PRODUCT_PROPOSAL_V1")
            self.assertFalse(product_proposal["implementation_authority"])
            self.assertFalse(product_proposal["completion_authority"])
            self.assertTrue(product_proposal["independent_scope_review_required"])
            with self.assertRaises(graph.GraphError):
                scopes.create(self.directory, "codex-main", self.active["id"], 0,
                              "independent-fixture-reviewer", product_proposal)
            with self.assertRaisesRegex(graph.GraphError, "product or owner"):
                scopes.create(self.directory, "codex-main", self.active["id"], 0,
                              "independent-fixture-reviewer", proposal)
        self.assertEqual(scopes.observe(self.directory)["state"], "NO_OPEN_SCOPE")

    def test_generated_target_protection_and_reviewed_delta_binding_remain_closed(self):
        task = next(node for node in self.value["nodes"] if node["id"] == "GRAPH-TASKS")
        protected = "apps/portal/src/integrations/supabase/types.ts"
        task["payload"]["write_paths"].append(protected)
        with self.assertRaisesRegex(graph.GraphError, "outside admissible"):
            self.prepare(protected)
        proposal = self.prepare()
        requested = scopes.create(self.directory, "codex-main", self.active["id"], 0,
                                  "independent-fixture-reviewer", proposal)
        response = self.response(requested)
        response["changes"][0]["after"] = "0" * 64
        with self.assertRaisesRegex(graph.GraphError, "reviewed delta"):
            self.record(requested, response=response)
        with self.assertRaisesRegex(graph.GraphError, "self-review"):
            scopes.create(self.directory, "codex-main", self.active["id"], 0, "codex-main", proposal)

    def test_frozen_plan_support_is_exact_tasks_only_and_needs_declaration(self):
        for path in ('docs/product/PRODUCT_DEVELOPMENT_PLAN.md',
                     'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
                     'docs/architecture/BLUEPRINT_RECONCILIATION.json'):
            with self.subTest(path=path):
                self.assertNotIn(path, policy.TASK_CATALOGUES)
                self.assertIn(path, policy.TASK_SUPPORT_PATHS)
                self.assertFalse(policy.engineering_path(path))
                proposal = self.prepare(path, b'SYNTHETIC frozen work input; never product approval\n')
                self.candidate(proposal)
                value = copy.deepcopy(self.value)
                next(node for node in value['nodes'] if node['id'] == 'GRAPH-TASKS')['payload']['write_paths'].remove(path)
                with self.assertRaisesRegex(graph.GraphError, 'declared scope'):
                    self.candidate(proposal, value)
        for other in ('docs/product/OTHER_PLAN.md', 'docs/product/PRODUCT_SPEC.md',
                      'docs/product/PRODUCT_REQUIREMENT_REGISTER_EXTRA.csv',
                      'docs/architecture/BLUEPRINT_RECONCILIATION_EXTRA.json'):
            next(node for node in self.value['nodes'] if node['id'] == 'GRAPH-TASKS')['payload']['write_paths'].append(other)
            with self.assertRaisesRegex(graph.GraphError, 'namespace'):
                self.candidate(self.prepare(other))

    def test_mixed_namespace_modules_preserve_exact_inverse_and_refuse_undeclared_plan(self):
        """Fresh imports + real Git capsule/inverse; prerequisite origin is synthetic."""
        import subprocess, sys, tempfile
        from pathlib import Path
        harness = r'''import contextlib, copy, hashlib, json, sys
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, sys.argv[1])
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import engineering_graph_runtime as runtime
repo=Path(sys.argv[2]);historical=json.loads(Path(sys.argv[3]).read_text());target=sys.argv[4]
workspace.git(repo,'init','-q');(repo/'outside.txt').write_text('SYNTHETIC preserved outside')
workspace.git(repo,'add','.');workspace.git(repo,'-c','user.name=Synthetic','-c','user.email=fixture@example.invalid','commit','-qm','Synthetic inverse base')
baseline=workspace.snapshot(repo);forward=workspace.propose(baseline,[target],{target:b'SYNTHETIC applied image\n'})
path=repo/target;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b'SYNTHETIC applied image\n')
current=workspace.snapshot(repo)
root_proposal={'baseline':baseline,'capsule':forward,'task':'GRAPH-TASKS'}
request={'proposal':root_proposal};raw=json.dumps(request)
root={'id':'root-fixture','request':raw,'request_sha':hashlib.sha256(raw.encode()).hexdigest()}
origin={**root,'response_sha':'SYNTHETIC-REVIEW','closure_sha':'SYNTHETIC-CLOSURE'}
record={'node':'GRAPH-TASKS','owner':'synthetic-owner','id':'synthetic-handoff','seq':0,'head_sha':'synthetic-head'}
delta,modes=repairs.rollback_delta(root,current,{'before_images':[{'path':target,'before_base64':None}]})
capsule=workspace.propose(current,list(delta),delta,restore_modes=modes)
proposal={'kind':'ENGINEERING_RECOVERY_PROPOSAL_ONLY','task':'GRAPH-TASKS','handoff':record['id'],'owner':record['owner'],'seq':0,
 'graph_sha256':graph.digest(historical),'source_binding':'SYNTHETIC-SOURCE','baseline':current,'capsule':capsule,
 'independent_scope_review_required':True,'implementation_authority':False,'completion_authority':False}
with patch.object(runtime,'connect',lambda *a,**k:contextlib.nullcontext(object())), \
 patch.object(repairs,'recovery_origin',lambda *a,**k:(origin,root,historical)), \
 patch.object(handoffs,'current_record',lambda db:record), \
 patch.object(repairs,'inverse_source_binding',lambda *a:'SYNTHETIC-SOURCE'):
 result=repairs.validate_recovery(repo,proposal,record,current,{})
 assert result['restored_images']=={target:None}
 assert workspace.snapshot(repo)==current
 if target.endswith('PRODUCT_DEVELOPMENT_PLAN.md'):
  next(node for node in historical['nodes'] if node['id']=='GRAPH-TASKS')['payload']['write_paths'].remove(target)
  proposal['graph_sha256']=graph.digest(historical)
  try:repairs.validate_recovery(repo,proposal,record,current,{})
  except graph.GraphError:pass
  else:raise AssertionError('Undeclared plan inverse accepted')
print('EXACT_INVERSE_PRESERVED')
'''
        source = Path(__file__).resolve().parent
        for old_policy, old_repairs in ((True, False), (False, False), (False, True), (True, True)):
            with self.subTest(old_policy=old_policy, old_repairs=old_repairs), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                modules = root / 'modules/scripts/masterpiece'
                modules.mkdir(parents=True)
                for original in source.glob('*.py'):
                    raw = original.read_text()
                    if original.name == 'graph_scope_policy.py' and old_policy:
                        definition = ("TASK_SUPPORT_PATHS = TASK_CATALOGUES | {'docs/product/PRODUCT_DEVELOPMENT_PLAN.md',\n"
                                      "    'docs/product/GENERATED_CONTRACT_PATHS.json',\n"
                                      "    'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',\n"
                                      "    'docs/architecture/BLUEPRINT_RECONCILIATION.json',\n"
                                      "    'docs/product/PORTAL_SENTRY_SDK_COMPAT_SPEC.md'}")
                        self.assertEqual(raw.count(definition), 1,
                                         "mixed-version fixture must remove the actual current support declaration")
                        raw = raw.replace(definition, '')
                        raw = raw.replace('path in TASK_SUPPORT_PATHS', 'path in TASK_CATALOGUES')
                        self.assertNotIn('TASK_SUPPORT_PATHS', raw,
                                         "old policy fixture must exercise absent-constant fallback")
                    if original.name == 'graph_repairs.py' and old_repairs:
                        raw = raw.replace('getattr(policy, "TASK_SUPPORT_PATHS", policy.TASK_CATALOGUES |\n                                {"docs/product/PRODUCT_DEVELOPMENT_PLAN.md", "docs/product/GENERATED_CONTRACT_PATHS.json"})', 'policy.TASK_CATALOGUES')
                    (modules / original.name).write_text(raw)
                repo = root / 'repo'
                repo.mkdir()
                graph_path = root / 'historical.json'
                graph_path.write_text(json.dumps(self.value))
                # Before both helpers exist, only helper-installation paths have
                # been published. The frozen plan is a later separate scope.
                target = ('scripts/masterpiece/graph_scope_policy.py' if old_repairs
                          else 'docs/product/PRODUCT_DEVELOPMENT_PLAN.md')
                result = subprocess.run([sys.executable, '-I', '-B', '-c', harness,
                    str(root / 'modules'), str(repo), str(graph_path), target],
                    capture_output=True, text=True, timeout=30)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn('EXACT_INVERSE_PRESERVED', result.stdout)


class ScopeTests(unittest.TestCase):
    def setUp(self):
        fixtures.AdmissionProposalTests.setUp(self)
        self.original_eligible = scopes.eligible
        original_path = policy.engineering_path
        for context in (patch.object(graph, "ROOT", self.root), patch.object(graph, "build", return_value=self.value),
                        patch.object(scopes, "eligible", return_value=None),
                        patch.object(policy, "engineering_path", side_effect=lambda path: path.startswith("src/") or original_path(path))):
            context.start()
            self.addCleanup(context.stop)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self)

    assign = fixtures.AdmissionProposalTests.assign

    def request(self, **kwargs):
        return scopes.create(self.directory, kwargs.get("owner", "codex-main"), self.active["id"],
                             kwargs.get("seq", 0), kwargs.get("reviewer", "independent-reviewer"),
                             kwargs.get("proposal", self.proposal),
                             **({"repair": kwargs["repair"]} if "repair" in kwargs else {}),
                             **({"recovery": kwargs["recovery"]} if "recovery" in kwargs else {}))

    def response(self, requested, **kwargs):
        request = requested["request"]
        return {"request_id": request["id"], "request_sha256": requested["request_sha256"],
                "reviewer": request["reviewer"], "decision": "ACCEPT", "findings": [], "limitations": [],
                "exclusions": policy.EXCLUSIONS,
                "changes": [{"path": item["path"], "before": policy.image_digest(item["before"]),
                             "after": policy.image_digest(item["after"]),
                             "preservation": "PRESERVED" if item["dirty_preservation_review_required"] else "NOT_APPLICABLE",
                             "reason": "Synthetic independent assessment for this fixture's exact delta."}
                            for item in request["proposal"]["capsule"]["changes"]], **kwargs}

    def record(self, requested, response=None, review_sha=None):
        path = self.directory / "fixture-review.json"
        raw = json.dumps(response if response is not None else self.response(requested)).encode()
        path.write_bytes(raw)
        return scopes.record_review(self.directory, requested["request"]["id"], requested["request_sha256"],
                                    review_sha or hashlib.sha256(raw).hexdigest(), path)

    def retained(self):
        with runtime.connect(self.directory) as db:
            return scopes.rows(db)

    def close(self, requested, seq=0, owner="codex-main"):
        return scopes.close(self.directory, owner, self.active["id"], seq, requested["request"]["id"], "Fixture nonterminal close")

    def test_request_retains_original_proposal_without_authority_or_source_writes(self):
        requested = self.request()
        self.assertFalse(requested["implementation_authority"])
        self.assertEqual(scopes.observe(self.directory)["state"], "SCOPE_REVIEW_PENDING")
        self.assertEqual(graph.strict_json(self.retained()[0]["request"])["proposal"], self.proposal)
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")

    def test_review_activates_exact_engineering_scope_not_task_completion(self):
        result = self.record(self.request())
        self.assertEqual(result["state"], "IMPLEMENT_EXACT_SCOPE")
        self.assertTrue(result["implementation_authority"])
        self.assertFalse(result["completion_authority"])
        self.assertEqual(result["write_paths"], ["src/edit.txt"])
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")

    def test_negative_review_is_retained_and_cannot_be_replaced_by_green(self):
        requested = self.request()
        result = self.record(requested, self.response(requested, decision="REJECT", findings=["Unacceptable preservation"], changes=[]))
        self.assertEqual(result["state"], "SCOPE_REVIEW_REJECTED")
        with self.assertRaisesRegex(graph.GraphError, "cannot replace"):
            self.record(requested)
        self.assertIn("Unacceptable preservation", self.retained()[0]["response"])

    def test_substituted_hash_identity_or_exact_change_cannot_activate(self):
        requested = self.request()
        with self.assertRaisesRegex(graph.GraphError, "hash/size"):
            self.record(requested, review_sha="0" * 64)
        for field, value in (("reviewer", "codex-main"), ("request_id", "forged"), ("exclusions", []), ("changes", [])):
            with self.subTest(field=field), self.assertRaises(graph.GraphError):
                self.record(requested, self.response(requested, **{field: value}))
        response = self.response(requested)
        response["changes"][0]["after"] = "0" * 64
        with self.assertRaisesRegex(graph.GraphError, "reviewed delta"):
            self.record(requested, response)
        self.assertIsNone(self.retained()[0]["response"])

    def test_dirty_preservation_needs_separate_exact_assessment(self):
        (self.root / "src/edit.txt").write_bytes(b"engineer work\n")
        self.proposal = fixtures.AdmissionProposalTests.prepare(self)
        requested = self.request()
        response = self.response(requested)
        response["changes"][0]["preservation"] = "NOT_APPLICABLE"
        with self.assertRaisesRegex(graph.GraphError, "dirty preservation"):
            self.record(requested, response)
        self.assertTrue(self.record(requested)["implementation_authority"])

    def test_duplicate_import_is_idempotent_not_another_activation(self):
        requested = self.request()
        first = self.record(requested)
        before = self.retained()
        self.assertEqual(self.record(requested), first)
        self.assertEqual(self.retained(), before)

    def test_stale_original_proposal_is_not_rebased_to_current_dirty_tree(self):
        (self.root / "src/keep.txt").write_bytes(b"later engineer work\n")
        with self.assertRaisesRegex(graph.GraphError, "original workspace baseline"):
            self.request()
        self.assertEqual(self.retained(), [])
        self.assertEqual((self.root / "src/keep.txt").read_bytes(), b"later engineer work\n")

    def test_pending_and_active_scope_both_exclude_overlapping_requests(self):
        requested = self.request()
        with self.assertRaisesRegex(graph.GraphError, "close the retained scope"):
            self.request()
        self.record(requested)
        with self.assertRaisesRegex(graph.GraphError, "close the retained scope"):
            self.request()
        self.assertEqual(len(self.retained()), 1)

    def test_wrong_owner_sequence_and_self_review_are_refused(self):
        for arguments in ({"owner": "wrong"}, {"seq": 1}, {"seq": False}, {"reviewer": "codex-main"}):
            with self.subTest(arguments=arguments), self.assertRaises(graph.GraphError):
                self.request(**arguments)

    def test_product_task_cannot_borrow_scope_adapter_authority(self):
        proposal = copy.deepcopy(self.proposal)
        proposal["task"] = "D1"
        with runtime.connect(self.directory) as db:
            record = handoffs.current_record(db)
        record["node"] = "D1"
        with self.assertRaisesRegex(graph.GraphError, "product or owner"):
            policy.candidate(proposal, self.value, runtime.binding(self.value), record, self.baseline)

    def test_tool_parity_allows_only_its_exact_ci_workflow_path(self):
        self.assertTrue(policy.engineering_path(".github/workflows/code-quality-gates.yml"))
        for path in (".github/workflows/deploy.yml", ".github/workflows/code-quality-gates.yaml",
                     ".github/actions/quality/action.yml"):
            with self.subTest(path=path):
                self.assertFalse(policy.engineering_path(path))

    def test_bridge_and_publication_allow_only_exact_configuration_paths(self):
        self.assertTrue(policy.engineering_path(".graph/project.json"))
        agent_paths = (".graph/security-baseline.json",
                       "scripts/ge-images/backend.Dockerfile", "scripts/ge-images/portal.Dockerfile",
                       "scripts/ge-images/edge.Dockerfile", "scripts/ge-images/python.Dockerfile")
        for path in agent_paths:
            with self.subTest(path=path):
                self.assertTrue(policy.engineering_path(path))
        self.assertTrue(policy.engineering_path(".github/brightpath-pr-contract.json"))
        for path in (".graph/local/laya-token", ".graph/decisions.json",
                     ".graph/security-baseline.json.bak", ".graph/security-baseline.local.json",
                     ".graph/sub/security-baseline.json", ".graph/security-baseline.json/secrets",
                     "scripts/ge-images/", "scripts/ge-images/other.Dockerfile",
                     "scripts/ge-images/python.Dockerfile.bak", "scripts/ge-images/python.Dockerfile/secrets",
                     "scripts/ge-images/sub/python.Dockerfile", "scripts/ge-images/python.dockerfile",
                     "scripts/ge-images/../masterpiece/secret", ".github/brightpath-pr-contract.json.bak"):
            with self.subTest(path=path):
                self.assertFalse(policy.engineering_path(path))
        # Namespace eligibility alone never grants this ADMISSION fixture a write.
        for path in agent_paths:
            with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, "outside admissible task scope"):
                fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
                    {"path": path, "after_base64": "e30="}]})

    def test_replayed_prerequisite_revocation_removes_write_authority(self):
        self.record(self.request())
        with patch.object(scopes, "eligible", side_effect=graph.GraphError("revoked receipt")):
            result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "SCOPE_REVALIDATION_REQUIRED")
        self.assertFalse(result["implementation_authority"])

    def test_prerequisite_witness_changes_cannot_hide_behind_same_source(self):
        self.record(self.request())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("INSERT INTO attempts VALUES ('new-failure','GRAPH-RUNTIME','old','FAILED',1,NULL,NULL,NULL)")
        result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "SCOPE_REVALIDATION_REQUIRED")
        self.assertIn("prerequisite witness", result["reason"])

    def test_unapplied_scope_rechecks_source_binding(self):
        self.record(self.request())
        with patch.object(runtime, "binding", return_value="changed"):
            result = scopes.observe(self.directory)
        self.assertFalse(result["implementation_authority"])
        self.assertEqual(result["state"], "SCOPE_REVALIDATION_REQUIRED")

    def test_outside_changes_revoke_active_scope_without_restoring_files(self):
        self.record(self.request())
        (self.root / "src/keep.txt").write_bytes(b"outside delta\n")
        result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "SCOPE_REVALIDATION_REQUIRED")
        self.assertEqual((self.root / "src/keep.txt").read_bytes(), b"outside delta\n")

    def test_exact_after_image_drives_verification_with_no_write_authority(self):
        self.record(self.request())
        (self.root / "src/edit.txt").write_bytes(b"exact proposed delta\n")
        result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "VERIFY_SCOPED_CHANGE")
        self.assertFalse(result["implementation_authority"])
        self.assertFalse(result["completion_authority"])

    def test_partial_application_requires_reconciliation_not_automatic_retry(self):
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": "YQ=="}, {"path": "src/new.txt", "after_base64": "Yg=="}]})
        self.record(self.request())
        (self.root / "src/edit.txt").write_bytes(b"a")
        result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "RECONCILE_PARTIAL_SCOPE")
        self.assertFalse(result["implementation_authority"])

    def test_already_applied_change_cannot_be_retroactively_approved(self):
        requested = self.request()
        (self.root / "src/edit.txt").write_bytes(b"exact proposed delta\n")
        with self.assertRaisesRegex(graph.GraphError, "already applied"):
            self.record(requested)
        self.assertIsNone(self.retained()[0]["response"])

    def test_checkpoint_revokes_scope_and_current_owner_can_close_nonterminally(self):
        requested = self.request()
        self.record(requested)
        with patch.object(graph, "ROOT", runtime.ROOT):
            handoffs.append(self.directory, self.active["id"], "codex-main", 0, "CHECKPOINT",
                            {"summary": "New contrary evidence", "next_action": "Review it", "findings": []})
        self.assertFalse(scopes.observe(self.directory)["implementation_authority"])
        result = self.close(requested, seq=1)
        self.assertEqual(result["state"], "SCOPE_CLOSED_NONTERMINAL")
        self.assertFalse(result["completion_authority"])

    def test_handoff_release_and_rebind_cannot_discard_open_scope(self):
        self.request()
        with self.assertRaisesRegex(graph.GraphError, "close the retained scope"):
            handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "discard"})
        with self.assertRaisesRegex(graph.GraphError, "close the retained scope"):
            handoffs.rebind(self.directory, self.active["id"], "codex-main", 0,
                            expected_graph=graph.digest(self.value), reason="replace")

    def test_retained_byte_tampering_is_not_no_open_scope(self):
        self.request()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_scopes SET request='{}'")
        with self.assertRaisesRegex(graph.GraphError, "retained scope bytes"):
            scopes.observe(self.directory)

    def test_explicit_close_keeps_history_and_allows_a_distinct_new_request(self):
        requested = self.request()
        result = self.close(requested)
        self.assertFalse(result["completion_authority"])
        another = self.request()
        self.assertNotEqual(another["request"]["id"], requested["request"]["id"])
        self.assertEqual(len(self.retained()), 2)
        self.assertIsNotNone(self.retained()[0]["closure"])
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")

    def test_scope_close_requires_current_owner_and_sequence(self):
        requested = self.request()
        for owner, seq in (("wrong", 0), ("codex-main", 1), ("codex-main", False)):
            with self.assertRaises(graph.GraphError):
                self.close(requested, owner=owner, seq=seq)
        self.assertIsNone(self.retained()[0]["closure"])

    def test_primary_controller_exposes_review_scope_before_unrelated_work(self):
        self.record(self.request())
        with patch.object(runtime, "observe", return_value={"binding": runtime.binding(self.value), "checks": [], "live_process_attempts": []}), \
                patch.object(controller.graph_authorities, "status", return_value={"graph_sha256": graph.digest(self.value), "authority_evidence": []}):
            result = controller.next_work(self.directory)
        self.assertEqual(result["action"], "IMPLEMENT_EXACT_SCOPE")
        self.assertTrue(result["implementation_authority"])
        self.assertFalse(result["completion_authority"])

    def test_negative_review_is_retained_even_when_baseline_has_since_diverged(self):
        requested = self.request()
        (self.root / "src/keep.txt").write_bytes(b"later dirty change\n")
        result = self.record(requested, self.response(requested, decision="REJECT", findings=["Stopped review"], changes=[]))
        self.assertFalse(result["implementation_authority"])
        self.assertIn("Stopped review", self.retained()[0]["response"])

    def test_real_eligibility_adapter_refuses_missing_graph_prerequisites(self):
        with patch.object(controller, "next_work", return_value={"action": "REVALIDATE_HANDOFF"}) as selected:
            with self.assertRaisesRegex(graph.GraphError, "current graph prerequisites"):
                self.original_eligible(self.directory, self.proposal)
        self.assertEqual(selected.call_args.kwargs, {"include_scope": False, "review_round": None})

    def test_workspace_change_during_prerequisite_replay_cannot_grant_authority(self):
        self.record(self.request())
        with patch.object(scopes, "eligible", side_effect=lambda *args, **kwargs: (self.root / "src/keep.txt").chmod(0o600)):
            result = scopes.observe(self.directory)
        self.assertEqual(result["state"], "SCOPE_REVALIDATION_REQUIRED")
        self.assertFalse(result["implementation_authority"])

    def test_invalid_current_graph_still_routes_retained_scope_to_reconciliation(self):
        self.record(self.request())
        (self.root / "src/edit.txt").write_bytes(b"exact proposed delta\n")
        with patch.object(graph, "build", side_effect=graph.GraphError("temporarily broken graph declaration")):
            result = controller.next_work(self.directory)
        self.assertEqual(result["action"], "RECONCILE_GRAPH_SCOPE")
        self.assertEqual(result["scope"]["state"], "VERIFY_SCOPED_CHANGE")
        self.assertFalse(result["implementation_authority"])

    def test_prerequisite_replay_cannot_reenter_scope_dispatch(self):
        self.request()
        with patch.object(runtime, "observe", return_value={"binding": runtime.binding(self.value), "checks": [], "live_process_attempts": []}), \
                patch.object(controller.graph_authorities, "status", return_value={"graph_sha256": graph.digest(self.value), "authority_evidence": [], "blockers": []}), \
                patch.object(controller.graph_bootstrap, "observe", return_value={"state": "NOT_ADMITTED"}), \
                patch.object(scopes, "observe", side_effect=AssertionError("prerequisite replay reentered scope")):
            result = controller.next_work(self.directory, include_scope=False)
        self.assertEqual(result["action"], "REVALIDATE_HANDOFF")

    def test_primary_cli_negative_scope_review_exits_nonzero(self):
        requested = self.request()
        self.record(requested, self.response(requested, decision="REJECT", findings=["Reject this delta"], changes=[]))
        with redirect_stdout(io.StringIO()):
            code = graph.main(["scope-status", "--evidence-dir", str(self.directory)])
        self.assertEqual(code, 1)

    def test_setup_catalogue_cannot_launder_product_code_into_engineering_scope(self):
        target = self.root / "backend/src/product.ts"
        target.parent.mkdir(parents=True)
        target.write_text("existing product code\n")
        task = next(node for node in self.value["nodes"] if node["id"] == "GRAPH-ADMISSION")
        task["payload"]["write_paths"].append("backend/src/product.ts")
        fixtures.reproject_fixture(self.value)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "backend/src/product.ts", "after_base64": "YQ=="}]})
        with self.assertRaisesRegex(graph.GraphError, "engineering control namespace"):
            self.request()


class RepairScopeTests(unittest.TestCase):
    """Real scope lineage and failure artifacts; selection/review are explicit doubles."""
    def setUp(self):
        ScopeTests.setUp(self)
        self.primary = controller.next_work
    assign = ScopeTests.assign
    request = ScopeTests.request
    record = ScopeTests.record
    retained = ScopeTests.retained
    close = ScopeTests.close

    def response(self, requested, **kwargs):
        value = ScopeTests.response(self, requested, **kwargs)
        if "repair" in requested["request"]:
            repair = requested["request"]["repair"]
            value["repair_assessment"] = {
                "repair_sha256": graph.digest(repair), "criterion": repair["criterion"],
                "diagnosis": "Fixture reviewer connects the retained failing criterion to this exact correction.",
                "falsifier": "Restoring the predecessor's after-image fails the named criterion again."}
        if "recovery" in requested["request"]:
            value["recovery_assessment"] = {"recovery_sha256": graph.digest(requested["request"]["recovery"]),
                "purpose": "RESTORE_TO_REVIEW", "preservation": "Fixture review preserves original dirty and outside CURRENT edits.",
                "falsifier": "A noninverse target, altered outside bytes or substituted original must refuse."}
        return value

    def applied_origin(self):
        origin = self.request()
        self.record(origin)
        (self.root / "src/edit.txt").write_bytes(b"exact proposed delta\n")
        self.close(origin)
        return origin

    def failed_attempt(self, state="FAILED"):
        attempt = str(uuid.uuid4())
        run = self.directory / attempt
        run.mkdir(mode=0o700)
        log = b"Fixture retained diagnostic: declared criterion fails\n"
        (run / "output.log").write_bytes(log)
        binding = runtime.binding(self.value)
        sha = None
        if state == "FAILED":
            expected = runtime.collect("graph-projection-v1")[1]
            report = {"schema_version": 1, "check": "graph-projection-v1", "attempt": attempt,
                      "binding": binding, "planned": expected, "successes": expected[1:],
                      "tests_run": len(expected), "failures": 1, "errors": 0, "skipped": 0,
                      "expected_failures": 0, "unexpected_successes": 0}
            raw = json.dumps(report).encode()
            (run / "result.json").write_bytes(raw)
            sha = hashlib.sha256(raw).hexdigest()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,NULL)",
                       (attempt, "GRAPH-PROJECTION", binding, state, 1 if state == "FAILED" else None,
                        sha, hashlib.sha256(log).hexdigest()))
        self.failure = attempt
        return attempt

    def repairing(self, origin, state="FAILED", changes=None):
        self.failed_attempt(state)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes=changes or {"changes": [
            {"path": "src/edit.txt", "after_base64": "cmVwYWlyZWQK"}]})
        self.repair_input = {"origin_scope": origin["request"]["id"], "failed_attempt": self.failure,
                             "clause": "INV-VERIFY-052", "diagnosis": "Retained criterion fails on the exact approved delta."}
        context = patch.object(controller, "next_work", side_effect=lambda *args, **kwargs: {
            "action": "REVALIDATE_HANDOFF", "node": "GRAPH-ADMISSION", "handoff": {"id": self.active["id"]},
            "prerequisite_action": {"action": "INSPECT_AND_REPAIR_CHECK", "node": "GRAPH-PROJECTION", "attempt": self.failure}})
        context.start()
        self.addCleanup(context.stop)

    def test_two_failed_repairs_keep_causal_lineage_and_never_complete(self):
        origin = self.applied_origin()
        original = self.retained()[0]
        self.repairing(origin)
        first = self.request(repair=self.repair_input)
        self.assertFalse(first["implementation_authority"])
        activated = self.record(first)
        self.assertTrue(activated["implementation_authority"])
        self.assertFalse(activated["completion_authority"])
        (self.root / "src/edit.txt").write_bytes(b"repaired\n")
        self.assertEqual(scopes.observe(self.directory)["state"], "VERIFY_SCOPED_CHANGE")
        self.close(first)
        first_failure = self.failure
        self.repairing(first, changes={"changes": [{"path": "src/edit.txt", "after_base64": "c2Vjb25kCg=="}]})
        second = self.request(repair=self.repair_input)
        self.assertEqual(second["request"]["repair"]["root_scope"], origin["request"]["id"])
        self.assertTrue(self.record(second)["implementation_authority"])
        self.assertEqual(self.retained()[0], original)
        self.assertEqual([a["state"] for a in runtime.rows(self.directory)], ["FAILED", "FAILED"])
        self.assertNotEqual(first_failure, self.failure)

    def test_terminated_missing_result_stays_indeterminate_and_requires_review(self):
        origin = self.applied_origin()
        self.repairing(origin, "INDETERMINATE")
        requested = self.request(repair=self.repair_input)
        self.assertTrue(requested["request"]["repair"]["failure_evidence"]["missing_result"])
        self.assertTrue(self.record(requested)["implementation_authority"])
        self.assertEqual(runtime.rows(self.directory)[0]["state"], "INDETERMINATE")

    def test_terminated_indeterminate_can_retain_report_from_a_former_live_descendant(self):
        self.repairing(self.applied_origin())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE attempts SET state='INDETERMINATE' WHERE id=?", (self.failure,))
        requested = self.request(repair=self.repair_input)
        self.assertFalse(requested["request"]["repair"]["failure_evidence"]["missing_result"])
        self.assertTrue(self.record(requested)["implementation_authority"])
        self.assertEqual(runtime.rows(self.directory)[0]["state"], "INDETERMINATE")

    def test_repair_needs_independent_diagnosis_not_only_preservation(self):
        self.repairing(self.applied_origin())
        requested = self.request(repair=self.repair_input)
        response = self.response(requested)
        del response["repair_assessment"]
        with self.assertRaises(graph.GraphError):
            self.record(requested, response)
        self.assertIsNone(self.retained()[-1]["response"])

    def test_missing_origin_and_unexplained_outside_change_refuse(self):
        self.repairing(self.applied_origin())
        with self.assertRaises(graph.GraphError):
            self.request(repair={**self.repair_input, "origin_scope": "missing"})
        (self.root / "src/keep.txt").write_bytes(b"outside drift\n")
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": "YQ=="}]})
        with self.assertRaisesRegex(graph.GraphError, "origin.*after-image"):
            self.request(repair=self.repair_input)

    def test_new_attempt_revokes_pending_repair_and_tampered_log_refuses(self):
        self.repairing(self.applied_origin())
        requested = self.request(repair=self.repair_input)
        (self.directory / self.failure / "output.log").write_bytes(b"tampered\n")
        with self.assertRaises(graph.GraphError):
            self.record(requested)
        self.failed_attempt()
        self.assertFalse(scopes.observe(self.directory)["implementation_authority"])

    def test_primary_admits_reviewed_repair_without_ordinary_resume_or_completion(self):
        self.repairing(self.applied_origin())
        with self.assertRaisesRegex(graph.GraphError, "current graph prerequisites"):
            self.original_eligible(self.directory, self.proposal)
        self.record(self.request(repair=self.repair_input))
        with patch.object(controller.graph_authorities, "status", return_value={
                "graph_sha256": graph.digest(self.value), "authority_evidence": [], "blockers": []}):
            result = self.primary(self.directory)
        self.assertEqual(result["action"], "IMPLEMENT_EXACT_SCOPE")
        self.assertFalse(result["completion_authority"])
        self.assertEqual(runtime.observe(self.directory)["checks"][0]["state"], "RETRY_REQUIRED")

    def test_inherited_ceiling_allows_reviewed_new_delta_but_not_current_scope_expansion(self):
        origin = self.applied_origin()
        self.repairing(origin, changes={"changes": [{"path": "src/new.txt", "after_base64": "YQ=="}]})
        requested = self.request(repair=self.repair_input)
        self.assertTrue(self.record(requested)["implementation_authority"])
        self.close(requested)  # Closed without applying; cannot become a later repair origin.
        task = next(node for node in self.value["nodes"] if node["id"] == "GRAPH-ADMISSION")
        task["payload"]["write_paths"].append("src/keep.txt")
        # Inspect the ceiling directly with the actual original scope; the unapplied
        # newer scope is separately proven inadmissible as an origin below.
        from scripts.masterpiece import graph_repairs
        with runtime.connect(self.directory) as db:
            self.assertNotIn("src/keep.txt", graph_repairs.historical_ceiling(db, self.retained()[0]))

    def test_expanded_current_scope_cannot_authorize_repair_outside_original_ceiling(self):
        origin = self.applied_origin()
        next(node for node in self.value["nodes"] if node["id"] == "GRAPH-ADMISSION")["payload"]["write_paths"].append("src/keep.txt")
        fixtures.reproject_fixture(self.value)
        self.repairing(origin, changes={"changes": [{"path": "src/keep.txt", "after_base64": "YQ=="}]})
        with self.assertRaisesRegex(graph.GraphError, "scope ceiling"):
            self.request(repair=self.repair_input)

    def test_abandoned_unapplied_scope_does_not_poison_previous_applied_origin(self):
        origin = self.applied_origin()
        self.repairing(origin)
        pending = self.request(repair=self.repair_input)
        self.record(pending)
        self.close(pending)
        with self.assertRaisesRegex(graph.GraphError, "latest applied accepted closed"):
            self.request(repair={**self.repair_input, "origin_scope": pending["request"]["id"]})
        resumed = self.request(repair=self.repair_input)
        self.assertTrue(self.record(resumed)["implementation_authority"])

    def test_partial_or_unknown_intervening_closure_requires_reconciliation(self):
        origin = self.applied_origin()
        self.repairing(origin)
        pending = self.request(repair=self.repair_input)
        self.record(pending)
        self.close(pending)
        retained = self.retained()[-1]
        for state in ("PARTIALLY_APPLIED", "DIVERGED", "UNOBSERVED", None):
            with self.subTest(state=state):
                closure = graph.strict_json(retained["closure"])
                closure["observed"] = {}  # Legacy unknown observation must not be guessed.
                if state is None:
                    del closure["application"]
                else:
                    closure["application"] = {"state": state}
                raw = json.dumps(closure)
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?",
                               (raw, hashlib.sha256(raw.encode()).hexdigest(), pending["request"]["id"]))
                with self.assertRaisesRegex(graph.GraphError, "explicit reconciliation"):
                    self.request(repair=self.repair_input)

    def test_failure_label_cannot_substitute_for_valid_failing_report(self):
        self.repairing(self.applied_origin())
        path = self.directory / self.failure / "result.json"
        original = graph.strict_json(path.read_bytes())
        for field, value in (("errors", True), ("planned", []), ("binding", "stale"),
                             ("successes", original["planned"])):
            with self.subTest(field=field):
                raw = json.dumps({**original, field: value}).encode()
                path.write_bytes(raw)
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("UPDATE attempts SET report_sha=? WHERE id=?", (hashlib.sha256(raw).hexdigest(), self.failure))
                with self.assertRaisesRegex(graph.GraphError, "failing check"):
                    self.request(repair=self.repair_input)

    def test_live_attempt_and_unselected_failure_cannot_admit_repair(self):
        self.repairing(self.applied_origin())
        with patch.object(runtime, "group_alive", return_value=True), self.assertRaises(graph.GraphError):
            self.request(repair=self.repair_input)
        with patch.object(controller, "next_work", return_value={"action": "RUN_REGISTERED_CHECK"}), self.assertRaises(graph.GraphError):
            self.request(repair=self.repair_input)

    def test_missing_historical_graph_requires_explicit_recovery(self):
        from scripts.masterpiece import graph_repairs
        self.applied_origin()
        root = self.retained()[0]
        request = graph.strict_json(root["request"])
        request["proposal"]["graph_sha256"] = "missing-history"
        with runtime.connect(self.directory) as db, self.assertRaisesRegex(graph.GraphError, "historical authority graph"):
            graph_repairs.historical_ceiling(db, {**root, "request": json.dumps(request)})

    def test_invalid_graph_without_attempt_cannot_fabricate_repair_authority(self):
        origin = self.applied_origin()
        repair_input = {"origin_scope": origin["request"]["id"], "failed_attempt": "absent",
                        "clause": "INV-VERIFY-052", "diagnosis": "Graph construction stopped before attempt creation"}
        with patch.object(graph, "build", side_effect=graph.GraphError("invalid graph; retained-authority recovery required")):
            with self.assertRaisesRegex(graph.GraphError, "recovery required"):
                self.request(repair=repair_input)
        self.assertEqual(runtime.rows(self.directory), [])

    def test_setup_and_cleanup_errors_are_failure_evidence_not_passing_checks(self):
        self.repairing(self.applied_origin())
        for boundary in ("setup", "cleanup"):
            with self.subTest(boundary=boundary):
                self.failed_attempt()
                self.repair_input["failed_attempt"] = self.failure
                path = self.directory / self.failure / "result.json"
                report = graph.strict_json(path.read_bytes())
                report.update(failures=0, errors=1,
                              tests_run=0 if boundary == "setup" else len(report["planned"]),
                              successes=[] if boundary == "setup" else report["planned"])
                raw = json.dumps(report).encode()
                path.write_bytes(raw)
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("UPDATE attempts SET report_sha=? WHERE id=?", (hashlib.sha256(raw).hexdigest(), self.failure))
                requested = self.request(repair=self.repair_input)
                self.assertTrue(self.record(requested)["implementation_authority"])
                self.assertEqual(runtime.rows(self.directory)[-1]["state"], "FAILED")
                self.close(requested)

    def test_outside_change_during_terminal_repair_replay_revokes_authority(self):
        from scripts.masterpiece import graph_repairs
        self.repairing(self.applied_origin())
        self.record(self.request(repair=self.repair_input))
        original, calls = graph_repairs.replay, 0
        def late(*args, **kwargs):
            nonlocal calls
            original(*args, **kwargs)
            calls += 1
            if calls == 2:
                (self.root / "src/keep.txt").chmod(0o600)
        with patch.object(graph_repairs, "replay", side_effect=late):
            result = scopes.observe(self.directory)
        self.assertFalse(result["implementation_authority"], result)

    def test_applied_repair_requires_a_new_failed_attempt_before_another_repair(self):
        self.repairing(self.applied_origin())
        first = self.request(repair=self.repair_input)
        self.record(first)
        (self.root / "src/edit.txt").write_bytes(b"repaired\n")
        self.close(first)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": "c2Vjb25kCg=="}]})
        with self.assertRaisesRegex(graph.GraphError, "new failed attempt"):
            self.request(repair={**self.repair_input, "origin_scope": first["request"]["id"]})


    def recovery_proposal(self, origin, originals=None):
        from scripts.masterpiece import graph_repairs
        self.recovery_input = {"origin_scope": origin["request"]["id"], "clause": "INV-VERIFY-052",
                               "diagnosis": "Fixture explicit inverse restores review after interrupted or invalid implementation."}
        self.proposal = graph_repairs.prepare_recovery(self.directory, "codex-main", self.active["id"], 0,
                           self.recovery_input, originals or {"before_images": []})
        return self.proposal

    def apply_inverse(self):
        import base64
        for c in self.proposal["capsule"]["changes"]:
            path = self.root / c["path"]
            if c["after_base64"] is None:
                path.unlink()
            else:
                path.write_bytes(base64.b64decode(c["after_base64"]))
                path.chmod(c["after_mode"])

    def test_invalid_graph_recovery_preserves_origin(self):
        from scripts.masterpiece import graph_repairs
        origin = self.applied_origin()
        original = self.retained()[0]
        def build(*args, **kwargs):
            if (self.root / "src/edit.txt").read_bytes() != b"base\n":
                raise graph.GraphError("fixture invalid current graph before any attempt")
            return self.value
        with patch.object(graph, "build", side_effect=build):
            selected = self.primary(self.directory)
            self.assertEqual(selected["action"], "PREPARE_EXACT_RECOVERY")
            self.assertEqual(selected["origin_scope"], origin["request"]["id"])
            self.assertFalse(selected["implementation_authority"])
            self.assertEqual(runtime.rows(self.directory), [])
            self.recovery_proposal(origin)
            requested = self.request(recovery=self.recovery_input)
            self.assertEqual(self.record(requested)["state"], "IMPLEMENT_EXACT_RECOVERY")
            self.assertEqual(self.primary(self.directory)["action"], "IMPLEMENT_EXACT_RECOVERY")
            self.apply_inverse()
            observed = scopes.observe(self.directory)
            self.assertEqual(observed["state"], "VERIFY_RECOVERED_WORKSPACE")
            self.assertFalse(observed["implementation_authority"])
            self.close(requested)
        with runtime.connect(self.directory) as db:
            self.assertIn(requested["request"]["id"], graph_repairs.recovery_links(db))
        self.assertEqual(self.retained()[0], original)
        self.assertEqual(runtime.rows(self.directory), [])

    def test_partial_application_recovery_preserves_unrelated_changes(self):
        from scripts.masterpiece import graph_repairs
        before = b"engineer dirty before\n"
        (self.root / "src/edit.txt").write_bytes(before)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": "YQ=="}, {"path": "src/new.txt", "after_base64": "Yg=="}]})
        origin = self.request()
        self.record(origin)
        (self.root / "src/edit.txt").write_bytes(b"a")
        (self.root / "src/keep.txt").write_bytes(b"new unrelated edit\n")
        self.close(origin)
        original = self.retained()[0]
        self.assertEqual(graph.strict_json(original["closure"])["application"]["state"], "DIVERGED")
        self.assertEqual(self.primary(self.directory)["action"], "PREPARE_EXACT_RECOVERY")
        self.recovery_proposal(origin)
        requested = self.request(recovery=self.recovery_input)
        self.assertEqual(requested["request"]["recovery"]["outside_current_edits"], ["src/keep.txt"])
        self.record(requested)
        self.apply_inverse()
        self.close(requested)
        with runtime.connect(self.directory) as db:
            self.assertIn(requested["request"]["id"], graph_repairs.recovery_links(db))
        self.assertEqual(self.retained()[0], original)
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), before)
        self.assertEqual((self.root / "src/keep.txt").read_bytes(), b"new unrelated edit\n")
        self.assertFalse((self.root / "src/new.txt").exists())

    def test_recovery_restores_deleted_executable_and_created_absence(self):
        (self.root / "src/edit.txt").chmod(0o755)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": None}, {"path": "src/new.txt", "after_base64": "Yg=="}]})
        origin = self.request()
        self.record(origin)
        (self.root / "src/edit.txt").unlink()
        (self.root / "src/new.txt").write_bytes(b"b")
        self.close(origin)
        self.recovery_proposal(origin)
        requested = self.request(recovery=self.recovery_input)
        self.record(requested)
        self.apply_inverse()
        self.assertEqual(scopes.observe(self.directory)["state"], "VERIFY_RECOVERED_WORKSPACE")
        self.close(requested)
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")
        self.assertEqual((self.root / "src/edit.txt").stat().st_mode & 0o777, 0o755)
        self.assertFalse((self.root / "src/new.txt").exists())

    def test_legacy_recovery_requires_matching_supplied_original_not_head(self):
        import base64
        before = b"uncommitted original\n"
        (self.root / "src/edit.txt").write_bytes(before)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self)
        for c in self.proposal["capsule"]["changes"]:
            del c["before_base64"]  # Explicit pre-extension v1 capsule fixture.
        origin = self.applied_origin()
        with self.assertRaisesRegex(graph.GraphError, "original dirty bytes missing"):
            self.recovery_proposal(origin)
        with self.assertRaisesRegex(graph.GraphError, "do not match retained identity"):
            self.recovery_proposal(origin, {"before_images": [{"path": "src/edit.txt", "before_base64": "YmFzZQo="}]})
        self.recovery_proposal(origin, {"before_images": [
            {"path": "src/edit.txt", "before_base64": base64.b64encode(before).decode()}]})
        requested = self.request(recovery=self.recovery_input)
        self.record(requested)
        self.apply_inverse()
        self.close(requested)
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), before)

    def test_unknown_torn_target_refuses_without_overwriting_or_losing_history(self):
        origin = self.applied_origin()
        original = self.retained()[0]
        (self.root / "src/edit.txt").write_bytes(b"torn-or-new-user-bytes")
        with self.assertRaisesRegex(graph.GraphError, "unknown or torn"):
            self.recovery_proposal(origin)
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"torn-or-new-user-bytes")
        self.assertEqual(self.retained()[0], original)

    def test_inverse_capsule_cannot_borrow_ordinary_admission_or_wrong_mode(self):
        origin = self.applied_origin()
        self.recovery_proposal(origin)
        with self.assertRaises(graph.GraphError):
            self.request()
        self.proposal["capsule"]["changes"][0]["after"]["mode"] = 0o777
        self.proposal["capsule"]["changes"][0]["after_mode"] = 0o777
        with self.assertRaisesRegex(graph.GraphError, "complete exact inverse"):
            self.request(recovery=self.recovery_input)

    def test_recovery_requires_separate_inverse_review_and_retains_rejection(self):
        self.recovery_proposal(self.applied_origin())
        requested = self.request(recovery=self.recovery_input)
        response = self.response(requested)
        del response["recovery_assessment"]
        with self.assertRaisesRegex(graph.GraphError, "review fields"):
            self.record(requested, response)
        rejected = self.response(requested, decision="REJECT", findings=["Fixture inverse is not accepted"], changes=[])
        self.assertEqual(self.record(requested, rejected)["state"], "SCOPE_REVIEW_REJECTED")
        with self.assertRaises(graph.GraphError):
            self.record(requested)

    def _assert_exact_history_reuse(self):
        from scripts.masterpiece import graph_repairs as repairs
        import contextvars
        import sqlite3
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        with runtime.connect(self.directory) as source:
            source.backup(db)
        context = contextvars.ContextVar("fixture_history_reuse", default=None)
        original = repairs._recovery_links_snapshot
        with patch.object(graph, "_HISTORY_REUSE", context, create=True), patch.object(
                repairs, "_recovery_links_snapshot", wraps=original) as validate:
            token = context.set({})
            try:
                actual = repairs.recovery_links(db)
                expected = copy.deepcopy(actual)
                self.assertTrue(actual)
                actual[next(iter(actual))]["chain"].clear()
                self.assertEqual(repairs.recovery_links(db), expected)
                self.assertEqual(validate.call_count, 1)
                self.assertFalse(db.in_transaction)
                # An exact fresh invocation must validate independently.
                fresh = context.set({})
                try:
                    self.assertEqual(repairs.recovery_links(db), expected)
                    self.assertEqual(validate.call_count, 2)
                finally:
                    context.reset(fresh)
                # Raw request bytes change while their retained digest does not.
                db.execute("SAVEPOINT tamper")
                db.execute("UPDATE graph_scopes SET request=request || ' ' WHERE rowid=(SELECT min(rowid) FROM graph_scopes)")
                before = validate.call_count
                for _ in range(2):
                    with self.assertRaisesRegex(graph.GraphError, "retained scope bytes changed"):
                        repairs.recovery_links(db)
                self.assertEqual(validate.call_count, before + 2)  # Failures never enter the cache.
                self.assertTrue(db.in_transaction)
                db.execute("ROLLBACK TO tamper")
                db.execute("RELEASE tamper")
                self.assertEqual(repairs.recovery_links(db), expected)
                # Even an escaped generation key on an unrelated retained root
                # excludes reuse; generated external proofs always remain fresh.
                request = {"id": "generated-cache-probe", "exclusions": policy.EXCLUSIONS,
                           "proposal": {"capsule": {"generation": {}}}}
                raw = json.dumps(request).replace('"generation"', '"gener\\u0061tion"')
                db.execute("SAVEPOINT generated")
                db.execute("INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,?,?)",
                    (request["id"], raw, hashlib.sha256(raw.encode()).hexdigest(), "{}", hashlib.sha256(b"{}").hexdigest()))
                before = validate.call_count
                self.assertEqual(repairs.recovery_links(db), expected)
                self.assertEqual(repairs.recovery_links(db), expected)
                self.assertEqual(validate.call_count, before + 2)
                db.execute("ROLLBACK TO generated")
                db.execute("RELEASE generated")
                # Relevant index schema changes miss and validate, bounded to
                # two successful identities, without retaining input payloads.
                for suffix in range(3):
                    db.execute(f"CREATE INDEX history_probe_{suffix} ON graph_scopes(request_sha)")
                    before = validate.call_count
                    self.assertEqual(repairs.recovery_links(db), expected)
                    self.assertEqual(validate.call_count, before + 1)
                    self.assertLessEqual(len(context.get()), 2)
            finally:
                context.reset(token)
        self.assertIsNone(context.get())
        # Every actual column and rowid in all three tables affects the raw
        # identity, including stored digests; no trusted-hash shortcuts.
        if not db.execute("SELECT 1 FROM graph_handoff_events").fetchone():
            db.execute("INSERT INTO graph_handoff_events VALUES ('probe',1,'CHECKPOINT','{}','old','new')")
        for table in ("graph_scopes", "graph_handoffs", "graph_handoff_events"):
            row = db.execute(f"SELECT rowid,* FROM {table} ORDER BY rowid LIMIT 1").fetchone()
            for field in row.keys():
                before = repairs._recovery_history_fingerprint(db)
                value = row[field]
                changed = value + 10000 if type(value) is int else ("changed" if value is None else value + "changed")
                db.execute("SAVEPOINT field_probe")
                db.execute(f'UPDATE {table} SET "{field}"=? WHERE rowid=?', (changed, row["rowid"]))
                self.assertNotEqual(repairs._recovery_history_fingerprint(db), before, (table, field))
                db.execute("ROLLBACK TO field_probe")
                db.execute("RELEASE field_probe")
            db.execute("SAVEPOINT schema_probe")
            before = repairs._recovery_history_fingerprint(db)
            db.execute(f"CREATE INDEX probe_{table} ON {table}({row.keys()[1]})")
            self.assertNotEqual(repairs._recovery_history_fingerprint(db), before)
            db.execute("ROLLBACK TO schema_probe")
            db.execute("RELEASE schema_probe")
        for name in ("graph_scopes", "Graph_Handoffs", "GRAPH_HANDOFF_EVENTS"):
            db.execute(f"CREATE TEMP TABLE {name} (id TEXT)")
            self.assertIsNone(repairs._recovery_history_fingerprint(db))
            db.execute(f"DROP TABLE temp.{name}")
        db.execute("DROP TABLE graph_handoff_events")
        self.assertIsNone(repairs._recovery_history_fingerprint(db))
        db.execute("CREATE TABLE graph_handoff_events (x INTEGER, rowid INTEGER GENERATED ALWAYS AS (x+1))")
        self.assertIsNone(repairs._recovery_history_fingerprint(db))

    def test_partial_recovery_continuation_preserves_root_and_duplicate_close(self):
        from scripts.masterpiece import graph_repairs
        self.proposal = fixtures.AdmissionProposalTests.prepare(self, changes={"changes": [
            {"path": "src/edit.txt", "after_base64": "YQ=="}, {"path": "src/new.txt", "after_base64": "Yg=="}]})
        origin = self.request()
        self.record(origin)
        (self.root / "src/edit.txt").write_bytes(b"a")
        (self.root / "src/new.txt").write_bytes(b"b")
        self.close(origin)
        self.recovery_proposal(origin)
        first = self.request(recovery=self.recovery_input)
        self.record(first)
        (self.root / "src/edit.txt").write_bytes(b"base\n")
        self.assertEqual(scopes.observe(self.directory)["state"], "RECONCILE_PARTIAL_RECOVERY")
        self.close(first)
        partial = self.retained()[1]
        self.recovery_proposal(first)
        second = self.request(recovery=self.recovery_input)
        self.record(second)
        self.apply_inverse()
        self.close(second)
        with runtime.connect(self.directory) as db:
            epoch = graph_repairs.recovery_epoch(db)
            historical = graph_repairs.historical_graph
            with patch.object(graph_repairs, "historical_graph", wraps=historical) as read:
                link = graph_repairs.recovery_links(db)[second["request"]["id"]]
                def identity(row):
                    request = graph.strict_json(row["request"])
                    proposal = request["proposal"]
                    return (proposal["handoff"], proposal["seq"], proposal["graph_sha256"], request["handoff_head"])
                expected = {identity(row) for row in self.retained()}
                first_reads = [identity(call.args[1]) for call in read.call_args_list]
                self.assertEqual(set(first_reads), expected)
                self.assertEqual(len(first_reads), len(set(first_reads)))
                self.assertTrue(db.in_transaction)  # Do not close the caller's snapshot.
                read.reset_mock()
                self.assertEqual(graph_repairs.recovery_links(db)[second["request"]["id"]], link)
                self.assertEqual([identity(call.args[1]) for call in read.call_args_list], first_reads)
            db.rollback()
            def owned_read(connection, row):
                self.assertTrue(connection.in_transaction)
                return historical(connection, row)
            with patch.object(graph_repairs, "historical_graph", side_effect=owned_read):
                self.assertEqual(graph_repairs.recovery_links(db)[second["request"]["id"]], link)
            self.assertFalse(db.in_transaction)  # An owned read snapshot is released.
        self.assertEqual(link["root"], origin["request"]["id"])
        self.assertEqual(len(link["chain"]), 2)
        self.assertTrue(self.close(second)["reused"])
        with runtime.connect(self.directory) as db:
            self.assertEqual(graph_repairs.recovery_epoch(db), epoch)
        self.assertEqual(self.retained()[1], partial)
        self.assertFalse((self.root / "src/new.txt").exists())
        self._assert_exact_history_reuse()

    def test_recovery_late_outside_drift_revokes_activation(self):
        from scripts.masterpiece import graph_repairs
        self.recovery_proposal(self.applied_origin())
        requested = self.request(recovery=self.recovery_input)
        original = graph_repairs.replay_recovery
        def drift(*args, **kwargs):
            result = original(*args, **kwargs)
            (self.root / "src/keep.txt").write_bytes(b"late outside edit\n")
            return result
        with patch.object(graph_repairs, "replay_recovery", side_effect=drift), self.assertRaises(graph.GraphError):
            self.record(requested)
        self.assertFalse(scopes.observe(self.directory)["implementation_authority"])
        self.assertIsNone(self.retained()[-1]["response"])

    def test_recovery_epoch_requires_fresh_run_even_with_identical_source(self):
        from scripts.masterpiece import graph_repairs
        origin = self.applied_origin()
        identifier = self.failed_attempt()
        run = self.directory / identifier
        report = graph.strict_json((run / "result.json").read_bytes())
        report.update(successes=report["planned"], failures=0)
        raw = json.dumps(report).encode()
        (run / "result.json").write_bytes(raw)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE attempts SET state='PASSED',exit_code=0,report_sha=? WHERE id=?",
                       (hashlib.sha256(raw).hexdigest(), identifier))
        binding = runtime.binding(self.value)
        self.assertTrue(runtime.admitted(self.directory, runtime.rows(self.directory)[0], binding))
        self.recovery_proposal(origin)
        requested = self.request(recovery=self.recovery_input)
        self.record(requested)
        self.apply_inverse()
        self.close(requested)
        prior = runtime.rows(self.directory)[0]
        self.assertEqual(prior["state"], "PASSED")
        self.assertFalse(runtime.admitted(self.directory, prior, binding))
        view = runtime.project(self.directory, self.value, binding)
        self.assertEqual(view["checks"][0]["state"], "STALE")
        self.assertIn("after recovery", view["checks"][0]["reason"])
        with runtime.connect(self.directory) as db:
            self.assertNotEqual(graph_repairs.attempt_epoch(db, identifier), graph_repairs.recovery_epoch(db))



    def test_existing_failed_repair_recovers_its_before_image_not_initial_root(self):
        from scripts.masterpiece import graph_repairs
        initial = self.applied_origin()
        self.repairing(initial)
        repair = self.request(repair=self.repair_input)
        self.record(repair)
        (self.root / "src/edit.txt").write_bytes(b"repaired\n")
        self.close(repair)
        failure = runtime.rows(self.directory)[0]
        self.recovery_proposal(repair)
        recovered = self.request(recovery=self.recovery_input)
        self.record(recovered)
        self.apply_inverse()
        self.close(recovered)
        with runtime.connect(self.directory) as db:
            self.assertEqual(graph_repairs.recovery_links(db)[recovered["request"]["id"]]["root"], repair["request"]["id"])
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"exact proposed delta\n")
        self.assertEqual(runtime.rows(self.directory)[0], failure)

    def test_recovery_epoch_mapping_missing_or_unknown_refuses(self):
        from scripts.masterpiece import graph_repairs
        origin = self.applied_origin()
        identifier = self.failed_attempt()
        self.recovery_proposal(origin)
        requested = self.request(recovery=self.recovery_input)
        self.record(requested)
        self.apply_inverse()
        self.close(requested)
        with runtime.connect(self.directory) as db:
            initial = graph_repairs.attempt_epoch(db, identifier)
        for variant in ("missing", "orphan", "unknown"):
            with self.subTest(variant=variant):
                with runtime.connect(self.directory, writable=True) as db:
                    if variant == "missing":
                        db.execute("DELETE FROM graph_attempt_epochs WHERE attempt=?", (identifier,))
                    elif variant == "orphan":
                        db.execute("INSERT INTO graph_attempt_epochs VALUES ('orphan',?)", (initial,))
                    else:
                        db.execute("UPDATE graph_attempt_epochs SET epoch='unknown'")
                with runtime.connect(self.directory) as db, self.assertRaises(graph.GraphError):
                    graph_repairs.attempt_epoch(db, identifier)
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("DELETE FROM graph_attempt_epochs")
                    db.execute("INSERT INTO graph_attempt_epochs VALUES (?,?)", (identifier, initial))
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("DROP TABLE graph_attempt_epochs")
        with self.assertRaisesRegex(graph.GraphError, "mapping disappeared"):
            runtime.project(self.directory, self.value, runtime.binding(self.value))

    def test_recovery_fresh_worker_retains_new_epoch_and_old_failure(self):
        from scripts.masterpiece import graph_repairs
        origin = self.applied_origin()
        self.failed_attempt()
        old = runtime.rows(self.directory)[0]
        self.recovery_proposal(origin)
        requested = self.request(recovery=self.recovery_input)
        self.record(requested)
        self.apply_inverse()
        self.close(requested)
        # Real registered projection worker; graph/prerequisite/reviewer remain
        # synthetic fixtures, so this is not a real independently admitted cycle.
        result = runtime.execute(self.directory, "GRAPH-PROJECTION")
        self.assertEqual(result["state"], "PASSED")
        latest = runtime.rows(self.directory)[-1]
        with runtime.connect(self.directory) as db:
            self.assertEqual(graph_repairs.attempt_epoch(db, latest["id"]), graph_repairs.recovery_epoch(db))
        self.assertTrue(runtime.admitted(self.directory, latest, runtime.binding(self.value)))
        self.assertEqual(runtime.rows(self.directory)[0], old)

    def test_recovery_live_workers_git_drift_and_wrong_ownership_refuse(self):
        from scripts.masterpiece import graph_repairs
        origin = self.applied_origin()
        self.failed_attempt()
        with patch.object(runtime, "group_alive", return_value=True), self.assertRaises(graph.GraphError):
            self.recovery_proposal(origin)
        self.recovery_proposal(origin)
        with self.assertRaises(graph.GraphError):
            self.request(owner="another-owner", recovery=self.recovery_input)
        from scripts.masterpiece import graph_workspace
        graph_workspace.git(self.root, "add", "src/edit.txt")
        with self.assertRaisesRegex(graph.GraphError, "Git/root/index/ignore"):
            self.recovery_proposal(origin)

    def test_historical_recovery_link_survives_later_ordinary_implementation(self):
        from scripts.masterpiece import graph_repairs
        self.recovery_proposal(self.applied_origin())
        recovered = self.request(recovery=self.recovery_input)
        self.record(recovered)
        self.apply_inverse()
        self.close(recovered)
        with runtime.connect(self.directory) as db:
            before = graph_repairs.recovery_links(db)
        self.proposal = fixtures.AdmissionProposalTests.prepare(self)
        later = self.request()
        self.record(later)
        (self.root / "src/edit.txt").write_bytes(b"exact proposed delta\n")
        self.close(later)
        with runtime.connect(self.directory) as db:
            self.assertEqual(graph_repairs.recovery_links(db), before)



    def test_recovery_recommendation_preserves_legacy_initialization_and_refuses_partial_schema(self):
        from scripts.masterpiece import graph_repairs
        with runtime.connect(self.directory, writable=True) as db:
            for name in ("graph_handoff_cursor", "graph_handoff_events", "graph_handoffs"):
                db.execute("DROP TABLE " + name)
        self.assertIsNone(graph_repairs.recovery_recommendation(self.directory))
        with patch.object(controller.graph_authorities, "status", return_value={
                "graph_sha256": graph.digest(self.value), "authority_evidence": [], "blockers": []}):
            self.assertEqual(self.primary(self.directory)["action"], "INITIALIZE_HANDOFF_STORAGE")
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("CREATE TABLE graph_handoff_cursor (singleton INTEGER, handoff TEXT)")
        with self.assertRaisesRegex(graph.GraphError, "partial handoff schema"):
            graph_repairs.recovery_recommendation(self.directory)

    def test_historical_inverse_forgery_refuses_even_with_consistent_review_hashes(self):
        from scripts.masterpiece import graph_repairs
        self.recovery_proposal(self.applied_origin())
        recovered = self.request(recovery=self.recovery_input)
        self.record(recovered)
        self.apply_inverse()
        self.close(recovered)
        row = self.retained()[-1]
        request = graph.strict_json(row["request"])
        response = graph.strict_json(row["response"])
        closure = graph.strict_json(row["closure"])
        c = request["proposal"]["capsule"]["changes"][0]
        c["after_mode"] = 0o777
        c["after"]["mode"] = 0o777
        request_raw = json.dumps(request)
        request_sha = hashlib.sha256(request_raw.encode()).hexdigest()
        response["request_sha256"] = request_sha
        response["changes"][0]["after"] = policy.image_digest(c["after"])
        response_raw = json.dumps(response)
        closure["restoration"]["capsule_sha256"] = graph.digest(request["proposal"]["capsule"])
        closure_raw = json.dumps(closure)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_scopes SET request=?,request_sha=?,response=?,response_sha=?,closure=?,closure_sha=? WHERE id=?",
                       (request_raw, request_sha, response_raw, hashlib.sha256(response_raw.encode()).hexdigest(),
                        closure_raw, hashlib.sha256(closure_raw.encode()).hexdigest(), row["id"]))
        with runtime.connect(self.directory) as db:
            db.rollback()
            with self.assertRaisesRegex(graph.GraphError, "exact preserved inverse"):
                graph_repairs.recovery_links(db)
            self.assertFalse(db.in_transaction)

    def test_recovery_generation_change_during_worker_refuses_admission(self):
        from scripts.masterpiece import graph_repairs
        self.recovery_proposal(self.applied_origin())
        recovered = self.request(recovery=self.recovery_input)
        self.record(recovered)
        self.apply_inverse()
        self.close(recovered)
        original_epoch = graph_repairs.recovery_epoch
        original_popen = runtime.subprocess.Popen
        changed = False
        def epoch(db):
            return graph.digest("fixture concurrent recovery") if changed else original_epoch(db)
        def launch(*args, **kwargs):
            process = original_popen(*args, **kwargs)
            communicate = process.communicate
            def finish(*a, **kw):
                nonlocal changed
                result = communicate(*a, **kw)
                changed = True
                return result
            process.communicate = finish
            return process
        with patch.object(graph_repairs, "recovery_epoch", side_effect=epoch), patch.object(runtime.subprocess, "Popen", side_effect=launch):
            result = runtime.execute(self.directory, "GRAPH-PROJECTION")
        self.assertEqual(result["state"], "STALE")
        self.assertFalse(runtime.admitted(self.directory, runtime.rows(self.directory)[-1], runtime.binding(self.value)))


if __name__ == "__main__":
    unittest.main()


class FailureReportViewerTests(unittest.TestCase):
    """Synthetic local validator artifacts, never passing or semantic evidence."""
    def setUp(self):
        from pathlib import Path
        import tempfile
        from scripts.masterpiece import graph_repairs
        self.repairs = graph_repairs
        self.temporary = tempfile.TemporaryDirectory(prefix='brightpath-failed-viewer-proof-')
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        self.identifier = str(uuid.uuid4())
        self.run = self.directory / self.identifier
        self.run.mkdir(mode=0o700)
        log = b'Synthetic failed runtime: retained adverse evidence only\n'
        (self.run / 'output.log').write_bytes(log)
        self.attempt = {'id': self.identifier, 'task': 'GRAPH-RUNTIME', 'binding': 'a' * 64,
                        'state': 'FAILED', 'process_group': None, 'exit_code': 1,
                        'log_sha': hashlib.sha256(log).hexdigest(), 'report_sha': None}
        self.planned = ['synthetic.case.one', 'synthetic.case.two']
        self.report = {'schema_version': 1, 'check': 'graph-runtime-v1', 'attempt': self.identifier,
                       'binding': self.attempt['binding'], 'planned': self.planned,
                       'successes': self.planned[1:], 'tests_run': 2, 'failures': 1, 'errors': 0,
                       'skipped': 0, 'expected_failures': 0, 'unexpected_successes': 0,
                       'viewer_coexistence': {'schema_version': 1, 'state': 'PASSED',
                           'cold_start': True, 'restart': True, 'samples': 2,
                           'observed_during_suite': True, 'all_views_observed_during_suite': True,
                           'current_build_only': True, 'explicit_freshness': True, 'errors': []}}

    def retain(self):
        raw = json.dumps(self.report).encode()
        (self.run / 'result.json').write_bytes(raw)
        self.attempt['report_sha'] = hashlib.sha256(raw).hexdigest()

    def validate(self):
        with patch.object(runtime, 'collect', return_value=(None, self.planned)):
            return self.repairs.failure_evidence(self.directory, self.attempt, 'a' * 64)

    def test_runtime_test_failure_keeps_successful_viewer_proof(self):
        self.retain()
        before = (self.run / 'result.json').read_bytes()
        result = self.validate()
        self.assertEqual(result['state'], 'FAILED')
        self.assertEqual(result['result_sha256'], self.attempt['report_sha'])
        self.assertEqual((self.run / 'result.json').read_bytes(), before)
        self.assertEqual(self.attempt['state'], 'FAILED')

    def test_viewer_only_failure_is_adverse_even_when_every_test_passed(self):
        self.report.update(successes=self.planned, failures=0)
        self.report['viewer_coexistence'].update(state='FAILED', errors=['synthetic observation failure'])
        self.retain()
        self.assertEqual(self.validate()['state'], 'FAILED')
        # Viewer failure cannot make contradictory test outcomes coherent.
        # Teardown/setup errors can coexist with all planned successes, but
        # failed/skipped/expected-failure/unexpected-success cases cannot.
        valid = copy.deepcopy(self.report)
        for key in ('failures', 'skipped', 'expected_failures', 'unexpected_successes'):
            for errors in (0, 1):
                with self.subTest(counter=key, errors=errors):
                    self.report = copy.deepcopy(valid)
                    self.report.update({key: 1, 'errors': errors})
                    self.retain()
                    with self.assertRaises(graph.GraphError):
                        self.validate()
        self.report = copy.deepcopy(valid)
        self.report['errors'] = 1
        self.retain()
        self.assertEqual(self.validate()['state'], 'FAILED')
        self.report = copy.deepcopy(valid)
        self.report['viewer_coexistence'].update(state='PASSED', errors=[])
        self.retain()
        with self.assertRaises(graph.GraphError):
            self.validate()  # A nonzero exit alone cannot invent adverse proof.

    def test_missing_or_malformed_viewer_proof_is_not_a_repair_shortcut(self):
        valid = copy.deepcopy(self.report)
        for value in (None, {}, {'state': 'PASSED'}, {**valid['viewer_coexistence'], 'samples': True}):
            with self.subTest(viewer=value):
                self.report = copy.deepcopy(valid)
                self.report['viewer_coexistence'] = value
                self.retain()
                with self.assertRaisesRegex(graph.GraphError, 'coherent viewer evidence'):
                    self.validate()
        self.report = copy.deepcopy(valid)
        del self.report['viewer_coexistence']
        self.retain()
        with self.assertRaises(graph.GraphError):
            self.validate()

    def test_projection_cannot_smuggle_runtime_viewer_fields(self):
        self.attempt['task'] = 'GRAPH-PROJECTION'
        self.report['check'] = 'graph-projection-v1'
        self.retain()
        with self.assertRaises(graph.GraphError):
            self.validate()
        del self.report['viewer_coexistence']
        self.retain()
        self.assertEqual(self.validate()['state'], 'FAILED')

    def test_failed_report_still_requires_exact_source_hash_and_nonzero_exit(self):
        self.retain()
        self.attempt['exit_code'] = 0
        with self.assertRaises(graph.GraphError):
            self.validate()
        self.attempt['exit_code'] = 1
        self.attempt['binding'] = 'b' * 64
        with self.assertRaises(graph.GraphError):
            self.validate()
        self.attempt['binding'] = 'a' * 64
        (self.run / 'result.json').write_bytes(b'changed')
        with self.assertRaisesRegex(graph.GraphError, 'changed or missing'):
            self.validate()


class NativeRepairPreparationTests(unittest.TestCase):
    """Real retained scope/failure/repair validator and primary CLI; selection synthetic."""
    def setUp(self):
        # Original fixture's initial scope represents prior native authorization.
        # Restore the real gate for every exercised new public preparation below.
        self.real_native_gate = fixtures.admission.proposal_task_start
        # This new test qualifies repair entry/control, not the Node/toolchain
        # inventory. Keep the source-identity fact explicitly synthetic before
        # shared setup assigns its real disposable handoff.
        binding = patch.object(runtime, 'binding', side_effect=graph.digest)
        binding.start(); self.addCleanup(binding.stop)
        RepairScopeTests.setUp(self)

    assign = ScopeTests.assign
    request = ScopeTests.request
    record = ScopeTests.record
    retained = ScopeTests.retained
    close = ScopeTests.close
    response = RepairScopeTests.response
    applied_origin = RepairScopeTests.applied_origin
    failed_attempt = RepairScopeTests.failed_attempt
    repairing = RepairScopeTests.repairing

    def test_selected_failure_repair_public_preparation_requires_exact_existing_authority(self):
        origin = self.applied_origin()
        self.repairing(origin, 'INDETERMINATE')
        changes = self.directory / 'repair-prospective.json'
        changes.write_text(json.dumps({'changes': [{'path': 'src/edit.txt', 'after_base64': 'cmVwYWlyZWQK'}]}))
        inputs = self.directory / 'repair-input.json'
        inputs.write_text(json.dumps(self.repair_input))
        argv = ['scope-propose', '--root', str(self.root), '--evidence-dir', str(self.directory),
                '--owner', 'codex-main', '--handoff', self.active['id'], '--expected-seq', '0',
                '--input', str(changes)]
        retained = self.retained()
        with patch.object(fixtures.admission, 'proposal_task_start', self.real_native_gate):
            output = io.StringIO()
            with redirect_stdout(output):
                status = graph.main(argv + ['--repair-input', str(inputs)])
            self.assertEqual(status, 0, output.getvalue())
            self.proposal = json.loads(output.getvalue())
            self.assertNotIn('task_start', self.proposal)
            self.assertFalse(self.proposal['implementation_authority'])
            self.assertEqual(self.retained(), retained)
            for forged in (None, {**self.repair_input, 'failed_attempt': str(uuid.uuid4())},
                           {**self.repair_input, 'origin_scope': str(uuid.uuid4())}):
                if forged is not None:
                    inputs.write_text(json.dumps(forged))
                output = io.StringIO()
                with redirect_stdout(output):
                    status = graph.main(argv + ([] if forged is None else ['--repair-input', str(inputs)]))
                self.assertEqual(status, 1, output.getvalue())
                self.assertEqual(json.loads(output.getvalue())['execution'], 'REFUSED')
                self.assertEqual(self.retained(), retained)
            requested = self.request(repair=self.repair_input)
            self.assertEqual(requested['request']['repair']['failed_attempt'], self.failure)
            self.assertTrue(requested['request']['repair']['failure_evidence']['missing_result'])
            self.assertFalse(requested['implementation_authority'])
            self.assertEqual(runtime.rows(self.directory)[-1]['state'], 'INDETERMINATE')
