#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CONTRACT = 'scripts/masterpiece/lifecycle-contract.json';

export const PERMANENT_QUESTION =
  'What objective evidence proves this change satisfies the approved specification in the real target environment—and how will we detect, contain, and reverse it if it is wrong?';
export const SPECIFICATION_INTEGRITY_QUESTION =
  'What objective evidence shows that the proposed specification is the correct, current, complete-enough expression of the approved user and operational outcome—and what evidence would prove that specification wrong?';

const TOP_KEYS = [
  'acceptance_criteria',
  'always_on_questions',
  'completion_states',
  'contract_id',
  'convergence',
  'decision_boundary',
  'loop',
  'normative_spec',
  'operational_workflow',
  'permanent_question',
  'phases',
  'schema_version',
  'specification_integrity_question',
  'status',
  'tool_adapters',
  'traceability_chain',
];

const QUESTIONS = [
  'What exact user or business outcome am I advancing?',
  'What is the authoritative source of truth, and what proves that it still represents the intended outcome?',
  'What do I know from evidence, what am I assuming, and what evidence would falsify the current specification?',
  'Is anything ambiguous, contradictory, stale, incomplete, unverified, or shaped around the current implementation rather than the user outcome?',
  'What invariants, contracts, data, security boundaries, and existing behaviours must remain intact?',
  'What can fail, including partial failure, timeout, retry, duplication, concurrency, overload, malicious input, migration, and recovery?',
  'Is this a reversible implementation choice, or a material decision the engineer must approve?',
  'What is the smallest safe, reviewable, reversible vertical step?',
  'What independent executable check will prove the intended behaviour and fail when it is broken?',
  'How will production detect the failure, and how will operators contain and recover from it?',
  'Does new evidence require a change to the specification, acceptance criteria, decision, plan, tests, detector, documentation, or runbook?',
  'Am I production-complete, or have I merely finished writing code?',
];

const PHASES = [
  'Ground truth',
  'Product outcome',
  'Executable requirements',
  'Architecture',
  'Delivery plan',
  'Implementation',
  'Verification',
  'Security and supply chain',
  'Release preparation',
  'Production readiness',
  'Deployment and aftercare',
];

const TRACEABILITY = [
  'approved_user_or_operational_outcome_and_supporting_evidence',
  'reviewed_falsifiable_requirement',
  'acceptance_criterion',
  'architecture_decision',
  'implementation_task_and_changed_boundary',
  'independent_test_or_review_evidence',
  'production_signal_and_threshold',
  'rollback_containment_or_forward_recovery',
];

const LOOP_STEPS = ['DETECT', 'CLASSIFY', 'SPECIFY', 'FIX', 'VERIFY', 'RECORD'];
const COMPLETION_STATES = [
  'IMPLEMENTED',
  'VERIFIED',
  'CODE_CONVERGED',
  'RELEASE_READY',
  'PRODUCTION_COMPLETE',
  'FIXED_NOT_LIVE',
];

const ADAPTERS = new Map([
  ['Codex', 'AGENTS.md'],
  ['Claude Code', 'CLAUDE.md'],
  ['Cursor', '.cursor/rules/brightpath-masterpiece.mdc'],
]);

const REUSABLE_WORKFLOW_ADAPTERS = [
  '.claude/skills/audit-loop/SKILL.md',
  '.claude/skills/docker-verify/SKILL.md',
  '.claude/skills/masterpiece-round/SKILL.md',
  '.claude/skills/verify/SKILL.md',
];

const SCOPED_OPERATIONAL_ADAPTERS = [
  '.claude/skills/ci-health/SKILL.md',
  '.claude/skills/edge-deploy-drift/SKILL.md',
  '.claude/skills/gap-close/SKILL.md',
  '.claude/skills/no-score-inflation/SKILL.md',
  '.claude/skills/owner-backlog/SKILL.md',
  '.claude/skills/pentest/SKILL.md',
  '.claude/skills/prod-triage/SKILL.md',
  '.claude/skills/q-status/SKILL.md',
  '.claude/skills/reconcile-docs/SKILL.md',
  '.claude/skills/split-god-file/SKILL.md',
];

const REQUIRED_ENGINEER_DECISIONS = [
  'product behaviour or scope',
  'architecture or public interface',
  'user data, privacy, or retention',
  'authentication or authorization',
  'regulatory or contractual obligation',
  'significant cost or schedule',
  'destructive migration',
  'backward compatibility',
  'production access',
  'irreversible external action',
];

const ACCEPTANCE_TOKENS = new Map([
  ['MP-AC-001', ['content-addressed', 'authority boundaries']],
  ['MP-AC-002', ['responsible engineer', 'measurable success', 'independent semantic review', 'falsifying evidence']],
  ['MP-AC-003', ['stable-ID', 'observable', 'approved outcome', 'recovery paths']],
  ['MP-AC-004', ['Material design choices', 'failure modes', 'recovery']],
  ['MP-AC-005', ['vertical slices', 'requirements', 'recovery']],
  ['MP-AC-006', ['smallest sufficient coherent diff', 'preserves applicable invariants']],
  ['MP-AC-007', ['independent', 'mutation-sensitive', 'production-mode build']],
  ['MP-AC-008', ['Threats', 'provenance', 'artifact traceability']],
  ['MP-AC-009', ['exact tested artifact', 'rollback', 'forward-recovery']],
  ['MP-AC-010', ['SLOs', 'ownership', 'synthetic probes']],
  ['MP-AC-011', ['production artifact', 'observation window', 'containment']],
  ['MP-AC-012', ['requirement-to-recovery traceability chain', 'every N/A', 'every exception']],
  ['MP-AC-013', ['every admitted source byte', 'NEW-CLAUSE', 'preserves all emitted evidence']],
  ['MP-AC-014', ['fresh zero sweep', 'freezes the exact source', 'without incrementing']],
  ['MP-AC-015', ['complete fresh-process repeat', 'byte-identical', 'never stops the loop']],
  ['MP-AC-016', ['INV-VERIFY-053', 'COMPLETE', 'no repeat count is an input']],
  ['MP-AC-017', ['CODE_CONVERGED only', 'PRODUCTION_COMPLETE', 'FIXED_NOT_LIVE']],
]);

function fail(message) {
  throw new Error(`masterpiece lifecycle contract: ${message}`);
}

function exactKeys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    fail(`${label} must be an object`);
  }
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) {
    fail(`${label} keys differ: expected ${wanted.join(', ')}, got ${actual.join(', ')}`);
  }
}

function exactArray(actual, expected, label) {
  if (!Array.isArray(actual) || JSON.stringify(actual) !== JSON.stringify(expected)) {
    fail(`${label} must be exactly ${JSON.stringify(expected)}`);
  }
}

function nonemptyString(value, label) {
  if (typeof value !== 'string' || value.trim() !== value || value.length < 1) {
    fail(`${label} must be a non-empty, trimmed string`);
  }
  return value;
}

function safeRelative(value, label) {
  nonemptyString(value, label);
  if (path.posix.isAbsolute(value) || value.startsWith('./') || value.includes('\\')) {
    fail(`${label} must be a canonical repository-relative POSIX path`);
  }
  const normalized = path.posix.normalize(value);
  if (normalized !== value || normalized === '..' || normalized.startsWith('../')) {
    fail(`${label} escapes or is not canonical`);
  }
  return value;
}

function discoverSkillAdapters(root) {
  const skillsRoot = path.resolve(root, '.claude/skills');
  const entries = fs.readdirSync(skillsRoot, { withFileTypes: true });
  const discovered = [];
  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      fail(`skill adapter directory cannot be a symbolic link: ${entry.name}`);
    }
    if (!entry.isDirectory()) continue;
    const relative = `.claude/skills/${entry.name}/SKILL.md`;
    const absolute = path.resolve(root, relative);
    let stat;
    try {
      stat = fs.lstatSync(absolute);
    } catch {
      continue;
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      fail(`skill adapter must be a real regular file: ${relative}`);
    }
    discovered.push(relative);
  }
  return discovered.sort();
}

export function normalizeProse(value) {
  return String(value)
    .replace(/^\s*>\s?/gmu, '')
    .replace(/[*_`]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function requirePhrase(text, phrase, label) {
  if (!normalizeProse(text).includes(normalizeProse(phrase))) {
    fail(`${label} omits required text: ${phrase}`);
  }
}

export function validateLifecycleData(contract, documents) {
  exactKeys(contract, TOP_KEYS, 'root');
  if (contract.schema_version !== 2 || contract.contract_id !== 'brightpath-masterpiece-lifecycle-v2' || contract.status !== 'ACTIVE') {
    fail('schema_version, contract_id, or status is not the active v2 contract');
  }
  if (contract.specification_integrity_question !== SPECIFICATION_INTEGRITY_QUESTION) {
    fail('specification_integrity_question changed');
  }
  if (contract.permanent_question !== PERMANENT_QUESTION) {
    fail('permanent_question changed');
  }
  if (contract.normative_spec !== 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md') {
    fail('normative_spec is not the canonical platform invariant specification');
  }
  if (contract.operational_workflow !== 'docs/architecture/MASTERPIECE_WORKFLOW.md') {
    fail('operational_workflow is not the canonical workflow');
  }

  if (!Array.isArray(contract.always_on_questions) || contract.always_on_questions.length !== QUESTIONS.length) {
    fail(`always_on_questions must contain exactly ${QUESTIONS.length} questions`);
  }
  contract.always_on_questions.forEach((item, index) => {
    exactKeys(item, ['id', 'question'], `always_on_questions[${index}]`);
    if (item.id !== `MP-Q-${String(index + 1).padStart(3, '0')}` || item.question !== QUESTIONS[index]) {
      fail(`always_on_questions[${index}] changed identity or wording`);
    }
  });

  if (!Array.isArray(contract.phases) || contract.phases.length !== PHASES.length) {
    fail(`phases must contain exactly ${PHASES.length} ordered gates`);
  }
  contract.phases.forEach((item, index) => {
    exactKeys(item, ['exit_evidence', 'id', 'name'], `phases[${index}]`);
    const expectedId = `MP-PHASE-${String(index + 1).padStart(2, '0')}`;
    if (item.id !== expectedId || item.name !== PHASES[index]) {
      fail(`phases[${index}] changed identity, order, or name`);
    }
    if (!Array.isArray(item.exit_evidence) || item.exit_evidence.length < 1 || item.exit_evidence.some((entry) => typeof entry !== 'string' || entry.trim().length < 20)) {
      fail(`${expectedId} requires substantive exit evidence`);
    }
  });
  requirePhrase(
    contract.phases[1].exit_evidence.join(' '),
    'independent semantic review',
    'MP-PHASE-02.exit_evidence',
  );
  requirePhrase(
    contract.phases[1].exit_evidence.join(' '),
    'falsify the specification',
    'MP-PHASE-02.exit_evidence',
  );

  exactArray(contract.traceability_chain, TRACEABILITY, 'traceability_chain');
  exactKeys(contract.decision_boundary, ['agent_may_decide_if_all', 'engineer_must_decide_if_any'], 'decision_boundary');
  if (!Array.isArray(contract.decision_boundary.agent_may_decide_if_all) || contract.decision_boundary.agent_may_decide_if_all.length < 5) {
    fail('agent autonomy must remain a conjunction of bounded conditions');
  }
  exactArray(contract.decision_boundary.engineer_must_decide_if_any, REQUIRED_ENGINEER_DECISIONS, 'decision_boundary.engineer_must_decide_if_any');

  exactKeys(contract.loop, ['history_policy', 'learning_is', 'steps'], 'loop');
  exactArray(contract.loop.steps, LOOP_STEPS, 'loop.steps');
  requirePhrase(contract.loop.learning_is, 'not a claim of model-weight training or cross-session memory', 'loop.learning_is');
  requirePhrase(contract.loop.history_policy, 'never suppress a recurrence', 'loop.history_policy');

  exactKeys(contract.convergence, ['anchor', 'claim', 'frozen_inputs', 'ledger_rule', 'reset_on', 'stopping_condition'], 'convergence');
  exactKeys(contract.convergence.anchor, ['counts_as_repeat', 'mode', 'required_result'], 'convergence.anchor');
  if (contract.convergence.anchor.mode !== 'fresh_sweep' || contract.convergence.anchor.required_result !== 'ZERO_ACTIONABLE_FINDINGS' || contract.convergence.anchor.counts_as_repeat !== false) {
    fail('the fresh zero anchor must not count as a repeat');
  }
  requirePhrase(contract.convergence.stopping_condition, 'INV-VERIFY-053 ledger integrity', 'convergence.stopping_condition');
  requirePhrase(contract.convergence.stopping_condition, 'a detector zero never stops the loop', 'convergence.stopping_condition');
  for (const phrase of ['zero open binding findings at high or critical', 'zero unadjudicated critical-category hypotheses', 'at most one redesign', 'revert-proven']) {
    requirePhrase(contract.convergence.ledger_rule, phrase, 'convergence.ledger_rule');
  }
  if (!Array.isArray(contract.convergence.frozen_inputs) || contract.convergence.frozen_inputs.length < 8) {
    fail('convergence.frozen_inputs is incomplete');
  }
  const frozenText = contract.convergence.frozen_inputs.join(' ');
  for (const phrase of ['source tree', 'clauses and acceptance criteria', 'corpus classification and byte assignments', 'detector executable', 'trusted computing base', 'owner']) {
    requirePhrase(frozenText, phrase, 'convergence.frozen_inputs');
  }
  if (!Array.isArray(contract.convergence.reset_on) || contract.convergence.reset_on.length < 5) {
    fail('convergence.reset_on is incomplete');
  }
  const resetText = contract.convergence.reset_on.join(' ');
  for (const phrase of ['actionable finding', 'missing or unreviewed admitted byte', 'failed, partial', 'source, specification', 'new material evidence']) {
    requirePhrase(resetText, phrase, 'convergence.reset_on');
  }
  requirePhrase(contract.convergence.claim, 'frozen approved contract', 'convergence.claim');
  exactArray(contract.completion_states, COMPLETION_STATES, 'completion_states');

  if (!Array.isArray(contract.tool_adapters) || contract.tool_adapters.length !== ADAPTERS.size) {
    fail('tool_adapters must contain exactly Codex, Claude Code, and Cursor');
  }
  const seenAdapters = new Set();
  for (const [index, item] of contract.tool_adapters.entries()) {
    exactKeys(item, ['path', 'tool'], `tool_adapters[${index}]`);
    if (!ADAPTERS.has(item.tool) || ADAPTERS.get(item.tool) !== item.path || seenAdapters.has(item.tool)) {
      fail(`tool_adapters[${index}] is missing, duplicate, or redirected`);
    }
    seenAdapters.add(item.tool);
  }

  if (!Array.isArray(contract.acceptance_criteria) || contract.acceptance_criteria.length !== ACCEPTANCE_TOKENS.size) {
    fail(`acceptance_criteria must contain exactly ${ACCEPTANCE_TOKENS.size} entries`);
  }
  const phaseIds = new Set(contract.phases.map((item) => item.id));
  contract.acceptance_criteria.forEach((item, index) => {
    exactKeys(item, ['criterion', 'failure_action', 'id', 'phase'], `acceptance_criteria[${index}]`);
    const expectedId = `MP-AC-${String(index + 1).padStart(3, '0')}`;
    if (item.id !== expectedId || !phaseIds.has(item.phase)) {
      fail(`acceptance_criteria[${index}] has a missing/reordered id or unknown phase`);
    }
    nonemptyString(item.criterion, `${expectedId}.criterion`);
    nonemptyString(item.failure_action, `${expectedId}.failure_action`);
    if (item.criterion.length < 60 || item.failure_action.length < 30) {
      fail(`${expectedId} is not substantive`);
    }
    for (const token of ACCEPTANCE_TOKENS.get(expectedId)) {
      requirePhrase(item.criterion, token, `${expectedId}.criterion`);
    }
  });

  if (!(documents instanceof Map)) fail('documents must be a Map of bound repository files');
  const classifiedSkillAdapters = new Set([
    ...REUSABLE_WORKFLOW_ADAPTERS,
    ...SCOPED_OPERATIONAL_ADAPTERS,
  ]);
  const loadedSkillAdapters = [...documents.keys()]
    .filter((relative) => /^\.claude\/skills\/[^/]+\/SKILL\.md$/u.test(relative))
    .sort();
  exactArray(
    loadedSkillAdapters,
    [...classifiedSkillAdapters].sort(),
    'classified Claude skill adapters',
  );
  const requiredDocuments = new Set([
    contract.normative_spec,
    contract.operational_workflow,
    'scripts/masterpiece/loop.py',
    ...ADAPTERS.values(),
    ...REUSABLE_WORKFLOW_ADAPTERS,
    ...SCOPED_OPERATIONAL_ADAPTERS,
  ]);
  for (const relative of requiredDocuments) {
    if (!documents.has(relative)) fail(`required document is not bound: ${relative}`);
  }
  // Canonical workflow and executable prompt own the questions. Adapters route
  // to those authorities without duplicating their reasoning prompts.
  for (const relative of [contract.operational_workflow, 'scripts/masterpiece/loop.py']) {
    requirePhrase(documents.get(relative), SPECIFICATION_INTEGRITY_QUESTION, relative);
    requirePhrase(documents.get(relative), PERMANENT_QUESTION, relative);
  }
  requirePhrase(
    documents.get(contract.normative_spec),
    'Categorical paths are not subject to reviewer opinion',
    contract.normative_spec,
  );
  for (const phrase of [
    'the zero rule above does not apply to residual mediums',
    'The affected modules are the module whose own files changed',
    'or when any file the module itself contains changes',
  ]) {
    requirePhrase(documents.get(contract.normative_spec), phrase, contract.normative_spec);
  }
  for (const clause of ['INV-VERIFY-052', 'INV-VERIFY-053', 'INV-VERIFY-054', 'INV-VERIFY-055']) {
    requirePhrase(documents.get(contract.normative_spec), `### ${clause} —`, contract.normative_spec);
  }
  for (const phrase of [
    '### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)',
    'The ledger for `m` satisfies the integrity rules',
    'A detector zero does not stop the loop',
  ]) {
    requirePhrase(documents.get(contract.operational_workflow), phrase, contract.operational_workflow);
  }
  requirePhrase(documents.get(contract.operational_workflow), 'PRODUCTION-COMPLETE', contract.operational_workflow);
  requirePhrase(documents.get('scripts/masterpiece/loop.py'), '=== PERMANENT SPECIFICATION-INTEGRITY QUESTION ===', 'scripts/masterpiece/loop.py');
  requirePhrase(documents.get('scripts/masterpiece/loop.py'), '=== PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION ===', 'scripts/masterpiece/loop.py');
  requirePhrase(documents.get('.cursor/rules/brightpath-masterpiece.mdc'), 'alwaysApply: true', '.cursor/rules/brightpath-masterpiece.mdc');
  for (const adapter of ADAPTERS.values()) {
    requirePhrase(documents.get(adapter), contract.operational_workflow, adapter);
    requirePhrase(documents.get(adapter), contract.normative_spec, adapter);
  }
  for (const adapter of REUSABLE_WORKFLOW_ADAPTERS) {
    const text = documents.get(adapter);
    requirePhrase(text, contract.operational_workflow, adapter);
    requirePhrase(text, contract.normative_spec, adapter);
    requirePhrase(text, 'docs/audit/VERIFICATION.md', adapter);
    for (const forbidden of [
      '--allow-all',
      'packages/dart-sdk` (535 .dart files) is an ORPHAN',
      'ALREADY FIXED — DO NOT RE-REPORT',
    ]) {
      if (text.includes(forbidden)) {
        fail(`${adapter} embeds stale private workflow text: ${forbidden}`);
      }
    }
  }
  for (const adapter of SCOPED_OPERATIONAL_ADAPTERS) {
    const text = documents.get(adapter);
    requirePhrase(text, contract.operational_workflow, adapter);
    requirePhrase(text, contract.normative_spec, adapter);
    requirePhrase(text, 'docs/audit/VERIFICATION.md', adapter);
    for (const forbidden of [
      'trust the handoff',
      'supabase db push',
      'npm run swagger',
      '~/.claude/projects/',
      'backend 99/99/99/80',
      'single command for everything stale',
    ]) {
      if (text.toLowerCase().includes(forbidden.toLowerCase())) {
        fail(`${adapter} embeds stale or unsafe operational text: ${forbidden}`);
      }
    }
  }
  return contract;
}

export function loadLifecycleInputs(root = SCRIPT_ROOT, contractRelative = DEFAULT_CONTRACT) {
  root = path.resolve(root);
  safeRelative(contractRelative, 'contract path');
  const contractPath = path.resolve(root, contractRelative);
  if (!contractPath.startsWith(`${root}${path.sep}`)) fail('contract path escapes repository root');
  const contractStat = fs.lstatSync(contractPath);
  if (!contractStat.isFile() || contractStat.isSymbolicLink()) fail('contract must be a real regular file');
  let contract;
  try {
    contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
  } catch (error) {
    fail(`contract is not strict JSON: ${error.message}`);
  }
  const candidatePaths = new Set([
    contract.normative_spec,
    contract.operational_workflow,
    'scripts/masterpiece/loop.py',
    ...REUSABLE_WORKFLOW_ADAPTERS,
    ...SCOPED_OPERATIONAL_ADAPTERS,
    ...discoverSkillAdapters(root),
    ...(Array.isArray(contract.tool_adapters) ? contract.tool_adapters.map((item) => item?.path) : []),
  ]);
  const documents = new Map();
  for (const relative of candidatePaths) {
    safeRelative(relative, 'referenced document');
    const absolute = path.resolve(root, relative);
    if (!absolute.startsWith(`${root}${path.sep}`)) fail(`referenced document escapes root: ${relative}`);
    let stat;
    try {
      stat = fs.lstatSync(absolute);
    } catch {
      fail(`referenced document is missing: ${relative}`);
    }
    if (!stat.isFile() || stat.isSymbolicLink()) fail(`referenced document is not a real regular file: ${relative}`);
    documents.set(relative, fs.readFileSync(absolute, 'utf8'));
  }
  return { contract, documents, contractPath };
}

export function validateLifecycle(root = SCRIPT_ROOT, contractRelative = DEFAULT_CONTRACT) {
  const loaded = loadLifecycleInputs(root, contractRelative);
  validateLifecycleData(loaded.contract, loaded.documents);
  return loaded;
}

// ---------------------------------------------------------------------------
// --selftest (INV-VERIFY-001): in-gate mutation proof. A hermetic fixture
// repository is synthesized from this checker's own constants in a temp dir —
// never from the live repository — so a clean fixture must PASS and every
// hostile fixture (one per rule) must FAIL with that rule's own message. Any
// misclassification (hostile accepted, clean rejected, or rejected for a
// different reason) exits non-zero before the real run is allowed to certify.
// ---------------------------------------------------------------------------

const SELFTEST_SPEC = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const SELFTEST_WORKFLOW = 'docs/architecture/MASTERPIECE_WORKFLOW.md';
const SELFTEST_LOOP = 'scripts/masterpiece/loop.py';
const SELFTEST_CURSOR = '.cursor/rules/brightpath-masterpiece.mdc';

function selftestContract() {
  const evidence = 'Substantive, independently reviewable exit evidence for this phase.';
  return {
    schema_version: 2,
    contract_id: 'brightpath-masterpiece-lifecycle-v2',
    status: 'ACTIVE',
    specification_integrity_question: SPECIFICATION_INTEGRITY_QUESTION,
    permanent_question: PERMANENT_QUESTION,
    normative_spec: SELFTEST_SPEC,
    operational_workflow: SELFTEST_WORKFLOW,
    always_on_questions: QUESTIONS.map((question, index) => ({
      id: `MP-Q-${String(index + 1).padStart(3, '0')}`,
      question,
    })),
    phases: PHASES.map((name, index) => ({
      id: `MP-PHASE-${String(index + 1).padStart(2, '0')}`,
      name,
      exit_evidence: index === 1
        ? [`${evidence} Requires independent semantic review and evidence able to falsify the specification.`]
        : [evidence],
    })),
    traceability_chain: [...TRACEABILITY],
    decision_boundary: {
      agent_may_decide_if_all: ['reversible', 'in scope', 'no data risk', 'no auth change', 'tested'],
      engineer_must_decide_if_any: [...REQUIRED_ENGINEER_DECISIONS],
    },
    loop: {
      steps: [...LOOP_STEPS],
      learning_is: 'Repository evidence; not a claim of model-weight training or cross-session memory.',
      history_policy: 'Append-only; never suppress a recurrence.',
    },
    convergence: {
      anchor: { mode: 'fresh_sweep', required_result: 'ZERO_ACTIONABLE_FINDINGS', counts_as_repeat: false },
      claim: 'Converged against the frozen approved contract only.',
      frozen_inputs: [
        'source tree', 'clauses and acceptance criteria', 'corpus classification and byte assignments',
        'detector executable', 'trusted computing base', 'owner decisions', 'toolchain', 'lockfiles',
      ],
      ledger_rule: 'zero open binding findings at high or critical; zero unadjudicated critical-category hypotheses; at most one redesign; revert-proven fixes.',
      reset_on: [
        'actionable finding', 'missing or unreviewed admitted byte', 'failed, partial or interrupted run',
        'source, specification or detector change', 'new material evidence',
      ],
      stopping_condition: 'INV-VERIFY-053 ledger integrity holds; a detector zero never stops the loop.',
    },
    completion_states: [...COMPLETION_STATES],
    tool_adapters: [...ADAPTERS].map(([tool, adapterPath]) => ({ tool, path: adapterPath })),
    acceptance_criteria: [...ACCEPTANCE_TOKENS].map(([id, tokens]) => ({
      id,
      phase: 'MP-PHASE-01',
      criterion: `This criterion is substantive and binds: ${tokens.join('; ')}.`,
      failure_action: 'Block the phase and record the failing evidence.',
    })),
  };
}

function selftestFiles() {
  const routes = `Follow ${SELFTEST_WORKFLOW} under ${SELFTEST_SPEC}; verify with docs/audit/VERIFICATION.md.\n`;
  const files = new Map([
    [SELFTEST_SPEC, [
      'Categorical paths are not subject to reviewer opinion.',
      'Note: the zero rule above does not apply to residual mediums.',
      'The affected modules are the module whose own files changed, or when any file the module itself contains changes.',
      ...['INV-VERIFY-052', 'INV-VERIFY-053', 'INV-VERIFY-054', 'INV-VERIFY-055'].map((c) => `### ${c} — clause`),
      '',
    ].join('\n')],
    [SELFTEST_WORKFLOW, [
      SPECIFICATION_INTEGRITY_QUESTION,
      PERMANENT_QUESTION,
      '### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)',
      'The ledger for `m` satisfies the integrity rules. A detector zero does not stop the loop.',
      'PRODUCTION-COMPLETE is a separate state.',
      '',
    ].join('\n')],
    [SELFTEST_LOOP, [
      '# === PERMANENT SPECIFICATION-INTEGRITY QUESTION ===',
      `# ${SPECIFICATION_INTEGRITY_QUESTION}`,
      '# === PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION ===',
      `# ${PERMANENT_QUESTION}`,
      '',
    ].join('\n')],
  ]);
  for (const adapter of ADAPTERS.values()) files.set(adapter, routes);
  files.set(SELFTEST_CURSOR, `---\nalwaysApply: true\n---\n${routes}`);
  for (const adapter of [...REUSABLE_WORKFLOW_ADAPTERS, ...SCOPED_OPERATIONAL_ADAPTERS]) files.set(adapter, routes);
  return files;
}

function writeFixture(dir, contract, files) {
  const write = (relative, text) => {
    const absolute = path.join(dir, relative);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, text);
  };
  for (const [relative, text] of files) write(relative, text);
  write(DEFAULT_CONTRACT, typeof contract === 'string' ? contract : `${JSON.stringify(contract, null, 2)}\n`);
}

const replaceIn = (files, relative, from, to) => files.set(relative, files.get(relative).split(from).join(to));

const SELFTEST_CASES = [
  // --- clean fixtures: must be ACCEPTED -----------------------------------
  { name: 'clean: synthesized canonical fixture', expect: null },
  {
    name: 'clean: markdown emphasis, blockquote and rewrap do not hide a required phrase',
    edit: ({ files }) => replaceIn(files, SELFTEST_WORKFLOW, 'A detector zero does not stop the loop.', '> A **detector zero**\n> does not `stop` the loop.'),
    expect: null,
  },
  {
    name: 'clean: skills dir entries without SKILL.md and stray files are ignored',
    disk: (dir) => {
      fs.mkdirSync(path.join(dir, '.claude/skills/notes'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.claude/skills/README.md'), 'index\n');
    },
    expect: null,
  },
  // --- hostile fixtures: one per rule, must be REJECTED by that rule --------
  { name: 'root gains an unknown key', edit: ({ contract }) => { contract.extra = true; }, expect: /root keys differ/ },
  { name: 'contract is not the active v2 contract', edit: ({ contract }) => { contract.status = 'DRAFT'; }, expect: /not the active v2 contract/ },
  { name: 'specification-integrity question drifts', edit: ({ contract }) => { contract.specification_integrity_question = 'Was it approved?'; }, expect: /specification_integrity_question changed/ },
  { name: 'permanent question drifts', edit: ({ contract }) => { contract.permanent_question = 'Did it compile?'; }, expect: /permanent_question changed/ },
  {
    name: 'normative spec redirected to a look-alike file',
    edit: ({ contract, files }) => { contract.normative_spec = 'docs/OTHER_SPEC.md'; files.set('docs/OTHER_SPEC.md', files.get(SELFTEST_SPEC)); },
    expect: /normative_spec is not the canonical/,
  },
  {
    name: 'operational workflow redirected to a look-alike file',
    edit: ({ contract, files }) => { contract.operational_workflow = 'docs/OTHER_WORKFLOW.md'; files.set('docs/OTHER_WORKFLOW.md', files.get(SELFTEST_WORKFLOW)); },
    expect: /operational_workflow is not the canonical/,
  },
  { name: 'an always-on question is dropped', edit: ({ contract }) => { contract.always_on_questions.splice(5, 1); }, expect: /always_on_questions must contain exactly 12/ },
  { name: 'an always-on question is reworded', edit: ({ contract }) => { contract.always_on_questions[3].question = 'Is it fine?'; }, expect: /always_on_questions\[3\] changed identity or wording/ },
  { name: 'a lifecycle phase is dropped', edit: ({ contract }) => { contract.phases.splice(8, 1); }, expect: /phases must contain exactly 11/ },
  { name: 'lifecycle phases are reordered', edit: ({ contract }) => { contract.phases.reverse(); }, expect: /changed identity, order, or name/ },
  { name: 'a phase claims empty exit evidence', edit: ({ contract }) => { contract.phases[7].exit_evidence = []; }, expect: /MP-PHASE-08 requires substantive exit evidence/ },
  {
    name: 'product phase drops independent semantic review',
    edit: ({ contract }) => { contract.phases[1].exit_evidence = ['Approved by the product owner in a meeting.']; },
    expect: /MP-PHASE-02\.exit_evidence omits required text: independent semantic review/,
  },
  { name: 'traceability chain loses its recovery link', edit: ({ contract }) => { contract.traceability_chain.pop(); }, expect: /traceability_chain must be exactly/ },
  { name: 'agent autonomy becomes a weak conjunction', edit: ({ contract }) => { contract.decision_boundary.agent_may_decide_if_all = ['reversible']; }, expect: /bounded conditions/ },
  { name: 'an engineer-only decision is delegated', edit: ({ contract }) => { contract.decision_boundary.engineer_must_decide_if_any.pop(); }, expect: /engineer_must_decide_if_any must be exactly/ },
  { name: 'loop skips VERIFY', edit: ({ contract }) => { contract.loop.steps = LOOP_STEPS.filter((s) => s !== 'VERIFY'); }, expect: /loop\.steps must be exactly/ },
  { name: 'learning claims model training', edit: ({ contract }) => { contract.loop.learning_is = 'The model learns permanently.'; }, expect: /loop\.learning_is omits/ },
  { name: 'history policy permits suppression', edit: ({ contract }) => { contract.loop.history_policy = 'Recurrences may be hidden.'; }, expect: /loop\.history_policy omits/ },
  { name: 'zero anchor counts as a repeat', edit: ({ contract }) => { contract.convergence.anchor.counts_as_repeat = true; }, expect: /must not count as a repeat/ },
  { name: 'stopping condition lets a detector zero stop the loop', edit: ({ contract }) => { contract.convergence.stopping_condition = 'INV-VERIFY-053 ledger integrity holds.'; }, expect: /convergence\.stopping_condition omits/ },
  { name: 'ledger rule tolerates open high findings', edit: ({ contract }) => { contract.convergence.ledger_rule = 'at most one redesign; revert-proven fixes.'; }, expect: /convergence\.ledger_rule omits/ },
  { name: 'frozen inputs are truncated', edit: ({ contract }) => { contract.convergence.frozen_inputs.length = 7; }, expect: /frozen_inputs is incomplete/ },
  {
    name: 'frozen inputs omit the detector executable',
    edit: ({ contract }) => { contract.convergence.frozen_inputs[3] = 'documentation'; },
    expect: /convergence\.frozen_inputs omits required text: detector executable/,
  },
  { name: 'reset triggers are truncated', edit: ({ contract }) => { contract.convergence.reset_on.length = 4; }, expect: /reset_on is incomplete/ },
  { name: 'reset triggers omit new evidence', edit: ({ contract }) => { contract.convergence.reset_on[4] = 'a calendar date'; }, expect: /convergence\.reset_on omits required text: new material evidence/ },
  { name: 'convergence claim is unbounded', edit: ({ contract }) => { contract.convergence.claim = 'The product is perfect.'; }, expect: /convergence\.claim omits/ },
  { name: 'FIXED_NOT_LIVE completion state removed', edit: ({ contract }) => { contract.completion_states.pop(); }, expect: /completion_states must be exactly/ },
  { name: 'a tool adapter is dropped', edit: ({ contract }) => { contract.tool_adapters.pop(); }, expect: /exactly Codex, Claude Code, and Cursor/ },
  {
    name: 'a tool adapter is redirected',
    edit: ({ contract, files }) => { contract.tool_adapters[0].path = 'OTHER.md'; files.set('OTHER.md', files.get('AGENTS.md')); },
    expect: /tool_adapters\[0\] is missing, duplicate, or redirected/,
  },
  { name: 'an acceptance criterion is dropped', edit: ({ contract }) => { contract.acceptance_criteria.pop(); }, expect: /acceptance_criteria must contain exactly 17/ },
  { name: 'an acceptance criterion cites an unknown phase', edit: ({ contract }) => { contract.acceptance_criteria[2].phase = 'MP-PHASE-99'; }, expect: /unknown phase/ },
  { name: 'an acceptance criterion is not substantive', edit: ({ contract }) => { contract.acceptance_criteria[4].failure_action = 'Block.'; }, expect: /MP-AC-005 is not substantive/ },
  {
    name: 'an acceptance criterion drops its binding token',
    edit: ({ contract }) => { contract.acceptance_criteria[6].criterion = contract.acceptance_criteria[6].criterion.replace('mutation-sensitive', 'well-tested'); },
    expect: /MP-AC-007\.criterion omits required text: mutation-sensitive/,
  },
  {
    name: 'an unclassified skill adapter appears on disk',
    edit: ({ files }) => { files.set('.claude/skills/rogue/SKILL.md', 'unreviewed\n'); },
    expect: /classified Claude skill adapters must be exactly/,
  },
  { name: 'workflow drops the permanent question', edit: ({ files }) => replaceIn(files, SELFTEST_WORKFLOW, PERMANENT_QUESTION, ''), expect: /MASTERPIECE_WORKFLOW\.md omits required text: What objective evidence proves/ },
  { name: 'workflow drops the stopping-condition section', edit: ({ files }) => replaceIn(files, SELFTEST_WORKFLOW, '### Stopping condition', '### Ending'), expect: /MASTERPIECE_WORKFLOW\.md omits required text: ### Stopping condition/ },
  { name: 'workflow drops PRODUCTION-COMPLETE', edit: ({ files }) => replaceIn(files, SELFTEST_WORKFLOW, 'PRODUCTION-COMPLETE', 'DONE'), expect: /omits required text: PRODUCTION-COMPLETE/ },
  { name: 'loop prompt drops its conformance marker', edit: ({ files }) => replaceIn(files, SELFTEST_LOOP, 'IMPLEMENTATION-CONFORMANCE', 'IMPLEMENTATION'), expect: /loop\.py omits required text: === PERMANENT IMPLEMENTATION-CONFORMANCE/ },
  { name: 'spec drops a categorical-path rule', edit: ({ files }) => replaceIn(files, SELFTEST_SPEC, 'Categorical paths', 'Paths'), expect: /PLATFORM_INVARIANTS_SPEC\.md omits required text: Categorical paths/ },
  { name: 'spec drops the residual-medium rule', edit: ({ files }) => replaceIn(files, SELFTEST_SPEC, 'residual mediums', 'mediums'), expect: /omits required text: the zero rule above does not apply to residual mediums/ },
  { name: 'spec drops a convergence clause heading', edit: ({ files }) => replaceIn(files, SELFTEST_SPEC, '### INV-VERIFY-054 —', '### INV-VERIFY-054:'), expect: /omits required text: ### INV-VERIFY-054 —/ },
  { name: 'cursor adapter stops always applying', edit: ({ files }) => replaceIn(files, SELFTEST_CURSOR, 'alwaysApply: true', 'alwaysApply: false'), expect: /brightpath-masterpiece\.mdc omits required text: alwaysApply: true/ },
  { name: 'a tool adapter stops routing to the workflow', edit: ({ files }) => replaceIn(files, 'AGENTS.md', SELFTEST_WORKFLOW, 'README.md'), expect: /AGENTS\.md omits required text: docs\/architecture\/MASTERPIECE_WORKFLOW\.md/ },
  { name: 'a tool adapter stops routing to the spec', edit: ({ files }) => replaceIn(files, 'CLAUDE.md', SELFTEST_SPEC, 'README.md'), expect: /CLAUDE\.md omits required text: docs\/architecture\/specs/ },
  { name: 'a reusable skill drops the verification battery', edit: ({ files }) => replaceIn(files, '.claude/skills/verify/SKILL.md', 'docs/audit/VERIFICATION.md', 'notes'), expect: /verify\/SKILL\.md omits required text: docs\/audit\/VERIFICATION\.md/ },
  {
    name: 'a reusable skill embeds stale private workflow text',
    edit: ({ files }) => replaceIn(files, '.claude/skills/audit-loop/SKILL.md', 'Follow', 'Run with --allow-all. Follow'),
    expect: /audit-loop\/SKILL\.md embeds stale private workflow text: --allow-all/,
  },
  { name: 'a scoped skill drops the spec route', edit: ({ files }) => replaceIn(files, '.claude/skills/pentest/SKILL.md', SELFTEST_SPEC, 'x'), expect: /pentest\/SKILL\.md omits required text: docs\/architecture\/specs/ },
  {
    name: 'a scoped skill embeds unsafe operational text (case-insensitive)',
    edit: ({ files }) => replaceIn(files, '.claude/skills/gap-close/SKILL.md', 'Follow', 'Then SUPABASE DB PUSH. Follow'),
    expect: /gap-close\/SKILL\.md embeds stale or unsafe operational text: supabase db push/,
  },
  // --- loader rules ---------------------------------------------------------
  { name: 'contract is not strict JSON', contractText: '{"schema_version": 2,}\n', expect: /contract is not strict JSON/ },
  {
    name: 'contract is a symbolic link',
    disk: (dir) => {
      const contractPath = path.join(dir, DEFAULT_CONTRACT);
      fs.renameSync(contractPath, `${contractPath}.real`);
      fs.symlinkSync(`${contractPath}.real`, contractPath);
    },
    expect: /contract must be a real regular file/,
  },
  { name: 'contract path escapes the root', contractArg: '../lifecycle-contract.json', expect: /contract path escapes or is not canonical/ },
  { name: 'contract path is absolute', contractArg: '/etc/lifecycle-contract.json', expect: /contract path must be a canonical repository-relative POSIX path/ },
  { name: 'a bound document is missing', edit: ({ files }) => { files.delete(SELFTEST_LOOP); }, expect: /referenced document is missing: scripts\/masterpiece\/loop\.py/ },
  {
    name: 'a bound document is a symbolic link',
    disk: (dir) => {
      const target = path.join(dir, 'AGENTS.md');
      fs.renameSync(target, `${target}.real`);
      fs.symlinkSync(`${target}.real`, target);
    },
    expect: /referenced document is not a real regular file: AGENTS\.md/,
  },
  {
    name: 'a skill adapter directory is a symbolic link',
    disk: (dir) => {
      fs.mkdirSync(path.join(dir, 'elsewhere'), { recursive: true });
      fs.symlinkSync(path.join(dir, 'elsewhere'), path.join(dir, '.claude/skills/linked'));
    },
    expect: /skill adapter directory cannot be a symbolic link: linked/,
  },
  {
    name: 'a skill adapter file is a symbolic link',
    disk: (dir) => {
      const target = path.join(dir, '.claude/skills/verify/SKILL.md');
      fs.renameSync(target, path.join(dir, 'verify-skill.md'));
      fs.symlinkSync(path.join(dir, 'verify-skill.md'), target);
    },
    expect: /skill adapter must be a real regular file: \.claude\/skills\/verify\/SKILL\.md/,
  },
  {
    name: 'a tool adapter path escapes the root',
    edit: ({ contract }) => { contract.tool_adapters[0].path = '../AGENTS.md'; },
    expect: /referenced document escapes or is not canonical/,
  },
  {
    name: 'a tool adapter path is non-canonical',
    edit: ({ contract }) => { contract.tool_adapters[0].path = './AGENTS.md'; },
    expect: /referenced document must be a canonical repository-relative POSIX path/,
  },
];

function runSelftest() {
  const base = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'masterpiece-lifecycle-selftest-'));
  const failures = [];
  let hostile = 0;
  let clean = 0;
  try {
    SELFTEST_CASES.forEach((testCase, index) => {
      const dir = path.join(base, `case-${String(index).padStart(2, '0')}`);
      fs.mkdirSync(dir);
      const contract = selftestContract();
      const files = selftestFiles();
      testCase.edit?.({ contract, files });
      writeFixture(dir, testCase.contractText ?? contract, files);
      testCase.disk?.(dir);
      let error = null;
      try {
        validateLifecycle(dir, testCase.contractArg ?? DEFAULT_CONTRACT);
      } catch (caught) {
        error = caught;
      }
      if (testCase.expect === null) {
        clean += 1;
        if (error) failures.push(`${testCase.name}: clean fixture REJECTED (${error.message})`);
      } else {
        hostile += 1;
        if (!error) failures.push(`${testCase.name}: hostile fixture ACCEPTED`);
        else if (!testCase.expect.test(error.message)) {
          failures.push(`${testCase.name}: rejected by the wrong rule (${error.message}); expected ${testCase.expect}`);
        }
      }
    });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`  MISCLASSIFIED: ${failure}`);
    console.error(`FAIL: masterpiece lifecycle self-test (${failures.length} of ${SELFTEST_CASES.length} case(s) misclassified)`);
    return 1;
  }
  console.log(`PASS: masterpiece lifecycle self-test — ${hostile} hostile fixtures rejected by their own rule, ${clean} clean fixtures accepted`);
  return 0;
}

function parseArgs(argv) {
  let root = SCRIPT_ROOT;
  let contract = DEFAULT_CONTRACT;
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--root') root = argv[++index];
    else if (value === '--contract') contract = argv[++index];
    else fail(`unknown argument: ${value}`);
    if (root === undefined || contract === undefined) fail(`${value} requires a value`);
  }
  return { root, contract };
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked && process.argv.slice(2).includes('--selftest')) {
  process.exitCode = runSelftest();
} else if (invoked) {
  try {
    const { root, contract } = parseArgs(process.argv.slice(2));
    const loaded = validateLifecycle(root, contract);
    const digest = crypto.createHash('sha256').update(fs.readFileSync(loaded.contractPath)).digest('hex');
    console.log(`PASS: masterpiece lifecycle contract ${loaded.contract.contract_id} sha256=${digest}`);
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
