#!/usr/bin/env python3
"""Fail-closed receipts and transitions for the masterpiece audit loop.

This module deliberately does not infer completion from prose, filenames, or a
counter in state.json.  Every transition is derived from content-addressed
inputs and is written atomically.  The commands are safe to exercise against
fixtures; none of them dispatches agents, commits, deploys, or applies data.
"""

from __future__ import annotations

import argparse
import ctypes
import errno
import fnmatch
import hashlib
import json
import os
import re
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Callable, Iterable


LANE_RECEIPT_VERSION = 1
LANE_DRAFT_VERSION = 1
LANE_REDUCER_VERSION = 2
AUDIT_LEDGER_VERSION = 2
AUDIT_LEDGER_BOOTSTRAP_VERSION = 1
ANCHOR_VERSION = 3
QUALIFICATION_VERSION = 3
RECONCILIATION_ROLL_FORWARD_VERSION = 2
RECONCILIATION_TRANSITION_VERSION = 1
TRANSITION_FINDINGS_VERSION = 2
CANDIDATE_INVENTORY_VERSION = 1
ORIGIN_CORRECTION_VERSION = 1


def _configured_task_file_cap() -> int:
    """Return the bounded work-unit size, never exceeding the invariant cap."""
    raw = os.environ.get("MASTERPIECE_MAX_TASK_FILES", "40")
    if not re.fullmatch(r"[0-9]+", raw):
        raise ValueError("MASTERPIECE_MAX_TASK_FILES must be an integer from 1 through 40")
    value = int(raw)
    if not 1 <= value <= 40:
        raise ValueError("MASTERPIECE_MAX_TASK_FILES must be an integer from 1 through 40")
    return value


MAX_TASK_FILES = _configured_task_file_cap()
PARTITION_PLAN_VERSION = 3
MATRIX_CONTRACT_VERSION = 1
FLEET_IMPORT_VERSION = 1
R122_FLEET_OUTPUTS = 70
R122_FLEET_COMPLETED = 21
R122_FLEET_CANDIDATES = 66
R122_FLEET_INPUT_FILENAME = "r122-fleet-candidates.json"
LANE_IDS = tuple(f"L{number:02d}" for number in range(51))
SHA256_LENGTH = 64
MUTABLE_CONTROL_OUTPUTS = frozenset(
    {
        "scripts/masterpiece/state.json",
        "scripts/masterpiece/state.json.bak",
        "scripts/masterpiece/audited_files.json",
    }
)
RECONCILIATION_ROLL_FORWARD_KIND = "RECONCILIATION_ROLL_FORWARD"
ORIGIN_CORRECTION_KIND = "R122_ORIGIN_FINGERPRINT_CORRECTION"
CANDIDATE_INVENTORY_KIND = "R123_R124_TAKEOVER_CANDIDATES"
PLATFORM_INVARIANTS_PATH = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
CANONICAL_REACHABLE_PATH = "scripts/masterpiece/reachable_files.json"
CANONICAL_ANGLES_MANIFEST_PATH = "scripts/masterpiece/angles/manifest.json"

PARTITION_TASK_KEYS = {
    "id",
    "angle_id",
    "shard",
    "angle_scope_sha256",
    "kind",
    "pinned_ref",
    "brief_path",
    "brief_sha256",
    "prompt_sha256",
    "assigned_files",
    "source_fingerprint",
    "status",
    "exit_code",
    "artifact_path",
    "artifact_sha256",
    "artifact_valid",
    "artifact_error",
    "status_file",
    "resumed",
}
PARTITION_ARTIFACT_KEYS = {"angle", "examined", "coverage", "findings"}
PARTITION_DISPATCH_KEYS = {
    "schema_version",
    "outcome",
    "complete",
    "round",
    "round_dir",
    "raw_mode",
    "mode",
    "bounded_partition",
    "matrix_fingerprint",
    "matrix_contract",
    "anchor_id",
    "question_fingerprint",
    "qualification",
    "expected_tasks",
    "completed_tasks",
    "incomplete_tasks",
    "task_count",
    "assigned_files",
    "source",
    "manifest",
    "tasks",
    "quota_block",
    "phase",
}
PARTITION_QUALIFICATION_KEYS = {
    "eligible",
    "recovery",
    "preconditions_met",
    "clean_source",
    "anchor_eligible",
    "anchor_preconditions_met",
    "anchor_reasons",
    "active_writers_declared",
    "exclusive_lock",
    "retirement_forbidden",
    "reasons",
}
PARTITION_SOURCE_KEYS = {
    "repo_root",
    "head",
    "base_tree",
    "pre_tree_fingerprint",
    "post_tree_fingerprint",
    "moved",
    "manifest",
}
PARTITION_FINDING_KEYS = {
    "title",
    "severity",
    "file",
    "trigger",
    "wrong_outcome",
    "evidence",
    "ruled_out",
    "fix_sketch",
}

# INV-VERIFY-030: the canonical battery is policy, not caller-selected prose.
# These commands are deliberately exact and ordered: Docker viability precedes
# the backend run, the receipt is checked immediately, then the full CI mirror
# runs with mandatory semgrep enforcement.
MANDATORY_CENTRAL_COMMANDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("docker-info", ("docker", "info")),
    (
        "canonical-backend-run",
        ("node", "scripts/canonical-backend-verification.mjs", "run"),
    ),
    (
        "canonical-backend-check",
        ("node", "scripts/canonical-backend-verification.mjs", "check"),
    ),
    (
        "ci-local-gates",
        (
            "env",
            "CI=1",
            "SEMGREP_REQUIRED=1",
            "bash",
            "scripts/ci-local-gates.sh",
        ),
    ),
)
MANDATORY_ARTIFACT_PATHS = frozenset(
    {
        ".git/brightpath-verification/backend.json",
        ".git/brightpath-verification/backend.log",
    }
)

# INV-VERIFY-027: these source surfaces are part of a complete audit question
# even though several are absent from the runtime reachability inventory.  A
# manifest-derived matrix must cover every tracked path in each surface.
MANDATORY_SURFACES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("database_migrations", ("supabase/migrations/**",)),
    ("ci_workflows", (".github/workflows/**",)),
    ("repository_scripts", ("scripts/**",)),
    ("shared_contract_packages", ("packages/**",)),
    (
        "native_release_config",
        (
            "apps/flutter/pubspec.yaml",
            "apps/flutter/pubspec.lock",
            "apps/flutter/android/**",
            "apps/flutter/ios/**",
        ),
    ),
)


class ContractError(ValueError):
    """An input failed a fail-closed control-plane contract."""


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ContractError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path: Path | str) -> Any:
    path = Path(path)
    try:
        return json.loads(path.read_text(), object_pairs_hook=_reject_duplicate_keys)
    except (OSError, json.JSONDecodeError) as error:
        raise ContractError(f"cannot read strict JSON {path}: {error}") from error


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_value(value: Any) -> str:
    return sha256_bytes(canonical_bytes(value))


def sha256_file(path: Path | str) -> str:
    path = Path(path)
    try:
        return sha256_bytes(path.read_bytes())
    except OSError as error:
        raise ContractError(f"cannot hash {path}: {error}") from error


def is_sha256(value: Any) -> bool:
    return (
        isinstance(value, str)
        and len(value) == SHA256_LENGTH
        and all(character in "0123456789abcdef" for character in value)
    )


def is_git_oid(value: Any) -> bool:
    return (
        isinstance(value, str)
        and len(value) in {40, 64}
        and all(character in "0123456789abcdef" for character in value)
    )


def atomic_json(path: Path | str, value: Any) -> None:
    atomic_bytes(path, canonical_bytes(value) + b"\n")


def atomic_bytes(path: Path | str, value: bytes) -> None:
    """Replace a mutable control or private staging file atomically."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    original_mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else None
    descriptor, temporary = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
    )
    try:
        if original_mode is not None:
            os.fchmod(descriptor, original_mode)
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(value)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
        if original_mode is not None and stat.S_IMODE(path.stat().st_mode) != original_mode:
            raise ContractError(f"atomic replacement changed file mode: {path}")
        directory = os.open(path.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    except Exception:
        try:
            os.unlink(temporary)
        except OSError:
            pass
        raise


def immutable_destination(path: Path | str) -> Path:
    """Canonicalize a destination's parent without following its leaf.

    ``Path.resolve()`` on the whole destination follows a dangling final
    symlink and can redirect a supposedly new publication into an attacker-
    selected target.  Immutable publication resolves only the parent; the leaf
    is handed unchanged to the kernel's no-replace operation.
    """
    path = Path(path).expanduser()
    if not path.name:
        raise ContractError("immutable destination must name a leaf path")
    return path.parent.resolve() / path.name


def _rename_no_replace(source: Path, destination: Path) -> None:
    """Atomically publish one same-filesystem path without replacing a peer.

    Python's portable rename APIs may replace an existing file, and an
    existence check followed by rename has a race.  The masterpiece evidence
    plane therefore uses the host kernel's exclusive rename primitive and
    fails closed on hosts that cannot provide one.
    """
    source = Path(source)
    destination = immutable_destination(destination)
    libc = ctypes.CDLL(None, use_errno=True)
    source_bytes = os.fsencode(source)
    destination_bytes = os.fsencode(destination)
    if sys.platform.startswith("linux"):
        renameat2 = getattr(libc, "renameat2", None)
        if renameat2 is None:
            raise ContractError("Linux renameat2(RENAME_NOREPLACE) is unavailable")
        renameat2.argtypes = [
            ctypes.c_int,
            ctypes.c_char_p,
            ctypes.c_int,
            ctypes.c_char_p,
            ctypes.c_uint,
        ]
        renameat2.restype = ctypes.c_int
        result = renameat2(
            -100, source_bytes, -100, destination_bytes, 1  # AT_FDCWD / RENAME_NOREPLACE
        )
    elif sys.platform == "darwin":
        renamex_np = getattr(libc, "renamex_np", None)
        if renamex_np is None:
            raise ContractError("Darwin renamex_np(RENAME_EXCL) is unavailable")
        renamex_np.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint]
        renamex_np.restype = ctypes.c_int
        result = renamex_np(source_bytes, destination_bytes, 0x00000004)  # RENAME_EXCL
    else:
        raise ContractError(
            f"atomic no-replace publication is unsupported on {sys.platform}"
        )
    if result != 0:
        error_number = ctypes.get_errno()
        if error_number in {errno.EEXIST, errno.ENOTEMPTY}:
            raise ContractError(f"immutable destination already exists: {destination}")
        raise ContractError(
            f"cannot atomically publish {destination}: {os.strerror(error_number)}"
        )
    directory = os.open(destination.parent, os.O_RDONLY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def _staged_directory_manifest(staging: Path | str) -> dict[str, dict[str, str]]:
    """Bind exact directory topology and file bytes; reject links/special nodes."""
    staging = Path(staging)
    try:
        staging_mode = staging.lstat().st_mode
    except OSError as error:
        raise ContractError(f"cannot inspect staged directory {staging}: {error}") from error
    if not stat.S_ISDIR(staging_mode) or stat.S_ISLNK(staging_mode):
        raise ContractError(f"staged publication is not a real directory: {staging}")
    manifest: dict[str, dict[str, str]] = {}
    for candidate in sorted(staging.rglob("*")):
        relative = candidate.relative_to(staging).as_posix()
        mode = candidate.lstat().st_mode
        if stat.S_ISLNK(mode) or not (stat.S_ISDIR(mode) or stat.S_ISREG(mode)):
            raise ContractError(
                f"staged directory contains a link or special node: {relative}"
            )
        if stat.S_ISDIR(mode):
            manifest[relative] = {"type": "directory"}
        else:
            manifest[relative] = {
                "type": "file",
                "sha256": sha256_file(candidate),
            }
    if not manifest:
        raise ContractError(f"staged directory contains no files: {staging}")
    return manifest


def _intended_directory_manifest(files: dict[str, str]) -> dict[str, dict[str, str]]:
    """Derive an exact tree solely from caller-declared file bindings."""
    if not files:
        raise ContractError("intended directory manifest must declare at least one file")
    manifest: dict[str, dict[str, str]] = {}
    for raw_path, digest in files.items():
        relative = safe_relative(raw_path, "intended directory file")
        if not is_sha256(digest):
            raise ContractError(f"intended directory file digest is invalid: {relative}")
        parts = Path(relative).parts
        for depth in range(1, len(parts)):
            directory_path = Path(*parts[:depth]).as_posix()
            existing = manifest.get(directory_path)
            if existing is not None and existing != {"type": "directory"}:
                raise ContractError(
                    f"intended directory path collides with a file: {directory_path}"
                )
            manifest[directory_path] = {"type": "directory"}
        existing = manifest.get(relative)
        if existing is not None:
            raise ContractError(f"intended directory file is duplicated: {relative}")
        manifest[relative] = {"type": "file", "sha256": digest}
    return dict(sorted(manifest.items()))


def _add_intended_binding(
    files: dict[str, str], binding: Any, label: str
) -> None:
    """Add one explicit relative path/SHA binding without consulting staging."""
    binding = require_object(binding, label)
    require_exact_keys(binding, {"path", "sha256"}, label)
    relative = safe_relative(binding["path"], f"{label}.path")
    digest = binding["sha256"]
    if not is_sha256(digest):
        raise ContractError(f"{label}.sha256 must be a SHA-256 digest")
    if relative in files:
        raise ContractError(f"intended directory file is duplicated: {relative}")
    files[relative] = digest


def publish_directory_new(
    staging: Path | str,
    destination: Path | str,
    expected_manifest: dict[str, dict[str, str]],
) -> None:
    """Publish a validated private directory with atomic no-clobber semantics."""
    staging = Path(staging)
    destination = immutable_destination(destination)
    actual_manifest = _staged_directory_manifest(staging)
    if actual_manifest != expected_manifest:
        raise ContractError(f"staged directory failed exact manifest validation: {staging}")
    if staging.parent.resolve() != destination.parent.resolve():
        raise ContractError("immutable directory staging must share its destination parent")
    _rename_no_replace(staging, destination)


def atomic_bytes_new(path: Path | str, value: bytes) -> None:
    """Validate and atomically publish a new immutable file without clobbering."""
    path = immutable_destination(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    staging_dir = Path(
        tempfile.mkdtemp(prefix=f".{path.name}.publish.", dir=path.parent)
    )
    staged = staging_dir / path.name
    try:
        atomic_bytes(staged, value)
        if not staged.is_file() or staged.read_bytes() != value:
            raise ContractError(f"staged immutable file failed validation: {path}")
        _rename_no_replace(staged, path)
    finally:
        shutil.rmtree(staging_dir, ignore_errors=True)


def atomic_json_new(
    path: Path | str,
    value: Any,
    validator: Callable[[Path], Any] | None = None,
) -> None:
    """Validate and atomically publish canonical JSON at a new immutable path."""
    path = immutable_destination(path)
    payload = canonical_bytes(value) + b"\n"

    def validate_staged(staged: Path) -> None:
        if read_json(staged) != value or staged.read_bytes() != payload:
            raise ContractError(f"staged immutable JSON failed validation: {path}")
        if validator is not None:
            validator(staged)

    path.parent.mkdir(parents=True, exist_ok=True)
    staging_dir = Path(
        tempfile.mkdtemp(prefix=f".{path.name}.publish.", dir=path.parent)
    )
    staged = staging_dir / path.name
    try:
        atomic_bytes(staged, payload)
        validate_staged(staged)
        _rename_no_replace(staged, path)
    finally:
        shutil.rmtree(staging_dir, ignore_errors=True)


def require_object(value: Any, label: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ContractError(f"{label} must be an object")
    return value


def require_nonempty_string(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ContractError(f"{label} must be a non-empty string")
    return value


def safe_identifier(value: Any, label: str) -> str:
    text = require_nonempty_string(value, label)
    if (
        len(text) > 80
        or text in {".", ".."}
        or any(character not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for character in text)
    ):
        raise ContractError(f"{label} must contain only letters, digits, '_' or '-'")
    return text


def require_exact_keys(value: dict[str, Any], keys: set[str], label: str) -> None:
    actual = set(value)
    if actual != keys:
        missing = sorted(keys - actual)
        extra = sorted(actual - keys)
        raise ContractError(
            f"{label} keys differ (missing={missing}, extra={extra})"
        )


def safe_relative(value: Any, label: str) -> str:
    text = require_nonempty_string(value, label)
    path = Path(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise ContractError(f"{label} must be a normalized relative path")
    return text


def require_real_file(path: Path | str, label: str) -> Path:
    """Require a regular leaf without following a final-component symlink."""
    path = immutable_destination(path)
    try:
        mode = path.lstat().st_mode
    except OSError as error:
        raise ContractError(f"{label} is missing or unreadable: {error}") from error
    if stat.S_ISLNK(mode) or not stat.S_ISREG(mode):
        raise ContractError(f"{label} is not a real regular file")
    return path


def require_real_directory(path: Path | str, label: str) -> Path:
    """Require a directory leaf without following a final-component symlink."""
    path = immutable_destination(path)
    try:
        mode = path.lstat().st_mode
    except OSError as error:
        raise ContractError(f"{label} is missing or unreadable: {error}") from error
    if stat.S_ISLNK(mode) or not stat.S_ISDIR(mode):
        raise ContractError(f"{label} is not a real directory")
    return path


def _real_relative_file(base: Path, relative: str, label: str) -> Path:
    """Walk a safe relative path with lstat, rejecting every linked component."""
    base = require_real_directory(base, f"{label} evidence root")
    current = base
    parts = Path(relative).parts
    for index, component in enumerate(parts):
        current = current / component
        try:
            mode = current.lstat().st_mode
        except OSError as error:
            raise ContractError(f"{label} is missing: {relative}") from error
        final = index == len(parts) - 1
        if stat.S_ISLNK(mode) or (final and not stat.S_ISREG(mode)) or (
            not final and not stat.S_ISDIR(mode)
        ):
            raise ContractError(f"{label} contains a linked or special path: {relative}")
    return current


def _validate_exact_evidence_tree(
    evidence_root: Path,
    intended_files: dict[str, str],
    label: str,
) -> None:
    evidence_root = require_real_directory(evidence_root, label)
    intended = _intended_directory_manifest(intended_files)
    actual = _staged_directory_manifest(evidence_root)
    if actual != intended:
        raise ContractError(f"{label} differs from its exact intended manifest")


def bound_file(
    base: Path, item: Any, label: str, *, require_nonempty: bool = False
) -> dict[str, str]:
    item = require_object(item, label)
    require_exact_keys(item, {"path", "sha256"}, label)
    relative = safe_relative(item["path"], f"{label}.path")
    digest = item["sha256"]
    if not is_sha256(digest):
        raise ContractError(f"{label}.sha256 is not a lowercase SHA-256")
    path = _real_relative_file(base, relative, label)
    if require_nonempty and path.stat().st_size == 0:
        raise ContractError(f"{label} is empty: {relative}")
    if sha256_file(path) != digest:
        raise ContractError(f"{label} digest does not match: {relative}")
    return {"path": relative, "sha256": digest}


def git_output(root: Path, *arguments: str) -> bytes:
    try:
        return subprocess.run(
            ["git", *arguments],
            cwd=root,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        ).stdout
    except subprocess.CalledProcessError as error:
        message = error.stderr.decode(errors="replace").strip()
        raise ContractError(f"git {' '.join(arguments)} failed: {message}") from error


def _status_without_mutable_outputs(raw: bytes) -> bytes:
    """Remove only audit-ledger status records from a NUL-delimited status."""
    fields = raw.split(b"\0")
    kept: list[bytes] = []
    index = 0
    while index < len(fields):
        record = fields[index]
        if not record:
            index += 1
            continue
        path_field = record[3:] if len(record) >= 3 and record[2:3] == b" " else record
        paths = [path_field.decode("utf-8", "surrogateescape")]
        has_original = (
            len(record) >= 2
            and (record[:1] in {b"R", b"C"} or record[1:2] in {b"R", b"C"})
            and index + 1 < len(fields)
            and fields[index + 1]
        )
        if has_original:
            paths.append(fields[index + 1].decode("utf-8", "surrogateescape"))
        if any(path not in MUTABLE_CONTROL_OUTPUTS for path in paths):
            kept.append(record)
            if has_original:
                kept.append(fields[index + 1])
        index += 2 if has_original else 1
    return b"\0".join(kept) + (b"\0" if kept else b"")


def source_snapshot(
    root: Path | str, *, explicit_paths: Iterable[str] = ()
) -> dict[str, Any]:
    """Bind tracked source plus explicitly declared derived runtime inputs."""
    root = Path(root).resolve()
    git_root = Path(git_output(root, "rev-parse", "--show-toplevel").decode().strip()).resolve()
    if root != git_root:
        raise ContractError(f"root must be the repository root ({git_root})")
    head = git_output(root, "rev-parse", "HEAD").decode().strip()
    tracked_paths = {
        part.decode("utf-8", "surrogateescape")
        for part in git_output(root, "ls-files", "-z").split(b"\0")
        if part and part.decode("utf-8", "surrogateescape") not in MUTABLE_CONTROL_OUTPUTS
    }
    declared_paths = {
        safe_relative(path, f"explicit source path {index}")
        for index, path in enumerate(explicit_paths)
        if safe_relative(path, f"explicit source path {index}") not in MUTABLE_CONTROL_OUTPUTS
    }
    paths = sorted(tracked_paths | declared_paths)
    manifest = []
    for relative in paths:
        path = root / relative
        try:
            payload = os.fsencode(os.readlink(path)) if path.is_symlink() else path.read_bytes()
        except OSError as error:
            raise ContractError(f"tracked source is unreadable: {relative}: {error}") from error
        manifest.append({"path": relative, "sha256": sha256_bytes(payload)})
    status = _status_without_mutable_outputs(
        git_output(root, "status", "--porcelain=v1", "-z", "--untracked-files=all")
    )
    fingerprint = sha256_value({"head": head, "files": manifest})
    return {
        "head": head,
        "clean": not status,
        "status_sha256": sha256_bytes(status),
        "fingerprint": fingerprint,
        "manifest": manifest,
    }


def require_clean_snapshot(
    root: Path | str, *, explicit_paths: Iterable[str] = ()
) -> dict[str, Any]:
    snapshot = source_snapshot(root, explicit_paths=explicit_paths)
    if not snapshot["clean"]:
        raise ContractError("the audited source tree is not clean")
    return snapshot


def lane_source_snapshot(root: Path | str) -> dict[str, Any]:
    """Clean code/input identity that survives atomic control-output commits."""
    snapshot = require_clean_snapshot(root)
    manifest = [
        item for item in snapshot["manifest"] if item["path"] not in MUTABLE_CONTROL_OUTPUTS
    ]
    return {
        "head": snapshot["head"],
        "clean": True,
        "fingerprint": sha256_value({"files": manifest}),
        "manifest": manifest,
    }


def require_lane_origin(
    root: Path, origin_head: str, current: dict[str, Any]
) -> None:
    """Prove the receipt's commit exists and differs only in control outputs."""
    if not is_git_oid(origin_head):
        raise ContractError("lane receipt source.head is not a full git object id")
    try:
        resolved = git_output(root, "rev-parse", "--verify", f"{origin_head}^{{commit}}")
    except ContractError as error:
        raise ContractError("lane receipt source.head is not a reachable commit") from error
    if resolved.decode().strip() != origin_head:
        raise ContractError("lane receipt source.head is not an exact commit identity")
    command = [
        "git",
        "diff",
        "--quiet",
        origin_head,
        current["head"],
        "--",
        ".",
        *(f":(exclude){path}" for path in sorted(MUTABLE_CONTROL_OUTPUTS)),
    ]
    result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode == 1:
        raise ContractError("lane receipt source commit differs in a tracked audit input")
    if result.returncode != 0:
        raise ContractError(
            "cannot compare lane receipt source commit: "
            + result.stderr.decode(errors="replace").strip()
        )


def _resolve_exact_commit(root: Path, value: Any, label: str) -> str:
    if not is_git_oid(value):
        raise ContractError(f"{label} is not a full git object id")
    try:
        resolved = git_output(root, "rev-parse", "--verify", f"{value}^{{commit}}")
    except ContractError as error:
        raise ContractError(f"{label} is not a reachable commit") from error
    commit = resolved.decode().strip()
    if commit != value:
        raise ContractError(f"{label} is not an exact commit identity")
    return commit


def _require_ancestor(root: Path, ancestor: str, descendant: str, label: str) -> None:
    result = subprocess.run(
        ["git", "merge-base", "--is-ancestor", ancestor, descendant],
        cwd=root,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode == 0:
        return
    if result.returncode == 1:
        raise ContractError(f"{label} is a gap or fork")
    raise ContractError(
        f"cannot prove {label}: {result.stderr.decode(errors='replace').strip()}"
    )


def _git_tree_entries(root: Path, commit: str) -> dict[str, dict[str, str]]:
    """Return tracked commit entries with byte digests, without checking out."""
    raw = git_output(root, "ls-tree", "-r", "-z", "--full-tree", commit)
    parsed: list[tuple[str, str, str, str]] = []
    for position, record in enumerate(part for part in raw.split(b"\0") if part):
        try:
            metadata, encoded_path = record.split(b"\t", 1)
            mode, object_type, oid = metadata.decode().split(" ", 2)
            relative = encoded_path.decode("utf-8", "surrogateescape")
        except (ValueError, UnicodeError) as error:
            raise ContractError(f"cannot parse git tree record {position}") from error
        safe_relative(relative, f"git tree path {position}")
        if relative in MUTABLE_CONTROL_OUTPUTS:
            continue
        parsed.append((relative, mode, object_type, oid))

    object_ids = list(dict.fromkeys(oid for _path, _mode, _type, oid in parsed))
    process = subprocess.run(
        ["git", "cat-file", "--batch"],
        cwd=root,
        input=b"".join(oid.encode() + b"\n" for oid in object_ids),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if process.returncode != 0:
        raise ContractError(
            "cannot content-address git tree objects: "
            + process.stderr.decode(errors="replace").strip()
        )
    payload = process.stdout
    offset = 0
    digests: dict[str, str] = {}
    for expected_oid in object_ids:
        newline = payload.find(b"\n", offset)
        if newline < 0:
            raise ContractError("git cat-file batch output ended before its header")
        header = payload[offset:newline].decode(errors="replace").split()
        offset = newline + 1
        if len(header) != 3 or header[0] != expected_oid:
            raise ContractError("git cat-file batch output changed object identity")
        try:
            size = int(header[2])
        except ValueError as error:
            raise ContractError("git cat-file batch output has an invalid size") from error
        end = offset + size
        if end >= len(payload) or payload[end : end + 1] != b"\n":
            raise ContractError("git cat-file batch output ended before its object")
        digests[expected_oid] = sha256_bytes(payload[offset:end])
        offset = end + 1
    if offset != len(payload):
        raise ContractError("git cat-file batch output has trailing bytes")

    return {
        relative: {
            "mode": mode,
            "type": object_type,
            "oid": oid,
            "sha256": digests[oid],
        }
        for relative, mode, object_type, oid in parsed
    }


def lane_source_at_commit(root: Path | str, commit: str) -> dict[str, Any]:
    root = Path(root).resolve()
    commit = _resolve_exact_commit(root, commit, "lane source commit")
    entries = _git_tree_entries(root, commit)
    manifest = [
        {"path": relative, "sha256": entries[relative]["sha256"]}
        for relative in sorted(entries)
    ]
    return {
        "head": commit,
        "fingerprint": sha256_value({"files": manifest}),
        "manifest": manifest,
        "tree_entries": entries,
    }


def changed_path_manifest(root: Path | str, before: str, after: str) -> list[dict[str, Any]]:
    root = Path(root).resolve()
    before = _resolve_exact_commit(root, before, "transition predecessor")
    after = _resolve_exact_commit(root, after, "transition successor")
    before_entries = _git_tree_entries(root, before)
    after_entries = _git_tree_entries(root, after)
    return [
        {
            "path": relative,
            "before": before_entries.get(relative),
            "after": after_entries.get(relative),
        }
        for relative in sorted(set(before_entries) | set(after_entries))
        if before_entries.get(relative) != after_entries.get(relative)
    ]


def _validate_file_list(
    values: Any, base: Path, label: str, *, nonempty_files: bool = False
) -> list[dict[str, str]]:
    if not isinstance(values, list) or not values:
        raise ContractError(f"{label} must be a non-empty array")
    files = [
        bound_file(base, item, f"{label}[{index}]", require_nonempty=nonempty_files)
        for index, item in enumerate(values)
    ]
    paths = [item["path"] for item in files]
    if len(paths) != len(set(paths)):
        raise ContractError(f"{label} contains duplicate paths")
    return files


def _validate_command_proof(value: Any, evidence_root: Path, label: str) -> dict[str, Any]:
    value = require_object(value, label)
    require_exact_keys(value, {"argv", "exit_code", "log"}, label)
    argv = value["argv"]
    if not isinstance(argv, list) or not argv or any(
        not isinstance(part, str) or not part for part in argv
    ):
        raise ContractError(f"{label}.argv must be a non-empty string array")
    exit_code = value["exit_code"]
    if isinstance(exit_code, bool) or not isinstance(exit_code, int):
        raise ContractError(f"{label}.exit_code must be an integer")
    log = bound_file(evidence_root, value["log"], f"{label}.log", require_nonempty=True)
    return {"argv": argv, "exit_code": exit_code, "log": log}


def _lane_id_from_path(path: Path) -> str:
    name = path.name
    if not (name.startswith("lane_") and name.endswith(".json")):
        raise ContractError(f"invalid lane input filename: {name}")
    lane_id = name[len("lane_") : -len(".json")]
    if lane_id not in LANE_IDS:
        raise ContractError(f"unexpected lane id {lane_id}")
    return lane_id


def import_lane_drafts(
    inputs_dir: Path | str,
    drafts_dir: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Import archived candidates as non-terminal drafts, never as results.

    The staging directory is renamed only after all 51 inputs have parsed and
    hashed.  Drafts intentionally lack the receipt schema's ``complete``,
    ``source``, evidence, test and mutation fields, so neither ``validate-lane``
    nor ``reduce-lanes`` can mistake import for adjudication.
    """
    inputs_dir = require_real_directory(inputs_dir, "lane import inputs directory")
    drafts_dir = immutable_destination(drafts_dir)
    found_inputs = {path.name for path in inputs_dir.glob("lane_L*.json")}
    expected_inputs = {f"lane_{lane_id}.json" for lane_id in LANE_IDS}
    if found_inputs != expected_inputs:
        raise ContractError(
            f"lane input set is not exact (missing={sorted(expected_inputs-found_inputs)}, "
            f"extra={sorted(found_inputs-expected_inputs)})"
        )
    if drafts_dir.exists():
        raise ContractError(f"draft destination already exists: {drafts_dir}")
    drafts_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(
        tempfile.mkdtemp(prefix=f".{drafts_dir.name}.", dir=drafts_dir.parent)
    )
    inventory = []
    intended_files: dict[str, str] = {}
    try:
        for lane_id in LANE_IDS:
            input_path = require_real_file(
                inputs_dir / f"lane_{lane_id}.json", f"lane import input {lane_id}"
            )
            candidate = require_object(read_json(input_path), f"lane input {lane_id}")
            items = candidate.get("items")
            if not isinstance(items, list) or not items:
                raise ContractError(f"lane {lane_id} input has no candidate items")
            draft = {
                "schema_version": LANE_DRAFT_VERSION,
                "round": round_number,
                "lane_id": lane_id,
                "status": "DRAFT_UNADJUDICATED",
                "input": {
                    "file": input_path.name,
                    "sha256": sha256_file(input_path),
                },
                "candidate_metadata": {
                    key: value for key, value in candidate.items() if key != "items"
                },
                "items": [
                    {
                        "item_index": index,
                        "item_sha256": sha256_value(item),
                        "candidate": item,
                        "disposition": None,
                        "resolved_clause": None,
                        "rationale": None,
                        "required_evidence": {
                            "FIXED": "changed-file digests, passing tests, and revert-fail/restore-pass logs",
                            "FIXED_NOT_LIVE": "FIXED evidence plus explicit production owner actions",
                            "REFUTED": "content-addressed decisive evidence",
                            "OWNER_ACTION": "explicit unresolved owner action; blocks reduction",
                        },
                    }
                    for index, item in enumerate(items)
                ],
            }
            draft_path = staging / f"lane_{lane_id}.draft.json"
            atomic_json(draft_path, draft)
            intended_files[draft_path.name] = sha256_bytes(
                canonical_bytes(draft) + b"\n"
            )
            inventory.append(
                {
                    "lane_id": lane_id,
                    "input_sha256": draft["input"]["sha256"],
                    "draft_sha256": sha256_file(draft_path),
                    "items": len(items),
                }
            )
        manifest = {
            "schema_version": LANE_DRAFT_VERSION,
            "round": round_number,
            "status": "DRAFT_UNADJUDICATED",
            "complete": False,
            "source_directory": str(inputs_dir),
            "expected_lanes": 51,
            "imported_lanes": len(inventory),
            "items": sum(item["items"] for item in inventory),
            "inventory": inventory,
            "inventory_fingerprint": sha256_value(inventory),
            "next_command": "complete explicit lane receipts, then run reduce-lanes",
        }
        atomic_json(staging / "_import.json", manifest)
        intended_files["_import.json"] = sha256_bytes(
            canonical_bytes(manifest) + b"\n"
        )
        intended_manifest = _intended_directory_manifest(intended_files)
        publish_directory_new(staging, drafts_dir, intended_manifest)
        return manifest
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise


FLEET_FINDINGS_BLOCK = re.compile(
    r"<<<FINDINGS\s*\n(\{.*?\})\s*\nFINDINGS>>>", re.DOTALL
)


def import_fleet_candidates(
    outputs_dir: Path | str,
    output: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Recover only terminal fleet findings; prompt-only transcripts are not evidence."""
    outputs_dir = require_real_directory(outputs_dir, "fleet outputs directory")
    output = immutable_destination(output)
    if output.name != R122_FLEET_INPUT_FILENAME:
        raise ContractError(
            f"fleet candidate output must be named {R122_FLEET_INPUT_FILENAME}"
        )
    if output.exists():
        raise ContractError(f"fleet candidate destination already exists: {output}")
    files = sorted(outputs_dir.glob("*.txt"))
    if len(files) != R122_FLEET_OUTPUTS or any(
        not re.fullmatch(r"T\d{3}[ABC]\.txt", path.name) for path in files
    ):
        raise ContractError(
            f"R122 fleet output inventory must be exactly {R122_FLEET_OUTPUTS} transcripts"
        )
    files = [
        require_real_file(path, f"fleet transcript {path.name}") for path in files
    ]
    inventory = []
    candidates = []
    completed = 0
    for path in files:
        payload = path.read_bytes()
        text = payload.decode("utf-8", errors="replace")
        blocks = FLEET_FINDINGS_BLOCK.findall(text)
        if len(blocks) == 1:
            status = "PROMPT_ONLY_OR_FAILED"
            findings: list[Any] = []
            final_sha256 = None
        elif len(blocks) == 3 and blocks[-1] == blocks[-2]:
            status = "TERMINAL_FINDINGS"
            completed += 1
            try:
                final_value = json.loads(
                    blocks[-1], object_pairs_hook=_reject_duplicate_keys
                )
            except json.JSONDecodeError as error:
                raise ContractError(
                    f"fleet output {path.name} final findings are not strict JSON: {error}"
                ) from error
            final = require_object(
                final_value, f"fleet output {path.name} final findings"
            )
            require_exact_keys(final, {"dir", "findings"}, f"fleet output {path.name}")
            require_nonempty_string(final["dir"], f"fleet output {path.name}.dir")
            findings = final["findings"]
            if not isinstance(findings, list):
                raise ContractError(f"fleet output {path.name}.findings must be an array")
            final_sha256 = sha256_value(final)
        else:
            raise ContractError(
                f"fleet output {path.name} has ambiguous terminal marker count {len(blocks)}"
            )
        output_sha256 = sha256_bytes(payload)
        inventory.append(
            {
                "file": path.name,
                "sha256": output_sha256,
                "status": status,
                "final_sha256": final_sha256,
                "findings": len(findings),
            }
        )
        for finding_index, raw in enumerate(findings):
            finding = require_object(
                raw, f"fleet output {path.name}.findings[{finding_index}]"
            )
            require_exact_keys(
                finding,
                {"file", "line", "clause", "severity", "mechanism", "trigger"},
                f"fleet output {path.name}.findings[{finding_index}]",
            )
            for key in ("file", "clause", "severity", "mechanism", "trigger"):
                require_nonempty_string(
                    finding[key],
                    f"fleet output {path.name}.findings[{finding_index}].{key}",
                )
            if (
                isinstance(finding["line"], bool)
                or not isinstance(finding["line"], int)
                or finding["line"] < 1
            ):
                raise ContractError(
                    f"fleet output {path.name}.findings[{finding_index}].line is invalid"
                )
            finding_sha256 = sha256_value(finding)
            candidates.append(
                {
                    "id": f"F{len(candidates):03d}",
                    "output_file": path.name,
                    "output_sha256": output_sha256,
                    "finding_index": finding_index,
                    "finding_sha256": finding_sha256,
                    **finding,
                }
            )
    if completed != R122_FLEET_COMPLETED or len(candidates) != R122_FLEET_CANDIDATES:
        raise ContractError(
            "R122 fleet recovery count changed "
            f"(completed={completed}/{R122_FLEET_COMPLETED}, "
            f"candidates={len(candidates)}/{R122_FLEET_CANDIDATES})"
        )
    result = {
        "schema_version": FLEET_IMPORT_VERSION,
        "round": round_number,
        "id": "FLEET",
        "surface": "archived_directory_fleet",
        "status": "DRAFT_UNADJUDICATED",
        "complete": False,
        "coverage_eligible": False,
        "source_directory": str(outputs_dir),
        "expected_outputs": R122_FLEET_OUTPUTS,
        "completed_outputs": completed,
        "prompt_only_or_failed_outputs": R122_FLEET_OUTPUTS - completed,
        "outputs": inventory,
        "outputs_fingerprint": sha256_value(inventory),
        "candidate_count": len(candidates),
        "items": candidates,
        "candidates_fingerprint": sha256_value(candidates),
    }
    atomic_json_new(
        output,
        result,
        lambda staged: validate_fleet_input(staged, expected_round=round_number),
    )
    return result


def validate_fleet_input(path: Path | str, *, expected_round: int = 122) -> dict[str, Any]:
    path = require_real_file(path, "R122 fleet candidate input")
    if Path(path).name != R122_FLEET_INPUT_FILENAME:
        raise ContractError(
            f"fleet candidate input must be named {R122_FLEET_INPUT_FILENAME}"
        )
    value = require_object(read_json(path), "R122 fleet candidate input")
    require_exact_keys(
        value,
        {
            "schema_version",
            "round",
            "id",
            "surface",
            "status",
            "complete",
            "coverage_eligible",
            "source_directory",
            "expected_outputs",
            "completed_outputs",
            "prompt_only_or_failed_outputs",
            "outputs",
            "outputs_fingerprint",
            "candidate_count",
            "items",
            "candidates_fingerprint",
        },
        "R122 fleet candidate input",
    )
    outputs, items = value["outputs"], value["items"]
    if (
        value["schema_version"] != FLEET_IMPORT_VERSION
        or value["round"] != expected_round
        or value["id"] != "FLEET"
        or value["surface"] != "archived_directory_fleet"
        or value["status"] != "DRAFT_UNADJUDICATED"
        or value["complete"] is not False
        or value["coverage_eligible"] is not False
        or value["expected_outputs"] != R122_FLEET_OUTPUTS
        or value["completed_outputs"] != R122_FLEET_COMPLETED
        or value["prompt_only_or_failed_outputs"]
        != R122_FLEET_OUTPUTS - R122_FLEET_COMPLETED
        or not isinstance(outputs, list)
        or len(outputs) != R122_FLEET_OUTPUTS
        or value["outputs_fingerprint"] != sha256_value(outputs)
        or not isinstance(items, list)
        or len(items) != R122_FLEET_CANDIDATES
        or value["candidate_count"] != len(items)
        or value["candidates_fingerprint"] != sha256_value(items)
    ):
        raise ContractError("R122 fleet candidate input is incomplete or stale")
    expected_ids = [f"F{number:03d}" for number in range(R122_FLEET_CANDIDATES)]
    if [item.get("id") if isinstance(item, dict) else None for item in items] != expected_ids:
        raise ContractError("R122 fleet candidate ids are not exact and contiguous")
    require_nonempty_string(value["source_directory"], "R122 fleet source_directory")
    output_by_name: dict[str, dict[str, Any]] = {}
    terminal_count = 0
    inventory_findings = 0
    for index, raw in enumerate(outputs):
        item = require_object(raw, f"R122 fleet outputs[{index}]")
        require_exact_keys(
            item,
            {"file", "sha256", "status", "final_sha256", "findings"},
            f"R122 fleet outputs[{index}]",
        )
        name = require_nonempty_string(item["file"], f"R122 fleet outputs[{index}].file")
        if not re.fullmatch(r"T\d{3}[ABC]\.txt", name) or name in output_by_name:
            raise ContractError("R122 fleet output names are not unique terminal-task transcripts")
        if not is_sha256(item["sha256"]):
            raise ContractError(f"R122 fleet output {name} has an invalid content digest")
        findings = item["findings"]
        if isinstance(findings, bool) or not isinstance(findings, int) or findings < 0:
            raise ContractError(f"R122 fleet output {name} has an invalid finding count")
        if item["status"] == "PROMPT_ONLY_OR_FAILED":
            if item["final_sha256"] is not None or findings != 0:
                raise ContractError(
                    f"R122 fleet prompt-only output {name} cannot count as findings or coverage"
                )
        elif item["status"] == "TERMINAL_FINDINGS":
            terminal_count += 1
            if not is_sha256(item["final_sha256"]):
                raise ContractError(f"R122 fleet terminal output {name} lacks a final digest")
        else:
            raise ContractError(f"R122 fleet output {name} has an invalid status")
        inventory_findings += findings
        output_by_name[name] = item
    if terminal_count != R122_FLEET_COMPLETED or inventory_findings != R122_FLEET_CANDIDATES:
        raise ContractError("R122 fleet output inventory counts are incomplete or stale")

    finding_keys = {"file", "line", "clause", "severity", "mechanism", "trigger"}
    seen_locations: set[tuple[str, int]] = set()
    per_output_indexes: dict[str, list[int]] = {}
    for index, raw in enumerate(items):
        item = require_object(raw, f"R122 fleet items[{index}]")
        require_exact_keys(
            item,
            {
                "id",
                "output_file",
                "output_sha256",
                "finding_index",
                "finding_sha256",
                *finding_keys,
            },
            f"R122 fleet items[{index}]",
        )
        output_name = require_nonempty_string(
            item["output_file"], f"R122 fleet items[{index}].output_file"
        )
        bound_output = output_by_name.get(output_name)
        if bound_output is None or bound_output["status"] != "TERMINAL_FINDINGS":
            raise ContractError(f"R122 fleet item {index} is not bound to a terminal output")
        if item["output_sha256"] != bound_output["sha256"]:
            raise ContractError(f"R122 fleet item {index} changed its output digest")
        finding_index = item["finding_index"]
        if (
            isinstance(finding_index, bool)
            or not isinstance(finding_index, int)
            or finding_index < 0
            or finding_index >= bound_output["findings"]
            or (output_name, finding_index) in seen_locations
        ):
            raise ContractError(f"R122 fleet item {index} has an invalid finding index")
        seen_locations.add((output_name, finding_index))
        per_output_indexes.setdefault(output_name, []).append(finding_index)
        finding = {key: item[key] for key in finding_keys}
        for key in finding_keys - {"line"}:
            require_nonempty_string(finding[key], f"R122 fleet items[{index}].{key}")
        if (
            isinstance(finding["line"], bool)
            or not isinstance(finding["line"], int)
            or finding["line"] < 1
            or item["finding_sha256"] != sha256_value(finding)
        ):
            raise ContractError(f"R122 fleet item {index} changed its terminal finding")
    for name, output_item in output_by_name.items():
        if output_item["status"] != "TERMINAL_FINDINGS":
            continue
        if sorted(per_output_indexes.get(name, [])) != list(range(output_item["findings"])):
            raise ContractError(f"R122 fleet terminal output {name} dropped a finding")
    return value


def validate_lane_receipt(
    input_path: Path | str,
    receipt_path: Path | str,
    root: Path | str,
    *,
    expected_round: int = 122,
    expected_source: dict[str, Any] | None = None,
    expected_lane_id: str | None = None,
) -> dict[str, Any]:
    """Validate one lane receipt against every exact candidate item."""
    input_path = require_real_file(input_path, "lane input")
    receipt_path = require_real_file(receipt_path, "lane receipt")
    root = Path(root).resolve()
    lane_id = expected_lane_id or _lane_id_from_path(input_path)
    candidate = require_object(read_json(input_path), f"lane input {lane_id}")
    items = candidate.get("items")
    if not isinstance(items, list) or not items:
        raise ContractError(f"lane {lane_id} input has no candidate items")
    receipt = require_object(read_json(receipt_path), f"lane receipt {lane_id}")
    require_exact_keys(
        receipt,
        {
            "schema_version",
            "round",
            "lane_id",
            "input",
            "source",
            "complete",
            "changed_files",
            "items",
        },
        f"lane receipt {lane_id}",
    )
    if receipt["schema_version"] != LANE_RECEIPT_VERSION:
        raise ContractError(f"lane {lane_id} receipt schema is unsupported")
    if receipt["round"] != expected_round or receipt["lane_id"] != lane_id:
        raise ContractError(f"lane {lane_id} receipt is bound to the wrong lane/round")
    if receipt["complete"] is not True:
        raise ContractError(f"lane {lane_id} receipt is not terminal")
    input_binding = require_object(receipt["input"], f"lane {lane_id}.input")
    require_exact_keys(input_binding, {"file", "sha256"}, f"lane {lane_id}.input")
    if input_binding["file"] != input_path.name or input_binding["sha256"] != sha256_file(input_path):
        raise ContractError(f"lane {lane_id} receipt is not bound to its exact input")
    source = require_object(receipt["source"], f"lane {lane_id}.source")
    require_exact_keys(source, {"head", "fingerprint"}, f"lane {lane_id}.source")
    if not is_sha256(source.get("fingerprint")) or not is_git_oid(source.get("head")):
        raise ContractError(f"lane {lane_id} has invalid source binding")
    current = expected_source or lane_source_snapshot(root)
    if source.get("fingerprint") != current["fingerprint"]:
        raise ContractError(f"lane {lane_id} receipt is stale for the current clean source")
    require_lane_origin(Path(root).resolve(), source["head"], current)
    changed_files = _validate_file_list(
        receipt["changed_files"], root, f"lane {lane_id}.changed_files"
    ) if receipt["changed_files"] else []
    changed_paths = {item["path"] for item in changed_files}
    decisions = receipt["items"]
    if not isinstance(decisions, list):
        raise ContractError(f"lane {lane_id}.items must be an array")
    by_index: dict[int, dict[str, Any]] = {}
    for position, raw in enumerate(decisions):
        decision = require_object(raw, f"lane {lane_id}.items[{position}]")
        require_exact_keys(
            decision,
            {
                "item_index",
                "item_sha256",
                "input_clause",
                "resolved_clause",
                "disposition",
                "rationale",
                "evidence",
                "changed_files",
                "tests",
                "mutation",
                "owner_actions",
            },
            f"lane {lane_id}.items[{position}]",
        )
        index = decision["item_index"]
        if isinstance(index, bool) or not isinstance(index, int) or index < 0 or index >= len(items):
            raise ContractError(f"lane {lane_id} has an out-of-range item_index {index!r}")
        if index in by_index:
            raise ContractError(f"lane {lane_id} duplicates item_index {index}")
        original = require_object(items[index], f"lane {lane_id} candidate {index}")
        if decision["item_sha256"] != sha256_value(original):
            raise ContractError(f"lane {lane_id} item {index} is not bound to its candidate")
        original_clause = original.get("clause")
        if decision["input_clause"] != original_clause:
            raise ContractError(f"lane {lane_id} item {index} changed its input clause")
        require_nonempty_string(decision["resolved_clause"], f"lane {lane_id} item {index}.resolved_clause")
        require_nonempty_string(decision["rationale"], f"lane {lane_id} item {index}.rationale")
        evidence = _validate_file_list(
            decision["evidence"], receipt_path.parent, f"lane {lane_id} item {index}.evidence",
            nonempty_files=True,
        )
        item_changed = decision["changed_files"]
        if not isinstance(item_changed, list) or any(not isinstance(path, str) for path in item_changed):
            raise ContractError(f"lane {lane_id} item {index}.changed_files must be a string array")
        if len(item_changed) != len(set(item_changed)) or not set(item_changed).issubset(changed_paths):
            raise ContractError(f"lane {lane_id} item {index} cites unbound changed files")
        tests = decision["tests"]
        if not isinstance(tests, list):
            raise ContractError(f"lane {lane_id} item {index}.tests must be an array")
        validated_tests = [
            _validate_command_proof(test, receipt_path.parent, f"lane {lane_id} item {index}.tests[{number}]")
            for number, test in enumerate(tests)
        ]
        disposition = decision["disposition"]
        if disposition not in {"FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION"}:
            raise ContractError(f"lane {lane_id} item {index} has invalid disposition")
        owner_actions = decision["owner_actions"]
        if not isinstance(owner_actions, list) or any(
            not isinstance(action, str) or not action.strip() for action in owner_actions
        ) or len(owner_actions) != len(set(owner_actions)):
            raise ContractError(f"lane {lane_id} item {index}.owner_actions must be unique non-empty strings")
        mutation = decision["mutation"]
        if disposition in {"FIXED", "FIXED_NOT_LIVE"}:
            if not item_changed or not validated_tests or any(test["exit_code"] != 0 for test in validated_tests):
                raise ContractError(f"lane {lane_id} fixed item {index} lacks passing change/test proof")
            mutation = require_object(mutation, f"lane {lane_id} item {index}.mutation")
            require_exact_keys(mutation, {"revert_fail", "restore_pass"}, f"lane {lane_id} item {index}.mutation")
            fail = _validate_command_proof(mutation["revert_fail"], receipt_path.parent, f"lane {lane_id} item {index}.mutation.revert_fail")
            restore = _validate_command_proof(mutation["restore_pass"], receipt_path.parent, f"lane {lane_id} item {index}.mutation.restore_pass")
            if fail["exit_code"] == 0 or restore["exit_code"] != 0:
                raise ContractError(f"lane {lane_id} item {index} mutation proof did not fail then pass")
        elif mutation is not None:
            raise ContractError(f"lane {lane_id} non-fixed item {index} must not invent mutation proof")
        if disposition in {"FIXED_NOT_LIVE", "OWNER_ACTION"} and not owner_actions:
            raise ContractError(f"lane {lane_id} item {index} must name its owner action")
        if disposition in {"FIXED", "REFUTED"} and owner_actions:
            raise ContractError(f"lane {lane_id} item {index} invents an owner action")
        by_index[index] = {**decision, "evidence": evidence}
    expected_indexes = set(range(len(items)))
    if set(by_index) != expected_indexes:
        missing = sorted(expected_indexes - set(by_index))
        raise ContractError(f"lane {lane_id} receipt omits candidate indexes {missing}")
    return {
        "lane_id": lane_id,
        "item_count": len(items),
        "dispositions": {
            status: sum(item["disposition"] == status for item in by_index.values())
            for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
        },
        "owner_actions": [
            {"item_index": index, "disposition": item["disposition"], "actions": item["owner_actions"]}
            for index, item in sorted(by_index.items()) if item["owner_actions"]
        ],
        "input_sha256": sha256_file(input_path),
        "receipt_sha256": sha256_file(receipt_path),
        "source": source,
    }


def validate_fleet_receipt(
    input_path: Path | str,
    receipt_path: Path | str,
    root: Path | str,
    *,
    expected_round: int = 122,
    expected_source: dict[str, Any] | None = None,
) -> dict[str, Any]:
    validate_fleet_input(input_path, expected_round=expected_round)
    result = validate_lane_receipt(
        input_path,
        receipt_path,
        root,
        expected_round=expected_round,
        expected_source=expected_source,
        expected_lane_id="FLEET",
    )
    if result["item_count"] != R122_FLEET_CANDIDATES:
        raise ContractError("R122 fleet receipt does not adjudicate all 66 candidates")
    return {**result, "candidate_set_id": "FLEET"}


def reduce_lanes(
    inputs_dir: Path | str,
    receipts_dir: Path | str,
    supplemental_input: Path | str,
    supplemental_receipt: Path | str,
    root: Path | str,
    output: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Atomically reduce L00..L50 plus all terminal killed-fleet findings."""
    inputs_dir = require_real_directory(inputs_dir, "lane inputs directory")
    receipts_dir = require_real_directory(receipts_dir, "lane receipts directory")
    supplemental_input = require_real_file(
        supplemental_input, "supplemental candidate input"
    )
    supplemental_receipt = require_real_file(
        supplemental_receipt, "supplemental candidate receipt"
    )
    output = immutable_destination(output)
    found_inputs = {path.name for path in inputs_dir.glob("lane_L*.json")}
    expected_inputs = {f"lane_{lane_id}.json" for lane_id in LANE_IDS}
    if found_inputs != expected_inputs:
        raise ContractError(
            f"lane input set is not exact (missing={sorted(expected_inputs-found_inputs)}, "
            f"extra={sorted(found_inputs-expected_inputs)})"
        )
    expected_receipts = {f"lane_{lane_id}.receipt.json" for lane_id in LANE_IDS}
    found_receipts = {path.name for path in receipts_dir.glob("lane_L*.receipt.json")}
    if found_receipts != expected_receipts:
        raise ContractError(
            f"lane receipt set is not exact (missing={sorted(expected_receipts-found_receipts)}, "
            f"extra={sorted(found_receipts-expected_receipts)})"
        )
    snapshot = lane_source_snapshot(root)
    lanes = []
    for lane_id in LANE_IDS:
        lanes.append(
            validate_lane_receipt(
                inputs_dir / f"lane_{lane_id}.json",
                receipts_dir / f"lane_{lane_id}.receipt.json",
                root,
                expected_round=round_number,
                expected_source=snapshot,
            )
        )
    fleet = validate_fleet_receipt(
        supplemental_input,
        supplemental_receipt,
        root,
        expected_round=round_number,
        expected_source=snapshot,
    )
    all_sources = [*lanes, fleet]
    owner_actions = sum(
        source["dispositions"]["OWNER_ACTION"] for source in all_sources
    )
    if owner_actions:
        raise ContractError(f"R{round_number} still has {owner_actions} OWNER_ACTION item(s)")
    total_items = sum(source["item_count"] for source in all_sources)
    totals = {
        status: sum(source["dispositions"][status] for source in all_sources)
        for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
    }
    post_snapshot = lane_source_snapshot(root)
    if post_snapshot["fingerprint"] != snapshot["fingerprint"]:
        raise ContractError("source moved while R122 lane receipts were reduced")
    for lane in lanes:
        lane_id = lane["lane_id"]
        if sha256_file(inputs_dir / f"lane_{lane_id}.json") != lane["input_sha256"]:
            raise ContractError(f"lane {lane_id} input moved while reducing")
        if sha256_file(receipts_dir / f"lane_{lane_id}.receipt.json") != lane["receipt_sha256"]:
            raise ContractError(f"lane {lane_id} receipt moved while reducing")
    if sha256_file(supplemental_input) != fleet["input_sha256"]:
        raise ContractError("R122 fleet candidate input moved while reducing")
    if sha256_file(supplemental_receipt) != fleet["receipt_sha256"]:
        raise ContractError("R122 fleet receipt moved while reducing")
    summary = {
        "schema_version": LANE_REDUCER_VERSION,
        "round": round_number,
        "complete": True,
        "expected_lanes": len(LANE_IDS),
        "completed_lanes": len(lanes),
        "expected_supplemental_candidate_sets": 1,
        "completed_supplemental_candidate_sets": 1,
        "total_items": total_items,
        "lane_items": sum(lane["item_count"] for lane in lanes),
        "supplemental_items": fleet["item_count"],
        "dispositions": totals,
        "production_owner_actions": [
            {"lane_id": lane["lane_id"], **action}
            for lane in all_sources for action in lane["owner_actions"]
            if action["disposition"] == "FIXED_NOT_LIVE"
        ],
        "source": {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]},
        "inputs_dir": str(inputs_dir.resolve()),
        "receipts_dir": str(receipts_dir.resolve()),
        "supplemental_input": str(Path(supplemental_input).resolve()),
        "supplemental_receipt": str(Path(supplemental_receipt).resolve()),
        "supplemental_input_sha256": fleet["input_sha256"],
        "supplemental_receipt_sha256": fleet["receipt_sha256"],
        "inputs_fingerprint": sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["input_sha256"]}
                    for lane in lanes
                ],
                {"lane_id": "FLEET", "sha256": fleet["input_sha256"]},
            ]
        ),
        "receipts_fingerprint": sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["receipt_sha256"]}
                    for lane in lanes
                ],
                {"lane_id": "FLEET", "sha256": fleet["receipt_sha256"]},
            ]
        ),
        "lanes": lanes,
        "supplemental_candidate_sets": [fleet],
    }
    atomic_json_new(
        output,
        summary,
        lambda staged: _validate_v2_reconciliation(staged, root),
    )
    return summary


def load_reachable(path: Path | str) -> list[str]:
    data = read_json(path)
    if not isinstance(data, list) or not data or any(not isinstance(item, str) for item in data):
        raise ContractError("reachable inventory must be a non-empty string array")
    normalized = [safe_relative(item, "reachable path") for item in data]
    if len(normalized) != len(set(normalized)):
        raise ContractError("reachable inventory contains duplicate paths")
    return sorted(normalized)


def safe_glob(value: Any, label: str) -> str:
    """Validate a repository-relative POSIX glob without resolving it."""
    text = require_nonempty_string(value, label)
    path = Path(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise ContractError(f"{label} must be a normalized repository-relative glob")
    return text


def _resolve_patterns(
    source_paths: Iterable[str], patterns: Iterable[str], label: str
) -> list[str]:
    """Resolve every declared pattern and reject a silently dead sub-scope."""
    paths = sorted(set(source_paths))
    resolved: set[str] = set()
    for index, raw in enumerate(patterns):
        pattern = safe_glob(raw, f"{label}.include[{index}]")
        matches = {path for path in paths if fnmatch.fnmatchcase(path, pattern)}
        if not matches:
            raise ContractError(f"{label} pattern resolves zero tracked files: {pattern}")
        resolved.update(matches)
    return sorted(resolved)


def _pinned_changed_paths(
    root: Path, pinned_ref: str, source_paths: Iterable[str]
) -> tuple[str, list[str]]:
    pinned = git_output(
        root, "rev-parse", "--verify", f"{pinned_ref}^{{commit}}"
    ).decode().strip()
    changed = sorted(
        set(
            git_output(
                root,
                "diff-tree",
                "--no-commit-id",
                "--name-only",
                "-r",
                f"{pinned}^",
                pinned,
            ).decode().splitlines()
        )
        & set(source_paths)
    )
    if not changed:
        raise ContractError("self-review pinned ref resolves no tracked changed files")
    return pinned, changed


def _build_partition_matrix(
    root: Path,
    source_digests: dict[str, str],
    reachable: list[str],
    angles_manifest: str,
    self_review_ref: str,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Resolve every declared angle independently and shard it at 40 files."""
    manifest_path = safe_relative(angles_manifest, "angles manifest")
    manifest_file = root / manifest_path
    if (
        source_digests.get(manifest_path) is None
        or manifest_file.is_symlink()
        or not manifest_file.is_file()
    ):
        raise ContractError(f"angles manifest is not a tracked source file: {manifest_path}")
    if sha256_file(manifest_file) != source_digests[manifest_path]:
        raise ContractError("angles manifest bytes differ from the source binding")
    manifest = require_object(read_json(manifest_file), "angles manifest")
    require_exact_keys(manifest, {"schema_version", "tasks"}, "angles manifest")
    if manifest["schema_version"] != 1:
        raise ContractError("unsupported angles manifest schema")
    declared = manifest["tasks"]
    if not isinstance(declared, list) or not declared:
        raise ContractError("angles manifest must declare a non-empty task array")
    declared_ids = [
        item.get("id") if isinstance(item, dict) else None for item in declared
    ]
    expected_ids = [f"c{number}" for number in range(1, len(declared) + 1)]
    if declared_ids != expected_ids:
        raise ContractError("angles manifest ids must be contiguous and ordered")

    manifest_parent = Path(manifest_path).parent
    source_paths = sorted(source_digests)
    pinned, changed = _pinned_changed_paths(root, self_review_ref, source_paths)
    expanded: list[dict[str, Any]] = []
    angle_contracts: list[dict[str, Any]] = []
    self_reviews = 0
    sweep_union: set[str] = set()

    for position, raw in enumerate(declared):
        angle = require_object(raw, f"angles manifest task {position}")
        angle_id = safe_identifier(angle.get("id"), f"angle {position}.id")
        kind = angle.get("kind")
        if kind == "sweep":
            require_exact_keys(
                angle, {"id", "kind", "brief", "include"}, f"angle {angle_id}"
            )
            assignment = None
            pinned_ref = None
            candidates = source_paths
        elif kind == "self_review":
            require_exact_keys(
                angle,
                {"id", "kind", "brief", "pinned_ref", "assignment", "include"},
                f"angle {angle_id}",
            )
            if angle.get("assignment") != "pinned_diff":
                raise ContractError(
                    f"self-review angle {angle_id} must use pinned_diff assignment"
                )
            require_nonempty_string(
                angle.get("pinned_ref"), f"self-review angle {angle_id}.pinned_ref"
            )
            manifest_pinned, manifest_changed = _pinned_changed_paths(
                root, angle["pinned_ref"], source_paths
            )
            if manifest_pinned != pinned or manifest_changed != changed:
                raise ContractError(
                    "requested self-review ref differs from the tracked angles manifest"
                )
            assignment = "pinned_diff"
            pinned_ref = pinned
            candidates = changed
            self_reviews += 1
        else:
            raise ContractError(f"angle {angle_id} has invalid kind")

        brief_name = safe_relative(angle.get("brief"), f"angle {angle_id}.brief")
        brief_path = (manifest_parent / brief_name).as_posix()
        brief_file = root / brief_path
        if (
            source_digests.get(brief_path) is None
            or brief_file.is_symlink()
            or not brief_file.is_file()
            or brief_file.stat().st_size == 0
        ):
            raise ContractError(
                f"angle {angle_id} brief is not a non-empty tracked file: {brief_path}"
            )
        if sha256_file(brief_file) != source_digests[brief_path]:
            raise ContractError(
                f"angle {angle_id} brief bytes differ from the source binding"
            )
        includes = angle.get("include")
        if (
            not isinstance(includes, list)
            or not includes
            or len(includes) != len(set(includes))
        ):
            raise ContractError(f"angle {angle_id}.include must be a non-empty unique array")
        resolved = _resolve_patterns(candidates, includes, f"angle {angle_id}")
        if kind == "sweep":
            sweep_union.update(resolved)
        scope_sha256 = sha256_value(resolved)
        task_ids: list[str] = []
        for shard, start in enumerate(range(0, len(resolved), MAX_TASK_FILES), start=1):
            paths = resolved[start : start + MAX_TASK_FILES]
            task_id = f"c{len(expanded) + 1}"
            task_ids.append(task_id)
            expanded.append(
                {
                    "id": task_id,
                    "angle_id": angle_id,
                    "shard": shard,
                    "angle_scope_sha256": scope_sha256,
                    "kind": kind,
                    "pinned_ref": pinned_ref,
                    "brief_path": brief_path,
                    "brief_sha256": source_digests[brief_path],
                    "assigned_paths": paths,
                }
            )
        angle_contracts.append(
            {
                "id": angle_id,
                "kind": kind,
                "brief_path": brief_path,
                "brief_sha256": source_digests[brief_path],
                "include": list(includes),
                "assignment": assignment,
                "pinned_ref": pinned_ref,
                "resolved_count": len(resolved),
                "resolved_paths_sha256": scope_sha256,
                "task_ids": task_ids,
            }
        )

    if self_reviews != 1:
        raise ContractError("angles manifest must declare exactly one hostile self_review")
    missing_reachable = sorted(set(reachable) - sweep_union)
    if missing_reachable:
        raise ContractError(
            "declared sweep angles omit reachable source paths: "
            f"{missing_reachable[:5]}"
        )

    mandatory = []
    for surface_id, patterns in MANDATORY_SURFACES:
        paths = _resolve_patterns(source_paths, patterns, f"mandatory surface {surface_id}")
        missing = sorted(set(paths) - sweep_union)
        if missing:
            raise ContractError(
                f"declared sweep angles omit mandatory surface {surface_id}: {missing[:5]}"
            )
        mandatory.append(
            {
                "id": surface_id,
                "patterns": list(patterns),
                "paths": paths,
                "count": len(paths),
                "paths_sha256": sha256_value(paths),
            }
        )

    contract = {
        "schema_version": MATRIX_CONTRACT_VERSION,
        "angle_manifest": {
            "path": manifest_path,
            "sha256": source_digests[manifest_path],
        },
        "angles": angle_contracts,
        "mandatory_surfaces": mandatory,
    }
    return contract, expanded


def _validate_matrix_contract(
    value: Any,
    tasks: list[dict[str, Any]],
    *,
    source_paths: Iterable[str] | None = None,
    reachable: Iterable[str] | None = None,
) -> dict[str, Any]:
    """Validate the self-contained declared-angle and mandatory-surface proof."""
    contract = require_object(value, "matrix contract")
    require_exact_keys(
        contract,
        {"schema_version", "angle_manifest", "angles", "mandatory_surfaces"},
        "matrix contract",
    )
    if contract["schema_version"] != MATRIX_CONTRACT_VERSION:
        raise ContractError("unsupported matrix contract schema")
    manifest = require_object(contract["angle_manifest"], "matrix angle_manifest")
    require_exact_keys(manifest, {"path", "sha256"}, "matrix angle_manifest")
    safe_relative(manifest.get("path"), "matrix angle_manifest.path")
    if not is_sha256(manifest.get("sha256")):
        raise ContractError("matrix angle manifest digest is invalid")

    task_ids = [task.get("id") for task in tasks]
    if task_ids != [f"c{number}" for number in range(1, len(tasks) + 1)]:
        raise ContractError("expanded matrix task ids must be contiguous and ordered")
    angles = contract["angles"]
    if not isinstance(angles, list) or not angles:
        raise ContractError("matrix contract has no declared angles")
    if [angle.get("id") if isinstance(angle, dict) else None for angle in angles] != [
        f"c{number}" for number in range(1, len(angles) + 1)
    ]:
        raise ContractError("matrix contract dropped or reordered a declared angle")
    accounted: list[str] = []
    sweep_union: set[str] = set()
    self_reviews = 0
    for position, raw in enumerate(angles):
        angle = require_object(raw, f"matrix angle {position}")
        require_exact_keys(
            angle,
            {
                "id",
                "kind",
                "brief_path",
                "brief_sha256",
                "include",
                "assignment",
                "pinned_ref",
                "resolved_count",
                "resolved_paths_sha256",
                "task_ids",
            },
            f"matrix angle {position}",
        )
        angle_id = angle["id"]
        kind = angle["kind"]
        if kind not in {"sweep", "self_review"}:
            raise ContractError(f"matrix angle {angle_id} has invalid kind")
        if kind == "self_review":
            self_reviews += 1
            if angle["assignment"] != "pinned_diff" or not is_git_oid(
                angle["pinned_ref"]
            ):
                raise ContractError(f"matrix self-review angle {angle_id} is not pinned")
        elif angle["assignment"] is not None or angle["pinned_ref"] is not None:
            raise ContractError(f"matrix sweep angle {angle_id} carries review state")
        brief_path = safe_relative(angle["brief_path"], f"matrix angle {angle_id} brief")
        if not is_sha256(angle["brief_sha256"]):
            raise ContractError(f"matrix angle {angle_id} brief digest is invalid")
        includes = angle["include"]
        if (
            not isinstance(includes, list)
            or not includes
            or len(includes) != len(set(includes))
        ):
            raise ContractError(f"matrix angle {angle_id} include scope is invalid")
        for index, pattern in enumerate(includes):
            safe_glob(pattern, f"matrix angle {angle_id}.include[{index}]")
        declared_task_ids = angle["task_ids"]
        if not isinstance(declared_task_ids, list) or not declared_task_ids:
            raise ContractError(f"matrix angle {angle_id} resolved no bounded tasks")
        selected = [task for task in tasks if task.get("angle_id") == angle_id]
        if [task.get("id") for task in selected] != declared_task_ids:
            raise ContractError(f"matrix angle {angle_id} task inventory is incomplete")
        resolved: list[str] = []
        for shard, task in enumerate(selected, start=1):
            if (
                task.get("shard") != shard
                or task.get("kind") != kind
                or task.get("brief_path") != brief_path
                or task.get("brief_sha256") != angle["brief_sha256"]
                or task.get("pinned_ref") != angle["pinned_ref"]
                or task.get("angle_scope_sha256")
                != angle["resolved_paths_sha256"]
            ):
                raise ContractError(f"matrix angle {angle_id} shard binding is stale")
            paths = task.get("assigned_paths")
            if (
                not isinstance(paths, list)
                or not 1 <= len(paths) <= MAX_TASK_FILES
                or len(paths) != len(set(paths))
            ):
                raise ContractError(
                    f"matrix task {task.get('id')} violates the 1..{MAX_TASK_FILES} file cap"
                )
            resolved.extend(paths)
        if resolved != sorted(resolved) or len(resolved) != len(set(resolved)):
            raise ContractError(f"matrix angle {angle_id} scope is not a stable partition")
        if (
            angle["resolved_count"] != len(resolved)
            or angle["resolved_paths_sha256"] != sha256_value(resolved)
        ):
            raise ContractError(f"matrix angle {angle_id} resolved scope binding is stale")
        if kind == "sweep":
            sweep_union.update(resolved)
        accounted.extend(declared_task_ids)
    if accounted != task_ids:
        raise ContractError("expanded tasks are not the exact declared-angle matrix")
    if self_reviews != 1:
        raise ContractError("expanded matrix must retain exactly one hostile self-review angle")

    surfaces = contract["mandatory_surfaces"]
    if not isinstance(surfaces, list):
        raise ContractError("matrix mandatory_surfaces must be an array")
    expected_surface_ids = [surface_id for surface_id, _ in MANDATORY_SURFACES]
    if [surface.get("id") if isinstance(surface, dict) else None for surface in surfaces] != expected_surface_ids:
        raise ContractError("matrix omitted or reordered a mandatory source surface")
    source_set = set(source_paths) if source_paths is not None else None
    for raw, (surface_id, expected_patterns) in zip(surfaces, MANDATORY_SURFACES):
        surface = require_object(raw, f"mandatory surface {surface_id}")
        require_exact_keys(
            surface,
            {"id", "patterns", "paths", "count", "paths_sha256"},
            f"mandatory surface {surface_id}",
        )
        if surface["patterns"] != list(expected_patterns):
            raise ContractError(f"mandatory surface {surface_id} patterns changed")
        paths = surface["paths"]
        if (
            not isinstance(paths, list)
            or not paths
            or paths != sorted(paths)
            or len(paths) != len(set(paths))
            or surface["count"] != len(paths)
            or surface["paths_sha256"] != sha256_value(paths)
        ):
            raise ContractError(f"mandatory surface {surface_id} binding is invalid")
        if any(
            not any(fnmatch.fnmatchcase(path, pattern) for pattern in expected_patterns)
            for path in paths
        ):
            raise ContractError(f"mandatory surface {surface_id} contains an out-of-scope path")
        if source_set is not None:
            expected = sorted(
                path
                for path in source_set
                if any(fnmatch.fnmatchcase(path, pattern) for pattern in expected_patterns)
            )
            if paths != expected:
                raise ContractError(f"mandatory surface {surface_id} is not source-complete")
        if not set(paths).issubset(sweep_union):
            raise ContractError(f"mandatory surface {surface_id} is absent from sweep tasks")
    if reachable is not None and not set(reachable).issubset(sweep_union):
        raise ContractError("expanded sweep matrix omits reachable source paths")
    return contract


def create_partition_plan(
    root: Path | str,
    reachable_path: Path | str,
    angles_manifest: str,
    self_review_ref: str,
    frozen_prompt_path: Path | str,
    output: Path | str,
) -> dict[str, Any]:
    """Create a bounded shard for every declared angle without pretending it is an anchor."""
    root = _require_repository_root(root)
    output = immutable_destination(output)
    frozen_prompt_path = require_real_file(
        frozen_prompt_path, "bounded partition frozen prompt"
    )
    validate_canonical_state(root)
    reachable_path = _require_canonical_reachable_path(
        root, reachable_path, "bounded partition creation"
    )
    angles_manifest = safe_relative(angles_manifest, "angles manifest")
    if angles_manifest != CANONICAL_ANGLES_MANIFEST_PATH:
        raise ContractError(
            "bounded partition creation requires the canonical tracked angles manifest"
        )
    reachable = load_reachable(reachable_path)
    snapshot = require_clean_snapshot(root, explicit_paths=reachable)
    source_digests = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    missing = sorted(set(reachable) - set(source_digests))
    if missing:
        raise ContractError(f"reachable inventory contains untracked/missing paths: {missing[:5]}")
    matrix_contract, tasks = _build_partition_matrix(
        root,
        source_digests,
        reachable,
        angles_manifest,
        self_review_ref,
    )
    prompt = Path(frozen_prompt_path).read_bytes()
    if not prompt.strip():
        raise ContractError("bounded partition prompt is empty")
    plan: dict[str, Any] = {
        "schema_version": PARTITION_PLAN_VERSION,
        "kind": "bounded_partition",
        "matrix_id": None,
        "source": {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]},
        "frozen_prompt": {"sha256": sha256_bytes(prompt), "text": prompt.decode("utf-8")},
        "reachable": {
            "inventory_path": str(Path(reachable_path).resolve()),
            "inventory_sha256": sha256_file(reachable_path),
            "count": len(reachable),
            "paths_sha256": sha256_value(reachable),
        },
        "matrix_contract": matrix_contract,
        "tasks": tasks,
    }
    plan["matrix_id"] = sha256_value({key: value for key, value in plan.items() if key != "matrix_id"})
    atomic_json_new(output, plan, lambda staged: validate_partition_plan(staged, root))
    return plan


def validate_partition_plan(path: Path | str, root: Path | str) -> dict[str, Any]:
    path = require_real_file(path, "bounded partition plan")
    plan = require_object(read_json(path), "bounded partition plan")
    require_exact_keys(
        plan,
        {
            "schema_version",
            "kind",
            "matrix_id",
            "source",
            "frozen_prompt",
            "reachable",
            "matrix_contract",
            "tasks",
        },
        "bounded partition plan",
    )
    if (
        plan["schema_version"] != PARTITION_PLAN_VERSION
        or plan["kind"] != "bounded_partition"
    ):
        raise ContractError("unsupported bounded partition plan schema")
    expected_id = sha256_value({key: value for key, value in plan.items() if key != "matrix_id"})
    if plan["matrix_id"] != expected_id:
        raise ContractError("bounded partition matrix_id is stale")
    root = _require_repository_root(root)
    validate_canonical_state(root)
    prompt = require_object(plan["frozen_prompt"], "bounded partition frozen_prompt")
    require_exact_keys(prompt, {"sha256", "text"}, "bounded partition frozen_prompt")
    if not isinstance(prompt["text"], str) or not prompt["text"].strip() or sha256_bytes(prompt["text"].encode()) != prompt["sha256"]:
        raise ContractError("bounded partition prompt binding is invalid")
    reachable_block = require_object(plan["reachable"], "bounded partition reachable")
    require_exact_keys(
        reachable_block,
        {"inventory_path", "inventory_sha256", "count", "paths_sha256"},
        "bounded partition reachable",
    )
    raw_inventory_path = Path(
        require_nonempty_string(
            reachable_block["inventory_path"], "reachable inventory_path"
        )
    )
    if (
        not raw_inventory_path.is_absolute()
        or raw_inventory_path.resolve() != raw_inventory_path
    ):
        raise ContractError(
            "bounded partition requires an absolute canonical reachable inventory"
        )
    inventory_path = _require_canonical_reachable_path(
        root, raw_inventory_path, "bounded partition validation"
    )
    reachable = load_reachable(inventory_path)
    if (
        reachable_block["inventory_sha256"] != sha256_file(inventory_path)
        or reachable_block["count"] != len(reachable)
        or reachable_block["paths_sha256"] != sha256_value(reachable)
    ):
        raise ContractError("bounded partition reachable binding is stale")
    snapshot = require_clean_snapshot(root, explicit_paths=reachable)
    if plan["source"] != {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]}:
        raise ContractError("bounded partition plan is stale for the clean source")
    source_digests = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    tasks = plan["tasks"]
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("bounded partition has no tasks")
    expected_ids = [f"c{number}" for number in range(1, len(tasks) + 1)]
    if [task.get("id") if isinstance(task, dict) else None for task in tasks] != expected_ids:
        raise ContractError("bounded partition task ids must be contiguous and ordered")
    sweep_paths = []
    self_reviews = 0
    for index, raw in enumerate(tasks):
        task = require_object(raw, f"bounded task {index}")
        require_exact_keys(
            task,
            {
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
                "assigned_paths",
            },
            f"bounded task {index}",
        )
        if task["kind"] not in {"sweep", "self_review"}:
            raise ContractError(f"bounded task {task['id']} has invalid kind")
        paths = task["assigned_paths"]
        if not isinstance(paths, list) or not 1 <= len(paths) <= MAX_TASK_FILES or len(paths) != len(set(paths)):
            raise ContractError(f"bounded task {task['id']} violates the 1..{MAX_TASK_FILES} file cap")
        for assigned in paths:
            safe_relative(assigned, f"bounded task {task['id']} path")
            if assigned not in source_digests:
                raise ContractError(f"bounded task {task['id']} assigns missing source {assigned}")
        brief = safe_relative(task["brief_path"], f"bounded task {task['id']} brief")
        if source_digests.get(brief) != task["brief_sha256"]:
            raise ContractError(f"bounded task {task['id']} brief is stale")
        if task["kind"] == "sweep":
            if task["pinned_ref"] is not None:
                raise ContractError(f"bounded sweep {task['id']} carries a pinned ref")
            sweep_paths.extend(paths)
        else:
            self_reviews += 1
            pinned = task["pinned_ref"]
            if not isinstance(pinned, str) or len(pinned) != 40 or any(
                character not in "0123456789abcdef" for character in pinned
            ):
                raise ContractError(f"bounded self-review {task['id']} has invalid pinned ref")
    if self_reviews == 0:
        raise ContractError("bounded partition omits hostile self-review")
    contract = _validate_matrix_contract(
        plan["matrix_contract"],
        tasks,
        source_paths=source_digests,
        reachable=reachable,
    )
    if contract["angle_manifest"]["path"] != CANONICAL_ANGLES_MANIFEST_PATH:
        raise ContractError(
            "bounded partition validation requires the canonical tracked angles manifest"
        )
    self_review = next(
        angle
        for angle in plan["matrix_contract"]["angles"]
        if angle["kind"] == "self_review"
    )
    rebuilt_contract, rebuilt_tasks = _build_partition_matrix(
        root,
        source_digests,
        reachable,
        plan["matrix_contract"]["angle_manifest"]["path"],
        self_review["pinned_ref"],
    )
    if plan["matrix_contract"] != rebuilt_contract or tasks != rebuilt_tasks:
        raise ContractError("bounded partition is not the exact manifest-derived matrix")
    return plan


def _task_assigned_paths(task: dict[str, Any], label: str) -> list[str]:
    assigned = task.get("assigned_files")
    if not isinstance(assigned, list) or not assigned:
        raise ContractError(f"{label}.assigned_files must be non-empty")
    paths = []
    for index, item in enumerate(assigned):
        item = require_object(item, f"{label}.assigned_files[{index}]")
        path = safe_relative(item.get("path"), f"{label}.assigned_files[{index}].path")
        if not is_sha256(item.get("sha256")):
            raise ContractError(f"{label}.assigned_files[{index}] has invalid digest")
        paths.append(path)
    if len(paths) != len(set(paths)):
        raise ContractError(f"{label} assigns a file more than once")
    if len(paths) > MAX_TASK_FILES:
        raise ContractError(f"{label} assigns {len(paths)} files; maximum is {MAX_TASK_FILES}")
    return paths


def _validate_task_coverage(
    result: dict[str, Any], assigned_paths: list[str], label: str
) -> None:
    examined = result.get("examined")
    if (
        not isinstance(examined, list)
        or any(not isinstance(path, str) for path in examined)
        or len(examined) != len(assigned_paths)
        or set(examined) != set(assigned_paths)
    ):
        raise ContractError(f"{label} examined inventory is not exact")
    coverage = require_object(result.get("coverage"), f"{label}.coverage")
    require_exact_keys(
        coverage,
        {"assigned_file_count", "reviewed_file_count", "limit_hit"},
        f"{label}.coverage",
    )
    if coverage["limit_hit"] is not False:
        raise ContractError(f"{label} hit a detector limit")
    for key in ("assigned_file_count", "reviewed_file_count"):
        count = coverage[key]
        if isinstance(count, bool) or not isinstance(count, int):
            raise ContractError(f"{label}.{key} must be an integer")
    if (
        coverage["assigned_file_count"] != len(assigned_paths)
        or coverage["reviewed_file_count"] != len(assigned_paths)
    ):
        raise ContractError(f"{label} did not review every assigned file")


def _derived_anchor_readiness(
    dispatch: dict[str, Any], *, retired_angles_declared: bool
) -> dict[str, Any]:
    """Derive anchor readiness separately from exact-repeat qualification."""
    qualification = require_object(dispatch.get("qualification"), "dispatch.qualification")
    source = require_object(dispatch.get("source"), "dispatch.source")
    reasons: list[str] = []
    mode_eligible = (
        dispatch.get("mode") == "fresh_sweep"
        and dispatch.get("bounded_partition") is True
        and qualification.get("recovery") is False
    )
    if dispatch.get("mode") != "fresh_sweep":
        reasons.append(f"mode {dispatch.get('mode')} cannot establish an anchor")
    if dispatch.get("bounded_partition") is not True:
        reasons.append("anchor establishment requires a bounded partition")
    if qualification.get("recovery") is not False:
        reasons.append("recovery mode cannot establish an anchor")
    if retired_angles_declared:
        reasons.append("anchor establishment forbids retired angles")
    if qualification.get("clean_source") is not True:
        reasons.append("anchor source tree is not clean")
    if qualification.get("active_writers_declared") != 0:
        reasons.append("anchor establishment requires zero active writers")
    if (
        source.get("moved") is not False
        or source.get("pre_tree_fingerprint") != source.get("post_tree_fingerprint")
    ):
        reasons.append("anchor source tree moved during detection")
    incomplete = dispatch.get("incomplete_tasks")
    if not isinstance(incomplete, list) or incomplete:
        reasons.append("anchor tasks lack validated terminal artifacts")
    return {
        "anchor_eligible": mode_eligible,
        "anchor_preconditions_met": mode_eligible and not reasons,
        "anchor_reasons": reasons,
    }


def _validate_anchor_readiness_receipt(
    dispatch: dict[str, Any], *, retired_angles_declared: bool
) -> dict[str, Any]:
    qualification = require_object(dispatch.get("qualification"), "dispatch.qualification")
    actual = {
        "anchor_eligible": qualification.get("anchor_eligible"),
        "anchor_preconditions_met": qualification.get("anchor_preconditions_met"),
        "anchor_reasons": qualification.get("anchor_reasons"),
    }
    expected = _derived_anchor_readiness(
        dispatch, retired_angles_declared=retired_angles_declared
    )
    if actual != expected:
        raise ContractError("dispatch anchor-readiness receipt is stale or forged")
    return expected


def _validate_partition_finding(value: Any, label: str) -> dict[str, str]:
    finding = require_object(value, label)
    require_exact_keys(finding, PARTITION_FINDING_KEYS, label)
    for key in PARTITION_FINDING_KEYS:
        require_nonempty_string(finding[key], f"{label}.{key}")
    if finding["severity"].lower() not in {"critical", "high", "medium", "low"}:
        raise ContractError(f"{label}.severity is invalid")
    return finding


def _partition_matrix_fingerprint(dispatch: dict[str, Any]) -> str:
    descriptors = [
        {
            key: task[key]
            for key in (
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
                "prompt_sha256",
                "assigned_files",
            )
        }
        for task in sorted(dispatch["tasks"], key=lambda task: task["id"])
    ]
    return sha256_value(
        {
            "mode": dispatch["mode"],
            "matrix_contract": dispatch["matrix_contract"],
            "tasks": descriptors,
        }
    )


def _validate_bootstrap_dispatch_contract(
    validated: dict[str, Any], artifact_root: Path, expected_root: Path
) -> None:
    """Require the exact terminal fresh-partition contract before publication."""
    dispatch = validated["dispatch"]
    require_exact_keys(dispatch, PARTITION_DISPATCH_KEYS, "partition dispatch")
    round_number = dispatch.get("round")
    if isinstance(round_number, bool) or not isinstance(round_number, int) or round_number < 1:
        raise ContractError("partition dispatch round must be a positive integer")
    if (
        dispatch.get("schema_version") != 2
        or dispatch.get("outcome") != "COMPLETE"
        or dispatch.get("complete") is not True
        or dispatch.get("mode") != "fresh_sweep"
        or dispatch.get("raw_mode") != "fresh_sweep"
        or dispatch.get("bounded_partition") is not True
        or dispatch.get("anchor_id") is not None
        or dispatch.get("phase") != "terminal"
        or dispatch.get("quota_block") is not None
        or dispatch.get("round_dir") != str(artifact_root.resolve())
    ):
        raise ContractError("ledger bootstrap requires a terminal bounded fresh_sweep dispatch")
    qualification = require_object(
        dispatch.get("qualification"), "partition dispatch.qualification"
    )
    require_exact_keys(
        qualification,
        PARTITION_QUALIFICATION_KEYS,
        "partition dispatch.qualification",
    )
    lock = require_object(
        qualification["exclusive_lock"],
        "partition dispatch.qualification.exclusive_lock",
    )
    require_exact_keys(
        lock,
        {"held", "owner", "token", "path"},
        "partition dispatch.qualification.exclusive_lock",
    )
    active_writers = qualification.get("active_writers_declared")
    if (
        qualification.get("eligible") is not False
        or qualification.get("preconditions_met") is not False
        or qualification.get("clean_source") is not True
        or isinstance(active_writers, bool)
        or not isinstance(active_writers, int)
        or active_writers != 0
        or qualification.get("recovery") is not False
        or qualification.get("retirement_forbidden") is not False
        or qualification.get("reasons")
        != [
            "bounded partition establishes an anchor; it is not a repeat qualification",
            "mode fresh_sweep does not count",
        ]
        or lock.get("held") is not True
        or not isinstance(lock.get("owner"), str)
        or not lock["owner"].strip()
        or not isinstance(lock.get("token"), str)
        or not lock["token"].strip()
        or not isinstance(lock.get("path"), str)
        or not Path(lock["path"]).is_absolute()
        or validated["anchor_readiness"]
        != {
            "anchor_eligible": True,
            "anchor_preconditions_met": True,
            "anchor_reasons": [],
        }
    ):
        raise ContractError("ledger bootstrap requires an anchor-ready fresh partition")

    tasks = dispatch["tasks"]
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("partition dispatch tasks must be a non-empty array")
    if any(not isinstance(task, dict) for task in tasks):
        raise ContractError("partition dispatch tasks must contain only objects")
    task_ids = [task.get("id") for task in tasks]
    expected_ids = [f"c{number}" for number in range(1, len(tasks) + 1)]
    if (
        task_ids != expected_ids
        or isinstance(dispatch.get("task_count"), bool)
        or dispatch.get("task_count") != len(tasks)
        or dispatch.get("expected_tasks") != task_ids
        or dispatch.get("completed_tasks") != task_ids
        or dispatch.get("incomplete_tasks") != []
    ):
        raise ContractError("partition dispatch terminal task aggregates are inconsistent")

    source = require_object(dispatch["source"], "partition dispatch.source")
    require_exact_keys(source, PARTITION_SOURCE_KEYS, "partition dispatch.source")
    source_digests = validated["source_digests"]
    assignment_union: dict[str, dict[str, Any]] = {}
    normalized_tasks = []
    for index, task in enumerate(tasks):
        task = require_object(task, f"partition task {index}")
        require_exact_keys(task, PARTITION_TASK_KEYS, f"partition task {index}")
        task_id = safe_identifier(task["id"], f"partition task {index}.id")
        paths = _task_assigned_paths(task, f"partition task {task_id}")
        kind = task["kind"]
        if kind not in {"sweep", "self_review"}:
            raise ContractError(f"partition task {task_id} kind is invalid")
        if (
            isinstance(task["shard"], bool)
            or not isinstance(task["shard"], int)
            or task["shard"] < 1
            or not is_sha256(task["angle_scope_sha256"])
        ):
            raise ContractError(f"partition task {task_id} shard/scope is invalid")
        brief_path = safe_relative(
            task["brief_path"], f"partition task {task_id}.brief_path"
        )
        if source_digests.get(brief_path) != task["brief_sha256"]:
            raise ContractError(f"partition task {task_id} brief is not source-bound")
        for item in task["assigned_files"]:
            require_exact_keys(
                item, {"path", "sha256"}, f"partition task {task_id} assignment"
            )
            if source_digests.get(item["path"]) != item["sha256"]:
                raise ContractError(
                    f"partition task {task_id} assignment is not source-bound"
                )
        pinned = task["pinned_ref"]
        if kind == "sweep" and pinned is not None:
            raise ContractError(f"partition sweep {task_id} carries a pinned ref")
        if kind == "self_review" and not is_git_oid(pinned):
            raise ContractError(f"partition self-review {task_id} ref is invalid")
        if (
            task["source_fingerprint"]
            != source["pre_tree_fingerprint"]
            or task["status"] != "completed"
            or isinstance(task["exit_code"], bool)
            or task["exit_code"] != 0
            or task["artifact_valid"] is not True
            or task["artifact_error"] is not None
            or not isinstance(task["resumed"], bool)
            or task["status_file"] != f"{task['id']}.status"
            or task["artifact_path"] != f"{task['id']}.json"
            or not is_sha256(task["prompt_sha256"])
        ):
            raise ContractError(f"partition task {task['id']} terminal schema is invalid")
        status_path = require_real_file(
            artifact_root / task["status_file"], f"partition task {task['id']} status"
        )
        if status_path.read_bytes() != b"exit 0\n":
            raise ContractError(f"partition task {task['id']} status is missing or nonzero")
        normalized_tasks.append(
            {
                "id": task_id,
                "angle_id": safe_identifier(
                    task["angle_id"], f"partition task {task_id}.angle_id"
                ),
                "shard": task["shard"],
                "angle_scope_sha256": task["angle_scope_sha256"],
                "kind": kind,
                "pinned_ref": pinned,
                "brief_path": brief_path,
                "brief_sha256": task["brief_sha256"],
                "assigned_paths": paths,
            }
        )
        for item in task["assigned_files"]:
            record = assignment_union.setdefault(
                item["path"],
                {"path": item["path"], "sha256": item["sha256"], "tasks": []},
            )
            if record["sha256"] != item["sha256"]:
                raise ContractError("partition task assignment digests disagree")
            record["tasks"].append(task["id"])
    expected_assignments = []
    for path in sorted(assignment_union):
        assignment_union[path]["tasks"].sort()
        expected_assignments.append(assignment_union[path])
    if dispatch.get("assigned_files") != expected_assignments:
        raise ContractError("partition dispatch assigned_files aggregate is inconsistent")
    contract = _validate_matrix_contract(
        dispatch["matrix_contract"],
        normalized_tasks,
        source_paths=source_digests,
        reachable=validated["reachable"],
    )
    manifest_binding = contract["angle_manifest"]
    if manifest_binding["path"] != CANONICAL_ANGLES_MANIFEST_PATH:
        raise ContractError(
            "ledger bootstrap requires the canonical tracked angles manifest"
        )
    if source_digests.get(manifest_binding["path"]) != manifest_binding["sha256"]:
        raise ContractError("partition dispatch angle manifest is not source-bound")
    if (
        not is_sha256(dispatch.get("matrix_fingerprint"))
        or dispatch["matrix_fingerprint"] != _partition_matrix_fingerprint(dispatch)
    ):
        raise ContractError("partition dispatch matrix_fingerprint is stale")
    plan_binding = require_object(dispatch["manifest"], "partition dispatch.manifest")
    require_exact_keys(plan_binding, {"path", "sha256"}, "partition dispatch.manifest")
    plan_path = Path(
        require_nonempty_string(plan_binding["path"], "partition dispatch.manifest.path")
    )
    if (
        not plan_path.is_absolute()
        or not is_sha256(plan_binding["sha256"])
    ):
        raise ContractError("partition dispatch bounded-plan binding is missing or stale")
    plan_path = require_real_file(plan_path, "partition dispatch bounded plan")
    if sha256_file(plan_path) != plan_binding["sha256"]:
        raise ContractError("partition dispatch bounded-plan binding is missing or stale")
    plan = require_object(read_json(plan_path), "partition dispatch bounded plan")
    require_exact_keys(
        plan,
        {
            "schema_version",
            "kind",
            "matrix_id",
            "source",
            "frozen_prompt",
            "reachable",
            "matrix_contract",
            "tasks",
        },
        "partition dispatch bounded plan",
    )
    expected_matrix_id = sha256_value(
        {key: value for key, value in plan.items() if key != "matrix_id"}
    )
    plan_source = require_object(plan["source"], "partition bounded plan.source")
    require_exact_keys(
        plan_source, {"head", "fingerprint"}, "partition bounded plan.source"
    )
    plan_reachable = require_object(
        plan["reachable"], "partition bounded plan.reachable"
    )
    require_exact_keys(
        plan_reachable,
        {"inventory_path", "inventory_sha256", "count", "paths_sha256"},
        "partition bounded plan.reachable",
    )
    frozen_prompt = require_object(
        plan["frozen_prompt"], "partition bounded plan.frozen_prompt"
    )
    require_exact_keys(
        frozen_prompt, {"sha256", "text"}, "partition bounded plan.frozen_prompt"
    )
    inventory_path = Path(
        require_nonempty_string(
            plan_reachable["inventory_path"],
            "partition bounded plan.reachable.inventory_path",
        )
    )
    if (
        plan["schema_version"] != PARTITION_PLAN_VERSION
        or plan["kind"] != "bounded_partition"
        or plan["matrix_id"] != expected_matrix_id
        or dispatch.get("question_fingerprint") != plan["matrix_id"]
        or plan_source
        != {"head": source["head"], "fingerprint": source["pre_tree_fingerprint"]}
        or plan["matrix_contract"] != contract
        or plan["tasks"] != normalized_tasks
        or plan_reachable.get("count") != len(validated["reachable"])
        or plan_reachable.get("paths_sha256")
        != sha256_value(validated["reachable"])
        or not inventory_path.is_absolute()
        or inventory_path.resolve() != inventory_path
        or inventory_path != _canonical_reachable_path(expected_root)
        or not is_sha256(plan_reachable.get("inventory_sha256"))
        or not isinstance(frozen_prompt.get("text"), str)
        or not frozen_prompt["text"].strip()
        or sha256_bytes(frozen_prompt["text"].encode())
        != frozen_prompt.get("sha256")
    ):
        raise ContractError("partition dispatch bounded plan is stale or inconsistent")
    common_path = require_real_file(
        artifact_root / "_common.txt", "partition common prompt"
    )
    if (
        not common_path.is_file()
        or sha256_file(common_path) != frozen_prompt["sha256"]
    ):
        raise ContractError("partition dispatch common prompt is missing or stale")


def validate_partition_dispatch(
    dispatch_path: Path | str,
    reachable_path: Path | str,
    round_dir: Path | str | None = None,
    *,
    expected_root: Path | str,
) -> dict[str, Any]:
    intended_root = _require_repository_root(expected_root)
    reachable_path = _require_canonical_reachable_path(
        intended_root, reachable_path, "partition dispatch validation"
    )
    dispatch_path = require_real_file(dispatch_path, "partition dispatch")
    dispatch = require_object(read_json(dispatch_path), "dispatch")
    if dispatch.get("outcome") != "COMPLETE" or dispatch.get("complete") is not True:
        raise ContractError("partition dispatch is not COMPLETE")
    source = require_object(dispatch.get("source"), "dispatch.source")
    if source.get("moved") is not False or source.get("pre_tree_fingerprint") != source.get("post_tree_fingerprint"):
        raise ContractError("partition source moved")
    qualification = require_object(dispatch.get("qualification"), "dispatch.qualification")
    if qualification.get("clean_source") is not True:
        raise ContractError("partition source was not clean")
    source_manifest = source.get("manifest")
    if not isinstance(source_manifest, list):
        raise ContractError("dispatch source manifest is missing")
    source_digests: dict[str, str] = {}
    for index, item in enumerate(source_manifest):
        item = require_object(item, f"source.manifest[{index}]")
        path, digest = item.get("path"), item.get("sha256")
        if not isinstance(path, str) or not is_sha256(digest) or path in source_digests:
            raise ContractError("source manifest has an invalid/duplicate entry")
        source_digests[path] = digest
    repo_root_text = require_nonempty_string(
        source.get("repo_root"), "dispatch.source.repo_root"
    )
    repo_root = Path(repo_root_text).resolve()
    if not repo_root.is_dir():
        raise ContractError("dispatch source repository root is missing")
    if repo_root_text != str(repo_root) or repo_root != intended_root:
        raise ContractError(
            "partition dispatch source repository is not the intended checkout"
        )
    reachable = load_reachable(reachable_path)
    current_source = require_clean_snapshot(repo_root, explicit_paths=reachable)
    if (
        source.get("head") != current_source["head"]
        or source.get("pre_tree_fingerprint") != current_source["fingerprint"]
        or source_manifest != current_source["manifest"]
    ):
        raise ContractError("partition dispatch is stale for the current clean source")
    state = validate_canonical_state(intended_root)
    retired = state.get("retired_angles") or []
    if not isinstance(retired, list) or any(not isinstance(item, str) for item in retired):
        raise ContractError("partition source retired_angles must be a string array")
    anchor_readiness = _validate_anchor_readiness_receipt(
        dispatch, retired_angles_declared=bool(retired)
    )
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("partition dispatch has no tasks")
    expected_ids = [f"c{number}" for number in range(1, len(tasks) + 1)]
    if [task.get("id") if isinstance(task, dict) else None for task in tasks] != expected_ids:
        raise ContractError("partition dispatch task ids must be contiguous and ordered")
    sweep_owners: dict[str, list[str]] = {}
    validated_tasks = []
    finding_count = 0
    task_ids: set[str] = set()
    artifact_root = require_real_directory(
        round_dir or dispatch_path.parent, "partition round directory"
    )
    if dispatch.get("round_dir") != str(artifact_root):
        raise ContractError("partition dispatch round_dir differs from its artifact root")
    for position, raw in enumerate(tasks):
        task = require_object(raw, f"dispatch.tasks[{position}]")
        task_id = require_nonempty_string(task.get("id"), f"dispatch.tasks[{position}].id")
        if task_id in task_ids:
            raise ContractError(f"partition dispatch duplicates task id {task_id}")
        task_ids.add(task_id)
        kind = task.get("kind")
        if kind not in {"sweep", "self_review"}:
            raise ContractError(f"task {task_id} has invalid kind")
        if task.get("status") != "completed" or task.get("artifact_valid") is not True:
            raise ContractError(f"task {task_id} is not terminal and valid")
        brief_path = safe_relative(task.get("brief_path"), f"task {task_id}.brief_path")
        if not is_sha256(task.get("brief_sha256")) or source_digests.get(brief_path) != task.get("brief_sha256"):
            raise ContractError(f"task {task_id} brief is not source-bound")
        if kind == "self_review":
            pinned = task.get("pinned_ref")
            if not isinstance(pinned, str) or len(pinned) != 40 or any(
                character not in "0123456789abcdef" for character in pinned
            ):
                raise ContractError(f"task {task_id} self-review ref is invalid")
        paths = _task_assigned_paths(task, f"task {task_id}")
        for item in task["assigned_files"]:
            if source_digests.get(item["path"]) != item["sha256"]:
                raise ContractError(f"task {task_id} assignment is not source-bound: {item['path']}")
        if kind == "sweep":
            for path in paths:
                sweep_owners.setdefault(path, []).append(task_id)
        artifact_relative = safe_relative(task.get("artifact_path"), f"task {task_id}.artifact_path")
        artifact_path = require_real_file(
            artifact_root / artifact_relative, f"partition task {task_id} artifact"
        )
        if not artifact_path.is_file() or sha256_file(artifact_path) != task.get("artifact_sha256"):
            raise ContractError(f"task {task_id} artifact is missing or stale")
        result = require_object(read_json(artifact_path), f"task {task_id} artifact")
        require_exact_keys(
            result, PARTITION_ARTIFACT_KEYS, f"task {task_id} artifact"
        )
        if result.get("angle") != task_id:
            raise ContractError(f"task {task_id} artifact is not an exact partition receipt")
        _validate_task_coverage(result, paths, f"task {task_id} artifact")
        findings = result.get("findings")
        if not isinstance(findings, list):
            raise ContractError(f"task {task_id} artifact findings are invalid")
        for index, finding in enumerate(findings):
            _validate_partition_finding(
                finding, f"task {task_id} artifact.findings[{index}]"
            )
        finding_count += len(findings)
        validated_tasks.append(
            {
                "id": task_id,
                "angle_id": safe_identifier(
                    task.get("angle_id"), f"task {task_id}.angle_id"
                ),
                "shard": task.get("shard"),
                "angle_scope_sha256": task.get("angle_scope_sha256"),
                "kind": kind,
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": paths,
            }
        )
    if not set(reachable).issubset(sweep_owners):
        raise ContractError(
            "sweep tasks do not cover the complete reachable inventory "
            f"(missing={sorted(set(reachable)-set(sweep_owners))[:5]})"
        )
    contract = _validate_matrix_contract(
        dispatch.get("matrix_contract"),
        validated_tasks,
        source_paths=source_digests,
        reachable=reachable,
    )
    manifest_binding = contract["angle_manifest"]
    if manifest_binding["path"] != CANONICAL_ANGLES_MANIFEST_PATH:
        raise ContractError(
            "partition dispatch requires the canonical tracked angles manifest"
        )
    if source_digests.get(manifest_binding["path"]) != manifest_binding["sha256"]:
        raise ContractError("dispatch angle manifest is not source-bound")
    self_review = next(
        angle for angle in contract["angles"] if angle["kind"] == "self_review"
    )
    rebuilt_contract, rebuilt_tasks = _build_partition_matrix(
        repo_root,
        source_digests,
        reachable,
        manifest_binding["path"],
        self_review["pinned_ref"],
    )
    if contract != rebuilt_contract or validated_tasks != rebuilt_tasks:
        raise ContractError("partition dispatch is not the exact manifest-derived matrix")
    return {
        "dispatch": dispatch,
        "dispatch_sha256": sha256_file(dispatch_path),
        "reachable": reachable,
        "source_digests": source_digests,
        "sweep_owner": {path: owners[0] for path, owners in sweep_owners.items()},
        "sweep_owners": sweep_owners,
        "matrix_contract": contract,
        "tasks": validated_tasks,
        "finding_count": finding_count,
        "anchor_readiness": anchor_readiness,
        "artifact_root": artifact_root,
    }


def _bootstrap_artifact_inventory(dispatch: dict[str, Any]) -> list[dict[str, str]]:
    return [
        {"task_id": task["id"], "sha256": task["artifact_sha256"]}
        for task in dispatch["tasks"]
    ]


def _require_repository_root(value: Path | str) -> Path:
    """Resolve one explicit checkout identity and prove it is a Git root."""
    root = Path(value).expanduser().resolve()
    if not root.is_dir():
        raise ContractError(f"intended repository root is missing: {root}")
    git_root = Path(
        git_output(root, "rev-parse", "--show-toplevel").decode().strip()
    ).resolve()
    if git_root != root:
        raise ContractError(
            f"intended root must be the repository root ({git_root})"
        )
    return root


def _canonical_audit_ledger_path(root: Path) -> Path:
    return root / "scripts/masterpiece/audited_files.json"


def _canonical_state_path(root: Path) -> Path:
    return root / "scripts/masterpiece/state.json"


def _canonical_reachable_path(root: Path) -> Path:
    return root / CANONICAL_REACHABLE_PATH


def _require_canonical_reachable_path(
    root: Path, value: Path | str, action: str
) -> Path:
    """Resolve one denominator and bind it to the intended checkout."""
    reachable_path = Path(value).expanduser().resolve()
    if reachable_path != _canonical_reachable_path(root):
        raise ContractError(
            f"{action} requires the canonical reachable inventory "
            "in the intended checkout"
        )
    return reachable_path


def _require_canonical_state_path(
    root: Path, value: Path | str, action: str
) -> Path:
    state_path = Path(value).expanduser().resolve()
    if state_path != _canonical_state_path(root):
        raise ContractError(
            f"{action} requires the canonical state in the intended checkout"
        )
    return state_path


def _require_exact_committed_regular_file(
    root: Path, relative: str, label: str
) -> bytes:
    """Require identical regular-file identity in HEAD, index, and worktree."""
    path = root / relative
    if path.is_symlink() or not path.is_file():
        raise ContractError(f"{label} is missing or not a regular file")
    head_entry = git_output(root, "ls-tree", "HEAD", "--", relative).decode().strip()
    index_entry = git_output(root, "ls-files", "--stage", "--", relative).decode().strip()
    head_fields = head_entry.split(maxsplit=3)
    index_fields = index_entry.split(maxsplit=3)
    if (
        len(head_entry.splitlines()) != 1
        or len(index_entry.splitlines()) != 1
        or len(head_fields) != 4
        or len(index_fields) != 4
        or head_fields[0] not in {"100644", "100755"}
        or head_fields[1] != "blob"
        or index_fields[0] != head_fields[0]
        or index_fields[1] != head_fields[2]
        or index_fields[2] != "0"
    ):
        raise ContractError(
            f"{label} differs in mode/blob identity between HEAD and index"
        )
    executable = bool(
        path.stat().st_mode & (stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    )
    if executable != (head_fields[0] == "100755"):
        raise ContractError(f"{label} working-tree mode differs from HEAD")
    status = git_output(
        root,
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
        "--",
        relative,
    )
    head_bytes = git_output(root, "show", f"HEAD:{relative}")
    index_bytes = git_output(root, "show", f":{relative}")
    working_bytes = path.read_bytes()
    if status or head_bytes != index_bytes or index_bytes != working_bytes:
        raise ContractError(
            f"{label} differs between HEAD, index, and working tree"
        )
    return working_bytes


def validate_canonical_state(
    expected_root: Path | str, state_path: Path | str | None = None
) -> dict[str, Any]:
    """Require one regular tracked state blob, identical in HEAD/index/worktree."""
    root = _require_repository_root(expected_root)
    canonical = _canonical_state_path(root)
    if state_path is not None:
        _require_canonical_state_path(root, state_path, "state validation")
    relative = "scripts/masterpiece/state.json"
    _require_exact_committed_regular_file(root, relative, "canonical state")
    return require_object(read_json(canonical), "canonical state")


def _derived_bootstrap_audited(
    dispatch: dict[str, Any],
    reachable: list[str],
    source_digests: dict[str, str],
    dispatch_sha256: str,
) -> dict[str, dict[str, Any]]:
    """Reconstruct the one immutable audited map established by bootstrap."""
    sweep_owners: dict[str, list[str]] = {}
    for task in dispatch["tasks"]:
        if task["kind"] != "sweep":
            continue
        for item in task["assigned_files"]:
            sweep_owners.setdefault(item["path"], []).append(task["id"])
    missing = sorted(set(reachable) - set(sweep_owners))
    if missing:
        raise ContractError(
            f"bootstrap dispatch omits reachable sweep ownership: {missing[:5]}"
        )
    return {
        path: {
            "digest": source_digests[path],
            "round": dispatch["round"],
            "task": sweep_owners[path][0],
            "tasks": sweep_owners[path],
            "source_fingerprint": dispatch["source"]["pre_tree_fingerprint"],
            "dispatch_sha256": dispatch_sha256,
        }
        for path in reachable
    }


def _checked_historical_worktree_cleanup(
    repo_root: Path,
    checkout: Path,
    temporary_parent: Path,
    *,
    added: bool,
    label: str,
) -> list[str]:
    """Remove only our detached worktree and report every cleanup failure."""
    errors: list[str] = []
    # `git worktree add` can register/create the target and still report a
    # nonzero status.  Treat either observable footprint as requiring an exact
    # targeted removal; `added` alone is not a reliable cleanup guard.
    registered = added or checkout.exists()
    try:
        listed = subprocess.run(
            ["git", "worktree", "list", "--porcelain"],
            cwd=repo_root,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
    except OSError as error:
        errors.append(f"cannot inspect {label} worktree registration: {error}")
    else:
        if listed.returncode != 0:
            errors.append(
                f"cannot inspect {label} worktree registration: "
                + listed.stderr.decode(errors="replace").strip()
            )
        else:
            registered_paths = {
                Path(line[len(b"worktree ") :].decode(errors="surrogateescape")).resolve()
                for line in listed.stdout.splitlines()
                if line.startswith(b"worktree ")
            }
            registered = registered or checkout.resolve() in registered_paths
    if registered:
        try:
            result = subprocess.run(
                ["git", "worktree", "remove", "--force", str(checkout)],
                cwd=repo_root,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
        except OSError as error:
            errors.append(f"cannot remove {label} worktree: {error}")
        else:
            if result.returncode != 0:
                errors.append(
                    f"cannot remove {label} worktree: "
                    + result.stderr.decode(errors="replace").strip()
                )
    if not errors and temporary_parent.exists():
        try:
            shutil.rmtree(temporary_parent)
        except OSError as error:
            errors.append(f"cannot remove {label} temporary directory: {error}")
    return errors


def _rebuild_bootstrap_matrix_at_commit(
    repo_root: Path,
    commit: str,
    source_digests: dict[str, str],
    reachable: list[str],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Re-derive a historical matrix from tracked bytes, never the live tree."""
    temporary_parent = Path(tempfile.mkdtemp(prefix="masterpiece-bootstrap-origin-"))
    checkout = temporary_parent / "repo"
    added = False
    rebuilt: tuple[dict[str, Any], list[dict[str, Any]]] | None = None
    primary_error: Exception | None = None
    try:
        result = subprocess.run(
            ["git", "worktree", "add", "--detach", str(checkout), commit],
            cwd=repo_root,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if result.returncode != 0:
            raise ContractError(
                "cannot create historical bootstrap worktree: "
                + result.stderr.decode(errors="replace").strip()
            )
        added = True
        reachable_path = checkout / CANONICAL_REACHABLE_PATH
        if reachable_path.is_symlink() or not reachable_path.is_file():
            raise ContractError(
                "historical bootstrap reachable inventory is not a tracked regular file"
            )
        if (
            source_digests.get(CANONICAL_REACHABLE_PATH) is None
            or sha256_file(reachable_path)
            != source_digests[CANONICAL_REACHABLE_PATH]
        ):
            raise ContractError(
                "historical bootstrap reachable bytes differ from the source binding"
            )
        historical_reachable = load_reachable(reachable_path)
        if historical_reachable != reachable:
            raise ContractError(
                "ledger bootstrap reachable paths differ from the historical inventory"
            )
        angles_manifest = require_object(
            read_json(checkout / CANONICAL_ANGLES_MANIFEST_PATH),
            "historical angles manifest",
        )
        declared_self_reviews = [
            item
            for item in angles_manifest.get("tasks", [])
            if isinstance(item, dict) and item.get("kind") == "self_review"
        ]
        if len(declared_self_reviews) != 1:
            raise ContractError(
                "historical angles manifest must declare one hostile self-review"
            )
        declared_ref = require_nonempty_string(
            declared_self_reviews[0].get("pinned_ref"),
            "historical angles manifest self-review pinned_ref",
        )
        rebuilt = _build_partition_matrix(
            checkout,
            source_digests,
            historical_reachable,
            CANONICAL_ANGLES_MANIFEST_PATH,
            declared_ref,
        )
    except Exception as error:
        primary_error = error
    cleanup_errors = _checked_historical_worktree_cleanup(
        repo_root,
        checkout,
        temporary_parent,
        added=added,
        label="historical bootstrap",
    )
    if cleanup_errors:
        cleanup_detail = "; ".join(cleanup_errors)
        if primary_error is not None:
            raise ContractError(
                f"{primary_error}; historical bootstrap cleanup also failed: "
                f"{cleanup_detail}"
            ) from primary_error
        raise ContractError(
            f"historical bootstrap cleanup failed: {cleanup_detail}"
        )
    if primary_error is not None:
        raise primary_error
    if rebuilt is None:
        raise ContractError("historical bootstrap matrix replay produced no result")
    return rebuilt


def _build_audit_ledger_bootstrap(
    validated: dict[str, Any],
    dispatch_path: Path | str,
    reachable_path: Path | str,
    audited: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    dispatch = validated["dispatch"]
    payload: dict[str, Any] = {
        "schema_version": AUDIT_LEDGER_BOOTSTRAP_VERSION,
        "complete_partition": True,
        "zero_findings": True,
        "round": dispatch["round"],
        "source_fingerprint": dispatch["source"]["pre_tree_fingerprint"],
        "audit_input_fingerprint": audit_input_fingerprint(
            validated["source_digests"]
        ),
        "matrix_fingerprint": dispatch["matrix_fingerprint"],
        "reachable_count": len(validated["reachable"]),
        "reachable_paths": validated["reachable"],
        "reachable_sha256": sha256_file(reachable_path),
        "reachable_paths_sha256": sha256_value(validated["reachable"]),
        "max_task_files": max(
            len(task["assigned_files"]) for task in dispatch["tasks"]
        ),
        "artifact_inventory_sha256": sha256_value(
            _bootstrap_artifact_inventory(dispatch)
        ),
        "audited_sha256": sha256_value(audited),
        "dispatch": {
            "path": str(Path(dispatch_path).resolve()),
            "sha256": validated["dispatch_sha256"],
        },
    }
    payload["provenance_sha256"] = sha256_value(payload)
    return payload


def _validate_historical_bootstrap_dispatch(
    bootstrap: dict[str, Any], expected_root: Path
) -> dict[str, Any]:
    binding = require_object(bootstrap["dispatch"], "ledger bootstrap.dispatch")
    require_exact_keys(binding, {"path", "sha256"}, "ledger bootstrap.dispatch")
    dispatch_path = Path(
        require_nonempty_string(binding["path"], "ledger bootstrap.dispatch.path")
    )
    if not dispatch_path.is_absolute() or dispatch_path.resolve() != dispatch_path:
        raise ContractError("ledger bootstrap dispatch path must be absolute and resolved")
    if not is_sha256(binding["sha256"]):
        raise ContractError("ledger bootstrap dispatch digest is invalid")
    dispatch_path = require_real_file(dispatch_path, "ledger bootstrap dispatch")
    if sha256_file(dispatch_path) != binding["sha256"]:
        raise ContractError("ledger bootstrap dispatch evidence is missing or stale")
    dispatch = require_object(read_json(dispatch_path), "ledger bootstrap dispatch")
    artifact_root = require_real_directory(Path(
        require_nonempty_string(
            dispatch.get("round_dir"), "ledger bootstrap dispatch.round_dir"
        )
    ), "ledger bootstrap round directory")
    if artifact_root != dispatch_path.parent:
        raise ContractError("ledger bootstrap dispatch is outside its round directory")

    source = require_object(dispatch.get("source"), "ledger bootstrap dispatch.source")
    manifest = source.get("manifest")
    if not isinstance(manifest, list) or not manifest:
        raise ContractError("ledger bootstrap source manifest is missing")
    source_digests: dict[str, str] = {}
    for index, raw in enumerate(manifest):
        item = require_object(raw, f"ledger bootstrap source.manifest[{index}]")
        require_exact_keys(
            item, {"path", "sha256"}, f"ledger bootstrap source.manifest[{index}]"
        )
        relative = safe_relative(
            item["path"], f"ledger bootstrap source.manifest[{index}].path"
        )
        if relative in source_digests or not is_sha256(item["sha256"]):
            raise ContractError("ledger bootstrap source manifest is invalid")
        source_digests[relative] = item["sha256"]
    if list(source_digests) != sorted(source_digests):
        raise ContractError("ledger bootstrap source manifest is not ordered")
    if (
        source.get("pre_tree_fingerprint")
        != sha256_value({"head": source.get("head"), "files": manifest})
        or source.get("post_tree_fingerprint") != source.get("pre_tree_fingerprint")
        or source.get("moved") is not False
    ):
        raise ContractError("ledger bootstrap source identity is stale")
    repo_root_text = require_nonempty_string(
        source.get("repo_root"), "ledger bootstrap repo_root"
    )
    repo_root = Path(repo_root_text).resolve()
    if repo_root_text != str(repo_root) or repo_root != expected_root:
        raise ContractError(
            "ledger bootstrap source repository is not the intended checkout"
        )
    historical = lane_source_at_commit(repo_root, source.get("head"))
    historical_digests = {
        item["path"]: item["sha256"] for item in historical["manifest"]
    }
    for path, digest in historical_digests.items():
        if source_digests.get(path) != digest:
            raise ContractError(
                f"ledger bootstrap source differs from its historical commit: {path}"
            )
    extra_paths = sorted(set(source_digests) - set(historical_digests))
    expected_tree = git_output(repo_root, "rev-parse", f"{source['head']}^{{tree}}")
    if source.get("base_tree") != expected_tree.decode().strip():
        raise ContractError("ledger bootstrap source base tree is stale")

    qualification = require_object(
        dispatch.get("qualification"), "ledger bootstrap dispatch.qualification"
    )
    actual_readiness = {
        "anchor_eligible": qualification.get("anchor_eligible"),
        "anchor_preconditions_met": qualification.get("anchor_preconditions_met"),
        "anchor_reasons": qualification.get("anchor_reasons"),
    }
    _validate_bootstrap_dispatch_contract(
        {
            "dispatch": dispatch,
            "anchor_readiness": actual_readiness,
            "source_digests": source_digests,
            "reachable": bootstrap["reachable_paths"],
        },
        artifact_root,
        expected_root,
    )
    historical_plan = require_real_file(
        dispatch["manifest"]["path"], "ledger bootstrap bounded plan"
    )
    plan = require_object(read_json(historical_plan), "ledger bootstrap bounded plan")
    plan_reachable = require_object(
        plan.get("reachable"), "ledger bootstrap bounded plan.reachable"
    )
    if (
        bootstrap["reachable_count"] != plan_reachable.get("count")
        or bootstrap["reachable_sha256"]
        != plan_reachable.get("inventory_sha256")
        or bootstrap["reachable_paths_sha256"]
        != plan_reachable.get("paths_sha256")
    ):
        raise ContractError("ledger bootstrap reachable provenance is stale")
    rebuilt_contract, rebuilt_tasks = _rebuild_bootstrap_matrix_at_commit(
        repo_root,
        historical["head"],
        source_digests,
        bootstrap["reachable_paths"],
    )
    if not set(extra_paths).issubset(bootstrap["reachable_paths"]):
        raise ContractError(
            "ledger bootstrap source contains an unbound non-Git path"
        )
    if (
        dispatch["matrix_contract"] != rebuilt_contract
        or plan.get("tasks") != rebuilt_tasks
    ):
        raise ContractError(
            "ledger bootstrap matrix is not derived from its historical source"
        )

    for task in dispatch["tasks"]:
        artifact_relative = safe_relative(
            task["artifact_path"], f"ledger bootstrap task {task['id']} artifact"
        )
        artifact_path = require_real_file(
            artifact_root / artifact_relative,
            f"ledger bootstrap task {task['id']} artifact",
        )
        if (
            not artifact_path.is_file()
            or sha256_file(artifact_path) != task["artifact_sha256"]
        ):
            raise ContractError(
                f"ledger bootstrap task {task['id']} artifact is missing or stale"
            )
        result = require_object(
            read_json(artifact_path), f"ledger bootstrap task {task['id']} artifact"
        )
        require_exact_keys(
            result,
            PARTITION_ARTIFACT_KEYS,
            f"ledger bootstrap task {task['id']} artifact",
        )
        if result["angle"] != task["id"] or result["findings"] != []:
            raise ContractError("ledger bootstrap requires exact zero task artifacts")
        _validate_task_coverage(
            result,
            [item["path"] for item in task["assigned_files"]],
            f"ledger bootstrap task {task['id']} artifact",
        )
    return {
        "dispatch": dispatch,
        "dispatch_sha256": binding["sha256"],
        "source_digests": source_digests,
        "artifact_inventory": _bootstrap_artifact_inventory(dispatch),
    }


def _validate_audit_ledger_bootstrap_contents(
    value: Any, *, expected_root: Path | str
) -> dict[str, Any]:
    """Validate a candidate before publication or replay, without trusting Git output."""
    intended_root = _require_repository_root(expected_root)
    ledger = require_object(value, "audit ledger")
    require_exact_keys(ledger, {"version", "audited", "bootstrap"}, "audit ledger")
    if ledger["version"] != AUDIT_LEDGER_VERSION:
        raise ContractError("audit ledger version is unsupported")
    audited = require_object(ledger["audited"], "audit ledger.audited")
    if not audited:
        raise ContractError("audit ledger has no zero-bootstrap coverage")
    for path, raw in audited.items():
        safe_relative(path, "audit ledger audited path")
        record = require_object(raw, f"audit ledger audited entry {path}")
        if not is_sha256(record.get("digest")):
            raise ContractError(f"audit ledger audited entry {path} has no valid digest")

    bootstrap = require_object(ledger["bootstrap"], "audit ledger.bootstrap")
    expected_keys = {
        "schema_version",
        "complete_partition",
        "zero_findings",
        "round",
        "source_fingerprint",
        "audit_input_fingerprint",
        "matrix_fingerprint",
        "reachable_count",
        "reachable_paths",
        "reachable_sha256",
        "reachable_paths_sha256",
        "max_task_files",
        "artifact_inventory_sha256",
        "audited_sha256",
        "dispatch",
        "provenance_sha256",
    }
    require_exact_keys(bootstrap, expected_keys, "audit ledger.bootstrap")
    round_number = bootstrap["round"]
    reachable_count = bootstrap["reachable_count"]
    reachable_paths = bootstrap["reachable_paths"]
    max_task_files = bootstrap["max_task_files"]
    if (
        bootstrap["schema_version"] != AUDIT_LEDGER_BOOTSTRAP_VERSION
        or bootstrap["complete_partition"] is not True
        or bootstrap["zero_findings"] is not True
        or isinstance(round_number, bool)
        or not isinstance(round_number, int)
        or round_number < 1
        or isinstance(reachable_count, bool)
        or not isinstance(reachable_count, int)
        or reachable_count < 1
        or not isinstance(reachable_paths, list)
        or any(not isinstance(path, str) for path in reachable_paths)
        or reachable_paths != sorted(reachable_paths)
        or len(reachable_paths) != len(set(reachable_paths))
        or reachable_count != len(reachable_paths)
        or len(audited) < reachable_count
        or isinstance(max_task_files, bool)
        or not isinstance(max_task_files, int)
        or not 1 <= max_task_files <= 40
    ):
        raise ContractError("audit ledger bootstrap counters/claims are invalid")
    for path in reachable_paths:
        safe_relative(path, "audit ledger bootstrap reachable path")
        if path not in audited:
            raise ContractError(
                f"audit ledger omits zero-bootstrap reachable path {path}"
            )
    for key in (
        "source_fingerprint",
        "audit_input_fingerprint",
        "matrix_fingerprint",
        "reachable_sha256",
        "reachable_paths_sha256",
        "artifact_inventory_sha256",
        "audited_sha256",
        "provenance_sha256",
    ):
        if not is_sha256(bootstrap[key]):
            raise ContractError(f"audit ledger bootstrap {key} is invalid")
    expected_provenance = sha256_value(
        {key: value for key, value in bootstrap.items() if key != "provenance_sha256"}
    )
    if bootstrap["provenance_sha256"] != expected_provenance:
        raise ContractError("audit ledger bootstrap provenance digest is stale")
    if bootstrap["reachable_paths_sha256"] != sha256_value(reachable_paths):
        raise ContractError("audit ledger bootstrap reachable path digest is stale")

    replayed = _validate_historical_bootstrap_dispatch(bootstrap, intended_root)
    dispatch = replayed["dispatch"]
    expected_audited = _derived_bootstrap_audited(
        dispatch,
        reachable_paths,
        replayed["source_digests"],
        replayed["dispatch_sha256"],
    )
    if (
        bootstrap["round"] != dispatch["round"]
        or bootstrap["source_fingerprint"]
        != dispatch["source"]["pre_tree_fingerprint"]
        or bootstrap["audit_input_fingerprint"]
        != audit_input_fingerprint(replayed["source_digests"])
        or bootstrap["matrix_fingerprint"] != dispatch["matrix_fingerprint"]
        or bootstrap["artifact_inventory_sha256"]
        != sha256_value(replayed["artifact_inventory"])
        or bootstrap["audited_sha256"] != sha256_value(expected_audited)
        or bootstrap["max_task_files"]
        != max(len(task["assigned_files"]) for task in dispatch["tasks"])
    ):
        raise ContractError("audit ledger bootstrap provenance differs from its dispatch")
    if audited != expected_audited:
        raise ContractError(
            "audit ledger audited map differs from its immutable bootstrap coverage"
        )
    return ledger


def _validate_audit_ledger_publication(
    ledger: dict[str, Any], intended_root: Path
) -> None:
    """Bind replay to the first immutable, ledger-only publication commit."""
    relative = _canonical_audit_ledger_path(intended_root).relative_to(
        intended_root
    ).as_posix()
    working_bytes = _require_exact_committed_regular_file(
        intended_root, relative, "canonical audit ledger"
    )
    history = git_output(
        intended_root,
        "rev-list",
        "--first-parent",
        "--reverse",
        "HEAD",
        "--",
        relative,
    ).decode().splitlines()
    publication: str | None = None
    publication_bytes: bytes | None = None
    publication_index: int | None = None
    for index, commit in enumerate(history):
        try:
            blob = git_output(intended_root, "show", f"{commit}:{relative}")
        except ContractError:
            continue
        try:
            candidate = json.loads(blob, object_pairs_hook=_reject_duplicate_keys)
        except (UnicodeDecodeError, json.JSONDecodeError, ContractError):
            continue
        if isinstance(candidate, dict) and "bootstrap" in candidate:
            publication = commit
            publication_bytes = blob
            publication_index = index
            break
    if (
        publication is None
        or publication_bytes is None
        or publication_index is None
    ):
        raise ContractError(
            "audit ledger bootstrap has not been published in Git history"
        )
    if publication_index != len(history) - 1:
        raise ContractError(
            "audit ledger changed after its first immutable Git publication"
        )

    dispatch_path = Path(ledger["bootstrap"]["dispatch"]["path"])
    dispatch = require_object(read_json(dispatch_path), "ledger bootstrap dispatch")
    source = require_object(dispatch.get("source"), "ledger bootstrap dispatch.source")
    origin = _resolve_exact_commit(
        intended_root, source.get("head"), "ledger bootstrap source commit"
    )
    ancestry = git_output(
        intended_root, "rev-list", "--parents", "-n", "1", publication
    ).decode().split()
    if len(ancestry) != 2 or ancestry[1] != origin:
        raise ContractError(
            "first audit-ledger bootstrap publication is not the immediate "
            "child of its audited source commit"
        )
    changed = git_output(
        intended_root,
        "diff-tree",
        "--no-commit-id",
        "--name-only",
        "-r",
        publication,
    ).decode().splitlines()
    if changed != [relative]:
        raise ContractError(
            "first audit-ledger bootstrap publication is not a ledger-only commit"
        )

    expected_bytes = canonical_bytes(ledger) + b"\n"
    current_head_bytes = git_output(intended_root, "show", f"HEAD:{relative}")
    index_bytes = git_output(intended_root, "show", f":{relative}")
    if (
        publication_bytes != expected_bytes
        or current_head_bytes != publication_bytes
        or index_bytes != publication_bytes
        or working_bytes != publication_bytes
    ):
        raise ContractError(
            "audit ledger differs from its first immutable Git publication"
        )


def validate_audit_ledger_bootstrap(
    value: Any, *, expected_root: Path | str
) -> dict[str, Any]:
    """Replay the zero origin and require its exact first Git publication."""
    intended_root = _require_repository_root(expected_root)
    ledger = _validate_audit_ledger_bootstrap_contents(
        value, expected_root=intended_root
    )
    _validate_audit_ledger_publication(ledger, intended_root)
    return ledger


def validate_canonical_audit_ledger(expected_root: Path | str) -> dict[str, Any]:
    """Replay the exact published ledger required by supported convergence."""
    intended_root = _require_repository_root(expected_root)
    ledger_path = _canonical_audit_ledger_path(intended_root)
    if ledger_path.is_symlink() or not ledger_path.is_file():
        raise ContractError("canonical audit ledger is missing or not a regular file")
    return validate_audit_ledger_bootstrap(
        read_json(ledger_path), expected_root=intended_root
    )


def validate_current_audit_coverage(expected_root: Path | str) -> dict[str, Any]:
    """Require canonical zero coverage to match every current reachable byte."""
    root = _require_repository_root(expected_root)
    ledger = validate_canonical_audit_ledger(root)
    reachable_path = _canonical_reachable_path(root)
    _require_exact_committed_regular_file(
        root, CANONICAL_REACHABLE_PATH, "canonical reachable inventory"
    )
    reachable = load_reachable(reachable_path)
    if reachable != ledger["bootstrap"]["reachable_paths"]:
        raise ContractError(
            "current canonical reachable inventory differs from bootstrap coverage"
        )
    snapshot = require_clean_snapshot(root, explicit_paths=reachable)
    source_digests = {
        item["path"]: item["sha256"] for item in snapshot["manifest"]
    }
    bootstrap_dispatch = require_object(
        read_json(Path(ledger["bootstrap"]["dispatch"]["path"])),
        "ledger bootstrap dispatch",
    )
    bootstrap_source = require_object(
        bootstrap_dispatch.get("source"), "ledger bootstrap dispatch.source"
    )
    require_lane_origin(
        root,
        require_nonempty_string(
            bootstrap_source.get("head"), "ledger bootstrap dispatch.source.head"
        ),
        snapshot,
    )
    if (
        ledger["bootstrap"]["audit_input_fingerprint"]
        != audit_input_fingerprint(source_digests)
    ):
        raise ContractError(
            "current audit-input fingerprint differs from immutable bootstrap coverage"
        )
    stale = [
        path
        for path in reachable
        if ledger["audited"][path]["digest"] != source_digests.get(path)
    ]
    if stale:
        raise ContractError(
            "current reachable source differs from immutable bootstrap coverage: "
            f"{stale[:5]}"
        )
    return {
        "ledger": ledger,
        "reachable": reachable,
        "source_digests": source_digests,
        "source": snapshot,
    }


def validate_control_inputs(expected_root: Path | str) -> dict[str, Any]:
    """Fail-fast preflight for repeat fan-out's committed control inputs."""
    root = _require_repository_root(expected_root)
    state = validate_canonical_state(root)
    coverage = validate_current_audit_coverage(root)
    return {
        "root": str(root),
        "state_sha256": sha256_file(_canonical_state_path(root)),
        "ledger_sha256": sha256_file(_canonical_audit_ledger_path(root)),
        "reachable_count": len(coverage["reachable"]),
        "round": state.get("round"),
    }


def bootstrap_ledger(
    dispatch_path: Path | str,
    reachable_path: Path | str,
    output: Path | str,
    *,
    expected_root: Path | str,
    round_dir: Path | str | None = None,
) -> dict[str, Any]:
    intended_root = _require_repository_root(expected_root)
    reachable_path = Path(reachable_path).expanduser().resolve()
    if reachable_path != _canonical_reachable_path(intended_root):
        raise ContractError(
            "ledger bootstrap requires the canonical reachable inventory "
            "in the intended checkout"
        )
    output = Path(output).expanduser().resolve()
    if output != _canonical_audit_ledger_path(intended_root):
        raise ContractError(
            "audit ledger output must be the canonical path in the intended checkout"
        )
    validated = validate_partition_dispatch(
        dispatch_path,
        reachable_path,
        round_dir,
        expected_root=intended_root,
    )
    dispatch = validated["dispatch"]
    _validate_bootstrap_dispatch_contract(
        validated, validated["artifact_root"], intended_root
    )
    if validated["finding_count"] != 0:
        raise ContractError("digest ledger bootstrap requires exactly zero findings")
    audited = _derived_bootstrap_audited(
        dispatch,
        validated["reachable"],
        validated["source_digests"],
        validated["dispatch_sha256"],
    )
    ledger: dict[str, Any] = {
        "version": AUDIT_LEDGER_VERSION,
        "audited": audited,
        "bootstrap": _build_audit_ledger_bootstrap(
            validated, dispatch_path, reachable_path, audited
        ),
    }
    _validate_audit_ledger_bootstrap_contents(
        ledger, expected_root=intended_root
    )
    atomic_json(output, ledger)
    return ledger


def validate_verification_plan(value: Any) -> dict[str, Any]:
    plan = require_object(value, "verification plan")
    require_exact_keys(plan, {"central", "power", "artifacts"}, "verification plan")
    central = plan["central"]
    if not isinstance(central, list) or not central:
        raise ContractError("verification plan.central must be non-empty")
    central_ids = set()
    for index, command in enumerate(central):
        command = require_object(command, f"central[{index}]")
        require_exact_keys(command, {"id", "argv"}, f"central[{index}]")
        command_id = safe_identifier(command["id"], f"central[{index}].id")
        if command_id in central_ids:
            raise ContractError("central verification ids must be unique")
        central_ids.add(command_id)
        if not isinstance(command["argv"], list) or not command["argv"] or any(
            not isinstance(part, str) or not part for part in command["argv"]
        ):
            raise ContractError(f"central[{index}].argv must be a non-empty string array")
    required_central = [
        {"id": command_id, "argv": list(argv)}
        for command_id, argv in MANDATORY_CENTRAL_COMMANDS
    ]
    if central != required_central:
        raise ContractError(
            "central verification must be the exact ordered canonical battery "
            "(docker info, backend run/check, then enforced local CI)"
        )
    power = plan["power"]
    if not isinstance(power, list) or not power:
        raise ContractError("verification plan.power must be non-empty")
    cluster_ids = set()
    for index, cluster in enumerate(power):
        cluster = require_object(cluster, f"power[{index}]")
        require_exact_keys(cluster, {"name", "mutations"}, f"power[{index}]")
        name = safe_identifier(cluster["name"], f"power[{index}].name")
        if name in cluster_ids:
            raise ContractError("power cluster names must be unique")
        cluster_ids.add(name)
        mutations = cluster["mutations"]
        if not isinstance(mutations, list) or len(mutations) < 2:
            raise ContractError(f"power cluster {name} needs at least two mutations")
        mutation_ids = set()
        for number, mutation in enumerate(mutations):
            mutation = require_object(mutation, f"power[{index}].mutations[{number}]")
            require_exact_keys(
                mutation,
                {"id", "argv", "target", "target_sha256", "old", "new"},
                f"power[{index}].mutations[{number}]",
            )
            mutation_id = safe_identifier(mutation["id"], "mutation id")
            if mutation_id in mutation_ids:
                raise ContractError(f"power cluster {name} repeats mutation id {mutation_id}")
            mutation_ids.add(mutation_id)
            if not isinstance(mutation["argv"], list) or not mutation["argv"] or any(
                not isinstance(part, str) or not part for part in mutation["argv"]
            ):
                raise ContractError(f"power mutation {name}/{mutation_id} argv is invalid")
            safe_relative(mutation["target"], f"power mutation {name}/{mutation_id} target")
            if not is_sha256(mutation["target_sha256"]):
                raise ContractError(f"power mutation {name}/{mutation_id} target digest is invalid")
            old, new = mutation["old"], mutation["new"]
            if (
                not isinstance(old, str)
                or not old
                or not isinstance(new, str)
                or not new
                or old == new
            ):
                raise ContractError(f"power mutation {name}/{mutation_id} replacement is invalid")
    artifacts = plan["artifacts"]
    if not isinstance(artifacts, list) or not artifacts:
        raise ContractError("verification plan.artifacts must be non-empty")
    for index, artifact in enumerate(artifacts):
        artifact = require_object(artifact, f"artifacts[{index}]")
        require_exact_keys(artifact, {"path"}, f"artifacts[{index}]")
        safe_relative(artifact["path"], f"artifacts[{index}].path")
    if len({artifact["path"] for artifact in artifacts}) != len(artifacts):
        raise ContractError("verification artifacts contain duplicate paths")
    artifact_paths = {artifact["path"] for artifact in artifacts}
    if not MANDATORY_ARTIFACT_PATHS.issubset(artifact_paths):
        raise ContractError(
            "verification artifacts omit canonical backend receipt/log evidence"
        )
    return plan


def audit_input_fingerprint(source_digests: dict[str, str]) -> str:
    return sha256_value(
        {
            "files": [
                {"path": path, "sha256": source_digests[path]}
                for path in sorted(source_digests)
                if path not in MUTABLE_CONTROL_OUTPUTS
            ]
        }
    )


def anchor_source_paths(anchor: dict[str, Any]) -> list[str]:
    """Return the exact frozen assignment union, including ignored derived inputs."""
    return sorted(
        {
            path
            for task in anchor["tasks"]
            for path in task["assigned_paths"]
        }
    )


def _question_contract(
    prompt_sha256: str,
    tasks: Iterable[dict[str, Any]],
    matrix_contract: dict[str, Any],
) -> dict[str, Any]:
    return {
        "frozen_prompt_sha256": prompt_sha256,
        "matrix_contract": matrix_contract,
        "tasks": [
            {
                "id": task["id"],
                "angle_id": task["angle_id"],
                "shard": task["shard"],
                "angle_scope_sha256": task["angle_scope_sha256"],
                "kind": task["kind"],
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": sorted(task["assigned_paths"]),
            }
            for task in tasks
        ],
    }


def freeze_anchor(
    dispatch_path: Path | str,
    reachable_path: Path | str,
    frozen_prompt_path: Path | str,
    verification_plan_path: Path | str,
    output: Path | str,
    *,
    expected_root: Path | str,
    round_dir: Path | str | None = None,
) -> dict[str, Any]:
    intended_root = _require_repository_root(expected_root)
    frozen_prompt_path = require_real_file(frozen_prompt_path, "frozen anchor prompt")
    verification_plan_path = require_real_file(
        verification_plan_path, "anchor verification plan"
    )
    reachable_path = _require_canonical_reachable_path(
        intended_root, reachable_path, "anchor freeze"
    )
    validate_current_audit_coverage(intended_root)
    output = immutable_destination(output)
    evidence_root = immutable_destination(Path(f"{output}.evidence"))
    if output.exists() or evidence_root.exists():
        raise ContractError("anchor and its durable evidence directory must be new")
    validated = validate_partition_dispatch(
        dispatch_path,
        reachable_path,
        round_dir,
        expected_root=intended_root,
    )
    dispatch = validated["dispatch"]
    if dispatch.get("mode") != "fresh_sweep":
        raise ContractError("a new anchor must come from a fresh_sweep dispatch")
    fresh_qualification = require_object(
        dispatch.get("qualification"), "fresh anchor dispatch.qualification"
    )
    if (
        fresh_qualification.get("eligible") is not False
        or validated["anchor_readiness"]
        != {
            "anchor_eligible": True,
            "anchor_preconditions_met": True,
            "anchor_reasons": [],
        }
        or fresh_qualification.get("clean_source") is not True
        or fresh_qualification.get("active_writers_declared") != 0
        or fresh_qualification.get("recovery") is not False
    ):
        raise ContractError("a new anchor requires an anchor-ready, repeat-ineligible fresh dispatch")
    _dispatch_zero(dispatch)
    if not any(task["kind"] == "self_review" for task in validated["tasks"]):
        raise ContractError("a frozen anchor requires at least one bounded self_review task")
    prompt = Path(frozen_prompt_path).read_bytes()
    if not prompt.strip():
        raise ContractError("frozen prompt is empty")
    verification = validate_verification_plan(read_json(verification_plan_path))
    question = _question_contract(
        sha256_bytes(prompt),
        validated["tasks"],
        validated["matrix_contract"],
    )
    dispatch_path = require_real_file(dispatch_path, "fresh anchor dispatch")
    source_round_dir = require_real_directory(
        round_dir or dispatch_path.parent, "fresh anchor round directory"
    )
    common_path = require_real_file(
        source_round_dir / "_common.txt", "fresh anchor common prompt"
    )
    if common_path.read_bytes() != prompt:
        raise ContractError("fresh dispatch common prompt differs from the frozen prompt")
    evidence_root.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(
        tempfile.mkdtemp(prefix=f".{evidence_root.name}.", dir=evidence_root.parent)
    )
    try:
        atomic_bytes(temporary / "_dispatch.json", dispatch_path.read_bytes())
        atomic_bytes(temporary / "_common.txt", common_path.read_bytes())
        intended_files = {
            "_dispatch.json": validated["dispatch_sha256"],
            "_common.txt": sha256_bytes(prompt),
        }
        task_artifacts = []
        for task in dispatch["tasks"]:
            task_id = safe_identifier(task.get("id"), "fresh anchor task id")
            artifact_relative = safe_relative(
                task.get("artifact_path"), f"fresh anchor task {task_id}.artifact_path"
            )
            source_artifact = require_real_file(
                source_round_dir / artifact_relative,
                f"fresh anchor task {task_id} artifact",
            )
            stored_relative = f"tasks/{task_id}.json"
            atomic_bytes(temporary / stored_relative, source_artifact.read_bytes())
            stored_sha256 = sha256_file(temporary / stored_relative)
            intended_files[stored_relative] = stored_sha256
            task_artifacts.append(
                {
                    "task_id": task_id,
                    "file": {
                        "path": stored_relative,
                        "sha256": stored_sha256,
                    },
                }
            )
        intended_manifest = _intended_directory_manifest(intended_files)
        publish_directory_new(temporary, evidence_root, intended_manifest)
    finally:
        if temporary.exists():
            shutil.rmtree(temporary, ignore_errors=True)

    anchor: dict[str, Any] = {
        "schema_version": ANCHOR_VERSION,
        "anchor_id": None,
        "question_fingerprint": sha256_value(question),
        "frozen_prompt": {
            "sha256": sha256_bytes(prompt),
            "text": prompt.decode("utf-8"),
        },
        "tasks": question["tasks"],
        "matrix_contract": validated["matrix_contract"],
        "reachable": {
            "paths": validated["reachable"],
            "count": len(validated["reachable"]),
            "paths_sha256": sha256_value(validated["reachable"]),
            "inventory_sha256": sha256_file(reachable_path),
        },
        "verification": verification,
        "origin": {
            "source_fingerprint": validated["dispatch"]["source"]["pre_tree_fingerprint"],
            "audit_input_fingerprint": audit_input_fingerprint(
                validated["source_digests"]
            ),
            "evidence_root": str(evidence_root),
            "dispatch": {
                "path": "_dispatch.json",
                "sha256": validated["dispatch_sha256"],
            },
            "common_prompt": {
                "path": "_common.txt",
                "sha256": sha256_bytes(prompt),
            },
            "task_artifacts": task_artifacts,
            "task_artifacts_sha256": sha256_value(task_artifacts),
        },
    }
    anchor["anchor_id"] = sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
    atomic_json_new(output, anchor, validate_anchor)
    return anchor


def validate_anchor(path: Path | str) -> dict[str, Any]:
    path = require_real_file(path, "anchor")
    anchor = require_object(read_json(path), "anchor")
    require_exact_keys(
        anchor,
        {
            "schema_version",
            "anchor_id",
            "question_fingerprint",
            "frozen_prompt",
            "tasks",
            "matrix_contract",
            "reachable",
            "verification",
            "origin",
        },
        "anchor",
    )
    if anchor["schema_version"] != ANCHOR_VERSION:
        raise ContractError("unsupported anchor schema")
    expected_id = sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
    if anchor["anchor_id"] != expected_id:
        raise ContractError("anchor_id does not match the frozen anchor")
    prompt = require_object(anchor["frozen_prompt"], "anchor.frozen_prompt")
    require_exact_keys(prompt, {"sha256", "text"}, "anchor.frozen_prompt")
    if not isinstance(prompt["text"], str) or not prompt["text"].strip() or sha256_bytes(prompt["text"].encode()) != prompt["sha256"]:
        raise ContractError("anchor frozen prompt digest is invalid")
    tasks = anchor["tasks"]
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("anchor has no tasks")
    ids = set()
    normalized = []
    sweep_paths: list[str] = []
    for index, task in enumerate(tasks):
        task = require_object(task, f"anchor.tasks[{index}]")
        require_exact_keys(
            task,
            {
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
                "assigned_paths",
            },
            f"anchor.tasks[{index}]",
        )
        task_id = require_nonempty_string(task["id"], f"anchor.tasks[{index}].id")
        if task_id in ids:
            raise ContractError("anchor task ids must be unique")
        ids.add(task_id)
        if task.get("kind") not in {"sweep", "self_review"}:
            raise ContractError(f"anchor task {task_id} has invalid kind")
        safe_relative(task.get("brief_path"), f"anchor task {task_id} brief_path")
        if not is_sha256(task.get("brief_sha256")):
            raise ContractError(f"anchor task {task_id} has invalid brief digest")
        if task["kind"] == "self_review":
            if not isinstance(task.get("pinned_ref"), str) or len(task["pinned_ref"]) != 40 or any(
                character not in "0123456789abcdef" for character in task["pinned_ref"]
            ):
                raise ContractError(f"anchor self-review task {task_id} has invalid pinned_ref")
        elif task.get("pinned_ref") is not None:
            raise ContractError(f"anchor sweep task {task_id} must not carry pinned_ref")
        paths = task["assigned_paths"]
        if not isinstance(paths, list) or not paths or len(paths) > MAX_TASK_FILES:
            raise ContractError(f"anchor task {task_id} violates the 1..{MAX_TASK_FILES} file bound")
        if len(paths) != len(set(paths)):
            raise ContractError(f"anchor task {task_id} repeats assigned paths")
        for value in paths:
            safe_relative(value, f"anchor task {task_id} assigned path")
        if task["kind"] == "sweep":
            sweep_paths.extend(paths)
        normalized.append(task)
    reachable = require_object(anchor["reachable"], "anchor.reachable")
    require_exact_keys(
        reachable,
        {"paths", "count", "paths_sha256", "inventory_sha256"},
        "anchor.reachable",
    )
    reachable_paths = reachable.get("paths")
    if (
        not isinstance(reachable_paths, list)
        or not reachable_paths
        or reachable_paths != sorted(reachable_paths)
        or len(reachable_paths) != len(set(reachable_paths))
        or reachable.get("count") != len(reachable_paths)
        or reachable.get("paths_sha256") != sha256_value(reachable_paths)
        or not is_sha256(reachable.get("inventory_sha256"))
    ):
        raise ContractError("anchor reachable partition binding is invalid")
    if not set(reachable_paths).issubset(sweep_paths):
        raise ContractError("anchor sweep tasks omit reachable source paths")
    origin = require_object(anchor["origin"], "anchor.origin")
    require_exact_keys(
        origin,
        {
            "source_fingerprint",
            "audit_input_fingerprint",
            "evidence_root",
            "dispatch",
            "common_prompt",
            "task_artifacts",
            "task_artifacts_sha256",
        },
        "anchor.origin",
    )
    if any(
        not is_sha256(origin.get(key))
        for key in ("source_fingerprint", "audit_input_fingerprint")
    ):
        raise ContractError("anchor origin binding is invalid")
    matrix_contract = _validate_matrix_contract(
        anchor["matrix_contract"], normalized, reachable=reachable_paths
    )
    expected_question = sha256_value(
        _question_contract(prompt["sha256"], normalized, matrix_contract)
    )
    if anchor["question_fingerprint"] != expected_question:
        raise ContractError("anchor question_fingerprint is invalid")
    validate_verification_plan(anchor["verification"])

    evidence_root = Path(
        require_nonempty_string(origin["evidence_root"], "anchor origin evidence_root")
    )
    if not evidence_root.is_absolute():
        raise ContractError("anchor origin evidence_root is not a durable absolute directory")
    evidence_root = require_real_directory(evidence_root, "anchor origin evidence_root")
    intended_evidence: dict[str, str] = {}
    dispatch_binding = bound_file(
        evidence_root, origin["dispatch"], "anchor origin dispatch", require_nonempty=True
    )
    _add_intended_binding(intended_evidence, dispatch_binding, "anchor origin dispatch")
    common_binding = bound_file(
        evidence_root,
        origin["common_prompt"],
        "anchor origin common prompt",
        require_nonempty=True,
    )
    _add_intended_binding(
        intended_evidence, common_binding, "anchor origin common prompt"
    )
    if common_binding["sha256"] != prompt["sha256"]:
        raise ContractError("anchor durable common prompt differs from frozen prompt")
    frozen_dispatch = require_object(
        read_json(evidence_root / dispatch_binding["path"]), "anchor origin dispatch"
    )
    if (
        frozen_dispatch.get("outcome") != "COMPLETE"
        or frozen_dispatch.get("complete") is not True
        or frozen_dispatch.get("mode") != "fresh_sweep"
        or frozen_dispatch.get("bounded_partition") is not True
    ):
        raise ContractError("anchor origin dispatch is not a complete fresh sweep")
    frozen_qualification = require_object(
        frozen_dispatch.get("qualification"),
        "anchor origin dispatch.qualification",
    )
    if (
        frozen_qualification.get("eligible") is not False
        or frozen_qualification.get("anchor_eligible") is not True
        or frozen_qualification.get("anchor_preconditions_met") is not True
        or frozen_qualification.get("anchor_reasons") != []
        or frozen_qualification.get("clean_source") is not True
        or frozen_qualification.get("active_writers_declared") != 0
        or frozen_qualification.get("recovery") is not False
    ):
        raise ContractError("anchor origin fresh dispatch was not anchor-ready and repeat-ineligible")
    frozen_source = require_object(
        frozen_dispatch.get("source"), "anchor origin dispatch.source"
    )
    frozen_manifest = frozen_source.get("manifest")
    if not isinstance(frozen_manifest, list):
        raise ContractError("anchor origin dispatch source manifest is missing")
    frozen_digests: dict[str, str] = {}
    for index, raw_item in enumerate(frozen_manifest):
        item = require_object(raw_item, f"anchor origin source manifest[{index}]")
        require_exact_keys(
            item, {"path", "sha256"}, f"anchor origin source manifest[{index}]"
        )
        relative = safe_relative(
            item["path"], f"anchor origin source manifest[{index}].path"
        )
        if relative in frozen_digests or not is_sha256(item["sha256"]):
            raise ContractError("anchor origin source manifest is duplicate/invalid")
        frozen_digests[relative] = item["sha256"]
    if (
        len(frozen_digests) != len(frozen_manifest)
        or frozen_source.get("moved") is not False
        or frozen_source.get("pre_tree_fingerprint") != origin["source_fingerprint"]
        or frozen_source.get("post_tree_fingerprint") != origin["source_fingerprint"]
        or audit_input_fingerprint(frozen_digests) != origin["audit_input_fingerprint"]
        or frozen_dispatch.get("matrix_contract") != matrix_contract
    ):
        raise ContractError("anchor origin dispatch source/matrix binding is stale")
    frozen_tasks = frozen_dispatch.get("tasks")
    if not isinstance(frozen_tasks, list) or len(frozen_tasks) != len(normalized):
        raise ContractError("anchor origin dispatch task inventory is incomplete")
    actual_question_tasks = []
    for index, task in enumerate(frozen_tasks):
        task = require_object(task, f"anchor origin dispatch tasks[{index}]")
        if task.get("status") != "completed" or task.get("artifact_valid") is not True:
            raise ContractError("anchor origin dispatch contains a non-terminal task")
        actual_question_tasks.append(
            {
                "id": task.get("id"),
                "angle_id": task.get("angle_id"),
                "shard": task.get("shard"),
                "angle_scope_sha256": task.get("angle_scope_sha256"),
                "kind": task.get("kind"),
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": sorted(
                    _task_assigned_paths(task, f"anchor origin task {task.get('id')}")
                ),
            }
        )
    if actual_question_tasks != normalized:
        raise ContractError("anchor origin dispatch task question changed")
    task_artifacts = origin["task_artifacts"]
    if (
        not isinstance(task_artifacts, list)
        or len(task_artifacts) != len(frozen_tasks)
        or origin["task_artifacts_sha256"] != sha256_value(task_artifacts)
    ):
        raise ContractError("anchor durable task artifact inventory is incomplete")
    for index, (declared, frozen_task) in enumerate(zip(task_artifacts, frozen_tasks)):
        declared = require_object(declared, f"anchor origin task_artifacts[{index}]")
        require_exact_keys(
            declared, {"task_id", "file"}, f"anchor origin task_artifacts[{index}]"
        )
        if declared["task_id"] != frozen_task.get("id"):
            raise ContractError("anchor durable task artifact order/identity changed")
        binding = bound_file(
            evidence_root,
            declared["file"],
            f"anchor durable task artifact {declared['task_id']}",
            require_nonempty=True,
        )
        _add_intended_binding(
            intended_evidence,
            binding,
            f"anchor durable task artifact {declared['task_id']}",
        )
        if binding["sha256"] != frozen_task.get("artifact_sha256"):
            raise ContractError("anchor durable task artifact differs from its dispatch")
        result = require_object(
            read_json(evidence_root / binding["path"]),
            f"anchor durable task result {declared['task_id']}",
        )
        if (
            result.get("angle") != declared["task_id"]
            or result.get("findings") != []
        ):
            raise ContractError("anchor durable task result is not an exact zero receipt")
        _validate_task_coverage(
            result,
            actual_question_tasks[index]["assigned_paths"],
            f"anchor durable task result {declared['task_id']}",
        )
    _validate_exact_evidence_tree(
        evidence_root, intended_evidence, "anchor origin evidence root"
    )
    return anchor


def compare_repeat(dispatch_path: Path | str, anchor_path: Path | str) -> dict[str, Any]:
    dispatch_path = require_real_file(dispatch_path, "repeat dispatch")
    anchor_path = require_real_file(anchor_path, "repeat anchor")
    dispatch = require_object(read_json(dispatch_path), "dispatch")
    anchor = validate_anchor(anchor_path)
    if dispatch.get("outcome") != "COMPLETE" or dispatch.get("complete") is not True:
        raise ContractError("repeat dispatch is not COMPLETE")
    if dispatch.get("mode") != "repeat_sweep":
        raise ContractError("only repeat_sweep dispatches can match an anchor")
    if (
        dispatch.get("anchor_id") != anchor["anchor_id"]
        or dispatch.get("question_fingerprint") != anchor["question_fingerprint"]
    ):
        raise ContractError("repeat dispatch is not bound to the frozen anchor identity")
    common_path = require_real_file(
        dispatch_path.parent / "_common.txt", "repeat common prompt"
    )
    if sha256_file(common_path) != anchor["frozen_prompt"]["sha256"]:
        raise ContractError("repeat common prompt is not the frozen anchor prompt")
    source = require_object(dispatch.get("source"), "repeat dispatch.source")
    manifest = source.get("manifest")
    if not isinstance(manifest, list):
        raise ContractError("repeat dispatch source manifest is missing")
    source_digests: dict[str, str] = {}
    for position, item in enumerate(manifest):
        item = require_object(item, f"repeat source manifest {position}")
        require_exact_keys(item, {"path", "sha256"}, f"repeat source manifest {position}")
        path = safe_relative(item["path"], f"repeat source manifest {position}.path")
        if path in source_digests or not is_sha256(item["sha256"]):
            raise ContractError("repeat source manifest contains a duplicate/invalid binding")
        source_digests[path] = item["sha256"]
    if audit_input_fingerprint(source_digests) != anchor["origin"]["audit_input_fingerprint"]:
        raise ContractError("repeat source differs from the frozen audit inputs")
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list):
        raise ContractError("repeat dispatch tasks are missing")
    actual = []
    for position, task in enumerate(tasks):
        task = require_object(task, f"repeat task {position}")
        paths = _task_assigned_paths(task, f"repeat task {task.get('id')}")
        actual.append(
            {
                "id": task.get("id"),
                "angle_id": task.get("angle_id"),
                "shard": task.get("shard"),
                "angle_scope_sha256": task.get("angle_scope_sha256"),
                "kind": task.get("kind"),
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": sorted(paths),
            }
        )
    dispatch_contract = dispatch.get("matrix_contract")
    if dispatch_contract != anchor["matrix_contract"]:
        raise ContractError("repeat matrix contract differs from the frozen anchor")
    _validate_matrix_contract(
        dispatch_contract,
        actual,
        source_paths=source_digests,
        reachable=anchor["reachable"]["paths"],
    )
    question = sha256_value(
        _question_contract(
            anchor["frozen_prompt"]["sha256"], actual, dispatch_contract
        )
    )
    if question != anchor["question_fingerprint"] or actual != anchor["tasks"]:
        raise ContractError("repeat task/question matrix differs from the frozen anchor")
    return {
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": question,
        "matrix_fingerprint": dispatch.get("matrix_fingerprint"),
    }


def _validate_v2_reconciliation(
    path: Path | str,
    root: Path | str | None = None,
    *,
    source_override: dict[str, Any] | None = None,
) -> dict[str, Any]:
    path = require_real_file(path, "R122 reconciliation")
    receipt = require_object(read_json(path), "R122 reconciliation")
    require_exact_keys(
        receipt,
        {
            "schema_version",
            "round",
            "complete",
            "expected_lanes",
            "completed_lanes",
            "expected_supplemental_candidate_sets",
            "completed_supplemental_candidate_sets",
            "total_items",
            "lane_items",
            "supplemental_items",
            "dispositions",
            "production_owner_actions",
            "source",
            "inputs_dir",
            "receipts_dir",
            "supplemental_input",
            "supplemental_receipt",
            "supplemental_input_sha256",
            "supplemental_receipt_sha256",
            "inputs_fingerprint",
            "receipts_fingerprint",
            "lanes",
            "supplemental_candidate_sets",
        },
        "R122 reconciliation",
    )
    dispositions = require_object(receipt["dispositions"], "R122 dispositions")
    require_exact_keys(
        dispositions,
        {"FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION"},
        "R122 dispositions",
    )
    counters = (
        receipt["expected_lanes"],
        receipt["completed_lanes"],
        receipt["expected_supplemental_candidate_sets"],
        receipt["completed_supplemental_candidate_sets"],
        receipt["total_items"],
        receipt["lane_items"],
        receipt["supplemental_items"],
        *dispositions.values(),
    )
    if any(isinstance(count, bool) or not isinstance(count, int) for count in counters):
        raise ContractError("R122 reconciliation counters must be integers")
    if (
        receipt["schema_version"] != LANE_REDUCER_VERSION
        or receipt["round"] != 122
        or receipt["complete"] is not True
        or receipt["expected_lanes"] != 51
        or receipt["completed_lanes"] != 51
        or receipt["expected_supplemental_candidate_sets"] != 1
        or receipt["completed_supplemental_candidate_sets"] != 1
        or receipt["lane_items"] < 51
        or receipt["supplemental_items"] != R122_FLEET_CANDIDATES
        or receipt["total_items"]
        != receipt["lane_items"] + receipt["supplemental_items"]
        or any(count < 0 for count in dispositions.values())
        or sum(dispositions.values()) != receipt["total_items"]
        or dispositions["OWNER_ACTION"] != 0
    ):
        raise ContractError(
            "R122 reconciliation is not a derived, resolved 51-lane plus 66-fleet receipt"
        )
    lanes = receipt["lanes"]
    if (
        not isinstance(lanes, list)
        or any(not isinstance(lane, dict) for lane in lanes)
        or [lane.get("lane_id") for lane in lanes] != list(LANE_IDS)
    ):
        raise ContractError("R122 reconciliation lane inventory is not exact")
    supplemental_sets = receipt["supplemental_candidate_sets"]
    if (
        not isinstance(supplemental_sets, list)
        or len(supplemental_sets) != 1
        or not isinstance(supplemental_sets[0], dict)
        or supplemental_sets[0].get("candidate_set_id") != "FLEET"
        or supplemental_sets[0].get("lane_id") != "FLEET"
        or supplemental_sets[0].get("item_count") != R122_FLEET_CANDIDATES
    ):
        raise ContractError("R122 reconciliation supplemental candidate inventory is not exact")
    source_binding = require_object(receipt["source"], "R122 reconciliation source")
    require_exact_keys(source_binding, {"head", "fingerprint"}, "R122 reconciliation source")
    if not is_git_oid(source_binding["head"]) or not is_sha256(source_binding["fingerprint"]):
        raise ContractError("R122 reconciliation source binding is invalid")
    if not isinstance(receipt["production_owner_actions"], list):
        raise ContractError("R122 production_owner_actions must be an array")
    if root is not None:
        root = Path(root).resolve()
        snapshot = source_override or lane_source_snapshot(root)
        if receipt.get("source", {}).get("fingerprint") != snapshot.get("fingerprint"):
            raise ContractError("R122 reconciliation is stale for the current clean source")
        inputs_dir = require_real_directory(
            require_nonempty_string(receipt.get("inputs_dir"), "R122 inputs_dir"),
            "R122 inputs directory",
        )
        receipts_dir = require_real_directory(
            require_nonempty_string(receipt.get("receipts_dir"), "R122 receipts_dir"),
            "R122 receipts directory",
        )
        derived = []
        for lane_id in LANE_IDS:
            derived.append(
                validate_lane_receipt(
                    inputs_dir / f"lane_{lane_id}.json",
                    receipts_dir / f"lane_{lane_id}.receipt.json",
                    root,
                    expected_round=122,
                    expected_source=snapshot,
                )
            )
        if derived != lanes:
            raise ContractError("R122 reconciliation no longer matches its lane receipts")
        supplemental_input = Path(
            require_nonempty_string(
                receipt["supplemental_input"], "R122 supplemental_input"
            )
        )
        supplemental_receipt = Path(
            require_nonempty_string(
                receipt["supplemental_receipt"], "R122 supplemental_receipt"
            )
        )
        fleet = validate_fleet_receipt(
            supplemental_input,
            supplemental_receipt,
            root,
            expected_round=122,
            expected_source=snapshot,
        )
        if [fleet] != supplemental_sets:
            raise ContractError(
                "R122 reconciliation no longer matches its supplemental fleet receipt"
            )
        all_sources = [*derived, fleet]
        expected_dispositions = {
            status: sum(source["dispositions"][status] for source in all_sources)
            for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
        }
        expected_production_actions = [
            {"lane_id": source["lane_id"], **action}
            for source in all_sources
            for action in source["owner_actions"]
            if action["disposition"] == "FIXED_NOT_LIVE"
        ]
        if (
            receipt["lane_items"] != sum(lane["item_count"] for lane in derived)
            or receipt["supplemental_items"] != fleet["item_count"]
            or receipt["dispositions"] != expected_dispositions
            or receipt["production_owner_actions"] != expected_production_actions
        ):
            raise ContractError("R122 reconciliation derived totals are stale")
        if (
            receipt["supplemental_input_sha256"] != sha256_file(supplemental_input)
            or receipt["supplemental_input_sha256"] != fleet["input_sha256"]
        ):
            raise ContractError("R122 supplemental input digest is stale")
        if (
            receipt["supplemental_receipt_sha256"] != sha256_file(supplemental_receipt)
            or receipt["supplemental_receipt_sha256"] != fleet["receipt_sha256"]
        ):
            raise ContractError("R122 supplemental receipt digest is stale")
        if receipt.get("inputs_fingerprint") != sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["input_sha256"]}
                    for lane in derived
                ],
                {"lane_id": "FLEET", "sha256": fleet["input_sha256"]},
            ]
        ):
            raise ContractError("R122 input fingerprint is stale")
        if receipt.get("receipts_fingerprint") != sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["receipt_sha256"]}
                    for lane in derived
                ],
                {"lane_id": "FLEET", "sha256": fleet["receipt_sha256"]},
            ]
        ):
            raise ContractError("R122 receipt fingerprint is stale")
    return receipt


def _r122_receipt_sources(receipt: dict[str, Any]) -> list[dict[str, Any]]:
    receipts_dir = require_real_directory(Path(
        require_nonempty_string(receipt.get("receipts_dir"), "R122 receipts_dir")
    ), "R122 receipts directory")
    rows: list[dict[str, Any]] = []
    for lane_id in LANE_IDS:
        path = require_real_file(
            receipts_dir / f"lane_{lane_id}.receipt.json", f"R122 receipt {lane_id}"
        )
        lane = require_object(read_json(path), f"R122 receipt source {lane_id}")
        rows.append(
            {
                "lane_id": lane_id,
                "receipt_sha256": sha256_file(path),
                "source": lane.get("source"),
            }
        )
    fleet_path = require_real_file(Path(
        require_nonempty_string(
            receipt.get("supplemental_receipt"), "R122 supplemental_receipt"
        )
    ), "R122 supplemental receipt")
    fleet = require_object(read_json(fleet_path), "R122 fleet receipt source")
    rows.append(
        {
            "lane_id": "FLEET",
            "receipt_sha256": sha256_file(fleet_path),
            "source": fleet.get("source"),
        }
    )
    return rows


def _origin_correction_payload(
    reconciliation_path: Path, root: Path
) -> dict[str, Any]:
    receipt = _validate_v2_reconciliation(reconciliation_path)
    declared = require_object(receipt["source"], "R122 declared source")
    derived = lane_source_at_commit(root, declared["head"])
    if declared["fingerprint"] == derived["fingerprint"]:
        raise ContractError("R122 origin correction is unnecessary; source identity is consistent")
    sources = _r122_receipt_sources(receipt)
    if len(sources) != 52 or any(row.get("source") != declared for row in sources):
        raise ContractError(
            "R122 origin anomaly is not uniform across all 51 lanes and the fleet receipt"
        )
    return {
        "schema_version": ORIGIN_CORRECTION_VERSION,
        "kind": ORIGIN_CORRECTION_KIND,
        "correction_id": None,
        "reconciliation": {
            "path": str(reconciliation_path.resolve()),
            "sha256": sha256_file(reconciliation_path),
        },
        "declared_source": dict(declared),
        "derived_source": {
            "head": derived["head"],
            "fingerprint": derived["fingerprint"],
            "manifest_count": len(derived["manifest"]),
            "manifest_sha256": sha256_value(derived["manifest"]),
        },
        "receipt_sources": {
            "count": len(sources),
            "items_sha256": sha256_value(sources),
        },
        "rationale": (
            "The immutable receipts uniformly declare one source fingerprint, while "
            "the exact declared Git commit deterministically derives a different "
            "manifest fingerprint; changed-file bytes remain revalidated at that commit."
        ),
    }


def create_origin_correction(
    reconciliation_path: Path | str, root: Path | str, output: Path | str
) -> dict[str, Any]:
    reconciliation_path = require_real_file(
        reconciliation_path, "R122 reconciliation"
    )
    output = immutable_destination(output)
    if output.exists():
        raise ContractError("origin correction output must be new")
    correction = _origin_correction_payload(reconciliation_path, Path(root).resolve())
    correction["correction_id"] = sha256_value(
        {key: value for key, value in correction.items() if key != "correction_id"}
    )
    atomic_json_new(
        output,
        correction,
        lambda staged: validate_origin_correction(staged, reconciliation_path, root),
    )
    return correction


def validate_origin_correction(
    correction_path: Path | str,
    reconciliation_path: Path | str,
    root: Path | str,
) -> dict[str, Any]:
    correction_path = require_real_file(correction_path, "R122 origin correction")
    reconciliation_path = require_real_file(
        reconciliation_path, "R122 reconciliation"
    )
    value = require_object(read_json(correction_path), "R122 origin correction")
    require_exact_keys(
        value,
        {
            "schema_version",
            "kind",
            "correction_id",
            "reconciliation",
            "declared_source",
            "derived_source",
            "receipt_sources",
            "rationale",
        },
        "R122 origin correction",
    )
    if (
        value["schema_version"] != ORIGIN_CORRECTION_VERSION
        or value["kind"] != ORIGIN_CORRECTION_KIND
        or value["correction_id"]
        != sha256_value({key: item for key, item in value.items() if key != "correction_id"})
    ):
        raise ContractError("R122 origin correction identity is stale")
    expected = _origin_correction_payload(reconciliation_path, Path(root).resolve())
    expected["correction_id"] = value["correction_id"]
    if value != expected:
        raise ContractError("R122 origin correction does not match immutable receipts/Git")
    return value


def _validate_v2_at_historical_origin(
    reconciliation_path: Path | str,
    root: Path | str,
    origin_correction_path: Path | str | None = None,
) -> dict[str, Any]:
    """Revalidate immutable v2 evidence in a guaranteed-clean origin worktree."""
    root = Path(root).resolve()
    receipt = _validate_v2_reconciliation(reconciliation_path)
    origin = _resolve_exact_commit(
        root, receipt.get("source", {}).get("head"), "R122 reconciliation origin"
    )
    source_override: dict[str, Any] | None = None
    if origin_correction_path is not None:
        correction = validate_origin_correction(
            origin_correction_path, reconciliation_path, root
        )
        derived = lane_source_at_commit(root, origin)
        source_override = {
            "head": origin,
            "fingerprint": correction["declared_source"]["fingerprint"],
            "manifest": derived["manifest"],
        }
    temporary_parent = Path(tempfile.mkdtemp(prefix="masterpiece-r122-origin-"))
    checkout = temporary_parent / "repo"
    added = False
    validated: dict[str, Any] | None = None
    primary_error: Exception | None = None
    try:
        result = subprocess.run(
            ["git", "worktree", "add", "--detach", str(checkout), origin],
            cwd=root,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if result.returncode != 0:
            raise ContractError(
                "cannot create historical reconciliation worktree: "
                + result.stderr.decode(errors="replace").strip()
            )
        added = True
        validated = _validate_v2_reconciliation(
            reconciliation_path, checkout, source_override=source_override
        )
    except Exception as error:
        primary_error = error
    cleanup_errors = _checked_historical_worktree_cleanup(
        root,
        checkout,
        temporary_parent,
        added=added,
        label="historical reconciliation",
    )
    if cleanup_errors:
        cleanup_detail = "; ".join(cleanup_errors)
        if primary_error is not None:
            raise ContractError(
                f"{primary_error}; historical reconciliation cleanup also failed: "
                f"{cleanup_detail}"
            ) from primary_error
        raise ContractError(
            f"historical reconciliation cleanup failed: {cleanup_detail}"
        )
    if primary_error is not None:
        raise primary_error
    if validated is None:
        raise ContractError("historical reconciliation replay produced no result")
    return validated


def _absolute_file_binding(value: Any, label: str) -> tuple[Path, dict[str, str]]:
    value = require_object(value, label)
    require_exact_keys(value, {"path", "sha256"}, label)
    file_path = Path(require_nonempty_string(value["path"], f"{label}.path"))
    if not file_path.is_absolute():
        raise ContractError(f"{label}.path must be an existing absolute file")
    file_path = require_real_file(file_path, f"{label}.path")
    if not is_sha256(value["sha256"]) or sha256_file(file_path) != value["sha256"]:
        raise ContractError(f"{label} digest is stale")
    return file_path, {"path": str(file_path), "sha256": value["sha256"]}


def _candidate_inventory_payload(
    r123_path: Path, clause_recovery_path: Path
) -> dict[str, Any]:
    sources = [
        {
            "id": "r123-candidate-index",
            "kind": "r123_candidate_index_v1",
            "file": {"path": str(r123_path), "sha256": sha256_file(r123_path)},
        },
        {
            "id": "r124-clause-recovery",
            "kind": "clause_workflow_recovery_v1",
            "file": {
                "path": str(clause_recovery_path),
                "sha256": sha256_file(clause_recovery_path),
            },
        },
    ]
    r123 = require_object(read_json(r123_path), "R123 candidate index")
    raw_r123 = r123.get("candidates")
    if r123.get("schema_version") != 1 or not isinstance(raw_r123, list) or not raw_r123:
        raise ContractError("R123 candidate index schema/inventory is incomplete")
    recovery = require_object(read_json(clause_recovery_path), "R124 clause recovery")
    clauses = recovery.get("clauses")
    if recovery.get("schema_version") != 1 or not isinstance(clauses, list) or not clauses:
        raise ContractError("R124 clause recovery schema/inventory is incomplete")

    derived: list[tuple[str, str, dict[str, Any]]] = []
    for index, raw in enumerate(raw_r123):
        item = require_object(raw, f"R123 candidates[{index}]")
        source_id = require_nonempty_string(
            item.get("candidate_id"), f"R123 candidates[{index}].candidate_id"
        )
        finding = require_object(item.get("finding"), f"R123 candidates[{index}].finding")
        if not finding:
            raise ContractError(f"R123 candidate {source_id} has an empty finding")
        derived.append(("r123-candidate-index", source_id, finding))
    for clause_index, raw_clause in enumerate(clauses):
        clause = require_object(raw_clause, f"R124 clauses[{clause_index}]")
        clause_id = require_nonempty_string(
            clause.get("clause"), f"R124 clauses[{clause_index}].clause"
        )
        sweep = require_object(clause.get("sweep"), f"R124 clause {clause_id}.sweep")
        candidates = sweep.get("candidates")
        if not isinstance(candidates, list):
            raise ContractError(f"R124 clause {clause_id} candidate inventory is missing")
        for candidate_index, raw in enumerate(candidates):
            item = require_object(raw, f"R124 {clause_id} candidates[{candidate_index}]")
            source_id = require_nonempty_string(
                item.get("candidate_id"),
                f"R124 {clause_id} candidates[{candidate_index}].candidate_id",
            )
            finding = {
                "clause": clause_id,
                **{
                    key: item[key]
                    for key in ("file", "line", "severity", "mechanism", "trigger")
                    if key in item
                },
            }
            if len(finding) != 6:
                raise ContractError(
                    f"R124 candidate {source_id} lacks its complete terminal finding"
                )
            derived.append(("r124-clause-recovery", source_id, finding))

    counters = {"r123-candidate-index": 0, "r124-clause-recovery": 0}
    candidates: list[dict[str, Any]] = []
    for source_name, source_candidate_id, finding in derived:
        counters[source_name] += 1
        digest = sha256_value(finding)
        prefix = "r123" if source_name.startswith("r123") else "r124"
        candidates.append(
            {
                "id": f"{prefix}-{counters[source_name]:06d}-{digest[:12]}",
                "source_id": source_name,
                "source_candidate_id": source_candidate_id,
                "finding": finding,
                "finding_sha256": digest,
            }
        )
    if not candidates:
        raise ContractError("takeover candidate inventory is empty")
    payload = {
        "schema_version": CANDIDATE_INVENTORY_VERSION,
        "kind": CANDIDATE_INVENTORY_KIND,
        "complete": True,
        "inventory_id": None,
        "sources": sources,
        "candidates": candidates,
        "candidates_sha256": sha256_value(candidates),
    }
    return payload


def create_candidate_inventory(
    r123_path: Path | str,
    clause_recovery_path: Path | str,
    output: Path | str,
) -> dict[str, Any]:
    r123_path = require_real_file(r123_path, "R123 candidate index")
    clause_recovery_path = require_real_file(
        clause_recovery_path, "R124 clause recovery"
    )
    output = immutable_destination(output)
    if output.exists():
        raise ContractError("candidate inventory output must be new")
    inventory = _candidate_inventory_payload(r123_path, clause_recovery_path)
    inventory["inventory_id"] = sha256_value(
        {key: value for key, value in inventory.items() if key != "inventory_id"}
    )
    atomic_json_new(output, inventory, validate_candidate_inventory)
    return inventory


def validate_candidate_inventory(path: Path | str) -> dict[str, Any]:
    path = require_real_file(path, "takeover candidate inventory")
    value = require_object(read_json(path), "takeover candidate inventory")
    require_exact_keys(
        value,
        {
            "schema_version",
            "kind",
            "complete",
            "inventory_id",
            "sources",
            "candidates",
            "candidates_sha256",
        },
        "takeover candidate inventory",
    )
    sources = value.get("sources")
    if not isinstance(sources, list) or len(sources) != 2:
        raise ContractError("takeover candidate sources must be the exact R123/R124 pair")
    expected_source_headers = [
        ("r123-candidate-index", "r123_candidate_index_v1"),
        ("r124-clause-recovery", "clause_workflow_recovery_v1"),
    ]
    source_paths: list[Path] = []
    for index, (source, expected) in enumerate(zip(sources, expected_source_headers)):
        source = require_object(source, f"candidate sources[{index}]")
        require_exact_keys(source, {"id", "kind", "file"}, f"candidate sources[{index}]")
        if (source.get("id"), source.get("kind")) != expected:
            raise ContractError("takeover candidate source identity/order changed")
        source_path, _ = _absolute_file_binding(
            source.get("file"), f"candidate sources[{index}].file"
        )
        source_paths.append(source_path)
    expected = _candidate_inventory_payload(*source_paths)
    expected["inventory_id"] = value.get("inventory_id")
    if (
        value.get("schema_version") != CANDIDATE_INVENTORY_VERSION
        or value.get("kind") != CANDIDATE_INVENTORY_KIND
        or value.get("complete") is not True
        or value.get("candidates_sha256") != sha256_value(value.get("candidates"))
        or value.get("inventory_id")
        != sha256_value({key: item for key, item in value.items() if key != "inventory_id"})
        or value != expected
    ):
        raise ContractError("takeover candidate inventory is omitted, reordered, or stale")
    return value


def validate_transition_finding_inventory(
    value: Any, changed_paths: set[str]
) -> dict[str, Any]:
    value = require_object(value, "transition finding inventory")
    require_exact_keys(
        value,
        {
            "schema_version",
            "complete",
            "candidate_inventory",
            "candidates",
            "dispositions",
            "candidates_sha256",
            "dispositions_sha256",
        },
        "transition finding inventory",
    )
    inventory_path, inventory_binding = _absolute_file_binding(
        value["candidate_inventory"], "transition candidate inventory"
    )
    inventory = validate_candidate_inventory(inventory_path)
    if value["candidate_inventory"] != inventory_binding:
        raise ContractError("transition candidate inventory binding is not canonical")
    candidates = value["candidates"]
    dispositions = value["dispositions"]
    if (
        value["schema_version"] != TRANSITION_FINDINGS_VERSION
        or value["complete"] is not True
        or not isinstance(candidates, list)
        or not candidates
        or candidates != inventory["candidates"]
        or not isinstance(dispositions, list)
        or value["candidates_sha256"] != sha256_value(candidates)
        or value["dispositions_sha256"] != sha256_value(dispositions)
    ):
        raise ContractError("transition finding inventory is incomplete or stale")
    candidate_by_id: dict[str, dict[str, Any]] = {}
    candidate_hashes: set[str] = set()
    for index, raw in enumerate(candidates):
        candidate = require_object(raw, f"transition candidates[{index}]")
        require_exact_keys(
            candidate,
            {"id", "source_id", "source_candidate_id", "finding", "finding_sha256"},
            f"transition candidates[{index}]",
        )
        candidate_id = safe_identifier(candidate["id"], f"transition candidates[{index}].id")
        finding = require_object(candidate["finding"], f"transition candidates[{index}].finding")
        if not finding or candidate["finding_sha256"] != sha256_value(finding):
            raise ContractError(f"transition candidate {candidate_id} is not content-addressed")
        require_nonempty_string(
            candidate["source_id"], f"transition candidate {candidate_id}.source_id"
        )
        require_nonempty_string(
            candidate["source_candidate_id"],
            f"transition candidate {candidate_id}.source_candidate_id",
        )
        if candidate_id in candidate_by_id:
            raise ContractError("transition finding inventory duplicates a candidate")
        candidate_by_id[candidate_id] = candidate
        candidate_hashes.add(candidate["finding_sha256"])

    disposition_by_id: dict[str, dict[str, Any]] = {}
    fixed_paths: set[str] = set()
    for index, raw in enumerate(dispositions):
        disposition = require_object(raw, f"transition dispositions[{index}]")
        require_exact_keys(
            disposition,
            {
                "candidate_id",
                "finding_sha256",
                "spec_clause",
                "disposition",
                "rationale",
                "changed_paths",
                "owner_actions",
            },
            f"transition dispositions[{index}]",
        )
        candidate_id = safe_identifier(
            disposition["candidate_id"], f"transition dispositions[{index}].candidate_id"
        )
        candidate = candidate_by_id.get(candidate_id)
        if candidate is None or disposition["finding_sha256"] != candidate["finding_sha256"]:
            raise ContractError(f"transition disposition {candidate_id} is unbound")
        if candidate_id in disposition_by_id:
            raise ContractError(f"transition disposition {candidate_id} is duplicated")
        clause = require_nonempty_string(
            disposition["spec_clause"], f"transition disposition {candidate_id}.spec_clause"
        )
        if not re.fullmatch(r"INV-[A-Z]+-\d{3}", clause):
            raise ContractError(f"transition disposition {candidate_id} has no resolved spec clause")
        require_nonempty_string(
            disposition["rationale"], f"transition disposition {candidate_id}.rationale"
        )
        owner_actions = disposition["owner_actions"]
        if (
            not isinstance(owner_actions, list)
            or any(
                not isinstance(action, str) or not action.strip()
                for action in owner_actions
            )
            or len(owner_actions) != len(set(owner_actions))
        ):
            raise ContractError(
                f"transition disposition {candidate_id}.owner_actions is invalid"
            )
        paths = disposition["changed_paths"]
        if not isinstance(paths, list) or len(paths) != len(set(paths)):
            raise ContractError(f"transition disposition {candidate_id}.changed_paths is invalid")
        normalized_paths = {
            safe_relative(path, f"transition disposition {candidate_id}.changed_paths")
            for path in paths
        }
        if not normalized_paths.issubset(changed_paths):
            raise ContractError(f"transition disposition {candidate_id} cites an unchanged path")
        status = disposition["disposition"]
        if status in {"FIXED", "FIXED_NOT_LIVE"}:
            if not normalized_paths:
                raise ContractError(f"transition fixed disposition {candidate_id} cites no change")
            if status == "FIXED_NOT_LIVE" and not owner_actions:
                raise ContractError(
                    f"transition fixed-not-live disposition {candidate_id} lacks owner action"
                )
            if status == "FIXED" and owner_actions:
                raise ContractError(
                    f"transition fixed disposition {candidate_id} invents owner action"
                )
            fixed_paths.update(normalized_paths)
        elif status == "REFUTED":
            if normalized_paths or owner_actions:
                raise ContractError(f"transition refuted disposition {candidate_id} invents a change")
        else:
            raise ContractError(f"transition disposition {candidate_id} is unresolved")
        disposition_by_id[candidate_id] = disposition
    if set(disposition_by_id) != set(candidate_by_id):
        missing = sorted(set(candidate_by_id) - set(disposition_by_id))
        extra = sorted(set(disposition_by_id) - set(candidate_by_id))
        raise ContractError(
            f"transition finding dispositions are not exact (missing={missing}, extra={extra})"
        )
    if fixed_paths != changed_paths:
        missing = sorted(changed_paths - fixed_paths)
        extra = sorted(fixed_paths - changed_paths)
        raise ContractError(
            f"transition findings do not cover the complete changed-path manifest "
            f"(missing={missing}, extra={extra})"
        )
    return value


def _transition_log(
    evidence_root: Path,
    value: Any,
    execution_context: str,
    role: str,
    argv: list[str],
    seen_paths: set[str],
) -> dict[str, str]:
    binding = bound_file(evidence_root, value, f"transition {role} log", require_nonempty=True)
    if binding["path"] in seen_paths:
        raise ContractError("transition evidence reuses a log path")
    seen_paths.add(binding["path"])
    expected = (
        f"MASTERPIECE_TRANSITION {execution_context}\nROLE {role}\n"
    ).encode() + b"COMMAND " + canonical_bytes(argv) + b"\n"
    if not (evidence_root / binding["path"]).read_bytes().startswith(expected):
        raise ContractError(f"transition {role} log was copied or lacks execution context")
    return binding


def _transition_identity_payload(transition: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in transition.items() if key != "transition_id"}


def _validate_reconciliation_transition(
    transition: Any,
    root: Path,
    expected_from: dict[str, str],
) -> dict[str, str]:
    transition = require_object(transition, "reconciliation transition")
    require_exact_keys(
        transition,
        {
            "schema_version",
            "transition_id",
            "from",
            "to",
            "changed_paths",
            "changed_paths_sha256",
            "evidence_root",
            "finding_inventory",
            "verification_plan",
            "execution",
            "central_results",
            "power_results",
            "artifacts",
            "finalization_lock",
        },
        "reconciliation transition",
    )
    if transition["schema_version"] != RECONCILIATION_TRANSITION_VERSION:
        raise ContractError("reconciliation transition schema is unsupported")
    predecessor = require_object(transition["from"], "transition.from")
    successor = require_object(transition["to"], "transition.to")
    require_exact_keys(predecessor, {"head", "fingerprint"}, "transition.from")
    require_exact_keys(successor, {"head", "fingerprint"}, "transition.to")
    if predecessor != expected_from:
        raise ContractError("reconciliation transition has a gap or stale predecessor")
    _resolve_exact_commit(root, predecessor["head"], "transition predecessor")
    _resolve_exact_commit(root, successor.get("head"), "transition successor")
    if not is_sha256(predecessor.get("fingerprint")) or not is_sha256(
        successor.get("fingerprint")
    ):
        raise ContractError("reconciliation transition source fingerprints are invalid")
    _require_ancestor(root, predecessor["head"], successor["head"], "transition ancestry")
    if predecessor["head"] == successor["head"]:
        raise ContractError("reconciliation transition does not advance source")
    derived_successor = lane_source_at_commit(root, successor["head"])
    if successor["fingerprint"] != derived_successor["fingerprint"]:
        raise ContractError("reconciliation transition successor fingerprint is stale")

    manifest = transition["changed_paths"]
    expected_manifest = changed_path_manifest(root, predecessor["head"], successor["head"])
    if not isinstance(manifest, list) or not manifest or manifest != expected_manifest:
        raise ContractError("reconciliation transition changed-path manifest is stale or incomplete")
    if transition["changed_paths_sha256"] != sha256_value(manifest):
        raise ContractError("reconciliation transition changed-path digest is stale")

    evidence_root = Path(
        require_nonempty_string(transition["evidence_root"], "transition.evidence_root")
    )
    if not evidence_root.is_absolute():
        raise ContractError("transition.evidence_root must be an existing absolute directory")
    evidence_root = require_real_directory(evidence_root, "transition evidence root")
    intended_evidence: dict[str, str] = {}
    finding_binding = bound_file(
        evidence_root,
        transition["finding_inventory"],
        "transition finding inventory",
        require_nonempty=True,
    )
    _add_intended_binding(
        intended_evidence, finding_binding, "transition finding inventory"
    )
    plan_binding = bound_file(
        evidence_root,
        transition["verification_plan"],
        "transition verification plan",
        require_nonempty=True,
    )
    _add_intended_binding(
        intended_evidence, plan_binding, "transition verification plan"
    )
    finding_inventory = validate_transition_finding_inventory(
        read_json(evidence_root / finding_binding["path"]),
        {item["path"] for item in manifest},
    )
    try:
        successor_spec = git_output(
            root, "show", f"{successor['head']}:{PLATFORM_INVARIANTS_PATH}"
        ).decode("utf-8")
    except (ContractError, UnicodeError) as error:
        raise ContractError("transition successor lacks its normative invariant spec") from error
    for disposition in finding_inventory["dispositions"]:
        if f"### {disposition['spec_clause']} —" not in successor_spec:
            raise ContractError(
                f"transition disposition clause is absent at successor: "
                f"{disposition['spec_clause']}"
            )
    plan = validate_verification_plan(read_json(evidence_root / plan_binding["path"]))

    execution = require_object(transition["execution"], "transition.execution")
    require_exact_keys(execution, {"nonce", "context_sha256"}, "transition.execution")
    nonce = execution["nonce"]
    if (
        not isinstance(nonce, str)
        or not re.fullmatch(r"[0-9a-f]{32}", nonce)
        or not is_sha256(execution["context_sha256"])
    ):
        raise ContractError("transition execution identity is invalid")
    expected_context = sha256_value(
        {
            "from": predecessor,
            "to": successor,
            "changed_paths_sha256": transition["changed_paths_sha256"],
            "finding_inventory_sha256": finding_binding["sha256"],
            "verification_plan_sha256": plan_binding["sha256"],
            "nonce": nonce,
        }
    )
    if execution["context_sha256"] != expected_context:
        raise ContractError("transition execution context is stale")

    seen_evidence_paths = {finding_binding["path"], plan_binding["path"]}
    central_results = transition["central_results"]
    if not isinstance(central_results, list) or len(central_results) != len(plan["central"]):
        raise ContractError("transition central result inventory is incomplete")
    for index, (declared, raw) in enumerate(zip(plan["central"], central_results)):
        result = require_object(raw, f"transition central_results[{index}]")
        require_exact_keys(
            result, {"id", "argv", "argv_sha256", "exit_code", "log"},
            f"transition central_results[{index}]",
        )
        if (
            result["id"] != declared["id"]
            or result["argv"] != declared["argv"]
            or result["argv_sha256"] != sha256_value(declared["argv"])
            or result["exit_code"] != 0
        ):
            raise ContractError(f"transition central result {declared['id']} is stale or failing")
        log_binding = _transition_log(
            evidence_root,
            result["log"],
            expected_context,
            f"central:{declared['id']}",
            declared["argv"],
            seen_evidence_paths,
        )
        _add_intended_binding(
            intended_evidence,
            log_binding,
            f"transition central {declared['id']} log",
        )

    power_results = transition["power_results"]
    if not isinstance(power_results, list) or len(power_results) != len(plan["power"]):
        raise ContractError("transition power result inventory is incomplete")
    for cluster_index, (declared_cluster, raw_cluster) in enumerate(
        zip(plan["power"], power_results)
    ):
        cluster = require_object(raw_cluster, f"transition power_results[{cluster_index}]")
        require_exact_keys(cluster, {"name", "mutations"}, "transition power result cluster")
        if cluster["name"] != declared_cluster["name"]:
            raise ContractError("transition power cluster identity changed")
        results = cluster["mutations"]
        if not isinstance(results, list) or len(results) != len(declared_cluster["mutations"]):
            raise ContractError("transition power mutation inventory is incomplete")
        for mutation_index, (declared, raw_result) in enumerate(
            zip(declared_cluster["mutations"], results)
        ):
            target_entry = derived_successor["tree_entries"].get(declared["target"])
            if (
                target_entry is None
                or target_entry["sha256"] != declared["target_sha256"]
            ):
                raise ContractError("transition power target is stale at the successor commit")
            result = require_object(
                raw_result,
                f"transition power_results[{cluster_index}].mutations[{mutation_index}]",
            )
            require_exact_keys(
                result,
                {
                    "id",
                    "target",
                    "target_sha256",
                    "old_sha256",
                    "new_sha256",
                    "fail",
                    "restore",
                },
                "transition power mutation result",
            )
            if (
                result["id"] != declared["id"]
                or result["target"] != declared["target"]
                or result["target_sha256"] != declared["target_sha256"]
                or result["old_sha256"] != sha256_bytes(declared["old"].encode())
                or result["new_sha256"] != sha256_bytes(declared["new"].encode())
            ):
                raise ContractError("transition power mutation binding is stale")
            for phase, should_fail in (("fail", True), ("restore", False)):
                command = require_object(result[phase], f"transition mutation {phase}")
                require_exact_keys(
                    command, {"argv", "argv_sha256", "exit_code", "log"},
                    f"transition mutation {phase}",
                )
                if (
                    command["argv"] != declared["argv"]
                    or command["argv_sha256"] != sha256_value(declared["argv"])
                    or (should_fail and command["exit_code"] == 0)
                    or (not should_fail and command["exit_code"] != 0)
                ):
                    raise ContractError("transition mutation did not prove fail then restore-pass")
                log_binding = _transition_log(
                    evidence_root,
                    command["log"],
                    expected_context,
                    f"power:{declared_cluster['name']}:{declared['id']}:{phase}",
                    declared["argv"],
                    seen_evidence_paths,
                )
                _add_intended_binding(
                    intended_evidence,
                    log_binding,
                    f"transition power {declared_cluster['name']} "
                    f"{declared['id']} {phase} log",
                )

    artifacts = transition["artifacts"]
    if not isinstance(artifacts, list) or len(artifacts) != len(plan["artifacts"]):
        raise ContractError("transition artifact inventory is incomplete")
    for index, (declared, raw) in enumerate(zip(plan["artifacts"], artifacts)):
        artifact = require_object(raw, f"transition artifacts[{index}]")
        require_exact_keys(artifact, {"source_path", "file"}, "transition artifact")
        if artifact["source_path"] != declared["path"]:
            raise ContractError("transition artifact source binding changed")
        binding = bound_file(
            evidence_root, artifact["file"], f"transition artifact {index}",
            require_nonempty=True,
        )
        if binding["path"] in seen_evidence_paths:
            raise ContractError("transition evidence reuses an artifact path")
        seen_evidence_paths.add(binding["path"])
        _add_intended_binding(
            intended_evidence, binding, f"transition artifact {index}"
        )

    lock = require_object(transition["finalization_lock"], "transition.finalization_lock")
    require_exact_keys(
        lock, {"path", "owner", "token", "acquired_exclusively"},
        "transition.finalization_lock",
    )
    if (
        lock["acquired_exclusively"] is not True
        or not Path(require_nonempty_string(lock["path"], "transition lock path")).is_absolute()
        or not require_nonempty_string(lock["owner"], "transition lock owner")
        or not re.fullmatch(r"[0-9a-f]{32}", require_nonempty_string(lock["token"], "transition lock token"))
    ):
        raise ContractError("transition lacks exclusive lock identity")
    if transition["transition_id"] != sha256_value(_transition_identity_payload(transition)):
        raise ContractError("reconciliation transition identity is stale")
    _validate_exact_evidence_tree(
        evidence_root, intended_evidence, "transition evidence root"
    )
    return {"head": successor["head"], "fingerprint": successor["fingerprint"]}


def _validate_roll_forward_reconciliation(
    path: Path | str,
    root: Path | str,
    *,
    allow_pending_transition: bool = False,
) -> dict[str, Any]:
    path = require_real_file(path, "reconciliation roll-forward")
    root = Path(root).resolve()
    wrapper = require_object(read_json(path), "reconciliation roll-forward")
    require_exact_keys(
        wrapper,
        {
            "schema_version",
            "kind",
            "complete",
            "origin",
            "transitions",
            "endpoint",
            "chain_sha256",
        },
        "reconciliation roll-forward",
    )
    if (
        wrapper["schema_version"] != RECONCILIATION_ROLL_FORWARD_VERSION
        or wrapper["kind"] != RECONCILIATION_ROLL_FORWARD_KIND
        or wrapper["complete"] is not True
    ):
        raise ContractError("reconciliation roll-forward schema/status is unsupported")
    current = lane_source_snapshot(root)
    origin = require_object(wrapper["origin"], "reconciliation roll-forward origin")
    require_exact_keys(
        origin,
        {"reconciliation", "source", "origin_correction"},
        "roll-forward origin",
    )
    origin_path, _origin_binding = _absolute_file_binding(
        origin["reconciliation"], "roll-forward origin reconciliation"
    )
    correction_binding = origin["origin_correction"]
    correction_path: Path | None = None
    if correction_binding is not None:
        correction_path, _ = _absolute_file_binding(
            correction_binding, "roll-forward origin correction"
        )
    origin_receipt = _validate_v2_at_historical_origin(
        origin_path, root, correction_path
    )
    origin_source = require_object(origin["source"], "roll-forward origin source")
    require_exact_keys(origin_source, {"head", "fingerprint"}, "roll-forward origin source")
    if origin_source != origin_receipt["source"]:
        raise ContractError("roll-forward origin source differs from immutable R122 evidence")
    _require_ancestor(root, origin_source["head"], current["head"], "R122 origin ancestry")
    transitions = wrapper["transitions"]
    if not isinstance(transitions, list) or not transitions:
        raise ContractError("reconciliation roll-forward has no transition chain")
    endpoint = dict(origin_source)
    lock_namespace: str | None = None
    for transition in transitions:
        endpoint = _validate_reconciliation_transition(transition, root, endpoint)
        transition_lock = transition["finalization_lock"]["path"]
        if lock_namespace is None:
            lock_namespace = transition_lock
        elif transition_lock != lock_namespace:
            raise ContractError("reconciliation transitions changed exclusive lock namespace")
    if wrapper["chain_sha256"] != sha256_value(transitions):
        raise ContractError("reconciliation transition chain digest is stale")
    declared_endpoint = require_object(wrapper["endpoint"], "roll-forward endpoint")
    require_exact_keys(declared_endpoint, {"head", "fingerprint"}, "roll-forward endpoint")
    if declared_endpoint != endpoint:
        raise ContractError("reconciliation roll-forward endpoint is stale")
    _require_ancestor(root, endpoint["head"], current["head"], "roll-forward endpoint ancestry")
    post_transition = changed_path_manifest(root, endpoint["head"], current["head"])
    if not allow_pending_transition:
        if post_transition or current["fingerprint"] != endpoint["fingerprint"]:
            raise ContractError("reconciliation endpoint is stale after a non-control source edit")
    validated = dict(wrapper)
    validated["receipts_fingerprint"] = origin_receipt["receipts_fingerprint"]
    validated["origin_reconciliation"] = origin_receipt
    validated["pending_changed_paths"] = post_transition
    validated["lock_namespace"] = lock_namespace
    return validated


def validate_reconciliation(
    path: Path | str, root: Path | str | None = None
) -> dict[str, Any]:
    path = require_real_file(path, "reconciliation")
    receipt = require_object(read_json(path), "reconciliation")
    if receipt.get("kind") == RECONCILIATION_ROLL_FORWARD_KIND:
        if root is None:
            raise ContractError("roll-forward reconciliation validation requires a repository root")
        return _validate_roll_forward_reconciliation(path, root)
    return _validate_v2_reconciliation(path, root)


def blocking_known_open(state: dict[str, Any]) -> list[Any]:
    entries = state.get("known_open", [])
    if not isinstance(entries, list):
        raise ContractError("state.known_open must be an array")
    return [entry for entry in entries if not isinstance(entry, dict) or entry.get("resolved") is not True]


class ExclusiveLock:
    def __init__(self, lock_dir: Path | str):
        self.path = Path(lock_dir)
        self.owner = f"{socket.gethostname()}:{os.getpid()}"
        self.token = secrets.token_hex(16)
        self.acquired = False

    def __enter__(self) -> dict[str, Any]:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        try:
            self.path.mkdir()
        except FileExistsError as error:
            raise ContractError(f"exclusive finalize lock is already held: {self.path}") from error
        (self.path / "owner").write_text(f"{self.owner}\n{self.token}\n")
        self.acquired = True
        return {
            "path": str(self.path.resolve()),
            "owner": self.owner,
            "token": self.token,
            "acquired_exclusively": True,
        }

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        if not self.acquired:
            return
        owner = self.path / "owner"
        try:
            lines = owner.read_text().splitlines()
            if len(lines) >= 2 and lines[1] == self.token:
                owner.unlink()
                self.path.rmdir()
        except OSError:
            pass


def _run_bound_command(
    root: Path,
    argv: list[str],
    log_path: Path,
    *,
    execution_context: str | None = None,
    role: str | None = None,
    evidence_label: str = "MASTERPIECE_TRANSITION",
) -> dict[str, Any]:
    result = subprocess.run(argv, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    prefix = b""
    if execution_context is not None:
        if not is_sha256(execution_context) or not role:
            raise ContractError("bound command execution context/role is invalid")
        if evidence_label not in {
            "MASTERPIECE_TRANSITION",
            "MASTERPIECE_QUALIFICATION",
        }:
            raise ContractError("bound command evidence label is invalid")
        prefix = (
            f"{evidence_label} {execution_context}\nROLE {role}\n"
        ).encode()
    payload = prefix + b"COMMAND " + canonical_bytes(argv) + b"\n" + result.stdout
    if not payload.endswith(b"\n"):
        payload += b"\n"
    log_path.write_bytes(payload)
    return {
        "argv": argv,
        "argv_sha256": sha256_value(argv),
        "exit_code": result.returncode,
        "log": {"path": log_path.name, "sha256": sha256_file(log_path)},
    }


def _run_power_mutation(
    root: Path,
    cluster_name: str,
    mutation: dict[str, Any],
    evidence_dir: Path,
    *,
    execution_context: str | None = None,
    evidence_label: str = "MASTERPIECE_TRANSITION",
) -> dict[str, Any]:
    root = Path(root).resolve()
    mutation_id = mutation["id"]
    relative = safe_relative(mutation["target"], "power mutation target")
    target = _real_relative_file(root, relative, "power mutation target")
    if sha256_file(target) != mutation["target_sha256"]:
        raise ContractError(f"power mutation target is missing/stale: {relative}")
    original = target.read_bytes()
    old = mutation["old"].encode()
    new = mutation["new"].encode()
    if original.count(old) != 1:
        raise ContractError(
            f"power mutation {cluster_name}/{mutation_id} old bytes must occur exactly once"
        )
    mutated = original.replace(old, new, 1)
    fail_result: dict[str, Any] | None = None
    mutated_written = False
    try:
        atomic_bytes(target, mutated)
        mutated_written = True
        fail_result = _run_bound_command(
            root,
            mutation["argv"],
            evidence_dir / f"power-{cluster_name}-{mutation_id}-fail.log",
            execution_context=execution_context,
            role=f"power:{cluster_name}:{mutation_id}:fail" if execution_context else None,
            evidence_label=evidence_label,
        )
        if fail_result["exit_code"] == 0:
            raise ContractError(
                f"power mutation was not detected: {cluster_name}/{mutation_id}"
            )
    finally:
        if mutated_written:
            if not target.is_file() or target.read_bytes() != mutated:
                raise ContractError(
                    f"power mutation target moved concurrently: {cluster_name}/{mutation_id}"
                )
            atomic_bytes(target, original)
    restore_result = _run_bound_command(
        root,
        mutation["argv"],
        evidence_dir / f"power-{cluster_name}-{mutation_id}-restore.log",
        execution_context=execution_context,
        role=f"power:{cluster_name}:{mutation_id}:restore" if execution_context else None,
        evidence_label=evidence_label,
    )
    if restore_result["exit_code"] != 0:
        raise ContractError(
            f"power mutation did not restore green: {cluster_name}/{mutation_id}"
        )
    return {
        "id": mutation_id,
        "target": relative,
        "target_sha256": mutation["target_sha256"],
        "old_sha256": sha256_bytes(old),
        "new_sha256": sha256_bytes(new),
        "fail": fail_result,
        "restore": restore_result,
    }


def write_reconciliation_transition(
    root: Path | str,
    reconciliation_path: Path | str,
    finding_inventory_path: Path | str,
    verification_plan_path: Path | str,
    evidence_dir: Path | str,
    lock_dir: Path | str,
    output_path: Path | str,
    origin_correction_path: Path | str | None = None,
) -> dict[str, Any]:
    """Advance immutable recovery evidence through one verified clean commit range."""
    root = Path(root).resolve()
    reconciliation_path = require_real_file(
        reconciliation_path, "input reconciliation"
    )
    finding_inventory_path = require_real_file(
        finding_inventory_path, "transition finding inventory"
    )
    verification_plan_path = require_real_file(
        verification_plan_path, "transition verification plan"
    )
    evidence_dir = immutable_destination(evidence_dir)
    output_path = immutable_destination(output_path)
    if output_path.exists() or evidence_dir.exists():
        raise ContractError("roll-forward output and evidence directory must be new")
    try:
        output_path.relative_to(evidence_dir)
    except ValueError:
        pass
    else:
        raise ContractError("roll-forward output must not live inside its evidence directory")
    if not reconciliation_path.is_file():
        raise ContractError("input reconciliation is missing")
    current = lane_source_snapshot(root)
    incoming = require_object(read_json(reconciliation_path), "input reconciliation")
    if incoming.get("kind") == RECONCILIATION_ROLL_FORWARD_KIND:
        prior = _validate_roll_forward_reconciliation(
            reconciliation_path, root, allow_pending_transition=True
        )
        origin = incoming["origin"]
        transitions = list(incoming["transitions"])
        predecessor = incoming["endpoint"]
    else:
        correction_path = (
            require_real_file(origin_correction_path, "R122 origin correction")
            if origin_correction_path is not None
            else None
        )
        base = _validate_v2_at_historical_origin(
            reconciliation_path, root, correction_path
        )
        predecessor = base["source"]
        _require_ancestor(root, predecessor["head"], current["head"], "R122 origin ancestry")
        origin = {
            "reconciliation": {
                "path": str(reconciliation_path),
                "sha256": sha256_file(reconciliation_path),
            },
            "source": predecessor,
            "origin_correction": (
                {
                    "path": str(correction_path),
                    "sha256": sha256_file(correction_path),
                }
                if correction_path is not None
                else None
            ),
        }
        transitions = []
        prior = None
    _require_ancestor(root, predecessor["head"], current["head"], "transition ancestry")
    successor = {"head": current["head"], "fingerprint": current["fingerprint"]}
    manifest = changed_path_manifest(root, predecessor["head"], successor["head"])
    if not manifest:
        raise ContractError("no non-control repair change exists to roll forward")
    if prior is not None and prior["pending_changed_paths"] != manifest:
        raise ContractError("pending roll-forward changed-path manifest is stale")
    finding_inventory = validate_transition_finding_inventory(
        read_json(finding_inventory_path), {item["path"] for item in manifest}
    )
    verification_plan = validate_verification_plan(read_json(verification_plan_path))
    finding_digest = sha256_file(finding_inventory_path)
    plan_digest = sha256_file(verification_plan_path)
    nonce = secrets.token_hex(16)
    execution_context = sha256_value(
        {
            "from": predecessor,
            "to": successor,
            "changed_paths_sha256": sha256_value(manifest),
            "finding_inventory_sha256": finding_digest,
            "verification_plan_sha256": plan_digest,
            "nonce": nonce,
        }
    )

    evidence_dir.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(
        tempfile.mkdtemp(prefix=f".{evidence_dir.name}.", dir=evidence_dir.parent)
    )
    try:
        atomic_bytes(temporary / "finding-inventory.json", finding_inventory_path.read_bytes())
        atomic_bytes(temporary / "verification-plan.json", verification_plan_path.read_bytes())
        with ExclusiveLock(lock_dir) as lock_receipt:
            pre = lane_source_snapshot(root)
            if pre["head"] != successor["head"] or pre["fingerprint"] != successor["fingerprint"]:
                raise ContractError("source moved before transition verification")
            central_results = []
            for command in verification_plan["central"]:
                result = _run_bound_command(
                    root,
                    command["argv"],
                    temporary / f"central-{command['id']}.log",
                    execution_context=execution_context,
                    role=f"central:{command['id']}",
                )
                if result["exit_code"] != 0:
                    raise ContractError(f"transition central command failed: {command['id']}")
                central_results.append({"id": command["id"], **result})
            power_results = []
            for cluster in verification_plan["power"]:
                power_results.append(
                    {
                        "name": cluster["name"],
                        "mutations": [
                            _run_power_mutation(
                                root,
                                cluster["name"],
                                mutation,
                                temporary,
                                execution_context=execution_context,
                            )
                            for mutation in cluster["mutations"]
                        ],
                    }
                )
            artifacts = []
            for index, artifact in enumerate(verification_plan["artifacts"]):
                relative = safe_relative(artifact["path"], f"transition artifact {index}")
                source = _real_relative_file(root, relative, "transition artifact")
                if source.stat().st_size == 0:
                    raise ContractError(f"transition artifact is missing/empty: {relative}")
                stored_name = f"artifact-{index:03d}.bin"
                atomic_bytes(temporary / stored_name, source.read_bytes())
                artifacts.append(
                    {
                        "source_path": relative,
                        "file": {
                            "path": stored_name,
                            "sha256": sha256_file(temporary / stored_name),
                        },
                    }
                )
            post = lane_source_snapshot(root)
            if post["head"] != pre["head"] or post["fingerprint"] != pre["fingerprint"]:
                raise ContractError("source moved during transition verification")

        intended_files = {
            "finding-inventory.json": finding_digest,
            "verification-plan.json": plan_digest,
        }
        for result in central_results:
            _add_intended_binding(
                intended_files,
                result["log"],
                f"transition central {result['id']} log",
            )
        for cluster in power_results:
            for mutation in cluster["mutations"]:
                for phase in ("fail", "restore"):
                    _add_intended_binding(
                        intended_files,
                        mutation[phase]["log"],
                        f"transition power {cluster['name']} {mutation['id']} {phase} log",
                    )
        for index, artifact in enumerate(artifacts):
            _add_intended_binding(
                intended_files,
                artifact["file"],
                f"transition artifact {index}",
            )
        intended_manifest = _intended_directory_manifest(intended_files)
        publish_directory_new(temporary, evidence_dir, intended_manifest)
        transition = {
            "schema_version": RECONCILIATION_TRANSITION_VERSION,
            "transition_id": "",
            "from": predecessor,
            "to": successor,
            "changed_paths": manifest,
            "changed_paths_sha256": sha256_value(manifest),
            "evidence_root": str(evidence_dir),
            "finding_inventory": {
                "path": "finding-inventory.json",
                "sha256": finding_digest,
            },
            "verification_plan": {
                "path": "verification-plan.json",
                "sha256": plan_digest,
            },
            "execution": {"nonce": nonce, "context_sha256": execution_context},
            "central_results": central_results,
            "power_results": power_results,
            "artifacts": artifacts,
            "finalization_lock": lock_receipt,
        }
        transition["transition_id"] = sha256_value(_transition_identity_payload(transition))
        _validate_reconciliation_transition(transition, root, predecessor)
        all_transitions = [*transitions, transition]
        wrapper = {
            "schema_version": RECONCILIATION_ROLL_FORWARD_VERSION,
            "kind": RECONCILIATION_ROLL_FORWARD_KIND,
            "complete": True,
            "origin": origin,
            "transitions": all_transitions,
            "endpoint": successor,
            "chain_sha256": sha256_value(all_transitions),
        }
        atomic_json_new(
            output_path,
            wrapper,
            lambda staged: _validate_roll_forward_reconciliation(staged, root),
        )
        return wrapper
    finally:
        if temporary.exists():
            shutil.rmtree(temporary, ignore_errors=True)


def _dispatch_zero(dispatch: dict[str, Any]) -> None:
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("dispatch has no completed task matrix")
    round_root = require_real_directory(dispatch.get("round_dir"), "dispatch round directory")
    for task in tasks:
        task_id = safe_identifier(task.get("id"), "dispatch task id")
        result_path = safe_relative(task.get("artifact_path"), "task artifact_path")
        artifact = require_real_file(
            round_root / result_path, f"task {task_id} artifact"
        )
        if sha256_file(artifact) != task.get("artifact_sha256"):
            raise ContractError(f"task {task_id} artifact digest is stale")
        result = require_object(read_json(artifact), "task artifact")
        require_exact_keys(result, PARTITION_ARTIFACT_KEYS, f"task {task_id} artifact")
        assigned_paths = _task_assigned_paths(task, f"task {task.get('id')}")
        _validate_task_coverage(result, assigned_paths, f"task {task.get('id')} artifact")
        if result.get("angle") != task_id or result.get("findings") != []:
            raise ContractError("qualification requires exactly zero findings")


def _qualification_log(
    evidence_root: Path,
    value: Any,
    execution_context: str,
    role: str,
    argv: list[str],
    seen_paths: set[str],
) -> dict[str, str]:
    binding = bound_file(
        evidence_root, value, f"qualification {role} log", require_nonempty=True
    )
    if binding["path"] in seen_paths:
        raise ContractError("qualification evidence reuses a log/artifact path")
    seen_paths.add(binding["path"])
    expected = (
        f"MASTERPIECE_QUALIFICATION {execution_context}\nROLE {role}\n"
    ).encode() + b"COMMAND " + canonical_bytes(argv) + b"\n"
    if not (evidence_root / binding["path"]).read_bytes().startswith(expected):
        raise ContractError(f"qualification {role} log was copied or lacks execution context")
    return binding


def write_qualification(
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    state_path: Path | str,
    lock_dir: Path | str,
) -> dict[str, Any]:
    """Run the canonical battery and publish durable schema-v3 evidence."""
    root = _require_repository_root(root)
    validate_current_audit_coverage(root)
    round_dir = require_real_directory(round_dir, "qualification round directory")
    dispatch_path = require_real_file(
        round_dir / "_dispatch.json", "qualification dispatch"
    )
    anchor_path = require_real_file(anchor_path, "qualification anchor")
    reconciliation_path = require_real_file(
        reconciliation_path, "qualification reconciliation"
    )
    state_path = _require_canonical_state_path(
        root, state_path, "qualification"
    )
    validate_canonical_state(root, state_path)
    receipt_path = immutable_destination(round_dir / "_qualification.json")
    evidence_dir = immutable_destination(round_dir / "_qualification-evidence")
    if receipt_path.exists() or evidence_dir.exists():
        raise ContractError("qualification receipt and evidence directory must be new")
    expected_lock = (round_dir.parent / ".run-round.lock").resolve()
    if Path(lock_dir).resolve() != expected_lock:
        raise ContractError(f"finalize lock must use the detector namespace {expected_lock}")
    temporary = Path(
        tempfile.mkdtemp(prefix="._qualification-evidence.", dir=round_dir)
    )
    try:
        with ExclusiveLock(expected_lock) as lock:
            state = require_object(read_json(state_path), "state")
            open_items = blocking_known_open(state)
            if open_items:
                raise ContractError(
                    f"known_open blocks qualification ({len(open_items)} unresolved)"
                )
            reconciliation = validate_reconciliation(reconciliation_path, root)
            if (
                reconciliation.get("kind") == RECONCILIATION_ROLL_FORWARD_KIND
                and reconciliation.get("lock_namespace") != str(expected_lock)
            ):
                raise ContractError(
                    "transition and qualification must use the same lock namespace"
                )
            anchor = validate_anchor(anchor_path)
            control = require_object(
                state.get("masterpiece_control"), "state.masterpiece_control"
            )
            active = require_object(
                control.get("active_anchor"), "state.masterpiece_control.active_anchor"
            )
            if (
                active.get("path") != str(anchor_path)
                or active.get("sha256") != sha256_file(anchor_path)
                or active.get("anchor_id") != anchor["anchor_id"]
                or active.get("question_fingerprint") != anchor["question_fingerprint"]
            ):
                raise ContractError(
                    "qualification anchor is not the exact active state anchor"
                )
            comparison = compare_repeat(dispatch_path, anchor_path)
            dispatch = require_object(read_json(dispatch_path), "dispatch")
            if dispatch.get("round_dir") != str(round_dir):
                raise ContractError("dispatch round_dir is not this exact directory")
            qualification = require_object(
                dispatch.get("qualification"), "dispatch.qualification"
            )
            if (
                qualification.get("eligible") is not True
                or qualification.get("preconditions_met") is not True
                or qualification.get("active_writers_declared") != 0
                or qualification.get("recovery") is not False
                or qualification.get("reasons") != []
            ):
                raise ContractError("dispatch was not qualification-eligible")
            detection_lock = require_object(
                qualification.get("exclusive_lock"),
                "dispatch qualification.exclusive_lock",
            )
            if detection_lock.get("path") != str(expected_lock):
                raise ContractError(
                    "detection and finalization did not use the same lock namespace"
                )
            _dispatch_zero(dispatch)
            explicit_paths = anchor_source_paths(anchor)
            pre = require_clean_snapshot(root, explicit_paths=explicit_paths)
            dispatch_source = require_object(dispatch.get("source"), "dispatch.source")
            if (
                pre["fingerprint"] != dispatch_source.get("pre_tree_fingerprint")
                or dispatch_source.get("pre_tree_fingerprint")
                != dispatch_source.get("post_tree_fingerprint")
            ):
                raise ContractError("current clean source is not the detection source")
            source_binding = {
                "head": pre["head"],
                "pre_fingerprint": pre["fingerprint"],
                "post_fingerprint": pre["fingerprint"],
                "clean_pre": True,
                "clean_post": True,
            }
            dispatch_digest = sha256_file(dispatch_path)
            anchor_digest = sha256_file(anchor_path)
            reconciliation_digest = sha256_file(reconciliation_path)
            plan_digest = sha256_value(anchor["verification"])
            nonce = secrets.token_hex(16)
            execution_context = sha256_value(
                {
                    "round": dispatch.get("round"),
                    "round_dir": str(round_dir),
                    "source": source_binding,
                    "dispatch_sha256": dispatch_digest,
                    "anchor_sha256": anchor_digest,
                    "reconciliation_sha256": reconciliation_digest,
                    "verification_plan_sha256": plan_digest,
                    "nonce": nonce,
                }
            )
            central_results = []
            for command in anchor["verification"]["central"]:
                result = _run_bound_command(
                    root,
                    command["argv"],
                    temporary / f"central-{command['id']}.log",
                    execution_context=execution_context,
                    role=f"central:{command['id']}",
                    evidence_label="MASTERPIECE_QUALIFICATION",
                )
                result["id"] = command["id"]
                central_results.append(result)
                if result["exit_code"] != 0:
                    raise ContractError(f"central verification failed: {command['id']}")
            power_results = []
            for cluster in anchor["verification"]["power"]:
                power_results.append(
                    {
                        "name": cluster["name"],
                        "mutations": [
                            _run_power_mutation(
                                root,
                                cluster["name"],
                                mutation,
                                temporary,
                                execution_context=execution_context,
                                evidence_label="MASTERPIECE_QUALIFICATION",
                            )
                            for mutation in cluster["mutations"]
                        ],
                    }
                )
            artifacts = []
            for index, declaration in enumerate(anchor["verification"]["artifacts"]):
                relative = safe_relative(declaration["path"], f"artifact {index}")
                source_path = _real_relative_file(
                    root, relative, "qualification artifact"
                )
                if source_path.stat().st_size == 0:
                    raise ContractError(
                        f"required verification artifact is missing/empty: {relative}"
                    )
                stored = f"artifact-{index:03d}.bin"
                atomic_bytes(temporary / stored, source_path.read_bytes())
                artifacts.append(
                    {
                        "source_path": relative,
                        "file": {
                            "path": stored,
                            "sha256": sha256_file(temporary / stored),
                        },
                        "bytes": source_path.stat().st_size,
                    }
                )
            post = require_clean_snapshot(root, explicit_paths=explicit_paths)
            if pre != post:
                raise ContractError("source moved during central qualification")
            intended_files: dict[str, str] = {}
            for result in central_results:
                _add_intended_binding(
                    intended_files,
                    result["log"],
                    f"qualification central {result['id']} log",
                )
            for cluster in power_results:
                for mutation in cluster["mutations"]:
                    for phase in ("fail", "restore"):
                        _add_intended_binding(
                            intended_files,
                            mutation[phase]["log"],
                            f"qualification power {cluster['name']} "
                            f"{mutation['id']} {phase} log",
                        )
            for index, artifact in enumerate(artifacts):
                _add_intended_binding(
                    intended_files,
                    artifact["file"],
                    f"qualification artifact {index}",
                )
            intended_manifest = _intended_directory_manifest(intended_files)
            publish_directory_new(temporary, evidence_dir, intended_manifest)
            receipt = {
                "schema_version": QUALIFICATION_VERSION,
                "outcome": "QUALIFIED",
                "round": dispatch.get("round"),
                "round_dir": str(round_dir),
                "mode": "repeat_sweep",
                "source": source_binding,
                "dispatch": {
                    "sha256": dispatch_digest,
                    "matrix_fingerprint": dispatch.get("matrix_fingerprint"),
                    "detection_lock": qualification.get("exclusive_lock"),
                },
                "anchor": {
                    "path": str(anchor_path),
                    "sha256": anchor_digest,
                    **comparison,
                },
                "reconciliation": {
                    "path": str(reconciliation_path),
                    "sha256": reconciliation_digest,
                    "receipts_fingerprint": reconciliation.get("receipts_fingerprint"),
                },
                "execution": {
                    "nonce": nonce,
                    "context_sha256": execution_context,
                },
                "finalization_lock": lock,
                "central": central_results,
                "power": power_results,
                "artifacts": artifacts,
                "verification_plan_sha256": plan_digest,
                "confirmed_findings": 0,
            }
            atomic_json_new(
                receipt_path,
                receipt,
                lambda staged: validate_historical_qualification_receipt(
                    round_dir,
                    anchor_path,
                    reconciliation_path,
                    receipt_path=staged,
                    evidence_root=evidence_dir,
                ),
            )
            return receipt
    finally:
        if temporary.exists():
            shutil.rmtree(temporary, ignore_errors=True)


def validate_historical_qualification_receipt(
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    *,
    receipt_path: Path | str | None = None,
    evidence_root: Path | str | None = None,
) -> dict[str, Any]:
    """Replay durable qualification evidence without requiring its old HEAD now."""
    round_dir = require_real_directory(
        round_dir, "qualification round directory"
    )
    anchor_path = require_real_file(anchor_path, "qualification anchor")
    reconciliation_path = require_real_file(
        reconciliation_path, "qualification reconciliation"
    )
    receipt_path = require_real_file(
        receipt_path or round_dir / "_qualification.json", "qualification receipt"
    )
    receipt = require_object(read_json(receipt_path), "qualification")
    require_exact_keys(
        receipt,
        {
            "schema_version",
            "outcome",
            "round",
            "round_dir",
            "mode",
            "source",
            "dispatch",
            "anchor",
            "reconciliation",
            "execution",
            "finalization_lock",
            "central",
            "power",
            "artifacts",
            "verification_plan_sha256",
            "confirmed_findings",
        },
        "qualification",
    )
    if (
        receipt["schema_version"] != QUALIFICATION_VERSION
        or receipt["outcome"] != "QUALIFIED"
        or receipt["mode"] != "repeat_sweep"
        or receipt["round_dir"] != str(round_dir)
        or receipt["confirmed_findings"] != 0
    ):
        raise ContractError("qualification is not a schema-v3 exact-zero receipt")
    dispatch_path = require_real_file(
        round_dir / "_dispatch.json", "qualification dispatch"
    )
    dispatch = require_object(read_json(dispatch_path), "qualification dispatch")
    if dispatch.get("round_dir") != str(round_dir):
        raise ContractError("qualification dispatch round_dir is stale")
    anchor = validate_anchor(anchor_path)
    comparison = compare_repeat(dispatch_path, anchor_path)
    if receipt["round"] != dispatch.get("round"):
        raise ContractError("qualification round identity is wrong")
    source = require_object(receipt["source"], "qualification.source")
    require_exact_keys(
        source,
        {"head", "pre_fingerprint", "post_fingerprint", "clean_pre", "clean_post"},
        "qualification.source",
    )
    if (
        not is_git_oid(source["head"])
        or not is_sha256(source["pre_fingerprint"])
        or source["pre_fingerprint"] != source["post_fingerprint"]
        or source["clean_pre"] is not True
        or source["clean_post"] is not True
    ):
        raise ContractError("qualification source pre/post binding is invalid")
    dispatch_source = require_object(
        dispatch.get("source"), "qualification dispatch.source"
    )
    if (
        source["head"] != dispatch_source.get("head")
        or source["pre_fingerprint"]
        != dispatch_source.get("pre_tree_fingerprint")
        or source["post_fingerprint"]
        != dispatch_source.get("post_tree_fingerprint")
    ):
        raise ContractError("qualification source is not the exact detection source")
    dispatch_qualification = require_object(
        dispatch.get("qualification"), "qualification dispatch.qualification"
    )
    if (
        dispatch_qualification.get("eligible") is not True
        or dispatch_qualification.get("preconditions_met") is not True
        or dispatch_qualification.get("active_writers_declared") != 0
        or dispatch_qualification.get("recovery") is not False
        or dispatch_qualification.get("reasons") != []
    ):
        raise ContractError("qualification historical dispatch was not eligible")
    dispatch_binding = require_object(receipt["dispatch"], "qualification.dispatch")
    require_exact_keys(
        dispatch_binding,
        {"sha256", "matrix_fingerprint", "detection_lock"},
        "qualification.dispatch",
    )
    if (
        dispatch_binding["sha256"] != sha256_file(dispatch_path)
        or dispatch_binding["matrix_fingerprint"] != dispatch.get("matrix_fingerprint")
        or dispatch_binding["detection_lock"]
        != dispatch_qualification.get("exclusive_lock")
    ):
        raise ContractError("qualification dispatch/matrix/lock binding is stale")
    anchor_binding = require_object(receipt["anchor"], "qualification.anchor")
    require_exact_keys(
        anchor_binding,
        {"path", "sha256", "anchor_id", "question_fingerprint", "matrix_fingerprint"},
        "qualification.anchor",
    )
    if anchor_binding != {
        "path": str(anchor_path),
        "sha256": sha256_file(anchor_path),
        **comparison,
    }:
        raise ContractError("qualification anchor binding is stale")
    reconciliation_binding = require_object(
        receipt["reconciliation"], "qualification.reconciliation"
    )
    require_exact_keys(
        reconciliation_binding,
        {"path", "sha256", "receipts_fingerprint"},
        "qualification.reconciliation",
    )
    if (
        reconciliation_binding["path"] != str(reconciliation_path)
        or reconciliation_binding["sha256"] != sha256_file(reconciliation_path)
    ):
        raise ContractError("qualification reconciliation binding is stale")
    plan_digest = sha256_value(anchor["verification"])
    if receipt["verification_plan_sha256"] != plan_digest:
        raise ContractError("qualification verification plan binding is stale")
    execution = require_object(receipt["execution"], "qualification.execution")
    require_exact_keys(execution, {"nonce", "context_sha256"}, "qualification.execution")
    if (
        not isinstance(execution["nonce"], str)
        or not re.fullmatch(r"[0-9a-f]{32}", execution["nonce"])
    ):
        raise ContractError("qualification execution nonce is invalid")
    expected_context = sha256_value(
        {
            "round": receipt["round"],
            "round_dir": str(round_dir),
            "source": source,
            "dispatch_sha256": dispatch_binding["sha256"],
            "anchor_sha256": anchor_binding["sha256"],
            "reconciliation_sha256": reconciliation_binding["sha256"],
            "verification_plan_sha256": plan_digest,
            "nonce": execution["nonce"],
        }
    )
    if execution["context_sha256"] != expected_context:
        raise ContractError("qualification execution context is stale")
    evidence_root = Path(
        evidence_root or round_dir / "_qualification-evidence"
    )
    evidence_root = require_real_directory(
        evidence_root, "qualification evidence root"
    )
    intended_evidence: dict[str, str] = {}
    seen_paths: set[str] = set()
    central = receipt["central"]
    if not isinstance(central, list) or len(central) != len(anchor["verification"]["central"]):
        raise ContractError("qualification central result inventory is incomplete")
    for declared, raw in zip(anchor["verification"]["central"], central):
        result = require_object(raw, f"qualification central {declared['id']}")
        require_exact_keys(
            result, {"id", "argv", "argv_sha256", "exit_code", "log"},
            f"qualification central {declared['id']}",
        )
        if (
            result["id"] != declared["id"]
            or result["argv"] != declared["argv"]
            or result["argv_sha256"] != sha256_value(declared["argv"])
            or result["exit_code"] != 0
        ):
            raise ContractError(f"central result is not bound/passing: {declared['id']}")
        log_binding = _qualification_log(
            evidence_root,
            result["log"],
            expected_context,
            f"central:{declared['id']}",
            declared["argv"],
            seen_paths,
        )
        _add_intended_binding(
            intended_evidence,
            log_binding,
            f"qualification central {declared['id']} log",
        )
    power = receipt["power"]
    if not isinstance(power, list) or len(power) != len(anchor["verification"]["power"]):
        raise ContractError("qualification power result inventory is incomplete")
    for declared_cluster, raw_cluster in zip(anchor["verification"]["power"], power):
        result_cluster = require_object(raw_cluster, "qualification power cluster")
        require_exact_keys(result_cluster, {"name", "mutations"}, "qualification power cluster")
        if result_cluster["name"] != declared_cluster["name"]:
            raise ContractError("qualification power cluster identity changed")
        results = result_cluster["mutations"]
        if not isinstance(results, list) or len(results) != len(declared_cluster["mutations"]):
            raise ContractError("qualification power mutation inventory is incomplete")
        for declared, raw_result in zip(declared_cluster["mutations"], results):
            result = require_object(raw_result, "qualification power mutation")
            require_exact_keys(
                result,
                {"id", "target", "target_sha256", "old_sha256", "new_sha256", "fail", "restore"},
                "qualification power mutation",
            )
            if (
                result["id"] != declared["id"]
                or result["target"] != declared["target"]
                or result["target_sha256"] != declared["target_sha256"]
                or result["old_sha256"] != sha256_bytes(declared["old"].encode())
                or result["new_sha256"] != sha256_bytes(declared["new"].encode())
            ):
                raise ContractError(
                    f"power mutation did not prove failure: {declared_cluster['name']}/{declared['id']}"
                )
            for phase, should_fail in (("fail", True), ("restore", False)):
                command = require_object(result[phase], f"qualification power {phase}")
                require_exact_keys(
                    command, {"argv", "argv_sha256", "exit_code", "log"},
                    f"qualification power {phase}",
                )
                if (
                    command["argv"] != declared["argv"]
                    or command["argv_sha256"] != sha256_value(declared["argv"])
                    or (should_fail and command["exit_code"] == 0)
                    or (not should_fail and command["exit_code"] != 0)
                ):
                    raise ContractError(
                        f"power mutation did not fail then restore: {declared_cluster['name']}/{declared['id']}"
                    )
                log_binding = _qualification_log(
                    evidence_root,
                    command["log"],
                    expected_context,
                    f"power:{declared_cluster['name']}:{declared['id']}:{phase}",
                    declared["argv"],
                    seen_paths,
                )
                _add_intended_binding(
                    intended_evidence,
                    log_binding,
                    f"qualification power {declared_cluster['name']} "
                    f"{declared['id']} {phase} log",
                )
    artifacts = receipt["artifacts"]
    if not isinstance(artifacts, list) or len(artifacts) != len(anchor["verification"]["artifacts"]):
        raise ContractError("qualification artifact inventory is incomplete")
    for index, (declared, raw) in enumerate(zip(anchor["verification"]["artifacts"], artifacts)):
        artifact = require_object(raw, f"qualification artifact {index}")
        require_exact_keys(artifact, {"source_path", "file", "bytes"}, f"qualification artifact {index}")
        binding = bound_file(
            evidence_root, artifact["file"], f"qualification artifact {index}", require_nonempty=True
        )
        if (
            artifact["source_path"] != declared["path"]
            or artifact["bytes"] != (evidence_root / binding["path"]).stat().st_size
            or binding["path"] in seen_paths
        ):
            raise ContractError("qualification durable artifact binding is stale")
        seen_paths.add(binding["path"])
        _add_intended_binding(
            intended_evidence, binding, f"qualification artifact {index}"
        )
    lock = require_object(receipt["finalization_lock"], "qualification.finalization_lock")
    require_exact_keys(
        lock, {"path", "owner", "token", "acquired_exclusively"},
        "qualification.finalization_lock",
    )
    detection_lock = dispatch_binding["detection_lock"]
    expected_lock_path = str((round_dir.parent / ".run-round.lock").resolve())
    if (
        lock["acquired_exclusively"] is not True
        or lock["path"] != expected_lock_path
        or detection_lock.get("path") != expected_lock_path
        or not require_nonempty_string(lock["owner"], "qualification lock owner")
        or not re.fullmatch(r"[0-9a-f]{32}", require_nonempty_string(lock["token"], "qualification lock token"))
        or lock["token"] == detection_lock.get("token")
    ):
        raise ContractError("qualification lacks an independent exclusive lock identity")
    _validate_exact_evidence_tree(
        evidence_root, intended_evidence, "qualification evidence root"
    )
    _dispatch_zero(dispatch)
    return receipt


def validate_qualification_receipt(
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    state_path: Path | str,
) -> dict[str, Any]:
    root = _require_repository_root(root)
    validate_current_audit_coverage(root)
    state_path = _require_canonical_state_path(
        root, state_path, "qualification validation"
    )
    validate_canonical_state(root, state_path)
    receipt = validate_historical_qualification_receipt(
        round_dir, anchor_path, reconciliation_path
    )
    anchor = validate_anchor(anchor_path)
    reconciliation = validate_reconciliation(reconciliation_path, root)
    state = require_object(read_json(state_path), "state")
    if blocking_known_open(state):
        raise ContractError("known_open became unresolved after qualification")
    current = require_clean_snapshot(root, explicit_paths=anchor_source_paths(anchor))
    expected_source = {
        "head": current["head"],
        "pre_fingerprint": current["fingerprint"],
        "post_fingerprint": current["fingerprint"],
        "clean_pre": True,
        "clean_post": True,
    }
    if receipt["source"] != expected_source:
        raise ContractError("qualification source binding is stale")
    if (
        receipt["reconciliation"]["receipts_fingerprint"]
        != reconciliation.get("receipts_fingerprint")
    ):
        raise ContractError("qualification reconciliation receipt inventory is stale")
    if (
        reconciliation.get("kind") == RECONCILIATION_ROLL_FORWARD_KIND
        and receipt["finalization_lock"]["path"] != reconciliation.get("lock_namespace")
    ):
        raise ContractError("transition and qualification used different lock namespaces")
    return receipt


def prepare_fresh_state(
    state_path: Path | str,
    root: Path | str,
    *,
    round_number: int | None = None,
) -> dict[str, Any]:
    """Atomically normalize a legacy/deadlocked plan into a supported fresh sweep."""
    root = _require_repository_root(root)
    state_path = _require_canonical_state_path(root, state_path, "fresh preparation")
    state = require_object(read_json(state_path), "state")
    current = state.get("round")
    if isinstance(current, bool) or not isinstance(current, int) or current < 1:
        raise ContractError("state.round must be a positive integer")
    existing_control = state.get("masterpiece_control")
    if isinstance(existing_control, dict) and existing_control.get("qualified_repeats"):
        raise ContractError("cannot prepare a fresh anchor after repeat qualification started")
    if round_number is None:
        existing_plan = state.get("next_round_plan")
        planned = existing_plan.get("round") if isinstance(existing_plan, dict) else None
        round_number = planned if planned in {current, current + 1} else current
    if (
        isinstance(round_number, bool)
        or not isinstance(round_number, int)
        or round_number not in {current, current + 1}
    ):
        raise ContractError("fresh round must be state.round or its immediate successor")
    state.pop("masterpiece_control", None)
    state["consecutive_zero_rounds"] = 0
    state["next_round_plan"] = {
        "round": round_number,
        "mode": "fresh_sweep",
        "status": "READY",
    }
    atomic_json(state_path, state)
    return state


def activate_anchor(
    state_path: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    root: Path | str,
) -> dict[str, Any]:
    state_path, anchor_path = Path(state_path), Path(anchor_path)
    root = _require_repository_root(root)
    validate_current_audit_coverage(root)
    state_path = _require_canonical_state_path(root, state_path, "anchor activation")
    validate_canonical_state(root, state_path)
    state = require_object(read_json(state_path), "state")
    if blocking_known_open(state):
        raise ContractError("known_open blocks anchor activation")
    validate_reconciliation(reconciliation_path, root)
    anchor = validate_anchor(anchor_path)
    snapshot = require_clean_snapshot(
        root, explicit_paths=anchor_source_paths(anchor)
    )
    source_digests = {
        item["path"]: item["sha256"] for item in snapshot["manifest"]
    }
    if (
        audit_input_fingerprint(source_digests)
        != anchor["origin"]["audit_input_fingerprint"]
    ):
        raise ContractError("active anchor differs from the current audit inputs")
    plan = require_object(state.get("next_round_plan"), "state.next_round_plan")
    current_round = state.get("round")
    if isinstance(current_round, bool) or not isinstance(current_round, int):
        raise ContractError("state.round must be an integer")
    round_number = plan.get("round")
    if (
        plan.get("mode") != "fresh_sweep"
        or plan.get("status") != "READY"
        or isinstance(round_number, bool)
        or not isinstance(round_number, int)
        or round_number not in {current_round, current_round + 1}
    ):
        raise ContractError("anchor activation requires the supported READY fresh_sweep plan")
    origin_dispatch = read_json(
        Path(anchor["origin"]["evidence_root"])
        / anchor["origin"]["dispatch"]["path"]
    )
    if origin_dispatch.get("round") != round_number:
        raise ContractError("fresh anchor dispatch round differs from the planned round")
    prior_control = state.get("masterpiece_control")
    if isinstance(prior_control, dict) and prior_control.get("qualified_repeats"):
        raise ContractError("cannot replace an anchor after repeat qualification started")
    control: dict[str, Any] = {}
    state["masterpiece_control"] = control
    control["active_anchor"] = {
        "path": str(anchor_path.resolve()),
        "sha256": sha256_file(anchor_path),
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": anchor["question_fingerprint"],
        "first_repeat_round": round_number,
    }
    control["r122_reconciliation"] = {
        "path": str(Path(reconciliation_path).resolve()),
        "sha256": sha256_file(reconciliation_path),
    }
    control["qualified_repeats"] = []
    control["status"] = "ANCHOR_ACTIVE"
    state["consecutive_zero_rounds"] = 0
    state["round"] = round_number
    state["next_round_plan"] = {
        "round": round_number,
        "mode": "repeat_sweep",
        "anchor_path": str(anchor_path.resolve()),
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": anchor["question_fingerprint"],
        "status": "READY",
    }
    atomic_json(state_path, state)
    return state


def advance_round(
    state_path: Path | str,
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    lock_dir: Path | str,
) -> dict[str, Any]:
    """Validate, append one exact repeat, and atomically publish the next plan."""
    root = _require_repository_root(root)
    validate_current_audit_coverage(root)
    state_path = _require_canonical_state_path(root, state_path, "round advancement")
    validate_canonical_state(root, state_path)
    round_dir = require_real_directory(round_dir, "round advancement directory")
    anchor_path = require_real_file(anchor_path, "round advancement anchor")
    reconciliation_path = require_real_file(
        reconciliation_path, "round advancement reconciliation"
    )
    expected_lock = (round_dir.parent / ".run-round.lock").resolve()
    if Path(lock_dir).resolve() != expected_lock:
        raise ContractError(f"round advancement must use the finalize lock {expected_lock}")
    with ExclusiveLock(expected_lock):
        state = require_object(read_json(state_path), "state")
        if blocking_known_open(state):
            raise ContractError("known_open blocks round advancement")
        active_plan = require_object(state.get("next_round_plan"), "state.next_round_plan")
        if (
            active_plan.get("mode") != "repeat_sweep"
            or active_plan.get("status") != "READY"
            or active_plan.get("round") != state.get("round")
        ):
            raise ContractError("round advancement requires the exact READY repeat plan")
        receipt = validate_qualification_receipt(
            root, round_dir, anchor_path, reconciliation_path, state_path
        )
        anchor = validate_anchor(anchor_path)
        control = require_object(state.get("masterpiece_control"), "state.masterpiece_control")
        active = require_object(control.get("active_anchor"), "state.masterpiece_control.active_anchor")
        if (
            active.get("anchor_id") != anchor["anchor_id"]
            or active.get("question_fingerprint") != anchor["question_fingerprint"]
            or active.get("sha256") != sha256_file(anchor_path)
        ):
            raise ContractError("state active anchor differs from qualification anchor")
        current_round = state.get("round")
        if receipt.get("round") != current_round:
            raise ContractError("qualification round does not equal state.round")
        repeats = control.get("qualified_repeats")
        if not isinstance(repeats, list):
            raise ContractError("qualified_repeats must be an array")
        first_round = active.get("first_repeat_round")
        if isinstance(first_round, bool) or not isinstance(first_round, int):
            raise ContractError("active anchor lacks its first repeat round")
        if len(repeats) >= 2:
            raise ContractError("the active anchor already has two qualified repeats")
        expected_previous = list(range(first_round, current_round))
        if len(repeats) != len(expected_previous):
            raise ContractError("qualified repeat history length is not derived from the anchor")
        for expected_round, previous in zip(expected_previous, repeats):
            previous = require_object(previous, "qualified repeat history entry")
            previous_round_dir = Path(
                require_nonempty_string(previous.get("round_dir"), "qualified repeat round_dir")
            )
            previous_receipt = previous_round_dir / "_qualification.json"
            historical = validate_historical_qualification_receipt(
                previous_round_dir, anchor_path, reconciliation_path
            )
            if (
                previous.get("round") != expected_round
                or previous.get("question_fingerprint") != anchor["question_fingerprint"]
                or not previous_receipt.is_file()
                or previous.get("qualification_sha256") != sha256_file(previous_receipt)
                or historical.get("round") != expected_round
                or previous.get("matrix_fingerprint")
                != historical["dispatch"]["matrix_fingerprint"]
                or previous.get("source_fingerprint")
                != historical["source"]["pre_fingerprint"]
            ):
                raise ContractError("qualified repeat history is missing, nonconsecutive, or stale")
        if any(item.get("round") == current_round for item in repeats if isinstance(item, dict)):
            raise ContractError("this repeat round was already recorded")
        if repeats and repeats[-1].get("round") != current_round - 1:
            raise ContractError("qualified repeat rounds are not consecutive")
        if repeats and repeats[-1].get("question_fingerprint") != anchor["question_fingerprint"]:
            raise ContractError("qualified repeats do not share the exact frozen question")
        repeats.append(
            {
                "round": current_round,
                "round_dir": str(round_dir.resolve()),
                "question_fingerprint": anchor["question_fingerprint"],
                "matrix_fingerprint": receipt["dispatch"]["matrix_fingerprint"],
                "source_fingerprint": receipt["source"]["pre_fingerprint"],
                "qualification_sha256": sha256_file(round_dir / "_qualification.json"),
            }
        )
        state["consecutive_zero_rounds"] = len(repeats)
        state["round"] = current_round + 1
        state["next_round_plan"] = {
            "round": current_round + 1,
            "mode": "repeat_sweep",
            "anchor_path": str(anchor_path.resolve()),
            "anchor_id": anchor["anchor_id"],
            "question_fingerprint": anchor["question_fingerprint"],
            "status": "COMPLETE" if len(repeats) >= 2 else "READY",
        }
        control["status"] = "COMPLETE" if len(repeats) >= 2 else "ANCHOR_ACTIVE"
        atomic_json(state_path, state)
        return state


def validate_masterpiece_state(
    state_path: Path | str,
    root: Path | str,
    *,
    require_complete: bool = True,
) -> dict[str, Any]:
    """Revalidate the anchor, reconciliation, and every durable repeat receipt."""
    root = _require_repository_root(root)
    validate_current_audit_coverage(root)
    state_path = _require_canonical_state_path(
        root, state_path, "masterpiece validation"
    )
    validate_canonical_state(root, state_path)
    state = require_object(read_json(state_path), "state")
    if blocking_known_open(state):
        raise ContractError("known_open blocks masterpiece validation")
    control = require_object(state.get("masterpiece_control"), "state.masterpiece_control")
    require_exact_keys(
        control,
        {"active_anchor", "r122_reconciliation", "qualified_repeats", "status"},
        "state.masterpiece_control",
    )
    active = require_object(control.get("active_anchor"), "masterpiece active_anchor")
    require_exact_keys(
        active,
        {
            "path",
            "sha256",
            "anchor_id",
            "question_fingerprint",
            "first_repeat_round",
        },
        "masterpiece active_anchor",
    )
    reconciliation_binding = require_object(
        control.get("r122_reconciliation"), "masterpiece reconciliation"
    )
    anchor_path, _ = _absolute_file_binding(
        {"path": active.get("path"), "sha256": active.get("sha256")},
        "masterpiece active anchor",
    )
    reconciliation_path, _ = _absolute_file_binding(
        reconciliation_binding, "masterpiece reconciliation"
    )
    anchor = validate_anchor(anchor_path)
    reconciliation = validate_reconciliation(reconciliation_path, root)
    if (
        active.get("anchor_id") != anchor["anchor_id"]
        or active.get("question_fingerprint") != anchor["question_fingerprint"]
    ):
        raise ContractError("masterpiece active anchor identity is stale")
    first_round = active.get("first_repeat_round")
    if isinstance(first_round, bool) or not isinstance(first_round, int):
        raise ContractError("masterpiece active anchor lacks first_repeat_round")
    repeats = control.get("qualified_repeats")
    if not isinstance(repeats, list) or len(repeats) > 2:
        raise ContractError("masterpiece qualified repeat inventory is invalid")
    for index, raw in enumerate(repeats):
        entry = require_object(raw, f"masterpiece repeat {index}")
        require_exact_keys(
            entry,
            {
                "round",
                "round_dir",
                "question_fingerprint",
                "matrix_fingerprint",
                "source_fingerprint",
                "qualification_sha256",
            },
            f"masterpiece repeat {index}",
        )
        expected_round = first_round + index
        round_dir = require_real_directory(Path(
            require_nonempty_string(entry["round_dir"], f"masterpiece repeat {index}.round_dir")
        ), f"masterpiece repeat {index} round directory")
        historical = validate_historical_qualification_receipt(
            round_dir, anchor_path, reconciliation_path
        )
        if (
            entry["round"] != expected_round
            or entry["question_fingerprint"] != anchor["question_fingerprint"]
            or entry["qualification_sha256"]
            != sha256_file(round_dir / "_qualification.json")
            or entry["matrix_fingerprint"]
            != historical["dispatch"]["matrix_fingerprint"]
            or entry["source_fingerprint"]
            != historical["source"]["pre_fingerprint"]
            or historical["reconciliation"]["receipts_fingerprint"]
            != reconciliation.get("receipts_fingerprint")
        ):
            raise ContractError("masterpiece repeat history is nonconsecutive or stale")
    if state.get("consecutive_zero_rounds") != len(repeats):
        raise ContractError("masterpiece zero streak is not derived from repeat evidence")
    if state.get("round") != first_round + len(repeats):
        raise ContractError("masterpiece round is not derived from repeat evidence")
    plan = require_object(state.get("next_round_plan"), "state.next_round_plan")
    require_exact_keys(
        plan,
        {
            "round",
            "mode",
            "anchor_path",
            "anchor_id",
            "question_fingerprint",
            "status",
        },
        "state.next_round_plan",
    )
    if (
        plan.get("round") != state["round"]
        or plan.get("mode") != "repeat_sweep"
        or plan.get("anchor_path") != str(anchor_path)
        or plan.get("anchor_id") != anchor["anchor_id"]
        or plan.get("question_fingerprint") != anchor["question_fingerprint"]
        or plan.get("status") != ("COMPLETE" if len(repeats) == 2 else "READY")
    ):
        raise ContractError("masterpiece next plan is not derived from repeat evidence")
    if require_complete and len(repeats) != 2:
        raise ContractError("masterpiece requires two consecutive qualified repeats")
    if control.get("status") != ("COMPLETE" if len(repeats) == 2 else "ANCHOR_ACTIVE"):
        raise ContractError("masterpiece control status is not derived from repeat evidence")
    if (
        reconciliation.get("kind") == RECONCILIATION_ROLL_FORWARD_KIND
        and repeats
        and any(
            validate_historical_qualification_receipt(
                Path(entry["round_dir"]), anchor_path, reconciliation_path
            )["finalization_lock"]["path"]
            != reconciliation.get("lock_namespace")
            for entry in repeats
        )
    ):
        raise ContractError("masterpiece repeats changed the transition lock namespace")
    return state


def _print_result(value: Any) -> None:
    print(json.dumps(value, sort_keys=True, indent=2))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    importer = commands.add_parser(
        "import-lanes",
        help="content-address archived L00..L50 candidates into non-terminal drafts",
    )
    importer.add_argument("--inputs", required=True)
    importer.add_argument("--drafts", required=True)
    importer.add_argument("--round", type=int, default=122)

    fleet_importer = commands.add_parser(
        "import-fleet",
        help="content-address only terminal findings from the archived R122 directory fleet",
    )
    fleet_importer.add_argument("--outputs", required=True)
    fleet_importer.add_argument("--output", required=True)
    fleet_importer.add_argument("--round", type=int, default=122)

    lane = commands.add_parser("validate-lane", help="validate one content-bound lane receipt")
    lane.add_argument("--input", required=True)
    lane.add_argument("--receipt", required=True)
    lane.add_argument("--root", required=True)
    lane.add_argument("--round", type=int, default=122)

    fleet = commands.add_parser(
        "validate-fleet", help="validate the exact 66-item supplemental fleet receipt"
    )
    fleet.add_argument("--input", required=True)
    fleet.add_argument("--receipt", required=True)
    fleet.add_argument("--root", required=True)
    fleet.add_argument("--round", type=int, default=122)

    reducer = commands.add_parser(
        "reduce-lanes",
        help="atomically reduce L00..L50 plus all 66 terminal fleet candidates",
    )
    reducer.add_argument("--inputs", required=True)
    reducer.add_argument("--receipts", required=True)
    reducer.add_argument("--supplemental-input", required=True)
    reducer.add_argument("--supplemental-receipt", required=True)
    reducer.add_argument("--root", required=True)
    reducer.add_argument("--output", required=True)
    reducer.add_argument("--round", type=int, default=122)

    roll_forward = commands.add_parser(
        "roll-forward-reconciliation",
        help="append one contiguous verified repair transition to immutable R122 evidence",
    )
    for name in (
        "root",
        "reconciliation",
        "findings",
        "verification-plan",
        "evidence-dir",
        "lock-dir",
        "output",
    ):
        roll_forward.add_argument(f"--{name}", required=True)
    roll_forward.add_argument("--origin-correction")

    origin_correction = commands.add_parser(
        "create-origin-correction",
        help="derive a content-addressed correction for the uniform R122 source anomaly",
    )
    origin_correction.add_argument("--reconciliation", required=True)
    origin_correction.add_argument("--root", required=True)
    origin_correction.add_argument("--output", required=True)

    check_origin_correction = commands.add_parser("validate-origin-correction")
    check_origin_correction.add_argument("--correction", required=True)
    check_origin_correction.add_argument("--reconciliation", required=True)
    check_origin_correction.add_argument("--root", required=True)

    candidate_inventory = commands.add_parser(
        "create-candidate-inventory",
        help="derive the exact R123 plus terminal R124 takeover candidate inventory",
    )
    candidate_inventory.add_argument("--r123-candidates", required=True)
    candidate_inventory.add_argument("--clause-recovery", required=True)
    candidate_inventory.add_argument("--output", required=True)

    check_candidate_inventory = commands.add_parser("validate-candidate-inventory")
    check_candidate_inventory.add_argument("inventory")

    validate_roll_forward = commands.add_parser(
        "validate-reconciliation",
        help="validate v2 historical evidence or its contiguous roll-forward wrapper",
    )
    validate_roll_forward.add_argument("--reconciliation", required=True)
    validate_roll_forward.add_argument("--root", required=True)

    partition = commands.add_parser(
        "create-partition",
        help="expand every manifest angle into a clean-source <=40-file matrix",
    )
    for name in (
        "root",
        "reachable",
        "angles-manifest",
        "self-review-ref",
        "prompt",
        "output",
    ):
        partition.add_argument(f"--{name}", required=True)

    check_partition = commands.add_parser("validate-partition")
    check_partition.add_argument("--plan", required=True)
    check_partition.add_argument("--root", required=True)

    check_state = commands.add_parser(
        "validate-state",
        help="validate committed canonical state before trusting its round plan",
    )
    check_state.add_argument("--root", required=True)

    check_control = commands.add_parser(
        "validate-control-inputs",
        help="validate committed canonical state, ledger, and current coverage",
    )
    check_control.add_argument("--root", required=True)

    ledger = commands.add_parser("bootstrap-ledger", help="write a v2 ledger from an exact <=40-file partition")
    ledger.add_argument("--root", required=True)
    ledger.add_argument("--dispatch", required=True)
    ledger.add_argument("--reachable", required=True)
    ledger.add_argument("--output", required=True)
    ledger.add_argument("--round-dir")

    anchor = commands.add_parser("freeze-anchor", help="freeze a round-independent prompt/task/verification anchor")
    anchor.add_argument("--root", required=True)
    anchor.add_argument("--dispatch", required=True)
    anchor.add_argument("--reachable", required=True)
    anchor.add_argument("--prompt", required=True)
    anchor.add_argument("--verification-plan", required=True)
    anchor.add_argument("--output", required=True)
    anchor.add_argument("--round-dir")

    check_anchor = commands.add_parser("validate-anchor")
    check_anchor.add_argument("anchor")

    compare = commands.add_parser("compare-repeat")
    compare.add_argument("--dispatch", required=True)
    compare.add_argument("--anchor", required=True)

    qualify = commands.add_parser("qualify", help="run central verification under an exclusive finalize lock")
    for name in ("root", "round-dir", "anchor", "reconciliation", "state", "lock-dir"):
        qualify.add_argument(f"--{name}", required=True)

    check = commands.add_parser("validate-qualification")
    for name in ("root", "round-dir", "anchor", "reconciliation", "state"):
        check.add_argument(f"--{name}", required=True)

    activate = commands.add_parser("activate-anchor")
    for name in ("state", "anchor", "reconciliation", "root"):
        activate.add_argument(f"--{name}", required=True)

    prepare = commands.add_parser(
        "prepare-fresh", help="atomically normalize state to a supported fresh sweep"
    )
    prepare.add_argument("--state", required=True)
    prepare.add_argument("--root", required=True)
    prepare.add_argument("--round", type=int)

    advance = commands.add_parser("advance-round")
    for name in ("state", "root", "round-dir", "anchor", "reconciliation", "lock-dir"):
        advance.add_argument(f"--{name}", required=True)
    validate_masterpiece = commands.add_parser(
        "validate-masterpiece",
        help="replay the final anchor, reconciliation, and two repeat receipts",
    )
    validate_masterpiece.add_argument("--state", required=True)
    validate_masterpiece.add_argument("--root", required=True)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "import-lanes":
            result = import_lane_drafts(args.inputs, args.drafts, round_number=args.round)
        elif args.command == "import-fleet":
            result = import_fleet_candidates(
                args.outputs, args.output, round_number=args.round
            )
        elif args.command == "validate-lane":
            result = validate_lane_receipt(args.input, args.receipt, args.root, expected_round=args.round)
        elif args.command == "validate-fleet":
            result = validate_fleet_receipt(
                args.input, args.receipt, args.root, expected_round=args.round
            )
        elif args.command == "reduce-lanes":
            result = reduce_lanes(
                args.inputs,
                args.receipts,
                args.supplemental_input,
                args.supplemental_receipt,
                args.root,
                args.output,
                round_number=args.round,
            )
        elif args.command == "roll-forward-reconciliation":
            result = write_reconciliation_transition(
                args.root,
                args.reconciliation,
                args.findings,
                args.verification_plan,
                args.evidence_dir,
                args.lock_dir,
                args.output,
                args.origin_correction,
            )
        elif args.command == "create-origin-correction":
            result = create_origin_correction(
                args.reconciliation, args.root, args.output
            )
        elif args.command == "validate-origin-correction":
            result = validate_origin_correction(
                args.correction, args.reconciliation, args.root
            )
        elif args.command == "create-candidate-inventory":
            result = create_candidate_inventory(
                args.r123_candidates, args.clause_recovery, args.output
            )
        elif args.command == "validate-candidate-inventory":
            result = validate_candidate_inventory(args.inventory)
        elif args.command == "validate-reconciliation":
            result = validate_reconciliation(args.reconciliation, args.root)
        elif args.command == "create-partition":
            result = create_partition_plan(
                args.root,
                args.reachable,
                args.angles_manifest,
                args.self_review_ref,
                args.prompt,
                args.output,
            )
        elif args.command == "validate-partition":
            result = validate_partition_plan(args.plan, args.root)
        elif args.command == "validate-state":
            result = validate_canonical_state(args.root)
        elif args.command == "validate-control-inputs":
            result = validate_control_inputs(args.root)
        elif args.command == "bootstrap-ledger":
            result = bootstrap_ledger(
                args.dispatch,
                args.reachable,
                args.output,
                expected_root=args.root,
                round_dir=args.round_dir,
            )
        elif args.command == "freeze-anchor":
            result = freeze_anchor(
                args.dispatch,
                args.reachable,
                args.prompt,
                args.verification_plan,
                args.output,
                expected_root=args.root,
                round_dir=args.round_dir,
            )
        elif args.command == "validate-anchor":
            result = validate_anchor(args.anchor)
        elif args.command == "compare-repeat":
            result = compare_repeat(args.dispatch, args.anchor)
        elif args.command == "qualify":
            result = write_qualification(
                args.root,
                args.round_dir,
                args.anchor,
                args.reconciliation,
                args.state,
                args.lock_dir,
            )
        elif args.command == "validate-qualification":
            result = validate_qualification_receipt(
                args.root, args.round_dir, args.anchor, args.reconciliation, args.state
            )
        elif args.command == "activate-anchor":
            result = activate_anchor(args.state, args.anchor, args.reconciliation, args.root)
        elif args.command == "prepare-fresh":
            result = prepare_fresh_state(
                args.state, args.root, round_number=args.round
            )
        elif args.command == "advance-round":
            result = advance_round(
                args.state,
                args.root,
                args.round_dir,
                args.anchor,
                args.reconciliation,
                args.lock_dir,
            )
        elif args.command == "validate-masterpiece":
            result = validate_masterpiece_state(args.state, args.root)
        else:  # pragma: no cover - argparse makes this unreachable
            raise ContractError(f"unsupported command {args.command}")
        _print_result(result)
        return 0
    except (ContractError, OSError, UnicodeError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
