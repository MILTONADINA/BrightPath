#!/usr/bin/env node
/**
 * Feature 80 FR-011 / FR-012 / US-80.3: the supply-chain exception register.
 *
 * Every exception names a finding, an owner, compensating evidence and an
 * expiry; a missing field or an expiry in the past FAILS (exceptions expire
 * to a failing state). Scanner evidence files (--evidence <json>...) fail on a
 * missing target, a scanner error, a zero population or a finding at or above
 * the threshold that no live exception covers.
 *
 * Mirrors backend/src/common/production-licenses.helper.ts.
 *
 * Register: security/supply-chain-exceptions.json
 *   { "version": 1, "exceptions": [ { "finding_id", "owner", "compensation", "expires_at" } ] }
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REGISTER = 'security/supply-chain-exceptions.json';
const SEVERITIES = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'];

export function exceptionProblem(e, now) {
  if (!e || typeof e.finding_id !== 'string' || !e.finding_id.trim()) return 'EXCEPTION_INVALID';
  if (typeof e.owner !== 'string' || !e.owner.trim()) return 'EXCEPTION_INVALID';
  if (typeof e.compensation !== 'string' || !e.compensation.trim()) return 'EXCEPTION_INVALID';
  const expires = Date.parse(e.expires_at);
  if (!Number.isFinite(expires)) return 'EXCEPTION_INVALID';
  if (expires <= now.getTime()) return 'EXCEPTION_EXPIRED';
  return null;
}

export function evaluateEvidence(ev, exceptions, now) {
  if (!ev.target_present) return { pass: false, rule: 'TARGET_MISSING', detail: ev.scanner };
  if (ev.exit_status !== 'OK') return { pass: false, rule: 'SCANNER_ERROR', detail: ev.scanner };
  if (!Number.isInteger(ev.population_count) || ev.population_count <= 0)
    return { pass: false, rule: 'ZERO_POPULATION', detail: ev.scanner };
  for (const e of exceptions) {
    const p = exceptionProblem(e, now);
    if (p) return { pass: false, rule: p, detail: e?.finding_id ?? '?' };
  }
  const covered = new Set(exceptions.map((e) => e.finding_id));
  const t = SEVERITIES.indexOf(ev.threshold);
  if (t < 0) return { pass: false, rule: 'SCANNER_ERROR', detail: `${ev.scanner}: threshold` };
  const blocking = (ev.findings ?? []).find((f) => SEVERITIES.indexOf(f.severity) >= t && !covered.has(f.id));
  if (blocking) return { pass: false, rule: 'FINDING_ABOVE_THRESHOLD', detail: `${ev.scanner}:${blocking.id}` };
  return { pass: true, population: ev.population_count };
}

export function loadRegister(root = ROOT) {
  const file = path.join(root, REGISTER);
  if (!existsSync(file)) return null;
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(doc?.exceptions) ? doc.exceptions : null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const now = new Date();
  const exceptions = loadRegister();
  if (!exceptions) {
    console.error(`supply-chain-exceptions: FAIL register ${REGISTER} missing or malformed`);
    process.exit(1);
  }
  let failed = false;
  for (const e of exceptions) {
    const p = exceptionProblem(e, now);
    if (p) {
      console.error(`supply-chain-exceptions: FAIL ${p} ${e?.finding_id ?? '?'}`);
      failed = true;
    }
  }
  const args = process.argv.slice(2);
  const evidenceFiles = args.filter((a, i) => args[i - 1] === '--evidence');
  for (const f of evidenceFiles) {
    const v = evaluateEvidence(JSON.parse(readFileSync(f, 'utf8')), exceptions, now);
    if (!v.pass) {
      console.error(`supply-chain-exceptions: FAIL ${v.rule} ${v.detail}`);
      failed = true;
    }
  }
  if (failed) process.exit(1);
  console.log(`supply-chain-exceptions: PASS exceptions=${exceptions.length} evidence=${evidenceFiles.length}`);
}
