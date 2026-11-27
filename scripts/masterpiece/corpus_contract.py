#!/usr/bin/env python3
"""Exact corpus classification and byte-segmentation for masterpiece detectors.

The detector may only receive bytes classified as ``semantic``.  Every other
source is represented by a digest and a named replay control.  A sealed
contract pins the complete classified inventory, so a newly tracked path is a
contract change even when it happens to match an existing selector.
"""

from __future__ import annotations

import fnmatch
import base64
import hashlib
import json
import re
from pathlib import Path, PurePosixPath
from typing import Any, Callable, Iterable, Mapping


SCHEMA_VERSION = 1
KIND = "MASTERPIECE_CORPUS_CONTRACT"
PRIMARY_CLASSES = (
    "semantic",
    "mechanically-derived",
    "historical-control",
    "opaque",
)
SEMANTIC_ANGLES = tuple(f"c{number}" for number in range(1, 10))
# Executable/compiled source takes precedence over filename class selectors.
# Generated source is still implementation; freshness does not prove its logic.
REVIEWABLE_SOURCE_SUFFIXES = frozenset({
    ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".dart", ".py",
    ".sh", ".bash", ".sql", ".swift", ".kt", ".kts", ".java",
    ".c", ".h", ".cc", ".cpp", ".m", ".mm", ".rs", ".go",
})
SEGMENT_TARGET_BYTES = 48_000
SPEC_CLAUSE_RE = re.compile(r"^###\s+(INV-[A-Z0-9-]+)\s+", re.MULTILINE)
SECRET_PATH_PATTERNS = (
    "**/.env",
    "**/.env.*",
    "**/*credential*",
    "**/*secret*",
    "**/*.pem",
    "**/*.p12",
    "**/*.pfx",
    "**/*.key",
    "**/service-account*.json",
)
SECRET_BYTE_PATTERNS = (
    re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    re.compile(rb"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}"),
    re.compile(rb"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(rb"\bgh[pousr]_[A-Za-z0-9]{24,}\b"),
)
PUBLIC_ROOT_ENV_KEYS = frozenset(
    {
        "BACKEND_URL",
        "FRONTEND_URL",
        "PORT",
        "VITE_API_BASE_URL",
        "VITE_API_URL",
        "VITE_APP_VERSION",
        "VITE_ENABLE_ANALYTICS",
        "VITE_ENABLE_AXE_AUTO",
        "VITE_ENABLE_OFFLINE_MODE",
        "VITE_ENABLE_PWA",
        "VITE_ENV",
        "VITE_SANDBOX",
        "VITE_SENTRY_DSN",
        "VITE_SENTRY_ENVIRONMENT",
        "VITE_SUPABASE_ANON_KEY",
        "VITE_SUPABASE_PROJECT_ID",
        "VITE_SUPABASE_URL",
    }
)


class CorpusContractError(ValueError):
    """The source inventory cannot be admitted under the sealed contract."""


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_value(value: Any) -> str:
    return sha256_bytes(canonical_bytes(value))


def _normalized_path(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value:
        raise CorpusContractError(f"{label} must be a non-empty string")
    path = PurePosixPath(value)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != value:
        raise CorpusContractError(f"{label} is not a normalized repository path")
    return value


def _matches(path: str, selector: Mapping[str, Any], label: str) -> bool:
    if set(selector) != {"include", "exclude"}:
        raise CorpusContractError(f"{label} must contain exact include/exclude keys")
    includes = selector["include"]
    excludes = selector["exclude"]
    if (
        not isinstance(includes, list)
        or not includes
        or not isinstance(excludes, list)
        or any(not isinstance(item, str) or not item for item in [*includes, *excludes])
        or len(includes) != len(set(includes))
        or len(excludes) != len(set(excludes))
    ):
        raise CorpusContractError(f"{label} selectors are invalid")
    return any(fnmatch.fnmatchcase(path, pattern) for pattern in includes) and not any(
        fnmatch.fnmatchcase(path, pattern) for pattern in excludes
    )


def _is_reviewable_source(path: str) -> bool:
    parts = PurePosixPath(path).parts
    # An environment payload named .env.ts is not TypeScript source.
    if any(part == ".env" or part.startswith(".env.") for part in parts):
        return False
    return PurePosixPath(path).suffix.lower() in REVIEWABLE_SOURCE_SUFFIXES


def _looks_secret(path: str, payload: bytes) -> bool:
    if not _is_reviewable_source(path) and any(
        fnmatch.fnmatchcase("/" + path, pattern) for pattern in SECRET_PATH_PATTERNS
    ):
        return True
    return any(pattern.search(payload) is not None for pattern in SECRET_BYTE_PATTERNS)


def _validate_public_root_env(payload: bytes) -> dict[str, Any]:
    """Prove the tracked root env contains only approved public configuration.

    Errors intentionally name only the key/line, never the rejected value.
    """
    try:
        text = payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise CorpusContractError("tracked root .env is not UTF-8") from error
    values: dict[str, str] = {}
    for line_number, raw in enumerate(text.splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        matched = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)=(.*)", raw)
        if matched is None:
            raise CorpusContractError(
                f"tracked root .env line {line_number} is not KEY=value"
            )
        key, value = matched.groups()
        if key not in PUBLIC_ROOT_ENV_KEYS:
            raise CorpusContractError(
                f"tracked root .env key is not approved public configuration: {key}"
            )
        if key in values:
            raise CorpusContractError(f"tracked root .env duplicates key: {key}")
        if not value or "\x00" in value or "\n" in value or "\r" in value:
            raise CorpusContractError(f"tracked root .env has invalid value for key: {key}")
        upper = key.upper()
        if any(token in upper for token in ("SECRET", "PASSWORD", "PRIVATE", "SERVICE_ROLE")):
            raise CorpusContractError(
                f"tracked root .env key is secret-bearing by policy: {key}"
            )
        if any(pattern.search(value.encode()) for pattern in SECRET_BYTE_PATTERNS):
            raise CorpusContractError(
                f"tracked root .env value is secret-shaped for key: {key}"
            )
        safe_placeholder = bool(
            re.fullmatch(
                r"(?i)(?:[a-z0-9_-]*(?:anon|supabase|key|public|example|placeholder)[a-z0-9_-]*|\*{3,}[a-z0-9_-]*\*{3,})",
                value,
            )
        )
        if key == "VITE_SUPABASE_ANON_KEY" and not safe_placeholder:
            pieces = value.split(".")
            if len(pieces) != 3:
                raise CorpusContractError(
                    "tracked root .env Supabase anon key is not a JWT"
                )
            try:
                decoded = base64.urlsafe_b64decode(
                    pieces[1] + "=" * (-len(pieces[1]) % 4)
                )
                claims = json.loads(decoded)
            except (ValueError, json.JSONDecodeError) as error:
                raise CorpusContractError(
                    "tracked root .env Supabase anon key claims are invalid"
                ) from error
            if not isinstance(claims, dict) or claims.get("role") != "anon":
                raise CorpusContractError(
                    "tracked root .env Supabase key is not explicitly anon"
                )
        elif key == "VITE_SENTRY_DSN":
            if not safe_placeholder and not re.fullmatch(
                r"https://[^\s/@:]+@[^\s/]+/.+", value
            ):
                raise CorpusContractError(
                    "tracked root .env Sentry DSN is not a public HTTPS DSN"
                )
        elif key == "PORT":
            if not value.isdigit() or not 1 <= int(value) <= 65535:
                raise CorpusContractError("tracked root .env PORT is invalid")
        elif key.startswith("VITE_ENABLE_") or key == "VITE_SANDBOX":
            if value.lower() not in {"0", "1", "false", "true"}:
                raise CorpusContractError(
                    f"tracked root .env boolean is invalid for key: {key}"
                )
        elif key.endswith("URL") or key.endswith("_URL"):
            if not re.fullmatch(r"https?://[^\s]+", value):
                raise CorpusContractError(
                    f"tracked root .env URL is invalid for key: {key}"
                )
        values[key] = value
    if set(values) != PUBLIC_ROOT_ENV_KEYS:
        missing = sorted(PUBLIC_ROOT_ENV_KEYS - set(values))
        raise CorpusContractError(
            f"tracked root .env public key inventory is incomplete: {missing[:3]}"
        )
    keys = sorted(values)
    return {
        "policy": "TRACKED_PUBLIC_ENV_ALLOWLIST_AND_SECRET_SHAPE_V1",
        "key_count": len(keys),
        "keys_sha256": sha256_value(keys),
        "redaction": "VALUES_NEVER_EMITTED",
    }


def extract_spec_clauses(spec_bytes: bytes) -> list[str]:
    try:
        text = spec_bytes.decode("utf-8")
    except UnicodeDecodeError as error:
        raise CorpusContractError("platform invariant specification is not UTF-8") from error
    clauses = SPEC_CLAUSE_RE.findall(text)
    if not clauses or len(clauses) != len(set(clauses)):
        raise CorpusContractError("platform invariant clause inventory is empty or duplicate")
    return clauses


def default_clause_to_lens(spec_bytes: bytes) -> dict[str, list[str]]:
    """Mechanically seed the complete clause map; review may widen mappings."""
    prefixes = (
        (("INV-MONEY-", "INV-BILLING-", "INV-PAYMENT-"), "c1"),
        (("INV-TENANT-", "INV-TENANCY-", "INV-AUTH-", "INV-AUTHZ-", "INV-SEC-"), "c2"),
        (("INV-OFFLINE-", "INV-SYNC-", "INV-QUEUE-", "INV-CONC-"), "c3"),
        (("INV-EDGE-", "INV-WRITE-"), "c4"),
        (("INV-UI-", "INV-UX-", "INV-PORTAL-"), "c5"),
        (("INV-DB-", "INV-TIME-", "INV-ATOMIC-"), "c6"),
        (("INV-API-", "INV-CONTRACT-"), "c7"),
        (("INV-I18N-", "INV-MOBILE-", "INV-A11Y-"), "c8"),
    )
    result: dict[str, list[str]] = {}
    for clause in extract_spec_clauses(spec_bytes):
        owner = "c9"
        for candidates, angle in prefixes:
            if clause.startswith(candidates):
                owner = angle
                break
        result[clause] = [owner]
    return result


def validate_manifest(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise CorpusContractError("corpus contract must be an object")
    expected = {
        "schema_version",
        "kind",
        "class_selectors",
        "semantic_lenses",
        "replay_controls",
        "historical_entries",
        "source_inventory",
        "specification",
        "lifecycle",
        "clause_to_lens",
        "contract_id",
    }
    if set(value) != expected:
        raise CorpusContractError("corpus contract keys are not exact")
    if value["schema_version"] != SCHEMA_VERSION or value["kind"] != KIND:
        raise CorpusContractError("unsupported corpus contract schema")
    selectors = value["class_selectors"]
    if not isinstance(selectors, dict) or set(selectors) != set(PRIMARY_CLASSES):
        raise CorpusContractError("corpus primary class selectors are not exact")
    for primary in PRIMARY_CLASSES:
        _matches("__selector_validation__", selectors[primary], f"class {primary}")
    lenses = value["semantic_lenses"]
    if not isinstance(lenses, dict) or tuple(lenses) != SEMANTIC_ANGLES:
        raise CorpusContractError("semantic lens inventory must be ordered c1 through c9")
    for angle in SEMANTIC_ANGLES:
        _matches("__selector_validation__", lenses[angle], f"lens {angle}")
    controls = value["replay_controls"]
    if not isinstance(controls, dict) or set(controls) != set(PRIMARY_CLASSES[1:]):
        raise CorpusContractError("non-semantic replay-control inventory is not exact")
    for primary, control in controls.items():
        if (
            not isinstance(control, dict)
            or set(control) != {"id", "command", "guarantee"}
            or any(not isinstance(item, str) or not item for item in control.values())
        ):
            raise CorpusContractError(f"replay control {primary} is invalid")
    historical_entries = value["historical_entries"]
    if not isinstance(historical_entries, list):
        raise CorpusContractError("historical entry registry must be an array")
    historical_paths: list[str] = []
    for index, entry in enumerate(historical_entries):
        label = f"historical entry {index}"
        if not isinstance(entry, dict) or set(entry) != {
            "path",
            "sha256",
            "status",
            "authoritative_successors",
            "retention_reason",
            "non_normative_proof",
            "non_executable_proof",
        }:
            raise CorpusContractError(f"{label} shape is invalid")
        historical_paths.append(_normalized_path(entry["path"], f"{label}.path"))
        if not isinstance(entry["sha256"], str) or not re.fullmatch(
            r"[0-9a-f]{64}", entry["sha256"]
        ):
            raise CorpusContractError(f"{label}.sha256 is invalid")
        if entry["status"] not in {"superseded", "retained-history"}:
            raise CorpusContractError(f"{label}.status is invalid")
        for field in ("retention_reason",):
            if not isinstance(entry[field], str) or not entry[field].strip():
                raise CorpusContractError(f"{label}.{field} must be non-empty")
        successors = entry["authoritative_successors"]
        if not isinstance(successors, list):
            raise CorpusContractError(f"{label}.authoritative_successors is invalid")
        successor_paths: list[str] = []
        for successor_index, successor in enumerate(successors):
            if not isinstance(successor, dict) or set(successor) != {"path", "sha256"}:
                raise CorpusContractError(
                    f"{label}.authoritative_successors[{successor_index}] is invalid"
                )
            successor_paths.append(
                _normalized_path(
                    successor["path"],
                    f"{label}.authoritative_successors[{successor_index}].path",
                )
            )
            if not isinstance(successor["sha256"], str) or not re.fullmatch(
                r"[0-9a-f]{64}", successor["sha256"]
            ):
                raise CorpusContractError(
                    f"{label}.authoritative_successors[{successor_index}].sha256 is invalid"
                )
        if successor_paths != sorted(set(successor_paths)):
            raise CorpusContractError(f"{label} successors must be sorted and unique")
        if entry["status"] == "superseded" and not successors:
            raise CorpusContractError(
                f"{label} must name its authoritative successor"
            )
        if entry["status"] == "retained-history" and successors:
            raise CorpusContractError(
                f"{label} retained-history status cannot claim a successor"
            )
        if entry["non_normative_proof"] != "HISTORICAL_BANNER_WITH_SUCCESSOR_V1":
            raise CorpusContractError(f"{label}.non_normative_proof is unsupported")
        if entry["non_executable_proof"] != "UNREFERENCED_MARKDOWN_CONTROL_V1":
            raise CorpusContractError(f"{label}.non_executable_proof is unsupported")
    if historical_paths != sorted(historical_paths) or len(historical_paths) != len(
        set(historical_paths)
    ):
        raise CorpusContractError(
            "historical entry registry must be sorted and path-unique"
        )
    inventory = value["source_inventory"]
    if not isinstance(inventory, dict) or set(inventory) != {
        "count",
        "paths_sha256",
        "classified_sha256",
        "class_counts",
        "lens_counts",
    }:
        raise CorpusContractError("corpus source inventory binding is invalid")
    for name in ("count",):
        if isinstance(inventory[name], bool) or not isinstance(inventory[name], int) or inventory[name] < 1:
            raise CorpusContractError(f"corpus source inventory {name} is invalid")
    for name in ("paths_sha256", "classified_sha256"):
        if not isinstance(inventory[name], str) or not re.fullmatch(r"[0-9a-f]{64}", inventory[name]):
            raise CorpusContractError(f"corpus source inventory {name} is invalid")
    if (
        not isinstance(inventory["class_counts"], dict)
        or set(inventory["class_counts"]) != set(PRIMARY_CLASSES)
        or not isinstance(inventory["lens_counts"], dict)
        or tuple(inventory["lens_counts"]) != SEMANTIC_ANGLES
    ):
        raise CorpusContractError("corpus source count maps are not exact")
    for count in [*inventory["class_counts"].values(), *inventory["lens_counts"].values()]:
        if isinstance(count, bool) or not isinstance(count, int) or count < 0:
            raise CorpusContractError("corpus source count is invalid")
    for label in ("specification", "lifecycle"):
        binding = value[label]
        if (
            not isinstance(binding, dict)
            or set(binding) != {"path", "sha256"}
            or not re.fullmatch(r"[0-9a-f]{64}", str(binding.get("sha256", "")))
        ):
            raise CorpusContractError(f"corpus {label} binding is invalid")
        _normalized_path(binding["path"], f"corpus {label} path")
    clause_map = value["clause_to_lens"]
    if not isinstance(clause_map, dict) or not clause_map:
        raise CorpusContractError("clause-to-lens map is empty")
    for clause, mapped in clause_map.items():
        if not re.fullmatch(r"INV-[A-Z0-9-]+", clause):
            raise CorpusContractError("clause-to-lens contains an invalid clause id")
        if (
            not isinstance(mapped, list)
            or not mapped
            or len(mapped) != len(set(mapped))
            or any(angle not in SEMANTIC_ANGLES for angle in mapped)
        ):
            raise CorpusContractError(f"clause-to-lens entry {clause} is invalid")
    expected_id = sha256_value({key: item for key, item in value.items() if key != "contract_id"})
    if value["contract_id"] != expected_id:
        raise CorpusContractError("corpus contract identity is stale")
    return value


def classify_inventory(
    manifest: Mapping[str, Any],
    paths: Iterable[str],
    payload_for: Callable[[str], bytes],
) -> list[dict[str, Any]]:
    selectors = manifest["class_selectors"]
    lenses = manifest["semantic_lenses"]
    historical = {entry["path"]: entry for entry in manifest["historical_entries"]}
    rows: list[dict[str, Any]] = []
    for index, raw_path in enumerate(sorted(set(paths))):
        path = _normalized_path(raw_path, f"source path {index}")
        payload = payload_for(path)
        secret = _looks_secret(path, payload)
        matches = [
            primary
            for primary in PRIMARY_CLASSES
            if _matches(path, selectors[primary], f"class {primary}")
        ]
        if _is_reviewable_source(path):
            # A selector may classify non-code assets, but may not hide code.
            # Secret-bearing code therefore fails the check below, even when a
            # filename selector would otherwise make it opaque. No bytes are
            # returned to the semantic prompt builder on that failure.
            matches = ["semantic"]
        if secret and "opaque" not in matches:
            raise CorpusContractError(
                f"secret-bearing source is not opaque: {path}"
            )
        if len(matches) != 1:
            raise CorpusContractError(
                f"source path must match exactly one primary class: {path} ({matches})"
            )
        primary = matches[0]
        angle = None
        if primary == "historical-control":
            entry = historical.get(path)
            if entry is None:
                raise CorpusContractError(
                    f"historical source lacks explicit authority registration: {path}"
                )
            if entry["sha256"] != sha256_bytes(payload):
                raise CorpusContractError(
                    f"historical source authority digest is stale: {path}"
                )
            if not path.endswith(".md") or payload.startswith(b"#!"):
                raise CorpusContractError(
                    f"historical source is not inert Markdown data: {path}"
                )
            banner = payload[:2048].decode("utf-8", errors="strict")
            if "HISTORICAL" not in banner or not any(
                successor["path"] in banner
                or Path(successor["path"]).name in banner
                or "-".join(Path(successor["path"]).stem.split("-")[:2]) in banner
                for successor in entry["authoritative_successors"]
            ):
                raise CorpusContractError(
                    f"historical source lacks a visible successor banner: {path}"
                )
        if primary == "semantic":
            if secret:
                raise CorpusContractError(
                    f"secret-bearing source cannot enter semantic prompts: {path}"
                )
            try:
                payload.decode("utf-8")
            except UnicodeDecodeError as error:
                raise CorpusContractError(
                    f"non-UTF-8 semantic source must be classified opaque: {path}"
                ) from error
            owners = [
                candidate
                for candidate in SEMANTIC_ANGLES
                if _matches(path, lenses[candidate], f"lens {candidate}")
            ]
            if len(owners) != 1:
                raise CorpusContractError(
                    f"semantic source must have exactly one c1-c9 owner: {path} ({owners})"
                )
            angle = owners[0]
        row: dict[str, Any] = {
            "path": path,
            "sha256": sha256_bytes(payload),
            "bytes": len(payload),
            "primary_class": primary,
            "semantic_lens": angle,
        }
        if primary != "semantic":
            row["replay_control"] = manifest["replay_controls"][primary]["id"]
        if path == ".env":
            if primary != "opaque":
                raise CorpusContractError("tracked root .env must remain opaque")
            row["policy_evidence"] = _validate_public_root_env(payload)
        rows.append(row)
    selected_historical = {
        row["path"] for row in rows if row["primary_class"] == "historical-control"
    }
    if selected_historical != set(historical):
        missing = sorted(set(historical) - selected_historical)
        raise CorpusContractError(
            f"historical registry contains an absent or non-historical path: {missing[:3]}"
        )
    by_path = {row["path"]: row for row in rows}
    for entry in historical.values():
        for successor in entry["authoritative_successors"]:
            row = by_path.get(successor["path"])
            if (
                row is None
                or row["primary_class"] != "semantic"
                or row["sha256"] != successor["sha256"]
            ):
                raise CorpusContractError(
                    "historical successor is absent, stale, or non-semantic: "
                    f"{successor['path']}"
                )
        needle = entry["path"].encode("utf-8")
        executable_references = []
        for row in rows:
            candidate = row["path"]
            if row["primary_class"] != "semantic" or candidate == entry["path"]:
                continue
            if candidate == "scripts/masterpiece/corpus-contract.json":
                continue
            if not (
                candidate.startswith("scripts/")
                or candidate.startswith(".github/workflows/")
                or candidate.endswith("package.json")
                or candidate.endswith("Makefile")
                or candidate.endswith("Dockerfile")
                or candidate.endswith("vercel.json")
            ):
                continue
            if needle in payload_for(candidate):
                executable_references.append(candidate)
        if executable_references:
            raise CorpusContractError(
                f"historical source is referenced by executable control inputs: "
                f"{entry['path']} ({executable_references[:3]})"
            )
    return rows


def inventory_binding(rows: list[dict[str, Any]]) -> dict[str, Any]:
    class_counts = {primary: 0 for primary in PRIMARY_CLASSES}
    lens_counts = {angle: 0 for angle in SEMANTIC_ANGLES}
    for row in rows:
        class_counts[row["primary_class"]] += 1
        if row["semantic_lens"] is not None:
            lens_counts[row["semantic_lens"]] += 1
    return {
        "count": len(rows),
        "paths_sha256": sha256_value([row["path"] for row in rows]),
        "classified_sha256": sha256_value(rows),
        "class_counts": class_counts,
        "lens_counts": lens_counts,
    }


def replay_contract(
    manifest: Mapping[str, Any],
    paths: Iterable[str],
    payload_for: Callable[[str], bytes],
    spec_bytes: bytes,
    lifecycle_bytes: bytes,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    manifest = validate_manifest(dict(manifest))
    if sha256_bytes(spec_bytes) != manifest["specification"]["sha256"]:
        raise CorpusContractError("platform invariant specification binding is stale")
    if sha256_bytes(lifecycle_bytes) != manifest["lifecycle"]["sha256"]:
        raise CorpusContractError("masterpiece lifecycle binding is stale")
    clauses = extract_spec_clauses(spec_bytes)
    if set(manifest["clause_to_lens"]) != set(clauses):
        missing = sorted(set(clauses) - set(manifest["clause_to_lens"]))
        extra = sorted(set(manifest["clause_to_lens"]) - set(clauses))
        raise CorpusContractError(
            f"clause-to-lens map is incomplete (missing={missing[:3]}, extra={extra[:3]})"
        )
    rows = classify_inventory(manifest, paths, payload_for)
    binding = inventory_binding(rows)
    if binding != manifest["source_inventory"]:
        raise CorpusContractError("classified source inventory differs from the sealed contract")
    return rows, binding


def seal_manifest(
    value: Mapping[str, Any],
    paths: Iterable[str],
    payload_for: Callable[[str], bytes],
    *,
    specification_path: str,
    specification_bytes: bytes,
    lifecycle_path: str,
    lifecycle_bytes: bytes,
    clause_to_lens: Mapping[str, list[str]],
) -> dict[str, Any]:
    """Return a canonical contract with mechanically derived content pins."""
    candidate = dict(value)
    candidate["schema_version"] = SCHEMA_VERSION
    candidate["kind"] = KIND
    candidate["specification"] = {
        "path": _normalized_path(specification_path, "specification path"),
        "sha256": sha256_bytes(specification_bytes),
    }
    candidate["lifecycle"] = {
        "path": _normalized_path(lifecycle_path, "lifecycle path"),
        "sha256": sha256_bytes(lifecycle_bytes),
    }
    clauses = extract_spec_clauses(specification_bytes)
    normalized_map = {clause: list(clause_to_lens[clause]) for clause in clauses if clause in clause_to_lens}
    if set(normalized_map) != set(clauses):
        missing = sorted(set(clauses) - set(normalized_map))
        raise CorpusContractError(
            f"cannot seal an incomplete clause-to-lens map: {missing[:3]}"
        )
    candidate["clause_to_lens"] = normalized_map
    resealed_history = []
    for raw in candidate.get("historical_entries", []):
        entry = dict(raw)
        entry["sha256"] = sha256_bytes(payload_for(entry["path"]))
        entry["authoritative_successors"] = [
            {
                "path": successor["path"],
                "sha256": sha256_bytes(payload_for(successor["path"])),
            }
            for successor in entry.get("authoritative_successors", [])
        ]
        resealed_history.append(entry)
    resealed_history.sort(key=lambda entry: entry["path"])
    candidate["historical_entries"] = resealed_history
    candidate["source_inventory"] = {
        "count": 1,
        "paths_sha256": "0" * 64,
        "classified_sha256": "0" * 64,
        "class_counts": {primary: 0 for primary in PRIMARY_CLASSES},
        "lens_counts": {angle: 0 for angle in SEMANTIC_ANGLES},
    }
    candidate["contract_id"] = "0" * 64
    # Validate selector/control shape before deriving the inventory.  Identity
    # and inventory pins are deliberately provisional at this point.
    provisional_id = sha256_value(
        {key: item for key, item in candidate.items() if key != "contract_id"}
    )
    candidate["contract_id"] = provisional_id
    validate_manifest(candidate)
    rows = classify_inventory(candidate, paths, payload_for)
    candidate["source_inventory"] = inventory_binding(rows)
    candidate["contract_id"] = sha256_value(
        {key: item for key, item in candidate.items() if key != "contract_id"}
    )
    return validate_manifest(candidate)


def split_utf8_segments(path: str, payload: bytes, target_bytes: int = SEGMENT_TARGET_BYTES) -> list[dict[str, Any]]:
    """Split exact bytes on UTF-8/line boundaries and bind reconstruction metadata."""
    _normalized_path(path, "segment source path")
    if isinstance(target_bytes, bool) or not isinstance(target_bytes, int) or target_bytes < 1024:
        raise CorpusContractError("segment target must be an integer of at least 1024 bytes")
    try:
        payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise CorpusContractError(f"semantic source is not UTF-8: {path}") from error
    if not payload:
        boundaries = [(0, 0)]
    else:
        boundaries: list[tuple[int, int]] = []
        start = 0
        while start < len(payload):
            hard_end = min(len(payload), start + target_bytes)
            end = hard_end
            if hard_end < len(payload):
                newline = payload.rfind(b"\n", start + 1, hard_end + 1)
                if newline > start:
                    end = newline + 1
                else:
                    while end > start:
                        try:
                            payload[start:end].decode("utf-8")
                            break
                        except UnicodeDecodeError:
                            end -= 1
                    if end == start:
                        end = hard_end
                        while end < len(payload):
                            end += 1
                            try:
                                payload[start:end].decode("utf-8")
                                break
                            except UnicodeDecodeError:
                                continue
            boundaries.append((start, end))
            start = end
    file_sha = sha256_bytes(payload)
    count = len(boundaries)
    segments = []
    for index, (start, end) in enumerate(boundaries):
        segment = payload[start:end]
        segment_id = f"{path}::bytes[{start}:{end}]"
        segments.append(
            {
                "unit_id": segment_id,
                "path": path,
                "file_sha256": file_sha,
                "start": start,
                "end": end,
                "index": index,
                "count": count,
                "sha256": sha256_bytes(segment),
                "bytes": len(segment),
            }
        )
    if b"".join(payload[item["start"] : item["end"]] for item in segments) != payload:
        raise CorpusContractError(f"segment reconstruction failed: {path}")
    return segments


def validate_segments(path: str, payload: bytes, segments: Any) -> list[dict[str, Any]]:
    if not isinstance(segments, list) or not segments:
        raise CorpusContractError(f"semantic source has no segments: {path}")
    expected_start = 0
    file_sha = sha256_bytes(payload)
    count = len(segments)
    normalized = []
    for position, raw in enumerate(segments):
        if not isinstance(raw, dict) or set(raw) != {
            "unit_id", "path", "file_sha256", "start", "end", "index", "count", "sha256", "bytes"
        }:
            raise CorpusContractError(f"segment {path}[{position}] shape is invalid")
        if (
            raw["path"] != path
            or raw["file_sha256"] != file_sha
            or raw["index"] != position
            or raw["count"] != count
            or raw["start"] != expected_start
            or isinstance(raw["end"], bool)
            or not isinstance(raw["end"], int)
            or raw["end"] < raw["start"]
            or raw["end"] > len(payload)
            or raw["unit_id"] != f"{path}::bytes[{raw['start']}:{raw['end']}]"
        ):
            raise CorpusContractError(f"segment {path}[{position}] range binding is invalid")
        chunk = payload[raw["start"] : raw["end"]]
        if raw["bytes"] != len(chunk) or raw["sha256"] != sha256_bytes(chunk):
            raise CorpusContractError(f"segment {path}[{position}] digest is stale")
        chunk.decode("utf-8")
        expected_start = raw["end"]
        normalized.append(raw)
    if expected_start != len(payload):
        raise CorpusContractError(f"segment ranges do not reconstruct {path}")
    return normalized
