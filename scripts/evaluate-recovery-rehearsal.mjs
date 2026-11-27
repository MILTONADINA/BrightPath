#!/usr/bin/env node
/**
 * Feature 81 FR-002 / US-81.1 (BP-BLUEPRINT-0436-001, SC-002): judge one
 * recovery rehearsal receipt for the exact artifact.
 *
 * Mirrors evaluateRecoveryRehearsal in
 * backend/src/common/graph-security-operations-incidents-policy-helper.ts.
 * The only constants are the OPS-BACKUP-002 evidence-freshness rules the spec
 * states as rules (heartbeat <= 26 h, receipt <= 35 days, claimable RTO =
 * measured drill value + 50 percent). The RTO/RPO targets are OWNER decisions
 * (OWNER-OPS-001-TARGETS) and arrive as arguments; with no target the verdict
 * is UNAVAILABLE (targets_undecided), never a default.
 *
 * Every receipt field is required. A missing or malformed field, a missing
 * artifact digest argument, or any unavailable condition is a failure.
 *
 * Exit 0 only when the verdict is MET and the targets are claimable.
 *
 * Usage:
 *   node scripts/evaluate-recovery-rehearsal.mjs --receipt <file.json>
 *     --artifact-digest <sha256:...> --rto-target-seconds <n>
 *     --rpo-target-seconds <n> [--heartbeat-at <iso>] [--now <iso>] [--json]
 */

import { readFileSync } from "node:fs";
import process from "node:process";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const BACKUP_HEARTBEAT_MAX_AGE_MS = 26 * HOUR_MS;
export const RESTORE_RECEIPT_MAX_AGE_MS = 35 * DAY_MS;
export const CLAIMABLE_RTO_FACTOR = 1.5;

export const RECOVERY_CLASSES = [
  "BACKUP_RESTORE",
  "MIGRATION",
  "MIXED_VERSION",
  "FEATURE_DISABLE",
  "PROVIDER_OUTAGE",
  "REGIONAL_DEPENDENCY_FAILURE",
  "MANUAL_OPERATION",
];

const STRING_FIELDS = [
  "artifactDigest",
  "recoveryClass",
  "scenario",
  "evidenceRef",
  "signalRef",
  "runbookRef",
];
const INSTANT_FIELDS = [
  "failureAt",
  "lastRecoverablePointAt",
  "serviceRestoredAt",
  "recordedAt",
];
const COUNT_FIELDS = [
  "measuredRtoSeconds",
  "measuredRpoSeconds",
  "effectsReconciled",
  "effectsReissued",
];

const parseInstant = (value) => {
  if (typeof value !== "string" || value.trim() === "") return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : new Date(t);
};

/** Field-level checks: every field present and well-formed. */
export function receiptFieldProblems(receipt) {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) {
    return ["missing_receipt"];
  }
  const problems = [];
  // The checked-in template is never evidence, whatever it is filled with.
  if (receipt.template !== false) problems.push("template_receipt");
  for (const f of STRING_FIELDS) {
    if (typeof receipt[f] !== "string" || receipt[f].trim() === "") {
      problems.push(`missing_field:${f}`);
    }
  }
  if (
    typeof receipt.recoveryClass === "string" &&
    receipt.recoveryClass.trim() !== "" &&
    !RECOVERY_CLASSES.includes(receipt.recoveryClass)
  ) {
    problems.push("unknown_recovery_class");
  }
  for (const f of INSTANT_FIELDS) {
    if (parseInstant(receipt[f]) === null) problems.push(`missing_field:${f}`);
  }
  for (const f of COUNT_FIELDS) {
    const v = receipt[f];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      problems.push(`missing_field:${f}`);
    }
  }
  if (typeof receipt.realArtifact !== "boolean") {
    problems.push("missing_field:realArtifact");
  }
  if (!("heartbeatAt" in receipt)) problems.push("missing_field:heartbeatAt");
  return problems;
}

/**
 * Mirror of the TS policy. `receipt` instants are ISO strings; targets and
 * context come from the caller. Field problems make the verdict UNAVAILABLE.
 */
export function evaluateRecoveryRehearsal(receipt, targets, context) {
  const unavailable = (reasons, rto = null, rpo = null) => ({
    verdict: "UNAVAILABLE",
    measuredRtoSeconds: rto,
    measuredRpoSeconds: rpo,
    claimableRtoSeconds: rto === null ? null : rto * CLAIMABLE_RTO_FACTOR,
    claimable: false,
    reasons,
  });
  const fieldProblems = receiptFieldProblems(receipt);
  if (fieldProblems.includes("missing_receipt")) {
    return unavailable(["missing_receipt"]);
  }
  const reasons = [...fieldProblems];
  if (!context.artifactDigest) reasons.push("missing_context_artifact_digest");
  if (receipt.artifactDigest && context.artifactDigest &&
      receipt.artifactDigest !== context.artifactDigest) {
    reasons.push("artifact_mismatch");
  }
  if (receipt.realArtifact === false) reasons.push("synthetic_artifact");
  const failureAt = parseInstant(receipt.failureAt);
  const lastPoint = parseInstant(receipt.lastRecoverablePointAt);
  const restoredAt = parseInstant(receipt.serviceRestoredAt);
  const recordedAt = parseInstant(receipt.recordedAt);
  if (recordedAt && context.now.getTime() - recordedAt.getTime() > RESTORE_RECEIPT_MAX_AGE_MS) {
    reasons.push("stale_receipt");
  }
  let rto = null;
  let rpo = null;
  if (failureAt && lastPoint && restoredAt) {
    const rtoMs = restoredAt.getTime() - failureAt.getTime();
    const rpoMs = failureAt.getTime() - lastPoint.getTime();
    if (rtoMs < 0 || rpoMs < 0) reasons.push("inconsistent_instants");
    rto = rtoMs / 1000;
    rpo = rpoMs / 1000;
    // The recorded measurements must be the ones the instants prove.
    if (
      typeof receipt.measuredRtoSeconds === "number" &&
      typeof receipt.measuredRpoSeconds === "number" &&
      (Math.abs(receipt.measuredRtoSeconds - rto) > 1 ||
        Math.abs(receipt.measuredRpoSeconds - rpo) > 1)
    ) {
      reasons.push("measurement_mismatch");
    }
  }
  if (reasons.length > 0) return unavailable(reasons);

  if (targets.rtoSeconds === null || targets.rpoSeconds === null) {
    return unavailable(["targets_undecided"], rto, rpo);
  }
  const missed = [];
  if (receipt.effectsReissued > 0) missed.push("reissued_effect");
  if (rto * CLAIMABLE_RTO_FACTOR > targets.rtoSeconds) missed.push("rto_exceeded");
  if (rpo > targets.rpoSeconds) missed.push("rpo_exceeded");
  const heartbeatAt = context.heartbeatAt;
  const heartbeatGreen =
    heartbeatAt !== null &&
    context.now.getTime() - heartbeatAt.getTime() <= BACKUP_HEARTBEAT_MAX_AGE_MS;
  return {
    verdict: missed.length > 0 ? "MISSED" : "MET",
    measuredRtoSeconds: rto,
    measuredRpoSeconds: rpo,
    claimableRtoSeconds: rto * CLAIMABLE_RTO_FACTOR,
    claimable: missed.length === 0 && heartbeatGreen,
    reasons: heartbeatGreen ? missed : [...missed, "heartbeat_red"],
  };
}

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

const parseTarget = (value) => {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  let receipt = null;
  if (args.receipt) {
    try {
      receipt = JSON.parse(readFileSync(args.receipt, "utf8"));
    } catch {
      receipt = null;
    }
  }
  const now = args.now ? parseInstant(args.now) : new Date();
  if (!now) {
    console.error("::error::Recovery rehearsal verdict FAILED: invalid --now");
    return 1;
  }
  const heartbeatSource =
    args["heartbeat-at"] !== undefined ? args["heartbeat-at"] : receipt?.heartbeatAt;
  const verdict = evaluateRecoveryRehearsal(
    receipt,
    {
      rtoSeconds: parseTarget(args["rto-target-seconds"]),
      rpoSeconds: parseTarget(args["rpo-target-seconds"]),
    },
    {
      artifactDigest: args["artifact-digest"] || null,
      now,
      heartbeatAt: parseInstant(heartbeatSource),
    },
  );
  if (args.json) console.log(JSON.stringify(verdict));
  if (verdict.verdict === "MET" && verdict.claimable) {
    console.log(
      `Recovery rehearsal verdict MET (claimable): measured RTO ${verdict.measuredRtoSeconds}s ` +
        `(claimable ${verdict.claimableRtoSeconds}s), measured RPO ${verdict.measuredRpoSeconds}s ` +
        `for ${args["artifact-digest"]}`,
    );
    return 0;
  }
  console.error(
    `::error::Recovery rehearsal verdict ${verdict.verdict}, targets NOT claimable: ` +
      `${verdict.reasons.join(", ") || "none"}`,
  );
  return 1;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main());
