#!/usr/bin/env node
/**
 * FR-002 / US-81.1 / SC-002 cases for scripts/evaluate-recovery-rehearsal.mjs.
 * Run: node scripts/test-evaluate-recovery-rehearsal.FR-002.mjs
 */

import { mkdtempSync } from './test-temp-root.mjs';
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  evaluateRecoveryRehearsal,
  main,
  receiptFieldProblems,
} from "./evaluate-recovery-rehearsal.mjs";

const DIGEST = "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const NOW = new Date("2026-11-12T12:00:00Z");
const TARGETS = { rtoSeconds: 14400, rpoSeconds: 86400 };
const CONTEXT = { artifactDigest: DIGEST, now: NOW, heartbeatAt: new Date("2026-11-12T02:00:00Z") };

const good = () => ({
  template: false,
  artifactDigest: DIGEST,
  recoveryClass: "BACKUP_RESTORE",
  scenario: "restore drill",
  failureAt: "2026-11-11T10:00:00Z",
  lastRecoverablePointAt: "2026-11-11T09:17:00Z",
  serviceRestoredAt: "2026-11-11T11:00:00Z",
  recordedAt: "2026-11-11T11:05:00Z",
  measuredRtoSeconds: 3600,
  measuredRpoSeconds: 2580,
  effectsReconciled: 1,
  effectsReissued: 0,
  evidenceRef: "backup-archive:sha256:bbbb",
  realArtifact: true,
  signalRef: "restore_duration_seconds",
  runbookRef: "docs/ops/SELFHOST_RUNBOOK.md#33-restore-drill-monthly-u",
  heartbeatAt: "2026-11-12T02:00:00Z",
});

const cases = [];
const test = (name, fn) => cases.push([name, fn]);

test("FR-002 a complete fresh receipt under green heartbeat is MET and claimable with RTO + 50 percent", () => {
  const v = evaluateRecoveryRehearsal(good(), TARGETS, CONTEXT);
  assert.equal(v.verdict, "MET");
  assert.equal(v.claimable, true);
  assert.equal(v.measuredRtoSeconds, 3600);
  assert.equal(v.claimableRtoSeconds, 5400);
  assert.equal(v.measuredRpoSeconds, 2580);
});

test("FR-002 every missing field fails the receipt", () => {
  for (const field of Object.keys(good()).filter((f) => f !== "template")) {
    const r = good();
    delete r[field];
    const v = evaluateRecoveryRehearsal(r, TARGETS, CONTEXT);
    assert.equal(v.verdict, "UNAVAILABLE", field);
    assert.equal(v.claimable, false, field);
    assert.ok(v.reasons.includes(`missing_field:${field}`), `${field}: ${v.reasons}`);
  }
});

test("FR-002 the checked-in template is never evidence", () => {
  const template = JSON.parse(
    readFileSync(new URL("../docs/ops/recovery-rehearsals/receipt.template.json", import.meta.url), "utf8"),
  );
  assert.ok(receiptFieldProblems(template).includes("template_receipt"));
  assert.equal(evaluateRecoveryRehearsal(template, TARGETS, CONTEXT).verdict, "UNAVAILABLE");
});

test("FR-002 a receipt older than 35 days is unavailable", () => {
  const v = evaluateRecoveryRehearsal(good(), TARGETS, { ...CONTEXT, now: new Date("2026-12-17T12:00:00Z") });
  assert.equal(v.verdict, "UNAVAILABLE");
  assert.ok(v.reasons.includes("stale_receipt"));
});

test("FR-002 a red or unknown heartbeat keeps a MET rehearsal unclaimable", () => {
  for (const heartbeatAt of [null, new Date("2026-11-11T09:00:00Z")]) {
    const v = evaluateRecoveryRehearsal(good(), TARGETS, { ...CONTEXT, heartbeatAt });
    assert.equal(v.verdict, "MET");
    assert.equal(v.claimable, false);
    assert.ok(v.reasons.includes("heartbeat_red"));
  }
});

test("FR-002 undecided targets give UNAVAILABLE, never a default", () => {
  const v = evaluateRecoveryRehearsal(good(), { rtoSeconds: null, rpoSeconds: null }, CONTEXT);
  assert.equal(v.verdict, "UNAVAILABLE");
  assert.deepEqual(v.reasons, ["targets_undecided"]);
});

test("FR-002 artifact mismatch, synthetic artifact, inconsistent or mismatched measurements fail", () => {
  assert.ok(evaluateRecoveryRehearsal(good(), TARGETS, { ...CONTEXT, artifactDigest: "sha256:other" }).reasons.includes("artifact_mismatch"));
  assert.ok(evaluateRecoveryRehearsal(good(), TARGETS, { ...CONTEXT, artifactDigest: null }).reasons.includes("missing_context_artifact_digest"));
  assert.ok(evaluateRecoveryRehearsal({ ...good(), realArtifact: false }, TARGETS, CONTEXT).reasons.includes("synthetic_artifact"));
  assert.ok(evaluateRecoveryRehearsal({ ...good(), serviceRestoredAt: "2026-11-11T09:00:00Z" }, TARGETS, CONTEXT).reasons.includes("inconsistent_instants"));
  assert.ok(evaluateRecoveryRehearsal({ ...good(), measuredRtoSeconds: 60 }, TARGETS, CONTEXT).reasons.includes("measurement_mismatch"));
  assert.ok(evaluateRecoveryRehearsal({ ...good(), recoveryClass: "VIBES" }, TARGETS, CONTEXT).reasons.includes("unknown_recovery_class"));
});

test("FR-002 RTO + 50 percent over target, RPO over target or a re-issued effect is MISSED", () => {
  const slow = { ...good(), serviceRestoredAt: "2026-11-11T13:00:00Z", measuredRtoSeconds: 10800 };
  assert.ok(evaluateRecoveryRehearsal(slow, TARGETS, CONTEXT).reasons.includes("rto_exceeded"));
  const old = { ...good(), lastRecoverablePointAt: "2026-11-10T08:00:00Z", measuredRpoSeconds: 93600 };
  assert.ok(evaluateRecoveryRehearsal(old, TARGETS, CONTEXT).reasons.includes("rpo_exceeded"));
  const v = evaluateRecoveryRehearsal({ ...good(), effectsReissued: 1 }, TARGETS, CONTEXT);
  assert.equal(v.verdict, "MISSED");
  assert.ok(v.reasons.includes("reissued_effect"));
});

test("FR-002 the CLI exits 0 only for a claimable MET verdict", () => {
  const dir = mkdtempSync(join(tmpdir(), "bp-rehearsal-"));
  const file = join(dir, "receipt.json");
  writeFileSync(file, JSON.stringify(good()));
  const base = ["--receipt", file, "--artifact-digest", DIGEST, "--now", NOW.toISOString()];
  assert.equal(main([...base, "--rto-target-seconds", "14400", "--rpo-target-seconds", "86400"]), 0);
  assert.equal(main(base), 1);
  assert.equal(main([...base, "--rto-target-seconds", "14400", "--rpo-target-seconds", "86400", "--heartbeat-at", ""]), 1);
  assert.equal(main(["--artifact-digest", DIGEST, "--rto-target-seconds", "14400", "--rpo-target-seconds", "86400"]), 1);
});

let failed = 0;
for (const [name, fn] of cases) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}\n  ${error.message}`);
  }
}
process.exit(failed === 0 ? 0 : 1);
