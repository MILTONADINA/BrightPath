"""Fresh qualification generations; historical proofs never become current proof.

The control-plane module is passed explicitly to avoid an alternate validator
or an import cycle. Ledger v2 remains immutable and unchanged. Ledger v3 is an
append-only Git publication chain of independently proved zero bootstraps.
"""
from __future__ import annotations

import copy
from contextlib import ExitStack
from pathlib import Path


LEDGER_VERSION = 3
TRANSITION_KIND = "AUDIT_FRESH_GENERATION_V1"
RELATIVE = "scripts/masterpiece/audited_files.json"
STATE = "scripts/masterpiece/state.json"


def _integer(cp, value, label, minimum=0):
    if type(value) is not int or value < minimum:
        raise cp.ContractError(f"{label} is invalid")
    return value


def _previous(cp, value):
    value = cp.require_object(value, "prior ledger publication")
    cp.require_exact_keys(value, {"publication_commit", "ledger_sha256"}, "prior ledger publication")
    if not cp.is_git_oid(value["publication_commit"]) or not cp.is_sha256(value["ledger_sha256"]):
        raise cp.ContractError("prior ledger publication identity is invalid")
    return value


def _shape(cp, value):
    value = cp.require_object(value, "generation ledger")
    cp.require_exact_keys(value, {"version", "audited", "bootstrap", "generation", "previous"}, "generation ledger")
    if type(value["version"]) is not int or value["version"] != LEDGER_VERSION:
        raise cp.ContractError("generation ledger version is unsupported")
    _integer(cp, value["generation"], "ledger generation", 1)
    _previous(cp, value["previous"])
    return value


def _base(value):
    return {"version": 2, "audited": value["audited"], "bootstrap": value["bootstrap"]}


class _EvidenceWitness:
    """Invocation-owned actual inputs, held through every generation replay.

    Exact round trees cover relative artifacts. Only schema-declared durable
    dependencies are traversed: historical sealed-process identities are
    records, not promises that their cleaned-up process directories still exist.
    Git-relative source inputs remain replayed at their historical commits.
    """
    def __init__(self, cp):
        self.cp, self.stack = cp, ExitStack()
        self.files, self.trees, self.protocols = {}, {}, {}
        self.reconciliations = set()

    def __enter__(self):
        return self

    def __exit__(self, kind, error, traceback):
        try:
            if kind is None:
                self.assert_unchanged()
        finally:
            self.stack.close()

    def assert_unchanged(self):
        for capture in (*self.files.values(), *self.trees.values()):
            capture.assert_unchanged(allow_parent_metadata_changes=True)
        for capture in self.protocols.values():
            capture.assert_unchanged()

    def file(self, path, pin=None):
        key = str(Path(path).absolute())
        if key not in self.files:
            self.files[key] = self.stack.enter_context(self.cp.RetainedFileCapture(
                path, "generation retained evidence", pin))
        captured = self.files[key]
        if pin is not None and captured.sha256 != pin:
            raise self.cp.ContractError("generation evidence binding is missing or stale")
        return captured

    def binding(self, value):
        value = self.cp.require_object(value, "generation durable file binding")
        return self.file(self.cp.require_nonempty_string(value.get('path'),
            "generation durable file path"), value.get('sha256'))

    def tree(self, path):
        key = str(Path(path).absolute())
        if key not in self.trees:
            self.trees[key] = self.stack.enter_context(self.cp.RetainedTreeCapture(
                path, "generation retained evidence tree"))
        return self.trees[key]

    def round(self, path):
        self.tree(path)
        dispatch = self.cp.require_object(self.file(Path(path) / '_dispatch.json').json(),
                                           "generation retained dispatch")
        # Synthetic aggregate subcases may stub this downstream schema; the
        # actual bootstrap/qualification validators still require it in full.
        if isinstance(dispatch.get('manifest'), dict):
            self.binding(dispatch['manifest'])
        return dispatch

    def bootstrap(self, value):
        value = self.cp.require_object(value, "generation ledger")
        bootstrap = self.cp.require_object(value.get('bootstrap'), "generation bootstrap")
        dispatch = self.cp.require_object(self.binding(bootstrap.get('dispatch')).json(),
                                           "generation retained dispatch")
        self.round(self.cp.require_nonempty_string(dispatch.get('round_dir'), "generation round directory"))
        return dispatch

    def protocol(self, binding):
        binding = self.cp.require_object(binding, "generation protocol binding")
        key = str(binding.get('path'))
        if key not in self.protocols:
            self.protocols[key] = self.stack.enter_context(self.cp.ProtocolBundleCapture(
                binding.get('path'), binding.get('sha256')))

    def launch(self, binding):
        receipt = self.cp.require_object(self.binding(binding).json(), "generation protocol launch")
        self.protocol(receipt.get('protocol_bundle'))
        inputs = self.cp.require_object(receipt.get('inputs'), "generation protocol launch inputs")
        for item in inputs.get('files', []):
            self.binding(item)
        for item in inputs.get('trees', []):
            self.tree(item['path'])
        # resumable_before is a historical beforeimage, not the current output.
        for item in receipt.get('outputs', []):
            if item.get('type') == 'tree':
                self.tree(item['path'])
            else:
                self.binding(item)

    def reconciliation(self, binding):
        captured = self.binding(binding)
        key = str(captured.path)
        if key in self.reconciliations:
            return
        self.reconciliations.add(key)
        value = self.cp.require_object(captured.json(), "generation reconciliation")
        if value.get('kind') == self.cp.RECONCILIATION_ROLL_FORWARD_KIND:
            origin = self.cp.require_object(value.get('origin'), "generation reconciliation origin")
            self.reconciliation(origin.get('reconciliation'))
            if origin.get('origin_correction') is not None:
                self.binding(origin['origin_correction'])
            if value.get('protocol_bundle') is not None:
                self.protocol(value['protocol_bundle'])
            for transition in value.get('transitions', []):
                self.tree(transition['evidence_root'])
                if transition.get('protocol_launch_receipt') is not None:
                    self.launch(transition['protocol_launch_receipt'])
                    terminal = transition['terminal_inputs']
                    self.binding(terminal['finding_inventory'])
                    self.binding(terminal['verification_plan'])
        else:
            for field in ('inputs_dir', 'receipts_dir'):
                if field in value:
                    self.tree(value[field])
            for field in ('supplemental_input', 'supplemental_receipt'):
                if field in value:
                    path = value[field]
                    captured = self.file(path, value.get(field + '_sha256'))
                    if field == 'supplemental_receipt':
                        receipt = self.cp.require_object(captured.json(), "generation fleet receipt")
                        for item in receipt.get('items', []):
                            references = list(item.get('evidence', []))
                            commands = list(item.get('tests', []))
                            if isinstance(item.get('mutation'), dict):
                                commands.extend(item['mutation'].values())
                            references.extend(command['log'] for command in commands)
                            for reference in references:
                                relative = self.cp.safe_relative(reference['path'], "generation fleet evidence")
                                self.file(Path(path).parent / relative, reference.get('sha256'))

    def prior_control(self, control):
        control = self.cp.require_object(control, "prior masterpiece control")
        anchor = self.cp.require_object(self.binding(control.get('active_anchor')).json(),
                                         "generation prior anchor")
        origin = anchor.get('origin')
        if isinstance(origin, dict) and 'evidence_root' in origin:
            self.round(origin['evidence_root'])
        self.reconciliation(control.get('r122_reconciliation'))
        for record in control.get('qualified_repeats', []):
            self.round(record['round_dir'])


def _publication(cp, root, commit, ledger, payload, dispatch):
    """Verify publication using the retained dispatch, never an unpinned reread."""
    cp._resolve_exact_commit(root, commit, "ledger publication commit")
    origin = cp._resolve_exact_commit(root, dispatch["source"]["head"], "ledger generation source")
    parents = cp.git_output(root, "rev-list", "--parents", "-n", "1", commit).decode().split()
    if parents != [commit, origin]:
        raise cp.ContractError("ledger generation publication must be an immediate child of its audited source")
    changed = cp.git_output(root, "diff-tree", "--no-commit-id", "--name-only", "-r", commit).decode().splitlines()
    if changed != [RELATIVE]:
        raise cp.ContractError("ledger generation publication must change only the canonical ledger")
    entry = cp.git_output(root, "ls-tree", commit, "--", RELATIVE).decode().strip().split(maxsplit=3)
    if (len(entry) != 4 or entry[0] not in {"100644", "100755"}
            or entry[1] != "blob" or entry[3] != RELATIVE):
        raise cp.ContractError("ledger generation publication is not a regular tracked file")
    if payload != cp.canonical_bytes(ledger) + b"\n":
        raise cp.ContractError("ledger generation publication is not canonical JSON")
    return origin


def _prior_control(cp, state, root, evidence=None):
    """Replay the exact current aggregate predicates at the historical origin."""
    if evidence is None:
        with _EvidenceWitness(cp) as owned:
            return _prior_control(cp, state, root, owned)
    if state.get("masterpiece_control") is None:
        if _integer(cp, state.get("consecutive_zero_rounds", 0), "prior generation streak") != 0:
            raise cp.ContractError("prior generation claims a streak without retained qualification")
        return
    evidence.prior_control(state["masterpiece_control"])
    return cp._validate_masterpiece_aggregate(state, root, require_complete=False, historical=True)


def _transition(cp, root, value, previous, generation, evidence):
    value = cp.require_object(value, "fresh generation transition")
    cp.require_exact_keys(value, {"kind", "generation", "previous", "prior_state", "next_round", "reason",
                                  "transition_id"}, "fresh generation transition")
    if value["kind"] != TRANSITION_KIND or _integer(cp, value["generation"], "fresh generation", 1) != generation:
        raise cp.ContractError("fresh generation transition identity is invalid")
    if _previous(cp, value["previous"]) != previous:
        raise cp.ContractError("fresh generation names a different predecessor ledger")
    _integer(cp, value["next_round"], "fresh generation round", 1)
    cp.require_nonempty_string(value["reason"], "fresh generation reason")
    prior = cp.require_object(value["prior_state"], "fresh generation prior state")
    cp.require_exact_keys(prior, {"commit", "sha256"}, "fresh generation prior state")
    commit = cp._resolve_exact_commit(root, prior["commit"], "fresh generation prior state commit")
    cp._require_ancestor(root, previous["publication_commit"], commit, "fresh generation predecessor")
    raw = cp.git_output(root, "show", f"{commit}:{STATE}")
    if cp.sha256_bytes(raw) != prior["sha256"]:
        raise cp.ContractError("fresh generation prior state digest is stale")
    state = cp._historical_canonical_state(root, commit)
    _prior_control(cp, state, root, evidence)
    prior_round = _integer(cp, state.get("round"), "prior state round", 1)
    if value["next_round"] not in {prior_round, prior_round + 1}:
        raise cp.ContractError("fresh generation round is not the prior round or immediate successor")
    expected = cp.sha256_value({k: v for k, v in value.items() if k != "transition_id"})
    if value["transition_id"] != expected:
        raise cp.ContractError("fresh generation transition digest is stale")
    return state


def _transition_publication(cp, root, value, source):
    """Bind invalidation to its exact first, state-only Git publication."""
    parent = value["prior_state"]["commit"]
    cp._require_ancestor(root, parent, source, "fresh transition source")
    history = cp.git_output(root, "rev-list", "--first-parent", "--reverse",
                            f"{parent}..{source}", "--", STATE).decode().splitlines()
    original = cp._historical_canonical_state(root, parent)
    expected = copy.deepcopy(original)
    expected.pop("masterpiece_control", None)
    expected["consecutive_zero_rounds"] = 0
    expected["next_round_plan"] = {"round": value["next_round"], "mode": "fresh_sweep", "status": "READY"}
    expected["fresh_generation"] = value
    for commit in history:
        state = cp._historical_canonical_state(root, commit)
        transition = state.get("fresh_generation")
        if isinstance(transition, dict) and transition.get("generation") == value["generation"]:
            parents = cp.git_output(root, "rev-list", "--parents", "-n", "1", commit).decode().split()
            changed = cp.git_output(root, "diff-tree", "--no-commit-id", "--name-only", "-r", commit).decode().splitlines()
            raw = cp.git_output(root, "show", f"{commit}:{STATE}")
            if parents != [commit, parent] or changed != [STATE] or raw != cp.canonical_bytes(expected) + b"\n":
                raise cp.ContractError("fresh generation must preserve prior state in its immediate state-only publication")
            return commit
    raise cp.ContractError("fresh generation transition has no exact committed publication")


def _history(cp, root, evidence=None):
    if evidence is None:
        with _EvidenceWitness(cp) as owned:
            return _history_records(cp, root, owned)
    return _history_records(cp, root, evidence)


def _history_records(cp, root, evidence):
    """Read every actual ledger-touching first-parent commit; no trusted pointer."""
    commits = cp.git_output(root, "rev-list", "--first-parent", "--reverse", "HEAD", "--", RELATIVE).decode().splitlines()
    records = []
    for commit in commits:
        try:
            raw = cp.git_output(root, "show", f"{commit}:{RELATIVE}")
            value = cp.strict_json_loads(raw)
        except (cp.ContractError, UnicodeDecodeError, ValueError):
            if records:
                raise cp.ContractError("ledger history contains a deleted or malformed generation")
            continue
        if not records and (not isinstance(value, dict) or "bootstrap" not in value):
            continue
        dispatch = evidence.bootstrap(value)
        if not records:
            if not isinstance(value, dict) or value.get("version") != 2:
                raise cp.ContractError("first ledger generation must preserve the v2 bootstrap origin")
            cp._validate_audit_ledger_bootstrap_contents(value, expected_root=root)
            generation = 0
        else:
            _shape(cp, value)
            prior = records[-1]
            expected = {"publication_commit": prior["commit"], "ledger_sha256": cp.sha256_bytes(prior["raw"])}
            if value["generation"] != prior["generation"] + 1 or value["previous"] != expected:
                raise cp.ContractError("ledger generations are skipped, forked or rebound")
            cp._validate_audit_ledger_bootstrap_contents(_base(value), expected_root=root)
            source = dispatch["source"]["head"]
            state = cp._historical_canonical_state(root, source)
            transition = state.get("fresh_generation")
            _transition(cp, root, transition, expected, value["generation"], evidence)
            _transition_publication(cp, root, transition, source)
            if dispatch["round"] != transition["next_round"]:
                raise cp.ContractError("ledger generation dispatch differs from its prepared fresh round")
            if state.get("next_round_plan") != {"round": transition["next_round"], "mode": "fresh_sweep", "status": "READY"}:
                raise cp.ContractError("ledger source did not have its explicit fresh generation plan")
            if "masterpiece_control" in state or state.get("consecutive_zero_rounds") != 0:
                raise cp.ContractError("ledger source carried qualification into a new generation")
            generation = value["generation"]
        _publication(cp, root, commit, value, raw, dispatch)
        records.append({"commit": commit, "raw": raw, "value": value, "generation": generation})
    if not records:
        raise cp.ContractError("ledger has no published zero-bootstrap origin")
    return records


def validate_published(cp, value, *, expected_root):
    root = cp._require_repository_root(expected_root)
    _shape(cp, value)
    head = cp.git_output(root, 'rev-parse', 'HEAD')
    index = cp.git_output(root, 'ls-files', '--stage', '-z')
    with _EvidenceWitness(cp) as evidence:
        canonical = evidence.file(root / RELATIVE)
        actual = cp._require_exact_committed_regular_file(root, RELATIVE, "canonical generation ledger")
        if actual != canonical.bytes:
            raise cp.ContractError("canonical generation ledger changed during capture")
        records = _history(cp, root, evidence)
        if records[-1]["value"] != value or actual != records[-1]["raw"]:
            raise cp.ContractError("current ledger differs from its latest exact generation publication")
        if (cp.git_output(root, 'rev-parse', 'HEAD') != head
                or cp.git_output(root, 'ls-files', '--stage', '-z') != index
                or cp._require_exact_committed_regular_file(root, RELATIVE,
                    "terminal canonical generation ledger") != actual):
            raise cp.ContractError("canonical generation source/index/ledger changed during replay")
        evidence.assert_unchanged()
        return value


def _committed_input(cp, root, relative, expected_sha256):
    """Exact HEAD/index beforeimage; the mutable target may await crash replay."""
    head = cp.git_output(root, "ls-tree", "HEAD", "--", relative).decode().strip().split(maxsplit=3)
    index = cp.git_output(root, "ls-files", "--stage", "--", relative).decode().strip().split(maxsplit=3)
    if (len(head) != 4 or len(index) != 4 or head[0] not in {"100644", "100755"}
            or head[1] != "blob" or head[3] != relative or index[3] != relative
            or index[:3] != [head[0], head[2], "0"]):
        raise cp.ContractError("generation control beforeimage differs between HEAD and index")
    raw = cp.git_output(root, "show", f"HEAD:{relative}")
    if cp.sha256_bytes(raw) != expected_sha256:
        raise cp.ContractError("generation control beforeimage caller pin is stale")
    return raw


def _actual(cp, root, relative):
    with cp.RetainedFileCapture(root / relative, "generation mutable control") as capture:
        mode = cp.git_output(root, "ls-tree", "HEAD", "--", relative).decode().split()[0]
        if bool(capture.file_identity[2] & 0o111) != (mode == "100755"):
            raise cp.ContractError("generation mutable control mode differs from its beforeimage")
        return capture.bytes


def _current(cp, root, expected_ledger_sha256, evidence):
    actual = _committed_input(cp, root, RELATIVE, expected_ledger_sha256)
    history = _history(cp, root, evidence)
    if history[-1]["raw"] != actual:
        raise cp.ContractError("generation predecessor differs from its latest publication")
    return history[-1]["value"], {"publication_commit": history[-1]["commit"],
                                  "ledger_sha256": expected_ledger_sha256}


def restart_fresh(cp, state_path, root, *, expected_state_sha256, expected_ledger_sha256,
                  expected_head, reason, round_number=None, write=True, _evidence=None):
    if _evidence is None:
        with _EvidenceWitness(cp) as evidence:
            return restart_fresh(cp, state_path, root, expected_state_sha256=expected_state_sha256,
                expected_ledger_sha256=expected_ledger_sha256, expected_head=expected_head,
                reason=reason, round_number=round_number, write=write, _evidence=evidence)
    root = cp._require_repository_root(root)
    state_path = cp._require_canonical_state_path(root, state_path, "fresh generation")
    original_bytes = _committed_input(cp, root, STATE, expected_state_sha256)
    state = cp.require_object(cp.strict_json_loads(original_bytes), "fresh generation prior state")
    original = expected_state_sha256
    ledger, previous = _current(cp, root, expected_ledger_sha256, _evidence)
    cp._require_exact_committed_regular_file(root, RELATIVE, "fresh generation unchanged ledger")
    source = cp.require_clean_snapshot(root, explicit_paths=cp.load_reachable(root / cp.CANONICAL_REACHABLE_PATH))
    if source["head"] != expected_head:
        raise cp.ContractError("fresh generation source caller pin is stale")
    generation = ledger.get("generation", 0) + 1
    if isinstance(state.get("fresh_generation"), dict) and state["fresh_generation"].get("generation") == generation:
        raise cp.ContractError("fresh generation already prepared; retain the existing transition")
    current = _integer(cp, state.get("round"), "state round", 1)
    if round_number is None:
        planned = (state.get("next_round_plan") or {}).get("round")
        round_number = planned if type(planned) is int and planned in {current, current + 1} else current
    _integer(cp, round_number, "fresh generation round", 1)
    if round_number not in {current, current + 1}:
        raise cp.ContractError("fresh round must be current or immediate successor")
    transition = {"kind": TRANSITION_KIND, "generation": generation, "previous": previous,
                  "prior_state": {"commit": source["head"], "sha256": original},
                  "next_round": round_number, "reason": cp.require_nonempty_string(reason, "fresh generation reason")}
    transition["transition_id"] = cp.sha256_value(transition)
    _transition(cp, root, transition, previous, generation, _evidence)
    candidate = copy.deepcopy(state)
    candidate.pop("masterpiece_control", None)
    candidate["consecutive_zero_rounds"] = 0
    candidate["next_round_plan"] = {"round": round_number, "mode": "fresh_sweep", "status": "READY"}
    candidate["fresh_generation"] = transition
    if (cp.require_clean_snapshot(root, explicit_paths=cp.load_reachable(root / cp.CANONICAL_REACHABLE_PATH)) != source
            or _committed_input(cp, root, STATE, original) != original_bytes
            or cp.sha256_bytes(cp._require_exact_committed_regular_file(root, RELATIVE,
                                "fresh generation unchanged ledger")) != expected_ledger_sha256):
        raise cp.ContractError("fresh generation source or control changed before publication")
    _evidence.assert_unchanged()
    if write:
        if _actual(cp, root, STATE) != original_bytes:
            raise cp.ContractError("fresh generation target no longer matches its beforeimage")
        cp.atomic_json(state_path, candidate)
    return candidate


def renew_ledger(cp, dispatch_path, reachable_path, output, *, expected_root,
                 expected_ledger_sha256, expected_head, round_dir=None, write=True, _evidence=None):
    if _evidence is None:
        with _EvidenceWitness(cp) as evidence:
            return renew_ledger(cp, dispatch_path, reachable_path, output, expected_root=expected_root,
                expected_ledger_sha256=expected_ledger_sha256, expected_head=expected_head,
                round_dir=round_dir, write=write, _evidence=evidence)
    root = cp._require_repository_root(expected_root)
    if Path(reachable_path).resolve() != cp._canonical_reachable_path(root) or Path(output).resolve() != cp._canonical_audit_ledger_path(root):
        raise cp.ContractError("ledger renewal requires the canonical reachable inventory and ledger output")
    old, previous = _current(cp, root, expected_ledger_sha256, _evidence)
    state = cp.validate_canonical_state(root)
    source = cp.require_clean_snapshot(root, explicit_paths=cp.load_reachable(reachable_path))
    if source["head"] != expected_head:
        raise cp.ContractError("ledger renewal source caller pin is stale")
    generation = old.get("generation", 0) + 1
    transition = state.get("fresh_generation")
    _transition(cp, root, transition, previous, generation, _evidence)
    _transition_publication(cp, root, transition, source["head"])
    if state.get("next_round_plan") != {"round": transition["next_round"], "mode": "fresh_sweep", "status": "READY"}:
        raise cp.ContractError("ledger renewal needs the exact prepared fresh plan")
    if "masterpiece_control" in state or state.get("consecutive_zero_rounds") != 0:
        raise cp.ContractError("ledger renewal must not retain current qualification")
    state_sha = cp.sha256_file(root / STATE)
    candidate_dispatch = _evidence.file(dispatch_path).json()
    _evidence.round(candidate_dispatch['round_dir'])
    validated = cp.validate_partition_dispatch(dispatch_path, reachable_path, round_dir, expected_root=root)
    cp._validate_bootstrap_dispatch_contract(validated, validated["artifact_root"], root)
    if validated["finding_count"] != 0 or validated["dispatch"]["round"] != transition["next_round"]:
        raise cp.ContractError("ledger renewal requires exactly zero findings in its prepared fresh round")
    audited = cp._derived_bootstrap_audited(validated["dispatch"], validated["reachable"],
                                           validated["source_digests"], validated["dispatch_sha256"])
    value = {"version": LEDGER_VERSION, "audited": audited,
             "bootstrap": cp._build_audit_ledger_bootstrap(validated, dispatch_path, reachable_path, audited),
             "generation": generation, "previous": previous}
    cp._validate_audit_ledger_bootstrap_contents(_base(value), expected_root=root)
    if (cp.require_clean_snapshot(root, explicit_paths=cp.load_reachable(reachable_path)) != source
            or cp.sha256_file(root / STATE) != state_sha
            or cp.sha256_bytes(_committed_input(cp, root, RELATIVE, expected_ledger_sha256)) != expected_ledger_sha256):
        raise cp.ContractError("ledger renewal source or control changed before publication")
    _evidence.assert_unchanged()
    if write:
        if cp.sha256_bytes(_actual(cp, root, RELATIVE)) != expected_ledger_sha256:
            raise cp.ContractError("ledger renewal target no longer matches its beforeimage")
        cp.atomic_json(output, value)
    return value
