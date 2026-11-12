#!/usr/bin/env node
/**
 * Feature 81 FR-008 / US-81.4 (BP-BLUEPRINT-0440-001, SC-006): the release
 * security verdict for one exact artifact digest and production profile.
 *
 * Mirrors evaluateReleaseSecurity in
 * backend/src/common/graph-security-operations-incidents-policy-helper.ts.
 * The verdict is BLOCKED, with every reason named, while any critical threat
 * or privacy decision is unresolved, any critical exception lacks a current
 * owner or recovery proof bound to this digest and profile, any control lacks
 * mutation proof, any required signal / recovery path / scan is missing or
 * unavailable, or the profile declares no requirements at all. ELIGIBLE binds
 * the exact digest and profile, never a checklist label.
 *
 * Input: the threat-exception register (docs/security/threat-exception-register.json).
 * Entries marked `"template": true` are ignored: a template never satisfies
 * or waives anything.
 *
 * Usage:
 *   node scripts/evaluate-release-security.mjs --register <file.json>
 *     --artifact-digest <sha256:...> --profile <PROFILE_ID> [--now <iso>] [--json]
 * Exit 0 only for ELIGIBLE.
 */

import { readFileSync } from "node:fs";
import process from "node:process";

export const DEFAULT_REGISTER_PATH = "docs/security/threat-exception-register.json";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const live = (list) =>
  Array.isArray(list) ? list.filter((e) => isObject(e) && e.template !== true) : [];
const strings = (list) =>
  Array.isArray(list) ? list.filter((s) => typeof s === "string" && s.trim() !== "") : [];
const instantOrNull = (v) => {
  if (typeof v !== "string" || v.trim() === "") return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t);
};

/** Read and parse a register; null when missing or not a JSON object. */
export function readRegister(path = DEFAULT_REGISTER_PATH) {
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Build the policy input for one digest + profile from the register. */
export function inputFromRegister(register, artifactDigest, profileId, now) {
  const reg = isObject(register) ? register : {};
  const required = isObject(reg.requiredByProfile) && profileId
    ? reg.requiredByProfile[profileId]
    : null;
  return {
    artifactDigest,
    profileId,
    decisions: live(reg.decisions),
    exceptions: live(reg.exceptions).map((e) => ({
      ...e,
      ownerActive: e.ownerActive === true,
      expiresAt: instantOrNull(e.expiresAt),
    })),
    controls: live(reg.controls),
    signals: live(reg.signals),
    recoveryPaths: live(reg.recoveryPaths),
    scans: live(reg.scans),
    required: {
      controlIds: strings(required?.controlIds),
      signalIds: strings(required?.signalIds),
      recoveryPathIds: strings(required?.recoveryPathIds),
      scanners: strings(required?.scanners),
    },
    now,
  };
}

/** Mirror of the TS evaluateReleaseSecurity. */
export function evaluateReleaseSecurity(input) {
  const reasons = [];
  const digest = input.artifactDigest || null;
  const profile = input.profileId || null;
  if (!digest) reasons.push({ code: "artifact_digest_missing", ref: "-" });
  if (!profile) reasons.push({ code: "profile_missing", ref: "-" });
  const req = input.required;
  if (
    req.controlIds.length === 0 ||
    req.signalIds.length === 0 ||
    req.recoveryPathIds.length === 0 ||
    req.scanners.length === 0
  ) {
    reasons.push({ code: "requirements_missing", ref: "-" });
  }
  const missing = (ids, have, code) => {
    for (const id of ids) if (!have.includes(id)) reasons.push({ code, ref: id });
  };
  missing(req.controlIds, input.controls.map((c) => c.controlId), "control_missing");
  missing(req.signalIds, input.signals.map((s) => s.signalId), "signal_missing");
  missing(req.recoveryPathIds, input.recoveryPaths.map((p) => p.pathId), "recovery_path_missing");
  missing(req.scanners, input.scans.map((s) => s.scanner), "scan_missing");
  for (const d of input.decisions) {
    // An unrecognised severity is treated as CRITICAL (the JSON is untyped).
    const nonCritical = ["HIGH", "MEDIUM", "LOW"].includes(d.severity);
    if (nonCritical || d.resolution === "RESOLVED") continue;
    if (d.resolution !== "EXCEPTED") {
      // UNRESOLVED, or anything that is not a recognised resolution.
      reasons.push({ code: "decision_unresolved", ref: d.decisionId });
      continue;
    }
    const ex = input.exceptions.find(
      (e) => e.decisionId === d.decisionId && e.artifactDigest === digest && e.profileId === profile,
    );
    if (!ex) {
      reasons.push({ code: "exception_missing", ref: d.decisionId });
      continue;
    }
    if (!ex.ownerRef || !ex.ownerActive) {
      reasons.push({ code: "exception_unowned", ref: ex.exceptionId });
    }
    if (!ex.recoveryProofRef) {
      reasons.push({ code: "exception_recovery_proof_missing", ref: ex.exceptionId });
    }
    if (ex.expiresAt && ex.expiresAt.getTime() <= input.now.getTime()) {
      reasons.push({ code: "exception_expired", ref: ex.exceptionId });
    }
  }
  for (const c of input.controls) {
    if (!c.mutationProofRef) reasons.push({ code: "mutation_proof_missing", ref: c.controlId });
  }
  for (const s of input.signals) {
    if (s.available !== true) reasons.push({ code: "signal_unavailable", ref: s.signalId });
  }
  for (const p of input.recoveryPaths) {
    if (p.available !== true) reasons.push({ code: "recovery_path_unavailable", ref: p.pathId });
    if (!p.ownerRef) reasons.push({ code: "recovery_path_unowned", ref: p.pathId });
  }
  for (const s of input.scans) {
    if (s.verdict !== "PASSED") reasons.push({ code: "scan_failed", ref: s.scanner });
    else if (s.artifactDigest !== digest) {
      reasons.push({ code: "scan_artifact_mismatch", ref: s.scanner });
    }
  }
  return {
    artifactDigest: digest,
    profileId: profile,
    verdict: reasons.length === 0 ? "ELIGIBLE" : "BLOCKED",
    reasons,
  };
}

/** Register file -> verdict; an unreadable register is itself a block. */
export function evaluateRegister(register, artifactDigest, profileId, now = new Date()) {
  const verdict = evaluateReleaseSecurity(
    inputFromRegister(register, artifactDigest || null, profileId || null, now),
  );
  if (!isObject(register)) {
    return {
      ...verdict,
      verdict: "BLOCKED",
      reasons: [{ code: "register_invalid", ref: "-" }, ...verdict.reasons],
    };
  }
  return verdict;
}

export const formatReasons = (verdict) =>
  verdict.reasons.map((r) => `${r.code}(${r.ref})`).join(", ");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--json") args.json = true;
    else if (a.startsWith("--")) {
      args[a.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const now = args.now ? instantOrNull(args.now) : new Date();
  if (!now) {
    console.error("::error::Release security verdict BLOCKED: invalid --now");
    return 1;
  }
  const register = readRegister(args.register || DEFAULT_REGISTER_PATH);
  const verdict = evaluateRegister(register, args["artifact-digest"], args.profile, now);
  if (args.json) console.log(JSON.stringify(verdict));
  if (verdict.verdict === "ELIGIBLE") {
    console.log(
      `Release security verdict ELIGIBLE for ${verdict.artifactDigest} / ${verdict.profileId}`,
    );
    return 0;
  }
  console.error(
    `::error::Release security verdict BLOCKED for ${verdict.artifactDigest ?? "-"} / ${
      verdict.profileId ?? "-"
    }: ${formatReasons(verdict)}`,
  );
  return 1;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main());
