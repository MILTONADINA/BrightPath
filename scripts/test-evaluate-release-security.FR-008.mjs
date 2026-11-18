#!/usr/bin/env node
/**
 * FR-008 / SC-006 table-driven cases for scripts/evaluate-release-security.mjs:
 * each missing item blocks the exact artifact. Run:
 *   node scripts/test-evaluate-release-security.FR-008.mjs
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateRegister } from "./evaluate-release-security.mjs";
import { completeRegister, DIGEST, NOW, PROFILE, runCases } from "./release-security-fixture.mjs";

const verdictOf = (register, digest = DIGEST, profile = PROFILE) =>
  evaluateRegister(register, digest, profile, NOW);
const codes = (v) => v.reasons.map((r) => `${r.code}:${r.ref}`);

const mutations = [
  ["critical decision unresolved", (r) => { r.decisions[0].resolution = "UNRESOLVED"; }, "decision_unresolved:THREAT-001"],
  ["critical privacy decision unresolved", (r) => { r.decisions[1].resolution = "UNRESOLVED"; }, "decision_unresolved:PRIV-001"],
  ["unknown severity is treated as critical", (r) => { r.decisions[2].severity = "critical"; }, "decision_unresolved:THREAT-LOW"],
  ["exception missing", (r) => { r.exceptions = []; }, "exception_missing:THREAT-001"],
  ["exception owner missing", (r) => { r.exceptions[0].ownerRef = null; }, "exception_unowned:EXC-001"],
  ["exception owner left", (r) => { r.exceptions[0].ownerActive = false; }, "exception_unowned:EXC-001"],
  ["exception recovery proof missing", (r) => { r.exceptions[0].recoveryProofRef = ""; }, "exception_recovery_proof_missing:EXC-001"],
  ["exception expired", (r) => { r.exceptions[0].expiresAt = "2026-11-01T00:00:00Z"; }, "exception_expired:EXC-001"],
  ["template exception never waives", (r) => { r.exceptions[0].template = true; }, "exception_missing:THREAT-001"],
  ["control lacks mutation proof", (r) => { r.controls[0].mutationProofRef = null; }, "mutation_proof_missing:CTRL-RESTORE-GUARD"],
  ["required control absent", (r) => { r.controls = []; }, "control_missing:CTRL-RESTORE-GUARD"],
  ["signal unavailable", (r) => { r.signals[0].available = false; }, "signal_unavailable:restore_duration_seconds"],
  ["required signal absent", (r) => { r.signals = []; }, "signal_missing:restore_duration_seconds"],
  ["recovery path unavailable", (r) => { r.recoveryPaths[0].available = false; }, "recovery_path_unavailable:RECOVERY-BACKUP-RESTORE"],
  ["recovery path unowned", (r) => { r.recoveryPaths[0].ownerRef = null; }, "recovery_path_unowned:RECOVERY-BACKUP-RESTORE"],
  ["required recovery path absent", (r) => { r.recoveryPaths = []; }, "recovery_path_missing:RECOVERY-BACKUP-RESTORE"],
  ["scan failed", (r) => { r.scans[0].verdict = "FAILED"; }, "scan_failed:zap-baseline"],
  ["scan bound to another artifact", (r) => { r.scans[0].artifactDigest = "sha256:other"; }, "scan_artifact_mismatch:zap-baseline"],
  ["required scan absent", (r) => { r.scans = []; }, "scan_missing:zap-baseline"],
  ["profile declares no requirements", (r) => { r.requiredByProfile = {}; }, "requirements_missing:-"],
];

const cases = [
  ["FR-008 a complete register is ELIGIBLE and binds the exact digest and profile", () => {
    const v = verdictOf(completeRegister());
    assert.equal(v.verdict, "ELIGIBLE", codes(v).join(","));
    assert.equal(v.artifactDigest, DIGEST);
    assert.equal(v.profileId, PROFILE);
  }],
  ...mutations.map(([name, mutate, expected]) => [`FR-008 BLOCKED when ${name}`, () => {
    const register = completeRegister();
    mutate(register);
    const v = verdictOf(register);
    assert.equal(v.verdict, "BLOCKED");
    assert.ok(codes(v).includes(expected), `${codes(v)} lacks ${expected}`);
  }]),
  ["FR-008 a missing digest, profile or register blocks", () => {
    assert.ok(codes(verdictOf(completeRegister(), null)).includes("artifact_digest_missing:-"));
    assert.ok(codes(verdictOf(completeRegister(), DIGEST, null)).includes("profile_missing:-"));
    assert.ok(codes(verdictOf(null)).includes("register_invalid:-"));
  }],
  ["FR-008 the checked-in register blocks every profile today", () => {
    const register = JSON.parse(
      readFileSync(new URL("../docs/security/threat-exception-register.json", import.meta.url), "utf8"),
    );
    const v = verdictOf(register);
    assert.equal(v.verdict, "BLOCKED");
    assert.ok(codes(v).includes("requirements_missing:-"));
  }],
];

process.exit(runCases(cases) === 0 ? 0 : 1);
