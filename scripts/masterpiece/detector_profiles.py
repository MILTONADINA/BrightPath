"""Candidate v3 detector provider profiles; no profile is admitted by default.

A profile is an exact, reviewable capability statement. Discovery and preflight
cannot grant graph authority; the graph must bind a reviewed registry entry.
"""

from __future__ import annotations

import hashlib
import json
import re
import stat
import subprocess
from pathlib import Path
from typing import Any

PROFILE_VERSION = 3
PROFILE_KIND = "MASTERPIECE_DETECTOR_PROVIDER_PROFILE"
REGISTRY_KIND = "MASTERPIECE_REVIEWED_DETECTOR_PROFILES"
CLAUDE_ADAPTER = "CLAUDE_CODE_STREAM_JSON_COMPAT_V1"
CANONICAL_REGISTRY = "scripts/masterpiece/detector-provider-profiles.json"
_MAX_PROBE_BYTES = 4096
_DISABLED = (
    "CLAUDE_CODE_DISABLE_AUTO_MEMORY",
    "CLAUDE_CODE_DISABLE_CLAUDE_MDS",
    "CLAUDE_CODE_DISABLE_ORG_MEMORY",
    "CLAUDE_CODE_DISABLE_HOOK_FORWARDING",
    "CLAUDE_CODE_DISABLE_PLUGIN_FORWARDING",
    "CLAUDE_CODE_SKIP_PLUGIN_MCP_SERVERS",
    "CLAUDE_CODE_DISABLE_BUNDLED_SKILLS",
    "CLAUDE_CODE_DISABLE_POLICY_SKILLS",
    "CLAUDE_CODE_DISABLE_WORKFLOWS",
    "CLAUDE_CODE_DISABLE_CRON",
    "CLAUDE_CODE_DISABLE_BACKGROUND_TASKS",
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
    "CLAUDE_CODE_DISABLE_HOME_SETTINGS_SEED",
    "CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING",
    "CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL",
)


class ProfileError(ValueError):
    """A provider candidate or observation failed a closed profile boundary."""


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def digest(value: Any) -> str:
    return hashlib.sha256(canonical_bytes(value)).hexdigest()


def _canonical_dir(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value:
        raise ProfileError(f"{label} must be an absolute canonical directory")
    path = Path(value)
    if not path.is_absolute() or not path.is_dir() or str(path.resolve()) != value:
        raise ProfileError(f"{label} must be an absolute canonical directory")
    return value


def expected_argv(model: str, effort: str) -> list[str]:
    """Closed grammar reused from the measured Claude production invocation."""
    return [
        "{sealed_executable}", "-p", "--output-format", "stream-json",
        "--verbose", "--model", model, "--permission-mode", "dontAsk",
        "--setting-sources", "", "--tools", "",
        "--no-session-persistence", "--json-schema", "{output_schema_json}",
        "--effort", effort, "--permission-prompts", "none", "--mcp-config",
        '{"mcpServers":{}}', "--strict-mcp-config",
        "--disable-slash-commands", "--system-prompt-snapshot", "off",
        "--add-dir", "{cwd}",
    ]


def expected_environment(auth_context: dict[str, Any]) -> dict[str, str]:
    _canonical_dir(auth_context.get("home"), "profile auth home")
    user = auth_context.get("user")
    if not isinstance(user, str) or re.fullmatch(r"[A-Za-z_][A-Za-z_0-9.-]*", user) is None:
        raise ProfileError("profile auth user is invalid")
    environment = {
        "HOME": auth_context["home"], "USER": user, "LANG": "C",
        "LC_ALL": "C", "NO_COLOR": "1",
        "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin", "TERM": "dumb",
    }
    config_dir = auth_context.get("config_dir")
    if config_dir is not None:
        environment["CLAUDE_CONFIG_DIR"] = _canonical_dir(
            config_dir, "profile Claude config directory"
        )
    environment.update({name: "1" for name in _DISABLED})
    return environment


def profile_id(profile: dict[str, Any]) -> str:
    return digest({key: value for key, value in profile.items() if key != "profile_id"})


def validate_candidate(profile: Any) -> dict[str, Any]:
    """Validate a version-specific candidate, without admitting it for runs."""
    if not isinstance(profile, dict) or set(profile) != {
        "schema_version", "kind", "provider", "event_protocol", "cli_version",
        "model", "canonical_model", "context_window_tokens", "max_output_tokens",
        "model_metadata_source", "model_metadata_retrieved",
        "input_token_limit", "helper_models", "reasoning_effort", "auth_context",
        "argv_template", "environment", "profile_id",
    }:
        raise ProfileError("detector profile keys are not exact")
    if profile["schema_version"] != PROFILE_VERSION or profile["kind"] != PROFILE_KIND:
        raise ProfileError("detector profile schema is not v3")
    if profile["provider"] != "ANTHROPIC_CLAUDE_CODE" or profile["event_protocol"] != CLAUDE_ADAPTER:
        raise ProfileError("detector profile uses an unreviewed adapter")
    if not isinstance(profile["cli_version"], str) or re.fullmatch(
        r"[0-9]+\.[0-9]+\.[0-9]+ \(Claude Code\)", profile["cli_version"]
    ) is None:
        raise ProfileError("detector profile CLI version is invalid")
    for name in ("model", "canonical_model"):
        if not isinstance(profile[name], str) or re.fullmatch(r"claude-[a-z0-9.-]+", profile[name]) is None:
            raise ProfileError(f"detector profile {name} is invalid")
    official_source = ("https://platform.claude.com/docs/en/models/"
                       f"{profile['model'].removeprefix('claude-')}/overview")
    if profile["model_metadata_source"] != official_source:
        raise ProfileError("detector profile official model source is invalid")
    if not isinstance(profile["model_metadata_retrieved"], str) or re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}", profile["model_metadata_retrieved"]
    ) is None:
        raise ProfileError("detector profile model retrieval date is invalid")
    for name in ("context_window_tokens", "max_output_tokens", "input_token_limit"):
        value = profile[name]
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ProfileError(f"detector profile {name} is invalid")
    # The current Blueprint renderer/plan is pinned to a 272K input ceiling.
    # Raising it is a separate governed change, not a version compatibility fix.
    if not (profile["input_token_limit"] <= 272_000 and
            profile["input_token_limit"] < profile["context_window_tokens"] and
            profile["max_output_tokens"] < profile["context_window_tokens"]):
        raise ProfileError("detector profile token limits are unsafe")
    helpers = profile["helper_models"]
    if not isinstance(helpers, list) or any(
        not isinstance(item, str) or re.fullmatch(r"claude-[a-z0-9.-]+", item) is None
        for item in helpers
    ) or len(helpers) != len(set(helpers)) or profile["model"] in helpers:
        raise ProfileError("detector profile helper models are invalid")
    if profile["reasoning_effort"] not in {"low", "medium", "high", "xhigh"}:
        raise ProfileError("detector profile effort is unsupported")
    auth = profile["auth_context"]
    if not isinstance(auth, dict) or set(auth) != {"mode", "home", "user", "config_dir"}:
        raise ProfileError("detector profile auth context is not exact")
    if auth["mode"] != "CLAUDE_OAUTH_KEYCHAIN":
        raise ProfileError("detector profile auth mode is unreviewed")
    expected_env = expected_environment(auth)
    if profile["environment"] != expected_env:
        raise ProfileError("detector profile environment changed")
    if profile["argv_template"] != expected_argv(profile["model"], profile["reasoning_effort"]):
        raise ProfileError("detector profile argv changed")
    if profile["profile_id"] != profile_id(profile):
        raise ProfileError("detector profile identity is stale")
    return profile


def validate_registry(registry: Any) -> dict[str, Any]:
    if not isinstance(registry, dict) or set(registry) != {
        "schema_version", "kind", "profiles"
    }:
        raise ProfileError("detector profile registry shape changed")
    if registry["schema_version"] != 1 or registry["kind"] != REGISTRY_KIND:
        raise ProfileError("detector profile registry is unreviewed")
    entries = registry["profiles"]
    if not isinstance(entries, list):
        raise ProfileError("detector profile registry profiles are invalid")
    for entry in entries:
        validate_candidate(entry)
    if len(entries) != len({entry["profile_id"] for entry in entries}):
        raise ProfileError("detector profile registry duplicates an identity")
    return registry


def validate_admitted(profile: Any, registry: Any) -> dict[str, Any]:
    """Require an exact registry entry; caller must bind canonical tracked bytes."""
    profile = validate_candidate(profile)
    registry = validate_registry(registry)
    matches = [entry for entry in registry["profiles"]
               if entry["profile_id"] == profile["profile_id"]]
    if len(matches) != 1 or matches[0] != profile:
        raise ProfileError("detector profile is not exactly admitted")
    return profile


def preflight(executable: Path | str, expected_sha256: str, profile: Any) -> dict[str, str]:
    """No-model version/auth check under the exact selected child environment."""
    profile = validate_candidate(profile)
    path = Path(executable)
    if not path.is_absolute() or str(path.resolve()) != str(path):
        raise ProfileError("detector executable path is not canonical")
    before = path.stat()
    if not stat.S_ISREG(before.st_mode) or not before.st_mode & stat.S_IXUSR:
        raise ProfileError("detector executable is not a regular executable")
    actual_sha256 = hashlib.sha256(path.read_bytes()).hexdigest()
    if actual_sha256 != expected_sha256:
        raise ProfileError("detector executable digest changed")
    environment = expected_environment(profile["auth_context"])
    for argv, label in (([str(path), "--version"], "version"),
                        ([str(path), "auth", "status", "--json"], "authentication")):
        result = subprocess.run(argv, env=environment, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, check=False)
        if result.returncode != 0 or len(result.stdout) + len(result.stderr) > _MAX_PROBE_BYTES:
            raise ProfileError(f"detector {label} probe failed")
        if label == "version":
            if result.stdout.decode("utf-8", "strict").strip() != profile["cli_version"] or result.stderr:
                raise ProfileError("detector observed CLI version differs from profile")
        else:
            try:
                status = json.loads(result.stdout)
            except (UnicodeError, json.JSONDecodeError) as error:
                raise ProfileError("detector authentication status is invalid") from error
            if not isinstance(status, dict) or status.get("loggedIn") is not True:
                raise ProfileError("detector child context is not authenticated")
    after = path.stat()
    if (before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns) != (
        after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns
    ) or hashlib.sha256(path.read_bytes()).hexdigest() != actual_sha256:
        raise ProfileError("detector executable changed during preflight")
    return {"profile_id": profile["profile_id"], "executable_path": str(path),
            "executable_sha256": actual_sha256, "version": profile["cli_version"],
            "authentication": "OBSERVED_AUTHENTICATED"}


CANDIDATE_CONTRACT_KIND = "MASTERPIECE_DETECTOR_PROFILE_CANDIDATE"


def create_candidate_contract(
    profile: Any, registry: Any, observation: Any
) -> dict[str, Any]:
    """Bind reviewed profile and no-model preflight; never authorize a run."""
    profile = validate_admitted(profile, registry)
    if not isinstance(observation, dict) or set(observation) != {
        "profile_id", "executable_path", "executable_sha256", "version", "authentication"
    }:
        raise ProfileError("detector preflight observation shape changed")
    if observation["profile_id"] != profile["profile_id"] or observation["version"] != profile["cli_version"]:
        raise ProfileError("detector preflight profile binding changed")
    if observation["authentication"] != "OBSERVED_AUTHENTICATED":
        raise ProfileError("detector child authentication was not observed")
    if not isinstance(observation["executable_sha256"], str) or re.fullmatch(
        r"[0-9a-f]{64}", observation["executable_sha256"]
    ) is None:
        raise ProfileError("detector preflight executable digest is invalid")
    executable = observation["executable_path"]
    if not isinstance(executable, str) or not Path(executable).is_absolute() or str(Path(executable).resolve()) != executable:
        raise ProfileError("detector preflight executable path is not canonical")
    contract = {
        "schema_version": PROFILE_VERSION,
        "kind": CANDIDATE_CONTRACT_KIND,
        "profile": profile,
        "reviewed_registry_sha256": digest(registry),
        "preflight": observation,
        "authority": "PREFLIGHT_ONLY_NOT_RUNNABLE",
    }
    contract["contract_id"] = digest(contract)
    return contract


def validate_candidate_contract(contract: Any, registry: Any) -> dict[str, Any]:
    if not isinstance(contract, dict) or set(contract) != {
        "schema_version", "kind", "profile", "reviewed_registry_sha256",
        "preflight", "authority", "contract_id"
    }:
        raise ProfileError("detector profile candidate contract keys are not exact")
    if contract["schema_version"] != PROFILE_VERSION or contract["kind"] != CANDIDATE_CONTRACT_KIND:
        raise ProfileError("detector profile candidate contract is not v3")
    if contract["reviewed_registry_sha256"] != digest(registry):
        raise ProfileError("detector profile registry binding changed")
    expected = create_candidate_contract(contract["profile"], registry, contract["preflight"])
    if contract != expected:
        raise ProfileError("detector profile candidate contract changed")
    return contract


def runtime_protocol(profile: Any) -> str:
    """Unique policy key; the profile's event_protocol names its grammar family."""
    profile = validate_candidate(profile)
    return f"{CLAUDE_ADAPTER}:{profile['profile_id']}"
