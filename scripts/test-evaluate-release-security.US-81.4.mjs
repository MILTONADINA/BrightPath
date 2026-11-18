#!/usr/bin/env node
/**
 * US-81.4 (BP-BLUEPRINT-0440-AC-001): a critical threat exception without an
 * owner or recovery proof blocks the exact artifact while all ordinary tests
 * pass; restoring owner and proof flips it only for that digest and profile.
 * Run: node scripts/test-evaluate-release-security.US-81.4.mjs
 */

import assert from "node:assert/strict";
import { evaluateRegister, main } from "./evaluate-release-security.mjs";
import { releaseSecurityProblems } from "./check-release-authority-readiness.mjs";
import { completeRegister, DIGEST, NOW, PROFILE, runCases } from "./release-security-fixture.mjs";

const OTHER_DIGEST = "sha256:2222222222222222222222222222222222222222222222222222222222222222";
const NO_PROFILE_PRODUCT = "| Approved release profile | None |";

const cases = [
  ["US-81.4 an exception without owner or recovery proof is BLOCKED and named as the reason", () => {
    for (const strip of [(e) => { e.ownerRef = null; }, (e) => { e.recoveryProofRef = null; }]) {
      const register = completeRegister(); // every ordinary scan and control is green
      strip(register.exceptions[0]);
      const v = evaluateRegister(register, DIGEST, PROFILE, NOW);
      assert.equal(v.verdict, "BLOCKED");
      assert.ok(v.reasons.every((r) => r.ref === "EXC-001"), JSON.stringify(v.reasons));
    }
  }],
  ["US-81.4 restoring owner and proof flips the verdict only for that digest and profile", () => {
    const register = completeRegister();
    assert.equal(evaluateRegister(register, DIGEST, PROFILE, NOW).verdict, "ELIGIBLE");
    assert.equal(evaluateRegister(register, OTHER_DIGEST, PROFILE, NOW).verdict, "BLOCKED");
    assert.equal(evaluateRegister(register, DIGEST, "OTHER_PROFILE", NOW).verdict, "BLOCKED");
  }],
  ["US-81.4 the release readiness path blocks a named release unless it is ELIGIBLE", () => {
    const blocked = completeRegister();
    blocked.exceptions[0].ownerRef = null;
    const out = releaseSecurityProblems({
      product: NO_PROFILE_PRODUCT, register: blocked, artifactDigest: DIGEST, profileId: PROFILE, now: NOW,
    });
    assert.equal(out.problems.length, 1);
    assert.match(out.problems[0], /exception_unowned\(EXC-001\)/);
    assert.deepEqual(
      releaseSecurityProblems({
        product: NO_PROFILE_PRODUCT, register: completeRegister(), artifactDigest: DIGEST, profileId: PROFILE, now: NOW,
      }).problems,
      [],
    );
  }],
  ["US-81.4 with no profile approved or named the readiness check stays fail-closed and activates nothing", () => {
    const out = releaseSecurityProblems({ product: NO_PROFILE_PRODUCT, register: completeRegister(), now: NOW });
    assert.deepEqual(out.problems, []);
    assert.equal(out.verdict.verdict, "BLOCKED");
    const approved = releaseSecurityProblems({ product: "| Approved release profile | X |", register: completeRegister(), now: NOW });
    assert.ok(approved.problems.length > 0);
  }],
  ["US-81.4 the CLI exits non-zero for BLOCKED", () => {
    assert.equal(main(["--register", "/nonexistent/register.json", "--artifact-digest", DIGEST, "--profile", PROFILE]), 1);
  }],
];

process.exit(runCases(cases) === 0 ? 0 : 1);
