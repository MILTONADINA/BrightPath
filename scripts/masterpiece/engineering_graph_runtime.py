"""Single-flight, source-bound local check execution. Never qualifies sweeps."""
from __future__ import annotations

import argparse
from contextlib import contextmanager
from contextvars import ContextVar
import fcntl
import hashlib
import json
import math
import os
from pathlib import Path
import signal
import sqlite3
import stat
import subprocess
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece.graph_check_worker import collect, viewer_report_valid

TASKS = {
    "GRAPH-PROJECTION": {"check": "graph-projection-v1", "requires": []},
    "GRAPH-RUNTIME": {"check": "graph-runtime-v1", "requires": ["GRAPH-PROJECTION"]},
}
# Current registered checks complete on terminal result, actual failure or
# explicit cancellation. Historical TIMEOUT diagnostics remain replayable.
WORKER_TIMEOUT_SECONDS = {"GRAPH-PROJECTION": None, "GRAPH-RUNTIME": None}
INHERITED_LEASES = ()
# Shared by script-entry and imported execution modules; no CLI/environment input.
_NATIVE_PUBLICATION_SELECTION = ContextVar('native_publication_selection', default=None)
ADMITTED_NODE = None
DIAGNOSTIC_PREFIX = b'GRAPH_RUNNER_DIAGNOSTIC '
DIAGNOSTIC_FIELDS = {'schema_version', 'attempt', 'state', 'phase', 'reason',
                     'exception_type', 'errno', 'worker_returncode', 'elapsed_seconds', 'live_descendants'}
DIAGNOSTIC_PHASES = {'LAUNCH', 'WORKER', 'RESULT', 'REPORT', 'GENERATION', 'SOURCE', 'CLEANUP', 'FINISHED'}
DIAGNOSTIC_REASONS = {'PASSED', 'TIMEOUT', 'OS_ERROR', 'INVALID_EVIDENCE', 'CHECK_FAILED',
                      'STALE_SOURCE', 'STALE_GENERATION', 'LIVE_DESCENDANTS', 'INTERRUPTED'}
OWNED_WORKER_TERM_GRACE_SECONDS = 1


def group_alive(group):
    if group is None:
        return False
    if type(group) is not int or group <= 1:
        raise graph.GraphError("invalid retained process group")
    try:
        os.killpg(group, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True  # Unverifiable is not terminated.


def stop_owned_worker(process, group):
    """Clean only this invocation's unreaped, session-leading child.

    Do not poll or reap between TERM and KILL: even a zombie leader pins the
    group identity while a descendant ignores TERM. A retained numeric group
    or an already reaped Popen is not authority to signal anything.
    """
    if process.returncode is not None:
        return
    if (type(group) is not int or group <= 1 or group != process.pid
            or group == os.getpgrp() or os.getpgid(process.pid) != group):
        raise graph.GraphError('worker cleanup lacks an owned unreaped group anchor')
    try:
        try:
            os.killpg(group, signal.SIGTERM)
            time.sleep(OWNED_WORKER_TERM_GRACE_SECONDS)
        finally:
            # A second interrupt during grace must not bypass escalation.
            os.killpg(group, signal.SIGKILL)
    except ProcessLookupError:
        pass  # No group to signal; still reap only our own direct child below.
    finally:
        # Darwin can reject signalling a group containing only the zombie
        # leader. Reap our own child even when escalation fails; the caller
        # then observes descendants and retains the original failure/fence.
        process.communicate(timeout=5)


def check_graph(value):
    """Only the reviewed handler registry is executable; dependencies live in the graph."""
    nodes, prerequisites, order = graph.validate(value)
    result = {}
    for key in order:
        if key not in TASKS:
            continue
        node = nodes[key]
        declared = prerequisites[key] - {item for item in prerequisites[key] if nodes[item]["kind"] == "artifact"}
        if (node["authority"] != "engineering" or node["kind"] != "gate"
                or node["payload"].get("check") != TASKS[key]["check"]
                or declared != set(TASKS[key]["requires"])):
            raise graph.GraphError("registered check graph/authority mismatch")
        result[key] = {"check": TASKS[key]["check"], "requires": sorted(declared)}
    if set(result) != set(TASKS):
        raise graph.GraphError("registered check missing from graph")
    return result


def worker_timeout(task_id):
    """Validate the exact completion-driven task registry and return no deadline."""
    if (set(WORKER_TIMEOUT_SECONDS) != set(TASKS) or task_id not in TASKS
            or any(value is not None for value in WORKER_TIMEOUT_SECONDS.values())):
        raise graph.GraphError("registered worker completion policy is missing or invalid")
    return None


def binding(value):
    """Current graph evidence requires canonical current declaration replay."""
    return _source_binding(value)


def inverse_binding(value):
    """Historical recovery witness only; never current task/check admission.

    Exact inverse authorization is replayed separately by graph_repairs. Bind
    today's complete executable/input closure without interpreting a historical
    product projection as a current declaration. This witness cannot satisfy
    ordinary binding(), whose projection checks remain mandatory.
    """
    return _source_binding(value, inverse=True)


def _source_binding(value, *, inverse=False):
    """Conservative closure: all graph/Blueprint Python imports and test inputs."""
    closure = {}
    for path in sorted((ROOT / "scripts/masterpiece").glob("*.py")):
        relative = str(path.relative_to(ROOT))
        closure[relative] = graph.read_source(ROOT, relative)[1]
    from scripts.masterpiece.graph_tasks import SETUP_TASKS, exact_input_path
    from scripts.masterpiece import graph_product_tasks as product_tasks
    nodes = graph.validate(value)[0]
    legacy = not any(key == "source:product_declarations" or
                     key.startswith(("product-source:", "PRODUCT-")) for key in nodes)
    verification_sources = None
    has_product_tasks = False
    if inverse:
        declaration_sources = {}
        recovery_inputs = {"docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                           "docs/product/PRODUCT_TASK_BOUNDARIES.json"}
        for node in nodes.values():
            if node["kind"] == "artifact" and "path" in node["payload"]:
                recovery_inputs.add(node["payload"]["path"])
            payload = node.get("payload", {})
            for field in ("input_paths", "write_paths"):
                recovery_inputs.update(payload.get(field, []))
        for relative in sorted(recovery_inputs):
            exact_input_path(relative, ROOT, graph.GraphError)
            declaration_sources[relative] = graph.read_source(ROOT, relative)[1] if (ROOT / relative).exists() else None
    elif legacy:
        # INV-VERIFY-052: retained pre-declaration graphs remain recovery inputs
        # during whole-file publication/inversion. This does not build a graph
        # or admit work. Present catalogues require the full canonical projector;
        # even null/malformed bytes cannot be interpreted as absent declarations.
        declaration_sources = {}
        for relative in ("docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                         "docs/product/PRODUCT_TASK_BOUNDARIES.json"):
            exact_input_path(relative, ROOT, graph.GraphError)
            if (ROOT / relative).exists():
                raise graph.GraphError("legacy recovery binding requires absent product catalogues")
            declaration_sources[relative] = None
        # Bind actual current required sources, not their historical hashes.
        # A missing declared source is an error, never an intended absent write.
        for node in nodes.values():
            if node["kind"] == "artifact" and "path" in node["payload"]:
                relative = node["payload"]["path"]
                exact_input_path(relative, ROOT, graph.GraphError)
                declaration_sources[relative] = graph.read_source(ROOT, relative)[1]
    else:
        has_product_tasks = any(node['id'].startswith('PRODUCT-') for node in nodes.values())
        verification_sources = {}
        if has_product_tasks:
            from scripts.masterpiece import graph_product_execution as product_execution
            verification_sources = product_execution.source_inputs(ROOT, value)
        if any(not callable(getattr(product_tasks, name, None)) for name in
               ("project_development", "development_sources", "recheck_development")):
            raise graph.GraphError("product declaration implementation is incomplete")
        declaration_sources = product_tasks.development_sources(
            ROOT, value, graph.read_source, graph.strict_json, graph.validate, graph.GraphError)
    declaration_witnesses = {}
    file_witness = lambda item: (item.st_dev, item.st_ino, item.st_mode, item.st_size,
                                 item.st_mtime_ns, item.st_ctime_ns)
    inputs = {"AGENTS.md", "scripts/masterpiece/lifecycle-contract.json", *declaration_sources}
    for node in nodes.values():
        if node["id"] in SETUP_TASKS:
            inputs.update(node["payload"]["write_paths"])
    for relative in sorted(inputs):
        exact_input_path(relative, ROOT, graph.GraphError)
        path = ROOT / relative
        if path.exists():
            before = path.stat()
            sha = graph.read_source(ROOT, relative)[1]
            after = path.stat()
            if (before.st_ino, before.st_mode, before.st_size, before.st_mtime_ns, before.st_ctime_ns) != (
                    after.st_ino, after.st_mode, after.st_size, after.st_mtime_ns, after.st_ctime_ns):
                raise graph.GraphError("declared verification input changed during capture")
            closure[relative] = {"sha256": sha, "mode": stat.S_IMODE(after.st_mode)}
        else:
            closure[relative] = None  # Creation/removal of intended inputs changes evidence.
        if relative in declaration_sources:
            captured = closure[relative]
            declaration_witnesses[relative] = file_witness(after) if captured is not None else None
            if (captured["sha256"] if captured is not None else None) != declaration_sources[relative]:
                raise graph.GraphError("product declaration input changed during capture")
    if inverse or legacy:
        for relative, expected in declaration_sources.items():
            exact_input_path(relative, ROOT, graph.GraphError)
            actual = graph.read_source(ROOT, relative)[1] if (ROOT / relative).exists() else None
            if actual != expected:
                raise graph.GraphError("legacy recovery input changed during capture")
    else:
        product_tasks.recheck_development(ROOT, declaration_sources, graph.read_source, graph.GraphError)
    executable = Path(sys.executable).resolve()
    toolchain = None
    if (ROOT / 'scripts/masterpiece/graph_dashboard.py').is_file():
        from scripts.masterpiece.graph_dashboard import toolchain_binding
        toolchain = toolchain_binding(ROOT)
    for relative, expected in declaration_witnesses.items():
        exact_input_path(relative, ROOT, graph.GraphError)
        target = ROOT / relative
        if (file_witness(target.stat()) if target.exists() else None) != expected:
            raise graph.GraphError("product declaration input mode/identity changed during capture")
    if not inverse and not legacy and has_product_tasks and verification_sources != product_execution.source_inputs(ROOT, value):
        raise graph.GraphError("fixed product verification source changed during capture")
    result = {"graph": graph.digest(value), "closure": closure,
              "product_verification_sources": verification_sources,
                         "dashboard_toolchain": toolchain,
                         "tasks": TASKS, "python": sys.version, "sqlite_engine": sqlite_engine_identity(),
                         "executable": str(executable),
                         "executable_sha256": hashlib.sha256(executable.read_bytes()).hexdigest()}
    if inverse:
        result["purpose"] = "HISTORICAL_INVERSE_SOURCE_ONLY"
    return graph.digest(result)


def sqlite_file_witness(path):
    value = path.stat()
    return (value.st_dev, value.st_ino, value.st_mode, value.st_size,
            value.st_mtime_ns, value.st_ctime_ns)


def sqlite_binary_identity(path):
    path = path.resolve(strict=True)
    limit = 64 * 1024 * 1024
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        before = os.fstat(stream.fileno())
        witness = (before.st_dev, before.st_ino, before.st_mode, before.st_size,
                   before.st_mtime_ns, before.st_ctime_ns)
        if not stat.S_ISREG(before.st_mode) or not 0 < before.st_size <= limit:
            raise graph.GraphError('SQLite binary outside admitted size/type boundary')
        if witness != sqlite_file_witness(path):
            raise graph.GraphError('SQLite binary pathname changed before capture')
        data = stream.read(limit + 1)
        after = os.fstat(stream.fileno())
    if (witness != (after.st_dev, after.st_ino, after.st_mode, after.st_size,
                    after.st_mtime_ns, after.st_ctime_ns)
            or witness != sqlite_file_witness(path) or len(data) != before.st_size):
        raise graph.GraphError('SQLite binary changed during capture')
    return {'path': str(path), 'sha256': hashlib.sha256(data).hexdigest(),
            'mode': before.st_mode & 0o7777, 'size': len(data)}, witness


def sqlite_engine_identity():
    """Exact POSIX loader/disk identity, not attestation of hot-replaced memory."""
    import ctypes
    import _sqlite3
    from contextlib import closing
    try:
        extension_path = Path(_sqlite3.__file__)
        extension = extension_path.resolve(strict=True)
        linked = ctypes.CDLL(str(extension))
        linked.sqlite3_sourceid.restype = ctypes.c_char_p
        linked.sqlite3_libversion.restype = ctypes.c_char_p
        class DlInfo(ctypes.Structure):
            _fields_ = [('filename', ctypes.c_char_p), ('base', ctypes.c_void_p),
                        ('symbol', ctypes.c_char_p), ('address', ctypes.c_void_p)]
        loader = ctypes.CDLL(None)
        loader.dladdr.argtypes = [ctypes.c_void_p, ctypes.POINTER(DlInfo)]
        loader.dladdr.restype = ctypes.c_int
        info = DlInfo()
        if loader.dladdr(ctypes.cast(linked.sqlite3_sourceid, ctypes.c_void_p), ctypes.byref(info)) != 1:
            raise graph.GraphError('cannot resolve executing SQLite symbol')
        library_path = Path(info.filename.decode())
        library = library_path.resolve(strict=True)
        with closing(sqlite3.connect(':memory:')) as db:
            source = db.execute('SELECT sqlite_source_id()').fetchone()[0]
        version = sqlite3.sqlite_version
        if linked.sqlite3_sourceid().decode() != source or linked.sqlite3_libversion().decode() != version:
            raise graph.GraphError('resolved SQLite library disagrees with Python runtime')
        extension_identity, extension_witness = sqlite_binary_identity(extension)
        library_identity, library_witness = sqlite_binary_identity(library)
        with closing(sqlite3.connect(':memory:')) as db:
            terminal_source = db.execute('SELECT sqlite_source_id()').fetchone()[0]
        if (terminal_source != source or sqlite3.sqlite_version != version
                or linked.sqlite3_sourceid().decode() != source or linked.sqlite3_libversion().decode() != version
                or extension_path.resolve(strict=True) != extension or library_path.resolve(strict=True) != library
                or sqlite_file_witness(extension) != extension_witness or sqlite_file_witness(library) != library_witness):
            raise graph.GraphError('SQLite engine changed during terminal capture')
        return {'schema_version': 1, 'version': version, 'source_id': source,
                'extension': extension_identity, 'library': library_identity}
    except (OSError, ValueError, AttributeError, TypeError, sqlite3.Error) as error:
        raise graph.GraphError('SQLite engine identity capture refused: ' + str(error)) from error


def safe_directory(path):
    path = Path(path)
    if not path.is_absolute() or ".." in path.parts or any(p.is_symlink() for p in (path, *path.parents)):
        raise graph.GraphError("evidence requires an absolute non-symlink directory")
    if path.resolve().is_relative_to(ROOT) or path == Path(path.anchor):
        raise graph.GraphError("evidence must be outside the repository and filesystem root")
    info = path.stat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise graph.GraphError("evidence directory must be owned by this user and private (0700)")
    return path


def checked_file(directory, name):
    path = directory / name
    if path.exists() or path.is_symlink():
        info = path.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid():
            raise graph.GraphError("unsafe evidence file")
    return path


BRIDGE_LEDGER = 'graph-ge-bridge.json'
BRIDGE_CANCEL = 'graph-ge-cancel-request.json'
BRIDGE_FENCED_STATES = frozenset({
    'PREPARED', 'DISPATCH_INTENT', 'RUNNING', 'STAGE_COMPLETED',
    'BOTH_CONSULTED', 'PLANNED', 'RECONCILE_REQUIRED', 'STAGE_FAILED',
    'STAGE_CANCELLED', 'RECONCILING',
    'FEEDBACK_INTENT', 'FEEDBACK_RECORDED',
})


def bridge_record(directory):
    path = checked_file(directory, BRIDGE_LEDGER)
    if not path.exists():
        return None
    info = path.lstat()
    if info.st_mode & 0o077 or info.st_size > 16 * 1024 * 1024:
        raise graph.GraphError('unsafe GE bridge ledger')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        raw = stream.read(16 * 1024 * 1024 + 1)
    if len(raw) > 16 * 1024 * 1024:
        raise graph.GraphError('GE bridge ledger exceeds evidence bound')
    record = graph.strict_json(raw)
    if not isinstance(record, dict) or not isinstance(record.get('state'), str):
        raise graph.GraphError('invalid GE bridge ledger')
    return record


def bridge_identity(directory):
    path = checked_file(directory, BRIDGE_LEDGER)
    if not path.exists():
        return None
    record = bridge_record(directory)
    cancellation = checked_file(directory, BRIDGE_CANCEL)
    return (record['state'], hashlib.sha256(path.read_bytes()).hexdigest(),
            hashlib.sha256(cancellation.read_bytes()).hexdigest() if cancellation.exists() else None)


def process_birth(pid):
    if type(pid) is not int or pid <= 1:
        return None
    result = subprocess.run(['/bin/ps', '-o', 'lstart=', '-p', str(pid)],
                            capture_output=True, check=False)
    return result.stdout.decode(errors='replace').strip() or None


# The bridge controller's own authority over its fenced ledger, scoped to the
# nested graph reads it performs (selection replay). Every lease still enforces
# the controller identity check that bridge_operation/bridge_recovery require.
_BRIDGE_AUTHORITY = ContextVar('graph_bridge_lease_authority', default=None)


@contextmanager
def bridge_authority(kind):
    if kind not in {'operation', 'recovery'}:
        raise graph.GraphError('unknown GE bridge lease authority')
    token = _BRIDGE_AUTHORITY.set(kind)
    try:
        yield
    finally:
        _BRIDGE_AUTHORITY.reset(token)


def bridge_controller_alive(record):
    controller = record.get('controller')
    return (isinstance(controller, dict) and type(controller.get('pid')) is int
            and isinstance(controller.get('birth'), str) and controller['birth']
            and process_birth(controller['pid']) == controller['birth'])


@contextmanager
def lease(directory, *, create=False, admit_work=True, capture_recovery=None,
          lifecycle_operation=None, bridge_operation=False, bridge_recovery=False, reservation_operation=False):
    if type(reservation_operation) is not bool:
        raise graph.GraphError("closed isolated reservation operation required")
    path = checked_file(directory, "execution.lock")
    flags = os.O_RDWR | os.O_NOFOLLOW | (os.O_CREAT if create else 0)
    descriptor = os.open(path, flags, 0o600)
    try:
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX | (0 if reservation_operation else fcntl.LOCK_NB))
        except BlockingIOError:
            raise graph.GraphError("RUNNING: another graph execution holds the lease") from None
        bridge = bridge_record(directory) if not create else None
        authority = _BRIDGE_AUTHORITY.get()
        bridge_operation = bridge_operation or authority == 'operation'
        bridge_recovery = bridge_recovery or authority == 'recovery'
        if bridge is not None and bridge['state'] in BRIDGE_FENCED_STATES:
            if not (bridge_operation or bridge_recovery):
                raise graph.GraphError('GE bridge has retained work; reconcile or wait before another writer')
            if bridge_operation and (not bridge_controller_alive(bridge)
                                     or bridge['controller']['pid'] != os.getpid()):
                raise graph.GraphError('GE bridge operation lacks its retained controller identity')
            if bridge_recovery and bridge_controller_alive(bridge):
                raise graph.GraphError('GE bridge controller remains live; recovery is not authorized')
        # Query the retained schema before importing the additive helper. A
        # prepared request is itself a fence even before its directory exists.
        if (Path(directory) / 'attempts.sqlite3').exists():
            with connect(directory) as db:
                lifecycle_present = bool(db.execute("SELECT name FROM sqlite_master WHERE name IN ('graph_lifecycle_records','graph_lifecycle_events')").fetchall())
            if lifecycle_present:
                from scripts.masterpiece import graph_lifecycle
                graph_lifecycle.assert_idle(directory, operation=lifecycle_operation)
        if not create and (Path(directory) / 'blueprint-capture').exists():
            from scripts.masterpiece import graph_blueprint_capture
            graph_blueprint_capture.assert_idle(directory, reconciling=capture_recovery)
        if not create and any(group_alive(row.get('process_group')) for row in rows(directory)):
            raise graph.GraphError('RUNNING: retained check descendants prohibit every writer')
        if not create and (ROOT / 'scripts/masterpiece/graph_execution.py').is_file():
            from scripts.masterpiece import graph_execution
            if graph_execution.live_groups(directory):
                raise graph.GraphError('RUNNING: retained application descendants prohibit every writer')
            if not reservation_operation and graph_execution.reservation_fences(directory):
                raise graph.GraphError('ISOLATED_HELD: isolated worker is active or uncertain; observe/reconcile before canonical writes')
        if not create and admit_work:
            storage_growth(directory)
        yield descriptor
    finally:
        # Do not LOCK_UN: a still-running inherited child must retain ownership.
        os.close(descriptor)


STORAGE_INTENT = 'storage-wal-intent'
STORAGE_WAL_ADMISSION_BYTES = 64 * 1024 * 1024
STORAGE_RESULT = 'storage-wal-result'
STORAGE_AUTH_FIELDS = {'scope', 'execution', 'owner', 'handoff', 'seq', 'head_sha', 'source', 'closure_sha'}
STORAGE_INTENT_FIELDS = {'schema_version', 'id', 'protocol', 'store', 'authorization',
                         'from_mode', 'to_mode', 'logical_sha256', 'artifacts_sha256', 'sqlite_version', 'history'}
STORAGE_HISTORY_FIELDS = {'scope_request_sha', 'scope_review_sha', 'scope_closure_sha',
                          'execution_base_sha', 'handoff_base_sha', 'execution_seq', 'execution_head'}
STORAGE_COMPLETION_AUTH_FIELDS = {'request', 'request_sha', 'response_sha', 'owner', 'handoff',
                                  'seq', 'head_sha', 'graph_sha', 'binding', 'attempts', 'epoch',
                                  'scope', 'scope_owner', 'scope_handoff', 'scope_seq', 'scope_head_sha'}
STORAGE_COMPLETION_HISTORY_FIELDS = {'scope_request_sha', 'scope_review_sha', 'scope_closure_sha',
                                     'scope_handoff_base_sha', 'handoff_base_sha'}
_STORAGE_RECOVERY_READS = ContextVar('graph_storage_recovery_reads', default=None)


def storage_identity(directory):
    path = checked_file(directory, 'attempts.sqlite3')
    info = path.stat()
    return {'path': str(path), 'device': info.st_dev, 'inode': info.st_ino}


STORAGE_IDENTITY_FIELDS = frozenset({'path', 'device', 'inode'})


def storage_same_store(directory, recorded):
    """A recorded store is this store when its path and inode match.

    The device number is kept as observation history only: macOS assigns it
    when the volume is mounted, so it legitimately changes across reboots of a
    store that must survive them. A copied or re-created store still gets a
    new inode and is refused.
    """
    current = storage_identity(directory)
    return (isinstance(recorded, dict) and set(recorded) == STORAGE_IDENTITY_FIELDS
            and isinstance(recorded['path'], str)
            and all(type(recorded[key]) is int for key in ('device', 'inode'))
            and (recorded['path'], recorded['inode']) == (current['path'], current['inode']))


def storage_wal_bytes(directory):
    path = checked_file(directory, 'attempts.sqlite3-wal')
    return path.stat().st_size if path.exists() else 0


def storage_growth(directory):
    if storage_wal_bytes(directory) > STORAGE_WAL_ADMISSION_BYTES:
        raise graph.GraphError('STORAGE_PRESSURE: new work requires explicit storage-checkpoint')


def storage_checkpoint_owner(directory, owner, handoff, seq):
    from scripts.masterpiece import graph_handoffs as handoffs
    with connect(directory) as db:
        if storage_state(directory, db)['state'] != 'CURRENT_WAL':
            raise graph.GraphError('storage checkpoint requires admitted WAL')
        record = handoffs.current_record(db)
        if record is None:
            if (owner, handoff, seq) != (None, None, None):
                raise graph.GraphError('ownerless storage checkpoint requires omitted ownership')
            return None
        if type(seq) is not int or (record['owner'], record['id'], record['seq']) != (owner, handoff, seq):
            raise graph.GraphError('storage checkpoint requires exact current ownership')
        return (record['id'], record['head_sha'])


def storage_checkpoint(directory, owner=None, handoff=None, seq=None):
    directory = safe_directory(directory)
    with lease(directory, admit_work=False):
        authority = storage_checkpoint_owner(directory, owner, handoff, seq)
        identity, records = storage_identity(directory), storage_records(directory)
        before = storage_fingerprint(directory)
        if storage_checkpoint_owner(directory, owner, handoff, seq) != authority:
            raise graph.GraphError('storage checkpoint ownership changed')
        with storage_connection(directory, writable=True) as db:
            if db.in_transaction or db.execute('PRAGMA synchronous').fetchone()[0] < 2:
                raise graph.GraphError('storage checkpoint requires FULL durability outside a transaction')
            result = tuple(db.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchone())
            remaining = storage_wal_bytes(directory)
        if (storage_checkpoint_owner(directory, owner, handoff, seq) != authority
                or storage_fingerprint(directory) != before or storage_identity(directory) != identity
                or storage_records(directory) != records):
            raise graph.GraphError('storage evidence changed during checkpoint')
        if result != (0, 0, 0) or remaining != 0:
            raise graph.GraphError(f'STORAGE_BUSY: incomplete checkpoint {result}; WAL bytes={remaining}; explicit retry required')
        return {'state': 'STORAGE_CHECKPOINTED', 'wal_bytes': remaining,
                'authority': 'STORAGE_MAINTENANCE_ONLY', **before}


def storage_record(directory, name):
    container = directory / name
    if not container.exists() and not container.is_symlink():
        return None
    safe_directory(container)
    container_before = container.stat()
    if stat.S_IMODE(container_before.st_mode) != 0o700 or {path.name for path in container.iterdir()} != {'record.json'}:
        raise graph.GraphError('invalid storage record directory')
    path = checked_file(container, 'record.json')
    before = path.stat()
    if stat.S_IMODE(before.st_mode) != 0o600 or before.st_size > 65536:
        raise graph.GraphError('unsafe or oversized storage record')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        opened = os.fstat(stream.fileno())
        raw = stream.read(65537)
        after = os.fstat(stream.fileno())
    witness = lambda item: (item.st_dev, item.st_ino, item.st_mode, item.st_size,
                            item.st_mtime_ns, item.st_ctime_ns, item.st_nlink)
    if (len(raw) > 65536 or len({witness(before), witness(opened), witness(after), witness(path.stat())}) != 1
            or witness(container_before) != witness(container.stat())):
        raise graph.GraphError('storage record changed during observation')
    return graph.strict_json(raw)


def storage_records(directory):
    """Fixed local history schema; this does not grant a transition permission."""
    intent, result = storage_record(directory, STORAGE_INTENT), storage_record(directory, STORAGE_RESULT)
    if intent is None:
        if result is not None:
            raise graph.GraphError('storage result without immutable intent')
        return None, None
    if (not isinstance(intent, dict) or set(intent) != STORAGE_INTENT_FIELDS
            or type(intent['schema_version']) is not int or intent['schema_version'] not in {1, 2}
            or intent['protocol'] != 'GRAPH-WAL-TRANSITION-V' + str(intent['schema_version'])
            or intent['from_mode'] != 'delete' or intent['to_mode'] != 'wal'
            or not storage_same_store(directory, intent['store'])):
        raise graph.GraphError('invalid storage intent or changed store identity')
    if intent['schema_version'] == 2:
        storage_completion_record(intent)
        if result is not None and graph.digest(result) != graph.digest(storage_result(intent)):
            raise graph.GraphError('storage result does not match immutable intent')
        return intent, result
    auth = intent['authorization']
    if not isinstance(auth, dict) or set(auth) != STORAGE_AUTH_FIELDS:
        raise graph.GraphError('invalid storage authorization history')
    for value in (intent['id'], auth['scope'], auth['execution'], auth['handoff']):
        if not isinstance(value, str) or str(uuid.UUID(value)) != value:
            raise graph.GraphError('invalid storage history identifier')
    if (not isinstance(auth['owner'], str) or not auth['owner'] or len(auth['owner']) > 128
            or type(auth['seq']) is not int or auth['seq'] < 0
            or not isinstance(intent['sqlite_version'], str) or len(intent['sqlite_version']) > 64):
        raise graph.GraphError('invalid storage owner, sequence or engine history')
    for value in (intent['logical_sha256'], intent['artifacts_sha256'], auth['head_sha'], auth['source'], auth['closure_sha']):
        if not isinstance(value, str) or len(value) != 64 or any(char not in '0123456789abcdef' for char in value):
            raise graph.GraphError('invalid storage history digest')
    history = intent['history']
    if (not isinstance(history, dict) or set(history) != STORAGE_HISTORY_FIELDS
            or type(history['execution_seq']) is not int or not 0 <= history['execution_seq'] <= 10000):
        raise graph.GraphError('invalid named storage history')
    for field in STORAGE_HISTORY_FIELDS - {'execution_seq'}:
        value = history[field]
        if not isinstance(value, str) or len(value) != 64 or any(char not in '0123456789abcdef' for char in value):
            raise graph.GraphError('invalid named storage history digest')
    if result is not None and graph.digest(result) != graph.digest(storage_result(intent)):
        raise graph.GraphError('storage result does not match immutable intent')
    return intent, result


def storage_digest(value):
    return isinstance(value, str) and len(value) == 64 and all(char in '0123456789abcdef' for char in value)


def storage_uuid(value):
    try:
        return isinstance(value, str) and str(uuid.UUID(value)) == value
    except (ValueError, AttributeError, TypeError):
        return False


def storage_completion_record(intent):
    """V2 has its own exact field set; V1 remains an unchanged strict branch."""
    auth, history = intent['authorization'], intent['history']
    if (not storage_uuid(intent['id']) or not isinstance(auth, dict)
            or set(auth) != STORAGE_COMPLETION_AUTH_FIELDS
            or not isinstance(history, dict) or set(history) != STORAGE_COMPLETION_HISTORY_FIELDS
            or not all(storage_uuid(auth[key]) for key in ('request', 'handoff', 'scope', 'scope_handoff'))
            or any(not isinstance(auth[key], str) or not auth[key] or len(auth[key]) > 128
                   for key in ('owner', 'scope_owner'))
            or any(type(auth[key]) is not int or not 0 <= auth[key] <= 10000 for key in ('seq', 'scope_seq'))
            or not isinstance(auth['attempts'], dict) or set(auth['attempts']) != set(TASKS)
            or not all(storage_uuid(value) for value in auth['attempts'].values())
            or not isinstance(intent['sqlite_version'], str) or len(intent['sqlite_version']) > 64
            or not all(storage_digest(value) for value in (
                intent['logical_sha256'], intent['artifacts_sha256'], auth['request_sha'],
                auth['response_sha'], auth['head_sha'], auth['graph_sha'], auth['binding'],
                auth['epoch'], auth['scope_head_sha'], *history.values()))):
        raise graph.GraphError('invalid V2 storage completion history')


def storage_declaration(request):
    import base64
    required = {'scripts/masterpiece/engineering_graph_runtime.py',
                'scripts/masterpiece/engineering_graph.py', 'docs/architecture/ENGINEERING_GRAPH.md'}
    proposal = request['proposal']
    changes = proposal['capsule']['changes']
    if (proposal['task'] != 'GRAPH-DASHBOARD' or proposal['capsule']['schema_version'] != 1
            or 'recovery' in request or not required <= {change['path'] for change in changes}):
        raise graph.GraphError('storage transition requires its exact reviewed D implementation scope')
    for change in changes:
        if change['path'] in required and (change['after_base64'] is None or
                b'GRAPH-WAL-TRANSITION-V1' not in base64.b64decode(change['after_base64'], validate=True)):
            raise graph.GraphError('storage transition is not explicit in the reviewed implementation scope')


def storage_history(db, authorization, expected=None):
    """Named immutable historical proof, within this connection's snapshot.

    No current-owner/source comparison, recursive connect or approval cache.
    Full current authorization precedes initial capture; pinned prefix hashes
    subsequently prove those already-validated records have not changed.
    """
    from scripts.masterpiece import graph_execution as execution, graph_handoffs as handoffs
    from scripts.masterpiece import graph_scope_policy as policy
    try:
        scope = db.execute('SELECT * FROM graph_scopes WHERE id=?', (authorization['scope'],)).fetchone()
        reservation = db.execute('SELECT * FROM graph_executions WHERE id=?', (authorization['execution'],)).fetchone()
        owner = db.execute('SELECT * FROM graph_handoffs WHERE id=?', (authorization['handoff'],)).fetchone()
    except sqlite3.Error as error:
        raise graph.GraphError('storage historical authority is missing') from error
    if scope is None or reservation is None or owner is None:
        raise graph.GraphError('storage historical authority is missing')
    for field in ('request', 'response', 'closure'):
        raw = scope[field]
        if not isinstance(raw, str) or hashlib.sha256(raw.encode()).hexdigest() != scope[field + '_sha']:
            raise graph.GraphError('storage historical scope bytes changed')
    request, response, closure = (graph.strict_json(scope[field]) for field in ('request', 'response', 'closure'))
    proposal = request['proposal']
    if (request['id'] != scope['id'] or request['exclusions'] != policy.EXCLUSIONS
            or not policy.review(response, request, scope['request_sha'])
            or closure['application']['state'] != 'MATCHES_PROPOSAL'
            or closure['handoff_head'] != authorization['head_sha']
            or scope['closure_sha'] != authorization['closure_sha']):
        raise graph.GraphError('storage historical scope was not accepted and closed as claimed')
    storage_declaration(request)
    base, owner_base = graph.strict_json(reservation['base']), graph.strict_json(owner['base'])
    if (graph.digest(base) != reservation['base_sha'] or graph.digest(owner_base) != owner['base_sha']
            or set(base) != execution.BASE_FIELDS or base['purpose'] != 'IMPLEMENTATION'
            or base['id'] != authorization['execution'] or base['scope'] != authorization['scope']
            or reservation['scope'] != authorization['scope'] or owner_base['id'] != authorization['handoff']
            or owner_base['owner'] != authorization['owner'] or owner_base['selection']['node'] != 'GRAPH-DASHBOARD'):
        raise graph.GraphError('storage historical base identity changed')
    identities = (authorization['handoff'], authorization['owner'], authorization['seq'],
                  'GRAPH-DASHBOARD', authorization['head_sha'])
    if (tuple(base[key] for key in ('handoff', 'owner', 'seq', 'task', 'head')) != identities
            or (proposal['handoff'], proposal['owner'], proposal['seq'], proposal['task'], request['handoff_head']) != identities
            or base['request_sha'] != scope['request_sha'] or base['review_sha'] != scope['response_sha']
            or base['source'] != proposal['source_binding']):
        raise graph.GraphError('storage historical reservation lost its original authority')
    # base.source is pre-change; authorization.source is the attested post-change
    # binding. Requiring equality would reject a real source-changing migration.
    if authorization['seq'] > 10000:
        raise graph.GraphError('storage historical handoff prefix exceeds bound')
    head, count = owner['base_sha'], 0
    for event in db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq<=? ORDER BY seq',
                            (authorization['handoff'], authorization['seq'])):
        count += 1
        payload = graph.strict_json(event['payload'])
        if (event['seq'] != count or event['previous_sha'] != head or event['kind'] not in {'CHECKPOINT', 'REBOUND'}
                or event['sha'] != handoffs.event_digest(authorization['handoff'], count, event['kind'], payload, head)):
            raise graph.GraphError('storage historical handoff prefix changed')
        head = event['sha']
    if count != authorization['seq'] or head != authorization['head_sha']:
        raise graph.GraphError('storage historical handoff head changed')
    limit = expected['execution_seq'] if expected is not None else db.execute(
        'SELECT COALESCE(MAX(seq),0) FROM graph_execution_events WHERE execution=?', (authorization['execution'],)).fetchone()[0]
    if type(limit) is not int or not 0 <= limit <= 10000:
        raise graph.GraphError('storage historical execution prefix exceeds bound')
    head, count = reservation['base_sha'], 0
    for event in db.execute('SELECT * FROM graph_execution_events WHERE execution=? AND seq<=? ORDER BY seq',
                            (authorization['execution'], limit)):
        count += 1
        payload = graph.strict_json(event['payload'])
        if (event['seq'] != count or event['previous_sha'] != head or event['kind'] not in execution.EVENT_FIELDS
                or not isinstance(payload, dict) or set(payload) != execution.EVENT_FIELDS[event['kind']]
                or event['sha'] != execution.event_digest(authorization['execution'], count, event['kind'], payload, head)):
            raise graph.GraphError('storage historical execution prefix changed')
        head = event['sha']
    if count != limit:
        raise graph.GraphError('storage historical execution prefix is incomplete')
    history = {'scope_request_sha': scope['request_sha'], 'scope_review_sha': scope['response_sha'],
               'scope_closure_sha': scope['closure_sha'], 'execution_base_sha': reservation['base_sha'],
               'handoff_base_sha': owner['base_sha'], 'execution_seq': count, 'execution_head': head}
    if expected is not None and graph.digest(history) != graph.digest(expected):
        raise graph.GraphError('storage historical proof no longer matches its immutable intent')
    return history


def storage_handoff_prefix(db, identifier, owner, seq, expected_head):
    """Replay a frozen D handoff prefix, allowing later valid release/events."""
    from scripts.masterpiece import graph_handoffs as handoffs
    row = db.execute('SELECT * FROM graph_handoffs WHERE id=?', (identifier,)).fetchone()
    if row is None:
        raise graph.GraphError('storage completion handoff origin is missing')
    base = graph.strict_json(row['base'])
    selection = base.get('selection') if isinstance(base, dict) else None
    if (not isinstance(base, dict) or graph.digest(base) != row['base_sha'] or base.get('id') != identifier
            or base.get('owner') != owner or not isinstance(selection, dict)
            or selection.get('node') != 'GRAPH-DASHBOARD'
            or seq > row['seq']):
        raise graph.GraphError('storage completion handoff origin changed')
    head, count = row['base_sha'], 0
    for event in db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq<=? ORDER BY seq',
                            (identifier, seq)):
        count += 1
        payload = graph.strict_json(event['payload'])
        if (event['seq'] != count or event['previous_sha'] != head
                or event['kind'] not in {'CHECKPOINT', 'REBOUND'}
                or event['sha'] != handoffs.event_digest(identifier, count, event['kind'], payload, head)):
            raise graph.GraphError('storage completion handoff prefix changed')
        head = event['sha']
    if count != seq or head != expected_head:
        raise graph.GraphError('storage completion handoff head changed')
    return row['base_sha']


def storage_handoff_closure_prefix(db, identifier, seq, head, closure_head):
    """A D closure may follow later legal events on its originating handoff."""
    from scripts.masterpiece import graph_handoffs as handoffs
    if not storage_digest(closure_head):
        raise graph.GraphError('storage completion closure head is invalid')
    if closure_head == head:
        return
    retained = db.execute('SELECT seq FROM graph_handoffs WHERE id=?', (identifier,)).fetchone()
    if retained is None or type(retained['seq']) is not int or retained['seq'] <= seq:
        raise graph.GraphError('storage completion closure exceeds retained D handoff')
    limit = min(retained['seq'], 10000)
    for event in db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? AND seq<=? ORDER BY seq',
                            (identifier, seq, limit)):
        seq += 1
        payload = graph.strict_json(event['payload'])
        if (event['seq'] != seq or event['previous_sha'] != head
                or event['kind'] not in {'CHECKPOINT', 'REBOUND'}
                or event['sha'] != handoffs.event_digest(identifier, seq, event['kind'], payload, head)):
            raise graph.GraphError('storage completion closure is not a legal D handoff prefix')
        head = event['sha']
        if head == closure_head:
            return
    raise graph.GraphError('storage completion closure head is absent from D handoff history')


def storage_completion_history(db, authorization, expected=None):
    """Replay immutable V2 records only from the supplied SQLite snapshot."""
    try:
        row = db.execute('SELECT * FROM graph_completion WHERE id=?', (authorization['request'],)).fetchone()
        scope = db.execute('SELECT * FROM graph_scopes WHERE id=?', (authorization['scope'],)).fetchone()
    except sqlite3.Error as error:
        raise graph.GraphError('storage completion historical authority is missing') from error
    if row is None or scope is None or row['response'] is None or scope['response'] is None or scope['closure'] is None:
        raise graph.GraphError('storage completion historical authority is missing')
    request = graph.strict_json(row['request'])
    response = graph.strict_json(row['response'])
    if (row['id'] != authorization['request'] or row['task'] != 'GRAPH-DASHBOARD'
            or graph.digest(request) != row['request_sha'] or row['request_sha'] != authorization['request_sha']
            or hashlib.sha256(row['response'].encode()).hexdigest() != row['response_sha']
            or row['response_sha'] != authorization['response_sha']
            or request.get('id') != row['id'] or request.get('task') != row['task']
            or request.get('owner') != authorization['owner']
            or request.get('handoff') != authorization['handoff']
            or request.get('seq') != authorization['seq']
            or request.get('head_sha') != authorization['head_sha']
            or request.get('graph_sha256') != authorization['graph_sha']
            or request.get('binding') != authorization['binding']
            or request.get('attempts') != authorization['attempts']
            or request.get('reviewer') == request.get('owner')
            or response.get('request_id') != row['id']
            or response.get('request_sha256') != row['request_sha']
            or response.get('reviewer') != request.get('reviewer')
            or response.get('binding') != authorization['binding']
            or response.get('findings') != [] or response.get('in_scope_limitations') != []
            or response.get('exclusions') != request.get('exclusions')):
        raise graph.GraphError('storage completion historical review changed')
    criteria, assessments = request.get('criteria'), response.get('criteria')
    if (not isinstance(criteria, list) or not criteria or not isinstance(assessments, list)
            or len(criteria) != len(assessments) or not isinstance(request.get('tests'), dict)
            or any(not isinstance(item, dict) or item.get('id') != key
                   or item.get('tests') != request['tests'].get(key)
                   or not isinstance(item.get('scopes'), list)
                   for key, item in zip(criteria, assessments))
            or not any(authorization['scope'] in item['scopes'] for item in assessments)):
        raise graph.GraphError('storage completion historical criteria changed')
    descriptor = next((item for item in request.get('scopes', [])
                       if isinstance(item, dict) and item.get('id') == authorization['scope']), None)
    for field in ('request', 'response', 'closure'):
        raw = scope[field]
        if not isinstance(raw, str) or hashlib.sha256(raw.encode()).hexdigest() != scope[field + '_sha']:
            raise graph.GraphError('storage completion historical scope bytes changed')
    scope_request, scope_response, closure = (graph.strict_json(scope[field])
                                               for field in ('request', 'response', 'closure'))
    if not all(isinstance(item, dict) for item in (scope_request, scope_response, closure)):
        raise graph.GraphError('storage completion historical scope shape changed')
    proposal = scope_request.get('proposal', {})
    if not isinstance(proposal, dict) or not isinstance(closure.get('application'), dict):
        raise graph.GraphError('storage completion historical D application changed')
    if (descriptor is None or descriptor.get('purpose') != 'IMPLEMENTATION'
            or descriptor.get('application') != 'MATCHES_PROPOSAL'
            or descriptor.get('reconciliations') != []
            or descriptor.get('handoff') != authorization['scope_handoff']
            or any(descriptor.get(key) != scope[field] for key, field in (
                ('request_sha256', 'request_sha'), ('review_sha256', 'response_sha'),
                ('closure_sha256', 'closure_sha')))
            or scope_request.get('id') != scope['id']
            or scope_response.get('request_id') != scope['id']
            or scope_response.get('request_sha256') != scope['request_sha']
            or scope_response.get('reviewer') != scope_request.get('reviewer')
            or scope_response.get('exclusions') != scope_request.get('exclusions')
            or scope_response.get('decision') != 'ACCEPT'
            or scope_response.get('findings') != [] or scope_response.get('limitations') != []
            or proposal.get('task') != 'GRAPH-DASHBOARD'
            or proposal.get('owner') != authorization['scope_owner']
            or proposal.get('handoff') != authorization['scope_handoff']
            or proposal.get('seq') != authorization['scope_seq']
            or scope_request.get('handoff_head') != authorization['scope_head_sha']
            or closure.get('application', {}).get('state') != 'MATCHES_PROPOSAL'):
        raise graph.GraphError('storage completion historical D scope changed')
    scope_base_sha = storage_handoff_prefix(db, authorization['scope_handoff'],
        authorization['scope_owner'], authorization['scope_seq'], authorization['scope_head_sha'])
    storage_handoff_closure_prefix(db, authorization['scope_handoff'], authorization['scope_seq'],
                                   authorization['scope_head_sha'], closure.get('handoff_head'))
    history = {'scope_request_sha': scope['request_sha'], 'scope_review_sha': scope['response_sha'],
               'scope_closure_sha': scope['closure_sha'],
               'scope_handoff_base_sha': scope_base_sha,
               'handoff_base_sha': storage_handoff_prefix(db, authorization['handoff'],
                   authorization['owner'], authorization['seq'], authorization['head_sha'])}
    if expected is not None and graph.digest(history) != graph.digest(expected):
        raise graph.GraphError('storage completion proof no longer matches its immutable intent')
    return history


def storage_completion_authorization(directory, owner, handoff, seq, request_id):
    """Current independent D completion is a gate for this fixed storage effect."""
    from scripts.masterpiece import graph_completion as completion
    from scripts.masterpiece import graph_handoffs as handoffs, graph_repairs as repairs
    if not storage_uuid(request_id):
        raise graph.GraphError('storage completion selector is invalid')
    view = completion.observe(directory, include_product=False)
    selected = next((item for item in view['tasks'] if item['id'] == 'GRAPH-DASHBOARD'), None)
    if (selected is None or selected['state'] != 'CURRENT_ENGINEERING_COMPLETION'
            or selected.get('request_id') != request_id):
        raise graph.GraphError('storage transition requires current independent D completion')
    with connect(directory) as db:
        record = handoffs.current_record(db)
        row = db.execute("SELECT * FROM graph_completion WHERE task='GRAPH-DASHBOARD' ORDER BY rowid DESC LIMIT 1").fetchone()
        if (record is None or record['node'] != 'GRAPH-DASHBOARD'
                or (record['id'], record['owner'], record['seq']) != (handoff, owner, seq)
                or row is None or row['id'] != request_id or row['response'] is None):
            raise graph.GraphError('storage completion ownership or latest request changed')
        request = graph.strict_json(row['request'])
        response = graph.strict_json(row['response'])
        eligible = set(completion.implementation_scopes(request['scopes']))
        reviewed = {scope for item in response['criteria'] for scope in item['scopes']}
        named = sorted(eligible & reviewed)
        candidates = [item for item in request['scopes'] if item['id'] in named
                      and item['purpose'] == 'IMPLEMENTATION'
                      and item['application'] == 'MATCHES_PROPOSAL'
                      and item['reconciliations'] == []]
        if (not candidates or request['binding'] != view['binding']
                or selected['request_sha256'] != row['request_sha']
                or selected['review_sha256'] != row['response_sha']
                or (request['owner'], request['handoff'], request['seq'], request['head_sha']) !=
                   (owner, handoff, seq, record['head_sha'])
                or repairs.recovery_epoch(db) != repairs.attempt_epoch(db, request['attempts']['GRAPH-PROJECTION'])
                or repairs.recovery_epoch(db) != repairs.attempt_epoch(db, request['attempts']['GRAPH-RUNTIME'])):
            raise graph.GraphError('storage completion source, epoch or applied D scope changed')
        scope = db.execute('SELECT request FROM graph_scopes WHERE id=?', (candidates[0]['id'],)).fetchone()
        if scope is None:
            raise graph.GraphError('storage completion D scope disappeared')
        origin = graph.strict_json(scope['request'])
        auth = {'request': request_id, 'request_sha': row['request_sha'],
                'response_sha': row['response_sha'], 'owner': owner, 'handoff': handoff,
                'seq': seq, 'head_sha': record['head_sha'], 'graph_sha': request['graph_sha256'],
                'binding': request['binding'], 'attempts': request['attempts'],
                'epoch': repairs.recovery_epoch(db), 'scope': candidates[0]['id'],
                'scope_owner': origin['proposal']['owner'],
                'scope_handoff': origin['proposal']['handoff'], 'scope_seq': origin['proposal']['seq'],
                'scope_head_sha': origin['handoff_head']}
        storage_completion_history(db, auth)
    # The historical origin read can outlive the initial current-source
    # observation. Replay current completion after closing that snapshot so a
    # source/engine change during it cannot authorize the next storage effect.
    if completion.observe(directory, include_product=False) != view:
        raise graph.GraphError('storage completion changed during historical replay')
    return auth


def storage_result(intent):
    return {'schema_version': intent['schema_version'], 'state': 'WAL_ENABLED', 'intent_sha256': graph.digest(intent),
            'store': intent['store'], 'logical_sha256': intent['logical_sha256'],
            'artifacts_sha256': intent['artifacts_sha256']}


@contextmanager
def storage_connection(directory, *, writable=False):
    """Checked SQLite connection, without mode admission; fixed recovery use only."""
    directory = safe_directory(directory)
    path = checked_file(directory, "attempts.sqlite3")
    for suffix in ("-journal", "-wal", "-shm"):
        checked_file(directory, "attempts.sqlite3" + suffix)
    if writable:
        db = sqlite3.connect(path.as_uri() + "?mode=rw", uri=True)
    else:
        if not path.exists():
            raise sqlite3.OperationalError("storage not initialized")
        db = sqlite3.connect(str(path), uri=True)
    db.row_factory = sqlite3.Row
    try:
        with db:
            if not writable:
                db.execute("BEGIN")
            yield db
    finally:
        db.close()


def storage_state(directory, db=None):
    """Read-only mode/history observation, including rejected or pending states."""
    directory = safe_directory(directory)
    if db is None:
        with storage_connection(directory) as connection:
            return storage_state(directory, connection)
    mode = db.execute('PRAGMA journal_mode').fetchone()[0]
    intent, result = storage_records(directory)
    if intent is not None:
        if intent['schema_version'] == 1:
            storage_history(db, intent['authorization'], intent['history'])
        else:
            storage_completion_history(db, intent['authorization'], intent['history'])
    state = 'STORAGE_RECONCILIATION_REQUIRED'
    if mode == 'delete' and intent is None:
        state = 'LEGACY_DELETE'
    elif mode == 'wal' and result is not None:
        if sqlite3.sqlite_version_info < (3, 51, 3):
            raise graph.GraphError('WAL requires the admitted patched SQLite engine')
        for suffix in ('-wal', '-shm'):
            path = checked_file(directory, 'attempts.sqlite3' + suffix)
            if path.exists() and path.stat().st_mode & 0o077:
                raise graph.GraphError('unsafe WAL sidecar permissions')
        state = 'CURRENT_WAL'
    return {'state': state, 'mode': mode, 'intent_sha256': graph.digest(intent) if intent else None,
            'result_sha256': graph.digest(result) if result else None}


@contextmanager
def connect(directory, *, writable=False):
    with storage_connection(directory, writable=writable) as db:
        current = storage_state(directory, db)
        recovery_read = not writable and _STORAGE_RECOVERY_READS.get() == str(directory)
        if current['state'] not in {'LEGACY_DELETE', 'CURRENT_WAL'} and not recovery_read:
            raise graph.GraphError('storage reconciliation required before ordinary access')
        if writable and db.execute('PRAGMA synchronous').fetchone()[0] < 2:
            raise graph.GraphError('graph writes require FULL SQLite durability')
        yield db


def storage_sync_directory(directory):
    descriptor = os.open(directory, os.O_RDONLY | os.O_NOFOLLOW)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def storage_publish(directory, name, value):
    """Publish a nonempty directory atomically, without a hardlink crash window."""
    if name not in {STORAGE_INTENT, STORAGE_RESULT}:
        raise graph.GraphError('storage publication target is not admitted')
    target = directory / name
    if target.exists() or target.is_symlink():
        raise graph.GraphError('storage publication target already exists')
    temporary = directory / ('.storage-' + str(uuid.uuid4()) + '.stage')
    raw = json.dumps(value, sort_keys=True, separators=(',', ':')).encode()
    if len(raw) > 65536:
        raise graph.GraphError('oversized storage publication')
    temporary.mkdir(mode=0o700)
    with os.fdopen(os.open(temporary / 'record.json', os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())
    storage_sync_directory(temporary)
    kind = 'INTENT' if name == STORAGE_INTENT else 'RESULT'
    storage_point('BEFORE_' + kind + '_RENAME')
    if target.exists() or target.is_symlink():
        raise graph.GraphError('storage publication target appeared')
    # The execution lease excludes canonical publishers. An existing valid
    # nonempty directory also makes rename fail at the OS boundary.
    os.rename(temporary, target)
    storage_point('AFTER_' + kind + '_RENAME')
    storage_sync_directory(directory)


def storage_fingerprint(directory):
    """Exact logical SQL and raw canonical run artifacts, not physical DB bytes."""
    from scripts.masterpiece import graph_workspace as workspace
    logical, byte_count = hashlib.sha256(), 0
    with storage_connection(directory) as db:
        for line in db.iterdump():
            raw = line.encode() + b'\n'
            byte_count += len(raw)
            if byte_count > 1024 ** 3:
                raise graph.GraphError('storage migration logical snapshot exceeds 1 GiB')
            logical.update(raw)
    artifacts, total_bytes = {}, 0
    for path in sorted(directory.iterdir()):
        try:
            if str(uuid.UUID(path.name)) != path.name:
                continue
        except ValueError:
            continue
        safe_directory(path)
        for artifact in sorted(path.iterdir()):
            checked_file(path, artifact.name)
            value = workspace.identity(artifact)
            if value is None or value['kind'] != 'file':
                raise graph.GraphError('unsafe canonical storage artifact')
            total_bytes += value['size']
            artifacts[str(artifact.relative_to(directory))] = value
            if len(artifacts) > 10000 or total_bytes > 4 * 1024 ** 3:
                raise graph.GraphError('storage migration artifact snapshot exceeds bound')
    return {'logical_sha256': logical.hexdigest(), 'artifacts_sha256': graph.digest(artifacts)}


def storage_authorization(directory, owner, handoff, seq, execution_id):
    from scripts.masterpiece import graph_execution as execution, graph_handoffs as handoffs
    item, plan = execution.check_context(directory, execution_id, owner, handoff, seq)
    with connect(directory) as db:
        record = handoffs.current_record(db)
        row, request = execution.scope_record(db, item['base'])
        if (record is None or record['node'] != 'GRAPH-DASHBOARD'
                or (record['id'], record['owner'], record['seq']) != (handoff, owner, seq)
                or request['proposal']['task'] != 'GRAPH-DASHBOARD'
                or item['base']['purpose'] != 'IMPLEMENTATION'):
            raise graph.GraphError('storage transition requires its exact reviewed D implementation scope')
        storage_declaration(request)
        authorization = {'scope': row['id'], 'execution': execution_id, 'owner': owner, 'handoff': handoff,
                'seq': seq, 'head_sha': record['head_sha'], 'source': plan['source'], 'closure_sha': plan['closure_sha']}
    # Opening the store replays historical mode admission. Revalidate the
    # current execution after that work, not only before it.
    if execution.check_context(directory, execution_id, owner, handoff, seq) != (item, plan):
        raise graph.GraphError('storage authority changed during historical replay')
    return authorization


def storage_point(name):
    """Fixed interruption injection point for disposable tests only."""


def storage_preservation_fence(directory, snapshot, identity, records, boundary):
    """Leaf fence after semantic replay; never an authorization substitute."""
    if (not storage_same_store(directory, identity)
            or storage_records(directory) != records
            or storage_fingerprint(directory) != snapshot):
        raise graph.GraphError('storage evidence changed ' + boundary)


def storage_acknowledge(directory, owner, handoff, seq, execution_id, intent, result):
    """Acknowledge observed WAL history; never approve current workspace bytes."""
    from scripts.masterpiece import graph_handoffs as handoffs
    authorization = intent['authorization']
    if (authorization['owner'], authorization['handoff'], authorization['seq'],
            authorization['execution']) != (owner, handoff, seq, execution_id):
        raise graph.GraphError('storage acknowledgement requires the original owner/execution')
    snapshot = {key: intent[key] for key in ('logical_sha256', 'artifacts_sha256')}
    if storage_fingerprint(directory) != snapshot:
        raise graph.GraphError('storage evidence changed before acknowledgement')
    with storage_connection(directory) as db:
        state = storage_state(directory, db)
        record = handoffs.current_record(db)
        if (state['mode'] != 'wal' or not storage_same_store(directory, intent['store'])
                or storage_records(directory) != (intent, result)
                or record is None or record['node'] != 'GRAPH-DASHBOARD'
                or (record['id'], record['owner'], record['seq'], record['head_sha']) !=
                (handoff, owner, seq, authorization['head_sha'])):
            raise graph.GraphError('storage historical acknowledgement authority changed')
    storage_preservation_fence(directory, snapshot, intent['store'], (intent, result),
                               'during historical acknowledgement replay')
    acknowledged = storage_result(intent)
    if result is None:
        storage_publish(directory, STORAGE_RESULT, acknowledged)
    else:
        storage_sync_directory(directory)
    return {'state': 'WAL_ENABLED', 'reused': result is not None,
            'result_sha256': graph.digest(acknowledged), 'authority': 'HISTORICAL_STORAGE_ONLY'}


def storage_acknowledge_completion(directory, owner, handoff, seq, request_id, intent, result):
    """V2 WAL acknowledgment uses frozen history, never current completion."""
    from scripts.masterpiece import graph_handoffs as handoffs
    authorization = intent['authorization']
    if (authorization['owner'], authorization['handoff'], authorization['seq'],
            authorization['request']) != (owner, handoff, seq, request_id):
        raise graph.GraphError('storage acknowledgement requires the original owner/completion')
    snapshot = {key: intent[key] for key in ('logical_sha256', 'artifacts_sha256')}
    if result is None and storage_fingerprint(directory) != snapshot:
        raise graph.GraphError('storage evidence changed before acknowledgement')
    with storage_connection(directory) as db:
        state = storage_state(directory, db)
        record = handoffs.current_record(db) if result is None else None
        if (state['mode'] != 'wal' or not storage_same_store(directory, intent['store'])
                or storage_records(directory) != (intent, result)
                or (result is None and (record is None or record['node'] != 'GRAPH-DASHBOARD'
                    or (record['id'], record['owner'], record['seq'], record['head_sha']) !=
                    (handoff, owner, seq, authorization['head_sha'])))):
            raise graph.GraphError('storage historical acknowledgement authority changed')
    if result is None:
        storage_preservation_fence(directory, snapshot, intent['store'], (intent, None),
                                   'during historical completion acknowledgement')
        storage_publish(directory, STORAGE_RESULT, storage_result(intent))
    else:
        if not storage_same_store(directory, intent['store']) or storage_records(directory) != (intent, result):
            raise graph.GraphError('storage completed receipt identity changed')
        storage_sync_directory(directory)
    return {'state': 'WAL_ENABLED', 'reused': result is not None,
            'result_sha256': graph.digest(storage_result(intent)), 'authority': 'HISTORICAL_STORAGE_ONLY'}


def storage_wal_completion(directory, owner, handoff, seq, request_id, *, reconcile=False):
    """GRAPH-WAL-TRANSITION-V2: reviewed D completion permits a fixed legacy switch."""
    token = _STORAGE_RECOVERY_READS.set(str(directory))
    try:
        with lease(directory, admit_work=not reconcile):
            intent, result = storage_records(directory)
            if intent is not None and intent['schema_version'] != 2:
                raise graph.GraphError('storage selector does not match retained protocol')
            current = storage_state(directory)
            if intent is not None and current['mode'] == 'wal':
                if result is None and not reconcile:
                    raise graph.GraphError('pending storage intent requires explicit reconciliation')
                return storage_acknowledge_completion(directory, owner, handoff, seq,
                                                      request_id, intent, result)
            if (current['state'] != ('LEGACY_DELETE' if intent is None else 'STORAGE_RECONCILIATION_REQUIRED')
                    or current['mode'] != 'delete' or (intent is None and reconcile)
                    or (intent is not None and not reconcile)):
                raise graph.GraphError('storage transition lacks an admissible DELETE intent')
            authorization = storage_completion_authorization(directory, owner, handoff, seq, request_id)
            identity, snapshot = storage_identity(directory), storage_fingerprint(directory)
            with storage_connection(directory) as db:
                history = storage_completion_history(db, authorization,
                    intent['history'] if intent is not None else None)
            if intent is None:
                intent = {'schema_version': 2, 'id': str(uuid.uuid4()),
                          'protocol': 'GRAPH-WAL-TRANSITION-V2', 'store': identity,
                          'authorization': authorization, 'from_mode': 'delete', 'to_mode': 'wal',
                          **snapshot, 'history': history, 'sqlite_version': sqlite3.sqlite_version}
                if (storage_completion_authorization(directory, owner, handoff, seq, request_id) != authorization
                        or storage_identity(directory) != identity
                        or storage_state(directory)['state'] != 'LEGACY_DELETE'):
                    raise graph.GraphError('storage completion authority changed before intent publication')
                storage_preservation_fence(directory, snapshot, identity, (None, None),
                                           'before completion intent publication')
                storage_publish(directory, STORAGE_INTENT, intent)
                storage_point('AFTER_INTENT')
            elif (intent['authorization'] != authorization or not storage_same_store(directory, intent['store'])
                    or {key: intent[key] for key in snapshot} != snapshot
                    or intent['history'] != history):
                raise graph.GraphError('pending storage completion intent changed')
            # Every DELETE-mode attempt, including recovery, needs fresh current
            # completion immediately before the effect. Historical-only replay
            # is reserved for explicit reconciliation after a completed switch.
            if (storage_completion_authorization(directory, owner, handoff, seq, request_id) != authorization
                    or storage_state(directory)['mode'] != 'delete'):
                raise graph.GraphError('storage completion authority changed before mode switch')
            storage_preservation_fence(directory, snapshot, intent['store'], (intent, None),
                                       'before completion mode switch')
            storage_sync_directory(directory)
            if not storage_same_store(directory, intent['store']):
                raise graph.GraphError('storage identity changed before completion transition')
            with storage_connection(directory, writable=True) as db:
                if db.execute('PRAGMA synchronous').fetchone()[0] < 2:
                    raise graph.GraphError('storage transition requires FULL durability')
                if db.execute('PRAGMA journal_mode').fetchone()[0] != 'delete':
                    raise graph.GraphError('storage mode changed before completion transition')
                if db.execute('PRAGMA journal_mode=WAL').fetchone()[0] != 'wal':
                    raise graph.GraphError('SQLite refused WAL transition')
            storage_point('AFTER_SWITCH')
            if (storage_state(directory)['mode'] != 'wal'
                    or storage_completion_authorization(directory, owner, handoff, seq, request_id) != authorization):
                raise graph.GraphError('storage completion authority changed before result publication')
            storage_preservation_fence(directory, snapshot, intent['store'], (intent, None),
                                       'before completion result publication')
            result = storage_result(intent)
            storage_publish(directory, STORAGE_RESULT, result)
            storage_point('AFTER_RESULT')
            return {'state': 'WAL_ENABLED', 'reused': False, 'result_sha256': graph.digest(result)}
    finally:
        _STORAGE_RECOVERY_READS.reset(token)


def storage_wal(directory, owner, handoff, seq, execution_id=None, *, request_id=None, reconcile=False):
    """GRAPH-WAL-TRANSITION-V1: explicit owned transition, never an observer write."""
    directory = safe_directory(directory)
    if (execution_id is None) == (request_id is None):
        raise graph.GraphError('storage transition requires exactly one execution or completion selector')
    if type(seq) is not int or seq < 0:
        raise graph.GraphError('storage transition requires a nonnegative integer sequence')
    if sqlite3.sqlite_version_info < (3, 51, 3):
        raise graph.GraphError('WAL requires the admitted patched SQLite engine')
    if request_id is not None:
        return storage_wal_completion(directory, owner, handoff, seq, request_id, reconcile=reconcile)
    token = _STORAGE_RECOVERY_READS.set(str(directory))
    try:
        with lease(directory, admit_work=not reconcile):
            if reconcile:
                pending, acknowledged = storage_records(directory)
                if pending is not None and acknowledged is None and storage_state(directory)['mode'] == 'wal':
                    return storage_acknowledge(directory, owner, handoff, seq, execution_id,
                                               pending, acknowledged)
            authorization = storage_authorization(directory, owner, handoff, seq, execution_id)
            current = storage_state(directory)
            intent, result = storage_records(directory)
            if intent is not None:
                if intent['authorization'] != authorization:
                    raise graph.GraphError('storage intent ownership/source/scope changed')
                if result is not None:
                    if current['state'] != 'CURRENT_WAL':
                        raise graph.GraphError('storage result mode changed')
                    # Reuse preserves the historical receipt, not its old whole-
                    # store fingerprint after legitimate later evidence writes.
                    if (storage_authorization(directory, owner, handoff, seq, execution_id) != authorization
                            or not storage_same_store(directory, intent['store'])
                            or storage_records(directory) != (intent, result)):
                        raise graph.GraphError('storage reuse authority or identity changed')
                    storage_sync_directory(directory)
                    return {'state': 'WAL_ENABLED', 'reused': True, 'result_sha256': graph.digest(result),
                            'authority': 'HISTORICAL_STORAGE_ONLY'}
                if not reconcile:
                    raise graph.GraphError('pending storage intent requires explicit reconciliation')
            elif current['state'] != 'LEGACY_DELETE' or reconcile:
                raise graph.GraphError('storage transition lacks an admissible original intent')
            identity = storage_identity(directory)
            snapshot = storage_fingerprint(directory)
            if intent is None:
                with storage_connection(directory) as db:
                    history = storage_history(db, authorization)
                intent = {'schema_version': 1, 'id': str(uuid.uuid4()), 'protocol': 'GRAPH-WAL-TRANSITION-V1',
                          'store': identity, 'authorization': authorization,
                          'from_mode': 'delete', 'to_mode': 'wal', **snapshot, 'history': history,
                          'sqlite_version': sqlite3.sqlite_version}
                if (storage_authorization(directory, owner, handoff, seq, execution_id) != authorization
                        or storage_identity(directory) != identity
                        or storage_state(directory)['state'] != 'LEGACY_DELETE'):
                    raise graph.GraphError('storage authority changed before intent publication')
                storage_preservation_fence(directory, snapshot, identity, (None, None),
                                           'before intent publication')
                storage_publish(directory, STORAGE_INTENT, intent)
                storage_point('AFTER_INTENT')
            if snapshot != {key: intent[key] for key in snapshot}:
                raise graph.GraphError('storage evidence changed since immutable intent')
            # A fresh replay is required after publication or an interrupted
            # operation; comparing the earlier captured snapshot to itself is
            # not a pre-switch fence.
            if storage_authorization(directory, owner, handoff, seq, execution_id) != authorization:
                raise graph.GraphError('storage evidence or authority changed before mode switch')
            storage_preservation_fence(directory, snapshot, intent['store'], (intent, None),
                                       'before mode switch')
            storage_sync_directory(directory)
            if current['mode'] not in {'delete', 'wal'}:
                raise graph.GraphError('unadmitted storage transition mode')
            if not storage_same_store(directory, intent['store']):
                raise graph.GraphError('storage identity changed before transition')
            with storage_connection(directory, writable=True) as db:
                if db.execute('PRAGMA synchronous').fetchone()[0] < 2:
                    raise graph.GraphError('storage transition requires FULL durability')
                mode = db.execute('PRAGMA journal_mode').fetchone()[0]
                if mode != current['mode']:
                    raise graph.GraphError('storage mode changed before transition')
                if mode == 'delete':
                    if db.execute('PRAGMA journal_mode=WAL').fetchone()[0] != 'wal':
                        raise graph.GraphError('SQLite refused WAL transition')
            storage_point('AFTER_SWITCH')
            if (storage_state(directory)['mode'] != 'wal'
                    or storage_authorization(directory, owner, handoff, seq, execution_id) != authorization):
                raise graph.GraphError('storage evidence or authority changed before acknowledgement')
            storage_preservation_fence(directory, snapshot, intent['store'], (intent, None),
                                       'before acknowledgement')
            result = storage_result(intent)
            storage_publish(directory, STORAGE_RESULT, result)
            storage_point('AFTER_RESULT')
            return {'state': 'WAL_ENABLED', 'reused': False, 'result_sha256': graph.digest(result)}
    finally:
        _STORAGE_RECOVERY_READS.reset(token)


def initialize(directory):
    directory = safe_directory(directory)
    with lease(directory, create=True):
        path = checked_file(directory, "attempts.sqlite3")
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
        os.close(fd)
        with connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("CREATE TABLE attempts (id TEXT PRIMARY KEY, task TEXT NOT NULL, binding TEXT NOT NULL, "
                       "state TEXT NOT NULL, exit_code INTEGER, report_sha TEXT, log_sha TEXT, process_group INTEGER)")
            from scripts.masterpiece.graph_handoffs import create_tables
            create_tables(db)
    return {"initialized": str(directory), "sweep_authority": False}


def report_valid(report, attempt, expected):
    required = {"schema_version", "check", "attempt", "binding", "planned", "successes", "tests_run",
                "failures", "errors", "skipped", "expected_failures", "unexpected_successes"}
    if attempt.get("task") == "GRAPH-RUNTIME":
        required.add("viewer_coexistence")
    if not isinstance(report, dict) or set(report) != required:
        return False
    return (type(report["schema_version"]) is int and report["schema_version"] == 1
            and report["check"] == TASKS[attempt["task"]]["check"]
            and report["attempt"] == attempt["id"] and report["binding"] == attempt["binding"]
            and bool(expected) and report["planned"] == expected and report["successes"] == expected
            and type(report["tests_run"]) is int and report["tests_run"] == len(expected)
            and all(type(report[field]) is int and report[field] == 0 for field in
                    ("failures", "errors", "skipped", "expected_failures", "unexpected_successes"))
            and (attempt["task"] != "GRAPH-RUNTIME" or viewer_report_valid(report["viewer_coexistence"])))


def rows(directory):
    with connect(directory) as db:
        has_table = bool(db.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='attempts'").fetchone())
        if not has_table:
            return []
        return [dict(row) for row in db.execute("SELECT * FROM attempts ORDER BY rowid")]


def artifact(directory, attempt, name):
    if str(uuid.UUID(attempt["id"])) != attempt["id"]:
        raise graph.GraphError("invalid attempt identifier")
    run = safe_directory(directory / attempt["id"])
    return checked_file(run, name)


def retain_diagnostic(directory, attempt, diagnostic):
    """Fixed bounded coordinator data inside the existing hash-bound log."""
    path = artifact(directory, attempt, 'output.log')
    descriptor = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(descriptor, 'ab') as output:
        info = os.fstat(output.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid():
            raise graph.GraphError('unsafe coordinator diagnostic log')
        output.write(b'\n' + DIAGNOSTIC_PREFIX + json.dumps(diagnostic, sort_keys=True).encode() + b'\n')
        output.flush()
        os.fsync(output.fileno())


def retained_diagnostic(directory, attempt):
    """Historical explanation only; never source freshness or check admission."""
    unavailable = {'state': 'UNAVAILABLE', 'verification_authority': False}
    if attempt['state'] == 'RUNNING' or group_alive(attempt.get('process_group')):
        return {**unavailable, 'reason': 'NONTERMINAL'}
    try:
        path = artifact(directory, attempt, 'output.log')
        if path.stat().st_size > 16 * 1024 * 1024:
            return {**unavailable, 'reason': 'LOG_TOO_LARGE'}
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != attempt['log_sha']:
            return {**unavailable, 'reason': 'LOG_CHANGED'}
        lines = raw.splitlines()
        matches = [line for line in lines if line.startswith(DIAGNOSTIC_PREFIX)]
        if not matches:
            return {**unavailable, 'reason': 'LEGACY_OR_INCOMPLETE_LOG'}
        if len(matches) != 1 or not lines or lines[-1] != matches[0]:
            return {**unavailable, 'reason': 'MALFORMED_DIAGNOSTIC'}
        value = graph.strict_json(matches[0][len(DIAGNOSTIC_PREFIX):])
        if (not isinstance(value, dict) or set(value) != DIAGNOSTIC_FIELDS
                or type(value['schema_version']) is not int or value['schema_version'] != 1
                or value['attempt'] != attempt['id'] or value['state'] != attempt['state']
                or value['phase'] not in DIAGNOSTIC_PHASES or value['reason'] not in DIAGNOSTIC_REASONS
                or type(value['elapsed_seconds']) not in {int, float} or not math.isfinite(value['elapsed_seconds'])
                or value['elapsed_seconds'] < 0 or type(value['live_descendants']) is not bool
                or any(value[field] is not None and type(value[field]) is not int for field in ('errno', 'worker_returncode'))
                or value['exception_type'] is not None and (not isinstance(value['exception_type'], str)
                    or not value['exception_type'].isidentifier() or len(value['exception_type']) > 80)):
            return {**unavailable, 'reason': 'MALFORMED_DIAGNOSTIC'}
        reason, state, code = value['reason'], value['state'], value['worker_returncode']
        exception, live = value['exception_type'], value['live_descendants']
        allowed = {'PASSED': {'PASSED'}, 'CHECK_FAILED': {'FAILED'},
                   'STALE_SOURCE': {'STALE'}, 'STALE_GENERATION': {'STALE'},
                   'TIMEOUT': {'INDETERMINATE'}, 'OS_ERROR': {'INDETERMINATE'},
                   'INTERRUPTED': {'INDETERMINATE'},
                   'INVALID_EVIDENCE': {'FAILED', 'INDETERMINATE'}, 'LIVE_DESCENDANTS': {'INDETERMINATE'}}
        if (state not in allowed[reason]
                or attempt.get('exit_code') is not None and attempt['exit_code'] != code
                or live and state != 'INDETERMINATE'
                or exception is None and (value['phase'] != 'FINISHED' or code is None
                    or attempt.get('exit_code') != code or value['errno'] is not None)
                or exception is not None and (state != 'INDETERMINATE' or value['phase'] == 'FINISHED'
                    or reason not in {'TIMEOUT', 'OS_ERROR', 'INVALID_EVIDENCE', 'INTERRUPTED'})
                or reason == 'TIMEOUT' and (exception != 'TimeoutExpired' or value['errno'] is not None)
                or exception == 'TimeoutExpired' and reason != 'TIMEOUT'
                or reason == 'INTERRUPTED' and (exception != 'KeyboardInterrupt' or value['errno'] is not None)
                or exception == 'KeyboardInterrupt' and reason != 'INTERRUPTED'
                or reason == 'OS_ERROR' and exception is None
                or reason in {'PASSED', 'CHECK_FAILED', 'STALE_SOURCE', 'STALE_GENERATION', 'LIVE_DESCENDANTS'}
                    and exception is not None
                or reason == 'PASSED' and (code != 0 or live)
                or reason == 'CHECK_FAILED' and code == 0
                or reason == 'LIVE_DESCENDANTS' and not live
                or reason == 'INVALID_EVIDENCE' and (value['errno'] is not None
                    or state == 'FAILED' and (exception is not None or code != 0)
                    or state == 'INDETERMINATE' and exception is None)):
            return {**unavailable, 'reason': 'INCONSISTENT_DIAGNOSTIC'}
        return {'state': 'RECORDED', 'data': value, 'verification_authority': False}
    except (OSError, ValueError, KeyError, TypeError, OverflowError):
        return {**unavailable, 'reason': 'MISSING_OR_INVALID_DIAGNOSTIC'}


def _generation_snapshot(db, identifiers):
    """Validate once, then retain exact first-row mappings in this transaction."""
    from scripts.masterpiece import graph_repairs
    epoch = graph_repairs.recovery_epoch(db)
    present = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone()
    generations = {}
    for identifier in identifiers:
        if present is None:
            generations[identifier] = epoch
            continue
        row = db.execute('SELECT epoch FROM graph_attempt_epochs WHERE attempt=?', (identifier,)).fetchone()
        if row is None:
            raise graph.GraphError('attempt lacks retained recovery generation')
        generations[identifier] = row['epoch']
    return epoch, generations


def _receipt_valid(directory, attempt, current_binding):
    """Artifact proof only; callers must independently validate recovery state."""
    if (attempt["task"] not in TASKS or attempt["state"] != "PASSED" or attempt["exit_code"] != 0
            or attempt["binding"] != current_binding or group_alive(attempt.get("process_group"))):
        return False
    try:
        raw = artifact(directory, attempt, "result.json").read_bytes()
        log = artifact(directory, attempt, "output.log").read_bytes()
        if (hashlib.sha256(raw).hexdigest() != attempt["report_sha"]
                or hashlib.sha256(log).hexdigest() != attempt["log_sha"]):
            return False
        expected = collect(TASKS[attempt["task"]]["check"])[1]
        return report_valid(graph.strict_json(raw), attempt, expected)
    except (OSError, ValueError, KeyError, TypeError):
        return False


def admitted(directory, attempt, current_binding):
    if (attempt['task'] not in TASKS or attempt['state'] != 'PASSED' or attempt['exit_code'] != 0
            or attempt['binding'] != current_binding or group_alive(attempt.get('process_group'))):
        return False
    with connect(directory) as db:
        epoch, generations = _generation_snapshot(db, [attempt['id']])
        if generations[attempt['id']] != epoch:
            return False
    return _receipt_valid(directory, attempt, current_binding)


def _projection_snapshot(directory):
    with connect(directory) as db:
        attempts = [dict(row) for row in db.execute('SELECT * FROM attempts ORDER BY rowid')]
        epoch, generations = _generation_snapshot(db, [attempt['id'] for attempt in attempts])
    return attempts, epoch, generations


def project(directory, value, current_binding, *, running=False):
    initial = _projection_snapshot(directory)
    attempts, epoch, generations = initial
    live_groups = [attempt["id"] for attempt in attempts if group_alive(attempt.get("process_group"))]
    if (ROOT / 'scripts/masterpiece/graph_execution.py').is_file():
        from scripts.masterpiece import graph_execution
        live_groups.extend(item['execution'] for item in graph_execution._selection_live_groups(directory))
    latest = {attempt["task"]: attempt for attempt in attempts}
    complete, task_states, receipt_sizes = set(), [], {}
    for key, task in check_graph(value).items():
        attempt = latest.get(key)
        waiting = [item for item in task["requires"] if item not in complete]
        if attempt and attempt["state"] == "RUNNING":
            state = "RUNNING" if running else "INDETERMINATE"
        elif (attempt and generations[attempt['id']] == epoch
              and _receipt_valid(directory, attempt, current_binding) and not waiting):
            state = "VERIFIED_LOCAL_CHECK"
            complete.add(key)
            receipt_sizes[key] = {name: artifact(directory, attempt, name).stat().st_size
                                 for name in ('result.json', 'output.log')}
        elif waiting:
            state = "DEPENDENCY_BLOCKED"
        elif attempt and generations[attempt["id"]] != epoch:
            state = "STALE"
        elif attempt and attempt["binding"] == current_binding:
            state = "RETRY_REQUIRED"
        else:
            state = "READY" if not attempt else "STALE"
        task_states.append({"id": key, "state": state, "waiting_on": waiting,
                            "attempt": attempt["id"] if attempt else None,
                            **({'diagnostic': retained_diagnostic(directory, attempt)} if attempt else {}),
                            **({"reason": "fresh verification required after recovery"} if attempt and generations[attempt["id"]] != epoch else {})})
    result = {"execution": "BOUNDED_LOCAL_CHECKS", "binding": current_binding, "checks": task_states,
            "live_process_attempts": live_groups,
            "attempts_retained": len(attempts), "product": graph.status(value),
            "sweep_authority": False, "semantic_approval_authority": False}
    if initial != _projection_snapshot(directory):
        raise graph.GraphError('recovery or attempt evidence changed during check projection')
    # All semantic replay precedes this bounded leaf artifact/process fence.
    for key, sizes in receipt_sizes.items():
        attempt = latest[key]
        for name, field in (('result.json', 'report_sha'), ('output.log', 'log_sha')):
            path = artifact(directory, attempt, name)
            with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as stream:
                before = os.fstat(stream.fileno())
                if (not stat.S_ISREG(before.st_mode) or before.st_uid != os.getuid()
                        or before.st_nlink != 1 or before.st_size != sizes[name]):
                    raise graph.GraphError('unsafe receipt descriptor during check projection')
                raw = stream.read(sizes[name] + 1)
                after = os.fstat(stream.fileno())
            witness = lambda item: (item.st_dev, item.st_ino, item.st_size, item.st_mtime_ns,
                                    item.st_ctime_ns, item.st_mode, item.st_nlink)
            if (len(raw) != sizes[name] or hashlib.sha256(raw).hexdigest() != attempt[field]
                    or len({witness(before), witness(after), witness(artifact(directory, attempt, name).stat())}) != 1):
                raise graph.GraphError('receipt artifact changed during check projection')
        if group_alive(attempt.get('process_group')):
            raise graph.GraphError('verified attempt process appeared during check projection')
    return result


def observe(directory):
    directory = safe_directory(directory)
    value = graph.build()
    current = binding(value)
    running = False
    try:
        # A full projection can replay source and receipts for a long time. The
        # exclusive writer lease is only a point-in-time running-state sample;
        # never retain it across the read-only projection.
        with lease(directory, admit_work=False):
            pass
    except graph.GraphError as error:
        if str(error).startswith("ISOLATED_HELD:"):
            # Only this read-only projection may continue while an isolated
            # worker is live or uncertain. Every writer still refuses the lease.
            # Do not label an unrelated check process running from this fence.
            pass
        elif str(error).startswith("RUNNING:"):
            running = True
        else:
            raise
    return project(directory, value, current, running=running)


def execute(directory, task_id=None, *, retry=False):
    directory = safe_directory(directory)
    with lease(directory) as descriptor:
        return execute_locked(directory, descriptor, task_id, retry=retry)


def execute_locked(directory, descriptor, task_id=None, *, retry=False, join=None):
    value = graph.build()
    current = binding(value)
    view = project(directory, value, current)
    if view["live_process_attempts"]:
        raise graph.GraphError("RUNNING: retained worker descendants still own execution; inspect before retry")
    tasks = {task["id"]: task for task in view["checks"]}
    if task_id is None:
        task_id = next((task["id"] for task in view["checks"] if task["state"] in {"READY", "STALE"}), None)
    if task_id not in tasks:
        raise graph.GraphError("no eligible registered local check; product work requires review/decomposition")
    selected = tasks[task_id]
    if selected["state"] == "VERIFIED_LOCAL_CHECK" and (join is None or selected['attempt'] in join['linked_attempts']):
        if join is not None:
            from scripts.masterpiece import graph_execution
            item, plan = graph_execution.check_context(directory, join['id'], join['owner'], join['handoff'], join['seq'])
            if item['head'] != join['head'] or plan != join['plan']:
                raise graph.GraphError('joined verification changed before runtime reuse')
        return {"reused": selected["attempt"], "task": task_id}
    if selected["waiting_on"] or selected["state"] == "RUNNING":
        raise graph.GraphError("task prerequisites or active execution prohibit dispatch")
    if selected["state"] in {"RETRY_REQUIRED", "INDETERMINATE"} and not retry:
        raise graph.GraphError("explicit --retry required; prior evidence is retained")
    attempt = {"id": str(uuid.uuid4()), "task": task_id, "binding": current}
    run = directory / attempt["id"]
    run.mkdir(mode=0o700)
    from scripts.masterpiece import graph_repairs
    with connect(directory, writable=True) as db:
        db.execute("BEGIN IMMEDIATE")
        epoch = graph_repairs.recovery_epoch(db)
        db.execute("INSERT INTO attempts (id,task,binding,state) VALUES (?,?,?,'RUNNING')",
                   (attempt["id"], task_id, current))
        if db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='graph_attempt_epochs'").fetchone():
            db.execute("INSERT INTO graph_attempt_epochs VALUES (?,?)", (attempt["id"], epoch))
        if join is not None:
            from scripts.masterpiece import graph_execution
            graph_execution.reserve_check(db, join, attempt, epoch)
    command = [sys.executable, "-I", "-B", str(ROOT / "scripts/masterpiece/graph_check_worker.py"),
               TASKS[task_id]["check"], "--result", str(run / "result.json"),
               "--attempt", attempt["id"], "--binding", current,
               "--lease-fds", ",".join(str(fd) for fd in (*INHERITED_LEASES, descriptor))]
    if task_id == "GRAPH-RUNTIME":
        command.extend(["--evidence-dir", str(directory)])
    if (ROOT / 'scripts/masterpiece/graph_dashboard.py').is_file():
        from scripts.masterpiece.graph_dashboard import node_executable
        command.extend(['--node-executable', node_executable()])
    # No inherited application environment or shell. The lock survives parent death.
    environment = {"PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "PYTHONDONTWRITEBYTECODE": "1"}
    process = None
    process_group = None
    started, phase, reason, exception_type, error_number = time.monotonic(), 'LAUNCH', None, None, None
    try:
        with (run / "output.log").open("xb") as output:
            process = subprocess.Popen(command, cwd=ROOT, env=environment, stdout=output, stderr=subprocess.STDOUT,
                                       stdin=subprocess.PIPE, start_new_session=True,
                                       pass_fds=(*INHERITED_LEASES, descriptor))
            process_group = process.pid
            with connect(directory, writable=True) as db:
                db.execute("UPDATE attempts SET process_group=? WHERE id=?", (process_group, attempt["id"]))
            phase = 'WORKER'
            process.communicate(input=(attempt["id"] + "\n").encode(), timeout=worker_timeout(task_id))
        code = process.returncode
        phase = 'RESULT'
        raw = (run / "result.json").read_bytes()
        phase = 'REPORT'
        expected = collect(TASKS[task_id]["check"])[1]
        valid = code == 0 and not group_alive(process_group) and report_valid(graph.strict_json(raw), attempt, expected)
        phase = 'GENERATION'
        with connect(directory) as db:
            same_epoch = epoch == graph_repairs.recovery_epoch(db)
        phase = 'SOURCE'
        same_source = current == binding(graph.build())
        if join is not None:
            from scripts.masterpiece import graph_execution
            graph_execution.terminal_revalidation(directory, join, attempt)
        unchanged = same_source and same_epoch
        state = "PASSED" if valid and unchanged else "FAILED" if unchanged else "STALE"
        reason = ('STALE_SOURCE' if not same_source else 'STALE_GENERATION' if not same_epoch
                  else 'PASSED' if valid else 'CHECK_FAILED' if code != 0 else 'INVALID_EVIDENCE')
        report_sha = hashlib.sha256(raw).hexdigest()
        phase = 'FINISHED'
    except (OSError, ValueError, subprocess.TimeoutExpired, KeyboardInterrupt) as error:
        code, state, report_sha = None, "INDETERMINATE", None
        exception_type = type(error).__name__
        error_number = getattr(error, 'errno', None)
        reason = ('INTERRUPTED' if isinstance(error, KeyboardInterrupt) else
                  'TIMEOUT' if isinstance(error, subprocess.TimeoutExpired) else
                  'OS_ERROR' if isinstance(error, OSError) else 'INVALID_EVIDENCE')
    finally:
        if process is not None:
            try:
                stop_owned_worker(process, process_group)
            except (OSError, ValueError, subprocess.TimeoutExpired, KeyboardInterrupt) as cleanup_error:
                # Cleanup uncertainty cannot skip durable failure recording or
                # erase the original failure. Keep the live-group fence below.
                if exception_type is None:
                    code, state, report_sha = None, 'INDETERMINATE', None
                    phase, exception_type = 'CLEANUP', type(cleanup_error).__name__
                    error_number = getattr(cleanup_error, 'errno', None)
                    reason = ('INTERRUPTED' if isinstance(cleanup_error, KeyboardInterrupt) else
                              'TIMEOUT' if isinstance(cleanup_error, subprocess.TimeoutExpired) else
                              'OS_ERROR' if isinstance(cleanup_error, OSError) else 'INVALID_EVIDENCE')
    live_descendants = group_alive(process_group)
    if live_descendants:
        state = "INDETERMINATE"
        if exception_type is None:
            reason = 'LIVE_DESCENDANTS'
    else:
        process_group = None
    diagnostic = {'schema_version': 1, 'attempt': attempt['id'], 'state': state,
                  'phase': phase, 'reason': reason, 'exception_type': exception_type,
                  'errno': error_number, 'worker_returncode': process.returncode if process is not None else None,
                  'elapsed_seconds': round(time.monotonic() - started, 6), 'live_descendants': live_descendants}
    retain_diagnostic(directory, attempt, diagnostic)
    log_sha = hashlib.sha256((run / "output.log").read_bytes()).hexdigest() if (run / "output.log").is_file() else None
    with connect(directory, writable=True) as db:
        db.execute("UPDATE attempts SET state=?,exit_code=?,report_sha=?,log_sha=?,process_group=? WHERE id=? AND state='RUNNING'",
                   (state, code, report_sha, log_sha, process_group, attempt["id"]))
    return {"task": task_id, "attempt": attempt["id"], "state": state,
            "log": str(run / "output.log"), 'diagnostic': diagnostic, "sweep_authority": False}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("init", "status", "run"))
    parser.add_argument("--evidence-dir", required=True, type=Path)
    parser.add_argument("--task")
    parser.add_argument("--retry", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.command != "run" and (args.task or args.retry):
            raise graph.GraphError("task/retry options apply only to explicit execution")
        result = (initialize(args.evidence_dir) if args.command == "init" else observe(args.evidence_dir)
                  if args.command == "status" else execute(args.evidence_dir, args.task, retry=args.retry))
        print(json.dumps(result, indent=2, sort_keys=True))
        return 1 if result.get("state") in {"FAILED", "STALE", "INDETERMINATE"} else 0
    except (OSError, ValueError, KeyError, TypeError, sqlite3.Error) as error:
        print(json.dumps({"execution": "REFUSED", "error": str(error)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
