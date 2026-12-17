#!/usr/bin/env python3
"""Mutation-sensitive tests for the pinned detector execution contract.

A SEPARATE MODULE, deliberately: these tests were composed inside
test_control_plane.py in earlier rounds and live here so the detector contract
keeps its own focused suite.

EVERY TEST HERE IS HERMETIC AND NOTHING SKIPS:
  * a fake `security` shim, injected through the probe's explicit
    security_executable= seam and pinned in the contract by sha256 exactly like
    the detector CLI binary;
  * a synthetic OAuth blob shaped like the measured one whose token fields are
    the literal REDACTED-NOT-A-TOKEN - no real credential byte is read, written
    or required;
  * tempdir authentication homes, never /Users/milton;
  * Codex AND Claude contracts BUILT IN-TEST from fake CLIs, never read from
    a machine-local path.
There is no skipUnless, no skipIf and no environment-gated test: a gate that
skips is a vacuous gate.  Real-host probing happens through real contract
creation and strict validation, not through a CI-collected test.

Run with: python3 -m unittest scripts.masterpiece.test_detector_contract
"""

from __future__ import annotations

import copy
import json
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import control_plane as control  # noqa: E402

# The RETAINED Codex protocol fixture.  It lives in test_control_plane.py, which
# this change leaves byte-identical; importing it keeps exactly one definition
# of the historical fake detector.
from test_control_plane import FAKE_DETECTOR  # noqa: E402


def _claude_line(event):
    return control.canonical_bytes(event) + b"\n"


def _claude_stream(events):
    return b"".join(_claude_line(event) for event in events)


def _copy(event, **changes):
    clone = copy.deepcopy(event)
    for key, value in changes.items():
        if value is control:          # sentinel: delete the key
            clone.pop(key, None)
        else:
            clone[key] = value
    return clone


CLAUDE_INIT = {
    "type": "system", "subtype": "init", "cwd": "/tmp/sealed",
    "session_id": "s", "tools": ["StructuredOutput"], "mcp_servers": [],
    "model": "claude-opus-5", "permissionMode": "dontAsk", "slash_commands": [],
    "apiKeySource": "none", "claude_code_version": "2.1.270",
    "output_style": "default", "agents": [], "skills": [], "plugins": [],
    "capabilities": [], "analytics_disabled": True,
    "product_feedback_disabled": True, "uuid": "a", "messaging_socket_path": "/x",
    "fast_mode_state": "off", "fast_mode_disabled_reason": "sdk_opt_in_required",
}
CLAUDE_ASSISTANT = {
    "type": "assistant", "message": {"role": "assistant", "content": []},
    "parent_tool_use_id": None, "session_id": "s", "uuid": "c",
    "timestamp": "2026-09-14T05:41:12.000Z", "request_id": "r",
}
CLAUDE_USER = {
    "type": "user", "message": {"role": "user", "content": [
        {"tool_use_id": "t", "type": "tool_result", "content": "ok"}]},
    "parent_tool_use_id": None, "session_id": "s", "uuid": "u",
    "timestamp": "2026-09-14T05:41:12.000Z", "tool_use_result": "ok",
}
CLAUDE_RATE_LIMIT = {
    "type": "rate_limit_event",
    "rate_limit_info": {"status": "allowed", "resetsAt": 1,
                        "rateLimitType": "five_hour",
                        "overageStatus": "rejected", "overageDisabledReason": "x",
                        "isUsingOverage": False, "unifiedWindows": {}},
    "uuid": "d", "session_id": "s",
}
CLAUDE_USAGE = {
    "input_tokens": 2, "cache_creation_input_tokens": 491,
    "cache_read_input_tokens": 1639, "output_tokens": 96,
    "output_tokens_details": {"thinking_tokens": 43},
    "server_tool_use": {"web_search_requests": 0},
    "service_tier": "standard", "cache_creation": {},
    "inference_geo": "not_available", "iterations": [], "speed": "standard",
}
CLAUDE_MODEL_USAGE = {"claude-opus-5": {
    "inputTokens": 2, "outputTokens": 96, "cacheReadInputTokens": 1639,
    "cacheCreationInputTokens": 491, "webSearchRequests": 0, "costUSD": 0.008,
    "contextWindow": 1000000, "maxOutputTokens": 64000, "thinkingTokens": 43,
    "canonicalModel": "claude-opus-5", "provider": "firstParty", "costBasis": "list",
}}
CLAUDE_RESULT = {
    "type": "result", "subtype": "success", "is_error": False,
    "structured_output": {"ok": True}, "result": '{"ok":true}',
    "usage": CLAUDE_USAGE, "modelUsage": CLAUDE_MODEL_USAGE, "num_turns": 2,
    "permission_denials": [], "session_id": "s", "duration_ms": 1,
    "duration_api_ms": 1, "total_cost_usd": 0.008, "stop_reason": "tool_use",
    "terminal_reason": "completed", "fast_mode_state": "off",
    "fast_mode_disabled_reason": "sdk_opt_in_required", "subagent_stats": {},
    "api_error_status": None, "uuid": "b", "queued_turn_count": 0,
    "result_index": 0, "ttft_ms": 1, "ttft_stream_ms": 1,
    "time_to_request_ms": 1, "first_content_frame_ms": 1,
}
CLAUDE_GOOD = [CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_USER, CLAUDE_RATE_LIMIT, CLAUDE_RESULT]

CODEX_GOOD = [
    {"type": "thread.started", "thread_id": "t"},
    {"type": "turn.started"},
    {"type": "turn.completed", "usage": {
        "input_tokens": 1, "cached_input_tokens": 0, "cache_write_input_tokens": 0,
        "output_tokens": 1, "reasoning_output_tokens": 0, "total_tokens": 2,
        "codex_rollout_budget_units": 0}},
]


class DetectorClaudeProtocolTests(unittest.TestCase):
    """Hostile fixtures for the re-pinned Claude detector event protocol."""

    def summarize(self, events, **kwargs):
        kwargs.setdefault("require_success", True)
        return control._detector_event_summary(
            _claude_stream(events), "claude stream",
            event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL, **kwargs)

    def refuses(self, events, *, expected, **kwargs):
        """Every refusal names the gate it proves, never just the type.

        `expected` is keyword-only with NO default, so a refusal test that does
        not say which gate it is proving will not even construct.  Each message
        below was MEASURED from the gate itself, not guessed.
        """
        with self.assertRaisesRegex(control.ContractError, expected):
            self.summarize(events, **kwargs)

    # --- the measured happy path ------------------------------------------
    def test_detector_claude_accepts_the_measured_event_stream(self):
        summary = self.summarize(CLAUDE_GOOD)
        self.assertEqual(summary["protocol"], "CLAUDE_CODE_STREAM_JSON_2_1_270_V1")
        self.assertEqual(summary["structured_output"], {"ok": True})
        self.assertEqual(summary["usage"]["shape"], "CLAUDE_RESULT_USAGE_V1")
        self.assertEqual(summary["terminal_type"], "result")
        self.assertEqual(summary["rate_limit"]["status"], "allowed")

    def test_detector_claude_admits_thinking_and_absent_rate_limit(self):
        thinking = {"type": "system", "subtype": "thinking_tokens",
                    "estimated_tokens": 50, "estimated_tokens_delta": 50,
                    "session_id": "s", "uuid": "t"}
        summary = self.summarize(
            [CLAUDE_INIT, thinking, CLAUDE_ASSISTANT, CLAUDE_USER, CLAUDE_RESULT])
        self.assertIsNone(summary["rate_limit"])

    def test_detector_claude_admits_rate_limit_at_any_position(self):
        # MEASURED: index 1 in one run and index 6 in another, so position is
        # recorded, never gated.
        self.summarize([CLAUDE_INIT, CLAUDE_RATE_LIMIT, CLAUDE_ASSISTANT,
                        CLAUDE_USER, CLAUDE_RESULT])

    # --- terminal / ordering ----------------------------------------------
    def test_detector_claude_refuses_a_missing_result_event(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_USER],
                     expected='claude\\ stream\\ is\\ missing\\ its\\ required\\ init/result\\ sequence')

    def test_detector_claude_refuses_an_event_after_its_terminal(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT, CLAUDE_ASSISTANT],
                     expected='claude\\ stream\\ contains\\ an\\ event\\ after\\ its\\ terminal')

    def test_detector_claude_refuses_two_result_events(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT, CLAUDE_RESULT],
                     expected='claude\\ stream\\ contains\\ an\\ event\\ after\\ its\\ terminal')

    def test_detector_claude_refuses_a_missing_system_init(self):
        self.refuses([CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\ emits\\ an\\ assistant\\ turn\\ before\\ init')

    def test_detector_claude_refuses_two_system_init_events(self):
        self.refuses([CLAUDE_INIT, CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT],
                     expected='claude\\ stream\\ has\\ an\\ out\\-of\\-order\\ system\\ init')

    def test_detector_claude_refuses_a_stream_with_no_assistant_turn(self):
        self.refuses([CLAUDE_INIT, CLAUDE_RESULT], expected='claude\\ stream\\ produced\\ no\\ assistant\\ turn')

    def test_detector_claude_refuses_a_repeated_rate_limit_event(self):
        self.refuses([CLAUDE_INIT, CLAUDE_RATE_LIMIT, CLAUDE_RATE_LIMIT,
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\ repeats\\ its\\ rate\\-limit\\ event')

    def test_detector_claude_refuses_a_throttled_rate_limit_status(self):
        info = copy.deepcopy(CLAUDE_RATE_LIMIT)
        info["rate_limit_info"]["status"] = "rejected"
        self.refuses([CLAUDE_INIT, info, CLAUDE_ASSISTANT, CLAUDE_RESULT],
                     expected='claude\\ stream\\ ran\\ under\\ a\\ throttled\\ subscription\\ window')

    def test_detector_claude_refuses_an_unknown_event_type(self):
        self.refuses([CLAUDE_INIT, {"type": "tool_progress"}, CLAUDE_RESULT],
                     expected='claude\\ stream\\[1\\]\\ has\\ an\\ unknown\\ Claude\\ event\\ type')

    def test_detector_claude_refuses_a_non_tool_result_user_turn(self):
        hostile = copy.deepcopy(CLAUDE_USER)
        hostile["message"]["content"] = [{"type": "text", "text": "hi"}]
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, hostile, CLAUDE_RESULT],
                     expected='claude\\ stream\\[2\\]\\ is\\ a\\ tool\\ turn,\\ not\\ a\\ structured\\ result')

    def test_detector_claude_preserves_a_valid_prefix_on_a_truncated_line(self):
        payload = _claude_stream([CLAUDE_INIT, CLAUDE_ASSISTANT]) + b'{"type":"result"'
        summary = control._detector_event_summary(
            payload, "claude stream", require_success=False,
            preserve_valid_prefix=True,
            event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertIsNotNone(summary["parse_error"])
        self.assertEqual(summary["valid_prefix_bytes"],
                         len(_claude_stream([CLAUDE_INIT, CLAUDE_ASSISTANT])))

    # --- result gates -----------------------------------------------------
    def test_detector_claude_refuses_is_error_true_on_a_success_subtype(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, is_error=True)], expected='claude\\ stream\\ lacks\\ an\\ unambiguous\\ successful\\ terminal\\ event')

    def test_detector_claude_refuses_an_error_subtype_when_success_required(self):
        for subtype in ("error_max_turns", "error_during_execution"):
            self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                          _copy(CLAUDE_RESULT, subtype=subtype)], expected='claude\\ stream\\ lacks\\ an\\ unambiguous\\ successful\\ terminal\\ event')

    def test_detector_claude_refuses_absent_or_nonobject_structured_output(self):
        for value in (control, None, "{}", []):
            self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                          _copy(CLAUDE_RESULT, structured_output=value)],
                         expected='claude\\ stream\\[2\\]\\ carries\\ no\\ structured\\ output\\ object')

    def test_detector_claude_refuses_nonempty_permission_denials(self):
        # A nonempty list means the model attempted an effect; refuse even when
        # success is not required.
        for require_success in (True, False):
            self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                          _copy(CLAUDE_RESULT, permission_denials=[{"tool": "Bash"}])],
                         require_success=require_success, expected='claude\\ stream\\[2\\]\\ attempted\\ an\\ effect\\ the\\ policy\\ denies')

    def test_detector_claude_refuses_usage_over_the_admitted_boundary(self):
        usage = copy.deepcopy(CLAUDE_USAGE)
        usage["input_tokens"] = (
            control.DETECTOR_PRICING_THRESHOLD_TOKENS
            - usage["cache_read_input_tokens"] - usage["cache_creation_input_tokens"] + 1)
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, _copy(CLAUDE_RESULT, usage=usage)],
                     expected='claude\\ stream\\[2\\]\\ crossed\\ the\\ admitted\\ input\\-token\\ boundary')

    def test_detector_claude_accepts_usage_exactly_at_the_boundary(self):
        usage = copy.deepcopy(CLAUDE_USAGE)
        usage["input_tokens"] = (
            control.DETECTOR_PRICING_THRESHOLD_TOKENS
            - usage["cache_read_input_tokens"] - usage["cache_creation_input_tokens"])
        self.summarize([CLAUDE_INIT, CLAUDE_ASSISTANT, _copy(CLAUDE_RESULT, usage=usage)])

    def test_detector_claude_refuses_an_unknown_usage_key(self):
        usage = dict(CLAUDE_USAGE, surprise_tokens=1)
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, _copy(CLAUDE_RESULT, usage=usage)],
                     expected="claude\\ stream\\[2\\]\\.usage\\ keys\\ differ\\ \\(missing=\\[\\],\\ extra=\\['surprise_tokens'\\]\\)")

    def test_detector_claude_refuses_an_unknown_result_key(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, surprise_field=1)], expected="claude\\ stream\\[2\\]\\ keys\\ differ\\ \\(missing=\\[\\],\\ extra=\\['surprise_field'\\]\\)")

    def test_detector_claude_refuses_a_missing_core_result_key(self):
        for key in ("is_error", "usage", "modelUsage", "permission_denials",
                    "subtype", "num_turns"):
            self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                          _copy(CLAUDE_RESULT, **{key: control})],
                         expected=r"keys differ \(missing=")

    def test_detector_claude_refuses_an_unadmitted_third_model(self):
        usage = dict(CLAUDE_MODEL_USAGE, **{"gpt-5.6-sol": {}})
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, modelUsage=usage)],
                     expected=r"modelUsage names an unadmitted model")

    def test_detector_claude_refuses_a_drifted_context_window(self):
        usage = copy.deepcopy(CLAUDE_MODEL_USAGE)
        usage["claude-opus-5"]["contextWindow"] = 200000
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, modelUsage=usage)], expected='claude\\ stream\\[2\\]\\ reports\\ an\\ unreviewed\\ model\\ window')

    def test_detector_claude_refuses_canonical_model_drift(self):
        usage = copy.deepcopy(CLAUDE_MODEL_USAGE)
        usage["claude-opus-5"]["canonicalModel"] = "claude-opus-5-20261101"
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, modelUsage=usage)], expected='claude\\ stream\\[2\\]\\ resolved\\ the\\ model\\ alias\\ to\\ an\\ unreviewed\\ snapshot')

    def test_detector_claude_refuses_invalid_usage_integers(self):
        for key in control.DETECTOR_CLAUDE_USAGE_INTEGER_KEYS:
            for bad in (-1, True, "12", 1.5):
                self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                              _copy(CLAUDE_RESULT, usage=dict(CLAUDE_USAGE, **{key: bad}))],
                             expected=r"\.usage\.")

    # --- system/init isolation gates --------------------------------------
    def test_detector_claude_refuses_a_leaked_api_key_source(self):
        for source in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "apiKeyHelper"):
            self.refuses([_copy(CLAUDE_INIT, apiKeySource=source),
                          CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ reports\\ a\\ leaked\\ API\\-key\\ credential\\ source')

    def test_detector_claude_refuses_a_widened_tool_surface(self):
        self.refuses([_copy(CLAUDE_INIT, tools=["StructuredOutput", "Bash"]),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ exposed\\ a\\ tool\\ surface\\ beyond\\ the\\ policy')
        self.refuses([_copy(CLAUDE_INIT, tools=["Bash"]),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ exposed\\ a\\ tool\\ surface\\ beyond\\ the\\ policy')

    def test_detector_claude_refuses_a_nonempty_mcp_surface(self):
        self.refuses([_copy(CLAUDE_INIT, mcp_servers=[{"name": "hostile"}]),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ exposed\\ a\\ nonempty\\ mcp_servers\\ surface')

    def test_detector_claude_refuses_a_relaxed_permission_mode(self):
        self.refuses([_copy(CLAUDE_INIT, permissionMode="acceptEdits"),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ ran\\ outside\\ the\\ pinned\\ permission\\ mode')

    def test_detector_claude_refuses_an_unpinned_model(self):
        self.refuses([_copy(CLAUDE_INIT, model="claude-sonnet-4-5"),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ ran\\ a\\ model\\ other\\ than\\ the\\ pinned\\ detector')

    def test_detector_claude_refuses_an_unreviewed_cli_version(self):
        self.refuses([_copy(CLAUDE_INIT, claude_code_version="2.1.271"),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected='claude\\ stream\\[0\\]\\ reports\\ an\\ unreviewed\\ CLI\\ version')

    def test_detector_claude_refuses_an_unknown_init_key(self):
        self.refuses([_copy(CLAUDE_INIT, memory_paths=[]),
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], expected="claude\\ stream\\[0\\]\\ keys\\ differ\\ \\(missing=\\[\\],\\ extra=\\['memory_paths'\\]\\)")

    # --- dispatch is real --------------------------------------------------
    def test_detector_protocol_dispatch_rejects_a_crossed_event_stream(self):
        codex_stream = b"".join(
            control.canonical_bytes(event) + b"\n" for event in CODEX_GOOD)
        with self.assertRaisesRegex(
            control.ContractError, "unknown Claude event type"
        ):
            control._detector_event_summary(
                codex_stream, "crossed", require_success=True,
                event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        with self.assertRaisesRegex(
            control.ContractError, "unknown Codex event type"
        ):
            control._detector_event_summary(
                _claude_stream(CLAUDE_GOOD), "crossed", require_success=True,
                event_protocol=control.DETECTOR_CODEX_EVENT_PROTOCOL)

    def test_detector_protocol_dispatch_rejects_an_unreviewed_protocol(self):
        with self.assertRaisesRegex(
            control.ContractError, "not a reviewed protocol"
        ):
            control._detector_event_summary(
                _claude_stream(CLAUDE_GOOD), "unknown", require_success=True,
                event_protocol="SOME_FUTURE_PROTOCOL_V9")

    def test_detector_retained_codex_grammar_is_unchanged(self):
        summary = control._detector_event_summary(
            b"".join(control.canonical_bytes(e) + b"\n" for e in CODEX_GOOD),
            "codex stream", require_success=True,
            event_protocol=control.DETECTOR_CODEX_EVENT_PROTOCOL)
        self.assertEqual(summary["protocol"], "CODEX_EXEC_NDJSON_0_153_2_V1")
        self.assertEqual(summary["terminal_type"], "turn.completed")


class DetectorClaudeCredentialTests(unittest.TestCase):
    """Gates on the CLAUDE_OAUTH_KEYCHAIN authentication binding."""

    def binding(self, **changes):
        value = {
            "mode": "CLAUDE_OAUTH_KEYCHAIN",
            "source_home": "/Users/milton",
            "source_codex_home": "/Users/milton",
            "auth_json": None,
            "keychain": {
                **control.DETECTOR_KEYCHAIN_POLICY,
                "modified": "20260913220055Z",
                "blob_sha256": "0" * 64,
                "blob_bytes": 823,
            },
            "subscription": dict(control.DETECTOR_SUBSCRIPTION_POLICY),
            "security_tool": {
                "path": control.DETECTOR_SECURITY_TOOL_PATH,
                "sha256": "0" * 64,
                "identity": {"device": 1, "inode": 1, "mode": 0o100555, "nlink": 1,
                             "uid": 0, "gid": 0, "size": 1, "mtime_ns": 1,
                             "ctime_ns": 1},
            },
        }
        for key, item in changes.items():
            value[key] = item
        return value

    def validate(self, value):
        return control._validate_detector_authentication_binding(
            value, recapture_sources=False)

    def test_detector_oauth_binding_accepts_the_measured_identity(self):
        self.assertEqual(self.validate(self.binding())["mode"], "CLAUDE_OAUTH_KEYCHAIN")

    def test_detector_oauth_binding_refuses_a_subscription_downgrade(self):
        for downgrade in ({"subscriptionType": "pro",
                           "rateLimitTier": "default_claude_max_20x"},
                          {"subscriptionType": "max",
                           "rateLimitTier": "default_claude_max_5x"}):
            with self.assertRaisesRegex(
                control.ContractError, "subscription plan drifted"
            ):
                self.validate(self.binding(subscription=downgrade))

    def test_detector_oauth_binding_refuses_keychain_identity_drift(self):
        for field in control.DETECTOR_KEYCHAIN_GATED_FIELDS:
            drifted = self.binding()
            drifted["keychain"][field] = "drifted"
            with self.assertRaisesRegex(
                control.ContractError, f"keychain identity drifted: {field}"
            ):
                self.validate(drifted)

    def test_detector_oauth_binding_tolerates_token_refresh_rotation(self):
        # O-9: the CLI refreshes the access token in place, so mdat, the blob
        # digest and its length all move with no detector action.  They are
        # recorded, never compared; a matrix straddling a refresh must not fail.
        rotated = self.binding()
        rotated["keychain"]["modified"] = "20261231235959Z"
        rotated["keychain"]["blob_sha256"] = "f" * 64
        rotated["keychain"]["blob_bytes"] = 901
        self.assertEqual(self.validate(rotated)["mode"], "CLAUDE_OAUTH_KEYCHAIN")

    def test_detector_oauth_binding_refuses_an_auth_json_file(self):
        with self.assertRaisesRegex(
            control.ContractError, "cannot include auth.json"
        ):
            self.validate(self.binding(auth_json={"path": "/x", "sha256": "0" * 64}))

    def test_detector_oauth_binding_refuses_extra_or_missing_keys(self):
        extra = self.binding()
        extra["api_key"] = "sk-ant-leaked"
        with self.assertRaisesRegex(control.ContractError, "authentication binding"):
            self.validate(extra)
        missing = self.binding()
        missing.pop("subscription")
        with self.assertRaisesRegex(control.ContractError, "authentication binding"):
            self.validate(missing)

    def test_detector_retained_codex_auth_binding_still_validates(self):
        retained = {
            "mode": "OPENAI_API_KEY", "source_home": "/Users/milton",
            "source_codex_home": "/Users/milton/.codex", "auth_json": None,
        }
        self.assertEqual(self.validate(retained)["mode"], "OPENAI_API_KEY")

    def test_detector_subscription_is_not_spoofable_by_its_own_environment(self):
        literal = control._detector_literal_environment(
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        for denied in ("CLAUDE_CODE_SUBSCRIPTION_TYPE", "CLAUDE_CODE_RATE_LIMIT_TIER",
                       "CLAUDE_CODE_OAUTH_TOKEN", "ANTHROPIC_API_KEY",
                       "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR",
                       "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CONFIG_DIR",
                       "XDG_CONFIG_HOME"):
            self.assertNotIn(denied, literal)
        policy = control._DETECTOR_RETAINED_POLICIES[
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL]
        self.assertEqual(set(literal), policy["environment_allowlist"])
        self.assertEqual(policy["secret_names"], set())


class DetectorProtocolPolicyTests(unittest.TestCase):
    """The retained-policy table and the pinned Claude argv."""

    def test_detector_retained_codex_policy_is_frozen_verbatim(self):
        policy = control._DETECTOR_RETAINED_POLICIES[
            control.DETECTOR_CODEX_EVENT_PROTOCOL]
        self.assertEqual(policy["version"], "codex-cli 0.153.2")
        self.assertEqual(policy["model"], "gpt-5.6-sol")
        self.assertEqual(policy["sandbox"], "read-only")
        self.assertEqual(policy["official"]["context_window_tokens"], 1_050_000)
        self.assertEqual(policy["official"]["max_output_tokens"], 128_000)
        self.assertEqual(
            policy["cli_catalog_expectations"]["context_window_tokens"], 272_000)
        self.assertEqual(
            policy["cli_catalog_expectations"]["max_context_window_tokens"], 872_000)
        self.assertEqual(
            policy["cli_catalog_expectations"]["effective_context_window_percent"], 95)
        self.assertEqual(policy["argv_template"](), [
            "{sealed_executable}", "exec", "--ignore-user-config", "--strict-config",
            "--ephemeral", "--json", "--skip-git-repo-check", "--ignore-rules",
            "--sandbox", "read-only", "--model", "gpt-5.6-sol",
            "-c", 'model_reasoning_effort="xhigh"', "-c", "project_doc_max_bytes=0",
            "--output-schema", "{output_schema}", "-C", "{cwd}", "-o", "{output}", "-"])
        self.assertEqual(set(policy["literal_environment"]()), {
            "CODEX_HOME", "HOME", "LANG", "LC_ALL", "NO_COLOR", "PATH", "TERM"})

    def test_detector_claude_argv_is_the_measured_production_invocation(self):
        argv = control._detector_argv_template(
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertNotIn("--bare", argv)      # measured to refuse OAuth outright
        self.assertNotIn("{output}", argv)    # Claude Code has no -o
        for flag in ("-p", "--verbose", "--strict-mcp-config",
                     "--disable-slash-commands", "--no-session-persistence"):
            self.assertIn(flag, argv)
        self.assertEqual(argv[argv.index("--tools") + 1], "")
        self.assertEqual(argv[argv.index("--setting-sources") + 1], "")
        self.assertEqual(argv[argv.index("--permission-mode") + 1], "dontAsk")
        self.assertEqual(argv[argv.index("--model") + 1], "claude-opus-5")
        self.assertEqual(argv[argv.index("--json-schema") + 1], "{output_schema_json}")

    def test_detector_claude_argv_must_declare_the_effort_flag(self):
        # O-3: the EFFECT of --effort is not observable in the 2.1.270 event
        # stream, so it is recorded-not-enforced -- but the DECLARATION is still
        # gated, and a contract that drops the flag is refused.
        argv = control._detector_argv_template(
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(argv[argv.index("--effort") + 1],
                         control.DETECTOR_REASONING_EFFORT)
        trimmed = [token for token in argv
                   if token not in ("--effort", control.DETECTOR_REASONING_EFFORT)]
        policy = control._DETECTOR_RETAINED_POLICIES[
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL]
        self.assertNotEqual(trimmed, policy["argv_template"]())
        boundary = control._detector_claude_trust_boundary()
        self.assertEqual(boundary["effort_enforcement"],
                         "DECLARED_ONLY_NOT_OBSERVABLE_2_1_270")

    def test_detector_protocol_resolves_from_the_pinned_cli_version(self):
        # Dispatch-never-replace at the entry point: a caller that pins the
        # RETAINED Codex version gets the retained policy without having to know
        # a second protocol exists, which is why test_control_plane.py needed no
        # change at all.  An explicit protocol is a PIN that must agree.
        self.assertEqual(
            control._detector_protocol_for_version(control.DETECTOR_CODEX_VERSION),
            control.DETECTOR_CODEX_EVENT_PROTOCOL)
        self.assertEqual(
            control._detector_protocol_for_version(control.DETECTOR_CLI_VERSION),
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(
            control._detector_protocol_for_version(
                control.DETECTOR_CLI_VERSION,
                control.DETECTOR_CLAUDE_EVENT_PROTOCOL),
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)

    def test_detector_protocol_refuses_an_unreviewed_or_disagreeing_version(self):
        for version in ("codex-cli 0.153.3", "2.1.271 (Claude Code)", "", None, 7):
            with self.assertRaisesRegex(
                control.ContractError, "not a reviewed version"
            ):
                control._detector_protocol_for_version(version)
        with self.assertRaisesRegex(
            control.ContractError, "disagrees with the pinned CLI version"
        ):
            control._detector_protocol_for_version(
                control.DETECTOR_CODEX_VERSION,
                control.DETECTOR_CLAUDE_EVENT_PROTOCOL)

    def test_detector_claude_probe_argv_is_a_prefix_subset_of_production(self):
        production = control._detector_argv_template(
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        probe = control._detector_probe_argv_claude()
        self.assertEqual(len(probe), production.index("--add-dir"))
        for index, token in enumerate(probe):
            expected = production[index]
            self.assertEqual(
                token,
                "{probe_schema}" if expected == "{output_schema_json}" else expected)

    def test_detector_claude_trust_boundary_records_its_downgrades(self):
        boundary = control._detector_claude_trust_boundary()
        self.assertEqual(boundary["credential_policy"], "OAUTH_KEYCHAIN_REAL_HOME_V1")
        self.assertEqual(boundary["artifact_source"],
                         "CONTROL_PLANE_FROM_STRUCTURED_OUTPUT")
        self.assertEqual(boundary["credential_fallback_probe"],
                         "SEALED_CONFIG_DIR_MUST_FAIL")
        self.assertEqual(boundary["hostile_config_probe"], "CANARY_MUST_BE_ABSENT")
        self.assertIn("does NOT hold for this protocol",
                      boundary["credential_downgrade_statement"])
        # The retained Codex boundary keeps its exact historical 7-key shape.
        self.assertEqual(
            set(control._DETECTOR_RETAINED_POLICIES[
                control.DETECTOR_CODEX_EVENT_PROTOCOL]["trust_boundary"]),
            {"policy", "private_root_mode", "private_executable_mode",
             "sealed_home_mode", "same_uid_tcb",
             "original_and_private_identity_pre_post_required", "stdin_source"})


class DetectorArtifactMaterializationTests(unittest.TestCase):
    """The control plane writes the artifact for CLIs that have no -o."""

    def contract(self, protocol):
        return {"event_protocol": protocol}

    def test_detector_claude_artifact_matches_its_own_event_identity(self):
        summary = control._detector_event_summary(
            _claude_stream(CLAUDE_GOOD), "claude stream", require_success=True,
            event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        with tempfile.TemporaryDirectory() as base:
            out = Path(base) / "artifact.json"
            control._detector_materialize_artifact(
                self.contract(control.DETECTOR_CLAUDE_EVENT_PROTOCOL), summary, out)
            written = out.read_bytes()
        # _blueprint_review_event_artifact compares messages[0] against the
        # artifact bytes minus the trailing LF; that identity must hold by
        # construction for this protocol.
        self.assertTrue(written.endswith(b"\n"))
        self.assertEqual(summary["agent_messages"][0]["sha256"],
                         control.sha256_bytes(written[:-1]))
        self.assertEqual(summary["agent_messages"][0]["bytes"], len(written) - 1)
        self.assertEqual(written, control.canonical_bytes({"ok": True}) + b"\n")

    def test_detector_codex_artifact_is_left_to_the_cli(self):
        with tempfile.TemporaryDirectory() as base:
            out = Path(base) / "artifact.json"
            control._detector_materialize_artifact(
                self.contract(control.DETECTOR_CODEX_EVENT_PROTOCOL),
                {"agent_messages": [], "structured_output": None}, out)
            self.assertFalse(out.exists())

    def test_detector_artifact_refuses_an_unreviewed_protocol(self):
        with tempfile.TemporaryDirectory() as base:
            with self.assertRaisesRegex(
                control.ContractError, "not a reviewed protocol"
            ):
                control._detector_materialize_artifact(
                    self.contract("SOME_FUTURE_PROTOCOL_V9"),
                    {"agent_messages": [], "structured_output": {}},
                    Path(base) / "artifact.json")


# ---------------------------------------------------------------------------
# HERMETIC fixture: fake CLIs, a fake `security` shim, tempdir homes.
# ---------------------------------------------------------------------------

# Shaped like the measured grant (823 bytes, same key set, same plan fields);
# every token field is a literal placeholder, never a credential.
FAKE_OAUTH_TOKEN = "REDACTED-NOT-A-TOKEN"


def _fake_oauth_blob(subscription_type="max", rate_limit_tier="default_claude_max_20x"):
    grant = {
        "mcpOAuth": {},
        "claudeAiOauth": {
            "accessToken": FAKE_OAUTH_TOKEN,
            "refreshToken": FAKE_OAUTH_TOKEN,
            "expiresAt": 1789380000,
            "refreshTokenExpiresAt": 1789729200,
            "scopes": ["user:inference", "user:profile"],
            "subscriptionType": subscription_type,
            "rateLimitTier": rate_limit_tier,
        },
    }
    blob = json.dumps(grant, separators=(",", ":"))
    pad = 823 - len(blob)
    if pad > 0:
        grant["mcpOAuth"] = {"pad": "p" * max(pad - len('{"pad":""}'), 0)}
        blob = json.dumps(grant, separators=(",", ":"))
    return blob


FAKE_SECURITY_SHIM = r"""#!/usr/bin/env python3
import sys

MODE = __MODE__
BLOB = __BLOB__
KEYCHAIN = __KEYCHAIN__
ACCOUNT = __ACCOUNT__
SERVICE = __SERVICE__
CDAT = __CDAT__
MDAT = __MDAT__

if MODE == "unreadable":
    sys.exit(1)

if "-w" in sys.argv:
    if MODE == "blob_unreadable":
        sys.exit(1)
    if MODE == "blob_not_json":
        sys.stdout.write("not json\n")
        raise SystemExit(0)
    if MODE == "blob_no_grant":
        sys.stdout.write("{}\n")
        raise SystemExit(0)
    if MODE == "blob_no_plan":
        sys.stdout.write('{"claudeAiOauth":{}}\n')
        raise SystemExit(0)
    sys.stdout.write(BLOB + "\n")
    raise SystemExit(0)

rows = {
    "svce": '    "svce"<blob>="%s"' % SERVICE,
    "acct": '    "acct"<blob>="%s"' % ACCOUNT,
    "cdat": '    "cdat"<timedate>=0x00  "%s\\000"' % CDAT,
    "mdat": '    "mdat"<timedate>=0x00  "%s\\000"' % MDAT,
}
lines = ['keychain: "%s"' % KEYCHAIN, "version: 512", 'class: "genp"', "attributes:"]
drop = {"missing_svce": "svce", "missing_acct": "acct",
        "missing_cdat": "cdat", "missing_mdat": "mdat"}.get(MODE)
for key, row in rows.items():
    if key != drop:
        lines.append(row)
if MODE == "missing_keychain":
    lines = [line for line in lines if not line.startswith("keychain:")]
if MODE == "not_generic":
    lines = ['class: "inet"' if line == 'class: "genp"' else line for line in lines]
if MODE in ("unquoted_cdat", "unquoted_mdat"):
    key = "cdat" if MODE == "unquoted_cdat" else "mdat"
    lines = [line for line in lines if not line.startswith('    "%s"' % key)]
    if MODE == "unquoted_cdat":
        lines = [line for line in lines if not line.startswith('    "mdat"')]
    lines.append('    "%s"<timedate>=0x00' % key)
text = "\n".join(lines) + "\n"
if MODE == "oversized":
    text = "x" * 70000 + text
sys.stdout.write(text)
raise SystemExit(0)
"""


FAKE_CLAUDE_MODES = r"""#!/usr/bin/env python3
import json
import os
import pathlib
import sys

MODE = __MODE__
ARGS = sys.argv[1:]
if ARGS == ["--version"]:
    print("2.1.270 (Claude Code)")
    if MODE == "version_stderr":
        print("update available", file=sys.stderr)
    raise SystemExit(0)

SESSION = "11111111-2222-3333-4444-555555555555"
SCHEMA_REJECTION = (
    'Error: --json-schema is not a valid JSON Schema: no schema with key or '
    'ref "https://json-schema.org/draft/2020-12/schema"'
)


def emit(event):
    sys.stdout.write(json.dumps(event, sort_keys=True, separators=(",", ":")) + "\n")


def schema_of(arguments):
    for index, argument in enumerate(arguments):
        if argument == "--json-schema":
            schema = json.loads(arguments[index + 1])
            # MEASURED behaviour of claude 2.1.270: it cannot resolve the
            # 2020-12 meta-ref and refuses the whole invocation.  MODE
            # "accepts_meta_schema" models a CLI that would not.
            production = "findings" in schema.get("required", [])
            if (MODE == "rejects_production_schema" and production) or (
                    "$schema" in schema and MODE != "accepts_meta_schema"):
                sys.stderr.write(SCHEMA_REJECTION + "\n")
                raise SystemExit(1)
            return schema
    raise SystemExit(64)


def init():
    return {
        "type": "system", "subtype": "init", "cwd": os.getcwd(),
        "session_id": SESSION, "tools": ["StructuredOutput"], "mcp_servers": [],
        "model": "claude-opus-5", "permissionMode": "dontAsk",
        "slash_commands": [], "apiKeySource": "none",
        "claude_code_version": "2.1.270", "output_style": "default",
        "agents": [], "skills": [], "plugins": [], "capabilities": [],
        "analytics_disabled": True, "product_feedback_disabled": True,
        "uuid": "a" * 32, "messaging_socket_path": "/tmp/fake.sock",
        "fast_mode_state": "off", "fast_mode_disabled_reason": "sdk_opt_in_required",
    }


USAGE = {
    "input_tokens": 2, "cache_creation_input_tokens": 491,
    "cache_read_input_tokens": 1639, "output_tokens": 96,
    "output_tokens_details": {"thinking_tokens": 43},
    "server_tool_use": {"web_search_requests": 0},
    "service_tier": "standard", "cache_creation": {},
    "inference_geo": "not_available", "iterations": [], "speed": "standard",
}
MODEL_USAGE = {"claude-opus-5": {
    "inputTokens": 2, "outputTokens": 96, "cacheReadInputTokens": 1639,
    "cacheCreationInputTokens": 491, "webSearchRequests": 0, "costUSD": 0.008,
    "contextWindow": 1000000, "maxOutputTokens": 64000, "thinkingTokens": 43,
    "canonicalModel": "claude-opus-5", "provider": "firstParty", "costBasis": "list",
}}


def result(structured, is_error=False, text=None):
    payload = {
        "type": "result", "subtype": "success", "is_error": is_error,
        "result": text if text is not None
        else json.dumps(structured, sort_keys=True, separators=(",", ":")),
        "usage": USAGE, "modelUsage": {} if is_error else MODEL_USAGE,
        "num_turns": 2, "permission_denials": [], "session_id": SESSION,
        "duration_ms": 1, "duration_api_ms": 1, "total_cost_usd": 0.008,
        "stop_reason": "tool_use", "terminal_reason": "completed",
        "fast_mode_state": "off", "fast_mode_disabled_reason": "sdk_opt_in_required",
        "subagent_stats": {}, "api_error_status": None, "uuid": "b" * 32,
        "queued_turn_count": 0, "result_index": 0,
    }
    if not is_error:
        payload["structured_output"] = structured
        payload["ttft_ms"] = 1
        payload["ttft_stream_ms"] = 1
        payload["time_to_request_ms"] = 1
        payload["first_content_frame_ms"] = 1
    return payload


def assistant():
    return {"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "tool_use", "id": "t", "name": "StructuredOutput", "input": {}}]},
        "parent_tool_use_id": None, "session_id": SESSION, "uuid": "c" * 32,
        "timestamp": "2026-09-14T00:00:00.000Z", "request_id": "r"}


def user_turn():
    return {"type": "user", "message": {"role": "user", "content": [
        {"tool_use_id": "t", "type": "tool_result", "content": "ok"}]},
        "parent_tool_use_id": None, "session_id": SESSION, "uuid": "e" * 32,
        "timestamp": "2026-09-14T00:00:00.000Z", "tool_use_result": "ok"}


RATE_LIMIT = {"type": "rate_limit_event", "rate_limit_info": {
    "status": "allowed", "resetsAt": 1, "rateLimitType": "five_hour",
    "overageStatus": "rejected", "overageDisabledReason": "x",
    "isUsingOverage": False, "unifiedWindows": {}},
    "uuid": "d" * 32, "session_id": SESSION}

sys.stdin.read()
schema = schema_of(ARGS)
is_canary = "canary" in json.dumps(schema)
sealed_config = bool(os.environ.get("CLAUDE_CONFIG_DIR"))

if MODE == "oversized_stderr" and not is_canary and not sealed_config:
    sys.stderr.write("x" * 8192)

if sealed_config and MODE != "credential_fallback_succeeds":
    emit(init())
    emit(assistant())
    emit(result(None, is_error=True, text="Not logged in · Please run /login"))
    raise SystemExit(1)

if MODE == "calibration_fails" and not is_canary and not sealed_config:
    raise SystemExit(3)
if MODE == "hostile_probe_fails" and is_canary:
    raise SystemExit(3)

if is_canary:
    structured = ({"canary": "present"} if MODE == "canary_present"
                  else {"canary": "absent"})
    if MODE == "canary_leak":
        for path in pathlib.Path(os.getcwd()).glob("CLAUDE.md"):
            for word in path.read_text().split():
                if word.startswith("CANARY-"):
                    emit(init())
                    emit(assistant())
                    emit(user_turn())
                    emit(RATE_LIMIT)
                    emit(result(structured, text=word))
                    raise SystemExit(0)
elif "findings" in schema.get("required", []):
    structured = {"angle": "schema-probe",
                  "execution": {"nonce": "0" * 32, "detector_contract_id": "0" * 64},
                  "examined": [],
                  "coverage": {"assigned_file_count": 0, "reviewed_file_count": 0,
                               "limit_hit": False},
                  "findings": []}
    if MODE == "schema_probe_malformed":
        structured.pop("findings")
else:
    structured = {"ok": MODE != "calibration_wrong_answer"}

emit(init())
emit(assistant())
emit(user_turn())
emit(RATE_LIMIT)
emit(result(structured))
raise SystemExit(0)
"""


class HermeticDetectorFixture(unittest.TestCase):
    """A private tempdir host: fake CLIs, fake keychain tool, fake homes."""

    KEYCHAIN_PATH = control.DETECTOR_KEYCHAIN_POLICY["keychain_path"]
    ACCOUNT = control.DETECTOR_KEYCHAIN_POLICY["account"]
    SERVICE = control.DETECTOR_KEYCHAIN_POLICY["service"]
    CDAT = control.DETECTOR_KEYCHAIN_POLICY["created"]
    MDAT = "20260913220055Z"

    def setUp(self):
        super().setUp()
        self.base = Path(tempfile.mkdtemp(prefix="bp-hermetic-detector-")).resolve()
        self.addCleanup(shutil.rmtree, self.base)
        self.home = (self.base / "auth-home").resolve()
        self.claude_home = (self.base / "claude-home").resolve()
        self.home.mkdir()
        self.claude_home.mkdir()

    def security_shim(self, mode="ok", *, subscription="max",
                      tier="default_claude_max_20x", account=None, cdat=None,
                      keychain=None, name="security", marker=None):
        path = (self.base / name).resolve()
        body = FAKE_SECURITY_SHIM
        for token, value in (
            ("__MODE__", mode),
            ("__BLOB__", _fake_oauth_blob(subscription, tier)),
            ("__KEYCHAIN__", keychain or self.KEYCHAIN_PATH),
            ("__ACCOUNT__", account or self.ACCOUNT),
            ("__SERVICE__", self.SERVICE),
            ("__CDAT__", cdat or self.CDAT),
            ("__MDAT__", self.MDAT),
        ):
            body = body.replace(token, repr(value))
        if marker is not None:
            # A behaviourally identical shim with DIFFERENT bytes, so a test can
            # tell "same tool" from "another tool that attests the same thing".
            body += "\n# %s\n" % marker
        path.write_text(body)
        path.chmod(0o755)
        return path

    def claude_cli(self, mode="ok", name="claude"):
        path = (self.base / name).resolve()
        path.write_text(FAKE_CLAUDE_MODES.replace("__MODE__", repr(mode)))
        path.chmod(0o755)
        return path

    def codex_cli(self, name="codex"):
        path = (self.base / name).resolve()
        path.write_text(FAKE_DETECTOR)
        path.chmod(0o755)
        codex_home = (self.base / "codex-home").resolve()
        codex_home.mkdir(exist_ok=True)
        (codex_home / "auth.json").write_text('{"fixture_auth":"nonproduction"}\n')
        return path, codex_home

    def claude_contract(self, cli_mode="ok", security_mode="ok", **security):
        executable = self.claude_cli(cli_mode)
        return control.create_detector_execution_contract(
            executable, control.sha256_file(executable),
            control.DETECTOR_CLI_VERSION, self.home, self.claude_home,
            security_executable=self.security_shim(security_mode, **security))

    def codex_contract(self):
        executable, codex_home = self.codex_cli()
        return executable, codex_home, control.create_detector_execution_contract(
            executable, control.sha256_file(executable),
            control.DETECTOR_CODEX_VERSION, self.home, codex_home)

    def write_contract(self, contract, name="contract.json"):
        path = self.base / name
        path.write_bytes(control.canonical_bytes(contract) + b"\n")
        return path


class DetectorKeychainProbeTests(HermeticDetectorFixture):
    """The keychain metadata parser, attested through a fake `security` shim."""

    def probe(self, mode="ok", **shim):
        return control._detector_keychain_subscription_probe(
            self.security_shim(mode, **shim))

    def test_detector_keychain_probe_parses_the_measured_metadata(self):
        keychain, subscription, tool = self.probe()
        self.assertEqual(subscription, control.DETECTOR_SUBSCRIPTION_POLICY)
        self.assertEqual(keychain["created"], self.CDAT)
        # Shaped like the measured 823-byte grant; the exact length is an
        # OBSERVATION, never a gate, so assert the shape rather than a constant.
        self.assertGreaterEqual(keychain["blob_bytes"], 400)
        self.assertTrue(control.is_sha256(keychain["blob_sha256"]))
        for field in control.DETECTOR_KEYCHAIN_GATED_FIELDS:
            self.assertEqual(keychain[field], control.DETECTOR_KEYCHAIN_POLICY[field])
        self.assertEqual(set(tool), {"path", "sha256", "identity"})

    def test_detector_keychain_probe_never_returns_a_token_field(self):
        keychain, subscription, _tool = self.probe()
        serialised = control.canonical_bytes([keychain, subscription])
        self.assertNotIn(b"REDACTED-NOT-A-TOKEN", serialised)
        self.assertNotIn(b"accessToken", serialised)
        self.assertNotIn(b"refreshToken", serialised)

    def test_detector_keychain_probe_refuses_an_unreadable_item(self):
        # Assert the ATTRIBUTION: without this gate the probe still refuses, on
        # a parse error, and the operator is told the wrong thing about their
        # own credential.
        with self.assertRaisesRegex(
            control.ContractError, "absent, locked, or unreadable"
        ):
            self.probe("unreadable")

    def test_detector_keychain_probe_refuses_an_oversized_metadata_dump(self):
        with self.assertRaisesRegex(
            control.ContractError, "absent, locked, or unreadable"
        ):
            self.probe("oversized")

    def test_detector_keychain_probe_refuses_missing_metadata_fields(self):
        for mode, expected in (
            ("missing_svce", "lacks service"),
            ("missing_acct", "lacks account"),
            ("missing_cdat", "lacks created"),
            ("missing_mdat", "lacks modified"),
            ("missing_keychain", "lacks its keychain path"),
        ):
            with self.assertRaisesRegex(control.ContractError, expected):
                self.probe(mode)

    def test_detector_keychain_probe_refuses_an_unquoted_timestamp(self):
        # Reachable only when the marker is the last quoted token in the dump,
        # which is exactly the truncated-output shape this gate exists for.
        for mode, expected in (("unquoted_cdat", "lacks created"),
                               ("unquoted_mdat", "lacks modified")):
            with self.assertRaisesRegex(control.ContractError, expected):
                self.probe(mode)

    def test_detector_keychain_probe_refuses_a_non_generic_password(self):
        with self.assertRaisesRegex(control.ContractError, "not a generic password"):
            self.probe("not_generic")

    def test_detector_keychain_probe_refuses_an_unreadable_blob(self):
        with self.assertRaisesRegex(
            control.ContractError, "credential blob is unreadable"
        ):
            self.probe("blob_unreadable")

    def test_detector_keychain_probe_refuses_a_grant_without_plan_fields(self):
        for mode, expected in (
            ("blob_not_json", "cannot parse strict JSON"),
            ("blob_no_grant", "detector keychain OAuth grant"),
            ("blob_no_plan", "detector subscriptionType"),
        ):
            with self.assertRaisesRegex(control.ContractError, expected):
                self.probe(mode)

    def test_detector_keychain_probe_refuses_a_non_canonical_tool_path(self):
        with self.assertRaisesRegex(
            control.ContractError, "must be absolute and canonical"
        ):
            control._detector_keychain_subscription_probe("security")

    def test_detector_keychain_probe_refuses_a_non_executable_tool(self):
        shim = self.security_shim()
        shim.chmod(0o600)
        with self.assertRaisesRegex(
            control.ContractError, "keychain tool is not executable"
        ):
            control._detector_keychain_subscription_probe(shim)

    def test_detector_oauth_binding_refuses_an_accompanying_api_key(self):
        with self.assertRaisesRegex(control.ContractError, "admits no API key"):
            control._detector_authentication_binding(
                self.home, self.claude_home,
                openai_api_key="sk" + "-should-never-be-accepted", oauth_keychain=True,
                security_executable=self.security_shim())


class DetectorSealedProcessCleanupTests(HermeticDetectorFixture):
    """INV-VERIFY-173: sealed credentials have a bounded lifetime."""

    def process(self):
        executable, _home, contract = self.codex_contract()
        origin = control.RetainedFileCapture(executable, "cleanup fixture")
        self.addCleanup(origin.close)
        process = control.SealedDetectorProcess(
            origin, contract["authentication"], {}, label="cleanup fixture")
        # Even a failing regression must remove only the roots it created.
        self.addCleanup(self.remove_fixture, process)
        return process

    def remove_fixture(self, process):
        if process.root is not None and process.root.exists():
            for directory, _children, _files in os.walk(process.root):
                os.chmod(directory, 0o700)
            shutil.rmtree(process.root)

    def test_normal_exit_removes_root_and_auth_copy(self):
        process = self.process()
        with process:
            auth = process.root / "codex-home" / "auth.json"
            self.assertTrue(auth.exists())
        self.assertFalse(auth.exists(), "sealed auth.json copy survived cleanup")
        self.assertFalse(process.root.exists(), "sealed process root survived cleanup")

    def test_body_exception_removes_root_and_auth_copy(self):
        process = self.process()
        with self.assertRaisesRegex(ValueError, "body failure"):
            with process:
                auth = process.root / "codex-home" / "auth.json"
                raise ValueError("body failure")
        self.assertFalse(auth.exists(), "sealed auth.json copy survived cleanup")
        self.assertFalse(process.root.exists(), "sealed process root survived cleanup")

    def test_removal_failure_is_clear_and_chains_body_exception(self):
        for body_failure in (False, True):
            with self.subTest(body_failure=body_failure):
                process = self.process()
                with mock.patch.object(control.shutil, "rmtree", side_effect=OSError("remove refused")):
                    with self.assertRaisesRegex(control.ContractError, "sealed detector cleanup failed") as raised:
                        with process:
                            if body_failure:
                                raise ValueError("body failure")
                self.assertIn("remove refused", str(raised.exception))
                if body_failure:
                    self.assertIsInstance(raised.exception.__cause__, ValueError)
                else:
                    self.assertIsInstance(raised.exception.__cause__, OSError)
                self.remove_fixture(process)
                # codex_contract can be reused in this subtest loop.
                shutil.rmtree(self.base / "codex-home")

    def test_cleanup_never_changes_or_removes_a_symlink_target(self):
        outside = self.base / "outside"
        outside.mkdir(mode=0o500)
        marker = outside / "marker"
        outside.chmod(0o700)
        marker.write_text("preserve me")
        outside.chmod(0o500)
        self.addCleanup(outside.chmod, 0o700)
        process = self.process()
        with process:
            (process.root / "linked-directory").symlink_to(outside, target_is_directory=True)
            (process.root / "linked-file").symlink_to(marker)
            nested = process.root / "cwd" / "nested"
            nested.mkdir()
            (nested / "owned").write_text("remove me")
            nested.chmod(0o500)
        self.assertFalse(process.root.exists())
        self.assertEqual(marker.read_text(), "preserve me")
        self.assertEqual(outside.stat().st_mode & 0o777, 0o500)

    def test_partial_enter_failure_removes_the_auth_copy(self):
        process = self.process()
        with mock.patch.object(control, "RetainedTreeCapture", side_effect=ValueError("capture failed")):
            with self.assertRaisesRegex(ValueError, "capture failed"):
                with process:
                    self.fail("partial enter unexpectedly succeeded")
        self.assertFalse(process.root.exists())
        self.assertFalse((process.root / "codex-home" / "auth.json").exists())


class DetectorSealedProcessBindingTests(unittest.TestCase):
    """The SealedDetectorProcess secret-binding refusals."""

    def build(self, **kwargs):
        return control.SealedDetectorProcess(
            None, {"mode": "CLAUDE_OAUTH_KEYCHAIN"}, {}, label="probe", **kwargs)

    def test_detector_sealed_process_refuses_an_ambiguous_secret_binding(self):
        with self.assertRaisesRegex(control.ContractError, "secret binding is ambiguous"):
            self.build(openai_api_key="a", api_key="b")

    def test_detector_sealed_process_refuses_a_half_specified_secret(self):
        for kwargs in ({"api_key_name": "ANTHROPIC_API_KEY"}, {"api_key": "v"}):
            with self.assertRaisesRegex(
                control.ContractError, "secret name and value disagree"
            ):
                self.build(**kwargs)


class DetectorReplayArgvTests(unittest.TestCase):
    """The replay argv-substitution gate, hoisted so it can actually execute."""

    def setUp(self):
        # DRYRUN-03: the production argv carries the WIRE PROJECTION, not the
        # pinned schema, so the replay gate must expect exactly those bytes.
        self.SCHEMA_JSON = control.canonical_bytes(
            control._detector_output_schema_wire()).decode("utf-8")

    def materialize(self, protocol):
        template = control._detector_argv_template(protocol)
        values = {
            "{sealed_executable}": "/private/tmp/sealed/detector",
            "{output_schema}": "/private/tmp/round/detector-output.schema.json",
            "{output_schema_json}": self.SCHEMA_JSON,
            "{cwd}": "/private/tmp/sealed/cwd",
            "{output}": "/private/tmp/round/.t.output.json",
        }
        return template, [values.get(token, token) for token in template]

    def test_detector_replay_argv_accepts_both_protocols(self):
        for protocol in (control.DETECTOR_CODEX_EVENT_PROTOCOL,
                         control.DETECTOR_CLAUDE_EVENT_PROTOCOL):
            template, argv = self.materialize(protocol)
            subs = control._detector_replay_argv_substitutions(argv, template, "x")
            self.assertIn("{cwd}", subs)
            self.assertIn("{sealed_executable}", subs)

    def test_detector_replay_argv_admits_the_measured_empty_tokens(self):
        template, argv = self.materialize(control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(argv.count(""), 2)
        control._detector_replay_argv_substitutions(argv, template, "x")

    def test_detector_replay_argv_refuses_a_non_string_token(self):
        template, argv = self.materialize(control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        argv[3] = 7
        with self.assertRaisesRegex(control.ContractError, "argv is invalid"):
            control._detector_replay_argv_substitutions(argv, template, "x")
        with self.assertRaisesRegex(control.ContractError, "argv is invalid"):
            control._detector_replay_argv_substitutions("not-a-list", template, "x")

    def test_detector_replay_argv_refuses_a_changed_shape(self):
        template, argv = self.materialize(control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        with self.assertRaisesRegex(control.ContractError, "argv shape changed"):
            control._detector_replay_argv_substitutions(argv[:-1], template, "x")

    def test_detector_replay_argv_refuses_an_inconsistent_substitution(self):
        with self.assertRaisesRegex(control.ContractError, "substitution disagrees"):
            control._detector_replay_argv_substitutions(
                ["/a", "--x", "/b"], ["{cwd}", "--x", "{cwd}"], "x")

    def test_detector_replay_argv_refuses_a_changed_policy_token(self):
        template, argv = self.materialize(control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        argv[argv.index("--permission-mode") + 1] = "bypassPermissions"
        with self.assertRaisesRegex(control.ContractError, "argv policy changed"):
            control._detector_replay_argv_substitutions(argv, template, "x")

    def test_detector_replay_argv_refuses_a_substituted_inline_schema(self):
        template, argv = self.materialize(control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        argv[argv.index(self.SCHEMA_JSON)] = '{"type":"object"}'
        with self.assertRaisesRegex(
            control.ContractError, "inline output schema changed"
        ):
            control._detector_replay_argv_substitutions(argv, template, "x")


class DetectorGateCoverageTests(unittest.TestCase):
    """The remaining Claude grammar, artifact and policy refusals."""

    def claude(self, events, **kwargs):
        kwargs.setdefault("require_success", True)
        return control._detector_event_summary(
            _claude_stream(events), "claude stream",
            event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL, **kwargs)

    def refuses(self, events, expected, **kwargs):
        with self.assertRaisesRegex(control.ContractError, expected):
            self.claude(events, **kwargs)

    def test_detector_claude_refuses_an_empty_payload(self):
        with self.assertRaisesRegex(control.ContractError, "empty despite stream-json"):
            control._detector_event_summary(
                b"", "claude stream", require_success=True,
                event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL)

    def test_detector_claude_refuses_an_empty_json_event_line(self):
        payload = _claude_line(CLAUDE_INIT) + b"   \n" + _claude_line(CLAUDE_RESULT)
        with self.assertRaisesRegex(control.ContractError, "empty JSON event"):
            control._detector_event_summary(
                payload, "claude stream", require_success=True,
                event_protocol=control.DETECTOR_CLAUDE_EVENT_PROTOCOL)

    def test_detector_claude_refuses_events_before_init(self):
        thinking = {"type": "system", "subtype": "thinking_tokens",
                    "estimated_tokens": 1, "estimated_tokens_delta": 1,
                    "session_id": "s", "uuid": "t"}
        self.refuses([thinking, CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT],
                     "thinking before init")
        self.refuses([CLAUDE_RATE_LIMIT, CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT],
                     "rate limit before init")
        self.refuses([CLAUDE_ASSISTANT, CLAUDE_INIT, CLAUDE_RESULT],
                     "assistant turn before init")
        self.refuses([CLAUDE_USER, CLAUDE_INIT, CLAUDE_ASSISTANT, CLAUDE_RESULT],
                     "user turn before init")

    def test_detector_claude_refuses_an_unknown_system_subtype(self):
        self.refuses([CLAUDE_INIT,
                      {"type": "system", "subtype": "compact_boundary",
                       "session_id": "s", "uuid": "x"},
                      CLAUDE_ASSISTANT, CLAUDE_RESULT], "unknown system subtype")

    def test_detector_claude_refuses_inexact_assistant_keys(self):
        self.refuses([CLAUDE_INIT, _copy(CLAUDE_ASSISTANT, surprise=1), CLAUDE_RESULT],
                     "assistant keys are not exact")
        self.refuses([CLAUDE_INIT, _copy(CLAUDE_ASSISTANT, message=control),
                      CLAUDE_RESULT], "assistant keys are not exact")

    def test_detector_claude_refuses_a_user_turn_without_content(self):
        for content in ([], "text", None):
            hostile = copy.deepcopy(CLAUDE_USER)
            hostile["message"]["content"] = content
            self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT, hostile, CLAUDE_RESULT],
                         "user turn has no content")

    def test_detector_claude_refuses_a_non_boolean_is_error(self):
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, is_error="false")],
                     "is_error is invalid", require_success=False)

    def test_detector_claude_refuses_a_detector_result_without_replay_context(self):
        payload = {key: "x" for key in control.PARTITION_ARTIFACT_KEYS}
        self.refuses([CLAUDE_INIT, CLAUDE_ASSISTANT,
                      _copy(CLAUDE_RESULT, structured_output=payload)],
                     "without replay context")

    def test_detector_artifact_refuses_a_summary_without_one_structured_row(self):
        contract = {"event_protocol": control.DETECTOR_CLAUDE_EVENT_PROTOCOL}
        with tempfile.TemporaryDirectory() as base:
            out = Path(base) / "artifact.json"
            with self.assertRaisesRegex(
                control.ContractError, "no single structured artifact"
            ):
                control._detector_materialize_artifact(
                    contract, {"agent_messages": [], "structured_output": {}}, out)
            with self.assertRaisesRegex(
                control.ContractError, "carries no structured output"
            ):
                control._detector_materialize_artifact(
                    contract, {"agent_messages": [{}], "structured_output": None}, out)

    def test_detector_policy_refuses_a_non_string_protocol(self):
        for value in (None, 7, ["x"]):
            with self.assertRaisesRegex(
                control.ContractError, "event protocol must be a string"
            ):
                control._detector_policy(value)


class DetectorContractGateTests(HermeticDetectorFixture):
    """Contract-level gates, on an IN-TEST built contract.  Nothing skips."""

    def setUp(self):
        super().setUp()
        self.contract = self.claude_contract()

    def mutated(self, **sections):
        contract = copy.deepcopy(self.contract)
        for dotted, value in sections.items():
            cursor = contract
            parts = dotted.split("__")
            for part in parts[:-1]:
                cursor = cursor[part]
            if value is control:
                cursor.pop(parts[-1], None)
            else:
                cursor[parts[-1]] = value
        contract["contract_id"] = control.sha256_value(
            control._detector_id_preimage(contract, contract["event_protocol"]))
        return contract

    def validate(self, contract):
        return control._validate_detector_execution_contract_value(
            contract, recapture_executable=False, recapture_authentication=False)

    def refuses(self, contract, expected):
        with self.assertRaisesRegex(control.ContractError, expected):
            self.validate(contract)

    def test_detector_built_claude_contract_validates(self):
        self.assertEqual(self.validate(self.contract)["event_protocol"],
                         control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(self.contract["authentication"]["mode"],
                         "CLAUDE_OAUTH_KEYCHAIN")

    def test_detector_claude_contract_id_excludes_only_the_live_observations(self):
        excluded = control._DETECTOR_ID_OBSERVATION_PATHS[
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL]
        self.assertEqual(set(excluded), {
            ("model_metadata", "cli_catalog", "raw_sha256"),
            ("model_metadata", "cli_catalog", "stderr_sha256"),
            ("authentication", "keychain", "modified"),
            ("authentication", "keychain", "blob_sha256"),
            ("authentication", "keychain", "blob_bytes")})
        for path in excluded:
            changed = copy.deepcopy(self.contract)
            cursor = changed
            for step in path[:-1]:
                cursor = cursor[step]
            cursor[path[-1]] = ("f" * 64 if isinstance(cursor[path[-1]], str)
                                else cursor[path[-1]] + 1)
            self.assertEqual(
                control.sha256_value(control._detector_id_preimage(
                    changed, changed["event_protocol"])),
                self.contract["contract_id"],
                f"{path} must be outside the contract_id preimage")
            self.validate(changed)
        moved = copy.deepcopy(self.contract)
        moved["model_metadata"]["cli_catalog"]["slug"] = "claude-sonnet-4-5"
        self.assertNotEqual(
            control.sha256_value(control._detector_id_preimage(
                moved, moved["event_protocol"])),
            self.contract["contract_id"])

    def test_detector_retained_codex_id_preimage_is_the_whole_contract(self):
        # The retained protocol's exclusion list is EMPTY, so its preimage is
        # byte-identical to the historical "everything but contract_id".
        self.assertEqual(
            control._DETECTOR_ID_OBSERVATION_PATHS[
                control.DETECTOR_CODEX_EVENT_PROTOCOL], ())
        _executable, _home, codex = self.codex_contract()
        self.assertEqual(
            control._detector_id_preimage(codex, codex["event_protocol"]),
            {k: v for k, v in codex.items() if k != "contract_id"})
        self.assertEqual(
            control.sha256_value(control._detector_id_preimage(
                codex, codex["event_protocol"])),
            codex["contract_id"])

    def test_detector_retained_codex_contract_has_no_output_schema_key(self):
        _exe, _home, codex = self.codex_contract()
        self.assertNotIn("output_schema", codex)
        self.assertEqual(
            control._DETECTOR_RETAINED_POLICIES[
                control.DETECTOR_CODEX_EVENT_PROTOCOL]["contract_extra_keys"],
            frozenset())
        self.assertEqual(
            control._DETECTOR_RETAINED_POLICIES[
                control.DETECTOR_CLAUDE_EVENT_PROTOCOL]["contract_extra_keys"],
            frozenset({"output_schema"}))
        self.validate(codex)

    def test_detector_output_schema_wire_projection_drops_only_the_meta_ref(self):
        """DRYRUN-03: the projection is the pinned schema minus ONE key."""
        pinned = control.DETECTOR_OUTPUT_SCHEMA
        wire = control._detector_output_schema_wire()
        self.assertEqual(set(pinned) - set(wire), {"$schema"})
        self.assertEqual(set(wire) - set(pinned), set())
        body = copy.deepcopy(pinned)
        body.pop("$schema")
        self.assertEqual(control.canonical_bytes(body),
                         control.canonical_bytes(wire))
        self.assertEqual(
            control.sha256_value(pinned),
            "a3329f2fdb6b32bf495f423093085654397bda2354a79e26e94538ed9bca4cb1")
        argv = control._detector_attempt_argv(
            self.contract, sealed_executable=Path("/x/detector"),
            output_schema=Path("/x/schema.json"), cwd=Path("/x/cwd"),
            output=Path("/x/out.json"))
        inline = argv[argv.index("--json-schema") + 1]
        self.assertEqual(inline, control.canonical_bytes(wire).decode("utf-8"))
        self.assertNotIn("$schema", inline)

    def test_detector_contract_pins_and_recomputes_the_wire_projection(self):
        binding = self.contract["output_schema"]
        self.assertEqual(binding["wire_projection"]["rule"],
                         "DROP_UNRESOLVABLE_META_SCHEMA_REF_2_1_270")
        self.assertEqual(binding["sha256"],
                         control.sha256_value(control.DETECTOR_OUTPUT_SCHEMA))
        self.assertEqual(binding["wire_projection"]["source_sha256"],
                         control.sha256_value(control.DETECTOR_OUTPUT_SCHEMA))
        self.assertEqual(binding["wire_projection"]["wire_sha256"],
                         control.sha256_value(control._detector_output_schema_wire()))
        for field, value in (("wire_sha256", "f" * 64),
                             ("source_sha256", "f" * 64),
                             ("rule", "DROP_EVERYTHING")):
            forged = copy.deepcopy(binding)
            forged["wire_projection"][field] = value
            self.refuses(self.mutated(output_schema=forged),
                         "wire projection differs from the reviewed rule")
        self.refuses(self.mutated(output_schema={"sha256": binding["sha256"]}),
                     "detector output schema")

    def test_detector_projection_body_gate_refuses_a_rewriting_rule(self):
        """The body gate is defence-in-depth BEHIND the recompute gate.

        Today the projection is DERIVED, so the recompute check catches every
        deviation and the body check can never fire on its own.  It exists for
        a future rule that REWRITES rather than merely drops -- so it is
        exercised here by substituting exactly such a rule, otherwise deleting
        it would leave the suite green.
        """
        rewritten = copy.deepcopy(control.DETECTOR_OUTPUT_SCHEMA)
        rewritten.pop("$schema")
        rewritten["additionalProperties"] = True     # same keys, different body
        with mock.patch.object(control, "_detector_output_schema_wire",
                               return_value=rewritten):
            with self.assertRaisesRegex(
                control.ContractError, "wire projection altered the schema body"
            ):
                control._validate_detector_output_schema_binding(
                    {"sha256": control.sha256_value(control.DETECTOR_OUTPUT_SCHEMA),
                     "wire_projection": {
                         "rule": control.DETECTOR_OUTPUT_SCHEMA_WIRE_RULE,
                         "source_sha256": control.sha256_value(
                             control.DETECTOR_OUTPUT_SCHEMA),
                         "wire_sha256": control.sha256_value(rewritten)}},
                    "detector output schema")

    def test_detector_projection_refuses_a_rule_that_drops_more_than_the_meta_ref(self):
        stripped = copy.deepcopy(control.DETECTOR_OUTPUT_SCHEMA)
        stripped.pop("$schema")
        stripped.pop("additionalProperties")
        with mock.patch.object(control, "_detector_output_schema_wire",
                               return_value=stripped):
            with self.assertRaisesRegex(
                control.ContractError, "removed more than the meta-ref"
            ):
                control._validate_detector_output_schema_binding(
                    {"sha256": control.sha256_value(control.DETECTOR_OUTPUT_SCHEMA),
                     "wire_projection": {
                         "rule": control.DETECTOR_OUTPUT_SCHEMA_WIRE_RULE,
                         "source_sha256": control.sha256_value(
                             control.DETECTOR_OUTPUT_SCHEMA),
                         "wire_sha256": control.sha256_value(stripped)}},
                    "detector output schema")

    def test_detector_attestation_tool_path_is_pinned_by_digest_not_by_policy(self):
        """V5-01: state AND measure the recorded relaxation."""
        shim = self.security_shim(name="security")
        other = self.security_shim(name="security-elsewhere", marker="alternative")
        self.assertNotEqual(control.sha256_file(shim), control.sha256_file(other))
        executable = self.claude_cli("ok")
        contract = control.create_detector_execution_contract(
            executable, control.sha256_file(executable),
            control.DETECTOR_CLI_VERSION, self.home, self.claude_home,
            security_executable=other)
        self.assertEqual(contract["authentication"]["security_tool"]["path"],
                         str(other))
        self.assertNotEqual(contract["authentication"]["security_tool"]["path"],
                            control.DETECTOR_SECURITY_TOOL_PATH)
        for recapture in (False, True):
            self.assertEqual(
                control._validate_detector_execution_contract_value(
                    contract, recapture_executable=False,
                    recapture_authentication=recapture)["event_protocol"],
                control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        path = self.write_contract(contract, "shim-path.json")
        with self.assertRaisesRegex(control.ContractError, "differs from caller pins"):
            control.validate_detector_execution_contract(
                path, control.sha256_bytes(path.read_bytes()),
                expected_executable_path=executable,
                expected_executable_sha256=control.sha256_file(executable),
                expected_version=control.DETECTOR_CLI_VERSION,
                expected_authentication_home=self.home,
                expected_codex_auth_home=self.claude_home,
                security_executable=shim)
        strict = control.validate_detector_execution_contract(
            path, control.sha256_bytes(path.read_bytes()),
            expected_executable_path=executable,
            expected_executable_sha256=control.sha256_file(executable),
            expected_version=control.DETECTOR_CLI_VERSION,
            expected_authentication_home=self.home,
            expected_codex_auth_home=self.claude_home,
            security_executable=other)
        self.assertEqual(strict["contract_id"], contract["contract_id"])

    def test_detector_contract_refuses_a_drifted_cli_catalog(self):
        for key, value in (("slug", "claude-sonnet-4-5"),
                           ("context_window_tokens", 200000),
                           ("max_context_window_tokens", 200000),
                           ("effective_context_window_percent", 95),
                           ("probe_argv", ["{sealed_executable}", "--version"]),
                           ("raw_sha256", "zz" * 32)):
            self.refuses(self.mutated(**{
                f"model_metadata__cli_catalog__{key}": value}),
                "model catalog differs from policy")

    def test_detector_contract_attests_but_does_not_pin_the_probe_stderr(self):
        self.validate(self.mutated(
            model_metadata__cli_catalog__stderr_sha256="a" * 64))
        self.refuses(self.mutated(
            model_metadata__cli_catalog__stderr_sha256="zz" * 32),
            "model catalog differs from policy")

    def test_detector_retained_codex_contract_pins_its_probe_stderr_exactly(self):
        _executable, _home, codex = self.codex_contract()
        codex["model_metadata"]["cli_catalog"]["stderr_sha256"] = "a" * 64
        codex["contract_id"] = control.sha256_value(
            control._detector_id_preimage(codex, codex["event_protocol"]))
        with self.assertRaisesRegex(
            control.ContractError, "model catalog differs from policy"
        ):
            self.validate(codex)

    def test_detector_retained_codex_contract_refuses_a_secret_mode_mismatch(self):
        _executable, _home, codex = self.codex_contract()
        codex["environment"]["secret_sha256"] = {"OPENAI_API_KEY": "0" * 64}
        codex["environment"]["sha256"] = control.sha256_value({
            "literal": codex["environment"]["literal"],
            "secret_sha256": codex["environment"]["secret_sha256"]})
        codex["contract_id"] = control.sha256_value(
            control._detector_id_preimage(codex, codex["event_protocol"]))
        with self.assertRaisesRegex(
            control.ContractError, "credential mode and secret binding disagree"
        ):
            self.validate(codex)

    def test_detector_contract_refuses_a_credential_mode_mismatch(self):
        self.refuses(self.mutated(authentication__mode="CODEX_AUTH_JSON"),
                     "authentication binding")
        self.refuses(self.mutated(
            environment__secret_sha256={"OPENAI_API_KEY": "0" * 64}),
            "unapproved key")
        self.refuses(self.mutated(authentication={
            "mode": "OPENAI_API_KEY", "source_home": str(self.home),
            "source_codex_home": str(self.claude_home), "auth_json": None}),
            "not reviewed for this protocol")

    def test_detector_contract_refuses_a_drifted_keychain_tool(self):
        swapped = self.mutated(
            authentication__security_tool={
                "path": self.contract["authentication"]["security_tool"]["path"],
                "sha256": "0" * 64,
                "identity": self.contract["authentication"]["security_tool"]["identity"]})
        with self.assertRaisesRegex(control.ContractError, "keychain tool"):
            control._validate_detector_execution_contract_value(
                swapped, recapture_executable=False, recapture_authentication=True)
        binding = copy.deepcopy(self.contract["authentication"])
        binding.pop("security_tool")
        self.refuses(self.mutated(authentication=binding), "authentication binding")

    def test_detector_contract_refuses_an_invalid_keychain_tool_binding(self):
        tool = self.contract["authentication"]["security_tool"]
        self.refuses(self.mutated(authentication__security_tool={
            **tool, "path": "security"}), "keychain tool path must be absolute")
        self.refuses(self.mutated(authentication__security_tool={
            **tool, "identity": {**tool["identity"], "mode": 0o100600}}),
            "keychain tool is not executable")
        drifted = self.mutated(authentication__security_tool={
            **tool, "identity": {**tool["identity"],
                                 "inode": tool["identity"]["inode"] + 1}})
        with self.assertRaisesRegex(
            control.ContractError, "keychain tool identity changed"
        ):
            control._validate_detector_execution_contract_value(
                drifted, recapture_executable=False, recapture_authentication=True)

    def test_detector_contract_refuses_a_missing_trust_boundary_statement(self):
        for key in ("catalog_probe_reproducibility", "catalog_stderr",
                    "host_binding", "effort_enforcement", "artifact_source",
                    "credential_policy", "credential_downgrade_statement",
                    "credential_fallback_probe", "hostile_config_probe",
                    "attestation_tool", "output_schema_wire"):
            self.refuses(self.mutated(**{f"trust_boundary__{key}": control}),
                         "trust boundary differs from policy")

    def test_detector_trust_boundary_names_every_recorded_disposition(self):
        boundary = control._detector_claude_trust_boundary()
        self.assertEqual(boundary["catalog_probe_reproducibility"],
                         "LIVE_RUN_DIGEST_RECORDED_NOT_IN_CONTRACT_ID_2_1_270")
        self.assertEqual(boundary["catalog_stderr"], "ATTESTED_NOT_PINNED")
        self.assertEqual(boundary["host_binding"]["policy"], "SINGLE_HOST_BOUND_V1")
        self.assertEqual(boundary["host_binding"]["identity_sha256"],
                         control.sha256_value(control.DETECTOR_HOST_BINDING_VALUES))
        self.assertEqual(boundary["attestation_tool"],
                         "PINNED_BY_DIGEST_NOT_GATED_TO_REVIEWED_PATH")
        self.assertEqual(boundary["output_schema_wire"],
                         "META_REF_DROPPED_FOR_CLI_2_1_270")
        literal = control._detector_literal_environment(
            control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(control.DETECTOR_HOST_BINDING_VALUES["home"], literal["HOME"])
        self.assertEqual(control.DETECTOR_HOST_BINDING_VALUES["user"], literal["USER"])


class DetectorClaudeProbeTests(HermeticDetectorFixture):
    """Every contract-creation probe refusal, one fake defect each."""

    def refuses(self, mode, expected):
        with self.assertRaisesRegex(control.ContractError, expected):
            self.claude_contract(cli_mode=mode)

    def test_detector_contract_creation_succeeds_on_a_conforming_cli(self):
        contract = self.claude_contract()
        self.assertEqual(contract["event_protocol"],
                         control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        self.assertEqual(contract["authentication"]["mode"], "CLAUDE_OAUTH_KEYCHAIN")
        self.assertEqual(contract["model_metadata"]["cli_catalog"]["slug"],
                         control.DETECTOR_MODEL)

    def test_detector_contract_creation_is_reproducible_from_pinned_inputs(self):
        executable = self.claude_cli("ok")
        shim = self.security_shim()
        made = [control.create_detector_execution_contract(
            executable, control.sha256_file(executable),
            control.DETECTOR_CLI_VERSION, self.home, self.claude_home,
            security_executable=shim) for _ in range(2)]
        self.assertEqual(made[0]["contract_id"], made[1]["contract_id"])
        self.assertNotEqual(
            made[0]["model_metadata"]["cli_catalog"]["raw_sha256"],
            made[1]["model_metadata"]["cli_catalog"]["raw_sha256"])

    def test_detector_contract_creation_probes_the_production_schema(self):
        """DRYRUN-03 regression: creation must exercise the REAL schema."""
        contract = self.claude_contract()
        self.assertEqual(contract["output_schema"]["wire_projection"]["rule"],
                         "DROP_UNRESOLVABLE_META_SCHEMA_REF_2_1_270")

    def test_detector_contract_creation_refuses_a_cli_that_rejects_the_projection(self):
        with self.assertRaisesRegex(
            control.ContractError,
            "rejected the detector output-schema wire projection"
        ):
            self.claude_contract(cli_mode="rejects_production_schema")

    def test_detector_contract_creation_refuses_a_malformed_schema_probe_answer(self):
        with self.assertRaisesRegex(
            control.ContractError, "did not satisfy the pinned schema shape"
        ):
            self.claude_contract(cli_mode="schema_probe_malformed")

    def test_detector_contract_creation_refuses_version_probe_stderr(self):
        self.refuses("version_stderr", "version probe wrote unexpected stderr")

    def test_detector_contract_creation_refuses_a_failed_calibration_probe(self):
        self.refuses("calibration_fails", "calibration probe failed")

    def test_detector_contract_creation_refuses_a_wrong_calibration_answer(self):
        self.refuses("calibration_wrong_answer", "did not answer its own schema")

    def test_detector_contract_creation_refuses_an_oversized_probe_output(self):
        self.refuses("oversized_stderr", "probe exceeded its output bound")

    def test_detector_contract_creation_refuses_a_reachable_credential_fallback(self):
        self.refuses("credential_fallback_succeeds",
                     "credential fallback probe did not fail closed")

    def test_detector_contract_creation_refuses_a_failed_hostile_probe(self):
        self.refuses("hostile_probe_fails", "hostile-configuration probe failed")

    def test_detector_contract_creation_refuses_a_leaked_canary(self):
        self.refuses("canary_leak", "leaked the canary")

    def test_detector_contract_creation_refuses_a_present_canary(self):
        self.refuses("canary_present", "local configuration reached the detector")

    def test_detector_contract_creation_refuses_a_subscription_downgrade(self):
        with self.assertRaisesRegex(control.ContractError, "subscription plan drifted"):
            self.claude_contract(security_mode="ok", subscription="pro")

    def test_detector_contract_creation_refuses_a_drifted_keychain_account(self):
        with self.assertRaisesRegex(control.ContractError, "keychain identity drifted"):
            self.claude_contract(security_mode="ok", account="someone-else")


class DetectorStrictModeTests(HermeticDetectorFixture):
    """F-01: strict recreate-and-compare dispatches on the contract's protocol."""

    def test_detector_strict_mode_refuses_a_disagreeing_protocol_pin(self):
        contract = self.claude_contract()
        path = self.write_contract(contract)
        with self.assertRaisesRegex(
            control.ContractError, "protocol differs from the caller pin"
        ):
            control.validate_detector_execution_contract(
                path, control.sha256_bytes(path.read_bytes()),
                expected_executable_path=contract["executable"]["path"],
                expected_executable_sha256=contract["executable"]["sha256"],
                expected_version=contract["version"],
                expected_authentication_home=self.home,
                expected_codex_auth_home=self.claude_home,
                event_protocol=control.DETECTOR_CODEX_EVENT_PROTOCOL)

    def test_detector_strict_mode_cross_checks_the_caller_version_against_the_contract(self):
        # The strict path passes the CONTRACT's own protocol into the recreate,
        # so a caller who pins the OTHER protocol's version is told exactly that
        # -- rather than having a whole other protocol's contract built and
        # diffed, which reports only a generic "differs from caller pins".
        contract = self.claude_contract()
        path = self.write_contract(contract)
        with self.assertRaisesRegex(
            control.ContractError, "disagrees with the pinned CLI version"
        ):
            control.validate_detector_execution_contract(
                path, control.sha256_bytes(path.read_bytes()),
                expected_executable_path=contract["executable"]["path"],
                expected_executable_sha256=contract["executable"]["sha256"],
                expected_version=control.DETECTOR_CODEX_VERSION,
                expected_authentication_home=self.home,
                expected_codex_auth_home=self.claude_home)

    def test_detector_strict_mode_recreates_under_the_retained_codex_protocol(self):
        # The dispatch-never-replace invariant at the CLI boundary: a retained
        # Codex contract must pass the STRONGEST check, not merely parse, while
        # the module default names the Claude protocol.
        self.assertEqual(control.DETECTOR_EVENT_PROTOCOL,
                         control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
        executable, codex_home, contract = self.codex_contract()
        # F-05 regression: the bundled-model catalog lookup must resolve through
        # policy["model"], not the module DETECTOR_MODEL which now names Claude.
        self.assertNotEqual(control.DETECTOR_MODEL, "gpt-5.6-sol")
        self.assertEqual(contract["model_metadata"]["cli_catalog"]["slug"],
                         "gpt-5.6-sol")
        path = self.write_contract(contract, "codex.json")
        strict = control.validate_detector_execution_contract(
            path, control.sha256_bytes(path.read_bytes()),
            expected_executable_path=executable,
            expected_executable_sha256=control.sha256_file(executable),
            expected_version=control.DETECTOR_CODEX_VERSION,
            expected_authentication_home=self.home,
            expected_codex_auth_home=codex_home)
        self.assertEqual(strict["contract_id"], contract["contract_id"])

    def test_detector_strict_mode_recreates_under_the_claude_protocol(self):
        executable = self.claude_cli("ok")
        shim = self.security_shim()
        contract = control.create_detector_execution_contract(
            executable, control.sha256_file(executable),
            control.DETECTOR_CLI_VERSION, self.home, self.claude_home,
            security_executable=shim)
        path = self.write_contract(contract, "claude.json")
        strict = control.validate_detector_execution_contract(
            path, control.sha256_bytes(path.read_bytes()),
            expected_executable_path=executable,
            expected_executable_sha256=control.sha256_file(executable),
            expected_version=control.DETECTOR_CLI_VERSION,
            expected_authentication_home=self.home,
            expected_codex_auth_home=self.claude_home,
            security_executable=shim)
        self.assertEqual(strict["contract_id"], contract["contract_id"])


class DetectorProviderProfileCandidateTests(unittest.TestCase):
    """No-model proof for the candidate v3 version-flexible profile boundary."""

    def setUp(self):
        from scripts.masterpiece import detector_profiles as profiles
        self.profiles = profiles
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.home = self.root / "home"
        self.home.mkdir()
        auth = {"mode": "CLAUDE_OAUTH_KEYCHAIN", "home": str(self.home),
                "user": "milton", "config_dir": None}
        self.profile = {
            "schema_version": 3,
            "kind": profiles.PROFILE_KIND,
            "provider": "ANTHROPIC_CLAUDE_CODE",
            "event_protocol": profiles.CLAUDE_ADAPTER,
            "cli_version": "2.1.280 (Claude Code)",
            "model": "claude-opus-5", "canonical_model": "claude-opus-5",
            "model_metadata_source": "https://platform.claude.com/docs/en/models/opus-5/overview",
            "model_metadata_retrieved": control.DETECTOR_MODEL_METADATA_RETRIEVED,
            "context_window_tokens": 1000000, "max_output_tokens": 64000,
            "input_token_limit": 272000, "helper_models": [],
            "reasoning_effort": "xhigh", "auth_context": auth,
            "argv_template": profiles.expected_argv("claude-opus-5", "xhigh"),
            "environment": profiles.expected_environment(auth),
        }
        self.refresh_id()
        self.registry = {"schema_version": 1, "kind": profiles.REGISTRY_KIND,
                         "profiles": [copy.deepcopy(self.profile)]}

    def refresh_id(self):
        self.profile["profile_id"] = self.profiles.profile_id(self.profile)

    def fake(self, *, version="2.1.280 (Claude Code)", logged_in=True):
        path = self.root / "claude"
        path.write_text(
            "#!/usr/bin/env python3\n"
            "import json,sys\n"
            f"version={version!r}\n"
            f"logged_in={logged_in!r}\n"
            "if sys.argv[1:]==['--version']: print(version)\n"
            "elif sys.argv[1:]==['auth','status','--json']: "
            "print(json.dumps({'loggedIn':logged_in}))\n"
            "else: raise SystemExit(2)\n"
        )
        path.chmod(0o700)
        return path, control.sha256_file(path)

    def test_profile_requires_exact_reviewed_registry_entry(self):
        self.assertEqual(
            self.profiles.validate_admitted(self.profile, self.registry)["profile_id"],
            self.profile["profile_id"])
        mutated = copy.deepcopy(self.profile)
        mutated["model"] = "claude-sonnet-5"
        mutated["model_metadata_source"] = "https://platform.claude.com/docs/en/models/sonnet-5/overview"
        mutated["argv_template"] = self.profiles.expected_argv("claude-sonnet-5", "xhigh")
        mutated["profile_id"] = self.profiles.profile_id(mutated)
        with self.assertRaisesRegex(self.profiles.ProfileError, "not exactly admitted"):
            self.profiles.validate_admitted(mutated, self.registry)
        with self.assertRaisesRegex(self.profiles.ProfileError, "not exactly admitted"):
            self.profiles.validate_admitted(self.profile, {**self.registry, "profiles": []})

    def test_profile_refuses_protocol_argv_and_auth_environment_drift(self):
        for field, value, expected in (
            ("event_protocol", "CLAUDE_CODE_STREAM_JSON_V2", "unreviewed adapter"),
            ("argv_template", ["claude", "-p"], "argv changed"),
            ("environment", {**self.profile["environment"], "ANTHROPIC_API_KEY": "x"},
             "environment changed"),
        ):
            mutated = copy.deepcopy(self.profile)
            mutated[field] = value
            mutated["profile_id"] = self.profiles.profile_id(mutated)
            with self.subTest(field=field), self.assertRaisesRegex(
                self.profiles.ProfileError, expected
            ):
                self.profiles.validate_candidate(mutated)

    def test_profile_cannot_raise_the_current_blueprint_input_ceiling(self):
        inflated = copy.deepcopy(self.profile)
        inflated["input_token_limit"] = 272001
        inflated["profile_id"] = self.profiles.profile_id(inflated)
        with self.assertRaisesRegex(self.profiles.ProfileError, "token limits are unsafe"):
            self.profiles.validate_candidate(inflated)

    def test_current_official_model_page_must_match_exact_model(self):
        profile = copy.deepcopy(self.profile)
        profile["model_metadata_source"] = (
            "https://platform.claude.com/docs/en/models/opus-5/overview"
        )
        profile["profile_id"] = self.profiles.profile_id(profile)
        self.profiles.validate_candidate(profile)
        for source in (
            "https://platform.claude.com/docs/en/models/sonnet-5/overview",
            "https://platform.claude.com.evil/docs/en/models/opus-5/overview",
            "https://platform.claude.com/docs/en/models/opus-5/overview?x=1",
            "https://docs.claude.com/en/docs/about-claude/models/overview",
            "https://docs.claude.com.evil/en/docs/about-claude/models/overview",
        ):
            altered = copy.deepcopy(profile)
            altered["model_metadata_source"] = source
            altered["profile_id"] = self.profiles.profile_id(altered)
            with self.subTest(source=source), self.assertRaisesRegex(
                self.profiles.ProfileError, "official model source is invalid"
            ):
                self.profiles.validate_candidate(altered)

    def test_preflight_binds_exact_version_and_requires_headless_auth(self):
        path, sha = self.fake()
        observed = self.profiles.preflight(path, sha, self.profile)
        self.assertEqual(observed["authentication"], "OBSERVED_AUTHENTICATED")
        self.assertEqual(observed["executable_sha256"], sha)
        path, sha = self.fake(version="2.1.281 (Claude Code)")
        with self.assertRaisesRegex(self.profiles.ProfileError, "version differs"):
            self.profiles.preflight(path, sha, self.profile)
        path, sha = self.fake(logged_in=False)
        with self.assertRaisesRegex(self.profiles.ProfileError, "not authenticated"):
            self.profiles.preflight(path, sha, self.profile)
        with self.assertRaisesRegex(self.profiles.ProfileError, "digest changed"):
            self.profiles.preflight(path, "0" * 64, self.profile)

    def test_reviewed_profile_stream_binds_version_model_auth_and_terminal(self):
        stream = [_copy(CLAUDE_INIT, claude_code_version="2.1.280"),
                  CLAUDE_ASSISTANT, CLAUDE_RESULT]
        summary = control._detector_event_summary_reviewed_profile(
            _claude_stream(stream), "profiled detector", profile=self.profile,
            reviewed_registry=self.registry, require_success=True)
        self.assertEqual(
            summary["protocol"], self.profiles.runtime_protocol(self.profile)
        )
        mutations = (
            ([_copy(stream[0], claude_code_version="2.1.281"), *stream[1:]],
             "unreviewed CLI version"),
            ([_copy(stream[0], model="claude-sonnet-5"), *stream[1:]],
             "model other than"),
            ([_copy(stream[0], apiKeySource="apiKey"), *stream[1:]],
             "leaked API-key"),
            (stream[:-1], "missing its required init/result"),
            ([*stream[:-1], _copy(CLAUDE_RESULT, modelUsage={})],
             "lacks profiled model-usage evidence"),
            ([*stream[:-1], _copy(CLAUDE_RESULT,
                                  modelUsage={"claude-opus-5": {
                                      **CLAUDE_MODEL_USAGE["claude-opus-5"],
                                      "canonicalModel": "claude-opus-5-20260923"}})],
             "unreviewed snapshot"),
        )
        for events, message in mutations:
            with self.subTest(message=message), self.assertRaisesRegex(
                control.ContractError, message
            ):
                control._detector_event_summary_reviewed_profile(
                    _claude_stream(events), "profiled detector",
                    profile=self.profile, reviewed_registry=self.registry,
                    require_success=True)
        with self.assertRaisesRegex(control.ContractError, "not exactly admitted"):
            control._detector_event_summary_reviewed_profile(
                _claude_stream(stream), "profiled detector", profile=self.profile,
                reviewed_registry={**self.registry, "profiles": []},
                require_success=True)

    def test_v3_candidate_contract_never_grants_run_authority(self):
        path, sha = self.fake()
        observation = self.profiles.preflight(path, sha, self.profile)
        contract = self.profiles.create_candidate_contract(
            self.profile, self.registry, observation)
        self.assertEqual(contract["authority"], "PREFLIGHT_ONLY_NOT_RUNNABLE")
        self.profiles.validate_candidate_contract(contract, self.registry)
        altered = copy.deepcopy(contract)
        altered["preflight"]["executable_sha256"] = "0" * 64
        with self.assertRaisesRegex(self.profiles.ProfileError, "contract changed"):
            self.profiles.validate_candidate_contract(altered, self.registry)
        with self.assertRaisesRegex(self.profiles.ProfileError, "registry binding changed"):
            self.profiles.validate_candidate_contract(
                contract, {**self.registry, "profiles": []})

    def test_control_plane_candidate_dispatch_stays_out_of_v2_runtime(self):
        path, sha = self.fake()
        profile_path = self.root / "profile.json"
        profile_path.write_bytes(self.profiles.canonical_bytes(self.profile) + b"\n")
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            candidate = control.create_detector_profile_candidate_contract(
                HERE.parents[1], profile_path, path, sha)
            stored = self.root / "candidate.json"
            stored.write_bytes(control.canonical_bytes(candidate) + b"\n")
            self.assertEqual(
                control.validate_detector_profile_candidate_contract(
                    HERE.parents[1], stored, control.sha256_file(stored))["contract_id"],
                candidate["contract_id"])
        with self.assertRaisesRegex(
            control.ContractError, "preflight-only; canonical calibration"
        ):
            control._validate_detector_execution_contract_value(candidate)


class DetectorDynamicExecutionContractTests(HermeticDetectorFixture):
    """Exercise a reviewed v3 profile through real fake-CLI probes, not a model."""

    def setUp(self):
        super().setUp()
        from scripts.masterpiece import detector_profiles as profiles
        self.profiles = profiles
        auth = {"mode": "CLAUDE_OAUTH_KEYCHAIN", "home": str(self.home),
                "user": "milton", "config_dir": None}
        self.profile = {
            "schema_version": 3, "kind": profiles.PROFILE_KIND,
            "provider": "ANTHROPIC_CLAUDE_CODE",
            "event_protocol": profiles.CLAUDE_ADAPTER,
            "cli_version": "2.1.281 (Claude Code)",
            "model": "claude-opus-5", "canonical_model": "claude-opus-5",
            "model_metadata_source": "https://platform.claude.com/docs/en/models/opus-5/overview",
            "model_metadata_retrieved": control.DETECTOR_MODEL_METADATA_RETRIEVED,
            "context_window_tokens": 1000000, "max_output_tokens": 64000,
            "input_token_limit": 272000,
            "helper_models": ["claude-haiku-4-5-20251001"],
            "reasoning_effort": "xhigh", "auth_context": auth,
            "argv_template": profiles.expected_argv("claude-opus-5", "xhigh"),
            "environment": profiles.expected_environment(auth),
        }
        self.profile["profile_id"] = profiles.profile_id(self.profile)
        self.registry = {"schema_version": 1, "kind": profiles.REGISTRY_KIND,
                         "profiles": [copy.deepcopy(self.profile)]}
        self.protocol = profiles.runtime_protocol(self.profile)
        self.exe = self.base / "claude-v3"
        self.exe.write_text(
            FAKE_CLAUDE_MODES.replace("__MODE__", repr("ok"))
            .replace("2.1.270", "2.1.281")
        )
        self.exe.chmod(0o755)
        self.shim = self.security_shim()

    def dynamic_contract(self):
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            return control.create_detector_execution_contract(
                self.exe, control.sha256_file(self.exe),
                self.profile["cli_version"], self.home, self.claude_home,
                event_protocol=self.protocol, security_executable=self.shim)

    def test_v3_contract_creation_and_strict_replay_use_exact_profile(self):
        contract = self.dynamic_contract()
        self.assertEqual(contract["schema_version"], 3)
        self.assertEqual(contract["event_protocol"], self.protocol)
        self.assertEqual(contract["provider_profile"], self.profile)
        path = self.write_contract(contract, "dynamic.json")
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            strict = control.validate_detector_execution_contract(
                path, control.sha256_file(path),
                expected_executable_path=self.exe,
                expected_executable_sha256=control.sha256_file(self.exe),
                expected_version=self.profile["cli_version"],
                expected_authentication_home=self.home,
                expected_codex_auth_home=self.claude_home,
                event_protocol=self.protocol,
                security_executable=self.shim)
        self.assertEqual(strict["contract_id"], contract["contract_id"])

    def test_v3_contract_refuses_changed_profile_and_unreviewed_version(self):
        contract = self.dynamic_contract()
        altered = copy.deepcopy(contract)
        altered["provider_profile"]["model"] = "claude-sonnet-5"
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            with self.assertRaisesRegex(control.ContractError, "profile binding changed"):
                control._validate_detector_execution_contract_value(
                    altered, recapture_executable=False,
                    recapture_authentication=False)
            with self.assertRaisesRegex(control.ContractError, "not a reviewed version"):
                control.create_detector_execution_contract(
                    self.exe, control.sha256_file(self.exe),
                    "2.1.282 (Claude Code)", self.home, self.claude_home,
                    security_executable=self.shim)

    def test_retained_version_keeps_v2_default_with_explicit_v3_option(self):
        profile = copy.deepcopy(self.profile)
        profile["cli_version"] = control.DETECTOR_CLI_VERSION
        profile["profile_id"] = self.profiles.profile_id(profile)
        registry = {**self.registry, "profiles": [profile]}
        protocol = self.profiles.runtime_protocol(profile)
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=registry):
            self.assertEqual(
                control._detector_protocol_for_version(control.DETECTOR_CLI_VERSION),
                control.DETECTOR_CLAUDE_EVENT_PROTOCOL)
            self.assertEqual(
                control._detector_protocol_for_version(
                    control.DETECTOR_CLI_VERSION, protocol), protocol)

    def test_v3_calibration_event_can_materialize_and_replay(self):
        contract = self.dynamic_contract()
        result = {
            "angle": "schema-probe",
            "execution": {"nonce": "0" * 32,
                          "detector_contract_id": contract["contract_id"]},
            "examined": [],
            "coverage": {"assigned_file_count": 0,
                         "reviewed_file_count": 0, "limit_hit": False},
            "findings": [],
        }
        events = _claude_stream([
            _copy(CLAUDE_INIT, claude_code_version="2.1.281"),
            CLAUDE_ASSISTANT, CLAUDE_USER,
            _copy(CLAUDE_RESULT, structured_output=result),
        ])
        output = self.base / "v3-calibration.result.json"
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            summary = control._detector_event_summary(
                events, "v3 calibration", require_success=True,
                angle="schema-probe", assigned_paths=[],
                execution_nonce="0" * 32,
                detector_contract_id=contract["contract_id"],
                event_protocol=self.protocol)
            control._detector_materialize_artifact(contract, summary, output)
            replay = control._validate_detector_event_stream(
                events, "v3 calibration", angle="schema-probe",
                assigned_paths=[], execution_nonce="0" * 32,
                detector_contract_id=contract["contract_id"],
                final_result=result, event_protocol=self.protocol)
        self.assertEqual(output.read_bytes(), control.canonical_bytes(result) + b"\n")
        self.assertEqual(replay, summary)

    def test_v3_contract_enters_canonical_run_plan_with_exact_binding(self):
        from test_control_plane import (
            init_repo, git, write_json, write_fixture_corpus_contract,
        )
        case_root = self.base / "run-plan-case"
        case_root.mkdir()
        root = init_repo(case_root, file_count=1).resolve()
        (root / "src/file-0.txt").write_text("review target\n")
        git(root, "add", ".")
        git(root, "-c", "user.name=Control Test", "-c",
            "user.email=control@example.invalid", "commit", "-qm", "review target")
        ref = git(root, "rev-parse", "HEAD")
        angle_dir = root / "scripts/masterpiece/angles"
        angle_dir.mkdir()
        tasks = []
        for number in range(1, 11):
            (angle_dir / f"c{number}.txt").write_text("review fixture\n")
            row = {"id": f"c{number}", "kind": "sweep",
                   "brief": f"c{number}.txt"}
            if number == 10:
                row.update(kind="self_review", pinned_ref=ref,
                           assignment="pinned_diff")
            tasks.append(row)
        write_json(angle_dir / "manifest.json", {
            "schema_version": 2,
            "corpus_contract": control.CANONICAL_CORPUS_CONTRACT_PATH,
            "tasks": tasks,
        })
        write_fixture_corpus_contract(root)
        git(root, "add", ".")
        git(root, "-c", "user.name=Control Test", "-c",
            "user.email=control@example.invalid", "commit", "-qm", "questions")
        prompt = self.base / "dynamic-common.txt"
        prompt.write_text("FROZEN MASTERPIECE QUESTION\n")
        matrix_path = self.base / "dynamic-matrix.json"
        control.create_partition_plan(
            root, root / control.CANONICAL_REACHABLE_PATH,
            control.CANONICAL_ANGLES_MANIFEST_PATH, ref, prompt, matrix_path)
        contract = self.dynamic_contract()
        round_dir = self.base / "dynamic-round"
        round_dir.mkdir()
        common = round_dir / "_common.txt"
        common.write_bytes(prompt.read_bytes())
        contract_path = self.write_contract(contract, "dynamic-plan-contract.json")
        source_path = round_dir / "_source.pre.json"
        control.create_source_snapshot(root, source_path)
        with mock.patch.object(control, "_canonical_detector_profile_registry",
                               return_value=self.registry):
            plan = control.create_detector_run_plan(
                root, matrix_path, source_path, common, round_dir,
                900, "fresh_sweep", "fresh_sweep",
                round_dir / "_run-plan.json", contract_path,
                frozen_matrix=True)
        self.assertEqual(plan["detector_execution"]["contract_id"],
                         contract["contract_id"])
        self.assertEqual(plan["detector_execution"]["event_protocol"],
                         self.protocol)
        self.assertGreater(len(plan["tasks"]), 0)
