#!/usr/bin/env node
/**
 * Feature 80 FR-012 / US-80.3 (BP-BLUEPRINT-0429-AC-001, INV-SEC-071):
 * container and infrastructure-as-code scanning that cannot pass silently.
 *
 * Population: the git-tracked Dockerfiles, docker compose files and GitHub
 * workflow YAML, enumerated with `git ls-files` (never a directory walk, so an
 * untracked or ignored file can neither add to nor stand in for the real
 * inputs). The run FAILS on:
 *   - TARGET_MISSING     a target named in EXPECTED_TARGETS is no longer tracked
 *                        (removing a target is a reviewed edit of this file);
 *   - ZERO_POPULATION    no tracked target at all, an empty class, or a
 *                        Dockerfile the scanner evaluated with zero checks;
 *   - SCANNER_ERROR      a missing, unparsable or wrongly shaped Trivy report,
 *                        a non-zero or uncaptured Trivy exit status, or an
 *                        unknown severity;
 *   - EMPTY_REPORT       a report with no Results;
 *   - TARGET_NOT_SCANNED a tracked Dockerfile absent from the report;
 *   - FINDING_ABOVE_THRESHOLD a FAIL at or above the threshold (default HIGH)
 *                        that no live exception covers;
 *   - EXCEPTION_EXPIRED / EXCEPTION_INVALID any register entry that is expired
 *                        or incomplete (exceptions expire to failure).
 *
 * Trivy has no built-in checks for docker compose or GitHub workflow YAML, so
 * those two classes are scanned by the BP-IAC rules below; their findings use
 * the same severity scale and the same exception register.
 *
 * Finding ids (the register's finding_id) are scoped to one file:
 *   trivy:<ID>:<path>      e.g. trivy:DS-0002:backend/Dockerfile
 *   bp-iac:<RULE>:<path>   e.g. bp-iac:BP-IAC-C002:docker-compose.yml
 *
 * Usage:
 *   node scripts/check-container-iac-scan.mjs \
 *     --trivy-report <trivy-config.json> --trivy-status <exit> \
 *     [--threshold HIGH] [--root <dir>]
 *
 * Wired as gate [81] in scripts/ci-local-gates.sh and as the container-iac-scan
 * job of .github/workflows/security.yml. Register:
 * security/supply-chain-exceptions.json (shared with gate [77]).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { DEFAULT_THRESHOLD, REGISTER, SEVERITIES, exceptionProblem, loadRegister } from './check-supply-chain-exceptions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The exact Trivy release CI installs and the local gate requires. */
export const TRIVY_VERSION = '0.71.2';

/**
 * Targets that existed when this gate was introduced. A target leaving the
 * tracked tree fails as TARGET_MISSING until this list is edited in review.
 */
export const EXPECTED_TARGETS = [
  'Dockerfile',
  'apps/portal/Dockerfile',
  'apps/portal/Dockerfile.e2e',
  'backend/Dockerfile',
  'backend/Dockerfile.selfhost',
  'scripts/ops/runner/Dockerfile',
  'scripts/ge-images/backend.Dockerfile',
  'scripts/ge-images/edge.Dockerfile',
  'scripts/ge-images/portal.Dockerfile',
  'scripts/ge-images/python.Dockerfile',
  'docker-compose.yml',
  'docker-compose.production.yml',
  'deploy/selfhost/docker-compose.yml',
  'deploy/selfhost/docker-compose.staging.yml',
  'monitoring/docker-compose.yaml',
  '.github/workflows/security.yml',
];

export const CLASSES = ['dockerfile', 'compose', 'workflow'];

/** Classify a repository-relative path, or return null when it is not a target. */
export function classify(file) {
  const base = file.split('/').pop();
  if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(file)) return 'workflow';
  // BuildKit's per-Dockerfile ignore file (<Dockerfile>.dockerignore) is a path
  // list, not a Dockerfile; Trivy has nothing to evaluate in it.
  if (/\.dockerignore$/i.test(base)) return null;
  if (/^(Dockerfile|Containerfile)(\..+)?$/.test(base) || /\.(dockerfile|containerfile)$/i.test(base)) return 'dockerfile';
  if (/^(docker-)?compose([.-][^/]*)?\.ya?ml$/.test(base)) return 'compose';
  return null;
}

/** Group tracked paths into the target population by class. */
export function enumeratePopulation(tracked) {
  const population = { dockerfile: [], compose: [], workflow: [] };
  for (const f of tracked) {
    const c = classify(f);
    if (c) population[c].push(f);
  }
  return population;
}

/** git ls-files under root; null when git cannot enumerate (never an empty success). */
export function trackedFiles(root) {
  const r = spawnSync('git', ['-C', root, '--no-optional-locks', 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0 || typeof r.stdout !== 'string') return null;
  return r.stdout.split('\0').filter(Boolean);
}

/** Trivy writes UNKNOWN/LOW/MEDIUM/HIGH/CRITICAL; the register scale says MODERATE. */
export function normalizeTrivySeverity(severity) {
  const s = typeof severity === 'string' ? severity.trim().toUpperCase() : String(severity);
  return s === 'MEDIUM' ? 'MODERATE' : s;
}

const isComment = (line) => /^\s*#/.test(line);
const stripComment = (line) => line.replace(/\s+#.*$/, '');

/** BP-IAC rules for docker compose files (Trivy has no compose scanner). */
export function composeFindings(file, text) {
  const out = [];
  const add = (rule, severity, line) => out.push({ id: `bp-iac:${rule}:${file}`, rule, severity, line });
  const lines = text.split(/\r?\n/);
  let capIndent = -1;
  lines.forEach((raw, i) => {
    if (isComment(raw) || !raw.trim()) return;
    const line = stripComment(raw);
    const indent = line.match(/^\s*/)[0].length;
    if (capIndent >= 0 && (indent <= capIndent || !/^\s*-/.test(line))) capIndent = -1;
    if (/^\s*privileged:\s*["']?true["']?\s*$/i.test(line)) add('BP-IAC-C001', 'HIGH', i + 1);
    if (/docker\.sock/.test(line)) add('BP-IAC-C002', 'HIGH', i + 1);
    if (/^\s*(network_mode|pid|ipc|userns_mode):\s*["']?host["']?\s*$/.test(line)) add('BP-IAC-C003', 'HIGH', i + 1);
    const cap = line.match(/^(\s*)cap_add:\s*(.*)$/);
    if (cap) {
      if (/\b(ALL|SYS_ADMIN)\b/.test(cap[2])) add('BP-IAC-C004', 'HIGH', i + 1);
      else if (!cap[2].trim()) capIndent = cap[1].length;
    } else if (capIndent >= 0 && /^\s*-\s*["']?(ALL|SYS_ADMIN)["']?\s*$/.test(line)) add('BP-IAC-C004', 'HIGH', i + 1);
  });
  return out;
}

/** BP-IAC rules for GitHub workflow YAML. */
export function workflowFindings(file, text) {
  const out = [];
  const add = (rule, severity, line) => out.push({ id: `bp-iac:${rule}:${file}`, rule, severity, line });
  const lines = text.split(/\r?\n/);
  const prTarget = lines.some((l) => !isComment(l) && /^\s*pull_request_target\s*:?/.test(stripComment(l)));
  lines.forEach((raw, i) => {
    if (isComment(raw) || !raw.trim()) return;
    const line = stripComment(raw);
    // FR-012: a check MUST NOT end in a concealed `|| true`.
    if (/\|\|\s*(true|:|exit\s+0)\s*$/.test(line)) add('BP-IAC-W001', 'HIGH', i + 1);
    if (/^\s*continue-on-error:\s*["']?true["']?\s*$/.test(line)) add('BP-IAC-W002', 'HIGH', i + 1);
    if (prTarget && /^\s*ref:\s*\$\{\{\s*github\.event\.pull_request\.head\.(sha|ref)\s*\}\}/.test(line))
      add('BP-IAC-W003', 'HIGH', i + 1);
  });
  return out;
}

/**
 * Validate a Trivy config JSON report against the Dockerfile population and
 * return { errors, findings, scanned }. Only results for tracked files count;
 * an untracked file (a foreign checkout) can never satisfy coverage.
 */
export function evaluateTrivyReport(report, status, { dockerfiles, tracked }) {
  const errors = [];
  const findings = [];
  if (!Number.isInteger(status)) return { errors: ['SCANNER_ERROR trivy exit status was not captured'], findings, scanned: 0 };
  if (status !== 0) return { errors: [`SCANNER_ERROR trivy exited ${status}`], findings, scanned: 0 };
  if (!report || typeof report !== 'object' || Array.isArray(report))
    return { errors: ['SCANNER_ERROR trivy report missing or unparsable'], findings, scanned: 0 };
  if (report.SchemaVersion !== 2) return { errors: [`SCANNER_ERROR trivy report SchemaVersion ${report.SchemaVersion} (expected 2)`], findings, scanned: 0 };
  if (!Array.isArray(report.Results) || report.Results.length === 0)
    return { errors: ['EMPTY_REPORT trivy report has no Results; nothing was scanned'], findings, scanned: 0 };
  const trackedSet = new Set(tracked);
  const byTarget = new Map();
  for (const r of report.Results) {
    if (!r || typeof r.Target !== 'string') return { errors: ['SCANNER_ERROR trivy result without a Target'], findings, scanned: 0 };
    const target = r.Target.replace(/^\.\//, '');
    if (trackedSet.has(target)) byTarget.set(target, r);
  }
  let scanned = 0;
  for (const f of dockerfiles) {
    const r = byTarget.get(f);
    if (!r) {
      errors.push(`TARGET_NOT_SCANNED trivy:${f}`);
      continue;
    }
    const s = r.MisconfSummary;
    const checks = s && Number.isInteger(s.Successes) && Number.isInteger(s.Failures) ? s.Successes + s.Failures : 0;
    if (checks <= 0) errors.push(`ZERO_POPULATION trivy evaluated no checks for ${f}`);
    else scanned += 1;
  }
  for (const [target, r] of byTarget) {
    const misconfigs = r.Misconfigurations ?? [];
    if (!Array.isArray(misconfigs)) {
      errors.push(`SCANNER_ERROR trivy Misconfigurations for ${target} is not a list`);
      continue;
    }
    for (const m of misconfigs) {
      if (m?.Status && m.Status !== 'FAIL') continue;
      const id = typeof m?.ID === 'string' && m.ID ? m.ID : m?.AVDID;
      findings.push({ id: `trivy:${id}:${target}`, severity: normalizeTrivySeverity(m?.Severity) });
    }
  }
  return { errors, findings, scanned };
}

/** Apply the threshold and the live exceptions to a finding list. */
export function blockingFindings(findings, exceptions, threshold, now) {
  const errors = [];
  const t = SEVERITIES.indexOf(threshold);
  if (t < 0) return [`SCANNER_ERROR unknown threshold ${threshold}`];
  const live = new Set(exceptions.filter((e) => exceptionProblem(e, now) === null).map((e) => e.finding_id));
  for (const f of findings) {
    const rank = SEVERITIES.indexOf(f.severity);
    // An unrecognised severity must never rank below the threshold by default.
    if (rank < 0) errors.push(`SCANNER_ERROR severity ${f.severity} for ${f.id}`);
    else if (rank >= t && !live.has(f.id)) errors.push(`FINDING_ABOVE_THRESHOLD ${f.id} (${f.severity})${f.line ? ` line ${f.line}` : ''}`);
  }
  return errors;
}

/**
 * The live exceptions that actually suppressed a finding at or above the
 * threshold, so a covered finding is reported by name, owner and expiry and is
 * never a silent pass.
 */
export function appliedExceptions(findings, exceptions, threshold, now) {
  const t = SEVERITIES.indexOf(threshold);
  if (t < 0) return [];
  const live = new Map(exceptions.filter((e) => exceptionProblem(e, now) === null).map((e) => [e.finding_id, e]));
  const applied = new Map();
  for (const f of findings) {
    const rank = SEVERITIES.indexOf(f.severity);
    if (rank >= t && live.has(f.id)) applied.set(f.id, { ...live.get(f.id), severity: f.severity });
  }
  return [...applied.values()];
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function argValue(args, flag) {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
}

export function runCheck(args, now = new Date()) {
  const rootArg = argValue(args, '--root');
  const root = rootArg ? path.resolve(rootArg) : ROOT;
  const errors = [];
  let exceptions;
  try {
    exceptions = loadRegister(root);
  } catch {
    exceptions = null;
  }
  if (!exceptions) return { errors: [`register ${REGISTER} missing or malformed`], population: 0, scanned: 0 };
  for (const e of exceptions) {
    const p = exceptionProblem(e, now);
    if (p) errors.push(`${p} ${e?.finding_id ?? '?'}`);
  }

  const tracked = trackedFiles(root);
  if (!tracked) return { errors: [...errors, 'SCANNER_ERROR git ls-files failed; the target population is unknown'], population: 0, scanned: 0 };
  const trackedSet = new Set(tracked);
  for (const t of EXPECTED_TARGETS) if (!trackedSet.has(t)) errors.push(`TARGET_MISSING ${t}`);
  const population = enumeratePopulation(tracked);
  const total = CLASSES.reduce((n, c) => n + population[c].length, 0);
  if (total === 0) errors.push('ZERO_POPULATION no tracked Dockerfile, compose file or workflow');
  for (const c of CLASSES) if (population[c].length === 0) errors.push(`ZERO_POPULATION no tracked ${c} target`);

  const threshold = String(argValue(args, '--threshold') ?? DEFAULT_THRESHOLD).toUpperCase();
  const reportFile = argValue(args, '--trivy-report');
  const statusArg = argValue(args, '--trivy-status');
  const status = /^\d+$/.test(statusArg ?? '') ? Number(statusArg) : null;
  const report = reportFile && existsSync(reportFile) ? readJson(reportFile) : null;
  const trivy = evaluateTrivyReport(report, status, { dockerfiles: population.dockerfile, tracked });
  errors.push(...trivy.errors);

  const findings = [...trivy.findings];
  let ruleScanned = 0;
  for (const [cls, rules] of [['compose', composeFindings], ['workflow', workflowFindings]]) {
    for (const f of population[cls]) {
      let text;
      try {
        text = readFileSync(path.join(root, f), 'utf8');
      } catch {
        errors.push(`TARGET_MISSING ${f} is tracked but unreadable`);
        continue;
      }
      if (!text.trim()) {
        errors.push(`ZERO_POPULATION ${f} is empty`);
        continue;
      }
      ruleScanned += 1;
      findings.push(...rules(f, text));
    }
  }
  errors.push(...blockingFindings(findings, exceptions, threshold, now));
  const applied = appliedExceptions(findings, exceptions, threshold, now);
  return { errors, population: total, scanned: trivy.scanned + ruleScanned, findings: findings.length, applied };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = runCheck(process.argv.slice(2));
  if (r.errors.length) {
    for (const e of r.errors) console.error(`container-iac-scan: FAIL ${e}`);
    process.exit(1);
  }
  const now = Date.now();
  for (const e of r.applied) {
    const days = Math.floor((Date.parse(e.expires_at) - now) / 86400000);
    console.log(`container-iac-scan: EXCEPTION_LIVE ${e.finding_id} (${e.severity}) owner=${e.owner} expires_at=${e.expires_at} days_left=${days}`);
  }
  console.log(`container-iac-scan: PASS population=${r.population} scanned=${r.scanned} findings_below_threshold_or_excepted=${r.findings} excepted=${r.applied.length}`);
}
