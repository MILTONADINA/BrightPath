"""BrightPath-owned handoff to Graph Engineering context and managed workers.

Graph Engineering returns candidate bytes only. BrightPath's exact-scope review,
checks, completion, and publication remain separate authorities.
"""
from __future__ import annotations

import argparse
import fnmatch
import hashlib
import http.client
import json
import math
import os
from pathlib import Path
import re
import selectors
import sqlite3
import stat
import subprocess
import tempfile
import urllib.error
import urllib.request
import uuid
from urllib.parse import urlsplit
from urllib.parse import quote

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece import graph_scope_policy as scope_policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece.graph_tasks import exact_path, is_capture_task


LEDGER = "graph-ge-bridge.json"
CANCEL_REQUEST = "graph-ge-cancel-request.json"
WORKER_BRIEF = "graph-ge-worker-brief.json"
MAX_WORKER_INSTRUCTION = 16384
# JSON escaping at most doubles an admitted instruction (only newline and tab controls pass),
# so every admitted instruction yields an admissible brief.
MAX_WORKER_BRIEF = 2 * MAX_WORKER_INSTRUCTION + 4096
LAUNCH_REVIEW_REQUEST = "graph-ge-launch-review-request.json"
LAUNCH_REVIEW = "graph-ge-launch-review.json"
LAUNCH_REVIEW_RECORD = "graph-ge-launch-review-record.json"
MAX_LAUNCH_REVIEW = 16384
MAX_OUTPUT = 2 * 1024 * 1024
MAX_EVIDENCE = 16 * 1024 * 1024
DECISION_KINDS = ("laya", "jev")
# Worker kinds the bridge can dispatch. API kinds wait for a reviewed key-custody path.
WORKER_KINDS = frozenset({"local", "codex", "claude", "cursor"})
INSTALLED_WORKER_KINDS = frozenset({"codex", "claude", "cursor"})
WORKER_CLIENT_MODES = frozenset({"proposal-only", "restricted-read"})
WORKER_EVENT_PROTOCOL = "GE_CLI_MANAGED_RUN_V1"
DEFAULT_LOCAL_ENDPOINT = "http://127.0.0.1:11434/v1"  # GE's default for an unset local endpoint.
LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
PROVIDER_ID = re.compile(r"[a-zA-Z0-9_-]{1,80}")
# Hosts a reviewed policy may allow: Jev for the dual consultation, and the two
# Anthropic hosts an installed Claude Code worker needs for its native login.
DECISION_HOST = "api.typesafe.ai"
POLICY_HOSTS = frozenset({DECISION_HOST, "api.anthropic.com", "claude.ai"})
MAX_EXPORT_PATHS = 50
WORKER_MODEL = re.compile(r"[a-zA-Z0-9_.:+/-]{1,160}")
WORKER_EFFORT = re.compile(r"[a-zA-Z0-9_-]{1,40}")
MAX_PROBE_OUTPUT = 256 * 1024
DECISION_QUESTION_IDS = ("dispatch", "context_profile", "worker_suitability")
MANAGED_DISPATCH_ENABLED = True
# Only GE-observed automated outcomes enter local Laya context; BrightPath
# acceptance feedback stays disabled until the exact scope/proof join is reviewed.
ADVISORY_GE_OBSERVATIONS_ENABLED = True
FEEDBACK_ENABLED = True
# The independently checked private manifest pins the GE build, dependencies,
# project policy, provider profiles and distinct credential-bound launchers.
REVIEWED_MANIFEST_SHA256 = "7e1c3707ea89bfacef0ca232c6ad1e70e0261fc00445a0ccefa19ac94da04186"


def _json_bytes(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False, allow_nan=False).encode()


def _hash_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _dependency_tree_identity(root):
    """Bind installed package bytes, not just npm's inventory manifests."""
    trees = [root / "node_modules", root / "create-graph-app/dist",
             *sorted(root.glob("packages/*/dist"))]
    if not trees[0].is_dir() or trees[0].is_symlink():
        raise graph.GraphError("GE installed dependency tree is missing")
    entries, total = [], 0
    for tree in trees:
        if tree.is_symlink() or not tree.is_dir():
            raise graph.GraphError("GE compiled dependency tree is unsafe")
        for path in sorted(tree.rglob("*")):
            if path.is_symlink():
                target = path.resolve(strict=True)
                if not target.is_relative_to(root):
                    raise graph.GraphError("GE dependency symlink escapes reviewed repository")
                entries.append((str(path.relative_to(root)), "link", os.readlink(path)))
            elif path.is_file():
                info = path.stat()
                total += info.st_size
                if len(entries) >= 25000 or info.st_size > 128 * 1024 * 1024 or total > 2 * 1024 ** 3:
                    raise graph.GraphError("GE installed dependency tree exceeds identity bounds")
                entries.append((str(path.relative_to(root)), "file", _hash_file(path)))
    if not entries:
        raise graph.GraphError("GE installed dependency tree is empty")
    return graph.digest(entries)


def _private_file(directory, name):
    path = runtime.checked_file(directory, name)
    if path.exists():
        info = path.lstat()
        if info.st_uid != os.getuid() or info.st_mode & 0o077:
            raise graph.GraphError("bridge evidence file is not private")
    return path


def _write(directory, name, value):
    raw = _json_bytes(value)
    if len(raw) > MAX_EVIDENCE:
        raise graph.GraphError("bridge evidence exceeds its bound")
    target = _private_file(directory, name)
    descriptor, temporary = tempfile.mkstemp(prefix=".graph-ge-", dir=directory)
    try:
        os.fchmod(descriptor, 0o600)
        with os.fdopen(descriptor, "wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, target)
        directory_fd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        if os.path.lexists(temporary):
            os.unlink(temporary)
    return hashlib.sha256(raw).hexdigest()


def _read(directory, name):
    path = _private_file(directory, name)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        raw = stream.read(MAX_EVIDENCE + 1)
    if len(raw) > MAX_EVIDENCE:
        raise graph.GraphError("bridge evidence exceeds its bound")
    return graph.strict_json(raw)


def _retain_exact(directory, name, value):
    path = _private_file(directory, name)
    if path.exists():
        if _read(directory, name) != value:
            raise graph.GraphError("retained GE recovery artifact changed: " + name)
        return hashlib.sha256(path.read_bytes()).hexdigest()
    return _write(directory, name, value)


def _checkpoint(directory, ledger):
    """Persist one bridge state transition under the graph-wide writer lock."""
    with runtime.lease(directory, bridge_operation=True):
        _write(directory, LEDGER, ledger)


def _exact_export_paths(paths):
    """Exact repository-relative files only: no glob, traversal, alias or duplicate."""
    return (isinstance(paths, list) and len(paths) <= MAX_EXPORT_PATHS
            and all(isinstance(path, str) and path  # An absolute path has an empty first segment.
                    and not any(char in path for char in "*?[]{}!\\")
                    and ".." not in path.split("/") and "" not in path.split("/")
                    and "." not in path.split("/")
                    for path in paths)
            and len(set(paths)) == len(paths))


def _config():
    path = graph.ROOT / ".graph/project.json"
    if path.is_symlink() or not path.is_file():
        raise graph.GraphError("reviewed BrightPath Graph Engineering project config is missing")
    return _checked_config(graph.strict_json(path.read_bytes()))


def _checked_config(config):
    """Fail closed unless the policy keeps one local candidate writer and a closed egress set.

    Exported source and extra hosts exist only for an owner-authorized installed worker;
    dispatch additionally binds the export list to the reviewed task paths.
    """
    policy = config.get("policy", {}) if isinstance(config, dict) else {}
    hosts = policy.get("allowedHosts")
    identifier = config.get("projectId") if isinstance(config, dict) else None
    if (not isinstance(identifier, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", identifier)
            or policy.get("publication") != "none" or policy.get("maxWorkers") != 1
            or policy.get("requireDualBeforeWorker") is not True
            or not isinstance(policy.get("providers"), list) or not policy["providers"]
            or any(not isinstance(item, str) or not PROVIDER_ID.fullmatch(item)
                   for item in policy["providers"])
            or len(set(policy["providers"])) != len(policy["providers"])
            or policy.get("decisionMode") not in {"shadow", "promoted"}
            or not _exact_export_paths(policy.get("exportPaths"))
            or not isinstance(hosts, list) or not all(isinstance(host, str) for host in hosts)
            or DECISION_HOST not in hosts
            or len(set(hosts)) != len(hosts) or not set(hosts) <= POLICY_HOSTS
            or not isinstance(config.get("verification"), list) or not config["verification"]):
        raise graph.GraphError("BrightPath GE policy does not enforce local single-writer candidate mode")
    return config


def _selected(directory, owner, handoff_id, seq, allowed_paths):
    """Replay task, handoff, source and worktree before a GE call."""
    handoffs.owner_name(owner)
    if type(seq) is not int or seq < 0 or not isinstance(handoff_id, str):
        raise graph.GraphError("invalid bridge handoff identity")
    if (not isinstance(allowed_paths, list) or not allowed_paths
            or len(allowed_paths) != len(set(allowed_paths))):
        raise graph.GraphError("bridge requires a nonempty unique exact path subset")
    value = graph.build()
    selected = graph_controller.next_work(directory, include_bridge=not _private_file(directory, LEDGER).exists())
    with runtime.connect(directory) as db:
        record = handoffs.current_record(db)
    if (selected.get("action") != "RESUME_HANDOFF" or record is None
            or (record["owner"], record["id"], record["seq"]) != (owner, handoff_id, seq)
            or selected.get("node") != record["node"]
            or selected.get("handoff", {}).get("id") != handoff_id
            or record["source_binding"] != runtime.binding(value)
            or selected.get("graph_sha256") != graph.digest(value)):
        raise graph.GraphError("graph selection, handoff or source changed before bridge dispatch")
    node = graph.validate(value)[0][record["node"]]
    if node.get("kind") != "task" or node.get("authority") != "engineering":
        raise graph.GraphError("bridge requires a selected engineering task")
    if is_capture_task(node):
        raise graph.GraphError("Blueprint capture uses its dedicated source-bound adapter")
    product = product_tasks.is_development_task(node)
    reconciliation = product_tasks.is_reconciliation_task(node)
    setup = product_tasks.is_setup_task(node)
    if not (product or reconciliation or setup):
        raise graph.GraphError("selected task has no exact BrightPath scope adapter")
    declared = set(node.get("payload", {}).get("write_paths", []))
    for path in allowed_paths:
        exact_path(path, graph.ROOT, graph.GraphError)
        namespace = (product_tasks.declarations.product_write_path(node["payload"]["package"], path)
                     if product else product_tasks.documentation_path(path) if reconciliation
                     else scope_policy.engineering_path(path))
        if path not in declared or not namespace or workspace.protected(path):
            raise graph.GraphError("bridge path exceeds selected task scope")
    baseline = workspace.snapshot(graph.ROOT)
    binding = runtime.binding(value)
    acceptance_ids = node["payload"].get("acceptance_ids")
    return {"schema_version": 1, "task": record["node"],
            "dispatch_id": f"{record['node']}/{record['id']}/{record['seq']}",
            "task_kind": "product" if product else "engineering",
            "acceptance_count": len(acceptance_ids) if isinstance(acceptance_ids, list) and acceptance_ids else 1,
            "source_dirty": bool(baseline["dirty_paths"]),
            "text_only_coverage": any(path.endswith((".dart", ".sql")) or path.lower().endswith("openapi.json")
                                      for path in allowed_paths),
            "title": node["payload"]["title"],
            "acceptance": node["payload"]["trace"]["acceptance"]["anchor"],
            "handoff": record["id"], "handoff_head": record["head_sha"],
            "owner": owner, "seq": seq, "graph_sha256": graph.digest(value),
            "source_sha256": graph.digest(binding), "workspace_sha256": graph.digest(baseline),
            "paths": sorted(allowed_paths)}, value, binding, baseline, record


def _excluded_exactly(path, patterns):
    """Exclusion GE certainly applies: an exact path or a dir/** prefix, never a glob guess."""
    return any(path == pattern or pattern.endswith("/**") and (path + "/").startswith(pattern[:-2])
               for pattern in patterns)


def _head_symlinks(baseline, paths):
    """HEAD tree entries for the given paths: {path: (mode, oid)}."""
    entries = {}
    for record in workspace.git(Path(baseline["root"]), "ls-tree", "-z", "HEAD", "--", *paths).split(b"\0"):
        if record:
            header, name = record.split(b"\t", 1)
            mode, _, oid = header.decode().split()
            entries[name.decode()] = (mode, oid)
    return entries


def _refuse_uncapturable_paths(baseline, config):
    """Refuse, before any review or spend, paths GE cannot reproduce in its workspace.

    GE rejects every symlink its copy loop reaches and skips policy-excluded dirty files, so a
    run would fail on the first and capture would misread the second as worker edits. A
    HEAD-identical symlink is reproduced by GE's worktree only when policy keeps it out of the
    copy loop. The dirty check deliberately over-matches: a false refusal only asks for a cleanup.
    """
    patterns = config["policy"].get("excludedPaths", [])
    symlinks = sorted(path for path, item in baseline["files"].items() if item and item.get("kind") == "symlink")
    head = _head_symlinks(baseline, symlinks) if symlinks else {}
    algorithm = baseline["git"]["object_format"]
    hits = []
    for path in symlinks:
        target = baseline["files"][path]["target"].encode()
        blob = hashlib.new(algorithm, b"blob %d\0" % len(target) + target).hexdigest()
        if not (_excluded_exactly(path, patterns) and head.get(path) == ("120000", blob)):
            hits.append(path)
    for path in baseline["dirty_paths"]:
        if (baseline["files"].get(path) or {}).get("kind") == "symlink":
            continue  # Judged exactly above.
        name = path.rsplit("/", 1)[-1]
        for pattern in patterns:
            if pattern.endswith("/**"):
                hit = (path + "/").startswith(pattern[:-2])
            else:
                tail = pattern[3:] if pattern.startswith("**/") else pattern
                hit = (fnmatch.fnmatchcase(path, pattern)
                       or "/" not in tail and fnmatch.fnmatchcase(name, tail))
            if hit:
                hits.append(path)
                break
    if hits:
        raise graph.GraphError("paths GE cannot reproduce in its workspace would fail the run or capture: "
                               + ", ".join(sorted(hits)[:20]))


def _worker_brief(directory, request, expected_sha256, name=WORKER_BRIEF):
    """Load a private instruction bound to this selected task, never to Jev."""
    if not isinstance(expected_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", expected_sha256):
        raise graph.GraphError("worker brief requires its exact SHA-256")
    path = _private_file(directory, name)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid()
                or info.st_mode & 0o077 or info.st_size > MAX_WORKER_BRIEF):
            raise graph.GraphError("worker brief must be a private bounded regular file")
        raw = stream.read(MAX_WORKER_BRIEF + 1)
    if len(raw) > MAX_WORKER_BRIEF or hashlib.sha256(raw).hexdigest() != expected_sha256:
        raise graph.GraphError("worker brief changed from its pinned digest")
    brief = graph.strict_json(raw)
    expected = {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
                "handoff": request["handoff"], "seq": request["seq"],
                "handoff_head": request["handoff_head"],
                "graph_sha256": request["graph_sha256"],
                "source_sha256": request["source_sha256"],
                "workspace_sha256": request["workspace_sha256"],
                "paths": request["paths"]}
    if (not isinstance(brief, dict) or set(brief) != set(expected) | {"instruction"}
            or any(brief.get(key) != value for key, value in expected.items())):
        raise graph.GraphError("worker brief does not bind the selected task, source and paths")
    instruction = brief["instruction"]
    if (not isinstance(instruction, str) or not instruction.strip()
            or len(instruction) > MAX_WORKER_INSTRUCTION
            or any(ord(char) < 32 and char not in "\n\t" for char in instruction)):
        raise graph.GraphError("worker brief instruction is empty or unbounded")
    return instruction


def _instruction_file(path):
    path = Path(path)
    if not path.is_absolute() or path.is_symlink():
        raise graph.GraphError("worker instruction must be an absolute private file")
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid()
                or info.st_mode & 0o077 or info.st_size > MAX_WORKER_INSTRUCTION):
            raise graph.GraphError("worker instruction file must be private and bounded")
        raw = stream.read(MAX_WORKER_INSTRUCTION + 1)
    try:
        instruction = raw.decode("utf-8")
    except UnicodeDecodeError as error:
        raise graph.GraphError("worker instruction must be UTF-8") from error
    if (len(raw) > MAX_WORKER_INSTRUCTION or not instruction.strip()
            or any(ord(char) < 32 and char not in "\n\t" for char in instruction)):
        raise graph.GraphError("worker instruction is empty or contains controls")
    return instruction


def _worker_brief_value(request, instruction):
    return {"kind": "GRAPH_GE_WORKER_BRIEF_V1", "task": request["task"],
            "handoff": request["handoff"], "seq": request["seq"],
            "handoff_head": request["handoff_head"],
            "graph_sha256": request["graph_sha256"],
            "source_sha256": request["source_sha256"],
            "workspace_sha256": request["workspace_sha256"],
            "paths": request["paths"], "instruction": instruction}


def _worker_objective(request, instruction=None):
    paths = ", ".join(request["paths"])
    objective = f"{request['title']}\nSelected BrightPath task {request['task']}. Candidate paths only: {paths}."
    if instruction is not None:
        objective += ("\n\nTask-bound worker brief (candidate patch only; BrightPath review remains "
                      "authoritative):\n" + instruction)
    return objective


def _private_profiles(data_dir, project_id, name):
    """Read one private GE profile list; identities only, never credential values."""
    path = Path(data_dir) / "projects" / project_id / name
    if (path.is_symlink() or not path.is_file() or path.stat().st_size > 1024 * 1024):
        raise graph.GraphError("reviewed GE worker profile is unavailable")
    profiles = graph.strict_json(path.read_bytes())
    if not isinstance(profiles, list) or any(not isinstance(item, dict) for item in profiles):
        raise graph.GraphError("reviewed GE profile list is malformed: " + name)
    return profiles


class _RefuseRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # A loopback probe never follows a redirect elsewhere.


def _loopback(endpoint):
    try:
        parts = urlsplit(endpoint)
        return (parts.scheme in {"http", "https"} and parts.hostname in LOOPBACK_HOSTS
                and not parts.username and not parts.password)
    except ValueError:
        return False


def _probe_local_models(endpoint):
    """Bounded loopback GET <endpoint>/models: served model ids, or None if unavailable."""
    if not _loopback(endpoint):
        raise graph.GraphError("local worker probe requires a loopback endpoint")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _RefuseRedirect())
    try:
        with opener.open(endpoint.rstrip("/") + "/models", timeout=3) as response:
            body = response.read(MAX_PROBE_OUTPUT + 1)
        if len(body) > MAX_PROBE_OUTPUT:
            return None
        listed = graph.strict_json(body).get("data")
    except urllib.error.HTTPError as error:
        error.close()  # Includes a refused redirect.
        return None
    except (OSError, ValueError, AttributeError, http.client.HTTPException, graph.GraphError):
        return None  # Any failed exchange, including a non-HTTP listener, is unavailable.
    if not isinstance(listed, list):
        return None
    return {item["id"] for item in listed if isinstance(item, dict) and isinstance(item.get("id"), str)}


def _probe_installed_workers(engine):
    """GE's read-only `capabilities` probe (no login, no inference), or None if unknown."""
    _assert_reviewed_engine(engine)
    if hashlib.sha256(engine["launcher"].read_bytes()).hexdigest() != engine["launcher_sha256"]:
        raise graph.GraphError("reviewed GE launcher changed before capability probe")
    env = {key: os.environ[key] for key in ("HOME", "USER", "LANG", "LC_ALL", "PATH")
           if key in os.environ}
    env.update(GRAPH_ENGINE_DATA_DIR=str(engine["data_dir"]), NO_COLOR="1")
    try:
        completed = subprocess.run([str(engine["launcher"]), "capabilities"], cwd=graph.ROOT,
                                   env=env, stdin=subprocess.DEVNULL, capture_output=True,
                                   timeout=60, check=False)
        if completed.returncode != 0 or len(completed.stdout) > MAX_PROBE_OUTPUT:
            return None
        clients = graph.strict_json(completed.stdout)
    except (OSError, ValueError, subprocess.TimeoutExpired, graph.GraphError):
        return None
    return clients if isinstance(clients, list) else None


def _worker_state(profile, policy, clients):
    """One closed state per candidate; mirrors GE's provider refusals before any spend."""
    kind = profile.get("kind")
    if kind not in WORKER_KINDS:
        return "UNSUPPORTED_KIND"
    efforts, effort = profile.get("efforts"), profile.get("defaultEffort")
    if (not isinstance(profile.get("model"), str) or not WORKER_MODEL.fullmatch(profile["model"])
            or efforts is not None and (not isinstance(efforts, list) or len(efforts) > 8
                                        or any(not isinstance(item, str) or not WORKER_EFFORT.fullmatch(item)
                                               for item in efforts))
            or effort is not None and (efforts is None or effort not in efforts)):
        return "UNSUPPORTED_SETTING"
    if kind != "local" and (policy.get("inference") == "local" or policy.get("network") == "deny"):
        return "NETWORK_POLICY_DENIES"
    if policy.get("maxCostUsd") is not None and (
            kind != "local" or profile.get("inputCostPerMillion") is None
            or profile.get("outputCostPerMillion") is None):
        return "COST_CAP_UNSUPPORTED"  # Installed clients have no hard monetary ceiling.
    if kind == "local":
        endpoint = profile.get("endpoint") or DEFAULT_LOCAL_ENDPOINT
        if not isinstance(endpoint, str) or len(endpoint) > 512 or not _loopback(endpoint):
            return "ENDPOINT_NOT_LOOPBACK"
        served = _probe_local_models(endpoint)
        if served is None:
            return "ENDPOINT_UNAVAILABLE"
        return "ELIGIBLE" if profile["model"] in served else "MODEL_NOT_SERVED"
    matches = [item for item in clients() or [] if isinstance(item, dict) and item.get("kind") == kind]
    if len(matches) != 1:
        return "CAPABILITY_UNKNOWN"
    if matches[0].get("installed") is not True or matches[0].get("available") is not True:
        return "CLIENT_UNAVAILABLE"
    if (not isinstance(matches[0].get("version"), str)
            or not re.fullmatch(r"\d+\.\d+\.\d+", matches[0]["version"])
            or matches[0].get("mode") not in WORKER_CLIENT_MODES
            or matches[0].get("authentication") not in {"native-login", "api-key"}):
        return "CAPABILITY_UNKNOWN"
    return "ELIGIBLE"


def _select_worker(engine, config):
    """First available owner-authorized worker, in the reviewed policy.providers order.

    Only the decision-relevant prefix is evaluated: candidates after the selected
    worker are NOT_EVALUATED, so no client is probed unless it could be chosen.
    """
    data_dir, project_id, policy = engine["data_dir"], config["projectId"], config["policy"]
    decisions = {item.get("id") for item in _private_profiles(data_dir, project_id, "decisions.json")}
    workers = _private_profiles(data_dir, project_id, "providers.json")
    probed = []

    def clients():
        if not probed:
            probed.append(_probe_installed_workers(engine))
        return probed[0]

    candidates, worker = [], None
    for provider in (item for item in policy["providers"] if item not in decisions):
        matches = [item for item in workers if item.get("id") == provider]
        if worker is not None:
            state = "NOT_EVALUATED"
        elif not matches:
            state = "NOT_CONFIGURED"
        elif len(matches) > 1:
            state = "AMBIGUOUS_PROFILE"
        else:
            state = _worker_state(matches[0], policy, clients)
        candidates.append({"provider": provider,
                           "kind": matches[0].get("kind") if len(matches) == 1 else None,
                           "state": state})
        if state == "ELIGIBLE":
            profile = matches[0]
            client = None
            if profile["kind"] in INSTALLED_WORKER_KINDS:
                client = next({key: item[key] for key in ("version", "mode", "authentication")}
                              for item in clients()
                              if isinstance(item, dict) and item.get("kind") == profile["kind"])
            worker = {"provider": provider, "kind": profile["kind"], "model": profile["model"],
                      "endpoint": profile.get("endpoint"), "effort": profile.get("defaultEffort"),
                      "profile_version_sha256": graph.digest(profile), "client": client,
                      "event_protocol": WORKER_EVENT_PROTOCOL}
    if worker is None:
        raise graph.GraphError("no owner-authorized worker is available: " + (
            ", ".join(item["provider"] + "=" + item["state"] for item in candidates) or "none authorized"))
    return worker, {"rule": "FIRST_ELIGIBLE_IN_POLICY_ORDER", "candidates": candidates,
                    "selected": worker["provider"]}


def _launch_review_context(engine, dual_engine, config, selection=None):
    """Recovery passes the retained selection: it re-binds identities, never re-probes."""
    worker, record = selection if selection is not None else _select_worker(engine, config)
    policy = config["policy"]
    # What may leave this machine is part of what the independent reviewer approves.
    return {"regular_identity": engine["identity"], "dual_identity": dual_engine["identity"],
            "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
            "project_id": config["projectId"], "ge_data_dir": str(engine["data_dir"]),
            "worker": worker, "worker_selection": record,
            "export": {"paths": sorted(policy["exportPaths"]),
                       "hosts": sorted(policy["allowedHosts"])}}


def _refuse_export_beyond_paths(request, context):
    """A non-local worker may receive only files inside the reviewed task paths."""
    if (context["worker"].get("kind") != "local"
            and not set(context["export"]["paths"]) <= set(request["paths"])):
        raise graph.GraphError("worker export scope exceeds the reviewed task paths")


def _dual_questions():
    """Closed choices; only dispatch may hold the fixed reviewed worker."""
    return [
        {"id": "dispatch", "category": "worker",
         "candidates": {"proceed": "Proceed with selected scoped task",
                        "pause": "Pause for more evidence"},
         "baseline": "pause", "exportable": True},
        {"id": "context_profile", "category": "retrieval-scope",
         "candidates": {
             "lexical": "Use bounded exact and lexical retrieval",
             "graph": "Expand bounded indexed relationships from lexical seeds",
             "hybrid": "Combine available lexical, graph and local semantic retrieval"},
         "baseline": "hybrid", "exportable": True},
        {"id": "worker_suitability", "category": "worker-suitability",
         "candidates": {
             "current_worker": "The reviewed current worker is suitable for this task",
             "specialist_review": "Ask for an independently reviewed specialist worker",
             "insufficient_context": "The exported metadata is insufficient to judge worker suitability"},
         "baseline": "insufficient_context", "exportable": True},
    ]


def _base_cloud_state(request):
    return {"taskBinding": {"taskId": request["task"],
                            "sourceSha256": request["source_sha256"]},
            "writePathCount": len(request["paths"]),
            "acceptanceCount": request["acceptance_count"],
            "sourceDirty": request["source_dirty"],
            "textOnlyCoverage": request["text_only_coverage"]}


def _decision_export(request, context):
    """Propose bounded metadata for independent declassification before Jev."""
    title = request.get("title")
    if (not isinstance(title, str) or not 12 <= len(title) <= 240
            or title.strip() != title
            or any(ord(char) < 32 or ord(char) == 127 for char in title)):
        raise graph.GraphError("selected task lacks a bounded exportable summary")
    suffixes = {Path(path).suffix.lower() for path in request["paths"]}
    family = {".ts": "typescript", ".tsx": "typescript",
              ".js": "javascript", ".jsx": "javascript", ".mjs": "javascript",
              ".py": "python", ".dart": "dart", ".sql": "sql",
              ".md": "documentation", ".mdx": "documentation"}
    families = sorted({family.get(suffix, "other") for suffix in suffixes})
    worker = context["worker"]
    if (not isinstance(worker.get("provider"), str) or not PROVIDER_ID.fullmatch(worker["provider"])
            or not isinstance(worker.get("model"), str) or not WORKER_MODEL.fullmatch(worker["model"])
            or worker.get("effort") is not None and (not isinstance(worker["effort"], str)
                                                     or not WORKER_EFFORT.fullmatch(worker["effort"]))):
        raise graph.GraphError("reviewed worker identity is unavailable")
    return {"cloudState": {**_base_cloud_state(request),
                           "taskClass": request["task_kind"],
                           "changeKind": "other",  # No unreviewed task-type inference.
                           "languageFamilies": families,
                           "reviewedTaskSummary": title,
                           "workerProfile": {"provider": worker["provider"], "model": worker["model"],
                                             "efforts": [worker["effort"]] if worker.get("effort") else []}},
            "questions": _dual_questions()}


def _launch_review_request(request, context, reviewer, request_id):
    export = request.get("decision_export")
    return {"kind": ("GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2" if export is not None
                     else "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V1"), "id": request_id,
            "task": request["task"], "owner": request["owner"], "reviewer": reviewer,
            "handoff": request["handoff"], "seq": request["seq"],
            "handoff_head": request["handoff_head"],
            "graph_sha256": request["graph_sha256"],
            "source_sha256": request["source_sha256"],
            "workspace_sha256": request["workspace_sha256"],
            "paths": request["paths"],
            "worker_brief_sha256": request["worker_brief_sha256"],
            "runtime": context,
            "output_contract": {"kind": "UNAPPLIED_CANDIDATE_ONLY_V1",
                                "publication": "none", "completion_authority": False},
            "exclusions": ["requirement_approval", "implementation_approval",
                           "completion", "git_publication", "release"],
            **({"decision_export": export} if export is not None else {})}


def _pinned_private_json(directory, name, expected_sha256):
    if not isinstance(expected_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", expected_sha256):
        raise graph.GraphError("launch review needs exact SHA-256 pins")
    path = _private_file(directory, name)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid()
                or info.st_mode & 0o077 or info.st_size > MAX_LAUNCH_REVIEW):
            raise graph.GraphError("launch review artifact must be a private bounded file")
        raw = stream.read(MAX_LAUNCH_REVIEW + 1)
    if len(raw) > MAX_LAUNCH_REVIEW or hashlib.sha256(raw).hexdigest() != expected_sha256:
        raise graph.GraphError("launch review artifact changed from its pinned digest")
    return graph.strict_json(raw)


def _validate_launch_review(directory, request, context, request_sha256, response_sha256,
                            prefix="", record_sha256=None, require_approve=True):
    reviewed = _pinned_private_json(directory, prefix + LAUNCH_REVIEW_REQUEST, request_sha256)
    reviewer = reviewed.get("reviewer") if isinstance(reviewed, dict) else None
    handoffs.owner_name(reviewer)
    if reviewer == request["owner"]:
        raise graph.GraphError("launch requires a distinct independent reviewer")
    try:
        request_id = str(uuid.UUID(reviewed["id"]))
    except (KeyError, TypeError, ValueError) as error:
        raise graph.GraphError("launch review request has no valid nonce") from error
    if reviewed != _launch_review_request(request, context, reviewer, request_id):
        raise graph.GraphError("launch review request is stale or changes exact scope/profile")
    v2 = reviewed["kind"] == "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2"
    response = _pinned_private_json(directory, prefix + LAUNCH_REVIEW, response_sha256)
    if (not isinstance(response, dict)
            or set(response) != {"kind", "request_id", "request_sha256", "reviewer",
                                 "decision", "boundary", "evidence", "falsifier",
                                 "unresolved_findings"} | ({"decision_export_sha256"} if v2 else set())
            or response.get("kind") != ("GRAPH_GE_LAUNCH_REVIEW_V2" if v2
                                        else "GRAPH_GE_LAUNCH_REVIEW_V1")
            or v2 and response.get("decision_export_sha256") != graph.digest(reviewed["decision_export"])
            or response.get("request_id") != request_id
            or response.get("request_sha256") != request_sha256
            or response.get("reviewer") != reviewer
            or response.get("decision") not in {"APPROVE", "REJECT"}
            or any(not isinstance(response.get(key), str) or not response[key].strip()
                   or len(response[key].encode()) > 1000
                   for key in ("boundary", "evidence", "falsifier"))
            or not isinstance(response.get("unresolved_findings"), list)
            or len(response["unresolved_findings"]) > 20
            or response["decision"] == "APPROVE" and response["unresolved_findings"]):
        raise graph.GraphError("independent launch review response is invalid")
    if record_sha256 is not None:
        recorded = _pinned_private_json(directory, prefix + LAUNCH_REVIEW_RECORD,
                                        record_sha256)
        expected_record = {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                           "request_id": request_id, "request_sha256": request_sha256,
                           "response_sha256": response_sha256,
                           "worker_brief_sha256": request["worker_brief_sha256"],
                           "reviewer": reviewer, "decision": response["decision"]}
        if recorded != expected_record:
            raise graph.GraphError("recorded launch review differs from pinned response")
    if require_approve and (response["decision"] != "APPROVE" or response["unresolved_findings"]):
        raise graph.GraphError("independent launch review did not approve the exact launch")
    return response


def _replay_launch_review(directory, request, context, prefix=""):
    request_sha = request.get("launch_review_request_sha256")
    response_sha = request.get("launch_review_sha256")
    record_sha = request.get("launch_review_record_sha256")
    if (request_sha is None and response_sha is None and record_sha is None
            and "worker_brief_sha256" not in request):
        return False  # Historical dispatches predate the reviewed brief channel.
    if request_sha is None or response_sha is None or record_sha is None:
        raise graph.GraphError("worker brief dispatch lacks independent launch review")
    if ("decision_export" in request
            and request.get("export_review_sha256") != response_sha):
        raise graph.GraphError("V2 decision export lacks its independent review pin")
    _validate_launch_review(directory, request, context, request_sha, response_sha,
                            prefix, record_sha)
    return True


def record_launch_review(directory, request_sha256, response_sha256):
    """Retain the actual independent response, including a rejection."""
    directory = runtime.safe_directory(Path(directory))
    with runtime.lease(directory):
        if _private_file(directory, LEDGER).exists():
            raise graph.GraphError("launch review cannot be recorded after dispatch")
        reviewed = _pinned_private_json(directory, LAUNCH_REVIEW_REQUEST, request_sha256)
        if not isinstance(reviewed, dict):
            raise graph.GraphError("launch review request is invalid")
        request = {key: reviewed[key] for key in ("task", "owner", "handoff", "seq",
                   "handoff_head", "graph_sha256", "source_sha256", "workspace_sha256",
                   "paths", "worker_brief_sha256")}
        if reviewed.get("kind") == "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2":
            request["decision_export"] = reviewed["decision_export"]
        _worker_brief(directory, request, request["worker_brief_sha256"])
        response = _validate_launch_review(directory, request, reviewed["runtime"],
                                           request_sha256, response_sha256,
                                           require_approve=False)
        record = {"kind": "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1",
                  "request_id": reviewed["id"], "request_sha256": request_sha256,
                  "response_sha256": response_sha256,
                  "worker_brief_sha256": request["worker_brief_sha256"],
                  "reviewer": reviewed["reviewer"], "decision": response["decision"]}
        digest = _retain_exact(directory, LAUNCH_REVIEW_RECORD, record)
    return {"state": "LAUNCH_REVIEW_RECORDED", "decision": response["decision"],
            "record_sha256": digest,
            "review_approved": response["decision"] == "APPROVE"
            and response["unresolved_findings"] == [], "dispatch_authority": False}


def _review_nonce(value):
    try:
        if str(uuid.UUID(value)) != value:
            raise ValueError("noncanonical")
    except (TypeError, ValueError) as error:
        raise graph.GraphError("retired launch review has no valid nonce") from error
    return value


def _retire_review_artifacts(directory, prefix, artifacts):
    """Check each retained byte before moving; the last item is the recovery marker."""
    for name, expected in artifacts:
        active = _private_file(directory, name)
        archived = _private_file(directory, prefix + name)
        if active.exists() == archived.exists():
            raise graph.GraphError("retired launch review artifact is missing or duplicated")
        current = active if active.exists() else archived
        if (not isinstance(expected, str) or not re.fullmatch(r"[0-9a-f]{64}", expected)
                or _hash_file(current) != expected):
            raise graph.GraphError("retired launch review artifact changed")
        if current == active:
            os.replace(active, archived)


def _retire_launch_review(directory):
    """Explicitly retire an undispatched review or interrupted preparation."""
    if _private_file(directory, LAUNCH_REVIEW).exists() \
            and not _private_file(directory, LAUNCH_REVIEW_RECORD).exists():
        raise graph.GraphError("unrecorded response must pass review-record before retry")
    record_path = _private_file(directory, LAUNCH_REVIEW_RECORD)
    request_path = _private_file(directory, LAUNCH_REVIEW_REQUEST)
    brief_path = _private_file(directory, WORKER_BRIEF)
    if record_path.exists():
        record = _read(directory, LAUNCH_REVIEW_RECORD)
        if (not isinstance(record, dict) or record.get("kind") != "GRAPH_GE_LAUNCH_REVIEW_RECORD_V1"
                or record.get("decision") not in {"APPROVE", "REJECT"}):
            raise graph.GraphError("recorded launch review is invalid for retry")
        prefix = "graph-ge-retired-" + _review_nonce(record.get("request_id")) + "-"
        old_request = _private_file(directory, LAUNCH_REVIEW_REQUEST)
        if not old_request.exists():
            old_request = _private_file(directory, prefix + LAUNCH_REVIEW_REQUEST)
        old_response = _private_file(directory, LAUNCH_REVIEW)
        if not old_response.exists():
            old_response = _private_file(directory, prefix + LAUNCH_REVIEW)
        if (not old_request.exists() or not old_response.exists()
                or _hash_file(old_request) != record.get("request_sha256")
                or _hash_file(old_response) != record.get("response_sha256")):
            raise graph.GraphError("recorded review request or response changed before retry")
        original = graph.strict_json(old_request.read_bytes())
        response = graph.strict_json(old_response.read_bytes())
        if (not isinstance(original, dict) or not isinstance(response, dict)
                or original.get("id") != record["request_id"]
                or original.get("worker_brief_sha256") != record.get("worker_brief_sha256")
                or original.get("reviewer") != record.get("reviewer")
                or response.get("request_id") != record["request_id"]
                or response.get("request_sha256") != record["request_sha256"]
                or response.get("decision") != record["decision"]
                or response.get("reviewer") != record["reviewer"]):
            raise graph.GraphError("recorded review decision changed before retry")
        artifacts = ((WORKER_BRIEF, record["worker_brief_sha256"]),
                     (LAUNCH_REVIEW_REQUEST, record["request_sha256"]),
                     (LAUNCH_REVIEW, record["response_sha256"]),
                     (LAUNCH_REVIEW_RECORD, _hash_file(record_path)))
        _retire_review_artifacts(directory, prefix, artifacts)
    elif request_path.exists():
        request = _read(directory, LAUNCH_REVIEW_REQUEST)
        if (not isinstance(request, dict) or request.get("kind") not in {
                "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V1", "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V2"}):
            raise graph.GraphError("pending launch review request is invalid")
        prefix = "graph-ge-retired-" + _review_nonce(request.get("id")) + "-"
        _retire_review_artifacts(directory, prefix,
                                 ((WORKER_BRIEF, request["worker_brief_sha256"]),
                                  (LAUNCH_REVIEW_REQUEST, _hash_file(request_path))))
    elif brief_path.exists():
        brief_sha = _hash_file(brief_path)
        for index in range(1000):
            prefix = f"graph-ge-orphan-{brief_sha[:16]}-{index}-"
            if not _private_file(directory, prefix + WORKER_BRIEF).exists():
                _retire_review_artifacts(directory, prefix, ((WORKER_BRIEF, brief_sha),))
                return
        raise graph.GraphError("orphan worker brief history exceeds retry bound")


def prepare_launch_review(directory, owner, reviewer, handoff_id, seq, allowed_paths,
                          launcher_path, launcher_sha256, dual_launcher_path,
                          dual_launcher_sha256, manifest_path, data_dir, ge_root,
                          worker_instruction_path, *, retry=False):
    """Create one bound private request for a separate reviewer; dispatch nothing."""
    directory = runtime.safe_directory(Path(directory))
    handoffs.owner_name(reviewer)
    if reviewer == owner:
        raise graph.GraphError("launch reviewer must differ from handoff owner")
    with runtime.lease(directory):
        if _private_file(directory, LEDGER).exists():
            raise graph.GraphError("existing bridge record blocks a new launch review")
        if retry:
            _retire_launch_review(directory)
        elif _private_file(directory, LAUNCH_REVIEW_RECORD).exists():
            raise graph.GraphError("recorded launch review requires explicit retry or dispatch")
        elif _private_file(directory, LAUNCH_REVIEW).exists():
            raise graph.GraphError("independent response must be recorded before another prepare")
        config = _config()
        engine, dual_engine = _reviewed_engines(directory, launcher_path, launcher_sha256,
                                                dual_launcher_path, dual_launcher_sha256,
                                                data_dir, ge_root, config, manifest_path)
        request, _, _, baseline, _ = _selected(directory, owner, handoff_id, seq, allowed_paths)
        _refuse_uncapturable_paths(baseline, config)
        instruction = _instruction_file(worker_instruction_path)
        worker_brief_sha256 = _retain_exact(directory, WORKER_BRIEF,
                                            _worker_brief_value(request, instruction))
        _worker_brief(directory, request, worker_brief_sha256)
        request["worker_brief_sha256"] = worker_brief_sha256
        context = _launch_review_context(engine, dual_engine, config)
        _refuse_export_beyond_paths(request, context)
        request["decision_export"] = _decision_export(request, context)
        existing = _private_file(directory, LAUNCH_REVIEW_REQUEST)
        request_id = str(uuid.uuid4())
        if existing.exists():
            retained = _read(directory, LAUNCH_REVIEW_REQUEST)
            if not isinstance(retained, dict):
                raise graph.GraphError("existing launch review request is invalid")
            request_id = retained.get("id")
            try:
                if str(uuid.UUID(request_id)) != request_id:
                    raise ValueError("noncanonical")
            except (TypeError, ValueError) as error:
                raise graph.GraphError("existing launch review request lacks a valid nonce") from error
        prepared = _launch_review_request(request, context, reviewer, request_id)
        if len(_json_bytes(prepared)) > MAX_LAUNCH_REVIEW:
            raise graph.GraphError("launch review request exceeds its bound")
        digest = _retain_exact(directory, LAUNCH_REVIEW_REQUEST, prepared)
    return {"state": "LAUNCH_REVIEW_REQUIRED", "request_path": str(directory / LAUNCH_REVIEW_REQUEST),
            "request_sha256": digest, "request_id": request_id,
            "decision_export_sha256": graph.digest(request["decision_export"]),
            "worker_brief_sha256": worker_brief_sha256, "reviewer": reviewer,
            "dispatch_authority": False}


def _bounded_outcome_summary(summary, request):
    if (not isinstance(summary, dict) or set(summary) != {
                "version", "kind", "observedRuns", "unverifiedClaims", "groups",
                "localDecisionContextEligible", "routingEligible", "promotionEligible",
                "completionAuthority"}
            or summary.get("version") != "1.0.0"
            or summary.get("kind") != "advisory-ge-run-observations"
            or summary.get("localDecisionContextEligible") is not True
            or summary.get("routingEligible") is not False
            or summary.get("promotionEligible") is not False
            or summary.get("completionAuthority") is not False
            or any(type(summary.get(key)) is not int or summary[key] < 0
                   for key in ("observedRuns", "unverifiedClaims"))
            or not isinstance(summary.get("groups"), list) or len(summary["groups"]) > 10000):
        raise graph.GraphError("GE local outcome summary has unreviewed structure")
    selected = []
    for row in summary["groups"]:
        if (not isinstance(row, dict) or set(row) != {
                "provider", "model", "choice", "observed", "automatedPassed", "failed",
                "cancelled", "knownDecisionCostUsd", "unknownDecisionCost"}
                or row.get("provider") not in DECISION_KINDS
                or row.get("choice") != "proceed"
                or not isinstance(row.get("model"), str) or len(row["model"]) > 80
                or any(type(row.get(key)) is not int or row[key] < 0 for key in
                       ("observed", "automatedPassed", "failed", "cancelled", "unknownDecisionCost"))
                or type(row.get("knownDecisionCostUsd")) not in (int, float)
                or not math.isfinite(row["knownDecisionCostUsd"])
                or row["knownDecisionCostUsd"] < 0):
            raise graph.GraphError("GE local outcome summary contains unbounded evidence")
        selected.append({key: row[key] for key in
                         ("provider", "model", "choice", "observed", "automatedPassed",
                          "failed", "cancelled", "knownDecisionCostUsd", "unknownDecisionCost")})
    selected.sort(key=lambda row: (-row["observed"], row["provider"], row["model"]))
    return {"kind": "advisory-ge-run-observations", "rows": selected[:20],
            "routingEligible": False, "promotionEligible": False, "completionAuthority": False}


def _dual_request(request, summary=None):
    # Only reviewed operational metadata crosses to Jev. No source, path,
    # requirement text, acceptance content, or private evidence is exported.
    binding = {"taskId": request["task"], "sourceSha256": request["source_sha256"]}
    base_cloud = _base_cloud_state(request)
    v2 = "decision_export" in request
    export = request.get("decision_export")
    if v2:
        if (not isinstance(export, dict) or set(export) != {"cloudState", "questions"}
                or export["questions"] != _dual_questions()
                or not isinstance(export["cloudState"], dict)
                or set(export["cloudState"]) != set(base_cloud) | {
                    "taskClass", "changeKind", "languageFamilies",
                    "reviewedTaskSummary", "workerProfile"}
                or any(export["cloudState"].get(key) != value
                       for key, value in base_cloud.items())
                or export["cloudState"]["taskClass"] != request["task_kind"]
                or export["cloudState"]["changeKind"] not in {
                    "feature", "bug-fix", "refactor", "investigate", "other"}
                or not isinstance(export["cloudState"]["languageFamilies"], list)
                or not 1 <= len(export["cloudState"]["languageFamilies"]) <= 7
                or any(not isinstance(family, str)
                       for family in export["cloudState"]["languageFamilies"])
                or len(set(export["cloudState"]["languageFamilies"]))
                   != len(export["cloudState"]["languageFamilies"])
                or not set(export["cloudState"]["languageFamilies"]) <= {
                    "typescript", "javascript", "python", "dart", "sql", "documentation", "other"}
                or not isinstance(export["cloudState"]["reviewedTaskSummary"], str)
                or not 12 <= len(export["cloudState"]["reviewedTaskSummary"]) <= 240
                or export["cloudState"]["reviewedTaskSummary"].strip()
                   != export["cloudState"]["reviewedTaskSummary"]
                or not isinstance(export["cloudState"]["workerProfile"], dict)
                or set(export["cloudState"]["workerProfile"]) != {"provider", "model", "efforts"}
                or not isinstance(export["cloudState"]["workerProfile"]["provider"], str)
                or not PROVIDER_ID.fullmatch(export["cloudState"]["workerProfile"]["provider"])
                or not isinstance(export["cloudState"]["workerProfile"]["model"], str)
                or not WORKER_MODEL.fullmatch(export["cloudState"]["workerProfile"]["model"])
                or not isinstance(export["cloudState"]["workerProfile"]["efforts"], list)
                or len(export["cloudState"]["workerProfile"]["efforts"]) > 1
                or any(not isinstance(effort, str) or not WORKER_EFFORT.fullmatch(effort)
                       for effort in export["cloudState"]["workerProfile"]["efforts"])
                or request.get("export_review_sha256") != request.get("launch_review_sha256")
                or not isinstance(request.get("export_review_sha256"), str)
                or not re.fullmatch(r"[0-9a-f]{64}", request["export_review_sha256"])):
            raise graph.GraphError("V2 decision export lacks exact reviewed metadata")
    elif "export_review_sha256" in request:
        raise graph.GraphError("decision export review has no metadata")
    metadata = ({key: export["cloudState"][key] for key in
                ("taskClass", "changeKind", "languageFamilies", "reviewedTaskSummary",
                 "workerProfile")} if v2 else {})
    return {**({"consultationVersion": "2.0.0"} if v2 else {}),
            "ownerId": request["dispatch_id"],
            "binding": binding,
            "state": {"taskClass": request["task_kind"], "writePathCount": len(request["paths"]),
                      "workspaceSha256": request["workspace_sha256"], "taskBinding": binding,
                      **metadata,
                      **({"exportReviewSha256": request["export_review_sha256"]} if v2 else {}),
                      **({"outcomeHistory": summary} if summary is not None else {})},
            "cloudState": {**export["cloudState"],
                           "exportReviewSha256": request["export_review_sha256"]}
                          if v2 else base_cloud,
            "questions": export["questions"] if v2 else _dual_questions()[:1]}


def validate_dual(result, request):
    if (not isinstance(result, dict) or result.get("ready") is not True
            or result.get("ownerId") != request["dispatch_id"]
            or not isinstance(result.get("requestHash"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", result["requestHash"])
            or not isinstance(result.get("policyVersion"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", result["policyVersion"])
            or result.get("binding") != {"taskId": request["task"],
                                          "sourceSha256": request["source_sha256"]}):
        raise graph.GraphError("both bound decision consultations are required")
    v2 = "decision_export" in request
    if v2 and (result.get("version") != "2.0.0" or
               result.get("consultationVersion") is not None):
        raise graph.GraphError("V2 consultation version is missing")
    if not v2 and result.get("version") not in (None, "1.0.0"):
        raise graph.GraphError("V1 consultation cannot replay a different version")
    observations = result.get("observations")
    if not isinstance(observations, dict) or set(observations) != set(DECISION_KINDS):
        raise graph.GraphError("dual consultation omitted a required provider")
    call_ids, decision_ids = set(), set()
    for kind in DECISION_KINDS:
        item = observations[kind]
        if (not isinstance(item, dict) or item.get("provider") != kind
                or item.get("valid") is not True
                or item.get("failure") not in (None, "")
                or not isinstance(item.get("configuredModel"), str) or not item["configuredModel"]
                or item.get("observedModel") != item["configuredModel"]
                or not isinstance(item.get("callId"), str) or not item["callId"]
                or not isinstance(item.get("records"), list) or not item["records"]
                or not isinstance(item.get("usage"), dict)
                or item["usage"].get("callId") != item["callId"]
                or not isinstance(item.get("choices"), dict)
                or item["choices"].get("dispatch") not in {"proceed", "pause"}):
            raise graph.GraphError("missing observed " + kind + " decision evidence")
        endpoint = item.get("requestEndpoint")
        if kind == "jev" and endpoint != "https://api.typesafe.ai/v1/systemone":
            raise graph.GraphError("Jev decision used an unreviewed destination")
        if kind == "laya":
            parsed = urlsplit(endpoint) if isinstance(endpoint, str) else None
            if (parsed is None or parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "::1"}
                    or parsed.port is None or parsed.path != "/v1/decide"
                    or parsed.username is not None or parsed.password is not None):
                raise graph.GraphError("Laya decision did not use a loopback sidecar")
        if v2:
            questions = _dual_questions()
            choices = item["choices"]
            records = item["records"]
            if (set(choices) != set(DECISION_QUESTION_IDS)
                    or any(choices[question["id"]] not in question["candidates"]
                           for question in questions)
                    or item["usage"].get("questionCount") != 3
                    or len(records) != 3):
                raise graph.GraphError("V2 consultation omitted a batched decision")
            seen = set()
            for record in records:
                evidence = record.get("evidence") if isinstance(record, dict) else None
                question_id = evidence.get("questionId") if isinstance(evidence, dict) else None
                question = next((entry for entry in questions if entry["id"] == question_id), None)
                if (question is None or question_id in seen
                        or not isinstance(record.get("id"), str) or not record["id"]
                        or record["id"] in decision_ids
                        or record.get("provider") != kind
                        or record.get("category") != question["category"]
                        or record.get("selected") != choices[question_id]
                        or not isinstance(record.get("candidates"), list)
                        or any(not isinstance(candidate, str)
                               for candidate in record["candidates"])
                        or set(record["candidates"]) != set(question["candidates"])
                        or record.get("baseline") != question["baseline"]
                        or record.get("modelVersion") != item["observedModel"]
                        or record.get("policyVersion") != result["policyVersion"]
                        or record.get("mode") != "shadow"
                        or evidence.get("callId") != item["callId"]):
                    raise graph.GraphError("V2 decision record changed question or provider")
                seen.add(question_id)
                decision_ids.add(record["id"])
            if seen != set(DECISION_QUESTION_IDS):
                raise graph.GraphError("V2 consultation lacks all three decision records")
        call_ids.add(item["callId"])
    if len(call_ids) != 2:
        raise graph.GraphError("Laya and Jev must be distinct observed calls")
    return result


def _decision_ids(result, request):
    """Map every retained decision once, preserving V1 feedback replay."""
    validate_dual(result, request)
    if "decision_export" in request:
        ids = [next(record["id"] for record in result["observations"][kind]["records"]
                    if record["evidence"]["questionId"] == question_id)
               for kind in DECISION_KINDS for question_id in DECISION_QUESTION_IDS]
    else:
        ids = [result["observations"][kind]["records"][0]["id"]
               for kind in DECISION_KINDS]
    if len(ids) != len(set(ids)) or any(not isinstance(value, str) or not value for value in ids):
        raise graph.GraphError("decision mapping lacks unique retained IDs")
    return ids


def require_dual_proceed(result, request):
    """Advice may stop a dispatch, but cannot grant BrightPath authority."""
    validate_dual(result, request)
    if any(result["observations"][kind]["choices"]["dispatch"] != "proceed"
           for kind in DECISION_KINDS):
        raise graph.GraphError("Laya or Jev advised pause; worker dispatch is held")
    return result


def _scope_sha256(request):
    bound = {"taskId": request["task"], "handoffId": request["handoff"],
             "handoffSeq": request["seq"],
             "sourceSha256": request["source_sha256"],
             "workspaceSha256": request["workspace_sha256"],
             "writePaths": sorted(request["paths"]),
             "acceptanceAnchor": request["acceptance"]}
    if "worker_brief_sha256" in request:
        bound["workerBriefSha256"] = request["worker_brief_sha256"]
    if "launch_review_request_sha256" in request:
        bound["launchReviewRequestSha256"] = request["launch_review_request_sha256"]
        bound["launchReviewSha256"] = request["launch_review_sha256"]
        bound["launchReviewRecordSha256"] = request["launch_review_record_sha256"]
    return graph.digest(bound)


def _dual_preflight(consulted, request):
    require_dual_proceed(consulted, request)
    return {"ownerId": request["dispatch_id"], "requestHash": consulted["requestHash"],
            "binding": {"taskId": request["task"], "sourceSha256": request["source_sha256"]},
            "scopeSha256": _scope_sha256(request)}


def _runtime_identity(ge_root, launcher, launcher_sha256, data_dir, project_id):
    root = Path(ge_root)
    if not root.is_absolute() or root.is_symlink() or not root.is_dir():
        raise graph.GraphError("reviewed GE repository root is missing")
    root = root.resolve(strict=True)
    cli = root / "packages/engine/dist/cli.js"
    dist = cli.parent
    if not cli.is_file() or cli.is_symlink() or not dist.is_dir() or dist.is_symlink():
        raise graph.GraphError("GE compiled CLI identity is missing")
    revision = subprocess.run(["/usr/bin/git", "-C", str(root), "rev-parse", "HEAD"],
                              env={"PATH": "/usr/bin:/bin", "LC_ALL": "C"},
                              capture_output=True, check=True).stdout.decode().strip()
    if not re.fullmatch(r"[0-9a-f]{40,64}", revision):
        raise graph.GraphError("GE source revision is invalid")
    entries = []
    for path in sorted(dist.rglob("*")):
        if path.is_symlink():
            raise graph.GraphError("GE compiled tree contains a symlink")
        if path.is_file():
            if len(entries) >= 5000 or path.stat().st_size > 32 * 1024 * 1024:
                raise graph.GraphError("GE compiled tree exceeds identity bounds")
            entries.append((str(path.relative_to(dist)), hashlib.sha256(path.read_bytes()).hexdigest()))
    if not entries:
        raise graph.GraphError("GE compiled tree is empty")
    dependencies = {}
    for name in ("package.json", "package-lock.json", "packages/engine/package.json",
                 "packages/contracts/package.json", "create-graph-app/package.json",
                 "node_modules/.package-lock.json"):
        path = root / name
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 2 * 1024 * 1024:
            raise graph.GraphError("GE dependency manifest is missing or unsafe: " + name)
        dependencies[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    profiles = {}
    for name in ("decisions.json", "providers.json"):
        path = data_dir / "projects" / project_id / name
        if path.is_symlink() or not path.is_file():
            raise graph.GraphError("private GE provider profile is missing: " + name)
        info = path.lstat()
        if (info.st_uid != os.getuid() or info.st_nlink != 1 or info.st_mode & 0o077
                or info.st_size > 1024 * 1024):
            raise graph.GraphError("private GE provider profile is unsafe: " + name)
        profiles[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    config_path = graph.ROOT / ".graph/project.json"
    return {"ge_root": str(root), "ge_revision": revision,
            "ge_dist_sha256": graph.digest(entries),
            "ge_cli_sha256": hashlib.sha256(cli.read_bytes()).hexdigest(),
            "ge_dependency_manifests_sha256": graph.digest(dependencies),
            "ge_dependency_tree_sha256": _dependency_tree_identity(root),
            "brightpath_policy_sha256": hashlib.sha256(config_path.read_bytes()).hexdigest(),
            "decision_profiles_sha256": profiles["decisions.json"],
            "worker_profiles_sha256": profiles["providers.json"],
            "launcher_sha256": launcher_sha256}


def _engine(launcher_path, launcher_sha256, data_dir, ge_root, config):
    launcher = Path(launcher_path)
    data = Path(data_dir)
    if (not launcher.is_absolute() or any(part == ".." for part in launcher.parts)
            or launcher.is_symlink() or not launcher.is_file()
            or not isinstance(launcher_sha256, str)
            or not re.fullmatch(r"[0-9a-f]{64}", launcher_sha256)):
        raise graph.GraphError("reviewed GE launcher path and SHA-256 are required")
    info = launcher.lstat()
    if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
            or info.st_nlink != 1 or info.st_mode & 0o077
            or not info.st_mode & stat.S_IXUSR
            or hashlib.sha256(launcher.read_bytes()).hexdigest() != launcher_sha256):
        raise graph.GraphError("reviewed GE launcher identity changed")
    if (not data.is_absolute() or data.is_symlink() or not data.is_dir()
            or data.stat().st_mode & 0o077 or data.resolve().is_relative_to(graph.ROOT)):
        raise graph.GraphError("GE data directory must be private and outside BrightPath")
    identity = _runtime_identity(ge_root, launcher, launcher_sha256, data, config["projectId"])
    return {"launcher": launcher, "launcher_sha256": launcher_sha256,
            "data_dir": data, "ge_root": Path(ge_root), "config": config,
            "identity": identity}


def _reviewed_engines(directory, regular_path, regular_sha, dual_path, dual_sha,
                      data_dir, ge_root, config, manifest_path):
    regular = _engine(regular_path, regular_sha, data_dir, ge_root, config)
    dual = _engine(dual_path, dual_sha, data_dir, ge_root, config)
    if regular["launcher"] == dual["launcher"] or regular_sha == dual_sha:
        raise graph.GraphError("dual consultation and regular GE stages need distinct launchers")
    manifest = Path(manifest_path)
    if (not manifest.is_absolute() or manifest.is_symlink() or not manifest.is_file()
            or manifest.parent.resolve() != directory.resolve()):
        raise graph.GraphError("reviewed GE runtime manifest must be retained in evidence directory")
    reviewed = _read(directory, manifest.name)
    expected = {"schema_version": 1, "review_state": "REVIEWED",
                "regular_identity": regular["identity"], "dual_identity": dual["identity"],
                "ge_data_dir": str(Path(data_dir).resolve())}
    if reviewed != expected:
        raise graph.GraphError("GE executable, dependency, policy or provider pin differs from reviewed manifest")
    manifest_sha = hashlib.sha256(manifest.read_bytes()).hexdigest()
    if (not isinstance(REVIEWED_MANIFEST_SHA256, str)
            or not re.fullmatch(r"[0-9a-f]{64}", REVIEWED_MANIFEST_SHA256)
            or manifest_sha != REVIEWED_MANIFEST_SHA256):
        raise graph.GraphError("GE private manifest bytes lack a reviewed BrightPath source pin")
    regular.update(reviewed_manifest_path=manifest, reviewed_manifest_sha256=manifest_sha,
                   reviewed_identity=expected["regular_identity"], kind="regular")
    dual.update(reviewed_manifest_path=manifest, reviewed_manifest_sha256=manifest_sha,
                reviewed_identity=expected["dual_identity"], kind="dual")
    return regular, dual


def _assert_reviewed_engine(engine):
    current = _runtime_identity(engine["ge_root"], engine["launcher"], engine["launcher_sha256"],
                                engine["data_dir"], engine["config"]["projectId"])
    if current != engine["reviewed_identity"]:
        raise graph.GraphError("GE runtime changed after independent review")
    path = engine["reviewed_manifest_path"]
    if (path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest()
            != engine["reviewed_manifest_sha256"]):
        raise graph.GraphError("reviewed GE runtime manifest changed")


def _cancel_payload(ledger):
    request = ledger.get("request", {})
    return {"kind": "GE_BRIDGE_COOPERATIVE_CANCEL_V1",
            "dispatch_id": request.get("dispatch_id"),
            "task": request.get("task"),
            "controller": ledger.get("controller"),
            "automatic_retry": False}


def request_cancel(directory):
    """Post a bounded request; only the live child owner may signal its group."""
    directory = runtime.safe_directory(Path(directory))
    ledger = _read(directory, LEDGER)
    if (ledger.get("state") not in runtime.BRIDGE_FENCED_STATES
            or not runtime.bridge_controller_alive(ledger)):
        return None
    payload = _cancel_payload(ledger)
    existing = _private_file(directory, CANCEL_REQUEST)
    if existing.exists():
        if _read(directory, CANCEL_REQUEST) != payload:
            raise graph.GraphError("retained GE cancellation request conflicts with current process")
        return {"state": "CANCEL_REQUESTED", "reused": True, "automatic_retry": False}
    _write(directory, CANCEL_REQUEST, payload)
    return {"state": "CANCEL_REQUESTED", "reused": False, "automatic_retry": False}


def _cancel_requested(directory, ledger):
    path = _private_file(directory, CANCEL_REQUEST)
    if not path.exists():
        return False
    if _read(directory, CANCEL_REQUEST) != _cancel_payload(ledger):
        raise graph.GraphError("GE cancellation request does not match owned process")
    return True


def _invoke(directory, ledger, engine, arguments, *, recovery=False):
    """Intent precedes spawn; a lost acknowledgement remains a recovery fence."""
    if ledger.get("process") is not None:
        raise graph.GraphError("previous GE process requires explicit reconciliation")
    if _cancel_requested(directory, ledger):
        ledger["state"] = "STAGE_CANCELLED"
        _checkpoint(directory, ledger)
        raise graph.GraphError("GE bridge cancellation was requested before stage dispatch")
    _assert_reviewed_engine(engine)
    launcher, launcher_sha256, data_dir = (engine["launcher"], engine["launcher_sha256"],
                                          engine["data_dir"])
    stage = arguments[0] if arguments else "unknown"
    if (stage == "dual-consult") != (engine["kind"] == "dual"):
        raise graph.GraphError("GE stage selected a launcher with the wrong credential boundary")
    log_stem = "graph-ge-" + ("recovery-" if recovery else "") + stage
    output = _private_file(directory, log_stem + ".stdout")
    errors = _private_file(directory, log_stem + ".stderr")
    # Refuse before the intent checkpoint: foreign logs must not fence a stage that never ran.
    if output.exists() or errors.exists():
        raise graph.GraphError("GE stage logs already exist; reconcile before retry")
    ledger.update(state="DISPATCH_INTENT", process={"stage": stage, "pid": None,
                                                     "argv_sha256": graph.digest(arguments)})
    _checkpoint(directory, ledger)
    if hashlib.sha256(launcher.read_bytes()).hexdigest() != launcher_sha256:
        raise graph.GraphError("reviewed GE launcher changed before dispatch")
    env = {key: os.environ[key] for key in ("HOME", "USER", "LANG", "LC_ALL", "PATH",
                                            "NO_COLOR")
           if key in os.environ}
    env["GRAPH_ENGINE_DATA_DIR"] = str(data_dir)
    env["NO_COLOR"] = "1"
    command = [str(launcher), *arguments]
    with open(output, "xb", buffering=0) as out, open(errors, "xb", buffering=0) as err:
        os.chmod(output, 0o600)
        os.chmod(errors, 0o600)
        child = subprocess.Popen(command, cwd=graph.ROOT, env=env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                 start_new_session=True, close_fds=True)
        birth = subprocess.run(["/bin/ps", "-o", "lstart=", "-p", str(child.pid)],
                               capture_output=True, check=False).stdout.decode().strip()
        ledger.update(state="RUNNING", process={"stage": stage, "pid": child.pid,
                                                "group": child.pid, "birth": birth,
                                                "argv_sha256": graph.digest(arguments)})
        _checkpoint(directory, ledger)
        if not birth:
            raise graph.GraphError("GE process birth could not be fenced; explicit reconciliation required")
        readers = selectors.DefaultSelector()
        readers.register(child.stdout, selectors.EVENT_READ, (out, "stdout"))
        readers.register(child.stderr, selectors.EVENT_READ, (err, "stderr"))
        sizes = {"stdout": 0, "stderr": 0}
        run_line = b""
        exceeded = False
        cancelled = False
        try:
            while readers.get_map():
                if _cancel_requested(directory, ledger):
                    cancelled = True
                    try:
                        runtime.stop_owned_worker(child, child.pid)
                    except (OSError, graph.GraphError, subprocess.TimeoutExpired) as error:
                        ledger["state"] = "RECONCILE_REQUIRED"
                        _checkpoint(directory, ledger)
                        raise graph.GraphError(
                            "GE owned process stop was not proven; reconcile retained group") from error
                    break
                for key, _ in readers.select(timeout=0.5):
                    stream, name = key.data
                    chunk = os.read(key.fileobj.fileno(), 65536)
                    if not chunk:
                        readers.unregister(key.fileobj)
                        key.fileobj.close()
                        continue
                    sizes[name] += len(chunk)
                    if sizes[name] > MAX_OUTPUT:
                        exceeded = True
                        try:
                            runtime.stop_owned_worker(child, child.pid)
                        except (OSError, graph.GraphError, subprocess.TimeoutExpired) as error:
                            ledger["state"] = "RECONCILE_REQUIRED"
                            _checkpoint(directory, ledger)
                            raise graph.GraphError(
                                "GE output-cap cleanup was not proven; reconcile retained group") from error
                        break
                    stream.write(chunk)
                    if stage == "run" and name == "stderr" and ledger.get("run_id_candidate") is None:
                        run_line = (run_line + chunk)[-512:]
                        match = re.search(rb"(?:^|\n)Run ([A-Za-z0-9_-]{8,80})\r?\n", run_line)
                        if match:
                            ledger["run_id_candidate"] = match.group(1).decode("ascii")
                            _checkpoint(directory, ledger)
                if exceeded:
                    break
            exit_code = child.wait()
        finally:
            readers.close()
            if child.poll() is None:
                ledger["state"] = "RECONCILE_REQUIRED"
                _checkpoint(directory, ledger)
    if exceeded:
        ledger["state"] = "RECONCILE_REQUIRED" if runtime.group_alive(child.pid) else "STAGE_FAILED"
        if ledger["state"] == "STAGE_FAILED":
            ledger["process"] = None
        _checkpoint(directory, ledger)
        raise graph.GraphError("GE stage exceeded bounded output; worker was stopped")
    if cancelled:
        ledger["state"] = "RECONCILE_REQUIRED" if runtime.group_alive(child.pid) else "STAGE_CANCELLED"
        if ledger["state"] == "STAGE_CANCELLED":
            ledger["process"] = None
        ledger["last_process"] = {"stage": stage, "pid": child.pid, "exit_code": exit_code,
                                  "cancelled": True, "automatic_retry": False,
                                  "stdout_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
                                  "stderr_sha256": hashlib.sha256(errors.read_bytes()).hexdigest()}
        ledger.setdefault("process_history", []).append(ledger["last_process"])
        _checkpoint(directory, ledger)
        raise graph.GraphError("GE bridge stage was cancelled; reconcile retained effects")
    if runtime.group_alive(child.pid):
        ledger["state"] = "RECONCILE_REQUIRED"
        _checkpoint(directory, ledger)
        raise graph.GraphError("GE stage left live descendants; retain process fence")
    ledger["process"] = None
    receipt = {"stage": stage, "pid": child.pid, "exit_code": exit_code,
                              "stdout_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
                              "stderr_sha256": hashlib.sha256(errors.read_bytes()).hexdigest()}
    ledger["last_process"] = receipt
    ledger.setdefault("process_history", []).append(receipt)
    ledger["state"] = "STAGE_FAILED" if exit_code else "STAGE_COMPLETED"
    _checkpoint(directory, ledger)
    if exit_code:
        raise graph.GraphError("GE " + stage + " did not produce bounded successful evidence")
    return graph.strict_json(output.read_bytes())


def validate_plan(plan, config, objective, acceptance, provider, preflight=None):
    if (not isinstance(plan, dict) or plan.get("projectId") != config["projectId"]
            or plan.get("publication") != "none" or plan.get("objective") != objective
            or plan.get("acceptance") != [acceptance]
            or plan.get("verification") != config["verification"]
            or not isinstance(plan.get("snapshotId"), str) or not plan["snapshotId"]
            or not isinstance(plan.get("policyHash"), str) or not plan["policyHash"]
            or preflight is not None and plan.get("dualPreflight") != {"version": "1.0.0", **preflight}):
        raise graph.GraphError("GE plan changed project, snapshot, acceptance or publication authority")
    steps = plan.get("steps")
    if (not isinstance(steps, list) or len(steps) != 1 or not isinstance(steps[0], dict)
            or steps[0].get("kind") != "worker" or not isinstance(provider, str)
            or steps[0].get("providerId") != provider
            or steps[0].get("dependsOn") != []
            or not isinstance(steps[0].get("objective"), str)
            or not steps[0]["objective"].startswith(objective + "\n\nWorkflow: ")):
        raise graph.GraphError("GE plan expanded the selected single-worker task")
    return plan


def validate_run_receipt(receipt, run, plan, project_id, data_dir):
    """Bind the terminal CLI record to a separately read GE store receipt."""
    if not isinstance(receipt, dict) or receipt.get("run") != run:
        raise graph.GraphError("GE store receipt differs from terminal run")
    run_id = run.get("id") if isinstance(run, dict) else None
    expected_workspace = data_dir / "projects" / project_id / "workspaces" / str(run_id)
    completion = run.get("completion") if isinstance(run, dict) else None
    if (not isinstance(run_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", run_id)
            or run.get("plan") != plan or plan.get("projectId") != project_id
            or run.get("status") != "succeeded"
            or run.get("branch") != "graph/" + run_id
            or run.get("workspace") != str(expected_workspace)
            or run.get("pullRequest") not in (None, "")
            or not isinstance(completion, dict)
            or completion.get("automatedChecksPassed") is not True
            or completion.get("humanAcceptance") != "pending"):
        raise graph.GraphError("GE store run lacks exact plan, branch, workspace or verification")
    events = receipt.get("events")
    if not isinstance(events, list) or not events or len(events) > 10000:
        raise graph.GraphError("GE store receipt lacks bounded events")
    ids, types = set(), []
    for event in events:
        if (not isinstance(event, dict) or event.get("runId") != run_id
                or event.get("projectId") != project_id
                or not isinstance(event.get("id"), str) or not event["id"]
                or event["id"] in ids or not isinstance(event.get("data"), dict)):
            raise graph.GraphError("GE store event provenance is invalid")
        ids.add(event["id"])
        types.append(event.get("type"))
    if ("run.succeeded" not in types or "run.stopped" in types
            or "acceptance.pending_review" not in types
            or not any(event.get("type") == "publication.started"
                       and event["data"].get("mode") == "none" for event in events)):
        raise graph.GraphError("GE store lacks a successful unpublished verification sequence")
    _verified_snapshot_hash(receipt, plan)
    return receipt


def _verified_snapshot_hash(receipt, plan):
    events = receipt.get("events", []) if isinstance(receipt, dict) else []
    publication = [event for event in events if event.get("type") == "publication.started"]
    if len(publication) != 1 or publication[0].get("data", {}).get("mode") != "none":
        raise graph.GraphError("GE run lacks one unpublished verification boundary")
    verified_hash = publication[0]["data"].get("snapshotHash")
    if not isinstance(verified_hash, str) or not re.fullmatch(r"[0-9a-f]{64}", verified_hash):
        raise graph.GraphError("GE publication boundary lacks an exact verified workspace hash")
    boundary_index = events.index(publication[0])
    checks = [event for event in events[:boundary_index] if event.get("type") == "verification.completed"]
    if not checks:
        raise graph.GraphError("GE publication has no preceding verification receipt")
    last = checks[-1].get("data", {})
    results = last.get("checks")
    if (last.get("snapshotHash") != verified_hash
            or not isinstance(results, list) or len(results) != len(plan["verification"])
            or not all(isinstance(item, dict) and item.get("code") == 0 for item in results)):
        raise graph.GraphError("GE publication hash does not match passing verification inputs")
    return verified_hash


def validate_workspace_fingerprint(result, run, verified_hash):
    if (not isinstance(result, dict) or result.get("runId") != run["id"]
            or result.get("workspace") != run["workspace"]
            or result.get("snapshotHash") != verified_hash):
        raise graph.GraphError("GE candidate bytes differ from the verified workspace snapshot")
    return result


class CandidateRefused(graph.GraphError):
    """A succeeded run whose workspace holds no admissible candidate bytes."""

    def __init__(self, changed):
        self.changed = changed
        super().__init__("GE candidate is empty or changed an undeclared path")


class WorkerProvenanceRefused(CandidateRefused):
    """A succeeded run in which a worker other than the reviewed one was dispatched."""

    def __init__(self, providers):
        self.changed = []
        self.providers = providers
        graph.GraphError.__init__(
            self, "GE run dispatched a worker other than the reviewed one: " + ", ".join(providers))


def _assert_reviewed_worker(receipt, plan):
    """GE may escalate to another permitted worker; only the reviewed worker's output is admissible.

    A solution-cache replay dispatches no worker; its cache key binds the reviewed provider.
    """
    reviewed = plan["steps"][0]["providerId"]
    used = sorted({str((event.get("data") or {}).get(
                       "providerId" if event.get("type") == "attempt.started" else "provider"))
                   for event in receipt["events"]
                   if isinstance(event, dict) and event.get("type") in ("attempt.started", "worker.dispatched")})
    if any(provider != reviewed for provider in used):
        raise WorkerProvenanceRefused(used)


def _materialized_links(root):
    """True when Git checks tracked symlinks out as plain files holding their target."""
    return workspace.git(root, "config", "--type=bool", "--default", "true",
                         "--get", "core.symlinks").strip() == b"false"


def _candidate_changes(paths, baseline_files, candidate_files, materialized):
    """Paths whose Git entry differs between the baseline and GE's fresh worktree.

    Under core.symlinks=false, `git worktree add` writes each tracked link as a 0644 file
    holding exactly its target: the same Git entry, not a worker edit. That equivalence holds
    only outside the reviewed paths and only byte for byte; every other difference is a change.
    """
    def same_entry(path, before, after):
        return (materialized and path not in paths
                and (before or {}).get("kind") == "symlink" and (after or {}).get("kind") == "file"
                and after.get("mode") == 0o644
                and after.get("sha256") == hashlib.sha256(os.fsencode(before["target"])).hexdigest())
    return sorted(path for path in set(baseline_files) | set(candidate_files)
                  if baseline_files.get(path) != candidate_files.get(path)
                  and not same_entry(path, baseline_files.get(path), candidate_files.get(path)))


def _candidate(request, value, binding, baseline, record, run, plan, data_dir, project_id):
    run_id = run.get("id") if isinstance(run, dict) else None
    if not isinstance(run_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", run_id):
        raise graph.GraphError("GE run identity is missing")
    expected = data_dir / "projects" / project_id / "workspaces" / run_id
    actual = Path(run.get("workspace", ""))
    if (run.get("status") != "succeeded" or run.get("plan") != plan or not actual.is_absolute()
            or run.get("branch") != "graph/" + run_id
            or actual.is_symlink() or actual.resolve(strict=True) != expected.resolve(strict=True)):
        raise graph.GraphError("GE run lacks a succeeded isolated workspace")
    if workspace.git(actual, "symbolic-ref", "--quiet", "--short", "HEAD").strip() != ("graph/" + run_id).encode():
        raise graph.GraphError("GE candidate workspace is no longer on its run branch")
    if (workspace.git(actual, "rev-parse", "--path-format=absolute", "--git-common-dir").strip()
            != workspace.git(graph.ROOT, "rev-parse", "--path-format=absolute", "--git-common-dir").strip()):
        raise graph.GraphError("GE candidate is not a BrightPath worktree")
    candidate = workspace.snapshot(actual)
    baseline_files, changed_files = baseline["files"], candidate["files"]
    changed = _candidate_changes(request["paths"], baseline_files, changed_files,
                                 _materialized_links(actual))
    if not changed or not set(changed) <= set(request["paths"]):
        raise CandidateRefused(changed)
    if graph.digest(workspace.snapshot(graph.ROOT)) != request["workspace_sha256"]:
        raise graph.GraphError("BrightPath workspace changed during GE run")
    current_graph = graph.build()
    if (runtime.binding(current_graph) != binding or graph.digest(current_graph) != request["graph_sha256"]):
        raise graph.GraphError("BrightPath source changed during GE run")
    changes = {}
    for path in changed:
        identity = changed_files.get(path)
        if identity is None:
            changes[path] = None
            continue
        if identity.get("kind") != "file" or identity["mode"] != baseline_files.get(path, {}).get("mode", 0o644):
            raise graph.GraphError("GE candidate uses unsupported file kind or mode change")
        absolute = actual / path
        with os.fdopen(os.open(absolute, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
            contents = stream.read(2 * 1024 * 1024 + 1)
        if len(contents) > 2 * 1024 * 1024 or hashlib.sha256(contents).hexdigest() != identity["sha256"]:
            raise graph.GraphError("GE candidate bytes changed or exceed scope transport bound")
        changes[path] = contents
    capsule = workspace.propose(baseline, request["paths"], changes)
    node = graph.validate(value)[0][request["task"]]
    product = request["task_kind"] == "product"
    proposal = {"kind": ("SPECIFICATION_PROPOSAL_V1" if product_tasks.declarations.specification_task(node["payload"])
                         else "PRODUCT_PROPOSAL_V1") if product else "ENGINEERING_PROPOSAL_ONLY",
                **({"product_binding": node["payload"]["declaration_binding"]} if product else {}),
                "task": request["task"],
                "handoff": request["handoff"], "owner": request["owner"], "seq": request["seq"],
                "graph_sha256": request["graph_sha256"], "source_binding": binding,
                "baseline": baseline, "capsule": capsule,
                "independent_scope_review_required": True,
                "implementation_authority": False, "completion_authority": False}
    scope_policy.candidate(proposal, value, binding, record, baseline)
    return proposal


def launch(directory, owner, handoff_id, seq, allowed_paths, launcher_path, launcher_sha256,
           dual_launcher_path, dual_launcher_sha256, manifest_path, data_dir, ge_root,
           worker_brief_sha256=None, launch_review_request_sha256=None,
           launch_review_sha256=None, launch_review_record_sha256=None):
    """Consult both decision models, run GE, retain only an unapplied proposal."""
    if not MANAGED_DISPATCH_ENABLED:
        raise graph.GraphError("GE dispatch awaits durable recovery and store provenance replay")
    directory = runtime.safe_directory(Path(directory))
    with runtime.lease(directory, bridge_operation=True):
        if _private_file(directory, LEDGER).exists():
            raise graph.GraphError("existing bridge record requires inspection, not another dispatch")
        config = _config()
        engine, dual_engine = _reviewed_engines(directory, launcher_path, launcher_sha256,
                                                dual_launcher_path, dual_launcher_sha256,
                                                data_dir, ge_root, config, manifest_path)
        request, value, binding, baseline, record = _selected(directory, owner, handoff_id, seq, allowed_paths)
        _refuse_uncapturable_paths(baseline, config)
        instruction = _worker_brief(directory, request, worker_brief_sha256)
        request["worker_brief_sha256"] = worker_brief_sha256
        context = _launch_review_context(engine, dual_engine, config)
        _refuse_export_beyond_paths(request, context)
        request["decision_export"] = _decision_export(request, context)
        _validate_launch_review(directory, request, context, launch_review_request_sha256,
                                launch_review_sha256, record_sha256=launch_review_record_sha256)
        request["launch_review_request_sha256"] = launch_review_request_sha256
        request["launch_review_sha256"] = launch_review_sha256
        request["launch_review_record_sha256"] = launch_review_record_sha256
        request["export_review_sha256"] = launch_review_sha256
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("bridge controller birth could not be fenced")
        ledger = {"schema_version": 1, "state": "PREPARED", "request": request,
                  "controller": {"pid": os.getpid(), "birth": birth},
                  "process": None, "consultation_sha256": None, "plan_id": None,
                  "run_id": None, "candidate_sha256": None,
                  "launcher_sha256": launcher_sha256, "runtime_identity": engine["identity"],
                  "dual_runtime_identity": dual_engine["identity"],
                  "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                  "launch_review_context": context,
                  "brightpath_project_id": config["projectId"],
                  "ge_data_dir": str(engine["data_dir"]),
                  "process_history": []}
        _write(directory, LEDGER, ledger)
    summary = (_bounded_outcome_summary(_invoke(directory, ledger, engine, ["outcome-summary"]), request)
               if ADVISORY_GE_OBSERVATIONS_ENABLED else None)
    _write(directory, "graph-ge-dual-request.json", _dual_request(request, summary))
    consulted = _invoke(directory, ledger, dual_engine,
                        ["dual-consult", str(directory / "graph-ge-dual-request.json")])
    validate_dual(consulted, request)
    ledger["consultation_sha256"] = _write(directory, "graph-ge-dual-result.json", consulted)
    ledger["state"] = "BOTH_CONSULTED"
    _checkpoint(directory, ledger)
    require_dual_proceed(consulted, request)
    preflight = _dual_preflight(consulted, request)
    ledger["scope_sha256"] = preflight["scopeSha256"]
    ledger["preflight_sha256"] = _write(directory, "graph-ge-preflight.json", preflight)
    _checkpoint(directory, ledger)
    # The model advice does not grant scope or choose a worker outside policy.
    objective = _worker_objective(request, instruction)
    plan = _invoke(directory, ledger, engine,
                   ["plan", objective, "--accept", request["acceptance"],
                    "--provider", context["worker"]["provider"],
                    "--dual-preflight", str(directory / "graph-ge-preflight.json")])
    validate_plan(plan, config, objective, request["acceptance"], context["worker"]["provider"],
                  preflight)
    plan_id = plan.get("id") if isinstance(plan, dict) else None
    if not isinstance(plan_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", plan_id):
        raise graph.GraphError("GE plan identity is missing")
    ledger["plan_id"] = plan_id
    ledger["state"] = "PLANNED"
    _checkpoint(directory, ledger)
    # Revalidate after planning, immediately before worker dispatch.
    if _launch_review_context(engine, dual_engine, config) != context:
        raise graph.GraphError("worker availability changed before GE worker dispatch")
    with runtime.bridge_authority("operation"):  # This controller's own fenced ledger.
        renewed, _, _, _, _ = _selected(directory, owner, handoff_id, seq, allowed_paths)
    _worker_brief(directory, renewed, worker_brief_sha256)
    renewed["worker_brief_sha256"] = worker_brief_sha256
    renewed["decision_export"] = _decision_export(renewed, context)
    _validate_launch_review(directory, renewed, context, launch_review_request_sha256,
                            launch_review_sha256, record_sha256=launch_review_record_sha256)
    renewed["launch_review_request_sha256"] = launch_review_request_sha256
    renewed["launch_review_sha256"] = launch_review_sha256
    renewed["launch_review_record_sha256"] = launch_review_record_sha256
    renewed["export_review_sha256"] = launch_review_sha256
    if renewed != request:
        raise graph.GraphError("graph selection or source changed before GE worker dispatch")
    consulted_raw = _private_file(directory, "graph-ge-dual-result.json").read_bytes()
    if (hashlib.sha256(consulted_raw).hexdigest() != ledger["consultation_sha256"]
            or require_dual_proceed(graph.strict_json(consulted_raw), request) != consulted):
        raise graph.GraphError("dual decision evidence changed before GE worker dispatch")
    if _scope_sha256(renewed) != ledger["scope_sha256"]:
        raise graph.GraphError("BrightPath exact scope changed before GE worker dispatch")
    _assert_reviewed_engine(dual_engine)
    run = _invoke(directory, ledger, engine,
                  ["run", plan_id, "--scope-sha256", ledger["scope_sha256"]])
    ledger["run_id"] = run.get("id") if isinstance(run, dict) else None
    receipt = _invoke(directory, ledger, engine, ["run-receipt", ledger["run_id"]])
    validate_run_receipt(receipt, run, plan, config["projectId"], engine["data_dir"])
    ledger["run_receipt_sha256"] = _write(directory, "graph-ge-run-receipt.json", receipt)
    _assert_reviewed_worker(receipt, plan)
    proposal = _candidate(request, value, binding, baseline, record, run, plan,
                          engine["data_dir"], config["projectId"])
    fingerprint = _invoke(directory, ledger, engine, ["workspace-fingerprint", run["id"]])
    validate_workspace_fingerprint(fingerprint, run, _verified_snapshot_hash(receipt, plan))
    ledger["fingerprint_stdout_kind"] = "original"
    if (_candidate(request, value, binding, baseline, record, run, plan,
                   engine["data_dir"], config["projectId"]) != proposal):
        raise graph.GraphError("GE candidate bytes changed across verified workspace capture")
    ledger["workspace_fingerprint_sha256"] = _write(directory, "graph-ge-workspace-fingerprint.json", fingerprint)
    ledger["candidate_sha256"] = _write(directory, "graph-ge-candidate.json", proposal)
    ledger["state"] = "CANDIDATE_REVIEW_REQUIRED"
    _checkpoint(directory, ledger)
    return {"state": ledger["state"], "task": request["task"], "run": ledger["run_id"],
            "candidate_sha256": ledger["candidate_sha256"],
            "candidate_path": str(directory / "graph-ge-candidate.json"),
            "implementation_authority": False, "completion_authority": False}


def status(directory):
    directory = runtime.safe_directory(Path(directory))
    if not _private_file(directory, LEDGER).exists():
        return {"state": "NO_BRIDGE_RECORD", "ready_for_new_dispatch": True}
    record = _read(directory, LEDGER)
    process = record.get("process")
    if process is not None:
        alive = (runtime.bridge_controller_alive(record)
                 and process.get("birth")
                 and runtime.process_birth(process.get("pid")) == process["birth"]
                 and process.get("group") == process.get("pid")
                 and runtime.group_alive(process["group"]))
        return {"state": "RUNNING" if alive else "RECONCILE_REQUIRED",
                "stage": process.get("stage"), "pid": process.get("pid"),
                "ready_for_new_dispatch": False}
    return {"state": record.get("state"), "task": record.get("request", {}).get("task"),
            "run": record.get("run_id"), "candidate_sha256": record.get("candidate_sha256"),
            "ready_for_new_dispatch": False}


def _stored_runs(data_dir, project_id, plan_id):
    """Read one consistent GE SQLite snapshot without invoking engine recovery."""
    database = data_dir / "projects" / project_id / "runs.sqlite"
    if not database.exists():
        if plan_id is not None:
            raise graph.GraphError("GE managed-run store disappeared after planning")
        return []
    if database.is_symlink() or not database.is_file():
        raise graph.GraphError("GE run store path is unsafe")
    uri = "file:" + quote(str(database), safe="/") + "?mode=ro"
    connection = sqlite3.connect(uri, uri=True, timeout=2)
    try:
        connection.execute("PRAGMA query_only=ON")
        connection.execute("BEGIN")
        rows = connection.execute("SELECT json FROM runs WHERE project_id=?", (project_id,)).fetchall()
        if len(rows) > 10000:
            raise graph.GraphError("GE run inventory exceeds reconciliation bound")
        matches = []
        for (raw,) in rows:
            item = graph.strict_json(raw.encode())
            if (isinstance(item, dict) and isinstance(item.get("plan"), dict)
                    and item["plan"].get("id") == plan_id):
                events = [graph.strict_json(event[0].encode()) for event in connection.execute(
                    "SELECT json FROM run_events WHERE project_id=? AND run_id=? ORDER BY seq",
                    (project_id, item["id"]))]
                if len(events) > 10000:
                    raise graph.GraphError("GE run events exceed reconciliation bound")
                matches.append({"run": item, "events": events})
        return matches
    finally:
        connection.close()


def _terminal_failure_disposition(receipt, run, plan, data_dir, project_id, expected_head=None):
    """Review a terminal GE failure without claiming its partial patch was accepted."""
    run_id = run.get("id")
    events = receipt.get("events")
    if (not isinstance(run_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", run_id)
            or run.get("status") not in {"failed", "cancelled"}
            or run.get("plan") != plan or not isinstance(events, list) or not events
            or len(events) > 10000 or run.get("commit") not in (None, "")
            or run.get("pullRequest") not in (None, "")):
        raise graph.GraphError("GE terminal failure lacks a reviewable uncommitted run receipt")
    stopped = [item for item in events if isinstance(item, dict)
               and item.get("type") == "run.stopped"]
    if (len(stopped) != 1 or stopped[0].get("data", {}).get("status") != run["status"]
            or any(not isinstance(item, dict) or not isinstance(item.get("type"), str)
                   or not isinstance(item.get("id"), str) or not item["id"] for item in events)
            or len({item["id"] for item in events}) != len(events)
            or any(item.get("type", "").startswith("publication.")
                   or item.get("type") == "run.succeeded" for item in events)
            or any(item.get("runId") != run_id or item.get("projectId") != project_id
                   or not isinstance(item.get("data"), dict) for item in events)):
        raise graph.GraphError("GE terminal failure may have publication or uncertain side effects")
    expected = data_dir / "projects" / project_id / "workspaces" / run_id
    workspace_path = run.get("workspace")
    reported = workspace_path is not None
    if workspace_path is not None:
        actual = Path(workspace_path)
        if (not actual.is_absolute() or actual.is_symlink()
                or actual != expected or not actual.is_dir()
                or actual.resolve(strict=True) != expected
                or run.get("branch") != "graph/" + run_id):
            raise graph.GraphError("GE terminal failure workspace is not retained at its canonical path")
        if (workspace.git(actual, "symbolic-ref", "--quiet", "--short", "HEAD").strip()
                != ("graph/" + run_id).encode()
                or workspace.git(actual, "rev-parse", "--path-format=absolute", "--git-common-dir").strip()
                != workspace.git(graph.ROOT, "rev-parse", "--path-format=absolute",
                                 "--git-common-dir").strip()):
            raise graph.GraphError("GE terminal failure workspace branch or repository changed")
    elif expected.exists() or expected.is_symlink():
        # GE can fail after creating its worktree but before recording it. Accept only a
        # provably untouched worktree of this repository at the dispatch HEAD, and retain it.
        if (expected_head is None or expected.is_symlink() or not expected.is_dir()
                or any(item.get("type") not in {"run.started", "run.stopped"} for item in events)
                or workspace.git(expected, "symbolic-ref", "--quiet", "--short", "HEAD").strip()
                != ("graph/" + run_id).encode()
                or workspace.git(expected, "rev-parse", "HEAD").strip().decode() != expected_head
                or workspace.git(expected, "rev-parse", "--path-format=absolute", "--git-common-dir").strip()
                != workspace.git(graph.ROOT, "rev-parse", "--path-format=absolute", "--git-common-dir").strip()
                or workspace.git(expected, "status", "--porcelain", "--untracked-files=all", "--ignored").strip()):
            raise graph.GraphError("GE terminal failure has an unreported workspace")
        workspace_path = str(expected)
    return {"kind": "GE_TERMINAL_FAILURE_DISPOSITION_V1", "run": run_id,
            "status": run["status"], "plan": plan["id"],
            "store_receipt_sha256": graph.digest(receipt),
            "workspace": workspace_path, "workspace_retained": bool(workspace_path),
            "workspace_reported": reported,
            "publication_observed": False, "brightpath_scope_imported": False,
            "automatic_retry": False}


def reconcile(directory, launcher_path, launcher_sha256, dual_launcher_path,
              dual_launcher_sha256, manifest_path, data_dir, ge_root, *, cancel=False):
    """Recover only provable terminal outcomes; never retry an uncertain stage."""
    directory = runtime.safe_directory(Path(directory))
    with runtime.lease(directory, bridge_recovery=True):
        ledger = _read(directory, LEDGER)
        if ledger.get("state") == "CANDIDATE_REVIEW_REQUIRED":
            raise graph.GraphError("GE candidate is already retained for BrightPath scope review")
        if ledger.get("state") not in runtime.BRIDGE_FENCED_STATES:
            raise graph.GraphError("GE bridge has no recoverable active fence")
        process = ledger.get("process")
        if process:
            if process.get("pid") is None:
                stage = process.get("stage")
                if stage not in {"outcome-summary", "dual-consult", "plan", "run",
                                 "run-receipt", "workspace-fingerprint", "outcome-record"}:
                    raise graph.GraphError("GE PID-less stage identity is uncertain; retain fence")
                # Logs are created before Popen. A crash between Popen and the
                # PID checkpoint leaves the same retained shape as a pre-spawn
                # crash, so the absence of a GE run receipt is insufficient.
                if any(os.path.lexists(_private_file(directory, stem + stage + suffix))
                       for stem in ("graph-ge-", "graph-ge-recovery-")
                       for suffix in (".stdout", ".stderr")):
                    raise graph.GraphError("GE child may be untracked; retain PID-less stage fence")
            group = process.get("group")
            if (type(group) is int and group > 1 and runtime.group_alive(group)):
                raise graph.GraphError("GE process group still exists; preserve fence and wait")
            pid = process.get("pid")
            if (type(pid) is int and runtime.process_birth(pid) == process.get("birth")):
                raise graph.GraphError("GE process still exists; preserve fence and wait")
    config = _config()
    engine, dual_engine = _reviewed_engines(directory, launcher_path, launcher_sha256,
                                           dual_launcher_path, dual_launcher_sha256,
                                           data_dir, ge_root, config, manifest_path)
    if (engine["identity"] != ledger.get("runtime_identity")
            or str(engine["data_dir"]) != ledger.get("ge_data_dir")
            or config["projectId"] != ledger.get("brightpath_project_id")):
        raise graph.GraphError("GE recovery identities differ from retained dispatch")
    request = ledger.get("request", {})
    if "launch_review_context" in ledger:
        retained = ledger["launch_review_context"]
        context = _launch_review_context(
            engine, dual_engine, config,
            selection=(retained.get("worker"), retained.get("worker_selection")))
        if context != retained:
            raise graph.GraphError("GE launch review profile changed during recovery")
        _replay_launch_review(directory, request, context)
    elif "worker_brief_sha256" in request:
        raise graph.GraphError("worker brief dispatch lacks retained launch review")
    plan_id = ledger.get("plan_id")
    matches = _stored_runs(engine["data_dir"], config["projectId"], plan_id)
    if len(matches) > 1:
        raise graph.GraphError("multiple GE runs match retained plan; manual reconciliation required")
    if not matches:
        if ledger.get("state") in {"FEEDBACK_INTENT", "FEEDBACK_RECORDED"}:
            raise graph.GraphError("learning side effect is uncertain; preserve feedback fence")
        candidate_id = ledger.get("run_id_candidate")
        if candidate_id:
            workspace_path = engine["data_dir"] / "projects" / config["projectId"] / "workspaces" / candidate_id
            if workspace_path.exists() or workspace_path.is_symlink():
                raise graph.GraphError("GE candidate workspace exists without a run receipt")
        finding = {"kind": "GE_BRIDGE_ABORTED_WITHOUT_MANAGED_RUN_V1",
                   "task": request.get("task"), "dispatch_id": request.get("dispatch_id"),
                   "plan_id": plan_id, "run_id_candidate": candidate_id,
                   "cancel_requested": cancel, "worker_started": False,
                   "automatic_retry": False}
        with runtime.lease(directory, bridge_recovery=True):
            if (_read(directory, LEDGER) != ledger
                    or _stored_runs(engine["data_dir"], config["projectId"], plan_id)):
                raise graph.GraphError("GE bridge or run store changed during abort reconciliation")
            _write(directory, "graph-ge-reconciliation.json", finding)
            ledger.update(state="ABORTED_RECONCILED", process=None,
                          reconciliation_sha256=graph.digest(finding))
            _write(directory, LEDGER, ledger)
            archived = _archive(directory, ledger)
        return {"state": "ABORTED_RECONCILED", "archive": archived,
                "automatic_retry": False}
    receipt = matches[0]
    run = receipt["run"]
    if cancel and run.get("status") not in {"failed", "cancelled"}:
        raise graph.GraphError("managed run is not terminal failed/cancelled; preserve cancellation fence")
    if (ledger.get("run_id_candidate") not in (None, run.get("id"))
            or run.get("plan", {}).get("id") != plan_id):
        raise graph.GraphError("GE store run does not match retained dispatch")
    with runtime.bridge_authority("recovery"):  # The dead controller's fenced ledger.
        frozen, value, binding, baseline, record = _selected(
            directory, request["owner"], request["handoff"], request["seq"], request["paths"])
    instruction = None
    if "worker_brief_sha256" in request:
        instruction = _worker_brief(directory, frozen, request["worker_brief_sha256"])
        frozen["worker_brief_sha256"] = request["worker_brief_sha256"]
    if "launch_review_context" in ledger:
        frozen["launch_review_request_sha256"] = request["launch_review_request_sha256"]
        frozen["launch_review_sha256"] = request["launch_review_sha256"]
        frozen["launch_review_record_sha256"] = request["launch_review_record_sha256"]
        if "decision_export" in request:
            frozen["decision_export"] = _decision_export(frozen, ledger["launch_review_context"])
            frozen["export_review_sha256"] = frozen["launch_review_sha256"]
        _replay_launch_review(directory, frozen, ledger["launch_review_context"])
    if frozen != request:
        raise graph.GraphError("BrightPath task or source changed during GE recovery")
    objective = _worker_objective(request, instruction)
    consulted = require_dual_proceed(_read(directory, "graph-ge-dual-result.json"), request)
    preflight = _dual_preflight(consulted, request)
    if (ledger.get("preflight_sha256") != hashlib.sha256(
            _private_file(directory, "graph-ge-preflight.json").read_bytes()).hexdigest()
            or _read(directory, "graph-ge-preflight.json") != preflight):
        raise graph.GraphError("GE recovered plan lacks retained dual preflight")
    plan = validate_plan(run["plan"], config, objective, request["acceptance"],
                         (ledger.get("launch_review_context") or {}).get("worker", {}).get("provider"),
                         preflight)
    if plan["id"] != plan_id:
        raise graph.GraphError("GE recovered plan identity changed")
    if run.get("status") in {"failed", "cancelled"}:
        if ledger.get("candidate_sha256") or _private_file(directory, "graph-ge-candidate.json").exists():
            raise graph.GraphError("GE terminal failure has a candidate requiring independent review")
        disposition = _terminal_failure_disposition(
            receipt, run, plan, engine["data_dir"], config["projectId"],
            expected_head=baseline["git"]["head"])
        disposition.update(task=request["task"], dispatch_id=request["dispatch_id"],
                           source_sha256=request["source_sha256"],
                           scope_sha256=preflight["scopeSha256"])
        with runtime.lease(directory, bridge_recovery=True):
            if (_read(directory, LEDGER) != ledger
                    or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]
                    or graph.digest(workspace.snapshot(graph.ROOT)) != request["workspace_sha256"]):
                raise graph.GraphError("GE terminal disposition inputs changed")
            ledger["run_id"] = run["id"]
            ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
            ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json", disposition)
            ledger.update(state="TERMINAL_FAILURE_DISPOSED", process=None)
            _write(directory, LEDGER, ledger)
            archived = _archive(directory, ledger)
        return {"state": "TERMINAL_FAILURE_DISPOSED", "run": run["id"],
                "archive": archived, "automatic_retry": False,
                "implementation_authority": False, "completion_authority": False}
    if run.get("status") != "succeeded":
        raise graph.GraphError("GE run is not safely terminal; preserve recovery fence")
    if _private_file(directory, CANCEL_REQUEST).exists():
        raise graph.GraphError("GE succeeded after cancellation request; retain fence for disposition review")
    validate_run_receipt(receipt, run, plan, config["projectId"], engine["data_dir"])
    # Transfer only a dead controller's fence to this recovery process. The
    # fingerprint command is read-only; a second uncertain command retains its
    # own process and logs, so a retry cannot silently start a worker.
    with runtime.lease(directory, bridge_recovery=True):
        if (_read(directory, LEDGER) != ledger
                or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]):
            raise graph.GraphError("GE recovery inputs changed before controller transfer")
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("GE recovery controller birth is unavailable")
        ledger["interrupted_process"] = ledger.get("process")
        ledger.update(state="RECONCILING", process=None,
                      controller={"pid": os.getpid(), "birth": birth})
        _write(directory, LEDGER, ledger)
    try:
        _assert_reviewed_worker(receipt, plan)
        proposal = _candidate(request, value, binding, baseline, record, run, plan,
                              engine["data_dir"], config["projectId"])
    except CandidateRefused as refused:
        disposition = {"kind": "GE_RUN_WITHOUT_ADMISSIBLE_CANDIDATE_V1", "run": run["id"],
                       "plan": plan["id"], "store_receipt_sha256": graph.digest(receipt),
                       "refusal": str(refused),
                       "changed_paths": refused.changed,
                       "undeclared_paths": sorted(set(refused.changed) - set(request["paths"])),
                       "workspace": run["workspace"], "workspace_retained": True,
                       "brightpath_scope_imported": False, "automatic_retry": False,
                       "task": request["task"], "dispatch_id": request["dispatch_id"],
                       "source_sha256": request["source_sha256"],
                       "scope_sha256": preflight["scopeSha256"]}
        with runtime.lease(directory, bridge_operation=True):  # This process now holds the fence.
            if (_read(directory, LEDGER) != ledger
                    or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]):
                raise graph.GraphError("GE candidate disposition inputs changed")
            ledger["run_id"] = run["id"]
            ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
            ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json", disposition)
            ledger.update(state="CANDIDATE_REFUSED_DISPOSED", process=None)
            _write(directory, LEDGER, ledger)
            archived = _archive(directory, ledger)
        return {"state": "CANDIDATE_REFUSED_DISPOSED", "run": run["id"], "archive": archived,
                "automatic_retry": False, "implementation_authority": False,
                "completion_authority": False}
    original_stdout = _private_file(directory, "graph-ge-workspace-fingerprint.stdout")
    completed_original = (original_stdout.is_file()
        and any(item.get("stage") == "workspace-fingerprint" and item.get("exit_code") == 0
                and item.get("stdout_sha256") == hashlib.sha256(original_stdout.read_bytes()).hexdigest()
                for item in ledger.get("process_history", [])))
    if completed_original:
        fingerprint = graph.strict_json(original_stdout.read_bytes())
        ledger["fingerprint_stdout_kind"] = "original"
    else:
        fingerprint = _invoke(directory, ledger, engine,
                              ["workspace-fingerprint", run["id"]], recovery=True)
        ledger["fingerprint_stdout_kind"] = "recovery"
    _checkpoint(directory, ledger)
    validate_workspace_fingerprint(fingerprint, run, _verified_snapshot_hash(receipt, plan))
    if (_candidate(request, value, binding, baseline, record, run, plan,
                   engine["data_dir"], config["projectId"]) != proposal):
        raise graph.GraphError("GE recovered candidate bytes changed across fingerprint capture")
    with runtime.lease(directory, bridge_operation=True):
        if (_read(directory, LEDGER) != ledger
                or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]
                or graph.digest(workspace.snapshot(graph.ROOT)) != request["workspace_sha256"]):
            raise graph.GraphError("GE store, bridge or BrightPath source changed during recovery")
        ledger["run_id"] = run["id"]
        ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
        ledger["workspace_fingerprint_sha256"] = _retain_exact(
            directory, "graph-ge-workspace-fingerprint.json", fingerprint)
        ledger["candidate_sha256"] = _retain_exact(directory, "graph-ge-candidate.json", proposal)
        ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json",
            {"kind": "GE_STORE_TERMINAL_RECOVERY_V1", "run": run["id"],
             "plan": plan_id, "receipt_sha256": ledger["run_receipt_sha256"],
             "candidate_sha256": ledger["candidate_sha256"],
             "workspace_fingerprint_sha256": ledger["workspace_fingerprint_sha256"],
             "automatic_retry": False})
        ledger.update(state="CANDIDATE_REVIEW_REQUIRED", process=None)
        _write(directory, LEDGER, ledger)
    return {"state": "CANDIDATE_REVIEW_REQUIRED", "run": run["id"],
            "candidate_path": str(directory / "graph-ge-candidate.json"),
            "candidate_sha256": ledger["candidate_sha256"],
            "implementation_authority": False, "completion_authority": False}


def completion_proof(directory, task, implementation_scopes):
    """Replay a real dual-consulted GE run and its exact applied BrightPath scope.

    The returned digest can be bound into C's review. It cannot itself approve
    that review or qualify any release.
    """
    if not MANAGED_DISPATCH_ENABLED:
        raise graph.GraphError("GE completion awaits exact store, plan, branch and workspace provenance replay")
    from scripts.masterpiece import graph_scopes
    directory = runtime.safe_directory(Path(directory))
    applied = {item["id"]: item for item in implementation_scopes
               if item.get("purpose") == "IMPLEMENTATION"
               and item.get("application") == "MATCHES_PROPOSAL"
               and item.get("reconciliations") == []}
    if not applied:
        raise graph.GraphError("GE completion needs an applied reviewed candidate scope")
    ledgers = ([directory / LEDGER] if _private_file(directory, LEDGER).exists() else [])
    ledgers += sorted(directory.glob("graph-ge-archived-*-" + LEDGER))
    if len(ledgers) > 1000:
        raise graph.GraphError("GE bridge history exceeds review bound")
    with runtime.connect(directory) as db:
        scope_rows = {row["id"]: row for row in graph_scopes.rows(db) if row["id"] in applied}
    for ledger_path in ledgers:
        ledger = _read(directory, ledger_path.name)
        request = ledger.get("request", {})
        if (request.get("task") != task or ledger.get("process") is not None
                or ledger.get("state") not in {"CANDIDATE_REVIEW_REQUIRED", "FEEDBACK_RECORDED"}):
            continue
        prefix = ledger_path.name[:-len(LEDGER)]
        candidate_path = _private_file(directory, prefix + "graph-ge-candidate.json")
        decision_path = _private_file(directory, prefix + "graph-ge-dual-result.json")
        decision_stdout_path = _private_file(directory, prefix + "graph-ge-dual-consult.stdout")
        run_path = _private_file(directory, prefix + "graph-ge-run.stdout")
        plan_path = _private_file(directory, prefix + "graph-ge-plan.stdout")
        preflight_path = _private_file(directory, prefix + "graph-ge-preflight.json")
        receipt_path = _private_file(directory, prefix + "graph-ge-run-receipt.json")
        fingerprint_path = _private_file(directory, prefix + "graph-ge-workspace-fingerprint.json")
        recovery_path = _private_file(directory, prefix + "graph-ge-reconciliation.json")
        recovered = recovery_path.is_file()
        if ledger.get("fingerprint_stdout_kind") not in {"original", "recovery"}:
            raise graph.GraphError("GE fingerprint process origin is missing")
        fingerprint_stdout_path = _private_file(directory, prefix +
            ("graph-ge-recovery-workspace-fingerprint.stdout"
             if ledger["fingerprint_stdout_kind"] == "recovery"
             else "graph-ge-workspace-fingerprint.stdout"))
        if (not candidate_path.is_file() or not decision_path.is_file()
                or not decision_stdout_path.is_file() or not recovered and not run_path.is_file()
                or not plan_path.is_file() or not receipt_path.is_file()
                or not preflight_path.is_file() or not fingerprint_path.is_file()
                or not fingerprint_stdout_path.is_file()):
            raise graph.GraphError("GE bridge proof is missing retained evidence")
        candidate_raw = candidate_path.read_bytes()
        decision_raw = decision_path.read_bytes()
        decision_stdout_raw = decision_stdout_path.read_bytes()
        run_raw = run_path.read_bytes() if run_path.is_file() else b""
        plan_raw = plan_path.read_bytes()
        preflight_raw = preflight_path.read_bytes()
        receipt_raw = receipt_path.read_bytes()
        fingerprint_raw = fingerprint_path.read_bytes()
        fingerprint_stdout_raw = fingerprint_stdout_path.read_bytes()
        if (len(candidate_raw) > MAX_EVIDENCE or len(decision_raw) > MAX_OUTPUT
                or len(decision_stdout_raw) > MAX_OUTPUT or len(run_raw) > MAX_OUTPUT
                or len(plan_raw) > MAX_OUTPUT or len(receipt_raw) > MAX_EVIDENCE
                or len(preflight_raw) > MAX_EVIDENCE
                or len(fingerprint_raw) > MAX_EVIDENCE
                or len(fingerprint_stdout_raw) > MAX_OUTPUT
                or hashlib.sha256(candidate_raw).hexdigest() != ledger.get("candidate_sha256")
                or hashlib.sha256(decision_raw).hexdigest() != ledger.get("consultation_sha256")
                or hashlib.sha256(receipt_raw).hexdigest() != ledger.get("run_receipt_sha256")
                or hashlib.sha256(fingerprint_raw).hexdigest() != ledger.get("workspace_fingerprint_sha256")):
            raise graph.GraphError("GE bridge proof artifact changed")
        dual = require_dual_proceed(graph.strict_json(decision_raw), request)
        preflight = _dual_preflight(dual, request)
        if (hashlib.sha256(preflight_raw).hexdigest() != ledger.get("preflight_sha256")
                or graph.strict_json(preflight_raw) != preflight
                or ledger.get("scope_sha256") != preflight["scopeSha256"]):
            raise graph.GraphError("GE dual-to-scope preflight changed")
        if graph.strict_json(decision_stdout_raw) != dual:
            raise graph.GraphError("dual decision artifact differs from observed GE process output")
        plan = graph.strict_json(plan_raw)
        context = ledger.get("launch_review_context")
        if context is not None:
            if (not isinstance(context, dict)
                    or context.get("regular_identity") != ledger.get("runtime_identity")
                    or context.get("dual_identity") != ledger.get("dual_runtime_identity")
                    or context.get("reviewed_manifest_sha256") != ledger.get("reviewed_manifest_sha256")
                    or context.get("project_id") != ledger.get("brightpath_project_id")
                    or context.get("ge_data_dir") != ledger.get("ge_data_dir")):
                raise graph.GraphError("GE launch review context changed in retained ledger")
            _replay_launch_review(directory, request, context, prefix)
        elif "worker_brief_sha256" in request:
            raise graph.GraphError("worker brief completion lacks independent launch review")
        instruction = (_worker_brief(directory, request, request["worker_brief_sha256"],
                                     prefix + WORKER_BRIEF)
                       if "worker_brief_sha256" in request else None)
        objective = _worker_objective(request, instruction)
        receipt = graph.strict_json(receipt_raw)
        run = receipt.get("run") if recovered and isinstance(receipt, dict) else graph.strict_json(run_raw)
        receipts = [item for item in ledger.get("process_history", [])
                    if item.get("stage") == "run" and item.get("exit_code") == 0]
        dual_receipts = [item for item in ledger.get("process_history", [])
                         if item.get("stage") == "dual-consult" and item.get("exit_code") == 0]
        if (len(dual_receipts) != 1
                or dual_receipts[0].get("stdout_sha256") != hashlib.sha256(decision_stdout_raw).hexdigest()
                or not isinstance(run, dict) or run.get("status") != "succeeded"
                or run.get("id") != ledger.get("run_id")
                or not isinstance(ledger.get("runtime_identity"), dict)
                or ledger["runtime_identity"].get("launcher_sha256") != ledger.get("launcher_sha256")):
            raise graph.GraphError("GE bridge lacks a retained successful managed run")
        if (not isinstance(plan, dict) or plan.get("id") != ledger.get("plan_id")
                or plan.get("objective") != objective
                or not isinstance(plan.get("steps"), list) or len(plan["steps"]) != 1
                or not isinstance(plan["steps"][0], dict)
                or not isinstance(plan["steps"][0].get("objective"), str)
                or not plan["steps"][0]["objective"].startswith(objective + "\n\nWorkflow: ")
                or plan.get("dualPreflight") != {"version": "1.0.0", **preflight}
                or not any(item.get("stage") == "plan" and item.get("exit_code") == 0
                           and item.get("stdout_sha256") == hashlib.sha256(plan_raw).hexdigest()
                           for item in ledger.get("process_history", []))
                or not recovered and not any(item.get("stage") == "run-receipt" and item.get("exit_code") == 0
                                         and item.get("stdout_sha256") == hashlib.sha256(receipt_raw).hexdigest()
                                         for item in ledger.get("process_history", []))):
            raise graph.GraphError("GE plan or store receipt lacks retained process provenance")
        if recovered:
            recovery_raw = recovery_path.read_bytes()
            recovery = graph.strict_json(recovery_raw)
            if (len(recovery_raw) > MAX_EVIDENCE
                    or hashlib.sha256(recovery_raw).hexdigest() != ledger.get("reconciliation_sha256")
                    or not isinstance(recovery, dict)
                    or recovery.get("kind") != "GE_STORE_TERMINAL_RECOVERY_V1"
                    or recovery.get("run") != run["id"]
                    or recovery.get("plan") != plan["id"]
                    or recovery.get("receipt_sha256") != ledger["run_receipt_sha256"]
                    or recovery.get("candidate_sha256") != ledger["candidate_sha256"]
                    or recovery.get("workspace_fingerprint_sha256")
                       != ledger["workspace_fingerprint_sha256"]):
                raise graph.GraphError("GE recovered run lacks exact terminal reconciliation proof")
        elif (len(receipts) != 1
              or receipts[0].get("stdout_sha256") != hashlib.sha256(run_raw).hexdigest()):
            raise graph.GraphError("GE managed run lacks its terminal process receipt")
        validate_run_receipt(receipt, run, plan,
                             ledger["brightpath_project_id"],
                             Path(ledger["ge_data_dir"]))
        fingerprint = graph.strict_json(fingerprint_raw)
        validate_workspace_fingerprint(fingerprint, run, _verified_snapshot_hash(receipt, plan))
        if (graph.strict_json(fingerprint_stdout_raw) != fingerprint
                or not any(item.get("stage") == "workspace-fingerprint"
                           and item.get("exit_code") == 0
                           and item.get("stdout_sha256") == hashlib.sha256(fingerprint_stdout_raw).hexdigest()
                           for item in ledger.get("process_history", []))):
            raise graph.GraphError("GE verified workspace fingerprint lacks process provenance")
        if _stored_runs(Path(ledger["ge_data_dir"]), ledger["brightpath_project_id"], plan["id"]) != [receipt]:
            raise graph.GraphError("GE managed run store changed after candidate capture")
        candidate = graph.strict_json(candidate_raw)
        for scope_id, item in applied.items():
            row = scope_rows.get(scope_id)
            if row is None or row["request_sha"] != item["request_sha256"]:
                continue
            scope_request = graph.strict_json(row["request"])
            if (scope_request.get("proposal") == candidate
                    and candidate.get("task") == task
                    and candidate.get("handoff") == request.get("handoff")):
                proof = {"kind": "GRAPH_GE_MANAGED_CANDIDATE_V1", "task": task,
                        "scope": scope_id, "run": run["id"],
                        "source_before_sha256": request["source_sha256"],
                        "consultation_sha256": hashlib.sha256(decision_raw).hexdigest(),
                        "candidate_sha256": hashlib.sha256(candidate_raw).hexdigest(),
                        "laya_call": dual["observations"]["laya"]["callId"],
                        "jev_call": dual["observations"]["jev"]["callId"],
                        "launcher_sha256": ledger["launcher_sha256"],
                        "completion_authority": False}
                if context is not None:
                    proof["launch_review_sha256"] = request["launch_review_sha256"]
                    proof["launch_review_record_sha256"] = request["launch_review_record_sha256"]
                return proof
    raise graph.GraphError("no retained GE candidate matches an applied BrightPath scope")


def _reviewed_outcome(directory, task):
    from scripts.masterpiece import graph_completion
    completion = graph_completion.observe(directory)
    reviewed = [item for item in completion.get("tasks", []) if item.get("id") == task
                and item.get("state") in {"CURRENT_ENGINEERING_COMPLETION", "REVIEW_REJECTED"}]
    if len(reviewed) == 1 and all(reviewed[0].get(key) for key in ("request_sha256", "review_sha256")):
        return {"kind": "BRIGHTPATH_COMPLETION_REVIEW", "state": reviewed[0]["state"],
                "request_sha256": reviewed[0]["request_sha256"],
                "review_sha256": reviewed[0]["review_sha256"],
                "current_source_sha256": graph.digest(completion["binding"])}
    raise graph.GraphError("learning feedback requires current independent BrightPath review evidence")


def _candidate_provenance(directory, ledger, outcome):
    """Join current completion, the applied scope and GE's verified candidate."""
    from scripts.masterpiece import graph_completion
    from scripts.masterpiece import graph_scopes
    request = ledger["request"]
    candidate_raw = _private_file(directory, "graph-ge-candidate.json").read_bytes()
    if (len(candidate_raw) > MAX_EVIDENCE or
            hashlib.sha256(candidate_raw).hexdigest() != ledger.get("candidate_sha256")):
        raise graph.GraphError("retained GE candidate changed before outcome feedback")
    candidate = graph.strict_json(candidate_raw)
    with runtime.connect(directory) as db:
        completion_rows = [row for row in graph_completion.rows(db)
                           if row["task"] == request["task"]]
        if not completion_rows:
            raise graph.GraphError("feedback lacks a retained completion review")
        row = completion_rows[-1]
        scope_rows = {item["id"]: item for item in graph_scopes.rows(db)}
    if (row["request_sha"] != outcome["request_sha256"]
            or row["response_sha"] != outcome["review_sha256"]
            or row["response"] is None):
        raise graph.GraphError("feedback completion review is not the current retained review")
    completed = graph.strict_json(row["request"])
    graph_completion.validate_request(completed)
    graph_completion.validate_response(graph.strict_json(row["response"]), completed,
                                       row["request_sha"], current=True)
    if (completed["task"] != request["task"]
            or completed["handoff"] != request["handoff"]
            or graph.digest(completed["binding"]) != outcome["current_source_sha256"]):
        raise graph.GraphError("feedback completion differs from candidate handoff or source")
    proof = completion_proof(directory, request["task"], completed["scopes"])
    if (proof["run"] != ledger.get("run_id")
            or proof["candidate_sha256"] != ledger["candidate_sha256"]
            or proof["source_before_sha256"] != request["source_sha256"]
            or proof["consultation_sha256"] != ledger.get("consultation_sha256")
            or completed.get("agent_evidence") != proof):
        raise graph.GraphError("completion proof does not match the GE candidate")
    scope_id = proof["scope"]
    matching = [item for item in completed["scopes"] if item.get("id") == scope_id]
    scope = scope_rows.get(scope_id)
    if (len(matching) != 1 or scope is None
            or matching[0].get("request_sha256") != scope["request_sha"]
            or matching[0].get("review_sha256") != scope["response_sha"]
            or matching[0].get("closure_sha256") != scope["closure_sha"]
            or matching[0].get("application") != "MATCHES_PROPOSAL"
            or matching[0].get("purpose") != "IMPLEMENTATION"
            or matching[0].get("reconciliations") != []):
        raise graph.GraphError("completion did not review one exact applied candidate scope")
    scope_request = graph.strict_json(scope["request"])
    if (scope_request.get("proposal") != candidate
            or candidate.get("task") != request["task"]
            or candidate.get("handoff") != request["handoff"]):
        raise graph.GraphError("applied BrightPath scope differs from the GE candidate")
    receipt_raw = _private_file(directory, "graph-ge-run-receipt.json").read_bytes()
    fingerprint_raw = _private_file(directory, "graph-ge-workspace-fingerprint.json").read_bytes()
    if (len(receipt_raw) > MAX_EVIDENCE or len(fingerprint_raw) > MAX_EVIDENCE
            or hashlib.sha256(receipt_raw).hexdigest() != ledger.get("run_receipt_sha256")
            or hashlib.sha256(fingerprint_raw).hexdigest() != ledger.get("workspace_fingerprint_sha256")):
        raise graph.GraphError("GE verified run or fingerprint evidence changed")
    receipt = graph.strict_json(receipt_raw)
    run = receipt.get("run")
    if not isinstance(run, dict) or run.get("id") != proof["run"]:
        raise graph.GraphError("GE run differs from the completed candidate")
    fingerprint = validate_workspace_fingerprint(graph.strict_json(fingerprint_raw), run,
                                                _verified_snapshot_hash(receipt, run["plan"]))
    return {"scope_id": scope_id, "scope_request_sha256": scope["request_sha"],
            "workspace_snapshot_sha256": fingerprint["snapshotHash"],
            "completion_proof_sha256": graph.digest(proof)}


def _feedback_event(directory, ledger, feedback):
    """Read GE's recorded claim without granting BrightPath review authority to GE."""
    matches = _stored_runs(Path(ledger["ge_data_dir"]), ledger["brightpath_project_id"],
                           ledger["plan_id"])
    if (len(matches) != 1 or matches[0]["run"].get("id") != feedback["run_id"]
            or matches[0]["run"].get("status") != "succeeded"):
        raise graph.GraphError("feedback GE run identity changed")
    events = [item for item in matches[0]["events"]
              if item.get("type") == "learning.external-claim-unverified"]
    if len(events) > 1 or events and (events[0].get("data", {}).get("status")
                                     != "UNVERIFIED_EXTERNAL_CLAIM"
                                     or events[0]["data"].get("feedback") != feedback):
        raise graph.GraphError("GE outcome event conflicts with verified BrightPath feedback")
    return events[0] if events else None


def _finish_feedback(directory, ledger, feedback, event):
    if (not isinstance(event, dict) or not isinstance(event.get("id"), str)
            or not event["id"]):
        raise graph.GraphError("GE outcome record lacks an idempotent event")
    ledger.update(state="FEEDBACK_RECORDED", process=None,
                  outcome_event_id=event["id"], outcome_status="UNVERIFIED_EXTERNAL_CLAIM")
    _write(directory, LEDGER, ledger)
    archived = _archive(directory, ledger)
    return {"state": "FEEDBACK_RECORDED", "outcome": feedback["outcome"]["state"],
            "event_id": event["id"], "archive": archived,
            "memory_accepted": False, "routing_promoted": False,
            "completion_authority": False}


def _archive_prefix(ledger):
    """One namespace per dispatch; a ledger without a reviewed launch keeps the per-handoff name."""
    request = ledger["request"]
    identity = request["handoff"]
    if isinstance(request.get("launch_review_request_sha256"), str):
        identity += ":" + request["launch_review_request_sha256"]
    return "graph-ge-archived-" + hashlib.sha256(identity.encode()).hexdigest() + "-"


def _retained_artifact(directory, ledger, name, expected):
    """Find one private artifact before or during its resumable archive move."""
    active = _private_file(directory, name)
    archived = _private_file(directory, _archive_prefix(ledger) + name)
    if active.exists() == archived.exists():
        raise graph.GraphError("GE artifact is missing or duplicated during archive: " + name)
    path = active if active.exists() else archived
    if path == archived and ledger.get("archive_manifest", {}).get(name) != expected:
        raise graph.GraphError("archived GE artifact lacks the retained move manifest")
    raw = path.read_bytes()
    if len(raw) > MAX_EVIDENCE or hashlib.sha256(raw).hexdigest() != expected:
        raise graph.GraphError("retained GE artifact changed during archive: " + name)
    return path, raw


def _archive(directory, ledger):
    prefix = _archive_prefix(ledger)
    names = ["graph-ge-dual-request.json", "graph-ge-dual-result.json", "graph-ge-preflight.json",
             "graph-ge-candidate.json",
             "graph-ge-run-receipt.json", "graph-ge-workspace-fingerprint.json",
             CANCEL_REQUEST,
             "graph-ge-reconciliation.json",
             "graph-ge-feedback.json"]
    brief_sha = ledger.get("request", {}).get("worker_brief_sha256")
    if brief_sha is not None:
        _retained_artifact(directory, ledger, WORKER_BRIEF, brief_sha)
        names.append(WORKER_BRIEF)
    if "launch_review_context" in ledger:
        for name, key in ((LAUNCH_REVIEW_REQUEST, "launch_review_request_sha256"),
                          (LAUNCH_REVIEW, "launch_review_sha256"),
                          (LAUNCH_REVIEW_RECORD, "launch_review_record_sha256")):
            _retained_artifact(directory, ledger, name, ledger["request"][key])
            names.append(name)
    names.extend("graph-ge-" + stage + "." + suffix
                 for stage in ("outcome-summary", "dual-consult", "plan", "run", "run-receipt",
                               "workspace-fingerprint", "outcome-record")
                 for suffix in ("stdout", "stderr"))
    names.extend("graph-ge-recovery-workspace-fingerprint." + suffix
                 for suffix in ("stdout", "stderr"))
    names.extend("graph-ge-recovery-outcome-record." + suffix
                 for suffix in ("stdout", "stderr"))
    manifest = ledger.get("archive_manifest")
    if manifest is None:
        if any(_private_file(directory, prefix + name).exists() for name in names):
            raise graph.GraphError("bridge archive files exist without a retained move manifest")
        manifest = {name: _hash_file(_private_file(directory, name)) for name in names
                    if _private_file(directory, name).exists()}
        ledger["archive_manifest"] = manifest
        _write(directory, LEDGER, ledger)
    if (not isinstance(manifest, dict) or set(manifest) - set(names)
            or any(not isinstance(name, str) or not isinstance(digest, str)
                   or not re.fullmatch(r"[0-9a-f]{64}", digest)
                   for name, digest in manifest.items())):
        raise graph.GraphError("retained GE archive manifest is invalid")
    for name, expected in manifest.items():
        active = _private_file(directory, name)
        archived = _private_file(directory, prefix + name)
        if active.exists() == archived.exists():
            raise graph.GraphError("bridge archive artifact is missing or duplicated: " + name)
        current = active if active.exists() else archived
        if _hash_file(current) != expected:
            raise graph.GraphError("bridge archive artifact changed: " + name)
        if current == active:
            os.replace(active, archived)
    # Move the active fence last. Its manifest resumes every interrupted move.
    if _private_file(directory, prefix + LEDGER).exists():
        raise graph.GraphError("bridge archive ledger identity already exists")
    os.replace(directory / LEDGER, directory / (prefix + LEDGER))
    return str(directory / (prefix + LEDGER))


def feedback(directory, launcher_path, launcher_sha256, dual_launcher_path,
             dual_launcher_sha256, manifest_path, data_dir, ge_root):
    """Retain BrightPath's reviewed outcome, then record a non-authoritative GE claim."""
    if not FEEDBACK_ENABLED:
        raise graph.GraphError("GE feedback awaits exact candidate, scope and completion binding")
    directory = runtime.safe_directory(Path(directory))
    initial = _read(directory, LEDGER)
    if initial.get("state") != "CANDIDATE_REVIEW_REQUIRED":
        return _recover_feedback(directory, initial, launcher_path, launcher_sha256,
                                 dual_launcher_path, dual_launcher_sha256, manifest_path,
                                 data_dir, ge_root)
    with runtime.lease(directory):
        ledger = _read(directory, LEDGER)
        if ledger.get("state") != "CANDIDATE_REVIEW_REQUIRED" or ledger.get("process") is not None:
            raise graph.GraphError("feedback requires a finished candidate and no uncertain GE process")
        engine, _ = _reviewed_engines(directory, launcher_path, launcher_sha256,
                                      dual_launcher_path, dual_launcher_sha256,
                                      data_dir, ge_root, _config(), manifest_path)
        if (engine["identity"] != ledger.get("runtime_identity")
                or str(engine["data_dir"]) != ledger.get("ge_data_dir")
                or engine["config"]["projectId"] != ledger.get("brightpath_project_id")):
            raise graph.GraphError("GE executable or project identity changed before feedback")
        request = ledger["request"]
        outcome = _reviewed_outcome(directory, request["task"])
        provenance = _candidate_provenance(directory, ledger, outcome)
        consultation = _private_file(directory, "graph-ge-dual-result.json")
        consultation_raw = consultation.read_bytes()
        if (len(consultation_raw) > MAX_OUTPUT
                or hashlib.sha256(consultation_raw).hexdigest() != ledger.get("consultation_sha256")):
            raise graph.GraphError("retained dual consultation changed before feedback")
        consulted = require_dual_proceed(graph.strict_json(consultation_raw), request)
        decision_ids = _decision_ids(consulted, request)
        usage = {kind: consulted["observations"][kind]["usage"] for kind in DECISION_KINDS}
        result = {"schema_version": 2 if "decision_export" in request else 1,
                  "task": request["task"],
                  "task_kind": request["task_kind"],
                  "context": {"write_path_count": len(request["paths"]),
                              "acceptance_count": request["acceptance_count"],
                              "source_dirty": request["source_dirty"],
                              "text_only_coverage": request["text_only_coverage"]},
                  "handoff": request["handoff"], "dispatch_id": request["dispatch_id"],
                  "source_before_sha256": request["source_sha256"],
                  "candidate_sha256": ledger["candidate_sha256"], "run_id": ledger["run_id"],
                  "scope_sha256": ledger["scope_sha256"],
                  "workspace_snapshot_sha256": provenance["workspace_snapshot_sha256"],
                  "scope_id": provenance["scope_id"],
                  "scope_request_sha256": provenance["scope_request_sha256"],
                  "completion_proof_sha256": provenance["completion_proof_sha256"],
                  "dual_consultation_sha256": ledger["consultation_sha256"],
                  "outcome": outcome, "decision_ids": decision_ids, "decision_usage": usage,
                  "memory_accepted": False, "routing_promoted": False}
        feedback_sha = _write(directory, "graph-ge-feedback.json", result)
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("feedback controller birth cannot be fenced")
        ledger.update(feedback_sha256=feedback_sha, state="FEEDBACK_INTENT",
                      controller={"pid": os.getpid(), "birth": birth})
        _write(directory, LEDGER, ledger)
    result_line = _invoke(directory, ledger, engine,
                          ["outcome-record", str(directory / "graph-ge-feedback.json"),
                           str(consultation)])
    if (not isinstance(result_line, dict)
            or result_line.get("status") != "UNVERIFIED_EXTERNAL_CLAIM"
            or not isinstance(result_line.get("feedbackCanonicalSha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", result_line["feedbackCanonicalSha256"])
            or result_line.get("routingEligible") is not False
            or result_line.get("promotionEligible") is not False
            or result_line.get("completionAuthority") is not False):
        raise graph.GraphError("GE returned an unrecognized outcome record")
    with runtime.lease(directory, bridge_operation=True):
        if _read(directory, LEDGER) != ledger:
            raise graph.GraphError("feedback checkpoint changed after GE outcome record")
        event = _feedback_event(directory, ledger, result)
        if event is None or event["id"] != result_line.get("eventId"):
            raise graph.GraphError("GE outcome acknowledgement differs from retained event")
        return _finish_feedback(directory, ledger, result, event)


def _recover_feedback(directory, initial, launcher_path, launcher_sha256,
                      dual_launcher_path, dual_launcher_sha256, manifest_path,
                      data_dir, ge_root):
    """Finish a retained claim or retry a proven dead, idempotent GE writer once."""
    if (not initial.get("feedback_sha256")
            or initial.get("state") not in {"FEEDBACK_INTENT", "DISPATCH_INTENT", "RUNNING",
                                         "STAGE_FAILED", "STAGE_COMPLETED", "FEEDBACK_RECORDED"}):
        raise graph.GraphError("no recoverable GE outcome feedback intent")
    engine, _ = _reviewed_engines(directory, launcher_path, launcher_sha256,
                                  dual_launcher_path, dual_launcher_sha256,
                                  data_dir, ge_root, _config(), manifest_path)
    if engine["identity"] != initial.get("runtime_identity"):
        raise graph.GraphError("GE runtime changed before outcome recovery")
    _, raw = _retained_artifact(directory, initial, "graph-ge-feedback.json",
                                initial["feedback_sha256"])
    result = graph.strict_json(raw)
    if (result.get("run_id") != initial.get("run_id")
            or result.get("candidate_sha256") != initial.get("candidate_sha256")
            or result.get("dispatch_id") != initial.get("request", {}).get("dispatch_id")
            or result.get("dual_consultation_sha256") != initial.get("consultation_sha256")):
        raise graph.GraphError("retained feedback no longer matches its GE dispatch")
    consultation, consultation_raw = _retained_artifact(
        directory, initial, "graph-ge-dual-result.json", initial["consultation_sha256"])
    if (len(consultation_raw) > MAX_OUTPUT
            or hashlib.sha256(consultation_raw).hexdigest() != initial["consultation_sha256"]):
        raise graph.GraphError("retained consultation changed before outcome recovery")
    with runtime.lease(directory, bridge_recovery=True):
        ledger = _read(directory, LEDGER)
        if ledger != initial:
            raise graph.GraphError("feedback checkpoint changed during recovery")
        process = ledger.get("process")
        if process is not None:
            pid = process.get("pid")
            arguments = ["outcome-record", str(directory / "graph-ge-feedback.json"),
                         str(directory / "graph-ge-dual-result.json")]
            if (process.get("stage") != "outcome-record"
                    or process.get("argv_sha256") != graph.digest(arguments)
                    or pid is not None and (type(pid) is not int or pid <= 1
                                            or process.get("group") != pid)):
                raise graph.GraphError("outcome process identity is uncertain; retain fence")
            if (pid is not None and (runtime.group_alive(pid)
                    or runtime.process_birth(pid) == process.get("birth"))):
                raise graph.GraphError("GE outcome process remains live; retain fence")
        # _invoke creates these logs before Popen. Without a retained PID,
        # their presence cannot distinguish a pre-spawn crash from a live GE
        # child. Even a committed event cannot prove that its child is terminal.
        if (process is not None and process.get("pid") is None
                and any(_private_file(directory, name).exists() for name in
                        ("graph-ge-outcome-record.stdout", "graph-ge-outcome-record.stderr"))):
            raise graph.GraphError(
                "GE outcome child may be untracked; retain fence for explicit reconciliation")
        event = _feedback_event(directory, ledger, result)
        if event is not None:
            return _finish_feedback(directory, ledger, result, event)
        if ledger.get("state") in {"STAGE_COMPLETED", "FEEDBACK_RECORDED"}:
            raise graph.GraphError("completed GE outcome stage lacks its retained event")
        if any((_private_file(directory, name).exists() for name in
                ("graph-ge-recovery-outcome-record.stdout",
                 "graph-ge-recovery-outcome-record.stderr"))):
            raise graph.GraphError("prior GE outcome recovery requires manual event inspection")
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("outcome recovery controller birth is unavailable")
        ledger.update(state="FEEDBACK_INTENT", process=None,
                      controller={"pid": os.getpid(), "birth": birth})
        _write(directory, LEDGER, ledger)
    response = _invoke(directory, ledger, engine,
                       ["outcome-record", str(directory / "graph-ge-feedback.json"),
                        str(consultation)], recovery=True)
    if (not isinstance(response, dict)
            or response.get("status") != "UNVERIFIED_EXTERNAL_CLAIM"
            or not isinstance(response.get("feedbackCanonicalSha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", response["feedbackCanonicalSha256"])
            or response.get("routingEligible") is not False
            or response.get("promotionEligible") is not False
            or response.get("completionAuthority") is not False):
        raise graph.GraphError("recovered GE outcome record is unrecognized")
    with runtime.lease(directory, bridge_operation=True):
        if _read(directory, LEDGER) != ledger:
            raise graph.GraphError("feedback checkpoint changed during GE recovery")
        event = _feedback_event(directory, ledger, result)
        if event is None or event["id"] != response.get("eventId"):
            raise graph.GraphError("recovered GE outcome differs from retained event")
        return _finish_feedback(directory, ledger, result, event)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("identity", "prepare", "review-record", "launch", "status",
                                            "reconcile", "cancel", "feedback"))
    parser.add_argument("--evidence-dir", type=Path, required=True)
    parser.add_argument("--owner")
    parser.add_argument("--reviewer")
    parser.add_argument("--handoff")
    parser.add_argument("--expected-seq", type=int)
    parser.add_argument("--path", action="append", dest="paths")
    parser.add_argument("--launcher", type=Path)
    parser.add_argument("--launcher-sha256")
    parser.add_argument("--dual-launcher", type=Path)
    parser.add_argument("--dual-launcher-sha256")
    parser.add_argument("--reviewed-manifest", type=Path)
    parser.add_argument("--ge-data-dir", type=Path)
    parser.add_argument("--ge-root", type=Path)
    parser.add_argument("--worker-brief-sha256")
    parser.add_argument("--worker-instruction-file", type=Path)
    parser.add_argument("--launch-review-request-sha256")
    parser.add_argument("--launch-review-sha256")
    parser.add_argument("--launch-review-record-sha256")
    parser.add_argument("--retry", action="store_true")
    args = parser.parse_args(argv)
    try:
        if (args.worker_brief_sha256 is not None and args.command != "launch"
                or args.worker_instruction_file is not None and args.command != "prepare"
                or args.reviewer is not None and args.command != "prepare"
                or args.retry and args.command != "prepare"
                or (args.launch_review_request_sha256 is not None
                    or args.launch_review_sha256 is not None)
                   and args.command not in {"launch", "review-record"}
                or args.launch_review_record_sha256 is not None and args.command != "launch"):
            raise graph.GraphError("launch preparation and review flags apply only to their stage")
        if args.command == "status":
            result = status(args.evidence_dir)
        elif args.command == "review-record":
            if args.launch_review_request_sha256 is None or args.launch_review_sha256 is None:
                raise graph.GraphError("review-record requires exact request and response SHA-256")
            result = record_launch_review(args.evidence_dir,
                                          args.launch_review_request_sha256,
                                          args.launch_review_sha256)
        elif args.command == "cancel" and (result := request_cancel(args.evidence_dir)) is not None:
            pass
        else:
            if (args.launcher is None or args.launcher_sha256 is None
                    or args.dual_launcher is None or args.dual_launcher_sha256 is None
                    or args.ge_data_dir is None or args.ge_root is None
                    or args.command != "identity" and args.reviewed_manifest is None):
                raise graph.GraphError("GE stage requires exact launcher, data and reviewed-manifest identities")
            if args.command == "identity":
                config = _config()
                regular = _engine(args.launcher, args.launcher_sha256,
                                  args.ge_data_dir, args.ge_root, config)
                dual = _engine(args.dual_launcher, args.dual_launcher_sha256,
                               args.ge_data_dir, args.ge_root, config)
                if regular["launcher"] == dual["launcher"] or args.launcher_sha256 == args.dual_launcher_sha256:
                    raise graph.GraphError("GE regular and dual launchers must be distinct")
                result = {"schema_version": 1, "regular_identity": regular["identity"],
                          "dual_identity": dual["identity"],
                          "ge_data_dir": str(args.ge_data_dir.resolve()),
                          "review_state": "UNREVIEWED_INPUT_ONLY"}
            elif args.command == "prepare":
                if args.reviewer is None or args.worker_instruction_file is None:
                    raise graph.GraphError("prepare requires a distinct reviewer and private worker instruction file")
                result = prepare_launch_review(args.evidence_dir, args.owner, args.reviewer,
                                               args.handoff, args.expected_seq, args.paths or [],
                                               args.launcher, args.launcher_sha256,
                                               args.dual_launcher, args.dual_launcher_sha256,
                                               args.reviewed_manifest, args.ge_data_dir,
                                               args.ge_root, args.worker_instruction_file,
                                               retry=args.retry)
            elif args.command in {"reconcile", "cancel"}:
                result = reconcile(args.evidence_dir, args.launcher, args.launcher_sha256,
                                   args.dual_launcher, args.dual_launcher_sha256,
                                   args.reviewed_manifest, args.ge_data_dir, args.ge_root,
                                   cancel=args.command == "cancel")
            elif args.command == "feedback":
                result = feedback(args.evidence_dir, args.launcher,
                                  args.launcher_sha256, args.dual_launcher,
                                  args.dual_launcher_sha256, args.reviewed_manifest,
                                  args.ge_data_dir, args.ge_root)
            else:
                if (args.worker_brief_sha256 is None
                        or args.launch_review_request_sha256 is None
                        or args.launch_review_sha256 is None
                        or args.launch_review_record_sha256 is None):
                    raise graph.GraphError("launch requires the pinned brief and independent review")
                result = launch(args.evidence_dir, args.owner, args.handoff,
                                args.expected_seq, args.paths or [], args.launcher,
                                args.launcher_sha256, args.dual_launcher,
                                args.dual_launcher_sha256, args.reviewed_manifest,
                                args.ge_data_dir, args.ge_root,
                                args.worker_brief_sha256,
                                args.launch_review_request_sha256,
                                args.launch_review_sha256,
                                args.launch_review_record_sha256)
        print(json.dumps(result, sort_keys=True, indent=2))
        return 0
    except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"state": "BRIDGE_REFUSED", "reason": str(error),
                          "implementation_authority": False,
                          "completion_authority": False}, sort_keys=True))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
