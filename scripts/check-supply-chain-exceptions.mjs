#!/usr/bin/env node
/**
 * Feature 80 FR-011 / FR-012 / US-80.3: the supply-chain exception register.
 *
 * Every exception names a finding, an owner, compensating evidence and an
 * expiry; a missing field or an expiry in the past FAILS (exceptions expire
 * to a failing state). Scanner evidence fails on a missing target, a scanner
 * error, a zero population, an unknown severity, or a finding at or above the
 * threshold that no live exception covers.
 *
 * The register is the ONLY exception channel. An advisory muted anywhere else
 * (pnpm.auditConfig.ignoreGhsas / ignoreCves in package.json, which pnpm
 * honours on its own) fails as EXCEPTION_UNREGISTERED unless a live register
 * entry with the same finding_id carries its owner, compensation and expiry.
 *
 * Mirrors backend/src/common/production-licenses.helper.ts.
 *
 * Usage:
 *   node scripts/check-supply-chain-exceptions.mjs
 *       [--evidence <evidence.json>]...
 *       [--pnpm-audit <pnpm-audit.json> --audit-status <exit> [--threshold HIGH]]
 *       [--register-only] [--root <dir>]
 *
 * With no evidence flag the run FAILS unless --register-only is given, so a
 * caller that forgot to pass the scanner report cannot print a PASS.
 *
 * Wired as gate [74] in scripts/ci-local-gates.sh and as the workspace
 * production audit step of .github/workflows/security.yml.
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
/** The pnpm audit target: without the committed lockfile nothing real was scanned. */
export const PNPM_AUDIT_TARGET = 'pnpm-lock.yaml';
export const SEVERITIES = ['INFO', 'LOW', 'MODERATE', 'HIGH', 'CRITICAL'];
export const DEFAULT_THRESHOLD = 'HIGH';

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
  const findings = Array.isArray(ev.findings) ? ev.findings : [];
  // An unrecognised severity must never rank below the threshold by default.
  const unknown = findings.find((f) => SEVERITIES.indexOf(f?.severity) < 0);
  if (unknown) return { pass: false, rule: 'SCANNER_ERROR', detail: `${ev.scanner}: severity ${unknown?.severity} for ${unknown?.id}` };
  const blocking = findings.find((f) => SEVERITIES.indexOf(f.severity) >= t && !covered.has(f.id));
  if (blocking) return { pass: false, rule: 'FINDING_ABOVE_THRESHOLD', detail: `${ev.scanner}:${blocking.id}` };
  return { pass: true, population: ev.population_count };
}

/** pnpm writes lowercase severities; anything unrecognised stays unrecognised. */
export function normalizeSeverity(severity) {
  return typeof severity === 'string' ? severity.trim().toUpperCase() : String(severity);
}

/**
 * Adapt a `pnpm audit --prod --json` report into scanner evidence. Exit 0 (no
 * advisories) and 1 (advisories found) are the two completed statuses; any
 * other status, an unparseable or error-shaped report, or a report without
 * the advisories/metadata objects is a scanner error, never an empty result.
 */
export function pnpmAuditEvidence(report, auditStatus, { targetPresent, threshold = DEFAULT_THRESHOLD } = {}) {
  const base = { scanner: 'pnpm-audit', target_present: targetPresent === true, threshold };
  const completed = auditStatus === 0 || auditStatus === 1;
  const shaped =
    report &&
    typeof report === 'object' &&
    !('error' in report) &&
    report.advisories &&
    typeof report.advisories === 'object' &&
    !Array.isArray(report.advisories) &&
    report.metadata &&
    typeof report.metadata === 'object';
  if (!completed || !shaped) return { ...base, exit_status: 'ERROR', population_count: 0, findings: [] };
  const m = report.metadata;
  const population = Number.isInteger(m.totalDependencies)
    ? m.totalDependencies
    : [m.dependencies, m.devDependencies, m.optionalDependencies].filter(Number.isInteger).reduce((a, b) => a + b, 0);
  const findings = Object.values(report.advisories).map((a) => ({
    id: typeof a?.github_advisory_id === 'string' && a.github_advisory_id ? a.github_advisory_id : String(a?.id),
    severity: normalizeSeverity(a?.severity),
  }));
  return { ...base, exit_status: 'OK', population_count: population, findings };
}

/** Advisories muted outside the register, from package.json pnpm.auditConfig. */
export function mutedOutsideRegister(pkg) {
  const cfg = pkg?.pnpm?.auditConfig ?? {};
  const ids = [];
  for (const key of ['ignoreGhsas', 'ignoreCves']) if (Array.isArray(cfg[key])) ids.push(...cfg[key].map(String));
  return ids;
}

/** Each muted advisory needs a live register exception with the same finding_id. */
export function unregisteredMutes(pkg, exceptions, now) {
  const live = new Set(exceptions.filter((e) => exceptionProblem(e, now) === null).map((e) => e.finding_id));
  return mutedOutsideRegister(pkg).filter((id) => !live.has(id));
}

export function loadRegister(root = ROOT) {
  const file = path.join(root, REGISTER);
  if (!existsSync(file)) return null;
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(doc?.exceptions) ? doc.exceptions : null;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function runCheck(args, now = new Date()) {
  const at = args.indexOf('--root');
  const root = at >= 0 && args[at + 1] ? path.resolve(args[at + 1]) : ROOT;
  const errors = [];
  let exceptions;
  try {
    exceptions = loadRegister(root);
  } catch {
    exceptions = null;
  }
  if (!exceptions) return { errors: [`register ${REGISTER} missing or malformed`], exceptions: 0, evidence: 0 };
  for (const e of exceptions) {
    const p = exceptionProblem(e, now);
    if (p) errors.push(`${p} ${e?.finding_id ?? '?'}`);
  }
  const pkg = readJson(path.join(root, 'package.json'));
  if (!pkg) errors.push('package.json missing or malformed; muted advisories cannot be checked');
  else for (const id of unregisteredMutes(pkg, exceptions, now)) errors.push(`EXCEPTION_UNREGISTERED ${id} is muted in package.json pnpm.auditConfig without a live register entry`);
  const evidence = [];
  args.forEach((a, i) => {
    if (args[i - 1] === '--evidence') evidence.push(readJson(a) ?? { scanner: a, target_present: true, exit_status: 'ERROR' });
  });
  if (args.includes('--pnpm-audit')) {
    const auditFile = args[args.indexOf('--pnpm-audit') + 1];
    const statusArg = args[args.indexOf('--audit-status') + 1];
    const status = args.includes('--audit-status') && /^\d+$/.test(statusArg ?? '') ? Number(statusArg) : -1;
    const tArg = args.includes('--threshold') ? args[args.indexOf('--threshold') + 1] : DEFAULT_THRESHOLD;
    evidence.push(
      pnpmAuditEvidence(auditFile && existsSync(auditFile) ? readJson(auditFile) : null, status, {
        targetPresent: existsSync(path.join(root, PNPM_AUDIT_TARGET)),
        threshold: String(tArg).toUpperCase(),
      }),
    );
  }
  // A run that evaluated no scanner evidence proved nothing about the tree;
  // only an explicit --register-only run may validate the register alone.
  if (evidence.length === 0 && !args.includes('--register-only'))
    errors.push('ZERO_POPULATION no scanner evidence given (pass --pnpm-audit/--evidence, or --register-only)');
  for (const ev of evidence) {
    const v = evaluateEvidence(ev, exceptions, now);
    if (!v.pass) errors.push(`${v.rule} ${v.detail}`);
  }
  return { errors, exceptions: exceptions.length, evidence: evidence.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = runCheck(process.argv.slice(2));
  if (r.errors.length) {
    for (const e of r.errors) console.error(`supply-chain-exceptions: FAIL ${e}`);
    process.exit(1);
  }
  console.log(`supply-chain-exceptions: PASS exceptions=${r.exceptions} evidence=${r.evidence}`);
}
