"""BrightPath-owned, reservation-bound Graph Engineering candidate transport.

Fresh managed work requires actual primary reservation authority, independent
launch/export review, then exact owner stored-plan approval. Laya/Jev advice is
optional shadow input and this transport never consults either (owner D5).
GE owns only a copied synthetic repository and returns candidate bytes; the
existing reviewed materializer and canonical integration remain separate.
Historical canonical ledgers retain read-only proof/recovery support. Release104
cannot satisfy completion-driven verification, so dispatch remains refused.
"""
from __future__ import annotations

import argparse
import base64
import copy
from contextlib import contextmanager
from contextvars import ContextVar
import fnmatch
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import selectors
import sqlite3
import stat
import subprocess
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request
import uuid
from urllib.parse import urlsplit
from urllib.parse import quote

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller
from scripts.masterpiece import graph_agent_execution as transport
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece import graph_scope_policy as scope_policy
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece.graph_tasks import exact_path, is_capture_task


LEDGER = "graph-ge-bridge.json"
LEDGER_SCHEMA = 2  # Dev-GE ledgers; schema 1 (c905d96, dual-consulted) is never replayed.
CANCEL_REQUEST = "graph-ge-cancel-request.json"
WORKER_BRIEF = "graph-ge-worker-brief.json"
OWNER_APPROVAL = "graph-ge-owner-approval.json"
WORKSPACE_SNAPSHOT = "graph-ge-workspace-snapshot.json"
STEP_MANIFEST = "graph-ge-plan-steps.json"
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
# Worker kinds the bridge can dispatch. API kinds wait for a reviewed key-custody path.
WORKER_KINDS = frozenset({"local", "codex", "claude"})
INSTALLED_WORKER_KINDS = frozenset({"codex", "claude"})
WORKER_CLIENT_MODES = frozenset({"proposal-only", "restricted-read"})
WORKER_EVENT_PROTOCOL = "GE_CLI_MANAGED_RUN_V1"
DEFAULT_LOCAL_ENDPOINT = "http://127.0.0.1:11434/v1"  # GE's default for an unset local endpoint.
LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
PROVIDER_ID = re.compile(r"[a-zA-Z0-9_-]{1,80}")
# Hosts a reviewed policy may allow: the two Anthropic hosts an installed Claude Code
# worker needs for its native login, and the OSV mirror `security-db-update` reads.
POLICY_HOSTS = frozenset({"api.anthropic.com", "claude.ai",
                          "osv-vulnerabilities.storage.googleapis.com"})
# BrightPath's reviewed GE policy: every key below required, nothing else admitted.
POLICY_KEYS = frozenset({"version", "inference", "providers", "network", "allowedHosts",
                         "exportPaths", "excludedPaths", "publication", "maxWorkers",
                         "maxAttempts", "maxContextTokens", "maxOutputTokens", "maxTurns",
                         "timeoutSeconds", "installedWorkerTimeoutSeconds", "maxCostUsd", "decisionMode", "promotedCategories",
                         "requirePlanApproval", "requireInstalledWorkerIdentity"})
CONFIG_KEYS = frozenset({"version", "projectId", "name", "policy", "verification", "tester"})
MAX_EXPORT_PATTERNS = 60
# Exclusions every reviewed export allowlist must carry, whatever else it excludes.
REQUIRED_EXPORT_EXCLUSIONS = frozenset({"!.env*", "!**/*.pem", "!**/*.key", "!**/credentials*",
                                        "!**/secrets*", "!**/.sentryclirc", "!supabase/config.toml"})
REQUIRED_WORKSPACE_EXCLUSIONS = frozenset({".graph/**", ".agents/**"})
WORKER_MODEL = re.compile(r"[a-zA-Z0-9_.:+/-]{1,160}")
WORKER_EFFORT = re.compile(r"[a-zA-Z0-9_-]{1,40}")
MAX_PROBE_OUTPUT = 256 * 1024
MANAGED_DISPATCH_ENABLED = True
# Stage labels the bridge gives GE invocations; each names its own retained log pair.
STAGES = ("plan", "plan-approve", "plan-status-owner-view",
          "plan-status-before-run", "run", "run-receipt")
# The independently checked private manifest pins the GE build, its build-source hash,
# dependencies, node runtime, project policy and the single credential-bound launcher.
# Reviewed merged runtime 5b88af9787f9; the private manifest binds all executable inputs.
# Dispatch also requires the admitted policy, exact owner approval and graph scope.
REVIEWED_MANIFEST_SHA256 = "2cb64681c88054d6bc6b75eeec5ca7216daac9924a4e94739b5c46a375103a78"


def _json_bytes(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False, allow_nan=False).encode()


def _hash_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


MIN_DEP_ENTRIES = 500  # gate-floor: at least a minimal dependency tree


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
    if len(entries) < MIN_DEP_ENTRIES:
        raise graph.GraphError(f"GE installed dependency tree has {len(entries)} entries, floor {MIN_DEP_ENTRIES}")
    return graph.digest(entries)


def _private_file(directory, name):
    path = runtime.checked_file(directory, _transport_name(directory, name))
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
    with _bridge_lease(directory):
        _write(directory, LEDGER, ledger)


def _clean_relative(path):
    return (isinstance(path, str) and path and not path.startswith("/")
            and not any(char in path for char in "\\\0:")
            and all(part not in ("", ".", "..") for part in path.split("/")))


def _export_allowlist(patterns):
    """A closed glob grammar the bridge matches exactly as GE's picomatch does.

    Inclusions: `<dir>/**`. Exclusions: `!<basename glob>` and `!**/<basename glob>` (any
    depth, case-insensitive), `!<exact path>` and `!<dir>/**`. Anything else is refused so
    the bridge never guesses what GE would export.
    """
    if (not isinstance(patterns, list) or not patterns or len(patterns) > MAX_EXPORT_PATTERNS
            or len(set(patterns)) != len(patterns)
            or any(not isinstance(item, str) for item in patterns)):
        raise graph.GraphError("export allowlist must be a bounded unique list of patterns")
    includes, excludes = [], []
    for pattern in patterns:
        if pattern.startswith("!"):
            body = pattern[1:]
            if body.startswith("**/"):
                body = body[3:]
            if not body or body.startswith("!") or body.startswith("/"):
                raise graph.GraphError("export exclusion has no clear meaning: " + pattern)
            if "/" not in body:
                if any(char in body for char in "[]{}\\"):
                    raise graph.GraphError("export exclusion uses an unreviewed glob form: " + pattern)
                excludes.append(("name", body))
            elif body.endswith("/**"):
                base = body[:-3]
                if not _clean_relative(base) or any(char in base for char in "*?[]{}!"):
                    raise graph.GraphError("export exclusion directory is not exact: " + pattern)
                excludes.append(("tree", base))
            elif _clean_relative(body) and not any(char in body for char in "*?[]{}!"):
                excludes.append(("exact", body))
            else:
                raise graph.GraphError("export exclusion uses an unreviewed glob form: " + pattern)
        elif pattern.endswith("/**"):
            base = pattern[:-3]
            if not _clean_relative(base) or any(char in base for char in "*?[]{}!"):
                raise graph.GraphError("export inclusion must be an exact directory tree: " + pattern)
            includes.append(base)
        else:
            raise graph.GraphError("export inclusion must be <dir>/**: " + pattern)
    if not includes:
        raise graph.GraphError("export allowlist includes nothing")
    missing = REQUIRED_EXPORT_EXCLUSIONS - set(patterns)
    if missing:
        raise graph.GraphError("export allowlist lacks required exclusions: " + ", ".join(sorted(missing)))
    return includes, excludes


def _exportable(path, includes, excludes):
    """True when GE would export `path` under the reviewed allowlist."""
    if not _clean_relative(path):
        return False
    nfc = unicodedata.normalize("NFC", path)
    name = nfc.rsplit("/", 1)[-1]
    if not any(nfc.startswith(base + "/") for base in includes):
        return False
    for kind, body in excludes:
        body = unicodedata.normalize("NFC", body)
        if kind == "name" and fnmatch.fnmatchcase(name.casefold(), body.casefold()):
            return False
        if kind == "tree" and nfc.casefold().startswith(body.casefold() + "/"):
            return False
        if kind == "exact" and nfc.casefold() == body.casefold():
            return False
    return True


def _config():
    path = graph.ROOT / ".graph/project.json"
    if path.is_symlink() or not path.is_file():
        raise graph.GraphError("reviewed BrightPath Graph Engineering project config is missing")
    return _checked_config(graph.strict_json(path.read_bytes()))


def _checked_config(config):
    """Fail closed unless the dev-GE policy keeps one reviewed worker, no publication and a closed egress set.

    Exported source and hosts exist only for the owner-authorized installed worker; every
    reviewed task path must itself be exportable, or GE would refuse the worker's patch.
    """
    if not isinstance(config, dict) or not set(config) <= CONFIG_KEYS or "policy" not in config:
        raise graph.GraphError("BrightPath GE project config carries unreviewed keys")
    policy = config["policy"] if isinstance(config["policy"], dict) else {}
    hosts = policy.get("allowedHosts")
    identifier = config.get("projectId")
    providers = policy.get("providers")
    tester = config.get("tester")
    if (not isinstance(identifier, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", identifier)
            or config.get("version") != "1.0.0" or set(policy) - {"verificationTimeoutSeconds"} != POLICY_KEYS
            or "verificationTimeoutSeconds" in policy and policy["verificationTimeoutSeconds"] is not None
            or policy.get("version") != "1.0.0"
            or policy.get("inference") != "allowlisted" or policy.get("network") != "allowlisted"
            or policy.get("publication") != "none" or policy.get("maxWorkers") != 1
            or policy.get("requirePlanApproval") is not True
            or policy.get("requireInstalledWorkerIdentity") is not True
            or policy.get("installedWorkerTimeoutSeconds") is not None
            or type(policy.get("timeoutSeconds")) is not int or policy["timeoutSeconds"] != 3600
            or policy.get("maxCostUsd") is not None
            or policy.get("decisionMode") != "shadow" or policy.get("promotedCategories") != []
            or not isinstance(providers, list) or len(providers) != 1
            or not isinstance(providers[0], str) or not PROVIDER_ID.fullmatch(providers[0])
            or not isinstance(hosts, list) or not hosts
            or not all(isinstance(host, str) for host in hosts)
            or len(set(hosts)) != len(hosts) or not set(hosts) <= POLICY_HOSTS
            or not isinstance(policy.get("excludedPaths"), list)
            or not REQUIRED_WORKSPACE_EXCLUSIONS <= set(policy["excludedPaths"])
            or not isinstance(config.get("verification"), list) or not config["verification"]
            or tester is not None and (
                not isinstance(tester, dict) or set(tester) != {"providerId", "writes"}
                or tester["providerId"] != providers[0]
                or not isinstance(tester["writes"], list) or not tester["writes"]
                or any(not isinstance(item, str) or not item or item.startswith("!")
                       for item in tester["writes"]))):
        raise graph.GraphError("BrightPath GE policy does not enforce local single-writer candidate mode")
    _export_allowlist(policy.get("exportPaths"))
    _checked_catalogue(config["verification"])
    return config


CHECK_ID = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}")


def _checked_catalogue(catalogue):
    """The strict GE descriptor shape; absent optional differs from optional:false."""
    seen = set()
    if not isinstance(catalogue, list) or not catalogue:
        raise graph.GraphError("verification catalogue must be a nonempty list")
    for check in catalogue:
        if (not isinstance(check, dict) or not {"image", "argv"} <= set(check)
                or not set(check) <= {"id", "optional", "image", "argv"}
                or not isinstance(check["image"], str) or not check["image"]
                or not isinstance(check["argv"], list) or not check["argv"]
                or any(not isinstance(arg, str) or not arg for arg in check["argv"])
                or "optional" in check and type(check["optional"]) is not bool
                or "id" in check and (not isinstance(check["id"], str)
                                       or not CHECK_ID.fullmatch(check["id"]) or check["id"] in seen)
                or check.get("optional") is True and "id" not in check):
            raise graph.GraphError("verification catalogue has invalid or duplicate check metadata")
        if "id" in check:
            seen.add(check["id"])
    return catalogue



def _task_project_config(base, variant, projection):
    """Pure finite seed derivation; independent review still authorizes commands."""
    _checked_config(base)
    fields = {'kind', 'tester_writes', 'added_checks', 'check_ids'}
    if (not isinstance(variant, dict) or set(variant) != fields
            or variant['kind'] != 'GE_TASK_PROJECT_VARIANT_V1'
            or not isinstance(base.get('tester'), dict)):
        raise graph.GraphError('closed task project variant and baseline tester required')
    if (not isinstance(variant['tester_writes'], list)
            or any(not isinstance(path, str) for path in variant['tester_writes'])):
        raise graph.GraphError('exact task tester path list required')
    writes = transport.paths(variant['tester_writes'])
    if (not isinstance(projection, dict)
            or not set(writes) <= set(projection.get('write_paths', []))
            or not set(writes) <= set(projection.get('absent', []))):
        raise graph.GraphError('task tester needs exact reviewed absent write paths')
    for path in writes:
        exact_path(path, graph.ROOT, graph.GraphError)
    added = variant['added_checks']
    if not isinstance(added, list) or len(added) > 1000:
        raise graph.GraphError('bounded added task check catalogue required')
    if added:
        _checked_catalogue(added)
    images = {check['image'] for check in base['verification']}
    if any(check.get('optional') is not True or 'id' not in check
           or check['image'] not in images for check in added):
        raise graph.GraphError('task checks must be named optional checks on existing images')
    config = copy.deepcopy(base)
    config['tester']['writes'] = list(writes)
    config['verification'].extend(copy.deepcopy(added))
    catalogue = _checked_catalogue(config['verification'])  # Also refuses collisions.
    ids = variant['check_ids']
    if (not isinstance(ids, list) or not ids or len(ids) > 1000
            or any(not isinstance(item, str) or not CHECK_ID.fullmatch(item) for item in ids)
            or len(ids) != len(set(ids)) or any('id' not in check for check in catalogue)
            or not set(ids) <= {check['id'] for check in catalogue}
            or any(check.get('optional') is not True and check['id'] not in ids for check in catalogue)
            or not any(not identifier.startswith('qual-') for identifier in ids)):
        raise graph.GraphError('task selection must include known mandatory and substantive checks')
    return _checked_config(config)


def _transport_task_project(projection, path, expected, check_ids):
    """Bind one private canonical variant; it cannot choose a task or policy."""
    if path is None and expected is None:
        return None, _config(), check_ids
    if path is None or expected is None:
        raise graph.GraphError('task project file and exact SHA-256 are required together')
    transport.sha(expected)
    raw = _transport_private_bytes(path, expected)
    variant = graph.strict_json(raw)
    if graph.digest(variant) != expected:
        raise graph.GraphError('task project input must use canonical JSON bytes')
    template, _ = transport._regular(graph.ROOT, '.graph/project.json')
    binding = transport.task_project_binding(template, variant, projection)
    config = transport.task_project_config(binding, projection)
    if check_ids is not None and check_ids != variant['check_ids']:
        raise graph.GraphError('CLI check selection differs from retained task variant')
    return binding, config, list(variant['check_ids'])


def _task_project_review_context(context, seed):
    if seed.get('kind') == 'GE_SOURCE_SEED_V1':
        return context
    # Derivation validates the closed V2 seed and complete effective config SHA.
    transport.task_project_seed_config(seed)
    binding = seed['task_project']
    return {**context, 'task_project': {'kind': 'GE_TASK_PROJECT_REVIEW_CONTEXT_V1',
        'binding_sha256': graph.digest(binding),
        'project_template_sha256': binding['project_template_sha256'],
        'effective_config_sha256': seed['controls']['.graph/project.json'],
        'variant': copy.deepcopy(binding['variant']), 'variant_sha256': binding['variant_sha256']}}


def _task_project_current_config(config, seed, derived):
    """Keep current template equality separate from retained historical replay."""
    effective = config
    if seed.get('kind') == 'GE_SOURCE_SEED_V2':
        template, _ = transport._regular(graph.ROOT, '.graph/project.json')
        if hashlib.sha256(template).hexdigest() != seed['task_project']['project_template_sha256']:
            raise graph.GraphError('task project canonical template changed')
        effective = transport.task_project_config(seed['task_project'], seed['projection'])
        if effective['policy'] != config['policy'] or effective['projectId'] != config['projectId']:
            raise graph.GraphError('task project changed invariant policy or project')
        if transport.task_project_seed_config(seed) != derived:
            raise graph.GraphError('derived task project bytes changed')
    return effective


def _task_project_retained_context(seed, subject, context, identity, engine):
    """Replay the versioned effective config before accepting historical run proof."""
    if seed.get('kind') == 'GE_SOURCE_SEED_V2':
        effective = transport.task_project_config(seed['task_project'], seed['projection'])
        derived = transport.task_project_seed_config(seed)
        template = graph.strict_json(base64.b64decode(
            seed['task_project']['project_template_base64'], validate=True))
        if (graph.digest({key: template.get(key) for key in ('projectId', 'policy', 'tester')})
                != identity['brightpath_policy_sha256']
                or context.get('tester') != effective['tester']
                or context.get('project_id') != effective['projectId']
                or context.get('export') != {'patterns': list(effective['policy']['exportPaths']),
                                            'hosts': sorted(effective['policy']['allowedHosts'])}
                or context.get('task_project') != _task_project_review_context({}, seed)['task_project']
                or context['verification'] != _verification_context(effective, engine,
                    seed['task_project']['variant']['check_ids'])
                or subject['config_sha256'] != seed['controls']['.graph/project.json']
                or derived['policy'] != effective['policy']):
            raise graph.GraphError('retained task project differs from exact reviewed config and plan inputs')
    elif 'task_project' in context:
        raise graph.GraphError('legacy transport cannot borrow task project authority')


def _trusted_json_sha256(value, engine, *, canonical=False):
    """GE JSON hashing via reviewed Node; never execute an unverified hash helper.

    canonical=True mirrors release40 installedProviderProfileSha256. The tagged
    catalogue array follows the selector contract in merged runtime 5b88af9787f9.
    """
    _assert_reviewed_engine(engine)
    node = engine["identity"].get("node")
    if not isinstance(node, dict) or not isinstance(node.get("path"), str):
        raise graph.GraphError("GE JSON hashing requires the reviewed Node identity")
    _assert_node_bytes(node["path"], node)
    script = ("const fs=require('node:fs'),crypto=require('node:crypto');"
              "const value=JSON.parse(fs.readFileSync(0).toString('utf8'));"
              "function canonical(v){if(Array.isArray(v))return v.map(canonical);"
              "if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v)"
              ".sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,canonical(v)]));return v;}"
              "process.stdout.write(crypto.createHash('sha256').update(JSON.stringify("
              + ("canonical(value)" if canonical else "value") + ")).digest('hex'));")
    result = subprocess.run([node["path"], "--eval", script], input=_json_bytes(value),
                            env={"PATH": "/usr/bin:/bin"}, capture_output=True, check=False,
                            timeout=30)
    _assert_node_bytes(node["path"], node)
    if result.returncode != 0 or not re.fullmatch(rb"[0-9a-f]{64}", result.stdout):
        raise graph.GraphError("reviewed Node could not hash GE identity inputs")
    return result.stdout.decode("ascii")


def _verification_context(config, engine, check_ids=None):
    catalogue = _checked_catalogue(config["verification"])
    named = any("id" in check or "optional" in check for check in catalogue)
    if not named and check_ids is None:
        # Only retained legacy unnamed plans may omit the GE selection binding.
        return {"catalogue": catalogue, "catalogue_sha256": None,
                "required_check_ids": None, "resolved_checks": catalogue}
    if (not isinstance(check_ids, list) or not check_ids or len(check_ids) > 1000
            or any(not isinstance(item, str) or not CHECK_ID.fullmatch(item) for item in check_ids)
            or len(check_ids) != len(set(check_ids))
            or any("id" not in check for check in catalogue)):
        raise graph.GraphError("named verification needs explicit unique reviewed check IDs")
    known = {check["id"] for check in catalogue}
    required = set(check_ids)
    if not required <= known or any(check.get("optional") is not True and check["id"] not in required
                                     for check in catalogue):
        raise graph.GraphError("verification selection is unknown or omits a mandatory check")
    if not any(not identifier.startswith("qual-") for identifier in check_ids):
        raise graph.GraphError("qualification checks cannot substitute for task-required verification")
    tagged = [["id" in check, check.get("id"), "optional" in check, check.get("optional"),
               check["image"], check["argv"]] for check in catalogue]
    return {"catalogue": catalogue, "catalogue_sha256": _trusted_json_sha256(tagged, engine),
            "required_check_ids": list(check_ids),
            "resolved_checks": [check for check in catalogue if check["id"] in required]}


def _validate_verification_plan(plan, verification):
    _checked_catalogue(plan.get("verification"))
    if not isinstance(verification, dict) or plan.get("verification") != verification["resolved_checks"]:
        raise graph.GraphError("GE plan changed the reviewed verification checks")
    expected = None if verification["catalogue_sha256"] is None else {
        "catalogueSha256": verification["catalogue_sha256"],
        "checkIds": verification["required_check_ids"]}
    if (expected is None and "verificationSelection" in plan
            or expected is not None and plan.get("verificationSelection") != expected):
        raise graph.GraphError("GE plan changed the whole verification catalogue or required check IDs")


def _refuse_unexportable_paths(request, config, worker):
    """A non-local worker receives and patches only exportable files; refuse before any spend."""
    if worker.get("kind") == "local":
        return
    includes, excludes = _export_allowlist(config["policy"]["exportPaths"])
    blocked = [path for path in request["paths"] if not _exportable(path, includes, excludes)]
    if blocked:
        raise graph.GraphError("reviewed task paths are outside the export allowlist: " + ", ".join(blocked))


def _require_tester_scope(request, config, baseline, worker):
    """Tester-first must create predeclared exact new test files, never broad authority."""
    tester = config.get("tester")
    if (not isinstance(tester, dict) or tester.get("providerId") != worker.get("provider")
            or not isinstance(tester.get("writes"), list) or not tester["writes"]):
        raise graph.GraphError("managed launch requires the reviewed worker as a configured tester")
    paths = tester["writes"]
    if any(not isinstance(path, str) for path in paths) or len(paths) != len(set(paths)):
        raise graph.GraphError("tester needs unique exact prospective test paths")
    for path in paths:
        exact_path(path, graph.ROOT, graph.GraphError)
        if path not in request["paths"] or path in baseline["files"]:
            raise graph.GraphError("tester path must be reviewed in this task and absent at baseline")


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
    """Load a private instruction bound to this selected task; it never leaves the launch packet."""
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


def _ge_environment(engine):
    """The fixed environment of every GE call; the dedicated data dir is never optional."""
    data_dir = engine.get("data_dir")
    if not isinstance(data_dir, Path) or not data_dir.is_absolute():
        raise graph.GraphError("GE cannot run without its dedicated GRAPH_ENGINE_DATA_DIR")
    env = {key: os.environ[key] for key in ("HOME", "USER", "LANG", "LC_ALL", "PATH")
           if key in os.environ}
    env.update(GRAPH_ENGINE_DATA_DIR=str(data_dir), NO_COLOR="1", GRAPH_ENGINE_NO_FEEDBACK="1")
    if engine.get("transport_seed") is not None:
        env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL="/dev/null")
    return env


def _probe_installed_workers(engine, provider):
    """GE's read-only `capabilities` probe (no login, no inference), or None if unknown."""
    if not isinstance(provider, str) or not PROVIDER_ID.fullmatch(provider):
        raise graph.GraphError("capability probe requires one exact provider ID")
    _assert_reviewed_engine(engine)
    if hashlib.sha256(engine["launcher"].read_bytes()).hexdigest() != engine["launcher_sha256"]:
        raise graph.GraphError("reviewed GE launcher changed before capability probe")
    env = _ge_environment(engine)
    try:
        completed = subprocess.run([str(engine["launcher"]), "capabilities", provider], cwd=graph.ROOT,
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
        if "installedIdentity" in profile:
            return "IDENTITY_UNSUPPORTED"
        endpoint = profile.get("endpoint") or DEFAULT_LOCAL_ENDPOINT
        if not isinstance(endpoint, str) or len(endpoint) > 512 or not _loopback(endpoint):
            return "ENDPOINT_NOT_LOOPBACK"
        served = _probe_local_models(endpoint)
        if served is None:
            return "ENDPOINT_UNAVAILABLE"
        return "ELIGIBLE" if profile["model"] in served else "MODEL_NOT_SERVED"
    identity = profile.get("installedIdentity")
    if not _valid_installed_identity(identity):
        return "IDENTITY_REQUIRED"
    matches = clients(profile["id"])
    if (not isinstance(matches, list) or len(matches) != 1 or not isinstance(matches[0], dict)
            or matches[0].get("providerId") != profile["id"] or matches[0].get("kind") != kind):
        return "CAPABILITY_UNKNOWN"
    if matches[0].get("installed") is not True or matches[0].get("available") is not True:
        return "CLIENT_UNAVAILABLE"
    if (not isinstance(matches[0].get("version"), str)
            or not re.fullmatch(r"\d+\.\d+\.\d+", matches[0]["version"])
            or matches[0].get("mode") not in WORKER_CLIENT_MODES
            or matches[0].get("authentication") not in {"native-login", "api-key"}):
        return "CAPABILITY_UNKNOWN"
    if (matches[0].get("identity") != identity
            or matches[0].get("executable") != identity["realpath"]):
        return "IDENTITY_MISMATCH"
    return "ELIGIBLE"


def _valid_installed_identity(identity):
    return (isinstance(identity, dict) and set(identity) == {"realpath", "sha256"}
            and isinstance(identity["realpath"], str) and Path(identity["realpath"]).is_absolute()
            and "\0" not in identity["realpath"]
            and isinstance(identity["sha256"], str)
            and re.fullmatch(r"[0-9a-f]{64}", identity["sha256"]) is not None)


def _select_worker(engine, config):
    """First available owner-authorized worker, in the reviewed policy.providers order.

    Only the decision-relevant prefix is evaluated: candidates after the selected
    worker are NOT_EVALUATED, so no client is probed unless it could be chosen.
    """
    data_dir, project_id, policy = engine["data_dir"], config["projectId"], config["policy"]
    if (Path(data_dir) / "projects" / project_id / "decisions.json").exists():
        raise graph.GraphError("a GE decisions profile exists; no consult is permitted before a worker")
    workers = _private_profiles(data_dir, project_id, "providers.json")
    probed = {}

    def clients(provider):
        if provider not in probed:
            probed[provider] = _probe_installed_workers(engine, provider)
        return probed[provider]

    candidates, worker = [], None
    for provider in policy["providers"]:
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
                client = {key: clients(provider)[0][key] for key in (
                    "providerId", "identity", "executable", "version", "mode", "authentication")}
            worker = {"provider": provider, "kind": profile["kind"], "model": profile["model"],
                      "endpoint": profile.get("endpoint"), "effort": profile.get("defaultEffort"),
                      "profile_version_sha256": graph.digest(profile), "client": client,
                      "event_protocol": WORKER_EVENT_PROTOCOL,
                      "installed_identity": profile.get("installedIdentity"),
                      "provider_profile_sha256": (_trusted_json_sha256(profile, engine, canonical=True)
                                                  if client is not None else None)}
    if worker is None:
        raise graph.GraphError("no owner-authorized worker is available: " + (
            ", ".join(item["provider"] + "=" + item["state"] for item in candidates) or "none authorized"))
    return worker, {"rule": "FIRST_ELIGIBLE_IN_POLICY_ORDER", "candidates": candidates,
                    "selected": worker["provider"]}


def _launch_review_context(engine, config, selection=None, *, check_ids=None):
    """Recovery passes the retained selection: it re-binds identities, never re-probes."""
    worker, record = selection if selection is not None else _select_worker(engine, config)
    policy = config["policy"]
    # What may leave this machine, and the gate before any worker runs, are part of what
    # the independent reviewer approves.
    return {"runtime_identity": engine["identity"],
            "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
            "project_id": config["projectId"], "ge_data_dir": str(engine["data_dir"]),
            "worker": worker, "worker_selection": record,
            "tester": config.get("tester"),
            "verification": _verification_context(config, engine, check_ids),
            "consult": None,  # No decision provider is ever called.
            "owner_gate": {"kind": "GRAPH_GE_OWNER_APPROVAL_V2",
                           "requirePlanApproval": True,
                           "binds": "stored planSha256 and approval from read-only plan-status"},
            "export": {"patterns": list(policy["exportPaths"]),
                       "hosts": sorted(policy["allowedHosts"])}}


def _launch_review_request(request, context, reviewer, request_id):
    return {"kind": "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V3", "id": request_id,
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
                           "completion", "git_publication", "release"] + (["decision_consult"] if context.get("consult") is None else [])}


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
    response = _pinned_private_json(directory, prefix + LAUNCH_REVIEW, response_sha256)
    if (not isinstance(response, dict)
            or set(response) != {"kind", "request_id", "request_sha256", "reviewer",
                                 "decision", "boundary", "evidence", "falsifier",
                                 "unresolved_findings"}
            or response.get("kind") != "GRAPH_GE_LAUNCH_REVIEW_V3"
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
    if request_sha is None or response_sha is None or record_sha is None:
        raise graph.GraphError("worker brief dispatch lacks independent launch review")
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
        if (not isinstance(request, dict)
                or request.get("kind") != "GRAPH_GE_LAUNCH_REVIEW_REQUEST_V3"):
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
                          launcher_path, launcher_sha256, manifest_path, data_dir, ge_root,
                          worker_instruction_path, *, retry=False, check_ids=None):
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
        engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root,
                                  config, manifest_path)
        request, _, _, baseline, _ = _selected(directory, owner, handoff_id, seq, allowed_paths)
        _refuse_uncapturable_paths(baseline, config)
        instruction = _instruction_file(worker_instruction_path)
        worker_brief_sha256 = _retain_exact(directory, WORKER_BRIEF,
                                            _worker_brief_value(request, instruction))
        _worker_brief(directory, request, worker_brief_sha256)
        request["worker_brief_sha256"] = worker_brief_sha256
        context = _launch_review_context(engine, config, check_ids=check_ids)
        _refuse_unexportable_paths(request, config, context["worker"])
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
            "worker_brief_sha256": worker_brief_sha256, "reviewer": reviewer,
            "dispatch_authority": False}


def _scope_sha256(request):
    bound = {"taskId": request["task"], "handoffId": request["handoff"],
             "handoffSeq": request["seq"],
             "sourceSha256": request["source_sha256"],
             "workspaceSha256": request["workspace_sha256"],
             "writePaths": sorted(request["paths"]),
             "acceptanceAnchor": request["acceptance"],
             "workerBriefSha256": request["worker_brief_sha256"],
             "launchReviewRequestSha256": request["launch_review_request_sha256"],
             "launchReviewSha256": request["launch_review_sha256"],
             "launchReviewRecordSha256": request["launch_review_record_sha256"]}
    return graph.digest(bound)


def _launcher_pins(launcher):
    """The node runtime and data dir a reviewed launcher hard-codes, read from its bytes."""
    text = launcher.read_bytes().decode("utf-8", "replace")
    node = re.search(r'^NODE = "([^"\n]+)"$', text, re.M)
    data = re.search(r'^GRAPH_ENGINE_DATA_DIR = "([^"\n]+)"$', text, re.M)
    if node is None or data is None:
        raise graph.GraphError("reviewed GE launcher does not pin its node runtime and data dir")
    return Path(node.group(1)), Path(data.group(1))


def _node_file_identity(node_path):
    """Read executable bytes without invoking the file being inspected."""
    node = Path(node_path)
    if not node.is_absolute() or not node.is_file():
        raise graph.GraphError("pinned node runtime is missing")
    real = node.resolve(strict=True)
    return {"path": str(node), "realpath": str(real), "sha256": _hash_file(real)}


def _assert_node_bytes(node_path, expected):
    if (not isinstance(expected, dict)
            or set(expected) != {"path", "realpath", "sha256", "version"}
            or not isinstance(expected.get("version"), str)
            or not re.fullmatch(r"v\d+\.\d+\.\d+", expected["version"])
            or _node_file_identity(node_path) != {key: expected[key] for key in ("path", "realpath", "sha256")}):
        raise graph.GraphError("reviewed Node identity changed before execution")


def _node_identity(node_path, expected=None):
    if expected is None:
        return {**_node_file_identity(node_path), "version": None}
    _assert_node_bytes(node_path, expected)
    result = subprocess.run([str(node_path), "--version"], env={"PATH": "/usr/bin:/bin"},
                            capture_output=True, check=False)
    _assert_node_bytes(node_path, expected)
    version = result.stdout.decode().strip()
    if result.returncode != 0 or version != expected["version"]:
        raise graph.GraphError("pinned node runtime did not report its reviewed version")
    return dict(expected)


def _assert_runtime_executables(launcher, launcher_sha256, reviewed):
    """The reviewed manifest is authoritative before any runtime probe starts."""
    if (not isinstance(reviewed, dict) or reviewed.get("launcher_sha256") != launcher_sha256
            or launcher.is_symlink() or not launcher.is_file()
            or _hash_file(launcher) != reviewed["launcher_sha256"]):
        raise graph.GraphError("GE launcher differs from reviewed manifest")
    node_path, _ = _launcher_pins(launcher)
    _assert_node_bytes(node_path, reviewed.get("node"))


def _runtime_identity(ge_root, launcher, launcher_sha256, reviewed=None):
    root = Path(ge_root)
    if not root.is_absolute() or root.is_symlink() or not root.is_dir():
        raise graph.GraphError("reviewed GE repository root is missing")
    root = root.resolve(strict=True)
    cli = root / "packages/engine/dist/cli.js"
    dist = cli.parent
    if not cli.is_file() or cli.is_symlink() or not dist.is_dir() or dist.is_symlink():
        raise graph.GraphError("GE compiled CLI identity is missing")
    revision = None  # Unreviewed inventory never launches even a version/Git probe.
    if reviewed is not None:
        _assert_runtime_executables(launcher, launcher_sha256, reviewed)
        if reviewed.get("ge_root") != str(root):
            raise graph.GraphError("GE root differs from reviewed manifest")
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
    if len(entries) == 0:
        raise graph.GraphError("GE compiled tree is empty")
    build_source_path = dist / "build-source.json"
    if build_source_path.is_symlink() or not build_source_path.is_file():
        raise graph.GraphError("GE build-source manifest is missing")
    build_source = graph.strict_json(build_source_path.read_bytes())
    if (not isinstance(build_source, dict) or build_source.get("algorithm") != "sha256"
            or not isinstance(build_source.get("hash"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", build_source["hash"])
            or type(build_source.get("files")) is not int or build_source["files"] <= 0):
        raise graph.GraphError("GE build-source manifest is malformed")
    dependencies = {}
    for name in ("package.json", "package-lock.json", "packages/engine/package.json",
                 "packages/contracts/package.json", "create-graph-app/package.json",
                 "node_modules/.package-lock.json"):
        path = root / name
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 2 * 1024 * 1024:
            raise graph.GraphError("GE dependency manifest is missing or unsafe: " + name)
        dependencies[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    node_path, _ = _launcher_pins(launcher)
    config_path = graph.ROOT / ".graph/project.json"
    return {"schema_version": 2, "ge_root": str(root), "ge_revision": revision,
            "ge_build_source": build_source,
            "ge_dist_sha256": graph.digest(entries),
            "ge_cli_sha256": hashlib.sha256(cli.read_bytes()).hexdigest(),
            "ge_dependency_manifests_sha256": graph.digest(dependencies),
            "ge_dependency_tree_sha256": _dependency_tree_identity(root),
            "node": _node_identity(node_path, reviewed["node"] if reviewed is not None else None),
            # Policy and tester only: check registration (`check-add`) is reviewed by the
            # BrightPath scope that commits `.graph/project.json`, not by this pin.
            "brightpath_policy_sha256": graph.digest({key: _checked_config(graph.strict_json(config_path.read_bytes())).get(key)
                                                     for key in ("projectId", "policy", "tester")}),
            "launcher_sha256": launcher_sha256}


def _engine(launcher_path, launcher_sha256, data_dir, ge_root, config, reviewed=None):
    launcher = Path(launcher_path)
    if data_dir is None:
        raise graph.GraphError("GE cannot run without its dedicated GRAPH_ENGINE_DATA_DIR")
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
    _, pinned_data = _launcher_pins(launcher)
    if Path(os.path.realpath(pinned_data)) != data.resolve():
        raise graph.GraphError("reviewed GE launcher pins a different GRAPH_ENGINE_DATA_DIR")
    if (data / "projects" / config["projectId"] / "decisions.json").exists():
        raise graph.GraphError("a GE decisions profile exists; no consult is permitted before a worker")
    identity = _runtime_identity(ge_root, launcher, launcher_sha256, reviewed)
    return {"launcher": launcher, "launcher_sha256": launcher_sha256,
            "data_dir": data, "ge_root": Path(ge_root), "config": config,
            "identity": identity}


def _reviewed_manifest(directory, manifest_path):
    manifest = Path(manifest_path)
    if (not manifest.is_absolute() or manifest.is_symlink() or not manifest.is_file()
            or manifest.parent.resolve() != directory.resolve()):
        raise graph.GraphError("reviewed GE runtime manifest must be retained in evidence directory")
    path = _private_file(directory, manifest.name)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        raw = stream.read(MAX_EVIDENCE + 1)
    manifest_sha = hashlib.sha256(raw).hexdigest()
    if (len(raw) > MAX_EVIDENCE or not isinstance(REVIEWED_MANIFEST_SHA256, str)
            or not re.fullmatch(r"[0-9a-f]{64}", REVIEWED_MANIFEST_SHA256)
            or manifest_sha != REVIEWED_MANIFEST_SHA256):
        raise graph.GraphError("GE private manifest bytes lack a reviewed BrightPath source pin")
    reviewed = graph.strict_json(raw)
    if (not isinstance(reviewed, dict) or set(reviewed) != {"schema_version", "review_state", "identity", "ge_data_dir"}
            or reviewed.get("schema_version") != 2 or reviewed.get("review_state") != "REVIEWED"
            or not isinstance(reviewed.get("identity"), dict)):
        raise graph.GraphError("GE identity differs from reviewed manifest")
    return reviewed, manifest_sha


def _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root, config,
                     manifest_path):
    # Establish authority before _engine can probe Git or the selected Node binary.
    reviewed, manifest_sha = _reviewed_manifest(directory, manifest_path)
    if data_dir is None or reviewed["ge_data_dir"] != str(Path(data_dir).resolve()):
        raise graph.GraphError("GE data directory differs from reviewed manifest")
    engine = _engine(launcher_path, launcher_sha256, data_dir, ge_root, config, reviewed["identity"])
    if engine["identity"] != reviewed["identity"]:
        raise graph.GraphError("GE executable, dependency, policy or launcher pin differs from reviewed manifest")
    engine.update(reviewed_manifest_path=Path(manifest_path), reviewed_manifest_sha256=manifest_sha,
                  reviewed_identity=reviewed["identity"])
    return engine


def _assert_reviewed_engine(engine):
    path = engine["reviewed_manifest_path"]
    reviewed, manifest_sha = _reviewed_manifest(path.parent, path)
    if (manifest_sha != engine["reviewed_manifest_sha256"]
            or reviewed["identity"] != engine["reviewed_identity"]
            or reviewed["ge_data_dir"] != str(engine["data_dir"].resolve())):
        raise graph.GraphError("reviewed GE runtime manifest changed")
    current = _engine(engine["launcher"], engine["launcher_sha256"], engine["data_dir"],
                      engine["ge_root"], engine["config"], reviewed["identity"])["identity"]
    if current != reviewed["identity"]:
        raise graph.GraphError("GE runtime changed after independent review")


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
    learning = (ledger.get('transport_kind') == 'GE_RESERVATION_TRANSPORT_V1'
        and any(item.get('state') in {'INTENT', 'RUNNING'} for item in ledger.get('learning', {}).values()))
    if (not learning and ledger.get("state") not in runtime.BRIDGE_FENCED_STATES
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


def _invoke(directory, ledger, engine, arguments, *, recovery=False, label=None):
    """Intent precedes spawn; a lost acknowledgement remains a recovery fence."""
    if ledger.get("process") is not None:
        raise graph.GraphError("previous GE process requires explicit reconciliation")
    if _cancel_requested(directory, ledger):
        ledger["state"] = "STAGE_CANCELLED"
        _checkpoint(directory, ledger)
        raise graph.GraphError("GE bridge cancellation was requested before stage dispatch")
    env = _ge_environment(engine)  # The dedicated data dir is checked before anything else.
    _assert_reviewed_engine(engine)
    launcher, launcher_sha256 = engine["launcher"], engine["launcher_sha256"]
    stage = label or (arguments[0] if arguments else "unknown")
    dual_stage = engine.get("transport_seed") is not None and stage == "dual-consult" and arguments and arguments[0] == "consult"
    fingerprint_stage = (engine.get("transport_seed") is not None and stage in {"workspace-fingerprint-before", "workspace-fingerprint-after"}
                         and arguments and arguments[0] == "workspace-fingerprint")
    if (not (dual_stage or fingerprint_stage) and (stage not in STAGES or not arguments
            or arguments[0] not in {"plan", "plan-approve", "plan-status", "run", "run-receipt"}
            or arguments[0] == "plan-approve" and "--yes" in arguments)):
        raise graph.GraphError("GE stage is not part of the reviewed launch sequence: " + stage)
    log_stem = "graph-ge-" + ("recovery-" if recovery else "") + stage
    output = _private_file(directory, log_stem + ".stdout")
    errors = _private_file(directory, log_stem + ".stderr")
    # Refuse before the intent checkpoint: foreign logs must not fence a stage that never ran.
    if output.exists() or errors.exists():
        raise graph.GraphError("GE stage logs already exist; reconcile before retry")
    intent = {"stage": stage, "pid": None, "argv_sha256": graph.digest(arguments)}
    if engine.get("transport_seed") is not None:
        with _bridge_lease(directory):
            _transport_current(directory, ledger, engine["transport_seed"], engine["transport_subject"], approval=True)
            # Current lesson disposition and dispatch linearize together. A
            # later revocation holds later stages; it does not rewrite intent.
            ledger.update(state="DISPATCH_INTENT", process=intent)
            _write(directory, LEDGER, ledger)
    else:
        ledger.update(state="DISPATCH_INTENT", process=intent)
        _checkpoint(directory, ledger)
    if hashlib.sha256(launcher.read_bytes()).hexdigest() != launcher_sha256:
        raise graph.GraphError("reviewed GE launcher changed before dispatch")
    command = (_transport_command(engine, arguments, stage) if engine.get("transport_seed") is not None
               else [str(launcher), *arguments])
    if dual_stage:
        env = {"PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "LANG": "C", "LC_ALL": "C", "NO_COLOR": "1"}
    with open(output, "xb", buffering=0) as out, open(errors, "xb", buffering=0) as err:
        os.chmod(output, 0o600)
        os.chmod(errors, 0o600)
        child = subprocess.Popen(command, cwd=Path(engine["transport_seed"]["root"]) if engine.get("transport_seed") else graph.ROOT, env=env, stdin=subprocess.DEVNULL,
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
    if engine.get("transport_seed") is not None:
        _assert_reviewed_engine(engine)
    return graph.strict_json(output.read_bytes())


def _stage_receipts(ledger, stage, recovery=False):
    """Successful process receipts of one stage, in order."""
    return [item for item in ledger.get("process_history", [])
            if item.get("stage") == stage and item.get("exit_code") == 0
            and item.get("cancelled") is not True]


def _stage_stdout(directory, ledger, stage, prefix="", recovery=False):
    """The raw bytes a completed stage wrote, bound to its retained process receipt."""
    path = _private_file(directory, prefix + "graph-ge-" + ("recovery-" if recovery else "") + stage + ".stdout")
    if not path.is_file():
        raise graph.GraphError("GE bridge proof is missing retained evidence: " + stage)
    raw = path.read_bytes()
    receipts = _stage_receipts(ledger, stage)
    if (len(raw) > MAX_OUTPUT or len(receipts) != 1
            or receipts[0].get("stdout_sha256") != hashlib.sha256(raw).hexdigest()):
        raise graph.GraphError("GE stage output lacks its retained process receipt: " + stage)
    return raw


def _implementation_step(request, config, worker, objective):
    tester_paths = set(config.get("tester", {}).get("writes", []))
    paths = [path for path in request["paths"] if path not in tester_paths]
    if not paths:
        raise graph.GraphError("managed launch needs exact implementation paths separate from tester files")
    step = {"id": "implement", "kind": "worker", "objective": objective,
            "dependsOn": [], "providerId": worker["provider"], "writes": paths}
    if worker.get("effort") is not None:
        step["effort"] = worker["effort"]
    return step


def _retained_steps(directory, ledger, request, context, objective, prefix=""):
    expected = [_implementation_step(request, {"tester": context["tester"]}, context["worker"], objective)]
    raw = _private_file(directory, prefix + STEP_MANIFEST).read_bytes()
    if (len(raw) > MAX_EVIDENCE or hashlib.sha256(raw).hexdigest() != ledger.get("steps_sha256")
            or graph.strict_json(raw) != expected):
        raise graph.GraphError("GE step manifest differs from the reviewed exact implementation scope")
    return expected[0]


def validate_plan(plan, config, objective, acceptance, worker, implementation_step, verification=None):
    """The plan GE stored: one reviewed worker, no publication, and the configured tester only."""
    if (not isinstance(plan, dict) or plan.get("projectId") != config["projectId"]
            or plan.get("publication") != "none" or plan.get("objective") != objective
            or plan.get("acceptance") != [acceptance]
            or not isinstance(plan.get("snapshotId"), str) or not plan["snapshotId"]
            or not isinstance(plan.get("policyHash"), str) or not plan["policyHash"]
            or plan.get("cloudAuthored") is not False or plan.get("generators", []) != []
            or not isinstance(plan.get("routing"), dict)
            or plan["routing"].get("decisionIds") != []):
        raise graph.GraphError("GE plan changed project, snapshot, acceptance or publication authority")
    provider = worker.get("provider") if isinstance(worker, dict) else None
    steps = plan.get("steps")
    tester = config.get("tester")
    if not isinstance(steps, list) or not isinstance(provider, str):
        raise graph.GraphError("GE plan expanded the selected single-worker task")
    expected_ids = ["tester", "implement"] if tester else ["implement"]
    if ([step.get("id") if isinstance(step, dict) else None for step in steps] != expected_ids
            or any(step.get("kind") != "worker" or step.get("providerId") != provider
                   or step.get("templateId") is not None for step in steps)):
        raise graph.GraphError("GE plan expanded the selected single-worker task")
    implement = steps[-1]
    if implement != {**implementation_step, "dependsOn": ["tester"] if tester else []}:
        raise graph.GraphError("GE plan expanded the selected single-worker task")
    if tester:
        first = steps[0]
        if (first.get("dependsOn") != [] or first.get("writes") != tester["writes"]
                or not isinstance(first.get("objective"), str)
                or "Acceptance criteria:\n- " + acceptance not in first["objective"]):
            raise graph.GraphError("GE plan tester step differs from the reviewed tester")
    _assert_installed_plan(plan, worker)
    if verification is None:
        if any("id" in check or "optional" in check for check in config["verification"]):
            raise graph.GraphError("named verification needs its independently reviewed selection")
        verification = {"resolved_checks": config["verification"], "catalogue_sha256": None}
    _validate_verification_plan(plan, verification)
    return plan


def _assert_installed_plan(plan, worker):
    if worker.get("kind") == "local":
        expected = []
    elif worker.get("kind") in INSTALLED_WORKER_KINDS:
        identity = worker.get("installed_identity")
        profile_hash = worker.get("provider_profile_sha256")
        if (not _valid_installed_identity(identity) or not isinstance(profile_hash, str)
                or not re.fullmatch(r"[0-9a-f]{64}", profile_hash)):
            raise graph.GraphError("reviewed worker lacks a strict installed identity binding")
        expected = [{"providerId": worker["provider"], "providerProfileSha256": profile_hash,
                     "identity": identity}]
    else:
        raise graph.GraphError("reviewed worker kind cannot supply installed identity evidence")
    if plan.get("installedWorkers") != expected:
        raise graph.GraphError("GE plan changed or omitted its reviewed installed worker binding")


def _assert_worker_identities(receipt, plan, worker, plan_sha256):
    """Every installed completion consumes identity for its step and approved full plan.

    DAG workers do not emit worker.dispatched; serial reservations are reset when present.
    Cache-only steps need no invented dispatch. All retained identity events, including
    historical starts, remain checked; a resumed run cannot launder a different binary.
    """
    _assert_installed_plan(plan, worker)
    identities = [event for event in receipt["events"] if event.get("type") == "worker.identity_used"]
    if worker["kind"] == "local":
        if identities:
            raise graph.GraphError("local worker receipt contains installed identity evidence")
        return
    if not isinstance(plan_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", plan_sha256):
        raise graph.GraphError("installed identity evidence needs the approved full plan SHA")
    expected = {"planSha256": plan_sha256, **plan["installedWorkers"][0],
                "version": worker["client"]["version"]}
    steps = {step["id"] for step in plan["steps"]}
    pending, active_start = {}, False
    for event in receipt["events"]:
        kind, step = event.get("type"), event.get("stepId")
        if kind == "run.started":
            pending.clear()
            active_start = True
        elif kind in {"dag.step.started", "attempt.started", "worker.dispatched"}:
            if step not in steps:
                raise graph.GraphError("installed dispatch names an unreviewed step")
            pending[step] = False
        elif kind == "worker.identity_used":
            if not active_start or step not in steps or event.get("data") != expected:
                raise graph.GraphError("worker.identity_used differs from reviewed identity or full plan")
            pending[step] = True
        elif kind == "worker.completed":
            if step not in steps or pending.get(step) is not True:
                raise graph.GraphError("installed worker completion lacks preceding identity evidence")
            pending.pop(step)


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
            or run.get("commit") not in (None, "")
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
    latest_start = _approval_starts(receipt)[-1][0]
    current = events[latest_start:]
    current_types = [event["type"] for event in current]
    if ("run.succeeded" not in current_types or "run.stopped" in types
            or "acceptance.pending_review" not in current_types
            or "publication.started" not in current_types
            or current_types.index("run.succeeded") < current_types.index("publication.started")):
        raise graph.GraphError("GE store lacks a successful unpublished verification sequence")
    if any(event.get("type", "").startswith("decision.") and event["data"].get("decisionIds")
           for event in events):
        raise graph.GraphError("GE run recorded a decision consult; none is permitted")
    _verified_snapshot_hash(receipt, plan)
    return receipt


def _verified_snapshot_hash(receipt, plan):
    events = receipt.get("events", []) if isinstance(receipt, dict) else []
    latest_start = _approval_starts(receipt)[-1][0]
    publication = [event for event in events if event.get("type") == "publication.started"]
    if len(publication) != 1 or publication[0].get("data", {}).get("mode") != "none":
        raise graph.GraphError("GE run lacks one unpublished verification boundary")
    verified_hash = publication[0]["data"].get("snapshotHash")
    if not isinstance(verified_hash, str) or not re.fullmatch(r"[0-9a-f]{64}", verified_hash):
        raise graph.GraphError("GE publication boundary lacks an exact verified workspace hash")
    boundary_index = events.index(publication[0])
    checks = [event for event in events[latest_start:boundary_index] if event.get("type") == "verification.completed"]
    if not checks:
        raise graph.GraphError("GE publication has no preceding verification receipt")
    last_check_index = events.index(checks[-1])
    if not any(event["type"] == "acceptance.pending_review"
               for event in events[last_check_index + 1:boundary_index]):
        raise graph.GraphError("GE publication lacks acceptance after its latest verification")
    last = checks[-1].get("data", {})
    results = last.get("checks")
    if (last.get("snapshotHash") != verified_hash
            or not isinstance(results, list) or len(results) != len(plan["verification"])
            or not all(isinstance(item, dict) and type(item.get("code")) is int and item["code"] == 0
                       and item.get("image") == check["image"] and item.get("argv") == check["argv"]
                       and ("checkId" not in item or item["checkId"] == check.get("id"))
                       for item, check in zip(results, plan["verification"]))):
        raise graph.GraphError("GE publication hash does not match passing verification inputs")
    return verified_hash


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

    Dev GE names the provider of every step on `dag.step.started`; `attempt.started` and
    `worker.dispatched` are read too when present. A solution-cache replay dispatches no
    worker; its cache key binds the reviewed provider.
    """
    reviewed = plan["steps"][-1]["providerId"]
    used = set()
    for event in receipt["events"]:
        if not isinstance(event, dict):
            continue
        data = event.get("data") or {}
        if event.get("type") in ("dag.step.started", "attempt.started"):
            used.add(str(data.get("providerId")))
        elif event.get("type") == "worker.dispatched":
            used.add(str(data.get("provider")))
    if any(provider != reviewed for provider in used):
        raise WorkerProvenanceRefused(sorted(used))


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


def _workspace_fingerprint(run, candidate_snapshot):
    """BrightPath's own identity of GE's verified worktree; replaces GE's fingerprint command."""
    return {"kind": "GRAPH_GE_WORKSPACE_SNAPSHOT_V1", "runId": run["id"],
            "workspace": run["workspace"], "snapshot_sha256": graph.digest(candidate_snapshot),
            "head": candidate_snapshot["git"]["head"]}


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
    if run.get("baseCommit") not in (None, baseline["git"]["head"]) or candidate["git"]["head"] != baseline["git"]["head"]:
        raise graph.GraphError("GE candidate worktree is not based on the dispatch HEAD")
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
    return proposal, _workspace_fingerprint(run, candidate)


def _bind_review(request, review_shas):
    request_sha, response_sha, record_sha = review_shas
    request["launch_review_request_sha256"] = request_sha
    request["launch_review_sha256"] = response_sha
    request["launch_review_record_sha256"] = record_sha
    return request


def _plan_id(plan):
    plan_id = plan.get("id") if isinstance(plan, dict) else None
    if not isinstance(plan_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", plan_id):
        raise graph.GraphError("GE plan identity is missing")
    return plan_id


def _plan_content_sha256(raw, runtime_identity, *, directory, manifest_name):
    """Hash the whole retained plan with GE's exact JSON.stringify semantics.

    GE store.planSha256 delegates to util.hash(JSON object). The fixed offline
    helper uses the manifest-pinned Node, without loading GE or opening its store.
    Python's JSON serializer is deliberately not used as a JavaScript substitute.
    """
    if (not isinstance(manifest_name, str) or Path(manifest_name).name != manifest_name
            or manifest_name in {"", ".", ".."}):
        raise graph.GraphError("full-plan hashing requires the retained reviewed manifest filename")
    reviewed, _ = _reviewed_manifest(directory, directory / manifest_name)
    if reviewed["identity"] != runtime_identity:
        raise graph.GraphError("full-plan hashing requires the reviewed Node identity")
    node = reviewed["identity"].get("node")
    if not isinstance(node, dict) or not isinstance(node.get("path"), str):
        raise graph.GraphError("full-plan hashing requires the reviewed Node identity")
    _assert_node_bytes(node["path"], node)
    script = ("const fs=require('node:fs'),crypto=require('node:crypto');"
              "const plan=JSON.parse(fs.readFileSync(0).toString('utf8'));"
              "if(!plan||typeof plan!=='object'||Array.isArray(plan))process.exit(2);"
              "process.stdout.write(crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex'));")
    result = subprocess.run([node["path"], "--eval", script], input=raw,
                            env={"PATH": "/usr/bin:/bin"}, capture_output=True, check=False)
    _assert_node_bytes(node["path"], node)
    if result.returncode != 0 or not re.fullmatch(rb"[0-9a-f]{64}", result.stdout):
        raise graph.GraphError("reviewed Node could not hash the complete retained GE plan")
    return result.stdout.decode("ascii")


def _plan_text(directory, ledger, stage, prefix="", planned=None):
    """Retain GE's full plan display; approval identity is its stored planSha256."""
    raw = _stage_stdout(directory, ledger, stage, prefix)
    shown = graph.strict_json(raw)
    plan = planned if planned is not None else _ledger_plan(directory, ledger, prefix)
    plan_raw = _stage_stdout(directory, ledger, "plan", prefix)
    if graph.strict_json(plan_raw) != plan:
        raise graph.GraphError("GE displayed plan differs from retained plan bytes")
    full_plan_sha = _plan_content_sha256(plan_raw, ledger.get("runtime_identity"), directory=directory,
                                        manifest_name=ledger.get("reviewed_manifest_name"))
    step_keys = ("id", "kind", "objective", "dependsOn", "providerId", "effort",
                 "templateId", "generatorId", "inputs", "writes")
    expected_steps = [{key: step.get(key) for key in step_keys} for step in plan["steps"]]
    if (not isinstance(shown, dict) or "approved" in shown
            or shown.get("planId") != plan["id"]
            or not isinstance(shown.get("planSha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", shown["planSha256"])
            or shown["planSha256"] != full_plan_sha
            or any(shown.get(key) != plan.get(key) for key in (
                "objective", "acceptance", "verification", "verificationSelection", "publication", "routing", "spec", "exportSide"))
            or shown.get("generators") != plan.get("generators", [])
            or shown.get("installedWorkers") != plan.get("installedWorkers", [])
            or shown.get("publication") != "none" or shown.get("steps") != expected_steps):
        raise graph.GraphError("GE plan-approve output does not show the complete retained plan")
    return raw, hashlib.sha256(raw).hexdigest()


def _plan_approval_status(directory, ledger, stage, prefix="", owner_record=None):
    """Replay one process-bound read-only status, requiring exact stored approval."""
    status = graph.strict_json(_stage_stdout(directory, ledger, stage, prefix))
    approval = status.get("approval") if isinstance(status, dict) else None
    expected_sha = ledger.get("ge_plan_sha256")
    if (not isinstance(status, dict) or status.get("planId") != ledger.get("plan_id")
            or not isinstance(expected_sha, str) or not re.fullmatch(r"[0-9a-f]{64}", expected_sha)
            or status.get("planSha256") != expected_sha
            or status.get("approved") is not True or status.get("approvalMatchesPlan") is not True
            or not isinstance(approval, dict) or approval.get("planId") != ledger["plan_id"]
            or approval.get("planSha256") != expected_sha
            or not isinstance(approval.get("approvedAt"), str) or not approval["approvedAt"]
            or approval.get("approvedVia") not in ("terminal", "non-interactive", None)):
        raise graph.GraphError("GE plan-status lacks a matching stored owner approval; owner must approve the exact plan")
    if owner_record is not None and approval != owner_record.get("ge_approval"):
        raise graph.GraphError("GE stored approval changed since the owner record")
    return approval


def _approval_starts(receipt):
    """Pair ordered actual starts with fresh approval consumption, never timestamp order."""
    events = receipt.get("events") if isinstance(receipt, dict) else None
    run = receipt.get("run") if isinstance(receipt, dict) else None
    if (not isinstance(run, dict) or not isinstance(run.get("id"), str) or not run["id"]
            or not isinstance(run.get("plan"), dict)
            or not isinstance(run["plan"].get("projectId"), str) or not run["plan"]["projectId"]
            or not isinstance(events, list) or not events or len(events) > 10000):
        raise graph.GraphError("GE run has malformed plan.approval_used history")
    starts, seen, pending, recovery = [], set(), None, None
    for index, event in enumerate(events):
        if (not isinstance(event, dict) or not isinstance(event.get("id"), str) or not event["id"]
                or event["id"] in seen or event.get("runId") != run.get("id")
                or event.get("projectId") != run["plan"].get("projectId")
                or not isinstance(event.get("type"), str) or not isinstance(event.get("data"), dict)):
            raise graph.GraphError("GE run has malformed plan.approval_used event provenance")
        seen.add(event["id"])
        kind, data = event["type"], event["data"]
        if kind == "recovery.acknowledged":
            # A recovery can supersede authorization whose process died before run.started.
            pending, recovery = None, index
        elif kind == "plan.approval_used":
            if (set(event) != {"version", "id", "runId", "projectId", "at", "type", "data"}
                    or event["version"] != "1.0.0" or not isinstance(event["at"], str) or not event["at"]
                    or set(data) != {"planSha256", "approvedAt", "approvedVia"}
                    or not isinstance(data["planSha256"], str)
                    or not re.fullmatch(r"[0-9a-f]{64}", data["planSha256"])
                    or not isinstance(data["approvedAt"], str) or not data["approvedAt"]
                    or data["approvedVia"] not in ("terminal", "non-interactive", None)):
                raise graph.GraphError("GE run has malformed plan.approval_used evidence")
            pending = (index, data)
        elif kind == "run.started":
            resuming = data.get("resuming")
            if (type(resuming) is not bool or pending is None
                    or resuming and (recovery is None or pending[0] <= recovery)
                    or not resuming and (starts or recovery is not None)):
                raise graph.GraphError("GE run lacks fresh plan.approval_used evidence for its start")
            starts.append((index, pending[1]))
            pending, recovery = None, None
    if not starts or pending is not None or recovery is not None:
        raise graph.GraphError("GE run has incomplete plan.approval_used/start history")
    return starts


def _assert_approval_used(receipt, owner_record):
    """Historical starts keep their evidence; the latest binds the retained owner approval."""
    starts = _approval_starts(receipt)
    approval = owner_record.get("ge_approval") if isinstance(owner_record, dict) else None
    if (not isinstance(approval, dict)
            or not isinstance(approval.get("planSha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", approval["planSha256"])
            or not isinstance(approval.get("approvedAt"), str) or not approval["approvedAt"]
            or approval.get("approvedVia") not in ("terminal", "non-interactive", None)):
        raise graph.GraphError("GE run has malformed plan.approval_used evidence")
    used = [event["data"] for event in receipt["events"] if event["type"] == "plan.approval_used"]
    expected = {key: approval.get(key) for key in ("planSha256", "approvedAt", "approvedVia")}
    if (any(item["planSha256"] != expected["planSha256"] for item in used)
            or starts[-1][1] != expected):
        raise graph.GraphError("GE run lacks the exact owner plan.approval_used evidence")



def _ledger_plan(directory, ledger, prefix=""):
    plan = graph.strict_json(_stage_stdout(directory, ledger, "plan", prefix))
    if not isinstance(plan, dict) or _plan_id(plan) != ledger.get("plan_id"):
        raise graph.GraphError("GE retained plan differs from the ledger")
    return plan


def launch(directory, owner, handoff_id, seq, allowed_paths, launcher_path, launcher_sha256,
           manifest_path, data_dir, ge_root, worker_brief_sha256=None,
           launch_review_request_sha256=None, launch_review_sha256=None,
           launch_review_record_sha256=None, *, check_ids=None):
    """Plan with GE and capture the plan text the owner must approve; never run a worker here."""
    _require_reservation_route()
    if not MANAGED_DISPATCH_ENABLED:
        raise graph.GraphError("GE dispatch awaits durable recovery and store provenance replay")
    directory = runtime.safe_directory(Path(directory))
    review_shas = (launch_review_request_sha256, launch_review_sha256, launch_review_record_sha256)
    with runtime.lease(directory, bridge_operation=True):
        if _private_file(directory, LEDGER).exists():
            raise graph.GraphError("existing bridge record requires inspection, not another dispatch")
        if _private_file(directory, OWNER_APPROVAL).exists():
            raise graph.GraphError("an owner approval record exists without its dispatch; reconcile first")
        config = _config()
        engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root,
                                  config, manifest_path)
        request, value, binding, baseline, record = _selected(directory, owner, handoff_id, seq, allowed_paths)
        _refuse_uncapturable_paths(baseline, config)
        instruction = _worker_brief(directory, request, worker_brief_sha256)
        request["worker_brief_sha256"] = worker_brief_sha256
        context = _launch_review_context(engine, config, check_ids=check_ids)
        _refuse_unexportable_paths(request, config, context["worker"])
        _require_tester_scope(request, config, baseline, context["worker"])
        _validate_launch_review(directory, request, context, launch_review_request_sha256,
                                launch_review_sha256, record_sha256=launch_review_record_sha256)
        _bind_review(request, review_shas)
        objective = _worker_objective(request, instruction)
        step = _implementation_step(request, config, context["worker"], objective)
        steps_sha256 = _retain_exact(directory, STEP_MANIFEST, [step])
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("bridge controller birth could not be fenced")
        ledger = {"schema_version": LEDGER_SCHEMA, "state": "PREPARED", "request": request,
                  "controller": {"pid": os.getpid(), "birth": birth},
                  "process": None, "plan_id": None, "plan_text_sha256": None, "ge_plan_sha256": None,
                  "owner_approval_sha256": None, "run_id": None, "candidate_sha256": None,
                  "workspace_snapshot_sha256": None,
                  "launcher_sha256": launcher_sha256, "runtime_identity": engine["identity"],
                  "reviewed_manifest_sha256": engine["reviewed_manifest_sha256"],
                  "reviewed_manifest_name": engine["reviewed_manifest_path"].name,
                  "launch_review_context": context,
                  "scope_sha256": _scope_sha256(request),
                  "brightpath_project_id": config["projectId"],
                  "ge_data_dir": str(engine["data_dir"]),
                  "process_history": [], "steps_sha256": steps_sha256}
        _write(directory, LEDGER, ledger)
    objective = _worker_objective(request, instruction)
    plan = _invoke(directory, ledger, engine,
                   ["plan", objective, "--accept", request["acceptance"],
                    "--provider", context["worker"]["provider"],
                    "--steps", str(_private_file(directory, STEP_MANIFEST))]
                   + [arg for identifier in context["verification"]["required_check_ids"] or []
                      for arg in ("--check", identifier)])
    retained_step = _retained_steps(directory, ledger, request, context, objective)
    validate_plan(plan, config, objective, request["acceptance"], context["worker"], retained_step, context["verification"])
    ledger["plan_id"] = _plan_id(plan)
    _checkpoint(directory, ledger)
    # Retain display bytes and independently bind the whole plan using GE-compatible hashing.
    _invoke(directory, ledger, engine, ["plan-approve", ledger["plan_id"]], label="plan-approve")
    shown, ledger["plan_text_sha256"] = _plan_text(directory, ledger, "plan-approve", planned=plan)
    ledger["ge_plan_sha256"] = graph.strict_json(shown)["planSha256"]
    ledger["state"] = "PLANNED"
    _checkpoint(directory, ledger)
    return {"state": "OWNER_APPROVAL_REQUIRED", "task": request["task"],
            "plan": ledger["plan_id"], "plan_text_sha256": ledger["plan_text_sha256"],
            "ge_plan_sha256": ledger["ge_plan_sha256"],
            "next": ("owner reviews plan-approve output and runs plan-approve " + ledger["plan_id"]
                     + " --yes --expect " + ledger["ge_plan_sha256"]
                     + " using the reviewed launcher; then bridge owner-approve records it, then run"),
            "implementation_authority": False, "completion_authority": False}


def _take_over_controller(directory, expected_state):
    """Adopt a fenced ledger whose launching controller has exited (recovery lease)."""
    with runtime.lease(directory, bridge_recovery=True):
        ledger = _read(directory, LEDGER)
        if (ledger.get("schema_version") != LEDGER_SCHEMA or ledger.get("state") != expected_state
                or ledger.get("process") is not None):
            raise graph.GraphError("GE bridge ledger is not awaiting this stage")
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError("bridge controller birth could not be fenced")
        ledger["controller"] = {"pid": os.getpid(), "birth": birth}
        _write(directory, LEDGER, ledger)
    return ledger


def owner_approve(directory, owner, launcher_path, launcher_sha256, manifest_path, data_dir, ge_root):
    """Record an existing GE approval after owner confirmation; never create one.

    GE's read-only plan-status binds stored content and approval. The owner runs
    plan-approve --yes --expect separately; this phase observes it without another
    human checkpoint. approvedVia is provenance, not human identity authentication.
    """
    directory = runtime.safe_directory(Path(directory))
    handoffs.owner_name(owner)
    ledger = _take_over_controller(directory, "PLANNED")
    if ledger.get("owner_approval_sha256") is not None or _private_file(directory, OWNER_APPROVAL).exists():
        raise graph.GraphError("owner approval is already recorded for this plan")
    if ledger["request"].get("owner") != owner:
        raise graph.GraphError("owner approval must come from the handoff owner")
    config = _config()
    engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root,
                              config, manifest_path)
    _ge_environment(engine)
    if (engine["identity"] != ledger.get("runtime_identity")
            or str(engine["data_dir"]) != ledger.get("ge_data_dir")
            or config["projectId"] != ledger.get("brightpath_project_id")):
        raise graph.GraphError("GE identities differ from the retained dispatch")
    plan = _ledger_plan(directory, ledger)
    shown, shown_sha = _plan_text(directory, ledger, "plan-approve", planned=plan)
    if shown_sha != ledger.get("plan_text_sha256"):
        raise graph.GraphError("GE captured plan display changed")
    _invoke(directory, ledger, engine, ["plan-status", ledger["plan_id"]], label="plan-status-owner-view")
    approved = _plan_approval_status(directory, ledger, "plan-status-owner-view")
    record = {"kind": "GRAPH_GE_OWNER_APPROVAL_V2", "owner": owner,
              "task": ledger["request"]["task"], "dispatch_id": ledger["request"]["dispatch_id"],
              "plan_id": ledger["plan_id"], "plan_text_sha256": shown_sha,
              "scope_sha256": ledger["scope_sha256"],
              "ge_plan_sha256": approved["planSha256"], "ge_approval": approved,
              "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "forgeable_by_a_shell": True, "completion_authority": False}
    ledger["owner_approval_sha256"] = _write(directory, OWNER_APPROVAL, record)
    ledger["state"] = "PLANNED"
    _checkpoint(directory, ledger)
    return {"state": "OWNER_APPROVED", "plan": ledger["plan_id"],
            "plan_text_sha256": shown_sha, "owner_approval_sha256": ledger["owner_approval_sha256"],
            "implementation_authority": False, "completion_authority": False}


def _owner_record(directory, ledger, prefix=""):
    path = _private_file(directory, prefix + OWNER_APPROVAL)
    if not path.is_file():
        raise graph.GraphError("run refused: no owner approval record for this plan")
    raw = path.read_bytes()
    record = graph.strict_json(raw)
    if (len(raw) > MAX_EVIDENCE
            or hashlib.sha256(raw).hexdigest() != ledger.get("owner_approval_sha256")
            or not isinstance(record, dict) or record.get("kind") != "GRAPH_GE_OWNER_APPROVAL_V2"
            or record.get("owner") != ledger["request"].get("owner")
            or record.get("plan_id") != ledger.get("plan_id")
            or record.get("dispatch_id") != ledger["request"].get("dispatch_id")
            or record.get("scope_sha256") != ledger.get("scope_sha256")
            or record.get("plan_text_sha256") != ledger.get("plan_text_sha256")
            or not isinstance(record.get("ge_plan_sha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", record["ge_plan_sha256"])
            or record["ge_plan_sha256"] != ledger.get("ge_plan_sha256")
            or not isinstance(record.get("ge_approval"), dict)
            or record["ge_approval"].get("planSha256") != record["ge_plan_sha256"]
            or record["ge_approval"].get("planId") != record["plan_id"]
            or record.get("completion_authority") is not False):
        raise graph.GraphError("run refused: owner approval record does not bind this plan")
    return record


def run(directory, launcher_path, launcher_sha256, manifest_path, data_dir, ge_root):
    """Run the owner-approved plan, read GE's receipt, and retain only an unapplied proposal."""
    _require_reservation_route()
    if not MANAGED_DISPATCH_ENABLED:
        raise graph.GraphError("GE dispatch awaits durable recovery and store provenance replay")
    directory = runtime.safe_directory(Path(directory))
    ledger = _take_over_controller(directory, "PLANNED")
    if ledger.get("run_id") is not None or ledger.get("run_id_candidate") is not None:
        raise graph.GraphError("a GE run was already started for this plan; reconcile")
    config = _config()
    engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root,
                              config, manifest_path)
    _ge_environment(engine)
    if (engine["identity"] != ledger.get("runtime_identity")
            or str(engine["data_dir"]) != ledger.get("ge_data_dir")
            or config["projectId"] != ledger.get("brightpath_project_id")):
        raise graph.GraphError("GE identities differ from the retained dispatch")
    request = ledger["request"]
    retained = ledger["launch_review_context"]
    context = _launch_review_context(
        engine, config, check_ids=retained["verification"]["required_check_ids"])
    if context != retained:
        raise graph.GraphError("worker availability or export policy changed before GE worker dispatch")
    review_shas = (request["launch_review_request_sha256"], request["launch_review_sha256"],
                   request["launch_review_record_sha256"])
    with runtime.bridge_authority("operation"):  # This controller's own fenced ledger.
        renewed, value, binding, baseline, record = _selected(
            directory, request["owner"], request["handoff"], request["seq"], request["paths"])
    _require_tester_scope(renewed, config, baseline, context["worker"])
    instruction = _worker_brief(directory, renewed, request["worker_brief_sha256"])
    renewed["worker_brief_sha256"] = request["worker_brief_sha256"]
    _validate_launch_review(directory, renewed, context, *review_shas[:2], record_sha256=review_shas[2])
    _bind_review(renewed, review_shas)
    if renewed != request or _scope_sha256(renewed) != ledger["scope_sha256"]:
        raise graph.GraphError("graph selection or source changed before GE worker dispatch")
    plan = _ledger_plan(directory, ledger)
    objective = _worker_objective(request, instruction)
    step = _retained_steps(directory, ledger, request, context, objective)
    validate_plan(plan, config, objective, request["acceptance"], context["worker"], step, context["verification"])
    approval = _owner_record(directory, ledger)
    _invoke(directory, ledger, engine, ["plan-status", ledger["plan_id"]], label="plan-status-before-run")
    _plan_approval_status(directory, ledger, "plan-status-before-run", owner_record=approval)
    run_record = _invoke(directory, ledger, engine, ["run", ledger["plan_id"]])
    ledger["run_id"] = run_record.get("id") if isinstance(run_record, dict) else None
    receipt = _invoke(directory, ledger, engine, ["run-receipt", ledger["run_id"]])
    _assert_approval_used(receipt, approval)
    validate_run_receipt(receipt, run_record, plan, config["projectId"], engine["data_dir"])
    ledger["run_receipt_sha256"] = _write(directory, "graph-ge-run-receipt.json", receipt)
    _assert_reviewed_worker(receipt, plan)
    _assert_worker_identities(receipt, plan, context["worker"], approval["ge_plan_sha256"])
    proposal, fingerprint = _candidate(request, value, binding, baseline, record, run_record, plan,
                                       engine["data_dir"], config["projectId"])
    if (_candidate(request, value, binding, baseline, record, run_record, plan,
                   engine["data_dir"], config["projectId"]) != (proposal, fingerprint)):
        raise graph.GraphError("GE candidate bytes changed across verified workspace capture")
    ledger["workspace_snapshot_sha256"] = _write(directory, WORKSPACE_SNAPSHOT, fingerprint)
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
    owner_gate = (None if record.get("plan_id") is None
                  else "RECORDED" if record.get("owner_approval_sha256") else "REQUIRED")
    return {"state": record.get("state"), "task": record.get("request", {}).get("task"),
            "plan": record.get("plan_id"), "owner_approval": owner_gate,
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
        _approval_starts(receipt)  # The normal caller also binds these approvals to its retained plan.
        if (expected_head is None or expected.is_symlink() or not expected.is_dir()
                or any(item.get("type") not in {"plan.approval_used", "run.started", "run.stopped"} for item in events)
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


def reconcile(directory, launcher_path, launcher_sha256, manifest_path, data_dir, ge_root, *, cancel=False):
    """Recover only provable terminal outcomes; never retry an uncertain stage."""
    directory = runtime.safe_directory(Path(directory))
    with runtime.lease(directory, bridge_recovery=True):
        ledger = _read(directory, LEDGER)
        if ledger.get("schema_version") != LEDGER_SCHEMA:
            raise graph.GraphError("GE bridge ledger predates the dev-GE contract; archive it by hand")
        if ledger.get("state") == "CANDIDATE_REVIEW_REQUIRED":
            raise graph.GraphError("GE candidate is already retained for BrightPath scope review")
        if ledger.get("state") not in runtime.BRIDGE_FENCED_STATES:
            raise graph.GraphError("GE bridge has no recoverable active fence")
        process = ledger.get("process")
        if process:
            if process.get("pid") is None:
                stage = process.get("stage")
                if stage not in STAGES:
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
    engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root,
                              config, manifest_path)
    if (engine["identity"] != ledger.get("runtime_identity")
            or str(engine["data_dir"]) != ledger.get("ge_data_dir")
            or config["projectId"] != ledger.get("brightpath_project_id")):
        raise graph.GraphError("GE recovery identities differ from retained dispatch")
    request = ledger.get("request", {})
    retained = ledger["launch_review_context"]
    context = _launch_review_context(
        engine, config, selection=(retained.get("worker"), retained.get("worker_selection")),
        check_ids=retained["verification"]["required_check_ids"])
    if context != retained:
        raise graph.GraphError("GE launch review profile changed during recovery")
    _replay_launch_review(directory, request, context)
    plan_id = ledger.get("plan_id")
    matches = _stored_runs(engine["data_dir"], config["projectId"], plan_id)
    if len(matches) > 1:
        raise graph.GraphError("multiple GE runs match retained plan; manual reconciliation required")
    if not matches:
        candidate_id = ledger.get("run_id_candidate")
        if (not cancel and ledger.get("state") == "PLANNED" and plan_id is not None
                and candidate_id is None):
            raise graph.GraphError("GE dispatch is parked at the owner gate; owner-approve/run continue it, "
                                   "cancel abandons it")
        if candidate_id:
            workspace_path = engine["data_dir"] / "projects" / config["projectId"] / "workspaces" / candidate_id
            if workspace_path.exists() or workspace_path.is_symlink():
                raise graph.GraphError("GE candidate workspace exists without a run receipt")
        finding = {"kind": "GE_BRIDGE_ABORTED_WITHOUT_MANAGED_RUN_V1",
                   "task": request.get("task"), "dispatch_id": request.get("dispatch_id"),
                   "plan_id": plan_id, "run_id_candidate": candidate_id,
                   "owner_approval_recorded": ledger.get("owner_approval_sha256") is not None,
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
    run_record = receipt["run"]
    if cancel and run_record.get("status") not in {"failed", "cancelled"}:
        raise graph.GraphError("managed run is not terminal failed/cancelled; preserve cancellation fence")
    if (ledger.get("run_id_candidate") not in (None, run_record.get("id"))
            or run_record.get("plan", {}).get("id") != plan_id):
        raise graph.GraphError("GE store run does not match retained dispatch")
    with runtime.bridge_authority("recovery"):  # The dead controller's fenced ledger.
        frozen, value, binding, baseline, record = _selected(
            directory, request["owner"], request["handoff"], request["seq"], request["paths"])
    instruction = _worker_brief(directory, frozen, request["worker_brief_sha256"])
    frozen["worker_brief_sha256"] = request["worker_brief_sha256"]
    _bind_review(frozen, (request["launch_review_request_sha256"], request["launch_review_sha256"],
                          request["launch_review_record_sha256"]))
    _replay_launch_review(directory, frozen, ledger["launch_review_context"])
    if frozen != request:
        raise graph.GraphError("BrightPath task or source changed during GE recovery")
    objective = _worker_objective(request, instruction)
    step = _retained_steps(directory, ledger, request, retained, objective)
    plan = validate_plan(run_record["plan"], config, objective, request["acceptance"],
                         retained["worker"], step, retained["verification"])
    if plan["id"] != plan_id or _ledger_plan(directory, ledger) != plan:
        raise graph.GraphError("GE recovered plan identity changed")
    # A run exists, so the gate must have been passed: replay the owner record now.
    approval = _owner_record(directory, ledger)
    _plan_approval_status(directory, ledger, "plan-status-before-run", owner_record=approval)
    _assert_approval_used(receipt, approval)
    if run_record.get("status") in {"failed", "cancelled"}:
        if ledger.get("candidate_sha256") or _private_file(directory, "graph-ge-candidate.json").exists():
            raise graph.GraphError("GE terminal failure has a candidate requiring independent review")
        disposition = _terminal_failure_disposition(
            receipt, run_record, plan, engine["data_dir"], config["projectId"],
            expected_head=baseline["git"]["head"])
        disposition.update(task=request["task"], dispatch_id=request["dispatch_id"],
                           source_sha256=request["source_sha256"],
                           scope_sha256=ledger["scope_sha256"])
        with runtime.lease(directory, bridge_recovery=True):
            if (_read(directory, LEDGER) != ledger
                    or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]
                    or graph.digest(workspace.snapshot(graph.ROOT)) != request["workspace_sha256"]):
                raise graph.GraphError("GE terminal disposition inputs changed")
            ledger["run_id"] = run_record["id"]
            ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
            ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json", disposition)
            ledger.update(state="TERMINAL_FAILURE_DISPOSED", process=None)
            _write(directory, LEDGER, ledger)
            archived = _archive(directory, ledger)
        return {"state": "TERMINAL_FAILURE_DISPOSED", "run": run_record["id"],
                "archive": archived, "automatic_retry": False,
                "implementation_authority": False, "completion_authority": False}
    if run_record.get("status") != "succeeded":
        raise graph.GraphError("GE run is not safely terminal; preserve recovery fence")
    if _private_file(directory, CANCEL_REQUEST).exists():
        raise graph.GraphError("GE succeeded after cancellation request; retain fence for disposition review")
    validate_run_receipt(receipt, run_record, plan, config["projectId"], engine["data_dir"])
    # Transfer only a dead controller's fence to this recovery process; capture is read-only.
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
        _assert_worker_identities(receipt, plan, retained["worker"], approval["ge_plan_sha256"])
        proposal, fingerprint = _candidate(request, value, binding, baseline, record, run_record, plan,
                                           engine["data_dir"], config["projectId"])
    except CandidateRefused as refused:
        disposition = {"kind": "GE_RUN_WITHOUT_ADMISSIBLE_CANDIDATE_V1", "run": run_record["id"],
                       "plan": plan["id"], "store_receipt_sha256": graph.digest(receipt),
                       "refusal": str(refused),
                       "changed_paths": refused.changed,
                       "undeclared_paths": sorted(set(refused.changed) - set(request["paths"])),
                       "workspace": run_record["workspace"], "workspace_retained": True,
                       "brightpath_scope_imported": False, "automatic_retry": False,
                       "task": request["task"], "dispatch_id": request["dispatch_id"],
                       "source_sha256": request["source_sha256"],
                       "scope_sha256": ledger["scope_sha256"]}
        with runtime.lease(directory, bridge_operation=True):  # This process now holds the fence.
            if (_read(directory, LEDGER) != ledger
                    or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]):
                raise graph.GraphError("GE candidate disposition inputs changed")
            ledger["run_id"] = run_record["id"]
            ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
            ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json", disposition)
            ledger.update(state="CANDIDATE_REFUSED_DISPOSED", process=None)
            _write(directory, LEDGER, ledger)
            archived = _archive(directory, ledger)
        return {"state": "CANDIDATE_REFUSED_DISPOSED", "run": run_record["id"], "archive": archived,
                "automatic_retry": False, "implementation_authority": False,
                "completion_authority": False}
    if (_candidate(request, value, binding, baseline, record, run_record, plan,
                   engine["data_dir"], config["projectId"]) != (proposal, fingerprint)):
        raise graph.GraphError("GE recovered candidate bytes changed across workspace capture")
    with runtime.lease(directory, bridge_operation=True):
        if (_read(directory, LEDGER) != ledger
                or _stored_runs(engine["data_dir"], config["projectId"], plan_id) != [receipt]
                or graph.digest(workspace.snapshot(graph.ROOT)) != request["workspace_sha256"]):
            raise graph.GraphError("GE store, bridge or BrightPath source changed during recovery")
        ledger["run_id"] = run_record["id"]
        ledger["run_receipt_sha256"] = _retain_exact(directory, "graph-ge-run-receipt.json", receipt)
        ledger["workspace_snapshot_sha256"] = _retain_exact(directory, WORKSPACE_SNAPSHOT, fingerprint)
        ledger["candidate_sha256"] = _retain_exact(directory, "graph-ge-candidate.json", proposal)
        ledger["reconciliation_sha256"] = _write(directory, "graph-ge-reconciliation.json",
            {"kind": "GE_STORE_TERMINAL_RECOVERY_V1", "run": run_record["id"],
             "plan": plan_id, "receipt_sha256": ledger["run_receipt_sha256"],
             "candidate_sha256": ledger["candidate_sha256"],
             "workspace_snapshot_sha256": ledger["workspace_snapshot_sha256"],
             "automatic_retry": False})
        ledger.update(state="CANDIDATE_REVIEW_REQUIRED", process=None)
        _write(directory, LEDGER, ledger)
    return {"state": "CANDIDATE_REVIEW_REQUIRED", "run": run_record["id"],
            "candidate_path": str(directory / "graph-ge-candidate.json"),
            "candidate_sha256": ledger["candidate_sha256"],
            "implementation_authority": False, "completion_authority": False}


def completion_proof(directory, task, implementation_scopes):
    """Replay a real owner-approved dev-GE run and its exact applied BrightPath scope.

    The returned digest can be bound into C's review. It cannot itself approve
    that review or qualify any release. Ledgers of the retired c905d96 contract
    (schema 1) are never replayed; the rehearsal on dev GE re-earns AGENT-LAUNCH.
    """
    if not MANAGED_DISPATCH_ENABLED:
        raise graph.GraphError("GE completion awaits exact store, plan, branch and workspace provenance replay")
    from scripts.masterpiece import graph_scopes
    directory = runtime.safe_directory(Path(directory))
    reserved = _transport_completion_proof(directory, task, implementation_scopes)
    if reserved is not None:
        return reserved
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
        if (ledger.get("schema_version") != LEDGER_SCHEMA or request.get("task") != task
                or ledger.get("process") is not None
                or ledger.get("state") != "CANDIDATE_REVIEW_REQUIRED"):
            continue
        prefix = ledger_path.name[:-len(LEDGER)]
        candidate_path = _private_file(directory, prefix + "graph-ge-candidate.json")
        receipt_path = _private_file(directory, prefix + "graph-ge-run-receipt.json")
        snapshot_path = _private_file(directory, prefix + WORKSPACE_SNAPSHOT)
        recovery_path = _private_file(directory, prefix + "graph-ge-reconciliation.json")
        recovered = recovery_path.is_file()
        if not candidate_path.is_file() or not receipt_path.is_file() or not snapshot_path.is_file():
            raise graph.GraphError("GE bridge proof is missing retained evidence")
        candidate_raw = candidate_path.read_bytes()
        receipt_raw = receipt_path.read_bytes()
        snapshot_raw = snapshot_path.read_bytes()
        if (len(candidate_raw) > MAX_EVIDENCE or len(receipt_raw) > MAX_EVIDENCE
                or len(snapshot_raw) > MAX_EVIDENCE
                or hashlib.sha256(candidate_raw).hexdigest() != ledger.get("candidate_sha256")
                or hashlib.sha256(receipt_raw).hexdigest() != ledger.get("run_receipt_sha256")
                or hashlib.sha256(snapshot_raw).hexdigest() != ledger.get("workspace_snapshot_sha256")):
            raise graph.GraphError("GE bridge proof artifact changed")
        context = ledger.get("launch_review_context")
        if (not isinstance(context, dict)
                or context.get("runtime_identity") != ledger.get("runtime_identity")
                or context.get("reviewed_manifest_sha256") != ledger.get("reviewed_manifest_sha256")
                or context.get("project_id") != ledger.get("brightpath_project_id")
                or context.get("ge_data_dir") != ledger.get("ge_data_dir")
                or context.get("consult") is not None
                or not isinstance(ledger.get("runtime_identity"), dict)
                or ledger["runtime_identity"].get("launcher_sha256") != ledger.get("launcher_sha256")):
            raise graph.GraphError("GE launch review context changed in retained ledger")
        _replay_launch_review(directory, request, context, prefix)
        instruction = _worker_brief(directory, request, request["worker_brief_sha256"], prefix + WORKER_BRIEF)
        objective = _worker_objective(request, instruction)
        step = _retained_steps(directory, ledger, request, context, objective, prefix)
        # Every stage output is bound to the exact bytes its process wrote.
        plan = graph.strict_json(_stage_stdout(directory, ledger, "plan", prefix))
        if (not isinstance(plan, dict) or plan.get("id") != ledger.get("plan_id")
                or plan.get("objective") != objective
                or not isinstance(plan.get("steps"), list)
                or plan["steps"][-1].get("providerId") != context["worker"]["provider"]
                or plan["steps"][-1] != {**step, "dependsOn": ["tester"]}
                or plan.get("routing", {}).get("decisionIds") != []):
            raise graph.GraphError("GE plan lacks retained process provenance")
        shown, captured_sha = _plan_text(directory, ledger, "plan-approve", prefix, planned=plan)
        approval = _owner_record(directory, ledger, prefix)
        if (captured_sha != ledger.get("plan_text_sha256")
                or graph.strict_json(shown)["planSha256"] != approval["ge_plan_sha256"]):
            raise graph.GraphError("GE plan text or stored hash differs from the owner record")
        _plan_approval_status(directory, ledger, "plan-status-owner-view", prefix, approval)
        _plan_approval_status(directory, ledger, "plan-status-before-run", prefix, approval)
        receipt = graph.strict_json(receipt_raw)
        _assert_approval_used(receipt, approval)
        if recovered:
            recovery_raw = recovery_path.read_bytes()
            recovery = graph.strict_json(recovery_raw)
            run_record = receipt.get("run") if isinstance(receipt, dict) else None
            if (len(recovery_raw) > MAX_EVIDENCE
                    or hashlib.sha256(recovery_raw).hexdigest() != ledger.get("reconciliation_sha256")
                    or not isinstance(recovery, dict)
                    or recovery.get("kind") != "GE_STORE_TERMINAL_RECOVERY_V1"
                    or not isinstance(run_record, dict) or recovery.get("run") != run_record.get("id")
                    or recovery.get("plan") != plan["id"]
                    or recovery.get("receipt_sha256") != ledger["run_receipt_sha256"]
                    or recovery.get("candidate_sha256") != ledger["candidate_sha256"]
                    or recovery.get("workspace_snapshot_sha256") != ledger["workspace_snapshot_sha256"]):
                raise graph.GraphError("GE recovered run lacks exact terminal reconciliation proof")
        else:
            run_record = graph.strict_json(_stage_stdout(directory, ledger, "run", prefix))
            # _write re-serializes the receipt; only the raw stage output carries process provenance.
            if graph.strict_json(_stage_stdout(directory, ledger, "run-receipt", prefix)) != receipt:
                raise graph.GraphError("GE store receipt differs from observed GE process output")
        if (not isinstance(run_record, dict) or run_record.get("status") != "succeeded"
                or run_record.get("id") != ledger.get("run_id")):
            raise graph.GraphError("GE bridge lacks a retained successful managed run")
        validate_run_receipt(receipt, run_record, plan, ledger["brightpath_project_id"],
                             Path(ledger["ge_data_dir"]))
        _assert_reviewed_worker(receipt, plan)
        _assert_worker_identities(receipt, plan, context["worker"], approval["ge_plan_sha256"])
        _validate_verification_plan(plan, context["verification"])
        fingerprint = graph.strict_json(snapshot_raw)
        if (not isinstance(fingerprint, dict) or fingerprint.get("kind") != "GRAPH_GE_WORKSPACE_SNAPSHOT_V1"
                or fingerprint.get("runId") != run_record["id"]
                or fingerprint.get("workspace") != run_record.get("workspace")
                or not isinstance(fingerprint.get("snapshot_sha256"), str)
                or not re.fullmatch(r"[0-9a-f]{64}", fingerprint["snapshot_sha256"])):
            raise graph.GraphError("GE verified workspace snapshot lacks its identity")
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
                return {"kind": "GRAPH_GE_MANAGED_CANDIDATE_V2", "task": task,
                        "scope": scope_id, "run": run_record["id"], "plan": plan["id"],
                        "ge_revision": ledger["runtime_identity"].get("ge_revision"),
                        "source_before_sha256": request["source_sha256"],
                        "candidate_sha256": hashlib.sha256(candidate_raw).hexdigest(),
                        "workspace_snapshot_sha256": ledger["workspace_snapshot_sha256"],
                        "plan_text_sha256": approval["plan_text_sha256"],
                        "ge_plan_sha256": approval["ge_plan_sha256"],
                        "steps_sha256": ledger["steps_sha256"],
                        "owner_approval_sha256": ledger["owner_approval_sha256"],
                        "launcher_sha256": ledger["launcher_sha256"],
                        "launch_review_sha256": request["launch_review_sha256"],
                        "launch_review_record_sha256": request["launch_review_record_sha256"],
                        "consult": None, "completion_authority": False}
    raise graph.GraphError("no retained GE candidate matches an applied BrightPath scope")


def _archive_prefix(ledger):
    """One namespace per dispatch: the handoff and its reviewed launch request."""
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
    names = ["graph-ge-candidate.json", "graph-ge-run-receipt.json", WORKSPACE_SNAPSHOT, STEP_MANIFEST,
             OWNER_APPROVAL, CANCEL_REQUEST, "graph-ge-reconciliation.json"]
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
    names.extend("graph-ge-" + stage + "." + suffix for stage in STAGES for suffix in ("stdout", "stderr"))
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


# Reservation transport uses the primary reservation's identity and a separate
# process journal. It never grants a second canonical writer or edits W itself.
TRANSPORT_CONTEXT = ContextVar('brightpath_ge_transport', default=None)
TRANSPORT_FILES = frozenset({LEDGER, CANCEL_REQUEST, WORKER_BRIEF, OWNER_APPROVAL,
    WORKSPACE_SNAPSHOT, STEP_MANIFEST, LAUNCH_REVIEW_REQUEST, LAUNCH_REVIEW,
    LAUNCH_REVIEW_RECORD, 'graph-ge-seed.json', 'graph-ge-subject.json',
    'graph-ge-envelope.json', 'graph-ge-candidate.json', 'graph-ge-run-receipt.json',
    'graph-ge-dual-request.json', 'graph-ge-dual-result.json'})
DUAL_RUNTIME_DIRECTORY = Path('/Users/milto/Library/Application Support/BrightPath/handoff-codex-2026-09-30/codex-recovery-20260930/two-team-dual-runtime-5b88af9787f9-v1')
DUAL_LAUNCHER_SHA256 = '753f55644f1ec472cbc1ab7f1914f012d6159160c4cbaf455a2fa3a318e177dd'
DUAL_MANIFEST_SHA256 = '8843241ddcc300150a2c55ff49a5333926a51e42e6f4fcf0d4283b7fe4d08d0d'
DUAL_PROFILE_BINDING_SHA256 = '4711a206e9d3f1dfb88caa9d7198076eb1650a7014049060ebf081acba563916'
DUAL_PYTHON = Path('/opt/homebrew/Cellar/python@3.14/3.14.6/Frameworks/Python.framework/Versions/3.14/bin/python3.14')
DUAL_PYTHON_SHA256 = 'b502cb4c5b46b8d4192ec6bcb600ce8922f1afc396fcf646e8765c6eba74a0bf'
DECISION_KINDS = ('laya', 'jev')
DECISION_QUESTION_IDS = ('dispatch', 'context_profile', 'worker_suitability')
# Source-reviewed released completion-driven verification and decision capability.
# Exact aggregate runtime/profile pins and explicit null policies remain required.
COMPLETION_DRIVEN_REVISIONS = frozenset({'5b88af9787f9da00e312268847aee27053be8555'})


def _transport_uuid(value):
    try:
        if not isinstance(value, str) or str(uuid.UUID(value)) != value:
            raise ValueError('noncanonical UUID')
    except (ValueError, TypeError, AttributeError) as error:
        raise graph.GraphError('exact transport/reservation UUID required') from error
    return value


def _transport_index(reservation_id):
    return 'graph-ge-transport-reservation-' + _transport_uuid(reservation_id) + '.json'


def _transport_name(directory, name):
    active = TRANSPORT_CONTEXT.get()
    if active is None:
        return name
    if Path(directory) != active['directory']:
        raise graph.GraphError('transport artifact escaped canonical evidence directory')
    if re.fullmatch(r'graph-ge-learning-[0-9a-f]{64}(?:-(?:source|checks|scope_request|scope_review|scope_closure|completion_request|completion_response|completion_proof|request)\.json|\.(?:stdout|stderr))', name):
        return active['prefix'] + name
    if (name in TRANSPORT_FILES or re.fullmatch(
            r'graph-ge-(?:recovery-)?(?:plan|plan-approve|plan-status-owner-view|plan-status-before-run|run|run-receipt|dual-consult|dual-status|workspace-fingerprint-before|workspace-fingerprint-after)\.(?:stdout|stderr)', name)):
        return active['prefix'] + name
    return name  # Runtime manifest and reservation authority are never renamed.


@contextmanager
def _transport_session(directory, reservation_id, *, create_uuid=None):
    directory = runtime.safe_directory(Path(directory))
    if TRANSPORT_CONTEXT.get() is not None:
        raise graph.GraphError('nested transport operation refused')
    if create_uuid is None:
        index = _read(directory, _transport_index(reservation_id))
        if (not isinstance(index, dict) or set(index) != {'kind', 'reservation_id', 'dispatch_uuid', 'request_sha256', 'generation'}
                or index['kind'] != 'GE_RESERVATION_TRANSPORT_INDEX_V1'
                or index['reservation_id'] != reservation_id or index['generation'] != 1):
            raise graph.GraphError('transport generation index changed')
        transport.sha(index['request_sha256'])
        create_uuid = index['dispatch_uuid']
    identifier = _transport_uuid(create_uuid)
    token = TRANSPORT_CONTEXT.set({'directory': directory, 'reservation_id': reservation_id,
                                  'dispatch_uuid': identifier, 'prefix': 'ge-transport-' + identifier + '-'})
    try:
        yield directory
    finally:
        TRANSPORT_CONTEXT.reset(token)


@contextmanager
def _bridge_lease(directory, *, recovery=False):
    if TRANSPORT_CONTEXT.get() is not None:
        with runtime.lease(directory, reservation_operation=True):
            yield
    else:
        with runtime.lease(directory, bridge_recovery=True) if recovery else runtime.lease(directory, bridge_operation=True):
            yield


def transport_control_snapshot(directory):
    """Read-only additive observation: absence is [], never create a directory."""
    directory = Path(directory)
    if not directory.exists():
        return []
    directory = runtime.safe_directory(directory)
    names = sorted(path.name for path in directory.glob('graph-ge-transport-reservation-*.json'))
    if len(names) > 256:
        raise graph.GraphError('transport history exceeds bounded observer inventory')
    result = []
    for name in names:
        identifier = name.removeprefix('graph-ge-transport-reservation-').removesuffix('.json')
        _transport_uuid(identifier)
        raw = _transport_private_bytes(_private_file(directory, name))
        index = graph.strict_json(raw)
        if (not isinstance(index, dict) or set(index) != {'kind', 'reservation_id', 'dispatch_uuid', 'request_sha256', 'generation'}
                or index['kind'] != 'GE_RESERVATION_TRANSPORT_INDEX_V1'
                or index['reservation_id'] != identifier or index['generation'] != 1):
            raise graph.GraphError('transport observer index is invalid')
        transport.sha(index['request_sha256']); _transport_uuid(index['dispatch_uuid'])
        # Observation is also called by current primary selection inside an
        # existing transport operation. It must not nest or change its context.
        name_ledger = 'ge-transport-' + index['dispatch_uuid'] + '-' + LEDGER
        ledger_path = _private_file(directory, name_ledger)
        result.append({'reservation_id': identifier, 'index_sha256': hashlib.sha256(raw).hexdigest(),
                       'ledger_sha256': hashlib.sha256(_transport_private_bytes(ledger_path)).hexdigest()
                           if ledger_path.exists() else None})
        if _transport_private_bytes(_private_file(directory, name)) != raw:
            raise graph.GraphError('transport observer index changed while reading')
    return result


def _transport_bound(directory, name, expected):
    transport.sha(expected)
    raw = _transport_private_bytes(_private_file(directory, name), expected)
    return graph.strict_json(raw)


def _transport_load(directory, owner=None):
    active = TRANSPORT_CONTEXT.get()
    if active is None:
        raise graph.GraphError('explicit reservation transport identity required')
    ledger = _read(directory, LEDGER)
    index = _read(directory, _transport_index(active['reservation_id']))
    if (ledger.get('transport_kind') != 'GE_RESERVATION_TRANSPORT_V1'
            or ledger.get('schema_version') != LEDGER_SCHEMA
            or ledger.get('dispatch_uuid') != active['dispatch_uuid']
            or ledger.get('reservation_id') != active['reservation_id']
            or ledger.get('request_sha256') != index['request_sha256']
            or ledger.get('generation') != 1 or index['generation'] != 1):
        raise graph.GraphError('transport ledger does not bind its retained generation')
    if owner is not None:
        handoffs.owner_name(owner)
        if ledger['request']['owner'] != owner:
            raise graph.GraphError('transport owner differs from primary reservation writer')
    seed = _transport_bound(directory, 'graph-ge-seed.json', ledger['seed_sha256'])
    subject = _transport_bound(directory, 'graph-ge-subject.json', ledger['subject_sha256'])
    if (seed['dispatch_uuid'] != active['dispatch_uuid']
            or subject['reservation']['id'] != ledger['reservation_id']
            or subject['reservation']['request_sha256'] != ledger['request_sha256']
            or subject['dispatch_id'] != ledger['request']['dispatch_id']):
        raise graph.GraphError('transport subject and reservation identity differ')
    return ledger, seed, subject


def _transport_request(projection, baseline, dispatch_uuid, owner):
    selected = projection['claim']['selection']
    value = graph.build()
    if graph.digest(value) != selected['graph_sha256']:
        raise graph.GraphError('primary selected graph changed before transport preparation')
    node = graph.validate(value)[0][selected['node']]
    if node.get('kind') != 'task' or node.get('authority') != 'engineering' or is_capture_task(node):
        raise graph.GraphError('selected reservation has no GE candidate adapter')
    payload, handoff = node['payload'], selected['integration_handoff']
    if product_tasks.is_development_task(node):
        # A typed product declaration has no setup acceptance trace; its reviewed
        # acceptance is the exact per-AC executed-case map (INV-VERIFY-052).
        acceptance = '; '.join(item['acceptance_id'] + ': ' + item['verification']['anchor']
                               for item in payload['ac_map'])
        acceptance_count = len(payload['ac_map'])
    else:
        acceptance_ids = payload.get('acceptance_ids')
        acceptance = payload['trace']['acceptance']['anchor']
        acceptance_count = len(acceptance_ids) if isinstance(acceptance_ids, list) and acceptance_ids else 1
    paths = projection['write_paths']
    return {'schema_version': 1, 'task': selected['node'], 'owner': owner,
            'dispatch_id': projection['claim']['reservation_id'] + '/' + projection['claim']['request_sha256'] + '/' + dispatch_uuid,
            'task_kind': 'product' if selected['workstream'] == 'product' else 'engineering',
            'acceptance_count': acceptance_count,
            'source_dirty': bool(baseline['dirty_paths']),
            'text_only_coverage': any(path.endswith(('.dart', '.sql')) or path.lower().endswith('openapi.json') for path in paths),
            'title': payload['title'], 'acceptance': acceptance,
            'handoff': handoff['id'], 'seq': handoff['seq'], 'handoff_head': handoff['head_sha'],
            'graph_sha256': selected['graph_sha256'], 'source_sha256': selected['source_binding'],
            'workspace_sha256': graph.digest(baseline), 'paths': paths}


def _transport_providers(engine, project_id, *, create=False):
    source = engine['data_dir'] / 'projects' / engine['config']['projectId'] / 'providers.json'
    target_dir = engine['data_dir'] / 'projects' / project_id
    if create:
        if target_dir.exists() or target_dir.is_symlink():
            raise graph.GraphError('GE transport project already exists; no implicit reuse')
        target_dir.mkdir(mode=0o700)
    if target_dir != target_dir.resolve(strict=True) or target_dir.stat().st_mode & 0o077:
        raise graph.GraphError('transport provider directory is not private and isolated')
    raw = _transport_private_bytes(source)
    target = target_dir / 'providers.json'
    if create:
        fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw); stream.flush(); os.fsync(stream.fileno())
    if _transport_private_bytes(target) != raw:
        raise graph.GraphError('regular worker provider clone changed')
    for name in ('decisions.json', '.env'):
        if (target_dir / name).exists() or (target_dir / name).is_symlink():
            raise graph.GraphError('regular GE project gained decision credentials/profile')
    return hashlib.sha256(raw).hexdigest()


def _transport_private_bytes(path, expected=None, *, executable=False):
    path = Path(path)
    if not path.is_absolute() or path != path.resolve(strict=True):
        raise graph.GraphError('private runtime path must be exact and normalized')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_nlink != 1
                or info.st_mode & 0o077 or info.st_size > MAX_EVIDENCE
                or executable and not info.st_mode & stat.S_IXUSR):
            raise graph.GraphError('private runtime file has unsafe custody')
        raw = stream.read(MAX_EVIDENCE + 1)
        after = os.fstat(stream.fileno())
    current = path.lstat()
    signature = lambda st: (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns)
    if (signature(info) != signature(after) or signature(after) != signature(current)
            or len(raw) != info.st_size or expected is not None and hashlib.sha256(raw).hexdigest() != expected):
        raise graph.GraphError('private runtime file changed from exact binding')
    return raw


def _transport_dual_runtime(engine):
    root = DUAL_RUNTIME_DIRECTORY
    binding = graph.strict_json(_transport_private_bytes(root / 'decision-profile-binding.json', DUAL_PROFILE_BINDING_SHA256))
    manifest = graph.strict_json(_transport_private_bytes(root / 'dual-runtime-manifest.json', DUAL_MANIFEST_SHA256))
    if (set(binding) != {'manifest_sha256', 'policy_sha256', 'profiles_sha256', 'model_identity_sha256'}
            or binding['manifest_sha256'] != DUAL_MANIFEST_SHA256
            or any(binding[key] != manifest[key] for key in ('policy_sha256', 'profiles_sha256', 'model_identity_sha256'))
            or manifest['runtime_identity_sha256'] != graph.digest(engine['identity'])
            or manifest['runtime_root'] != str(engine['ge_root'])):
        raise graph.GraphError('dedicated decision runtime differs from reviewed aggregate runtime')
    policy = graph.strict_json(_transport_private_bytes(root / 'decision-policy.json', binding['policy_sha256']))
    profiles = graph.strict_json(_transport_private_bytes(Path(manifest['profiles_path']), binding['profiles_sha256']))
    _transport_private_bytes(root / 'launch-dual.py', DUAL_LAUNCHER_SHA256, executable=True)
    if (DUAL_PYTHON.resolve(strict=True) != DUAL_PYTHON or _hash_file(DUAL_PYTHON) != DUAL_PYTHON_SHA256):
        raise graph.GraphError('dedicated decision interpreter changed')
    return {'binding': binding, 'manifest': manifest, 'policy': policy, 'profiles': profiles}


def _transport_verification_capability(engine, config):
    policy = config['policy']
    # Only a retained historical decision runtime keeps its explicit-null check;
    # fresh transports bind none because advice is never a dispatch input.
    dual = engine.get('transport_dual_runtime')
    decision = None if dual is None else dual.get('policy', {})
    if (engine['identity']['ge_revision'] not in COMPLETION_DRIVEN_REVISIONS
            or 'verificationTimeoutSeconds' not in policy
            or policy['verificationTimeoutSeconds'] is not None
            or decision is not None and ('decisionTimeoutSeconds' not in decision
                                         or decision['decisionTimeoutSeconds'] is not None)):
        raise graph.GraphError('managed dispatch held: reviewed GE completion-driven verification capability is unavailable; required checks are unchanged')


def _transport_history(context):
    """Reviewed local history; retired consultation ledgers kept it inside consult."""
    consult = context.get('consult')
    return context['local_outcome_history'] if consult is None else consult['local_outcome_history']


def _transport_review_context(context, subject, projection, history=None):
    # No decision provider is consulted (owner D5); the reviewer sees consult null.
    return {**context, 'consult': None, 'local_outcome_history': history,
            'reservation_transport': {'subject': subject, 'subject_sha256': graph.digest(subject),
                'projection_sha256': graph.digest(projection), 'omitted_sha256': graph.digest(projection['omitted']),
                'omitted_count': len(projection['omitted']),
                'verification_inputs': projection['verification_inputs'],
                'actual_verification_closure_review_required': True,
                'independent_copy_only': True, 'reserved_workspace_write_authority': False}}


def transport_prepare(directory, owner, reviewer, reservation_id, request_sha256, paths,
                      source_paths, verification_inputs, instruction_path, launcher_path,
                      launcher_sha256, manifest_path, data_dir, ge_root, *, service_directory=None, service_receipt_sha256=None, check_ids=None,
                      task_project_path=None, task_project_sha256=None, learning_refs=None):
    """Reserve one source-bound generation and prepare existing independent review."""
    if service_directory is not None or service_receipt_sha256 is not None:
        raise graph.GraphError('managed transport runs no Laya/Jev consultation; advice is optional and never a dispatch input')
    handoffs.owner_name(owner); handoffs.owner_name(reviewer)
    if owner == reviewer:
        raise graph.GraphError('transport requires an independent reviewer')
    transport.sha(request_sha256)
    directory = runtime.safe_directory(Path(directory)); identifier = str(uuid.uuid4())
    with runtime.lease(directory, reservation_operation=True):
        if _private_file(directory, _transport_index(reservation_id)).exists():
            raise graph.GraphError('one transport per reservation; reconcile, release, then obtain a fresh primary reservation')
        projection = transport.capture_projection(directory, owner, reservation_id, request_sha256,
            sorted(paths), sorted(source_paths), sorted(verification_inputs))
        config = _config()
        task_project, effective, check_ids = _transport_task_project(
            projection, task_project_path, task_project_sha256, check_ids)
        engine = _reviewed_engine(directory, launcher_path, launcher_sha256, data_dir, ge_root, config, manifest_path)
        context = _launch_review_context(engine, effective, check_ids=check_ids)
        if context['worker']['kind'] != 'claude':
            raise graph.GraphError('reservation transport requires the reviewed long-term Claude worker')
        history = _learning_history(directory, learning_refs, projection)
        instruction = _learning_worker_instruction(_instruction_file(instruction_path), history)
        _write(directory, _transport_index(reservation_id), {'kind': 'GE_RESERVATION_TRANSPORT_INDEX_V1',
            'reservation_id': reservation_id, 'dispatch_uuid': identifier, 'request_sha256': request_sha256, 'generation': 1})
        with _transport_session(directory, reservation_id, create_uuid=identifier):
            # Durable intent precedes every synthetic Git/provider-project side effect.
            _write(directory, LEDGER, {'schema_version': LEDGER_SCHEMA, 'transport_kind': 'GE_RESERVATION_TRANSPORT_V1',
                'state': 'PREPARATION_INTENT', 'reservation_id': reservation_id, 'request_sha256': request_sha256,
                'dispatch_uuid': identifier, 'generation': 1, 'process': None})
            seed = (transport.create_seed(directory, owner, projection, identifier)
                    if task_project is None else transport.create_seed(directory, owner, projection,
                        identifier, task_project=task_project))
            row, baseline = transport._accepted(directory, owner, reservation_id, request_sha256)
            request = _transport_request(projection, baseline, identifier, owner)
            _refuse_unexportable_paths(request, effective, context['worker'])
            _require_tester_scope(request, effective, baseline, context['worker'])
            brief_sha = _retain_exact(directory, WORKER_BRIEF, _worker_brief_value(request, instruction))
            request['worker_brief_sha256'] = brief_sha
            providers_sha = _transport_providers(engine, seed['project_id'], create=True)
            subject = transport.source_subject(seed, 1, {'runtime_identity_sha256': graph.digest(engine['identity']),
                'launcher_sha256': _hash_file(Path(__file__).resolve()), 'ge_data_root': str(engine['data_dir']),
                'providers_sha256': providers_sha, 'decision_profile_sha256': DUAL_PROFILE_BINDING_SHA256,
                'verification_selection_sha256': graph.digest(context['verification']), 'worker_brief_sha256': brief_sha})
            context = _transport_review_context(context, subject, projection, history)
            context = _task_project_review_context(context, seed)
            review = _launch_review_request(request, context, reviewer, str(uuid.uuid4()))
            review_sha = _retain_exact(directory, LAUNCH_REVIEW_REQUEST, review)
            if len(_json_bytes(review)) > MAX_LAUNCH_REVIEW:
                raise graph.GraphError('transport launch review exceeds existing independent artifact bound')
            seed_sha = _retain_exact(directory, 'graph-ge-seed.json', seed)
            subject_sha = _retain_exact(directory, 'graph-ge-subject.json', subject)
            birth = runtime.process_birth(os.getpid())
            if not birth:
                raise graph.GraphError('transport controller identity unavailable')
            ledger = {'schema_version': LEDGER_SCHEMA, 'transport_kind': 'GE_RESERVATION_TRANSPORT_V1',
                'state': 'LAUNCH_REVIEW_REQUIRED', 'reservation_id': reservation_id, 'request_sha256': request_sha256,
                'dispatch_uuid': identifier, 'generation': 1, 'request': request, 'subject_sha256': subject_sha,
                'seed_sha256': seed_sha, 'controller': {'pid': os.getpid(), 'birth': birth},
                'process': None, 'process_history': [], 'plan_id': None, 'run_id': None,
                'owner_approval_sha256': None, 'candidate_sha256': None, 'launch_review_context': context,
                'review_request_sha256': review_sha, 'runtime_identity': engine['identity'],
                'reviewed_manifest_sha256': engine['reviewed_manifest_sha256'],
                'engine_arguments': {'launcher_path': str(launcher_path), 'launcher_sha256': launcher_sha256,
                    'manifest_path': str(manifest_path), 'data_dir': str(data_dir), 'ge_root': str(ge_root)},
                'brightpath_project_id': seed['project_id'], 'ge_data_dir': str(engine['data_dir']),
                'scope_sha256': _scope_sha256(request)}
            transport.replay_projection(directory, owner, projection)
            _write(directory, LEDGER, ledger)
            return {'state': ledger['state'], 'reservation_id': reservation_id, 'dispatch_uuid': identifier,
                'subject_sha256': subject_sha, 'request_path': str(_private_file(directory, LAUNCH_REVIEW_REQUEST)),
                'request_sha256': review_sha, 'reviewer': reviewer, 'dispatch_authority': False}


def _transport_current(directory, ledger, seed, subject, *, approval=False):
    if ledger['launch_review_context'].get('consult') is not None:
        raise graph.GraphError('transport was prepared under the retired mandatory Laya/Jev consultation; '
                               'reconcile it, release the reservation and obtain a fresh one')
    request = ledger['request']; args = ledger['engine_arguments']; config = _config()
    engine = _reviewed_engine(directory, args['launcher_path'], args['launcher_sha256'], args['data_dir'],
        args['ge_root'], config, args['manifest_path'])
    if (engine['identity'] != ledger['runtime_identity']
            or graph.digest(engine['identity']) != subject['runtime_identity_sha256']
            or _hash_file(Path(__file__).resolve()) != subject['launcher_sha256']
            or _transport_providers(engine, seed['project_id']) != subject['providers_sha256']):
        raise graph.GraphError('transport executable/provider identity changed')
    config_raw, _ = transport._regular(Path(seed['root']), '.graph/project.json')
    derived = _checked_config(graph.strict_json(config_raw))
    effective = _task_project_current_config(config, seed, derived)
    if (hashlib.sha256(config_raw).hexdigest() != subject['config_sha256']
            or derived != {**effective, 'projectId': seed['project_id']}):
        raise graph.GraphError('derived transport policy changed')
    retained = ledger['launch_review_context']
    selected_checks = retained['verification']['required_check_ids']
    if seed.get('kind') == 'GE_SOURCE_SEED_V2' and selected_checks != seed['task_project']['variant']['check_ids']:
        raise graph.GraphError('retained check selection differs from task variant')
    context = _launch_review_context(engine, effective, check_ids=selected_checks)
    history = _learning_replay_history(directory, retained['local_outcome_history'], seed['projection'])
    context = _transport_review_context(context, subject, seed['projection'], history)
    context = _task_project_review_context(context, seed)
    if context != retained:
        raise graph.GraphError('transport selected worker/check/export context changed')
    expected_subject = transport.source_subject(seed, 1, {'runtime_identity_sha256': graph.digest(engine['identity']),
        'launcher_sha256': _hash_file(Path(__file__).resolve()), 'ge_data_root': str(engine['data_dir']),
        'providers_sha256': subject['providers_sha256'], 'decision_profile_sha256': DUAL_PROFILE_BINDING_SHA256,
        'verification_selection_sha256': graph.digest(context['verification']),
        'worker_brief_sha256': request['worker_brief_sha256']})
    if expected_subject != subject:
        raise graph.GraphError('transport pre-review subject differs from exact current source/runtime pins')
    _learning_brief_history(directory, request, history)
    _transport_seed_replay(seed, engine, ledger.get('run_id'))
    if approval:
        refs = ledger['review_pins']
        _validate_launch_review(directory, request, context, refs['request_sha256'], refs['response_sha256'],
                                record_sha256=refs['record_sha256'])
        envelope = _transport_bound(directory, 'graph-ge-envelope.json', ledger['envelope_sha256'])
        expected = transport.reviewed_envelope(subject, refs, refs)
        if envelope != expected:
            raise graph.GraphError('approved dispatch envelope changed')
    row, baseline = transport._accepted(directory, request['owner'], ledger['reservation_id'], ledger['request_sha256'])
    renewed_request = _transport_request(seed['projection'], baseline, ledger['dispatch_uuid'], request['owner'])
    renewed_request['worker_brief_sha256'] = request['worker_brief_sha256']
    if renewed_request != request:
        raise graph.GraphError('transport task/acceptance/source differs from primary selection')
    transport.replay_projection(directory, request['owner'], seed['projection'])
    current = _read(directory, LEDGER)
    if current != ledger:
        raise graph.GraphError('transport journal changed during current authority replay')
    engine.update(transport_seed=seed, transport_subject=subject, transport_directory=directory,
                  transport_derived_config=derived, transport_dual_runtime=None)
    return engine


def transport_record_review(directory, owner, reservation_id, request_sha256, response_sha256):
    with _transport_session(directory, reservation_id) as directory:
        with _bridge_lease(directory):
            ledger, seed, subject = _transport_load(directory, owner)
            if ledger['state'] != 'LAUNCH_REVIEW_REQUIRED' or request_sha256 != ledger['review_request_sha256']:
                raise graph.GraphError('exact pending transport review request required')
            _transport_current(directory, ledger, seed, subject)
            context, request = ledger['launch_review_context'], ledger['request']
            response = _validate_launch_review(directory, request, context, request_sha256, response_sha256)
            reviewed = _pinned_private_json(directory, LAUNCH_REVIEW_REQUEST, request_sha256)
            record = {'kind': 'GRAPH_GE_LAUNCH_REVIEW_RECORD_V1', 'request_id': reviewed['id'],
                'request_sha256': request_sha256, 'response_sha256': response_sha256,
                'worker_brief_sha256': request['worker_brief_sha256'], 'reviewer': reviewed['reviewer'], 'decision': 'APPROVE'}
            record_sha = _retain_exact(directory, LAUNCH_REVIEW_RECORD, record)
            refs = {'subject_sha256': graph.digest(subject), 'request_sha256': request_sha256,
                    'response_sha256': response_sha256, 'record_sha256': record_sha}
            # One independent review covers both export and worker launch boundaries.
            # The same exact reference fills both typed slots; A is produced afterward.
            envelope = transport.reviewed_envelope(subject, refs, refs)
            envelope_sha = _retain_exact(directory, 'graph-ge-envelope.json', envelope)
            transport.replay_projection(directory, owner, seed['projection'])
            ledger.update(state='REVIEWED', review_pins=refs, envelope_sha256=envelope_sha)
            _write(directory, LEDGER, ledger)
            return {'state': 'REVIEWED', 'envelope_sha256': envelope_sha, 'record_sha256': record_sha,
                    'dispatch_authority': False}


def _transport_takeover(directory, owner, state):
    with _bridge_lease(directory):
        ledger, seed, subject = _transport_load(directory, owner)
        if ledger['state'] != state or ledger.get('process') is not None:
            raise graph.GraphError('transport is not awaiting this exact stage; reconcile retained process')
        prior = ledger.get('controller', {})
        if prior.get('pid') != os.getpid() and runtime.bridge_controller_alive(ledger):
            raise graph.GraphError('transport still has an owned live controller')
        birth = runtime.process_birth(os.getpid())
        if not birth:
            raise graph.GraphError('transport controller birth unavailable')
        ledger['controller'] = {'pid': os.getpid(), 'birth': birth}
        _write(directory, LEDGER, ledger)
    return ledger, seed, subject


def _transport_dual_request(ledger, subject, engine):
    export = ledger['launch_review_context']['consult']['decision_export']
    review_sha = ledger['review_pins']['response_sha256']
    cloud = {**export['cloudState'], 'exportReviewSha256': review_sha}
    return {'kind': 'BRIGHTPATH_DUAL_DISPATCH_REQUEST_V1', 'dispatch_id': subject['dispatch_id'],
        'generation': subject['generation'], 'project_id': subject['ge_project_id'],
        'subject_sha256': graph.digest(subject), 'approved_envelope_sha256': ledger['envelope_sha256'],
        'binding': {'taskId': subject['selection']['task'], 'sourceSha256': subject['selection']['source_binding']},
        'state': {**cloud, 'outcomeHistory': ledger['launch_review_context']['consult'].get('local_outcome_history')},
        'cloud_state': cloud, 'questions': export['questions'],
        'export_review_sha256': review_sha, 'policy': engine['transport_dual_runtime']['policy'],
        'profiles_sha256': engine['transport_dual_runtime']['binding']['profiles_sha256']}


def _bound_dual_result(result, dual_request, request, *, advisory=False):
    expected = {'kind': 'BRIGHTPATH_DUAL_DISPATCH_RESULT_V1', 'version': '2.0.0',
        'request_sha256': graph.digest(dual_request), 'manifest_sha256': DUAL_MANIFEST_SHA256,
        'requestHash': graph.digest(dual_request), 'subject_sha256': dual_request['subject_sha256'],
        'approved_envelope_sha256': dual_request['approved_envelope_sha256'],
        'ownerId': dual_request['dispatch_id'], 'generation': dual_request['generation'],
        'projectId': dual_request['project_id'], 'binding': dual_request['binding'],
        'policyVersion': graph.digest(dual_request['policy']), 'profiles_sha256': dual_request['profiles_sha256'],
        'inputs_unchanged': True, 'ready': True, 'proceed': True,
        'implementation_authority': False, 'completion_authority': False, 'promotion_authority': False}
    if advisory:
        del expected['proceed']  # Retained verdict, checked for consistency below.
    if (not isinstance(result, dict) or set(result) != set(expected) | {'observations'} | ({'proceed'} if advisory else set())
            or any(result.get(k) != v for k, v in expected.items())):
        raise graph.GraphError('dual terminal evidence does not bind exact source/envelope/profile')
    if advisory:
        validate_dual(result, request)
        if result['proceed'] is not all(result['observations'][kind]['choices']['dispatch'] == 'proceed'
                                        for kind in DECISION_KINDS):
            raise graph.GraphError('retained dispatch advice differs from both observations')
    else:
        require_dual_proceed(result, request)
    _transport_original_records(result, dual_request)
    if len(_decision_ids(result, request)) != 6:
        raise graph.GraphError('both three-question observations are required')
    return result

def _transport_dual_result(result, dual_request, ledger):
    request = {**ledger['request'], 'decision_export': ledger['launch_review_context']['consult']['decision_export']}
    return _bound_dual_result(result, dual_request, request)


def _native_dual_replay_pins():
    """Authenticate only the fixed status interpreter; never open credentials.

    The pinned manifest authenticates the original decision runtime identity.
    Status replays its retained manifest/profiles and does not import that GE
    runtime or require the former Laya service to remain alive.
    """
    import ast
    root = DUAL_RUNTIME_DIRECTORY
    manifest = graph.strict_json(_transport_private_bytes(
        root / 'dual-runtime-manifest.json', DUAL_MANIFEST_SHA256))
    binding = graph.strict_json(_transport_private_bytes(
        root / 'decision-profile-binding.json', DUAL_PROFILE_BINDING_SHA256))
    if (manifest.get('kind') != 'BRIGHTPATH_DUAL_RUNTIME_MANIFEST_V1'
            or set(binding) != {'manifest_sha256', 'policy_sha256', 'profiles_sha256', 'model_identity_sha256'}
            or binding['manifest_sha256'] != DUAL_MANIFEST_SHA256
            or any(binding[key] != manifest[key] for key in
                   ('policy_sha256', 'profiles_sha256', 'model_identity_sha256'))):
        raise graph.GraphError('native decision replay runtime/profile pins differ')
    transport.sha(manifest['runtime_identity_sha256'])
    launcher = root / 'launch-dual.py'
    raw = _transport_private_bytes(launcher, DUAL_LAUNCHER_SHA256, executable=True)
    names = {}
    for statement in ast.parse(raw).body:
        if (isinstance(statement, ast.Assign) and len(statement.targets) == 1
                and isinstance(statement.targets[0], ast.Name)
                and statement.targets[0].id in {'NODE', 'ADAPTER'}):
            name = statement.targets[0].id
            if name in names or not isinstance(statement.value, ast.Constant) or not isinstance(statement.value.value, str):
                raise graph.GraphError('fixed decision status launcher has ambiguous executable pins')
            names[name] = statement.value.value
    if (set(names) != {'NODE', 'ADAPTER'}
            or manifest['node'] != {'realpath': names['NODE'], 'sha256': manifest['node'].get('sha256')}
            or _node_file_identity(names['NODE']) != {'path': names['NODE'], **manifest['node']}
            or DUAL_PYTHON.resolve(strict=True) != DUAL_PYTHON
            or _hash_file(DUAL_PYTHON) != DUAL_PYTHON_SHA256):
        raise graph.GraphError('fixed native decision status executable changed')
    _transport_private_bytes(Path(names['ADAPTER']), manifest['adapter_sha256'])
    return manifest, binding


def native_dual_replay(attempt_directory, dual_request, *, expected_request_sha256, expected_result_sha256,
                       advisory=False):
    """Read genuine BOTH evidence, without creating native or GE authority.

    Advisory mode retains a complete pause: the pinned status exits 1 for it but
    still prints the full bound result. Refusal, UNCERTAIN or incomplete evidence
    still refuses, so supplied advice is never silently accepted.

    The caller owns native subject/review/envelope provenance and current task
    authority. This verifier never creates a GE reservation or transport ledger.
    The original RESULT bytes, not Python JSON serialization, bind the receipt.
    """
    transport.sha(expected_request_sha256); transport.sha(expected_result_sha256)
    fields = {'kind', 'dispatch_id', 'generation', 'project_id', 'subject_sha256',
        'approved_envelope_sha256', 'binding', 'state', 'cloud_state', 'questions',
        'export_review_sha256', 'policy', 'profiles_sha256'}
    if (not isinstance(dual_request, dict) or set(dual_request) != fields
            or dual_request['kind'] != 'BRIGHTPATH_DUAL_DISPATCH_REQUEST_V1'
            or not isinstance(dual_request['binding'], dict)
            or set(dual_request['binding']) != {'taskId', 'sourceSha256'}
            or graph.digest(dual_request) != expected_request_sha256):
        raise graph.GraphError('exact closed native dual request required')
    attempt = Path(attempt_directory)
    if (not attempt.is_absolute() or attempt != attempt.resolve(strict=True)
            or not attempt.is_dir() or attempt.stat().st_uid != os.getuid()
            or attempt.stat().st_mode & 0o077):
        raise graph.GraphError('private exact native consultation directory required')
    pins = _native_dual_replay_pins()
    manifest, binding = pins
    if (dual_request['profiles_sha256'] != binding['profiles_sha256']
            or graph.digest(dual_request['policy']) != binding['policy_sha256']):
        raise graph.GraphError('native consultation differs from reviewed decision policy/profile')
    intent_raw = _transport_private_bytes(attempt / 'INTENT.json')
    intent = graph.strict_json(intent_raw)
    if (intent.get('request') != dual_request or intent.get('request_sha256') != expected_request_sha256
            or intent.get('manifest_sha256') != DUAL_MANIFEST_SHA256):
        raise graph.GraphError('native consultation intent differs from exact request')
    command = [str(DUAL_PYTHON), '-I', '-B', str(DUAL_RUNTIME_DIRECTORY / 'launch-dual.py'),
        'status', str(attempt), expected_request_sha256, DUAL_MANIFEST_SHA256]
    completed = subprocess.run(command, stdin=subprocess.DEVNULL, capture_output=True,
        check=False, close_fds=True, env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin',
        'LANG': 'C', 'LC_ALL': 'C', 'NO_COLOR': '1', 'PYTHONDONTWRITEBYTECODE': '1'})
    if _native_dual_replay_pins() != pins:
        raise graph.GraphError('native decision status pins changed during replay')
    paused = advisory and completed.returncode == 1 and bool(completed.stdout.strip())
    if ((completed.returncode and not paused) or len(completed.stdout) > MAX_EVIDENCE
            or len(completed.stderr) > MAX_EVIDENCE):
        raise graph.GraphError('native decision accounting replay refused; consultation is never retried')
    result = graph.strict_json(completed.stdout)
    validation = {'task': dual_request['binding']['taskId'],
        'source_sha256': dual_request['binding']['sourceSha256'],
        'dispatch_id': dual_request['dispatch_id'], 'decision_export': {
            'cloudState': dual_request['cloud_state'], 'questions': dual_request['questions']}}
    _bound_dual_result(result, dual_request, validation, advisory=advisory)
    if advisory and paused == result['proceed']:
        raise graph.GraphError('native decision status exit differs from its retained advice')
    raw = _transport_dual_terminal(attempt, dual_request, result)
    if (hashlib.sha256(raw).hexdigest() != expected_result_sha256
            or _transport_private_bytes(attempt / 'INTENT.json') != intent_raw
            or graph.digest(dual_request) != expected_request_sha256):
        raise graph.GraphError('native decision retained input or original result changed')
    return result



def _transport_dual_replay(directory, ledger, subject, engine):
    request = _transport_dual_request(ledger, subject, engine)
    retained_request = _transport_bound(directory, 'graph-ge-dual-request.json', ledger['dual_request_sha256'])
    if request != retained_request:
        raise graph.GraphError('dual request changed from independent review')
    result = graph.strict_json(_stage_stdout(directory, ledger, 'dual-consult'))
    retained = _transport_bound(directory, 'graph-ge-dual-result.json', ledger['dual_result_sha256'])
    if result != retained:
        raise graph.GraphError('dual result changed from its process receipt')
    _transport_dual_result(result, request, ledger)
    # Terminal marker is loaded as bytes; no adapter import, secrets or fresh call.
    attempt = Path(ledger['dual_attempt_directory'])
    if attempt != Path(engine['transport_seed']['root']).parent / 'dual-attempt' or attempt != attempt.resolve(strict=True):
        raise graph.GraphError('dual terminal path differs from its exact reserved generation')
    raw = _transport_dual_terminal(attempt, request, result)
    if (hashlib.sha256(raw).hexdigest() != ledger['dual_result_sha256']
            or raw != _transport_private_bytes(_private_file(directory, 'graph-ge-dual-result.json'))):
        raise graph.GraphError('retained Node result bytes changed')
    # Fixed read-only status replays INTENT plus reserve/settle accounting too.
    # It cannot load decision credentials or repeat either provider consultation.
    status = _transport_dual_status(ledger, engine)
    if status != result:
        raise graph.GraphError('dual status differs from exact retained terminal evidence')
    return result


def _transport_dual_status(ledger, engine):
    _assert_reviewed_engine(engine)
    engine = {**engine, 'dual_request_sha256': ledger['dual_request_sha256'],
              'dual_attempt_directory': ledger['dual_attempt_directory']}
    arguments = ['status', ledger['dual_attempt_directory'], ledger['dual_request_sha256'], DUAL_MANIFEST_SHA256]
    command = _transport_command(engine, arguments, 'dual-status')
    result = subprocess.run(command, stdin=subprocess.DEVNULL, capture_output=True,
        check=False, close_fds=True, env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin',
        'LANG': 'C', 'LC_ALL': 'C', 'NO_COLOR': '1', 'PYTHONDONTWRITEBYTECODE': '1'})
    _transport_dual_runtime(engine)
    _assert_reviewed_engine(engine)
    if result.returncode or len(result.stdout) > MAX_EVIDENCE or len(result.stderr) > MAX_EVIDENCE:
        raise graph.GraphError('dual retained input/accounting status refused; consultation is never retried')
    return graph.strict_json(result.stdout)


LAYA_SERVICE_PRODUCER = Path('/Users/milto/Library/Application Support/BrightPath/handoff-codex-2026-09-30/codex-recovery-20260930/two-team-laya-service-custody-v4/owned-laya-service.py')
LAYA_SERVICE_PRODUCER_SHA256 = '7f4db3c513c4b29ba9581a54c216552167dc5182d6a1f67f640cddadfe8d59e0'


def _transport_service_profile(binding, dual):
    profiles = dual['profiles']
    if (not isinstance(profiles, list) or len(profiles) != 2
            or {item.get('id') for item in profiles if isinstance(item, dict)} != {'laya', 'jev'}):
        raise graph.GraphError('exact reviewed dual profile pair required')
    profile = next(item for item in profiles if item['id'] == 'laya')
    match = re.fullmatch(r'http://127\.0\.0\.1:([1-9][0-9]{0,4})/v1/decide', profile.get('endpoint', ''))
    if match is None or int(match[1]) > 65535:
        raise graph.GraphError('reviewed exact loopback Laya endpoint required')
    receipt = graph.strict_json(_transport_private_bytes(Path(binding['directory']) / 'READY.json', binding['receipt_sha256']))
    if (receipt.get('endpoint') != profile['endpoint']
            or receipt.get('ready', {}).get('port') != int(match[1])
            or receipt.get('model_identity_sha256') != dual['binding']['model_identity_sha256']
            or binding['model_identity_sha256'] != dual['binding']['model_identity_sha256']):
        raise graph.GraphError('service endpoint/port/model differs from reviewed Laya profile')
    return profile['endpoint']


def _transport_service_status(binding):
    if (not isinstance(binding, dict) or set(binding) != {'directory', 'receipt_sha256', 'producer_path',
            'producer_sha256', 'process', 'model_identity_sha256'}
            or binding['producer_path'] != str(LAYA_SERVICE_PRODUCER)
            or binding['producer_sha256'] != LAYA_SERVICE_PRODUCER_SHA256):
        raise graph.GraphError('reviewed current-service binding required')
    source = _transport_private_bytes(LAYA_SERVICE_PRODUCER, LAYA_SERVICE_PRODUCER_SHA256)
    if DUAL_PYTHON.resolve(strict=True) != DUAL_PYTHON or _hash_file(DUAL_PYTHON) != DUAL_PYTHON_SHA256:
        raise graph.GraphError('owned-service status interpreter changed')
    receipt_path = Path(binding['directory']) / 'READY.json'
    _transport_private_bytes(receipt_path, binding['receipt_sha256'])
    result = subprocess.run([str(DUAL_PYTHON), '-B', str(LAYA_SERVICE_PRODUCER), 'status', binding['directory']],
        stdin=subprocess.DEVNULL, capture_output=True, check=False, close_fds=True,
        env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'C', 'LC_ALL': 'C', 'PYTHONDONTWRITEBYTECODE': '1'})
    if result.returncode or len(result.stdout) > 131072 or len(result.stderr) > 131072:
        raise graph.GraphError('actual owned Laya service is not current; no automatic startup')
    current = graph.strict_json(result.stdout)
    if current != {'state': 'CURRENT', 'receipt_path': str(receipt_path), 'receipt_sha256': binding['receipt_sha256'],
            'process': binding['process'], 'model_identity_sha256': binding['model_identity_sha256']}:
        raise graph.GraphError('service status differs from independently reviewed receipt/process')
    _transport_private_bytes(receipt_path, binding['receipt_sha256'])
    _transport_private_bytes(LAYA_SERVICE_PRODUCER, LAYA_SERVICE_PRODUCER_SHA256)
    return current


def _transport_seed_replay(seed, engine, run_id=None):
    root = Path(seed['root'])
    if (root != transport.TRANSPORT_PARENT / seed['dispatch_uuid'] / 'seed'
            or root != root.resolve(strict=True) or workspace.snapshot(root) != seed['snapshot']
            or transport.file_inventory(root, seed['snapshot']['git']['object_format']) != seed['inventory']):
        raise graph.GraphError('independent source seed changed before managed operation')
    worktree = None if run_id is None else engine['data_dir'] / 'projects' / seed['project_id'] / 'workspaces' / run_id
    transport._git_isolation(root, seed['snapshot'], worktree, run_id)


TRANSPORT_FINGERPRINT_SCRIPT = """const {workspaceFingerprint}=await import(process.argv[1]);
const fs=await import('node:fs/promises');
const config=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
process.stdout.write(JSON.stringify({workspace:process.argv[3],snapshotHash:await workspaceFingerprint(process.argv[3],config.policy)}));"""


def _transport_command(engine, arguments, stage):
    subject, seed = engine['transport_subject'], engine['transport_seed']
    if _hash_file(Path(__file__).resolve()) != subject['launcher_sha256']:
        raise graph.GraphError('source-bound GE execution adapter changed')
    if stage == 'dual-consult':
        expected = ['consult', str(_private_file(engine['transport_directory'], 'graph-ge-dual-request.json')),
                    engine['dual_request_sha256'], str(DUAL_RUNTIME_DIRECTORY / 'dual-runtime-manifest.json'),
                    DUAL_MANIFEST_SHA256, engine['dual_attempt_directory']]
        if arguments != expected:
            raise graph.GraphError('dual invocation differs from exact retained request')
        _transport_dual_runtime(engine)
        return [str(DUAL_PYTHON), str(DUAL_RUNTIME_DIRECTORY / 'launch-dual.py'), *expected]
    if stage == 'dual-status':
        expected = ['status', engine['dual_attempt_directory'], engine['dual_request_sha256'], DUAL_MANIFEST_SHA256]
        if arguments != expected:
            raise graph.GraphError('dual status differs from exact retained generation')
        _transport_dual_runtime(engine)
        return [str(DUAL_PYTHON), '-B', str(DUAL_RUNTIME_DIRECTORY / 'launch-dual.py'), *expected]
    if stage in {'workspace-fingerprint-before', 'workspace-fingerprint-after'}:
        if len(arguments) != 2 or arguments[0] != 'workspace-fingerprint' or not re.fullmatch('[A-Za-z0-9_-]{8,80}', arguments[1]):
            raise graph.GraphError('exact authenticated run fingerprint required')
        actual = engine['data_dir'] / 'projects' / seed['project_id'] / 'workspaces' / arguments[1]
        return [engine['identity']['node']['path'], '--input-type=module', '-e', TRANSPORT_FINGERPRINT_SCRIPT,
            (engine['ge_root'] / 'packages/engine/dist/execution/workspace.js').as_uri(),
            str(Path(seed['root']) / '.graph/project.json'), str(actual)]
    if arguments[0] not in {'plan', 'plan-approve', 'plan-status', 'run', 'run-receipt'} or '--yes' in arguments:
        raise graph.GraphError('transport cannot create owner approval or call arbitrary GE command')
    return [engine['identity']['node']['path'], str(engine['ge_root'] / 'packages/engine/dist/cli.js'),
            '-C', seed['root'], *arguments]


def transport_launch(directory, owner, reservation_id):
    with _transport_session(directory, reservation_id) as directory:
        ledger, seed, subject = _transport_takeover(directory, owner, 'REVIEWED')
        engine = _transport_current(directory, ledger, seed, subject, approval=True)
        _transport_verification_capability(engine, engine['transport_derived_config'])
        # Owner D5: no Laya/Jev stage precedes planning; advice is never a dispatch input.
        engine = _transport_current(directory, ledger, seed, subject, approval=True)
        request, context = ledger['request'], ledger['launch_review_context']
        instruction = _worker_brief(directory, request, request['worker_brief_sha256'])
        objective = _worker_objective(request, instruction)
        step = _implementation_step(request, engine['transport_derived_config'], context['worker'], objective)
        ledger['steps_sha256'] = _retain_exact(directory, STEP_MANIFEST, [step])
        _checkpoint(directory, ledger)
        plan = _invoke(directory, ledger, engine, ['plan', objective, '--accept', request['acceptance'],
            '--provider', context['worker']['provider'], '--steps', str(_private_file(directory, STEP_MANIFEST))]
            + [part for check in context['verification']['required_check_ids'] or [] for part in ('--check', check)])
        validate_plan(plan, engine['transport_derived_config'], objective, request['acceptance'], context['worker'], step, context['verification'])
        ledger['plan_id'] = _plan_id(plan); _checkpoint(directory, ledger)
        _invoke(directory, ledger, engine, ['plan-approve', ledger['plan_id']], label='plan-approve')
        shown, ledger['plan_text_sha256'] = _plan_text(directory, ledger, 'plan-approve', planned=plan)
        ledger['ge_plan_sha256'] = graph.strict_json(shown)['planSha256']
        _checkpoint(directory, ledger)
        _transport_current(directory, ledger, seed, subject, approval=True)
        ledger['state'] = 'PLANNED'; _checkpoint(directory, ledger)
        return {'state': 'OWNER_APPROVAL_REQUIRED', 'plan': ledger['plan_id'], 'ge_plan_sha256': ledger['ge_plan_sha256'],
            'subject_sha256': graph.digest(subject), 'envelope_sha256': ledger['envelope_sha256'],
            'owner_command': [engine['identity']['node']['path'], str(engine['ge_root'] / 'packages/engine/dist/cli.js'),
                '-C', seed['root'], 'plan-approve', ledger['plan_id'], '--yes', '--expect', ledger['ge_plan_sha256']],
            'owner_environment': _ge_environment(engine), 'implementation_authority': False, 'completion_authority': False}


def transport_owner_approve(directory, owner, reservation_id):
    with _transport_session(directory, reservation_id) as directory:
        ledger, seed, subject = _transport_takeover(directory, owner, 'PLANNED')
        if ledger.get('owner_approval_sha256') is not None:
            raise graph.GraphError('owner approval already retained; do not repeat')
        engine = _transport_current(directory, ledger, seed, subject, approval=True)
        plan = _ledger_plan(directory, ledger)
        shown, shown_sha = _plan_text(directory, ledger, 'plan-approve', planned=plan)
        _invoke(directory, ledger, engine, ['plan-status', ledger['plan_id']], label='plan-status-owner-view')
        approved = _plan_approval_status(directory, ledger, 'plan-status-owner-view')
        record = {'kind': 'GRAPH_GE_OWNER_APPROVAL_V2', 'owner': owner, 'task': ledger['request']['task'],
            'dispatch_id': ledger['request']['dispatch_id'], 'plan_id': ledger['plan_id'],
            'plan_text_sha256': shown_sha, 'scope_sha256': ledger['scope_sha256'],
            'ge_plan_sha256': approved['planSha256'], 'ge_approval': approved,
            'recorded_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'forgeable_by_a_shell': True, 'completion_authority': False}
        _transport_current(directory, ledger, seed, subject, approval=True)
        ledger['owner_approval_sha256'] = _retain_exact(directory, OWNER_APPROVAL, record)
        ledger['state'] = 'PLANNED'; _checkpoint(directory, ledger)
        return {'state': 'OWNER_APPROVED', 'plan': ledger['plan_id'], 'ge_plan_sha256': ledger['ge_plan_sha256'],
                'owner_approval_sha256': ledger['owner_approval_sha256'], 'completion_authority': False}


def transport_run(directory, owner, reservation_id):
    with _transport_session(directory, reservation_id) as directory:
        ledger, seed, subject = _transport_takeover(directory, owner, 'PLANNED')
        if ledger.get('run_id') is not None or ledger.get('run_id_candidate') is not None:
            raise graph.GraphError('retained GE run requires reconciliation, never redispatch')
        engine = _transport_current(directory, ledger, seed, subject, approval=True)
        _transport_verification_capability(engine, engine['transport_derived_config'])
        request, context = ledger['request'], ledger['launch_review_context']
        plan = _ledger_plan(directory, ledger)
        objective = _worker_objective(request, _worker_brief(directory, request, request['worker_brief_sha256']))
        step = _retained_steps(directory, ledger, request, context, objective)
        validate_plan(plan, engine['transport_derived_config'], objective, request['acceptance'], context['worker'], step, context['verification'])
        approval = _owner_record(directory, ledger)
        _invoke(directory, ledger, engine, ['plan-status', ledger['plan_id']], label='plan-status-before-run')
        _plan_approval_status(directory, ledger, 'plan-status-before-run', owner_record=approval)
        _transport_current(directory, ledger, seed, subject, approval=True)
        result = _invoke(directory, ledger, engine, ['run', ledger['plan_id']])
        ledger['run_id'] = result.get('id') if isinstance(result, dict) else None
        _checkpoint(directory, ledger)
        receipt = _invoke(directory, ledger, engine, ['run-receipt', ledger['run_id']])
        _assert_approval_used(receipt, approval)
        validate_run_receipt(receipt, result, plan, seed['project_id'], engine['data_dir'])
        _assert_reviewed_worker(receipt, plan)
        _assert_worker_identities(receipt, plan, context['worker'], approval['ge_plan_sha256'])
        expected_root = engine['data_dir'] / 'projects' / seed['project_id'] / 'workspaces' / ledger['run_id']
        if result.get('workspace') != str(expected_root):
            raise graph.GraphError('actual GE run workspace differs from isolated project')
        fingerprint = _invoke(directory, ledger, engine, ['workspace-fingerprint', ledger['run_id']], label='workspace-fingerprint-before')
        expected_fingerprint = {'workspace': str(expected_root), 'snapshotHash': _verified_snapshot_hash(receipt, plan)}
        if fingerprint != expected_fingerprint:
            raise graph.GraphError('actual candidate bytes differ from GE verified snapshot')
        candidate = transport.capture_capsule(directory, owner, seed, expected_root, ledger['run_id'])
        if candidate != transport.capture_capsule(directory, owner, seed, expected_root, ledger['run_id']):
            raise graph.GraphError('GE output changed during repeated exact candidate capture')
        if _invoke(directory, ledger, engine, ['workspace-fingerprint', ledger['run_id']], label='workspace-fingerprint-after') != expected_fingerprint:
            raise graph.GraphError('verified GE bytes changed during candidate capture')
        ledger['run_receipt_sha256'] = _retain_exact(directory, 'graph-ge-run-receipt.json', receipt)
        candidate = {**candidate, 'ge_receipt_authenticated': True, 'subject_sha256': graph.digest(subject),
            'envelope_sha256': ledger['envelope_sha256'], 'owner_approval_sha256': ledger['owner_approval_sha256'],
            'dual_result_sha256': None, 'run_receipt_sha256': ledger['run_receipt_sha256']}
        _checkpoint(directory, ledger)
        with _bridge_lease(directory):
            _transport_current(directory, ledger, seed, subject, approval=True)
            # Capture once more after all external proof reads, before the last
            # current-source fence and journal write under the brief control lease.
            final_bytes = transport.capture_capsule(directory, owner, seed, expected_root, ledger['run_id'])
            if any(candidate.get(key) != value for key, value in final_bytes.items()
                   if key != 'ge_receipt_authenticated'):
                raise graph.GraphError('candidate bytes changed before terminal retention')
            ledger['candidate_sha256'] = _retain_exact(directory, 'graph-ge-candidate.json', candidate)
            ledger['state'] = 'CANDIDATE_REVIEW_REQUIRED'; _write(directory, LEDGER, ledger)
        return {'state': ledger['state'], 'candidate_path': str(_private_file(directory, 'graph-ge-candidate.json')),
            'candidate_sha256': ledger['candidate_sha256'], 'reserved_workspace_changed': False,
            'independent_capsule_review_required': True, 'implementation_authority': False, 'completion_authority': False}


def transport_status(directory, reservation_id):
    """Pure retained status; no GE/provider invocation and no implicit recovery."""
    directory = Path(directory)
    if not directory.exists() or not (directory / _transport_index(reservation_id)).exists():
        return {'state': 'NO_TRANSPORT_RECORD', 'ready_for_new_dispatch': False, 'primary_reservation_required': True}
    with _transport_session(directory, reservation_id) as directory:
        ledger = _read(directory, LEDGER)
        if ledger.get('state') == 'PREPARATION_INTENT':
            return {'state': 'RECONCILE_REQUIRED', 'automatic_retry': False, 'reason': 'preparation did not finish'}
        _transport_load(directory)
        learning = _transport_learning_history(directory, ledger)
        if learning:
            return {'state': 'RECONCILE_REQUIRED', 'phase': 'learning', 'learning': learning,
                    'automatic_retry': False, 'release_authority': False}
        return {**status(directory), 'reservation_id': reservation_id, 'learning': ledger.get('learning', {}),
                'automatic_retry': False, 'fresh_dispatch_requires_new_primary_reservation': True}


def transport_reconcile(directory, owner, reservation_id):
    """Classify retained terminal evidence; never infer exit from an absent PID."""
    with _transport_session(directory, reservation_id) as directory:
        ledger, seed, subject = _transport_load(directory, owner)
        learning = _transport_learning_history(directory, ledger)
        if learning:
            return {'state': 'RECONCILE_REQUIRED', 'phase': 'learning', 'learning': learning,
                    'automatic_retry': False, 'release_authority': False}
        if ledger.get('process') is not None:
            return {'state': 'RECONCILE_REQUIRED', 'process': ledger['process'],
                    'automatic_retry': False, 'release_authority': False}
        history = ledger.get('process_history')
        if not isinstance(history, list):
            raise graph.GraphError('transport process history is missing')
        for receipt in history:
            stage = receipt.get('stage')
            if (stage not in {*STAGES, 'dual-consult', 'workspace-fingerprint-before', 'workspace-fingerprint-after'}
                    or type(receipt.get('exit_code')) is not int):
                raise graph.GraphError('transport terminal history is incomplete')
            for suffix in ('stdout', 'stderr'):
                raw = _private_file(directory, 'graph-ge-' + stage + '.' + suffix).read_bytes()
                if len(raw) > MAX_OUTPUT or hashlib.sha256(raw).hexdigest() != receipt.get(suffix + '_sha256'):
                    raise graph.GraphError('transport terminal process log changed')
        # A retained terminal receipt is evidence of the registered owned child;
        # no missing/unregistered row or vanished PID is converted into success.
        transport.replay_projection(directory, owner, seed['projection'])
        return {'state': 'TERMINAL_REVIEW_REQUIRED', 'retained_state': ledger['state'],
                'automatic_retry': False, 'release_authority': False,
                'next': 'review retained failure/candidate; release unchanged reservation through primary controls; obtain a new independently reviewed primary reservation for new managed work'}


def _transport_cli(args):
    lesson_prepare = args.command == 'transport-learning-prepare'
    lesson_record = args.command == 'transport-learning-record'
    if ((args.learning_refs is not None and args.command != 'transport-prepare')
            or any(value is not None for value in (args.lesson_proposal, args.lesson_proposal_sha256, args.lesson_outcome)) and not lesson_prepare
            or any(value is not None for value in (args.lesson_request_id, args.lesson_response, args.lesson_response_sha256)) and not lesson_record):
        raise graph.GraphError('local learning flags apply only to their exact stage')
    if args.reservation is None:
        raise graph.GraphError('transport command requires exact primary reservation ID')
    if args.handoff is not None or args.expected_seq is not None or args.retry:
        raise graph.GraphError('transport cannot override primary task selection or retry a generation')
    if args.command == 'transport-status':
        if args.task_project_file is not None or args.task_project_sha256 is not None:
            raise graph.GraphError('task project inputs apply only to transport preparation')
        return transport_status(args.evidence_dir, args.reservation)
    if args.owner is None:
        raise graph.GraphError('transport mutation requires exact primary reservation owner')
    if lesson_prepare or lesson_record:
        forbidden = (args.paths, args.source_paths, args.verification_inputs, args.worker_instruction_file,
            args.worker_brief_sha256, args.launcher, args.launcher_sha256, args.reviewed_manifest,
            args.ge_data_dir, args.ge_root, args.check_ids, args.laya_service_directory,
            args.laya_service_receipt_sha256, args.reservation_request_sha256, args.task_project_file,
            args.task_project_sha256, args.launch_review_request_sha256, args.launch_review_sha256, args.launch_review_record_sha256)
        if any(value is not None for value in forbidden):
            raise graph.GraphError('local lesson review cannot replace transport authority inputs')
        if lesson_prepare:
            if any(value is None for value in (args.reviewer, args.lesson_proposal, args.lesson_proposal_sha256, args.lesson_outcome)):
                raise graph.GraphError('lesson preparation requires reviewer, exact proposal and outcome mode')
            return transport_learning_prepare(args.evidence_dir, args.owner, args.reviewer, args.reservation,
                args.lesson_proposal, args.lesson_proposal_sha256, args.lesson_outcome)
        if args.reviewer is not None or any(value is None for value in (args.lesson_request_id, args.lesson_response, args.lesson_response_sha256)):
            raise graph.GraphError('lesson record requires exact pending request and independent response')
        return transport_learning_record(args.evidence_dir, args.owner, args.reservation, args.lesson_request_id,
            args.lesson_response, args.lesson_response_sha256)
    if args.command == 'transport-prepare':
        required = (args.reviewer, args.reservation_request_sha256, args.source_paths,
            args.verification_inputs, args.worker_instruction_file, args.launcher, args.launcher_sha256,
            args.reviewed_manifest, args.ge_data_dir, args.ge_root, args.paths)
        if any(value is None for value in required):
            raise graph.GraphError('transport preparation requires exact sources, checks and runtime pins')
        return transport_prepare(args.evidence_dir, args.owner, args.reviewer, args.reservation,
            args.reservation_request_sha256, args.paths, args.source_paths, args.verification_inputs,
            args.worker_instruction_file, args.launcher, args.launcher_sha256, args.reviewed_manifest,
            args.ge_data_dir, args.ge_root, check_ids=args.check_ids,
            service_directory=args.laya_service_directory, service_receipt_sha256=args.laya_service_receipt_sha256,
            task_project_path=args.task_project_file, task_project_sha256=args.task_project_sha256,
            learning_refs=[_learning_reference(value) for value in args.learning_refs] if args.learning_refs is not None else None)
    # All later calls replay retained exact inputs; new caller values cannot
    # silently replace the approved profile, check catalogue, service or scope.
    if any(value is not None for value in (args.reviewer, args.reservation_request_sha256, args.paths,
        args.source_paths, args.verification_inputs, args.worker_instruction_file, args.worker_brief_sha256,
        args.launcher, args.launcher_sha256, args.reviewed_manifest, args.ge_data_dir, args.ge_root,
        args.check_ids, args.laya_service_directory, args.laya_service_receipt_sha256,
        args.task_project_file, args.task_project_sha256)):
        raise graph.GraphError('later transport stage must replay retained inputs without replacements')
    if args.command == 'transport-review-record':
        return transport_record_review(args.evidence_dir, args.owner, args.reservation,
            args.launch_review_request_sha256, args.launch_review_sha256)
    if any(value is not None for value in (args.launch_review_request_sha256, args.launch_review_sha256,
                                           args.launch_review_record_sha256)):
        raise graph.GraphError('review pins apply only to exact transport review record')
    if args.command == 'transport-launch':
        return transport_launch(args.evidence_dir, args.owner, args.reservation)
    if args.command == 'transport-owner-approve':
        return transport_owner_approve(args.evidence_dir, args.owner, args.reservation)
    if args.command == 'transport-run':
        return transport_run(args.evidence_dir, args.owner, args.reservation)
    if args.command == 'transport-feedback':
        return transport_feedback(args.evidence_dir, args.owner, args.reservation)
    if args.command == 'transport-reconcile':
        return transport_reconcile(args.evidence_dir, args.owner, args.reservation)
    if args.command == 'transport-cancel':
        with _transport_session(args.evidence_dir, args.reservation) as directory:
            _transport_load(directory, args.owner)
            return request_cancel(directory) or {'state': 'NO_OWNED_LIVE_PROCESS', 'automatic_retry': False}
    raise graph.GraphError('unknown reservation transport operation')


def _require_reservation_route():
    raise graph.GraphError('fresh managed work requires the reservation transport; legacy dev-GE launch and run stay retired')


def _transport_original_records(result, request):
    """Retain complete original released records; never synthesize timestamps."""
    fields = {'version', 'id', 'projectId', 'category', 'candidates', 'selected', 'baseline',
        'provider', 'modelVersion', 'policyVersion', 'confidence', 'mode', 'createdAt', 'evidence'}
    for provider in DECISION_KINDS:
        observation = result['observations'][provider]
        for record in observation['records']:
            evidence = record['evidence']; first = evidence['questionId'] == DECISION_QUESTION_IDS[0]
            expected = {'questionId', 'callId', 'stateHash', 'promotionVersion', 'promotionAuthority'} | ({'usage'} if first else set())
            if (set(record) != fields or set(evidence) != expected or record['version'] != '1.0.0'
                    or record['projectId'] != request['project_id']
                    or not isinstance(record['createdAt'], str)
                    or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{3})?Z', record['createdAt'])
                    or type(record['confidence']) not in (int, float) or not 0 <= record['confidence'] <= 1
                    or evidence['promotionVersion'] is not None or evidence['promotionAuthority'] != 'unverified'
                    or not isinstance(evidence['stateHash'], str) or not re.fullmatch('[0-9a-f]{64}', evidence['stateHash'])
                    or first and evidence['usage'] != {**observation['usage'], 'model': observation['observedModel']}):
                raise graph.GraphError('complete original shadow DecisionRecord metadata/accounting required')
    return result


def _transport_dual_terminal(attempt, request, expected):
    committed = graph.strict_json(_transport_private_bytes(attempt / 'COMMITTED.json'))
    raw = _transport_private_bytes(attempt / 'RESULT.json')
    if (set(committed) != {'kind', 'result_sha256', 'request_sha256', 'manifest_sha256'}
            or committed.get('kind') != 'BRIGHTPATH_DUAL_TERMINAL_V1'
            or graph.strict_json(raw) != expected or committed.get('result_sha256') != hashlib.sha256(raw).hexdigest()
            or committed.get('request_sha256') != graph.digest(request)
            or committed.get('manifest_sha256') != DUAL_MANIFEST_SHA256):
        raise graph.GraphError('dual terminal marker does not authenticate original Node result bytes')
    return raw


def _retain_original_bytes(directory, name, raw):
    if not isinstance(raw, bytes) or len(raw) > MAX_EVIDENCE:
        raise graph.GraphError('bounded original artifact bytes required')
    path = _private_file(directory, name)
    if path.exists():
        if _transport_private_bytes(path) != raw:
            raise graph.GraphError('retained original artifact bytes changed')
    else:
        descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(descriptor, 'wb') as stream:
            stream.write(raw); stream.flush(); os.fsync(stream.fileno())
    return hashlib.sha256(_transport_private_bytes(path)).hexdigest()


RESERVATION_COMPLETION_KIND = 'GRAPH_GE_RESERVATION_MANAGED_CANDIDATE_V1'
RESERVATION_PROOF_HASHES = frozenset({'scope_request_sha256', 'scope_review_sha256', 'scope_closure_sha256',
    'reservation_request_sha256', 'reservation_review_sha256', 'materializer_plan_sha256',
    'materializer_head_sha256', 'materializer_log_sha256', 'captured_candidate_sha256',
    'source_before_sha256', 'candidate_sha256', 'subject_sha256', 'envelope_sha256', 'dual_result_sha256',
    'run_receipt_sha256', 'ge_plan_sha256', 'owner_approval_sha256', 'launch_review_sha256',
    'launch_review_record_sha256', 'seed_sha256', 'workspace_sha256'})


def validate_reservation_completion_proof(proof, task):
    fields = RESERVATION_PROOF_HASHES | {'kind', 'task', 'scope', 'reservation_id', 'run', 'plan',
                                         'ge_revision', 'completion_authority'}
    if (not isinstance(proof, dict) or set(proof) != fields or proof['kind'] != RESERVATION_COMPLETION_KIND
            or proof['task'] != task or proof['completion_authority'] is not False):
        raise graph.GraphError('closed reservation/materializer completion proof required')
    for key in RESERVATION_PROOF_HASHES - {'dual_result_sha256'}:
        transport.sha(proof[key])
    if proof['dual_result_sha256'] is not None:  # Absent advice is never required.
        transport.sha(proof['dual_result_sha256'])
    for key in ('scope', 'reservation_id'):
        _transport_uuid(proof[key])
    if (not all(isinstance(proof[key], str) and re.fullmatch('[A-Za-z0-9_-]{8,80}', proof[key]) for key in ('run', 'plan'))
            or not isinstance(proof['ge_revision'], str) or not re.fullmatch('[0-9a-f]{40}', proof['ge_revision'])):
        raise graph.GraphError('reservation proof lacks exact GE run/plan/release identity')
    return proof


def _transport_materialized(directory, ledger, seed, candidate, claim, worker):
    """Historical producer replay: never touch a released/reused reserved clone."""
    from scripts.masterpiece import graph_reservations as reservations
    from scripts.masterpiece import graph_execution as execution
    expected = seed['projection']['claim']; request = claim['request_value']
    if (claim['id'] != ledger['reservation_id'] or claim['request_sha'] != ledger['request_sha256']
            or claim['id'] != expected['reservation_id'] or claim['request_sha'] != expected['request_sha256']
            or request['selection'] != expected['selection'] or request['owner'] != ledger['request']['owner']
            or request['selection']['node'] != ledger['request']['task']
            or request['selection']['source_binding'] != ledger['request']['source_sha256']
            or graph.digest(request['canonical_baseline']) != expected['canonical_snapshot_sha256']
            or graph.digest(request['workspace_baseline']) != expected['reserved_workspace_snapshot_sha256']
            or claim['response'] is None or claim['response']['response']['decision'] != 'ACCEPT'
            or claim['response']['response_sha256'] != expected['review_sha256']
            or claim['response']['response']['review_process']['sha256'] != expected['review_process_sha256']
            or len(claim['events']) < 2 or claim['events'][1]['sha'] != expected['event_head_sha256']):
        raise graph.GraphError('GE source subject differs from accepted primary reservation')
    reservations.process_proof(directory, request, claim['request_sha'], claim['response']['response'])
    captured = claim['candidate']
    if captured is None or worker is None:
        raise graph.GraphError('GE bytes need actual materializer and retained captured candidate')
    reservations.validate_candidate(captured, request, claim['request_sha'], claim['response']['response_sha256'])
    terminal = worker['terminal']
    if (worker['claim'] != claim or worker['reservation'] != claim['id']
            or worker['plan']['capsule'] != candidate['capsule'] or captured['capsule'] != candidate['capsule']
            or not isinstance(terminal, dict) or terminal.get('exit_code') != 0
            or terminal.get('quiescent') is not True or worker['intent'] is not None
            or worker['published'] != len(candidate['capsule']['changes'])
            or worker['result_sha'] != captured['workspace_sha256']
            or worker['group'] is None or (runtime.group_alive(worker['group']['pid'])
                and runtime.process_birth(worker['group']['pid']) in (None, worker['group']['birth']))):
        raise graph.GraphError('GE capsule lacks exact quiescent materializer terminal/capture chain')
    log = execution.log_identity(directory, worker['plan']['dispatch'])
    if log is None or log['sha256'] != terminal['log_sha256']:
        raise graph.GraphError('materializer terminal log changed after candidate capture')
    observation = {'kind': 'RESERVATION_WORKER_OBSERVATION_V1', 'reservation_id': claim['id'],
        'request_sha256': claim['request_sha'], 'workspace_root': request['workspace_baseline']['root'],
        'state': 'TERMINAL', 'evidence': {'plan_sha256': worker['plan_sha'], 'head_sha256': worker['head'],
        'dispatch': worker['plan']['dispatch'], 'outcome': 'MATERIALIZED_EXACT_CANDIDATE',
        'log_sha256': terminal['log_sha256']}}
    if captured['worker'] != observation:
        raise graph.GraphError('captured candidate names a different materializer terminal observation')
    return {'materializer_plan_sha256': worker['plan_sha'], 'materializer_head_sha256': worker['head'],
        'materializer_log_sha256': terminal['log_sha256'], 'captured_candidate_sha256': graph.digest(captured)}


def _transport_scope_match(task, candidate, descriptor, row):
    from scripts.masterpiece import graph_scopes
    if (descriptor.get('purpose') != 'IMPLEMENTATION' or descriptor.get('application') != 'MATCHES_PROPOSAL'
            or descriptor.get('reconciliations') != [] or row is None
            or any(row[key] != descriptor[target] for key, target in (
                ('request_sha', 'request_sha256'), ('response_sha', 'review_sha256'), ('closure_sha', 'closure_sha256')))
            or row['response'] is None or row['closure'] is None):
        return False
    request = graph.strict_json(row['request']); proposal = request['proposal']
    closure = graph.strict_json(row['closure'])
    if (proposal['task'] != task or descriptor.get('handoff') != proposal['handoff']
            or 'recovery' in request
            or not graph_scopes.policy.review(graph.strict_json(row['response']), request, row['request_sha'])
            or closure.get('application', closure.get('observed', {}).get('conformance', {})).get('state') != 'MATCHES_PROPOSAL'):
        return False
    # W and canonical C have different baseline/Git roots. Match all changed
    # target byte/mode identities; each scope independently validates dirty flags.
    keys = ('path', 'before', 'after', 'before_base64', 'after_base64')
    source = candidate['capsule']['changes']; applied = proposal['capsule']['changes']
    return (len(source) == len(applied)
        and sorted([{key: change[key] for key in keys} for change in source], key=lambda c: c['path'])
            == sorted([{key: change[key] for key in keys} for change in applied], key=lambda c: c['path']))


def _transport_retained_run(directory, ledger, seed, subject):
    """Replay retained launch/run custody after canonical source has advanced."""
    request, context = ledger['request'], ledger['launch_review_context']
    history = _learning_replay_history(directory, _transport_history(context), seed['projection'], current=False)
    _learning_brief_history(directory, request, history)
    refs = ledger['review_pins']; args = ledger['engine_arguments']
    if (ledger['state'] != 'CANDIDATE_REVIEW_REQUIRED' or ledger.get('process') is not None
            or context.get('runtime_identity') != ledger['runtime_identity']
            or context.get('reviewed_manifest_sha256') != ledger['reviewed_manifest_sha256']
            or context.get('ge_data_dir') != ledger['ge_data_dir']
            or context.get('reservation_transport', {}).get('subject') != subject
            or context['reservation_transport']['subject_sha256'] != graph.digest(subject)
            or context.get('consult') is not None
                and context['consult']['decision_profile_sha256'] != subject['decision_profile_sha256']
            or context.get('consult') is None
                and any(key in ledger for key in ('dual_request_sha256', 'dual_attempt_directory', 'dual_result_sha256'))):
        raise graph.GraphError('retained transport launch/source context changed')
    _validate_launch_review(directory, request, context, refs['request_sha256'], refs['response_sha256'],
                            record_sha256=refs['record_sha256'])
    envelope = _transport_bound(directory, 'graph-ge-envelope.json', ledger['envelope_sha256'])
    if envelope != transport.reviewed_envelope(subject, refs, refs):
        raise graph.GraphError('retained combined review no longer binds S and A')
    pins = {key: subject[key] for key in ('runtime_identity_sha256', 'launcher_sha256', 'ge_data_root',
        'providers_sha256', 'decision_profile_sha256', 'verification_selection_sha256', 'worker_brief_sha256')}
    if transport.source_subject(seed, subject['generation'], pins) != subject:
        raise graph.GraphError('retained S no longer binds exact source projection and reservation')
    # Existing runtime identity and read-only store checks are still mandatory.
    # No current selector, service start, GE command, Git or workspace mutation.
    engine = _reviewed_engine(directory, args['launcher_path'], args['launcher_sha256'], args['data_dir'],
        args['ge_root'], _config(), args['manifest_path'])
    if (context.get('project_id') != engine['config']['projectId']
            or engine['identity'] != ledger['runtime_identity']
            or graph.digest(engine['identity']) != subject['runtime_identity_sha256']
            or _hash_file(Path(__file__).resolve()) != subject['launcher_sha256']):
        raise graph.GraphError('retained GE runtime/source adapter identity changed')
    _task_project_retained_context(seed, subject, context, ledger['runtime_identity'], engine)
    consulted = context.get('consult') is not None  # Retired mandatory-consultation history only.
    engine.update(transport_seed=seed, transport_subject=subject, transport_directory=directory,
                  transport_dual_runtime=_transport_dual_runtime(engine) if consulted else None)
    dual = _transport_dual_replay(directory, ledger, subject, engine) if consulted else None
    instruction = _worker_brief(directory, request, request['worker_brief_sha256'])
    objective = _worker_objective(request, instruction)
    step = _retained_steps(directory, ledger, request, context, objective)
    plan = _ledger_plan(directory, ledger)
    config = {'projectId': seed['project_id'], 'tester': context['tester']}
    validate_plan(plan, config, objective, request['acceptance'], context['worker'], step, context['verification'])
    shown, captured_sha = _plan_text(directory, ledger, 'plan-approve', planned=plan)
    approval = _owner_record(directory, ledger)
    if captured_sha != ledger['plan_text_sha256'] or graph.strict_json(shown)['planSha256'] != approval['ge_plan_sha256']:
        raise graph.GraphError('retained exact owner plan differs')
    _plan_approval_status(directory, ledger, 'plan-status-owner-view', owner_record=approval)
    _plan_approval_status(directory, ledger, 'plan-status-before-run', owner_record=approval)
    run = graph.strict_json(_stage_stdout(directory, ledger, 'run'))
    receipt = _transport_bound(directory, 'graph-ge-run-receipt.json', ledger['run_receipt_sha256'])
    if receipt != graph.strict_json(_stage_stdout(directory, ledger, 'run-receipt')) or run.get('id') != ledger['run_id']:
        raise graph.GraphError('retained GE run/receipt process identity differs')
    _assert_approval_used(receipt, approval)
    validate_run_receipt(receipt, run, plan, seed['project_id'], engine['data_dir'])
    _assert_reviewed_worker(receipt, plan)
    _assert_worker_identities(receipt, plan, context['worker'], approval['ge_plan_sha256'])
    expected = {'workspace': run['workspace'], 'snapshotHash': _verified_snapshot_hash(receipt, plan)}
    if any(graph.strict_json(_stage_stdout(directory, ledger, stage)) != expected
           for stage in ('workspace-fingerprint-before', 'workspace-fingerprint-after')):
        raise graph.GraphError('GE verification fingerprint differs across retained capture')
    if _stored_runs(engine['data_dir'], seed['project_id'], plan['id']) != [receipt]:
        raise graph.GraphError('retained GE store changed after candidate capture')
    candidate = _transport_bound(directory, 'graph-ge-candidate.json', ledger['candidate_sha256'])
    fixed = {'kind': 'GE_RESERVATION_UNREVIEWED_BYTES_V1', 'projection_sha256': graph.digest(seed['projection']),
        'seed_sha256': graph.digest(seed), 'run_id': run['id'], 'workspace': run['workspace'],
        'ge_receipt_authenticated': True, 'independent_capsule_review_required': True,
        'implementation_authority': False, 'completion_authority': False, 'subject_sha256': graph.digest(subject),
        'envelope_sha256': ledger['envelope_sha256'], 'owner_approval_sha256': ledger['owner_approval_sha256'],
        'dual_result_sha256': ledger.get('dual_result_sha256'), 'run_receipt_sha256': ledger['run_receipt_sha256']}
    if (set(candidate) != set(fixed) | {'workspace_sha256', 'capsule'}
            or any(candidate[key] != value for key, value in fixed.items())):
        raise graph.GraphError('retained GE candidate capsule/proof binding changed')
    transport.sha(candidate['workspace_sha256'])
    _assert_reviewed_engine(engine)
    return candidate, receipt, dual


def _transport_completion_rows(directory):
    from scripts.masterpiece import graph_scopes
    from scripts.masterpiece import graph_reservations as reservations
    from scripts.masterpiece import graph_execution as execution
    with runtime.connect(directory) as db:
        return (reservations.rows(db), execution._reservation_workers(db), graph_scopes.rows(db))


def _transport_completion_proof(directory, task, implementation_scopes, *, reservation_id=None):
    """Exact historical GE→materializer→canonical scope join; no completion grant."""
    observations = transport_control_snapshot(directory)
    selected = [item for item in observations if reservation_id is None or item['reservation_id'] == reservation_id]
    before = _transport_completion_rows(directory) if selected else ([], [], [])
    claims, workers, scopes = ({row['id']: row for row in before[0]},
        {row['reservation']: row for row in before[1]}, {row['id']: row for row in before[2]})
    proofs = []
    for item in selected:
        with _transport_session(directory, item['reservation_id']):
            ledger = _read(directory, LEDGER)
            if ledger.get('request', {}).get('task') != task or ledger.get('state') != 'CANDIDATE_REVIEW_REQUIRED':
                continue
            ledger, seed, subject = _transport_load(directory)
            # Cheap byte matching first avoids replaying an unrelated completed
            # generation; matching bytes never replace any custody validation.
            candidate = _transport_bound(directory, 'graph-ge-candidate.json', ledger['candidate_sha256'])
            matches = [descriptor for descriptor in implementation_scopes
                       if _transport_scope_match(task, candidate, descriptor, scopes.get(descriptor['id']))]
            if not matches:
                continue
            if len(matches) != 1:
                raise graph.GraphError('GE capsule matches multiple applied canonical scopes')
            candidate, _, _ = _transport_retained_run(directory, ledger, seed, subject)
            claim = claims.get(item['reservation_id'])
            if claim is None:
                raise graph.GraphError('GE candidate lost primary reservation history')
            materialized = _transport_materialized(directory, ledger, seed, candidate, claim, workers.get(item['reservation_id']))
            scope = matches[0]
            proof = {'kind': RESERVATION_COMPLETION_KIND, 'task': task, 'scope': scope['id'],
                'scope_request_sha256': scope['request_sha256'], 'scope_review_sha256': scope['review_sha256'],
                'scope_closure_sha256': scope['closure_sha256'], 'reservation_id': ledger['reservation_id'],
                'reservation_request_sha256': ledger['request_sha256'],
                'reservation_review_sha256': claim['response']['response_sha256'], **materialized,
                'run': ledger['run_id'], 'plan': ledger['plan_id'], 'ge_revision': ledger['runtime_identity']['ge_revision'],
                'source_before_sha256': ledger['request']['source_sha256'], 'candidate_sha256': ledger['candidate_sha256'],
                'subject_sha256': ledger['subject_sha256'], 'envelope_sha256': ledger['envelope_sha256'],
                'dual_result_sha256': ledger.get('dual_result_sha256'), 'run_receipt_sha256': ledger['run_receipt_sha256'],
                'ge_plan_sha256': ledger['ge_plan_sha256'], 'owner_approval_sha256': ledger['owner_approval_sha256'],
                'launch_review_sha256': ledger['review_pins']['response_sha256'],
                'launch_review_record_sha256': ledger['review_pins']['record_sha256'], 'seed_sha256': ledger['seed_sha256'],
                'workspace_sha256': candidate['workspace_sha256'], 'completion_authority': False}
            proofs.append(validate_reservation_completion_proof(proof, task))
    if selected and (before != _transport_completion_rows(directory) or observations != transport_control_snapshot(directory)):
        raise graph.GraphError('GE materializer/scope/transport history changed during terminal proof replay')
    if len(proofs) > 1:
        raise graph.GraphError('multiple GE reservations match applied completion evidence')
    return proofs[0] if proofs else None


def transport_completion_provenance(directory, reservation_id):
    """Current independent completion/rejection joined to the retained GE chain.

    A proof prepared for C is not C's approval. This second boundary requires its
    actual accepted/rejected response and current canonical source/check replay.
    It returns data for the immutable observation producer, never learning labels.
    """
    from scripts.masterpiece import graph_completion as completion
    from scripts.masterpiece import graph_scopes
    directory = runtime.safe_directory(Path(directory))
    with _transport_session(directory, reservation_id):
        ledger, seed, subject = _transport_load(directory)
    task = ledger['request']['task']
    before = graph_controller.control_snapshot(directory)
    observed = completion.observe(directory)
    state = next((item for item in observed.get('tasks', []) if item.get('id') == task), None)
    if state is None or state.get('state') not in {'CURRENT_ENGINEERING_COMPLETION', 'REVIEW_REJECTED'}:
        raise graph.GraphError('reviewed outcome needs actual current independent completion or rejection')
    with runtime.connect(directory) as db:
        all_reviews = completion.rows(db)
        row = next((item for item in reversed(all_reviews) if item['task'] == task), None)
        scope_rows = graph_scopes.rows(db)
    if (row is None or row['response'] is None or state.get('request_id') != row['id']
            or state.get('request_sha256') != row['request_sha'] or state.get('review_sha256') != row['response_sha']):
        raise graph.GraphError('current outcome differs from actual canonical review row')
    request = graph.strict_json(row['request']); response = graph.strict_json(row['response'])
    completion.validate_request(request)
    completion.validate_response(response, request, row['request_sha'], current=True)
    if request['binding'] != observed['binding'] or request['task'] != task:
        raise graph.GraphError('independent completion is not current for this managed task')
    proof = _transport_completion_proof(directory, task, request['scopes'], reservation_id=reservation_id)
    if proof is None:
        raise graph.GraphError('independent completion lacks actual reservation/materializer/applied-scope provenance')
    if request.get('kind') == completion.AGENT_KIND:
        evidence = request['agent_evidence']
        if evidence != proof:
            raise graph.GraphError('independent AGENT review did not bind this exact managed candidate chain')
    elif request.get('kind') in {'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1'}:
        evidence = request['product_evidence']
    elif 'kind' not in request:
        # Exact existing _reviewed_outcome observation shape, not a new graph kind.
        evidence = {'kind': 'BRIGHTPATH_COMPLETION_REVIEW', 'state': state['state'],
            'request_sha256': row['request_sha'], 'review_sha256': row['response_sha'],
            'current_source_sha256': graph.digest(observed['binding'])}
    else:
        raise graph.GraphError('managed outcome has no supported typed engineering/product evidence')
    completion_kind = request.get('kind', 'BRIGHTPATH_COMPLETION_REVIEW')
    scope = next((item for item in scope_rows if item['id'] == proof['scope']), None)
    if scope is None:
        raise graph.GraphError('canonical applied scope disappeared during completion join')
    # Retain actual canonical check/attempt/report/log references. The typed
    # completion observer above already replays their real admission semantics.
    checks = {'attempts': request['attempts'], 'tests': request['tests'], 'binding': request['binding'],
              'typed_evidence': evidence, 'retained_attempts': _transport_check_records(directory, request['attempts'])}
    if (checks['retained_attempts'] != _transport_check_records(directory, request['attempts'])
            or completion.observe(directory) != observed
            or graph_controller.control_snapshot(directory) != before):
        raise graph.GraphError('canonical source/check/review changed during outcome provenance replay')
    with runtime.connect(directory) as db:
        if completion.rows(db) != all_reviews or graph_scopes.rows(db) != scope_rows:
            raise graph.GraphError('canonical scope/completion rows changed at terminal outcome fence')
    return {'kind': 'GE_RESERVATION_REVIEWED_OUTCOME_V1', 'dispatch_id': subject['dispatch_id'],
        'generation': subject['generation'], 'project_id': subject['ge_project_id'], 'task_id': task,
        'subject_sha256': ledger['subject_sha256'], 'approved_envelope_sha256': ledger['envelope_sha256'],
        'source_before_sha256': proof['source_before_sha256'], 'source_after_sha256': graph.digest(request['binding']),
        'run_id': proof['run'], 'candidate_sha256': proof['candidate_sha256'],
        'completion': {'kind': completion_kind, 'evidence_sha256': graph.digest(evidence), 'state': state['state'],
            'request_id': row['id'], 'request_sha256': row['request_sha'], 'review_sha256': row['response_sha']},
        'dual': None if ledger.get('dual_result_sha256') is None else {
            'directory': ledger['dual_attempt_directory'], 'request_sha256': ledger['dual_request_sha256'],
            'manifest_path': str(DUAL_RUNTIME_DIRECTORY / 'dual-runtime-manifest.json'),
            'manifest_sha256': DUAL_MANIFEST_SHA256, 'result_sha256': ledger['dual_result_sha256']},
        'proof': proof, 'source': request['binding'], 'checks': checks,
        'scope_row': scope, 'completion_row': row,
        'implementation_authority': False, 'completion_authority': False, 'label_authority': False}


def _transport_check_records(directory, attempts):
    retained = {row['id']: row for row in runtime.rows(directory)}
    result = []
    for identifier in sorted(set(attempts.values())):
        row = retained.get(identifier)
        if row is None or row['state'] != 'PASSED' or row['exit_code'] != 0:
            raise graph.GraphError('current completion check is missing or not passed')
        artifacts = {}
        for name, field in (('result.json', 'report_sha'), ('output.log', 'log_sha')):
            path = runtime.artifact(directory, row, name)
            raw = _transport_canonical_check_bytes(directory, row, name, row[field])
            artifacts[name] = {'path': str(path), 'sha256': row[field], 'size_bytes': len(raw)}
        result.append({'attempt': row, 'artifacts': artifacts})
    if not result:
        raise graph.GraphError('current completion has no actual check attempts')
    return result


LEARNING_RUNTIME_DIRECTORY = Path('/Users/milto/Library/Application Support/BrightPath/handoff-codex-2026-09-30/codex-recovery-20260930/two-team-reviewed-learning-preparation-v1')
LEARNING_MANIFEST_SHA256 = 'fd86d9aec38a7a4a7e73b3a43e6d2640a7229d3f12993fc67eeefc704a64b5c2'


def _transport_learning_runtime(engine):
    path = LEARNING_RUNTIME_DIRECTORY / 'producer-manifest.json'
    manifest = graph.strict_json(_transport_private_bytes(path, LEARNING_MANIFEST_SHA256))
    if (set(manifest) != {'kind', 'producer', 'adapter', 'node'}
            or manifest['kind'] != 'BRIGHTPATH_REVIEWED_LEARNING_PRODUCER_V1'
            or manifest['node'] != {'realpath': engine['identity']['node']['path'],
                                    'sha256': engine['identity']['node']['sha256']}):
        raise graph.GraphError('exact reviewed learning producer/runtime required')
    for key in ('producer', 'adapter'):
        if set(manifest[key]) != {'path', 'sha256'}:
            raise graph.GraphError('closed learning source pin required')
        _transport_private_bytes(Path(manifest[key]['path']), manifest[key]['sha256'])
    return manifest


def _transport_learning_request(directory, ledger, provenance):
    """Retain original SQL bytes and exact canonical check references privately."""
    if provenance['dual'] is None:
        raise graph.GraphError('dispatch retained no advisory consultation; there are no decision records to export')
    key = provenance['completion']['request_sha256']
    transport.sha(key)
    name = lambda role: 'graph-ge-learning-' + key + '-' + role + '.json'
    values = {'source': _json_bytes(provenance['source']), 'checks': _json_bytes(provenance['checks']),
        'scope_request': provenance['scope_row']['request'].encode(),
        'scope_review': provenance['scope_row']['response'].encode(),
        'scope_closure': provenance['scope_row']['closure'].encode(),
        'completion_request': provenance['completion_row']['request'].encode(),
        'completion_response': provenance['completion_row']['response'].encode(),
        'completion_proof': _json_bytes(provenance['proof'])}
    artifacts = [{'role': role, 'path': str(_private_file(directory, name(role))),
                  'sha256': _retain_original_bytes(directory, name(role), raw)} for role, raw in values.items()]
    for role, filename, expected in [('run', 'graph-ge-run-receipt.json', ledger['run_receipt_sha256']),
                                    ('candidate', 'graph-ge-candidate.json', ledger['candidate_sha256'])]:
        _transport_private_bytes(_private_file(directory, filename), expected)
        artifacts.append({'role': role, 'path': str(_private_file(directory, filename)), 'sha256': expected})
    request = {key: provenance[key] for key in ('dispatch_id', 'generation', 'project_id', 'task_id', 'subject_sha256',
        'approved_envelope_sha256', 'source_before_sha256', 'source_after_sha256', 'run_id', 'candidate_sha256', 'completion', 'dual')}
    request.update(kind='BRIGHTPATH_REVIEWED_LEARNING_REQUEST_V1', evidence_root=str(directory), artifacts=artifacts)
    raw = _json_bytes(request)
    reference = _retain_original_bytes(directory, name('request'), raw)
    return request, str(_private_file(directory, name('request'))), reference


def _transport_learning_result(directory, ledger, request, request_sha, result):
    identifier = graph.digest({'request_sha256': request_sha, 'producer_manifest_sha256': LEARNING_MANIFEST_SHA256})
    output = directory / ('ge-learning-' + ledger['dispatch_uuid'])
    event_path = output / ('learning-' + identifier + '.json')
    expected = {'event_id': identifier, 'event_path': str(event_path), 'type': 'learning.external-claim-unverified',
        'status': 'UNVERIFIED_EXTERNAL_CLAIM', 'observation_count': 6, 'memory_accepted': False,
        'routing_promoted': False, 'completion_authority': False, 'label_authority': False}
    if (not isinstance(result, dict) or set(result) != set(expected) | {'event_sha256'}
            or any(result[key] != value for key, value in expected.items())):
        raise graph.GraphError('learning output changed observation-only authority or request identity')
    event = graph.strict_json(_transport_private_bytes(event_path, result['event_sha256']))
    if (set(event) != {'type', 'event_id', 'status', 'request_sha256', 'producer_manifest_sha256', 'provenance',
            'records', 'evaluation_draft', 'memory_accepted', 'routing_promoted', 'completion_authority',
            'label_authority', 'canonical_join_authority'}
            or event['provenance'] != request or event['request_sha256'] != request_sha
            or event['producer_manifest_sha256'] != LEARNING_MANIFEST_SHA256
            or any(event[key] != expected[key] for key in ('event_id', 'type', 'status', 'memory_accepted',
                'routing_promoted', 'completion_authority', 'label_authority'))
            or event['canonical_join_authority'] != 'bridge-current-independent-review'
            or not isinstance(event['records'], list) or len(event['records']) != 6
            or len(event.get('evaluation_draft', {}).get('observations', [])) != 6):
        raise graph.GraphError('learning artifact lost exact reviewed observation provenance')
    dual = _transport_bound(directory, 'graph-ge-dual-result.json', ledger['dual_result_sha256'])
    records = [record for provider in DECISION_KINDS for record in dual['observations'][provider]['records']]
    if event['records'] != records:
        raise graph.GraphError('learning artifact replaced original dual DecisionRecords')
    return result


def _transport_learning_invoke(directory, ledger, engine, request_path, request_sha, manifest):
    """One fixed read-only exporter child, journalled in the existing dispatch."""
    before = graph.strict_json(_json_bytes(ledger))
    entries = ledger.setdefault('learning', {})
    if any(item.get('state') != 'TERMINAL' for item in entries.values()):
        raise graph.GraphError('another learning exporter remains registered; no overlapping child')
    if request_sha in entries:
        raise graph.GraphError('learning process already registered; inspect retained terminal result, never repeat an uncertain child')
    output = directory / ('ge-learning-' + ledger['dispatch_uuid'])
    if not output.exists():
        output.mkdir(mode=0o700)
    runtime.safe_directory(output)
    command, environment = _transport_learning_command(engine, request_path, request_sha, output, manifest)
    entry = {'state': 'INTENT', 'request_sha256': request_sha, 'manifest_sha256': LEARNING_MANIFEST_SHA256,
             'argv_sha256': graph.digest(command), 'process': None}
    birth = runtime.process_birth(os.getpid())
    if not birth:
        raise graph.GraphError('learning controller birth unavailable')
    prior = ledger.get('controller', {})
    if prior.get('pid') != os.getpid() and runtime.bridge_controller_alive(ledger):
        raise graph.GraphError('another owned controller still holds this transport')
    with _bridge_lease(directory):
        if _read(directory, LEDGER) != before:
            raise graph.GraphError('transport changed before exclusive learning intent')
        ledger['controller'] = {'pid': os.getpid(), 'birth': birth}
        entries[request_sha] = entry
        _write(directory, LEDGER, ledger)
    paths = [_private_file(directory, 'graph-ge-learning-' + request_sha + '.' + suffix) for suffix in ('stdout', 'stderr')]
    if any(path.exists() for path in paths):
        raise graph.GraphError('learning logs already exist; retained process reconciliation required')
    _transport_learning_runtime(engine); _assert_reviewed_engine(engine)
    child = None
    try:
        with open(paths[0], 'xb', buffering=0) as out, open(paths[1], 'xb', buffering=0) as err:
            os.chmod(paths[0], 0o600); os.chmod(paths[1], 0o600)
            child = subprocess.Popen(command, cwd=output, env=environment, stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True, close_fds=True)
            birth = runtime.process_birth(child.pid)
            entry.update(state='RUNNING', process={'pid': child.pid, 'group': child.pid, 'birth': birth})
            _checkpoint(directory, ledger)
            if not birth:
                raise graph.GraphError('learning exporter birth unavailable; retained process reconciliation required')
            readers = selectors.DefaultSelector(); sizes = [0, 0]
            readers.register(child.stdout, selectors.EVENT_READ, (out, 0))
            readers.register(child.stderr, selectors.EVENT_READ, (err, 1))
            try:
                while readers.get_map():
                    if _cancel_requested(directory, ledger):
                        runtime.stop_owned_worker(child, child.pid)
                        raise graph.GraphError('learning exporter cancelled; inspect retained immutable effects')
                    for key, _ in readers.select(timeout=0.5):
                        stream, index = key.data; chunk = os.read(key.fileobj.fileno(), 65536)
                        if not chunk:
                            readers.unregister(key.fileobj); key.fileobj.close(); continue
                        sizes[index] += len(chunk)
                        if sizes[index] > MAX_OUTPUT:
                            runtime.stop_owned_worker(child, child.pid)
                            raise graph.GraphError('learning exporter exceeded bounded output')
                        stream.write(chunk)
                code = child.wait()
            finally:
                readers.close()
            if runtime.group_alive(child.pid):
                raise graph.GraphError('learning exporter descendants remain live; reconcile retained group')
    except BaseException:
        # Preserve the registered handle or uncertain INTENT. Do not invent an
        # exit or relaunch if publication/checkpoint/I/O/interrupt failed.
        entry['state'] = 'RECONCILE_REQUIRED'
        if child is not None and entry.get('process') is None:
            entry['process'] = {'pid': child.pid, 'group': child.pid, 'birth': None}
        try:
            _checkpoint(directory, ledger)
        except BaseException:
            pass  # Existing durable INTENT/RUNNING still fences this generation.
        raise
    entry['terminal_process'] = {**entry['process'], 'exit_code': code, 'quiescent': True}
    entry.update(state='TERMINAL', process=None, exit_code=code,
        stdout_sha256=hashlib.sha256(paths[0].read_bytes()).hexdigest(), stderr_sha256=hashlib.sha256(paths[1].read_bytes()).hexdigest())
    _checkpoint(directory, ledger)
    _transport_learning_runtime(engine); _assert_reviewed_engine(engine)
    if code:
        raise graph.GraphError('reviewed learning exporter failed; no label or retry authority')
    return graph.strict_json(_transport_private_bytes(paths[0], entry['stdout_sha256']))


def transport_feedback(directory, owner, reservation_id):
    """Publish only an immutable UNVERIFIED_EXTERNAL_CLAIM after actual C review."""
    handoffs.owner_name(owner); directory = runtime.safe_directory(Path(directory))
    provenance = transport_completion_provenance(directory, reservation_id)
    with _transport_session(directory, reservation_id):
        ledger, seed, subject = _transport_load(directory, owner)
        args = ledger['engine_arguments']
        engine = _reviewed_engine(directory, args['launcher_path'], args['launcher_sha256'], args['data_dir'],
            args['ge_root'], _config(), args['manifest_path'])
        manifest = _transport_learning_runtime(engine)
        request, request_path, request_sha = _transport_learning_request(directory, ledger, provenance)
    # Immutable artifact writes do not grant authority; current C replay follows.
    if transport_completion_provenance(directory, reservation_id) != provenance:
        raise graph.GraphError('canonical outcome changed before learning exporter')
    with _transport_session(directory, reservation_id):
        ledger, _, _ = _transport_load(directory, owner)
        if _transport_learning_history(directory, ledger):
            raise graph.GraphError('registered learning process is unresolved; no automatic repeat')
        prior = ledger.get('learning', {}).get(request_sha)
        if prior is not None:
            if prior.get('state') != 'TERMINAL' or prior.get('exit_code') != 0 or prior.get('process') is not None:
                raise graph.GraphError('registered learning process requires terminal reconciliation; no automatic repeat')
            path = _private_file(directory, 'graph-ge-learning-' + request_sha + '.stdout')
            result = graph.strict_json(_transport_private_bytes(path, prior['stdout_sha256']))
            _transport_private_bytes(_private_file(directory, 'graph-ge-learning-' + request_sha + '.stderr'), prior['stderr_sha256'])
        else:
            result = _transport_learning_invoke(directory, ledger, engine, request_path, request_sha, manifest)
        _transport_learning_result(directory, ledger, request, request_sha, result)
    with _transport_session(directory, reservation_id):
        ledger, _, _ = _transport_load(directory, owner)
        _transport_learning_runtime(engine); _assert_reviewed_engine(engine)
        _transport_learning_result(directory, ledger, request, request_sha, result)
    with runtime.lease(directory, reservation_operation=True):
        if transport_completion_provenance(directory, reservation_id) != provenance:
            raise graph.GraphError('canonical outcome changed during learning export; retained event remains unverified')
        with _transport_session(directory, reservation_id):
            current = _read(directory, LEDGER)
            if current != ledger:
                raise graph.GraphError('learning journal changed at terminal retention')
            ledger['learning'][request_sha]['result'] = result
            _write(directory, LEDGER, ledger)
    return {**result, 'request_sha256': request_sha, 'canonical_completion_authority': False}


def _transport_learning_command(engine, request_path, request_sha, output, manifest):
    command = [engine['identity']['node']['path'], manifest['producer']['path'], 'record', request_path,
        request_sha, str(LEARNING_RUNTIME_DIRECTORY / 'producer-manifest.json'), LEARNING_MANIFEST_SHA256, str(output)]
    return command, {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'C', 'LC_ALL': 'C', 'NO_COLOR': '1'}


def _transport_canonical_check_bytes(directory, attempt, name, expected):
    """Honor actual runtime receipt custody:0644 files under owned private dirs.

    This is deliberately separate from strict0600 private input/adapter guards.
    Canonical producers inherit022; their immutable raw hashes remain authority.
    """
    if name not in {'result.json', 'output.log'}:
        raise graph.GraphError('closed canonical check artifact name required')
    transport.sha(expected)
    root = runtime.safe_directory(Path(directory))
    path = runtime.artifact(root, attempt, name)
    parents = (root, runtime.safe_directory(path.parent))
    directories = [(p.stat().st_dev, p.stat().st_ino, p.stat().st_mode, p.stat().st_uid) for p in parents]
    if path != path.resolve(strict=True):
        raise graph.GraphError('canonical check artifact has a path alias')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        before = os.fstat(stream.fileno())
        if (not stat.S_ISREG(before.st_mode) or before.st_uid != os.getuid() or before.st_nlink != 1
                or before.st_size > MAX_EVIDENCE):
            raise graph.GraphError('unsafe canonical check artifact')
        raw = stream.read(MAX_EVIDENCE + 1); after = os.fstat(stream.fileno())
    current = path.lstat()
    identity = lambda value: (value.st_dev, value.st_ino, value.st_mode, value.st_uid, value.st_nlink,
                              value.st_size, value.st_mtime_ns, value.st_ctime_ns)
    if (identity(before) != identity(after) or identity(after) != identity(current)
            or len(raw) != before.st_size or hashlib.sha256(raw).hexdigest() != expected):
        raise graph.GraphError('canonical check artifact changed from exact binding')
    for parent, witness in zip(parents, directories):
        runtime.safe_directory(parent); info = parent.stat()
        if (info.st_dev, info.st_ino, info.st_mode, info.st_uid) != witness:
            raise graph.GraphError('canonical check artifact private parent changed')
    return raw


def _transport_learning_history(directory, ledger):
    """Read-only journal custody; unknown birth/exit never becomes safe terminal."""
    entries = ledger.get('learning', {})
    if not isinstance(entries, dict):
        raise graph.GraphError('learning process journal is malformed')
    pending = []
    for request_sha, entry in entries.items():
        transport.sha(request_sha)
        if not isinstance(entry, dict):
            raise graph.GraphError('learning process entry is malformed')
        if entry.get('state') != 'TERMINAL':
            pending.append({'request_sha256': request_sha, 'state': 'RECONCILE_REQUIRED',
                            'retained_state': entry.get('state'), 'process': entry.get('process')})
            continue
        terminal = entry.get('terminal_process')
        if (entry.get('process') is not None or type(entry.get('exit_code')) is not int
                or not isinstance(terminal, dict) or set(terminal) != {'pid', 'group', 'birth', 'exit_code', 'quiescent'}
                or type(terminal['pid']) is not int or terminal['pid'] <= 1 or terminal['group'] != terminal['pid']
                or not isinstance(terminal['birth'], str) or not terminal['birth']
                or terminal['exit_code'] != entry['exit_code'] or terminal['quiescent'] is not True):
            raise graph.GraphError('learning terminal lacks actual process identity and quiescence')
        if (runtime.group_alive(terminal['group'])
                and runtime.process_birth(terminal['pid']) in (None, terminal['birth'])):
            pending.append({'request_sha256': request_sha, 'state': 'RECONCILE_REQUIRED',
                            'retained_state': 'TERMINAL_GROUP_UNRESOLVED', 'process': terminal})
            continue
        for suffix in ('stdout', 'stderr'):
            _transport_private_bytes(_private_file(directory, 'graph-ge-learning-' + request_sha + '.' + suffix),
                                     entry[suffix + '_sha256'])
    return pending

# Local advisory learning uses the existing transport journal. It never changes
# GE memory, evaluation labels, routing, or canonical completion authority.
LOCAL_LEARNING_LIMIT = 32
LOCAL_HISTORY_LIMIT = 4


def _learning_text(value, limit, *, empty=False):
    if (not isinstance(value, str) or len(value.encode('utf-8')) > limit
            or not empty and not value.strip()
            or any(ord(char) < 32 and char not in '\n\t' for char in value)):
        raise graph.GraphError('bounded local learning text required')
    return value


def _learning_proposal(value):
    fields = {'kind', 'action', 'reason', 'local_lesson', 'worker_guidance', 'applicability'}
    if (not isinstance(value, dict) or set(value) != fields
            or value['kind'] != 'GE_LOCAL_LESSON_PROPOSAL_V1'
            or value['action'] not in {'REUSE', 'REVOKE'}):
        raise graph.GraphError('closed local advisory lesson proposal required')
    _learning_text(value['reason'], 1000)
    _learning_text(value['local_lesson'], 1800, empty=value['action'] == 'REVOKE')
    _learning_text(value['worker_guidance'], 700, empty=True)
    applies = value['applicability']
    if value['action'] == 'REVOKE':
        if value['local_lesson'] or value['worker_guidance'] or applies != {}:
            raise graph.GraphError('revocation cannot introduce replacement advice')
        return value
    if (not isinstance(applies, dict) or set(applies) != {'task_ids', 'source_inputs'}
            or not isinstance(applies['task_ids'], list) or not 1 <= len(applies['task_ids']) <= 8
            or any(not isinstance(task, str) or re.fullmatch(r'[A-Z][A-Z0-9-]{0,127}', task) is None
                   for task in applies['task_ids'])
            or applies['task_ids'] != sorted(set(applies['task_ids']))
            or not isinstance(applies['source_inputs'], dict) or not 1 <= len(applies['source_inputs']) <= 8):
        raise graph.GraphError('exact task IDs and source input hashes required for applicability')
    for path, digest in applies['source_inputs'].items():
        transport._source_path(path); transport.sha(digest)
    return value


def _learning_name(identifier, role):
    _transport_uuid(identifier)
    if role not in {'request', 'response', 'record', 'outcome'}:
        raise graph.GraphError('closed local learning artifact role required')
    return 'graph-ge-local-learning-' + identifier + '-' + role + '.json'


def _learning_artifact(directory, path, expected):
    """Exact retained evidence only; logs remain private and are never prompts."""
    transport.sha(expected)
    root = runtime.safe_directory(Path(directory)); path = Path(path)
    if not path.is_absolute() or path == root or not path.is_relative_to(root) or path != path.resolve(strict=True):
        raise graph.GraphError('local learning artifact escapes retained evidence')
    runtime.safe_directory(path.parent)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        before = os.fstat(stream.fileno())
        if (not stat.S_ISREG(before.st_mode) or before.st_uid != os.getuid() or before.st_nlink != 1
                or stat.S_IMODE(before.st_mode) not in {0o600, 0o644} or before.st_size > MAX_EVIDENCE):
            raise graph.GraphError('unsafe local learning artifact custody')
        raw = stream.read(MAX_EVIDENCE + 1); after = os.fstat(stream.fileno())
    identity = lambda st: (st.st_dev, st.st_ino, st.st_mode, st.st_size, st.st_mtime_ns, st.st_ctime_ns)
    if (identity(before) != identity(after) or identity(after) != identity(path.lstat())
            or len(raw) != before.st_size or hashlib.sha256(raw).hexdigest() != expected):
        raise graph.GraphError('local learning artifact changed')
    return raw


def _learning_outcome_replay(directory, value):
    fields = {'kind', 'reservation_id', 'dispatch_id', 'generation', 'task_id', 'source_sha256',
              'subject_sha256', 'state', 'completion', 'process_history', 'artifacts',
              'implementation_authority', 'completion_authority', 'label_authority'}
    if (not isinstance(value, dict) or set(value) != fields
            or value['kind'] != 'GE_LOCAL_OUTCOME_OBSERVATION_V1'
            or value['state'] not in {'CURRENT_ENGINEERING_COMPLETION', 'REVIEW_REJECTED', 'STAGE_FAILED', 'STAGE_CANCELLED'}
            or value['generation'] != 1
            or any(value[key] is not False for key in ('implementation_authority', 'completion_authority', 'label_authority'))
            or not isinstance(value['artifacts'], list) or not value['artifacts'] or len(value['artifacts']) > 128):
        raise graph.GraphError('closed factual local outcome observation required')
    _transport_uuid(value['reservation_id'])
    for key in ('source_sha256', 'subject_sha256'):
        transport.sha(value[key])
    canonical = value['state'] in {'CURRENT_ENGINEERING_COMPLETION', 'REVIEW_REJECTED'}
    if (canonical != (value['completion'] is not None)
            or canonical and (not isinstance(value['completion'], dict) or value['completion'].get('state') != value['state'])):
        raise graph.GraphError('outcome cannot invent or relabel completion')
    if not isinstance(value['process_history'], list):
        raise graph.GraphError('actual retained process history required')
    names = []
    for ref in value['artifacts']:
        if not isinstance(ref, dict) or set(ref) != {'path', 'sha256'} or ref['path'] in names:
            raise graph.GraphError('unique exact outcome artifact references required')
        names.append(ref['path']); _learning_artifact(directory, ref['path'], ref['sha256'])
    return value


def _learning_outcome(directory, reservation_id, mode):
    """Capture current canonical join once, or honest known terminal failure.

    Historical replay reads these exact retained artifacts, not a new CURRENT
    completion observation after unrelated subsequent source changes.
    """
    if mode not in {'canonical', 'terminal'}:
        raise graph.GraphError('local learning outcome must be canonical or terminal')
    provenance = transport_completion_provenance(directory, reservation_id) if mode == 'canonical' else None
    with _transport_session(directory, reservation_id):
        ledger, seed, subject = _transport_load(directory)
        if ledger.get('process') is not None or _transport_learning_history(directory, ledger):
            raise graph.GraphError('unresolved process cannot become a terminal learning observation')
        if runtime.bridge_controller_alive(ledger) and ledger.get('controller', {}).get('pid') != os.getpid():
            raise graph.GraphError('live transport controller still owns outcome')
        artifacts = []
        add = lambda path, sha: artifacts.append({'path': str(path), 'sha256': sha})
        for name, key in (('graph-ge-seed.json', 'seed_sha256'), ('graph-ge-subject.json', 'subject_sha256')):
            add(_private_file(directory, name), ledger[key])
        history = ledger.get('process_history', [])
        if provenance is not None:
            learning_request, path, request_sha = _transport_learning_request(directory, ledger, provenance)
            entry = ledger.get('learning', {}).get(request_sha)
            if not isinstance(entry, dict) or entry.get('state') != 'TERMINAL' or entry.get('exit_code') != 0:
                raise graph.GraphError('canonical lesson requires the existing completed feedback export')
            result = entry.get('result')
            _transport_learning_result(directory, ledger, learning_request, request_sha, result)
            add(path, request_sha); add(result['event_path'], result['event_sha256'])
            for ref in learning_request['artifacts']:
                add(ref['path'], ref['sha256'])
            for check in provenance['checks']['retained_attempts']:
                for ref in check['artifacts'].values():
                    add(ref['path'], ref['sha256'])
            state, completion = provenance['completion']['state'], provenance['completion']
        else:
            state, completion = ledger['state'], None
            if state not in {'STAGE_FAILED', 'STAGE_CANCELLED'} or not history or ledger.get('last_process') != history[-1]:
                raise graph.GraphError('only proven failed/cancelled stage receipts are terminal observations')
            last = history[-1]
            if (type(last.get('exit_code')) is not int or type(last.get('pid')) is not int
                    or last['pid'] <= 1 or runtime.group_alive(last['pid'])
                    or state == 'STAGE_FAILED' and not last['exit_code']
                    or state == 'STAGE_CANCELLED' and last.get('cancelled') is not True):
                raise graph.GraphError('unknown, live or successful stage is not a failure observation')
            for receipt in history:
                stage = receipt.get('stage')
                if stage not in {*STAGES, 'dual-consult', 'workspace-fingerprint-before', 'workspace-fingerprint-after'}:
                    raise graph.GraphError('unknown retained failure stage')
                if type(receipt.get('exit_code')) is not int:
                    raise graph.GraphError('failure history lacks terminal exit')
                for suffix in ('stdout', 'stderr'):
                    add(_private_file(directory, 'graph-ge-' + stage + '.' + suffix), receipt[suffix + '_sha256'])
        # A state observation is factual. It does not synthesize DecisionRecords,
        # evaluation labels, checks or a completion from a failed process.
        value = {'kind': 'GE_LOCAL_OUTCOME_OBSERVATION_V1', 'reservation_id': reservation_id,
            'dispatch_id': ledger['request']['dispatch_id'], 'generation': ledger['generation'],
            'task_id': ledger['request']['task'], 'source_sha256': ledger['request']['source_sha256'],
            'subject_sha256': ledger['subject_sha256'], 'state': state, 'completion': completion,
            'process_history': history, 'artifacts': sorted({ref['path']: ref for ref in artifacts}.values(), key=lambda r: r['path']),
            'implementation_authority': False, 'completion_authority': False, 'label_authority': False}
        _learning_outcome_replay(directory, value)
        return value


def _learning_response(response, request, request_sha):
    fields = {'kind', 'request_id', 'request_sha256', 'reviewer', 'decision', 'evidence', 'limitations'}
    if (not isinstance(response, dict) or set(response) != fields
            or response['kind'] != 'GE_LOCAL_LESSON_REVIEW_V1'
            or response['request_id'] != request['id'] or response['request_sha256'] != request_sha
            or response['reviewer'] != request['reviewer'] or response['reviewer'] == request['owner']
            or response['decision'] not in {'ACCEPT', 'REJECT'}):
        raise graph.GraphError('exact independent local lesson response required')
    _learning_text(response['evidence'], 2000); _learning_text(response['limitations'], 1000)
    return response


def _learning_record(directory, reference):
    if not isinstance(reference, dict) or set(reference) != {'reservation_id', 'request_id', 'record_sha256'}:
        raise graph.GraphError('closed local lesson reference required')
    _transport_uuid(reference['reservation_id']); _transport_uuid(reference['request_id'])
    record = _transport_bound(directory, _learning_name(reference['request_id'], 'record'), reference['record_sha256'])
    if (set(record) != {'kind', 'request_id', 'request_sha256', 'response_sha256', 'previous_record_sha256', 'advisory_only'}
            or record['kind'] != 'GE_LOCAL_LESSON_RECORD_V1' or record['request_id'] != reference['request_id']
            or record['advisory_only'] is not True):
        raise graph.GraphError('closed local lesson record required')
    request = _transport_bound(directory, _learning_name(reference['request_id'], 'request'), record['request_sha256'])
    if (set(request) != {'kind', 'id', 'owner', 'reviewer', 'reservation_id', 'dispatch_id', 'generation',
                         'previous_record_sha256', 'outcome_mode', 'outcome', 'proposal'}
            or request['kind'] != 'GE_LOCAL_LESSON_REVIEW_REQUEST_V1'
            or request['id'] != reference['request_id'] or request['reservation_id'] != reference['reservation_id']
            or request['outcome_mode'] not in {'canonical', 'terminal', 'retained'}
            or request['generation'] != 1 or request['previous_record_sha256'] != record['previous_record_sha256']):
        raise graph.GraphError('lesson request differs from retained record/dispatch')
    handoffs.owner_name(request['owner']); handoffs.owner_name(request['reviewer'])
    if request['owner'] == request['reviewer']:
        raise graph.GraphError('lesson review must be independent')
    _learning_proposal(request['proposal']); _learning_outcome_replay(directory, request['outcome'])
    if (request['outcome']['reservation_id'] != request['reservation_id']
            or request['outcome']['dispatch_id'] != request['dispatch_id']):
        raise graph.GraphError('lesson outcome belongs to another dispatch')
    response = _transport_bound(directory, _learning_name(reference['request_id'], 'response'), record['response_sha256'])
    _learning_response(response, request, record['request_sha256'])
    return request, response, record


def _learning_journal(directory, ledger, *, until=None):
    refs = ledger.get('local_learning_reviews', [])
    if not isinstance(refs, list) or len(refs) > LOCAL_LEARNING_LIMIT:
        raise graph.GraphError('bounded local learning action journal required')
    previous = None; active = None; seen = set()
    for ref in refs:
        request, response, record = _learning_record(directory, ref)
        if (ref['request_id'] in seen or ref['reservation_id'] != ledger['reservation_id']
                or request['dispatch_id'] != ledger['request']['dispatch_id']
                or request['owner'] != ledger['request']['owner'] or record['previous_record_sha256'] != previous):
            raise graph.GraphError('local lesson predecessor/owner/dispatch chain changed')
        seen.add(ref['request_id']); previous = ref['record_sha256']
        if response['decision'] == 'ACCEPT':
            if request['proposal']['action'] == 'REVOKE' and active is None:
                raise graph.GraphError('revocation has no active reviewed lesson')
            active = None if request['proposal']['action'] == 'REVOKE' else ref
        if until is not None and ref == until:
            return active, previous
    if until is not None:
        raise graph.GraphError('lesson reference is not in retained action journal')
    return active, previous


def _learning_review_outcome(directory, reservation_id, mode):
    if mode != 'retained':
        return _learning_outcome(directory, reservation_id, mode)
    ledger = _learning_foreign_ledger(directory, reservation_id)
    _learning_journal(directory, ledger)
    refs = ledger.get('local_learning_reviews', [])
    if not refs:
        raise graph.GraphError('retained outcome requires an existing independently reviewed action')
    request, _, _ = _learning_record(directory, refs[-1])
    return _learning_outcome_replay(directory, request['outcome'])


def transport_learning_prepare(directory, owner, reviewer, reservation_id, proposal_path, proposal_sha, outcome_mode):
    """Review advisory reuse, not canonical task acceptance or routing promotion."""
    handoffs.owner_name(owner); handoffs.owner_name(reviewer)
    if owner == reviewer:
        raise graph.GraphError('independent lesson reviewer required')
    transport.sha(proposal_sha)
    proposal = _learning_proposal(graph.strict_json(_transport_private_bytes(proposal_path, proposal_sha)))
    if proposal['action'] == 'REVOKE' and outcome_mode != 'retained':
        raise graph.GraphError('revocation preserves the original retained outcome')
    outcome = _learning_review_outcome(directory, reservation_id, outcome_mode)
    with runtime.lease(directory, reservation_operation=True):
        if _learning_review_outcome(directory, reservation_id, outcome_mode) != outcome:
            raise graph.GraphError('learning outcome changed before request retention')
        with _transport_session(directory, reservation_id):
            ledger, _, _ = _transport_load(directory, owner)
            active, previous = _learning_journal(directory, ledger)
            if len(ledger.get('local_learning_reviews', [])) >= LOCAL_LEARNING_LIMIT:
                raise graph.GraphError('local lesson action limit reached; this history is no longer reusable')
            if len(ledger.get('local_learning_reviews', [])) == LOCAL_LEARNING_LIMIT - 1 and proposal['action'] != 'REVOKE':
                raise graph.GraphError('last bounded lesson action is reserved for revocation')
            if proposal['action'] == 'REVOKE' and active is None:
                raise graph.GraphError('no active reviewed lesson to revoke')
            pending = ledger.get('local_learning_pending')
            if pending is not None:
                request = _transport_bound(directory, _learning_name(pending['id'], 'request'), pending['sha256'])
                if any(request[key] != val for key, val in {'owner': owner, 'reviewer': reviewer,
                        'proposal': proposal, 'outcome': outcome, 'outcome_mode': outcome_mode, 'previous_record_sha256': previous}.items()):
                    raise graph.GraphError('a different lesson review is already pending')
            else:
                request = {'kind': 'GE_LOCAL_LESSON_REVIEW_REQUEST_V1', 'id': str(uuid.uuid4()),
                    'owner': owner, 'reviewer': reviewer, 'reservation_id': reservation_id,
                    'dispatch_id': ledger['request']['dispatch_id'], 'generation': ledger['generation'],
                    'previous_record_sha256': previous, 'outcome_mode': outcome_mode, 'outcome': outcome, 'proposal': proposal}
                sha = _retain_original_bytes(directory, _learning_name(request['id'], 'request'), _json_bytes(request))
                pending = {'id': request['id'], 'sha256': sha}
                ledger['local_learning_pending'] = pending; _write(directory, LEDGER, ledger)
            return {'state': 'LOCAL_LESSON_REVIEW_REQUIRED', 'request_path': str(_private_file(directory,
                _learning_name(pending['id'], 'request'))), 'request_sha256': pending['sha256'], 'advisory_only': True}


def transport_learning_record(directory, owner, reservation_id, request_id, response_path, response_sha):
    transport.sha(response_sha)
    response_raw = _transport_private_bytes(response_path, response_sha)
    response = graph.strict_json(response_raw)
    with runtime.lease(directory, reservation_operation=True):
        with _transport_session(directory, reservation_id):
            ledger, _, _ = _transport_load(directory, owner)
            _learning_journal(directory, ledger)
            existing = next((r for r in ledger.get('local_learning_reviews', []) if r['request_id'] == request_id), None)
            if existing is not None:
                _, prior, prior_record = _learning_record(directory, existing)
                if prior != response or prior_record['response_sha256'] != response_sha:
                    raise graph.GraphError('retained lesson response cannot be replaced')
                return {'state': 'LOCAL_LESSON_RECORDED', 'reference': existing, 'decision': prior['decision'], 'advisory_only': True}
            pending = ledger.get('local_learning_pending')
            if not isinstance(pending, dict) or pending.get('id') != request_id:
                raise graph.GraphError('exact pending lesson request required')
            request = _transport_bound(directory, _learning_name(request_id, 'request'), pending['sha256'])
            _learning_response(response, request, pending['sha256'])
            mode = request['outcome_mode']
        # No nested transport context; actual outcome is replayed before the CAS.
        if _learning_review_outcome(directory, reservation_id, mode) != request['outcome']:
            raise graph.GraphError('outcome changed during independent lesson review')
        with _transport_session(directory, reservation_id):
            if _read(directory, LEDGER) != ledger:
                raise graph.GraphError('local lesson journal changed during review')
            active, previous = _learning_journal(directory, ledger)
            if request['previous_record_sha256'] != previous:
                raise graph.GraphError('lesson predecessor changed')
            sha = _retain_original_bytes(directory, _learning_name(request_id, 'response'), response_raw)
            record = {'kind': 'GE_LOCAL_LESSON_RECORD_V1', 'request_id': request_id,
                'request_sha256': pending['sha256'], 'response_sha256': sha,
                'previous_record_sha256': previous, 'advisory_only': True}
            pin = _retain_original_bytes(directory, _learning_name(request_id, 'record'), _json_bytes(record))
            ref = {'reservation_id': reservation_id, 'request_id': request_id, 'record_sha256': pin}
            ledger.setdefault('local_learning_reviews', []).append(ref); ledger.pop('local_learning_pending', None)
            _learning_journal(directory, ledger); _write(directory, LEDGER, ledger)
            return {'state': 'LOCAL_LESSON_RECORDED', 'reference': ref, 'decision': response['decision'], 'advisory_only': True}


def _learning_foreign_ledger(directory, reservation_id):
    """Read explicit prior transport names without changing the active context."""
    index = _read(directory, _transport_index(reservation_id))
    if (set(index) != {'kind', 'reservation_id', 'dispatch_uuid', 'request_sha256', 'generation'}
            or index['kind'] != 'GE_RESERVATION_TRANSPORT_INDEX_V1' or index['reservation_id'] != reservation_id
            or index['generation'] != 1):
        raise graph.GraphError('prior lesson reservation index changed')
    identifier = _transport_uuid(index['dispatch_uuid']); transport.sha(index['request_sha256'])
    ledger = graph.strict_json(_transport_private_bytes(_private_file(directory, 'ge-transport-' + identifier + '-' + LEDGER)))
    if (ledger.get('transport_kind') != 'GE_RESERVATION_TRANSPORT_V1'
            or ledger.get('schema_version') != LEDGER_SCHEMA or ledger.get('reservation_id') != reservation_id
            or ledger.get('dispatch_uuid') != identifier or ledger.get('request_sha256') != index['request_sha256']
            or ledger.get('generation') != 1):
        raise graph.GraphError('prior lesson transport identity changed')
    return ledger


def _learning_reference(text):
    parts = text.split('/') if isinstance(text, str) else []
    if len(parts) != 3:
        raise graph.GraphError('lesson reference must be reservation/request/SHA256')
    _transport_uuid(parts[0]); _transport_uuid(parts[1]); transport.sha(parts[2])
    return {'reservation_id': parts[0], 'request_id': parts[1], 'record_sha256': parts[2]}


def _learning_history(directory, references, projection, *, current=True):
    if references is None:
        return None
    if (not isinstance(references, list) or not 1 <= len(references) <= LOCAL_HISTORY_LIMIT
            or len({graph.digest(ref) for ref in references}) != len(references)):
        raise graph.GraphError('bounded unique reviewed lesson selection required')
    entries = []
    for ref in references:
        ledger = _learning_foreign_ledger(directory, ref['reservation_id'])
        active, _ = _learning_journal(directory, ledger, until=None if current else ref)
        if active != ref or current and (ledger.get('local_learning_pending') is not None
                or len(ledger.get('local_learning_reviews', [])) >= LOCAL_LEARNING_LIMIT):
            raise graph.GraphError('selected lesson was rejected, superseded, revoked or awaits review')
        request, response, record = _learning_record(directory, ref)
        proposal = request['proposal']; applies = proposal['applicability']
        if (projection['claim']['selection']['node'] not in applies['task_ids']
                or any(projection['files'].get(path, {}).get('sha256') != sha
                       for path, sha in applies['source_inputs'].items())):
            raise graph.GraphError('reviewed lesson does not apply to actual selected task/source')
        entries.append({'reference': ref, 'outcome_sha256': graph.digest(request['outcome']),
            'observed_state': request['outcome']['state'], 'source_task': request['outcome']['task_id'],
            'applicability': applies, 'local_lesson': proposal['local_lesson'],
            'worker_guidance': proposal['worker_guidance'], 'reviewer': request['reviewer']})
    result = {'kind': 'GE_LOCAL_REVIEWED_HISTORY_V1', 'entries': entries, 'advisory_only': True}
    if len(_json_bytes(result)) > 12000:
        raise graph.GraphError('selected local history exceeds bounded consultation context')
    return result


def _learning_replay_history(directory, retained, projection, *, current=True):
    if retained is None:
        return None
    if not isinstance(retained, dict) or set(retained) != {'kind', 'entries', 'advisory_only'}:
        raise graph.GraphError('closed retained local history required')
    actual = _learning_history(directory, [entry['reference'] for entry in retained['entries']], projection, current=current)
    if actual != retained:
        raise graph.GraphError('retained local history differs from reviewed selection')
    return actual


def _learning_worker_suffix(history):
    if history is None:
        return ''
    rows = [entry['reference']['record_sha256'] + ': ' + entry['worker_guidance']
            for entry in history['entries'] if entry['worker_guidance']]
    return ('\n\nIndependently reviewed advisory worker guidance (no authority; current task/spec/checks govern):\n'
            + '\n'.join(rows)) if rows else ''


def _learning_worker_instruction(instruction, history):
    result = instruction + _learning_worker_suffix(history)
    if len(result) > MAX_WORKER_INSTRUCTION:
        raise graph.GraphError('reviewed worker guidance exceeds existing brief bound')
    return result


def _learning_brief_history(directory, request, history):
    instruction = _worker_brief(directory, request, request['worker_brief_sha256'])
    suffix = _learning_worker_suffix(history)
    if suffix and not instruction.endswith(suffix):
        raise graph.GraphError('worker brief lost exact independently reviewed guidance')
    return instruction




def managed_candidate_authorization(directory, reservation_id, request_sha256, capsule):
    """Authenticate already-produced GE bytes before the primary materializer.

    This read-only replay neither starts GE nor treats a caller's route label as
    authority. The primary reservation and later independent scope remain owed.
    """
    from scripts.masterpiece import graph_reservations as reservations
    transport.sha(request_sha256)
    directory = runtime.safe_directory(directory)
    before = transport_control_snapshot(directory)
    with runtime.connect(directory) as db:
        claims = reservations.rows(db)
    claim = next((row for row in claims if row['id'] == reservation_id), None)
    if (claim is None or claim['request_sha'] != request_sha256 or claim['response'] is None
            or claim['response']['response']['decision'] != 'ACCEPT'):
        raise graph.GraphError('managed bytes require the exact independently accepted reservation')
    request = claim['request_value']
    reservations.process_proof(directory, request, request_sha256, claim['response']['response'])
    with _transport_session(directory, reservation_id):
        ledger, seed, subject = _transport_load(directory, claim['request_value']['owner'])
        if (ledger['state'] != 'CANDIDATE_REVIEW_REQUIRED' or ledger['request_sha256'] != request_sha256
                or subject['selection']['task'] != claim['request_value']['selection']['node']):
            raise graph.GraphError('managed materializer has no actual completed task candidate')
        candidate, _, _ = _transport_retained_run(directory, ledger, seed, subject)
        # Both producers use this retained reservation baseline. Validate it
        # without reading a formerly live/disposed workspace.
        reservations.validate_capsule(candidate['capsule'], request)
        if candidate['capsule'] != capsule:
            raise graph.GraphError('materializer bytes differ from actual reviewed GE candidate')
        answer = {'kind': 'GE_MANAGED_CANDIDATE_AUTHORIZATION_V1', 'reservation_id': reservation_id,
            'request_sha256': request_sha256, 'candidate_sha256': ledger['candidate_sha256']}
        if _read(directory, LEDGER) != ledger:
            raise graph.GraphError('managed provenance changed during materializer authorization')
    reservations.process_proof(directory, request, request_sha256, claim['response']['response'])
    with runtime.connect(directory) as db:
        if reservations.rows(db) != claims or transport_control_snapshot(directory) != before:
            raise graph.GraphError('managed reservation/source history changed during terminal replay')
    return answer


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("identity", "prepare", "review-record", "launch",
                                            "owner-approve", "run", "status", "reconcile", "cancel",
        "transport-prepare", "transport-review-record", "transport-launch", "transport-owner-approve",
        "transport-run", "transport-status", "transport-cancel", "transport-reconcile", "transport-feedback",
        "transport-learning-prepare", "transport-learning-record"))
    parser.add_argument("--evidence-dir", type=Path, required=True)
    parser.add_argument("--owner")
    parser.add_argument("--reviewer")
    parser.add_argument("--handoff")
    parser.add_argument("--expected-seq", type=int)
    parser.add_argument("--path", action="append", dest="paths")
    parser.add_argument("--check", action="append", dest="check_ids")
    parser.add_argument("--launcher", type=Path)
    parser.add_argument("--launcher-sha256")
    parser.add_argument("--reviewed-manifest", type=Path)
    parser.add_argument("--ge-data-dir", type=Path)
    parser.add_argument("--ge-root", type=Path)
    parser.add_argument("--worker-brief-sha256")
    parser.add_argument("--worker-instruction-file", type=Path)
    parser.add_argument("--launch-review-request-sha256")
    parser.add_argument("--launch-review-sha256")
    parser.add_argument("--launch-review-record-sha256")
    parser.add_argument("--retry", action="store_true")
    parser.add_argument("--reservation")
    parser.add_argument("--reservation-request-sha256")
    parser.add_argument("--source-path", action="append", dest="source_paths")
    parser.add_argument("--verification-input", action="append", dest="verification_inputs")
    parser.add_argument("--laya-service-directory", type=Path)
    parser.add_argument("--laya-service-receipt-sha256")
    parser.add_argument("--task-project-file", type=Path)
    parser.add_argument("--task-project-sha256")
    parser.add_argument("--learning-ref", action="append", dest="learning_refs")
    parser.add_argument("--lesson-proposal", type=Path)
    parser.add_argument("--lesson-proposal-sha256")
    parser.add_argument("--lesson-outcome", choices=("canonical", "terminal", "retained"))
    parser.add_argument("--lesson-request-id")
    parser.add_argument("--lesson-response", type=Path)
    parser.add_argument("--lesson-response-sha256")
    args = parser.parse_args(argv)
    try:
        if args.command.startswith("transport-"):
            result = _transport_cli(args)
            print(json.dumps(result, sort_keys=True, indent=2))
            return 0
        if any(value is not None for value in (args.learning_refs, args.lesson_proposal, args.lesson_proposal_sha256,
            args.lesson_outcome, args.lesson_request_id, args.lesson_response, args.lesson_response_sha256,
            args.reservation, args.reservation_request_sha256,
            args.source_paths, args.verification_inputs, args.laya_service_directory, args.laya_service_receipt_sha256,
            args.task_project_file, args.task_project_sha256)):
            raise graph.GraphError("reservation flags require an exact transport command")
        if (args.worker_brief_sha256 is not None and args.command != "launch"
                or args.worker_instruction_file is not None and args.command != "prepare"
                or args.reviewer is not None and args.command != "prepare"
                or args.retry and args.command != "prepare"
                or args.check_ids is not None and args.command not in {"prepare", "launch"}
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
                    or args.ge_data_dir is None or args.ge_root is None
                    or args.command != "identity" and args.reviewed_manifest is None):
                raise graph.GraphError("GE stage requires exact launcher, data and reviewed-manifest identities")
            if args.command == "identity":
                config = _config()
                engine = _engine(args.launcher, args.launcher_sha256, args.ge_data_dir, args.ge_root, config)
                result = {"schema_version": 2, "identity": engine["identity"],
                          "ge_data_dir": str(args.ge_data_dir.resolve()),
                          "review_state": "UNREVIEWED_INPUT_ONLY",
                          "unprobed": ["ge_revision", "node.version"]}
            elif args.command == "prepare":
                if args.reviewer is None or args.worker_instruction_file is None:
                    raise graph.GraphError("prepare requires a distinct reviewer and private worker instruction file")
                result = prepare_launch_review(args.evidence_dir, args.owner, args.reviewer,
                                               args.handoff, args.expected_seq, args.paths or [],
                                               args.launcher, args.launcher_sha256,
                                               args.reviewed_manifest, args.ge_data_dir,
                                               args.ge_root, args.worker_instruction_file,
                                               retry=args.retry, check_ids=args.check_ids)
            elif args.command in {"reconcile", "cancel"}:
                result = reconcile(args.evidence_dir, args.launcher, args.launcher_sha256,
                                   args.reviewed_manifest, args.ge_data_dir, args.ge_root,
                                   cancel=args.command == "cancel")
            elif args.command == "owner-approve":
                if args.owner is None:
                    raise graph.GraphError("owner-approve names the handoff owner")
                result = owner_approve(args.evidence_dir, args.owner, args.launcher,
                                       args.launcher_sha256, args.reviewed_manifest,
                                       args.ge_data_dir, args.ge_root)
            elif args.command == "run":
                result = run(args.evidence_dir, args.launcher, args.launcher_sha256,
                             args.reviewed_manifest, args.ge_data_dir, args.ge_root)
            else:
                if (args.worker_brief_sha256 is None
                        or args.launch_review_request_sha256 is None
                        or args.launch_review_sha256 is None
                        or args.launch_review_record_sha256 is None):
                    raise graph.GraphError("launch requires the pinned brief and independent review")
                result = launch(args.evidence_dir, args.owner, args.handoff,
                                args.expected_seq, args.paths or [], args.launcher,
                                args.launcher_sha256, args.reviewed_manifest,
                                args.ge_data_dir, args.ge_root,
                                args.worker_brief_sha256,
                                args.launch_review_request_sha256,
                                args.launch_review_sha256,
                                args.launch_review_record_sha256, check_ids=args.check_ids)
        print(json.dumps(result, sort_keys=True, indent=2))
        return 0
    except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"state": "BRIDGE_REFUSED", "reason": str(error),
                          "implementation_authority": False,
                          "completion_authority": False}, sort_keys=True))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
