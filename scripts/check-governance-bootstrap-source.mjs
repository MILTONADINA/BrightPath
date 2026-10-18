#!/usr/bin/env node
// Source-level bootstrap check for the INV-VERIFY-050 required CI context.
// Live ruleset, App, and protected-branch state belong to the scheduled verifier.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { privilegedRunnerProblems } from './privileged-runner-rule.mjs';
import { clauseFieldValues, clauseStructureProblems, parseClauses } from './spec-clause-grammar.mjs';

const GATE_PATH = '.github/workflows/gate-integrity.yml';
const QUALITY_PATH = '.github/workflows/code-quality-gates.yml';
const VERIFIER_PATH = '.github/workflows/branch-protection-check.yml';
const PR_WORKFLOW_PATH = '.github/workflows/pr-spec-contract.yml';
const WORKFLOW_DIR = '.github/workflows';
const ROOT_PATH = '.github/branch-governance-root.json';
const SPEC_PATH = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
// Required jobs run on the declared runner variable, which defaults to
// GitHub-hosted `ubuntu-latest`. Anything else (a hard-coded label, another
// variable, a different fallback) is rejected.
const RUNNER_EXPRESSION = '${{ fromJSON(vars.BP_LINUX_RUNNER || \'"ubuntu-latest"\') }}';
const YAML_PARSER = String.raw`
require 'json'
require 'psych'
begin
  value = Psych.safe_load(STDIN.read, permitted_classes: [], permitted_symbols: [], aliases: false)
  STDOUT.write(JSON.generate(value))
rescue => error
  STDERR.write(error.message)
  exit 1
end
`;

function parseYaml(source) {
  const result = spawnSync('ruby', ['-e', YAML_PARSER], {
    input: source, encoding: 'utf8', timeout: 5000, maxBuffer: 2 ** 22,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`workflow YAML could not be parsed: ${result.error?.message ?? result.stderr}`);
  }
  return JSON.parse(result.stdout);
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function sourceProblems({ gate, quality, verifier, prWorkflow, root, spec, workflows = [], exists = existsSync }) {
  const errors = [];
  let workflow;
  let qualityWorkflow;
  let liveVerifier;
  let attestor;
  let manifest;
  try { workflow = parseYaml(gate); } catch (error) { errors.push(error.message); }
  try { qualityWorkflow = parseYaml(quality); } catch (error) { errors.push(error.message); }
  try { liveVerifier = parseYaml(verifier); } catch (error) { errors.push(error.message); }
  try { attestor = parseYaml(prWorkflow); } catch (error) { errors.push(error.message); }
  try { manifest = JSON.parse(root); } catch { errors.push('governance root is not valid JSON'); }
  if (errors.length) return errors;

  // Secret-bearing or privileged jobs may never use the self-hosted runner.
  const parsedWorkflows = new Map();
  for (const { path, source } of workflows) {
    try { parsedWorkflows.set(path, parseYaml(source)); } catch (error) {
      errors.push(`${path}: ${error.message}`);
    }
  }
  for (const [path, parsed] of parsedWorkflows) {
    errors.push(...privilegedRunnerProblems(path, parsed, parsedWorkflows));
  }

  // Psych uses YAML 1.1 and reads unquoted `on` as boolean true; JSON then
  // serializes that mapping key as "true". GitHub Actions reads it as `on`.
  const events = workflow?.on ?? workflow?.true;
  if (!events || !same(Object.keys(events).sort(), ['pull_request', 'push']) ||
      !same(events.pull_request ?? {}, {}) ||
      !same(events.push, { branches: ['main'] })) {
    errors.push('gate-integrity must run on every pull request and on main pushes');
  }
  const jobs = workflow?.jobs;
  const job = jobs?.['gate-integrity'];
  if (!jobs || !same(Object.keys(jobs), ['gate-integrity']) ||
      job?.name !== 'Enforcement machinery' || job?.['runs-on'] !== RUNNER_EXPRESSION) {
    errors.push('the required Enforcement machinery job is missing or renamed');
  }
  for (const key of ['if', 'needs', 'strategy', 'environment', 'continue-on-error']) {
    if (job && key in job) errors.push(`required job cannot declare ${key}`);
  }
  const steps = job?.steps;
  if (!Array.isArray(steps) || steps.length !== 4 ||
      steps[0]?.uses !== 'actions/checkout@v4' ||
      steps[1]?.uses !== 'actions/setup-node@v7' ||
      String(steps[1]?.with?.['node-version']) !== '24' ||
      steps[2]?.run !== 'node scripts/check-governance-bootstrap-source.mjs' ||
      steps[3]?.run !== 'node scripts/run-governance-bootstrap-proof.mjs') {
    errors.push('required job must execute the governance source and proof commands');
  }
  for (const step of Array.isArray(steps) ? steps : []) {
    if (!step || typeof step !== 'object') {
      errors.push('required workflow step is malformed');
      continue;
    }
    for (const key of ['if', 'continue-on-error']) {
      if (key in step) errors.push(`required step cannot declare ${key}`);
    }
  }

  const qualityEvents = qualityWorkflow?.on ?? qualityWorkflow?.true;
  if (!qualityEvents || !same(Object.keys(qualityEvents).sort(), ['pull_request', 'push']) ||
      !same(qualityEvents.pull_request ?? {}, {}) ||
      !same(qualityEvents.push, { branches: ['main'] })) {
    errors.push('code-quality-gates must run on every pull request and on main pushes');
  }
  const qualityJob = qualityWorkflow?.jobs?.['openapi-freshness'];
  if (qualityJob?.name !== 'OpenAPI spec freshness' || qualityJob?.['runs-on'] !== RUNNER_EXPRESSION) {
    errors.push('required OpenAPI spec freshness job is missing or renamed');
  }
  for (const key of ['if', 'needs', 'strategy', 'environment', 'continue-on-error']) {
    if (qualityJob && key in qualityJob) errors.push(`required OpenAPI job cannot declare ${key}`);
  }
  for (const step of Array.isArray(qualityJob?.steps) ? qualityJob.steps : []) {
    for (const key of ['if', 'continue-on-error']) {
      if (step && key in step) errors.push(`required OpenAPI step cannot declare ${key}`);
    }
  }

  const verifierSteps = liveVerifier?.jobs?.['check-protection']?.steps;
  const script = verifierSteps?.find((step) =>
    step.name === 'Verify canonical branch governance')?.with?.script;
  const source = /context: 'Enforcement machinery',\s*workflow: '\.github\/workflows\/gate-integrity\.yml',\s*job: 'gate-integrity',\s*job_name: 'Enforcement machinery',\s*pull_request_bases: \['main', 'dev'\]/;
  if (typeof script !== 'string' || !source.test(script) ||
      !script.includes('source.context === \'PR specification contract\'') ||
      !script.includes('? prSpecAppId') ||
      !script.includes(': ACTIONS_APP_ID;')) {
    errors.push('live verifier does not bind this job and PR status to both branches and their declared Apps');
  }
  if (!same(manifest?.branches, ['main', 'dev']) ||
      manifest?.verifier_workflow !== VERIFIER_PATH) {
    errors.push('governance root does not bind the same branches and verifier');
  }
  for (const path of ['.gitleaks.toml', '.gitleaksignore']) {
    if (!manifest?.protected_paths?.includes(path)) {
      errors.push(`governance root must protect scanner policy ${path}`);
    }
  }
  const approvedActions = manifest?.approved_privileged_actions;
  for (const [path, document, jobId] of [
    [VERIFIER_PATH, liveVerifier, 'check-protection'],
    [PR_WORKFLOW_PATH, attestor, 'pr-spec-contract'],
  ]) {
    const steps = document?.jobs?.[jobId]?.steps;
    if (!Array.isArray(steps)) {
      errors.push(`${path} has no privileged job steps`);
      continue;
    }
    for (const step of steps) {
      if (!step?.uses) continue;
      const [action, sha, extra] = String(step.uses).split('@');
      if (extra || !/^[0-9a-f]{40}$/.test(sha ?? '') || approvedActions?.[action] !== sha) {
        errors.push(`${path} uses an unapproved privileged action: ${step.uses}`);
      }
    }
  }

  const clauses = parseClauses(spec);
  if (!clauses.some((clause) => clause.id === 'INV-VERIFY-050')) {
    errors.push('INV-VERIFY-050 is absent from the admitted specification');
  }
  for (const clause of clauses) {
    errors.push(...clauseStructureProblems(clause));
    const enforcement = clauseFieldValues(clause.body, 'Enforced by')[0] ?? '';
    for (const match of enforcement.matchAll(/`((?:scripts|\.github\/workflows)\/[A-Za-z0-9_./-]+)`/g)) {
      if (!exists(match[1])) errors.push(`${clause.id} names a missing enforcer: ${match[1]}`);
    }
  }
  return errors;
}

export function checkCurrentSources() {
  for (const path of [GATE_PATH, QUALITY_PATH, VERIFIER_PATH, PR_WORKFLOW_PATH, ROOT_PATH, SPEC_PATH]) {
    if (!existsSync(path)) return [`required governance source is absent: ${path}`];
  }
  return sourceProblems({
    gate: readFileSync(GATE_PATH, 'utf8'),
    quality: readFileSync(QUALITY_PATH, 'utf8'),
    verifier: readFileSync(VERIFIER_PATH, 'utf8'),
    prWorkflow: readFileSync(PR_WORKFLOW_PATH, 'utf8'),
    root: readFileSync(ROOT_PATH, 'utf8'),
    spec: readFileSync(SPEC_PATH, 'utf8'),
    workflows: readdirSync(WORKFLOW_DIR).filter((name) => /\.ya?ml$/.test(name)).sort()
      .map((name) => ({ path: `${WORKFLOW_DIR}/${name}`, source: readFileSync(`${WORKFLOW_DIR}/${name}`, 'utf8') })),
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const errors = checkCurrentSources();
  if (errors.length) {
    for (const error of errors) console.error(`FAIL: ${error}`);
    process.exitCode = 1;
  } else {
    console.log('PASS: governance bootstrap source, unfiltered job, and required context');
  }
}
