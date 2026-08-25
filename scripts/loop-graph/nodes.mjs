import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { assertCanonicalBackendReceiptCurrent } from '../canonical-backend-verification.mjs';
import { DEFAULT_TIMEOUT_MS } from './graph.mjs';

export const DEFAULT_SCOPES = Object.freeze([
  'backend',
  'portal',
  'flutter',
  'edge',
  'db',
  'security',
]);

export const GATE_COMMANDS = Object.freeze({
  backend: 'node scripts/canonical-backend-verification.mjs run',
  portal: 'npm --prefix apps/portal test',
  local: 'bash scripts/ci-local-gates.sh',
  deno: 'deno test --no-lock --no-check --allow-all supabase/functions/',
  flutter: 'cd apps/flutter && dart run build_runner build && FLUTTER_SUPPRESS_ANALYTICS=true flutter test',
});

const SCOPE_PATHS = Object.freeze({
  backend: ['backend/src/**'],
  portal: ['apps/portal/**'],
  flutter: ['apps/flutter/**', 'packages/dart-sdk/**'],
  edge: ['supabase/functions/**'],
  db: [
    'backend/prisma/schema.prisma',
    'supabase/migrations/**',
    'supabase/advisor-baseline.json',
  ],
  security: [
    'backend/src/**',
    'apps/portal/**',
    'apps/flutter/**',
    'packages/**',
    'supabase/functions/**',
    'supabase/migrations/**',
  ],
});

const SCOPE_FOCUS = Object.freeze({
  backend:
    'NestJS correctness, validated DTOs, tenant-scoped Prisma queries, authorization, pagination, idempotency, and API contract behavior.',
  portal:
    'React/MUI portal correctness, API-client use, tenant/role guards, error handling, accessibility, and PWA/offline behavior. Do not audit marketing.',
  flutter:
    'Native Flutter correctness, offline queue integrity, conflict handling, tenant/session boundaries, low-end-device behavior, and Dart SDK contract use.',
  edge:
    'Supabase edge-function correctness, authentication/authorization, idempotency, rollback, webhook integrity, and checking every supabase-js write result.',
  db:
    'Prisma/schema and migration correctness, RLS coverage, tenant isolation, constraints, indexes, SECURITY DEFINER hardening, and policy performance. Review only; never apply a migration.',
  security:
    'Cross-surface exploitable security defects: broken authorization, tenant escape, auth/session flaws, unsafe secrets, injection, webhook trust, and privacy failures.',
});

function nodeStem(id) {
  return id.replaceAll(':', '-');
}

function assertScope(scope) {
  if (!DEFAULT_SCOPES.includes(scope)) {
    throw new Error(`Unknown scope "${scope}". Allowed scopes: ${DEFAULT_SCOPES.join(', ')}`);
  }
}

function scopeSourceManifest(repoRoot, scope) {
  let output = '';
  try {
    output = execFileSync(
      'git',
      [
        '-C',
        repoRoot,
        'ls-files',
        '--cached',
        '--others',
        '--exclude-standard',
        '-z',
      ],
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
  } catch {
    // Unit tests construct synthetic non-git roots. An operational repository
    // always produces a non-empty manifest for every supported scope.
  }

  const matchesPattern = (file, pattern) =>
    pattern.endsWith('/**')
      ? file.startsWith(pattern.slice(0, -2))
      : file === pattern;
  const files = [...new Set(output.split('\0').filter(Boolean))]
    .filter((file) => SCOPE_PATHS[scope].some((pattern) => matchesPattern(file, pattern)))
    .sort();
  const pathSetSha256 = createHash('sha256')
    .update(files.length === 0 ? '' : `${files.join('\n')}\n`)
    .digest('hex');

  return Object.freeze({ file_count: files.length, path_set_sha256: pathSetSha256 });
}

function sharedAuditRules() {
  return [
    'Treat backend Prisma as service_role that bypasses RLS: every backend query needs explicit tenant_id scoping.',
    'supabase-js writes resolve with { error } rather than throwing; unchecked writes can silently fail.',
    'Prisma Decimal serializes to a JSON string. Verify the exact model and column type before claiming money/date defects.',
    'Student financial and academic history survives soft deletion by design; do not report retained history as a bug.',
    'Do not edit generated files. Do not run database commands, migrations, git commit, or git push.',
  ].join('\n- ');
}

function detectPrompt(scope, sourceManifest) {
  return `You are the independent detector for BrightPath audit scope "${scope}".

This is a READ-ONLY audit. Inspect only:
${SCOPE_PATHS[scope].map((entry) => `- ${entry}`).join('\n')}

Focus:
${SCOPE_FOCUS[scope]}

Repository invariants:
- ${sharedAuditRules()}

Report only concrete, actionable correctness or security defects that are still present in source.
Re-derive every claim from the current files. Do not report style preferences, speculative risks,
already-fixed issues, or missing features without a violated documented requirement.

Your final response must match the supplied JSON schema. Each finding must contain only:
- id: a stable short identifier unique within this scope
- claim: a standalone, falsifiable claim with enough file/symbol detail for a fresh verifier

Do not include rationale or evidence in the detector artifact. If there are no findings, return an
empty findings array only after reviewing the full planned source set. The orchestrator computed
this source manifest before launching you:
${JSON.stringify(sourceManifest, null, 2)}

Return that exact manifest in coverage, set reviewed_file_count to the number of planned files you
actually reviewed, and set limit_hit=true if any context, tool, time, or output limit prevented a
complete review. An incomplete artifact cannot certify a clean scope. Do not modify any file.`;
}

function verifyPrompt(scope, findings) {
  const claims = findings.map(({ id, claim }) => ({ id, claim }));
  return `You are the adversarial verifier for BrightPath audit scope "${scope}".

You are a fresh process. Re-open source and independently test each claim below. Refute by default:
mark CONFIRMED only when current source proves a real defect; otherwise mark REFUTED. Do not read
detector logs or any other .loop-graph artifact. You have intentionally received only the claims,
not the detector's rationale.

Claims:
${JSON.stringify(claims, null, 2)}

Relevant paths:
${SCOPE_PATHS[scope].map((entry) => `- ${entry}`).join('\n')}

Repository invariants:
- ${sharedAuditRules()}

Return exactly one verdict for every supplied id and no extra ids. Evidence must cite the current
file/symbol and concisely explain the re-derived result. Your final response must match the supplied
JSON schema. This is READ-ONLY: do not modify files.`;
}

function fixPrompt(scope, confirmed) {
  return `You are the BrightPath fixer for audit scope "${scope}".

Fix ONLY the CONFIRMED findings below. Do not perform opportunistic cleanup, broaden scope, or
change behavior unrelated to these findings.

Confirmed findings:
${JSON.stringify(confirmed, null, 2)}

Allowed paths:
${SCOPE_PATHS[scope].map((entry) => `- ${entry}`).join('\n')}

Constraints:
- Preserve unrelated work already present in the dirty worktree.
- ${sharedAuditRules()}
- Add or update proportionate tests only inside the allowed scope.
- Never invoke git commit or git push.
- Never connect to, mutate, reset, or migrate a database.

If the confirmed list is empty, make no changes and report that no fix was needed. At completion,
summarize files changed and checks run.`;
}

function detectSchema(scope, sourceManifest) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['scope', 'coverage', 'findings'],
    properties: {
      scope: { type: 'string', const: scope },
      coverage: {
        type: 'object',
        additionalProperties: false,
        required: ['file_count', 'path_set_sha256', 'reviewed_file_count', 'limit_hit'],
        properties: {
          file_count: { type: 'integer', const: sourceManifest.file_count },
          path_set_sha256: { type: 'string', const: sourceManifest.path_set_sha256 },
          reviewed_file_count: { type: 'integer', minimum: 0 },
          limit_hit: { type: 'boolean' },
        },
      },
      findings: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'claim'],
          properties: {
            id: { type: 'string', minLength: 1 },
            claim: { type: 'string', minLength: 1 },
          },
        },
      },
    },
  };
}

function verifySchema(scope) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['scope', 'verdicts'],
    properties: {
      scope: { type: 'string', const: scope },
      verdicts: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'claim', 'status', 'evidence'],
          properties: {
            id: { type: 'string', minLength: 1 },
            claim: { type: 'string', minLength: 1 },
            status: { type: 'string', enum: ['CONFIRMED', 'REFUTED'] },
            evidence: { type: 'string', minLength: 1 },
          },
        },
      },
    },
  };
}

function assertPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object`);
  }
}

function assertExactKeys(value, expectedKeys, label) {
  const keys = Object.keys(value).sort();
  const expected = [...expectedKeys].sort();
  if (JSON.stringify(keys) !== JSON.stringify(expected)) {
    throw new Error(`${label} must contain exactly: ${expected.join(', ')}`);
  }
}

export function validateDetectArtifact(value, scope, sourceManifest) {
  assertPlainObject(value, 'Detector artifact');
  assertExactKeys(value, ['scope', 'coverage', 'findings'], 'Detector artifact');
  if (value.scope !== scope || !Array.isArray(value.findings)) {
    throw new Error(`Detector artifact must target scope ${scope} and contain findings[]`);
  }
  assertPlainObject(value.coverage, 'Detector coverage');
  assertExactKeys(
    value.coverage,
    ['file_count', 'path_set_sha256', 'reviewed_file_count', 'limit_hit'],
    'Detector coverage',
  );
  if (
    value.coverage.file_count !== sourceManifest.file_count ||
    value.coverage.path_set_sha256 !== sourceManifest.path_set_sha256
  ) {
    throw new Error(`Detector coverage does not match the planned ${scope} source manifest`);
  }
  if (value.coverage.limit_hit !== false) {
    throw new Error(`Detector for ${scope} hit a limit and cannot certify a clean scope`);
  }
  if (value.coverage.reviewed_file_count !== sourceManifest.file_count) {
    throw new Error(
      `Detector reviewed ${value.coverage.reviewed_file_count} of ` +
        `${sourceManifest.file_count} planned ${scope} files`,
    );
  }
  const ids = new Set();
  for (const [index, finding] of value.findings.entries()) {
    assertPlainObject(finding, `Finding ${index}`);
    assertExactKeys(finding, ['id', 'claim'], `Finding ${index}`);
    if (
      typeof finding.id !== 'string' ||
      finding.id.trim() === '' ||
      typeof finding.claim !== 'string' ||
      finding.claim.trim() === ''
    ) {
      throw new Error(`Finding ${index} must contain non-empty id and claim strings`);
    }
    if (ids.has(finding.id)) throw new Error(`Duplicate detector finding id: ${finding.id}`);
    ids.add(finding.id);
  }
  return value;
}

export function validateVerifyArtifact(value, scope, findings) {
  assertPlainObject(value, 'Verifier artifact');
  assertExactKeys(value, ['scope', 'verdicts'], 'Verifier artifact');
  if (value.scope !== scope || !Array.isArray(value.verdicts)) {
    throw new Error(`Verifier artifact must target scope ${scope} and contain verdicts[]`);
  }
  const claims = new Map(findings.map((finding) => [finding.id, finding.claim]));
  const seen = new Set();
  for (const [index, verdict] of value.verdicts.entries()) {
    assertPlainObject(verdict, `Verdict ${index}`);
    assertExactKeys(verdict, ['id', 'claim', 'status', 'evidence'], `Verdict ${index}`);
    if (!claims.has(verdict.id)) throw new Error(`Verifier returned unknown id: ${verdict.id}`);
    if (seen.has(verdict.id)) throw new Error(`Verifier returned duplicate id: ${verdict.id}`);
    if (verdict.claim !== claims.get(verdict.id)) {
      throw new Error(`Verifier changed the claim for id: ${verdict.id}`);
    }
    if (!['CONFIRMED', 'REFUTED'].includes(verdict.status)) {
      throw new Error(`Verifier returned invalid status for id: ${verdict.id}`);
    }
    if (typeof verdict.evidence !== 'string' || verdict.evidence.trim() === '') {
      throw new Error(`Verifier returned empty evidence for id: ${verdict.id}`);
    }
    seen.add(verdict.id);
  }
  if (seen.size !== claims.size) {
    const missing = [...claims.keys()].filter((id) => !seen.has(id));
    throw new Error(`Verifier omitted finding ids: ${missing.join(', ')}`);
  }
  return value;
}

export async function readJsonArtifact(artifactPath) {
  let text;
  try {
    text = await readFile(artifactPath, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read artifact ${artifactPath}: ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Artifact ${artifactPath} is not valid JSON: ${error.message}`);
  }
}

async function promoteJsonArtifact({ temporaryPath, artifactPath, validate }) {
  const value = await readJsonArtifact(temporaryPath);
  validate(value);
  await rename(temporaryPath, artifactPath);
}

export async function writeRoundSchemas(nodes) {
  const writes = [];
  for (const node of nodes) {
    if (node.kind !== 'codex' || !node.outputSchemaPath || !node.outputSchema) continue;
    writes.push(
      writeFile(node.outputSchemaPath, `${JSON.stringify(node.outputSchema, null, 2)}\n`, 'utf8'),
    );
  }
  await Promise.all(writes);
}

export function createRoundNodes({ repoRoot, roundNumber, scopes = DEFAULT_SCOPES }) {
  const uniqueScopes = [...new Set(scopes)];
  for (const scope of uniqueScopes) assertScope(scope);
  if (uniqueScopes.length === 0) throw new Error('At least one scope is required');

  const roundDir = path.join(repoRoot, '.loop-graph', `round-${roundNumber}`);
  const fixIds = uniqueScopes.map((scope) => `fix:${scope}`);
  const sourceManifests = new Map(
    uniqueScopes.map((scope) => [scope, scopeSourceManifest(repoRoot, scope)]),
  );

  const artifactPath = (phase, scope) => path.join(roundDir, `${phase}-${scope}.json`);
  const schemaPath = (phase, scope) => path.join(roundDir, `.${phase}-${scope}.schema.json`);
  const logPath = (id) => path.join(roundDir, `${nodeStem(id)}.log`);

  const detectors = uniqueScopes.map((scope) => ({
    id: `detect:${scope}`,
    kind: 'codex',
    phase: 'detect',
    scope,
    deps: [],
    retries: 1,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    sandbox: 'read-only',
    logPath: logPath(`detect:${scope}`),
    artifactPath: artifactPath('detect', scope),
    sourceManifest: sourceManifests.get(scope),
    outputSchemaPath: schemaPath('detect', scope),
    outputSchema: detectSchema(scope, sourceManifests.get(scope)),
    async invocation({ attempt }) {
      const temporaryPath = `${artifactPath('detect', scope)}.attempt-${attempt}.tmp`;
      return {
        command: 'codex',
        args: [
          'exec',
          '--sandbox',
          'read-only',
          '--cd',
          repoRoot,
          '--output-schema',
          schemaPath('detect', scope),
          '--output-last-message',
          temporaryPath,
          detectPrompt(scope, sourceManifests.get(scope)),
        ],
        cwd: repoRoot,
        temporaryPath,
        finalize: () =>
          promoteJsonArtifact({
            temporaryPath,
            artifactPath: artifactPath('detect', scope),
            validate: (value) =>
              validateDetectArtifact(value, scope, sourceManifests.get(scope)),
          }),
      };
    },
  }));

  const verifiers = uniqueScopes.map((scope) => ({
    id: `verify:${scope}`,
    kind: 'codex',
    phase: 'verify',
    scope,
    deps: [`detect:${scope}`],
    retries: 1,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    sandbox: 'read-only',
    logPath: logPath(`verify:${scope}`),
    artifactPath: artifactPath('verify', scope),
    outputSchemaPath: schemaPath('verify', scope),
    outputSchema: verifySchema(scope),
    async invocation({ attempt }) {
      const detected = validateDetectArtifact(
        await readJsonArtifact(artifactPath('detect', scope)),
        scope,
        sourceManifests.get(scope),
      );
      const temporaryPath = `${artifactPath('verify', scope)}.attempt-${attempt}.tmp`;
      return {
        command: 'codex',
        args: [
          'exec',
          '--sandbox',
          'read-only',
          '--cd',
          repoRoot,
          '--output-schema',
          schemaPath('verify', scope),
          '--output-last-message',
          temporaryPath,
          verifyPrompt(scope, detected.findings),
        ],
        cwd: repoRoot,
        temporaryPath,
        finalize: () =>
          promoteJsonArtifact({
            temporaryPath,
            artifactPath: artifactPath('verify', scope),
            validate: (value) => validateVerifyArtifact(value, scope, detected.findings),
          }),
      };
    },
  }));

  const fixers = uniqueScopes.map((scope) => ({
    id: `fix:${scope}`,
    kind: 'codex',
    phase: 'fix',
    scope,
    deps: [`verify:${scope}`],
    retries: 0,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    sandbox: 'workspace-write',
    exclusiveGroup: 'working-tree-writer',
    logPath: logPath(`fix:${scope}`),
    async invocation() {
      const detected = validateDetectArtifact(
        await readJsonArtifact(artifactPath('detect', scope)),
        scope,
        sourceManifests.get(scope),
      );
      const verified = validateVerifyArtifact(
        await readJsonArtifact(artifactPath('verify', scope)),
        scope,
        detected.findings,
      );
      const confirmed = verified.verdicts.filter((entry) => entry.status === 'CONFIRMED');
      if (confirmed.length === 0) {
        return {
          noopReason: `No confirmed findings in scope ${scope}; workspace-write process not spawned`,
        };
      }
      return {
        command: 'codex',
        args: [
          'exec',
          '--sandbox',
          'workspace-write',
          '--cd',
          repoRoot,
          fixPrompt(scope, confirmed),
        ],
        cwd: repoRoot,
      };
    },
  }));

  const backendReceiptPath = path.join(roundDir, 'gate-backend.receipt.json');
  const gates = Object.entries(GATE_COMMANDS).map(([name, command]) => {
    const backend = name === 'backend';
    return {
      id: `gate:${name}`,
      kind: 'gate',
      phase: 'gate',
      deps: [...fixIds],
      retries: 0,
      timeoutMs: backend ? 90 * 60 * 1000 : DEFAULT_TIMEOUT_MS,
      logPath: logPath(`gate:${name}`),
      displayCommand: command,
      ...(backend
        ? { receiptPath: backendReceiptPath, verificationRepoRoot: repoRoot }
        : {}),
      async invocation() {
        if (backend) {
          return {
            command: process.execPath,
            args: [
              path.join(repoRoot, 'scripts', 'canonical-backend-verification.mjs'),
              'run',
              '--receipt',
              backendReceiptPath,
            ],
            cwd: repoRoot,
          };
        }
        return {
          command: '/bin/bash',
          args: ['-c', command],
          cwd: repoRoot,
        };
      },
    };
  });

  // Re-check the backend receipt only after every parallel gate has finished.
  // A gate that edits a tracked file, or an external commit during the run,
  // therefore makes the report dependency fail instead of certifying stale
  // backend evidence.
  const receiptCheck = {
    id: 'gate:backend-receipt-current',
    kind: 'gate',
    phase: 'gate',
    deps: gates.map((gate) => gate.id),
    retries: 0,
    timeoutMs: 60_000,
    logPath: logPath('gate:backend-receipt-current'),
    displayCommand:
      'node scripts/canonical-backend-verification.mjs check --receipt <round-receipt>',
    async invocation() {
      return {
        command: process.execPath,
        args: [
          path.join(repoRoot, 'scripts', 'canonical-backend-verification.mjs'),
          'check',
          '--receipt',
          backendReceiptPath,
        ],
        cwd: repoRoot,
      };
    },
  };

  const report = {
    id: 'report',
    kind: 'report',
    phase: 'report',
    deps: [receiptCheck.id],
    retries: 0,
    timeoutMs: 60_000,
    logPath: logPath('report'),
  };

  return [...detectors, ...verifiers, ...fixers, ...gates, receiptCheck, report];
}

export async function validatePersistedArtifacts(nodes, nodeStates) {
  const invalid = [];
  for (const node of nodes) {
    if (nodeStates[node.id]?.status !== 'SUCCEEDED') continue;
    try {
      if (node.phase === 'detect') {
        validateDetectArtifact(
          await readJsonArtifact(node.artifactPath),
          node.scope,
          node.sourceManifest,
        );
      }
      if (node.phase === 'verify') {
        const detector = nodes.find(
          (candidate) => candidate.phase === 'detect' && candidate.scope === node.scope,
        );
        const detected = validateDetectArtifact(
          await readJsonArtifact(detector.artifactPath),
          node.scope,
          detector.sourceManifest,
        );
        validateVerifyArtifact(
          await readJsonArtifact(node.artifactPath),
          node.scope,
          detected.findings,
        );
      }
      if (node.id === 'gate:backend' && node.receiptPath) {
        await assertCanonicalBackendReceiptCurrent({
          repoRoot: node.verificationRepoRoot,
          receiptPath: node.receiptPath,
        });
      }
    } catch (error) {
      invalid.push({ nodeId: node.id, error: error.message });
    }
  }
  return invalid;
}

export async function collectConfirmedFindings(nodes, nodeStates) {
  const confirmed = [];
  for (const node of nodes.filter((candidate) => candidate.phase === 'verify')) {
    if (nodeStates[node.id]?.status !== 'SUCCEEDED') {
      throw new Error(`Verifier ${node.id} did not succeed`);
    }
    const detector = nodes.find(
      (candidate) => candidate.phase === 'detect' && candidate.scope === node.scope,
    );
    const detected = validateDetectArtifact(
      await readJsonArtifact(detector.artifactPath),
      node.scope,
      detector.sourceManifest,
    );
    const verified = validateVerifyArtifact(
      await readJsonArtifact(node.artifactPath),
      node.scope,
      detected.findings,
    );
    confirmed.push(
      ...verified.verdicts
        .filter((entry) => entry.status === 'CONFIRMED')
        .map((entry) => ({ scope: node.scope, ...entry })),
    );
  }
  return confirmed;
}
