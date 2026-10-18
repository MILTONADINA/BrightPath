#!/usr/bin/env node
/**
 * Resume an interrupted clause-complete Claude workflow without trusting its
 * fail-open reducer. Each artifact is bound to the archived workflow, exact
 * source HEAD, and complete content-addressed input set.
 *
 * Usage:
 *   node scripts/masterpiece/run-clause-recovery.mjs --mode sweep \
 *     --workflow /abs/workflow.json --transcripts /abs/transcripts \
 *     --source-root /abs/detached-worktree --output-dir /abs/evidence
 *   node scripts/masterpiece/run-clause-recovery.mjs --mode verify ... \
 *     --sweep-dir /abs/evidence/sweeps --output-dir /abs/evidence/verdicts
 */
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const GROUND_TRUTH = `Ground truth:
- Backend Prisma uses service_role and bypasses RLS; explicit tenant_id in each backend query is the tenant boundary.
- supabase-js writes resolve with { error }; they do not throw.
- @db.Decimal serializes to a JSON string. Verify the exact Prisma model and applied DDL before a money/date/type verdict.
- Money DTO values are string-only under @IsExactMoney. Daraja uses whole KES; Stripe uses two-decimal KES/TZS.
- The applied database contract is backend/prisma/applied-ddl.sql plus the baseline and applied migrations, not desired schema.prisma alone.
- Student soft-delete retains financial and academic history by design.`;

function usage(message) {
  if (message) console.error(message);
  console.error('required: --mode sweep|verify --workflow PATH --transcripts DIR --source-root DIR --output-dir DIR [--sweep-dir DIR] [--ids ID,ID] [--max-parallel 1..4]');
  process.exit(2);
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || value === undefined) usage(`invalid argument near ${key ?? '<end>'}`);
    parsed[key.slice(2)] = value;
  }
  for (const key of ['mode', 'workflow', 'transcripts', 'source-root', 'output-dir']) {
    if (!parsed[key]) usage(`missing --${key}`);
  }
  if (!['sweep', 'verify'].includes(parsed.mode)) usage('--mode must be sweep or verify');
  const maxParallel = Number(parsed['max-parallel'] ?? '3');
  if (!Number.isInteger(maxParallel) || maxParallel < 1 || maxParallel > 4) {
    usage('--max-parallel must be an integer from 1 through 4');
  }
  return {
    mode: parsed.mode,
    workflow: path.resolve(parsed.workflow),
    transcripts: path.resolve(parsed.transcripts),
    sourceRoot: path.resolve(parsed['source-root']),
    outputDir: path.resolve(parsed['output-dir']),
    sweepDir: parsed['sweep-dir'] ? path.resolve(parsed['sweep-dir']) : null,
    ids: parsed.ids ? new Set(parsed.ids.split(',').filter(Boolean)) : null,
    maxParallel,
  };
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(value) {
  return createHash('sha256').update(typeof value === 'string' ? value : stable(value)).digest('hex');
}

function normalizeLabel(label, prefix) {
  return String(label ?? '').replace(new RegExp(`^${prefix}:`), '').replace(/ \(retry \d+\)$/, '');
}

function structuredOutputs(transcript) {
  if (!existsSync(transcript)) return [];
  const outputs = [];
  for (const line of readFileSync(transcript, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    for (const content of row.message?.content ?? []) {
      if (content?.name === 'StructuredOutput' && content.input) outputs.push(content.input);
    }
  }
  return outputs;
}

function archivedSweeps(workflow, transcripts) {
  const progress = workflow.workflowProgress ?? [];
  const result = new Map();
  for (const task of progress.filter((item) => item.type === 'workflow_agent' && item.phaseTitle === 'Sweep')) {
    const id = normalizeLabel(task.label, 'sweep');
    const transcript = path.join(transcripts, `agent-${task.agentId}.jsonl`);
    result.set(id, { task, outputs: structuredOutputs(transcript) });
  }
  return result;
}

function archivedVerifiers(workflow, transcripts) {
  const progress = workflow.workflowProgress ?? [];
  const result = new Map();
  for (const task of progress.filter((item) => item.type === 'workflow_agent' && item.phaseTitle === 'Verify')) {
    const id = normalizeLabel(task.label, 'verify');
    const transcript = path.join(transcripts, `agent-${task.agentId}.jsonl`);
    result.set(id, { task, outputs: structuredOutputs(transcript) });
  }
  return result;
}

function runGit(sourceRoot, args) {
  const result = spawnSync('git', ['-C', sourceRoot, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr.trim() || `git ${args.join(' ')} failed`);
  return result.stdout.trim();
}

function validateSource(workflow, sourceRoot) {
  const head = runGit(sourceRoot, ['rev-parse', 'HEAD']);
  const status = runGit(sourceRoot, ['status', '--porcelain', '--untracked-files=all']);
  if (status) throw new Error(`source worktree is not clean:\n${status}`);
  const claimed = String(workflow.script ?? '').match(/HEAD is ([0-9a-f]{7,40})\b/)?.[1];
  if (!claimed) throw new Error('workflow script does not bind a source HEAD');
  if (!head.startsWith(claimed)) throw new Error(`source HEAD ${head} does not match workflow claim ${claimed}`);
  return head;
}

function parseClaudeEnvelope(stdout) {
  const envelope = JSON.parse(stdout);
  if (envelope.is_error) throw new Error(`Claude API error ${envelope.api_error_status ?? 'unknown'}: ${envelope.result ?? 'unspecified'}`);
  if (envelope.structured_output) return envelope.structured_output;
  if (typeof envelope.result !== 'string') throw new Error('Claude returned no structured output');
  let text = envelope.result.trim();
  if (text.startsWith('```')) {
    const lines = text.split('\n');
    lines.shift();
    if (lines.at(-1)?.trim() === '```') lines.pop();
    text = lines.join('\n');
  }
  return JSON.parse(text);
}

function atomicJson(target, value) {
  mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.tmp-${process.pid}-${Date.now()}`;
  try {
    writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
    renameSync(temporary, target);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function sweepSchema(id) {
  return {
    type: 'object', additionalProperties: false,
    required: ['clause', 'violations', 'coverage'],
    properties: {
      clause: { type: 'string', pattern: `^${id}(?:\\s|$)` },
      coverage: { type: 'string', minLength: 1 },
      violations: {
        type: 'array', maxItems: 100,
        items: {
          type: 'object', additionalProperties: false,
          required: ['file', 'line', 'severity', 'mechanism', 'trigger'],
          properties: {
            file: { type: 'string', minLength: 1 },
            line: { type: 'integer', minimum: 1 },
            severity: { enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
            mechanism: { type: 'string', minLength: 1 },
            trigger: { type: 'string', minLength: 1 },
          },
        },
      },
    },
  };
}

function verifierSchema(id, candidates) {
  const candidateIds = candidates.map((candidate) => candidate.candidate_id);
  return {
    type: 'object', additionalProperties: false,
    required: ['clause', 'verdicts'],
    properties: {
      clause: { const: id },
      verdicts: {
        type: 'array', minItems: candidates.length, maxItems: candidates.length,
        items: {
          type: 'object', additionalProperties: false,
          required: ['candidate_id', 'file', 'line', 'severity', 'verdict', 'evidence', 'mechanism', 'trigger'],
          properties: {
            candidate_id: { enum: candidateIds },
            file: { type: 'string', minLength: 1 },
            line: { type: 'integer', minimum: 1 },
            severity: { enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
            verdict: { enum: ['CONFIRMED', 'REFUTED'] },
            evidence: { type: 'string', minLength: 1 },
            mechanism: { type: 'string', minLength: 1 },
            trigger: { type: 'string', minLength: 1 },
          },
        },
      },
    },
  };
}

function validateSweep(id, result) {
  if (!result || typeof result !== 'object' || !String(result.clause ?? '').startsWith(id)) {
    throw new Error(`${id}: sweep result has the wrong clause`);
  }
  if (!Array.isArray(result.violations) || typeof result.coverage !== 'string' || !result.coverage.trim()) {
    throw new Error(`${id}: sweep result is incomplete`);
  }
  for (const [index, item] of result.violations.entries()) {
    if (!item || typeof item.file !== 'string' || !Number.isInteger(item.line) || item.line < 1
      || !['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(item.severity)
      || typeof item.mechanism !== 'string' || !item.mechanism.trim()
      || typeof item.trigger !== 'string' || !item.trigger.trim()) {
      throw new Error(`${id}: invalid candidate ${index}`);
    }
  }
  return result;
}

function contentAddressCandidates(id, result) {
  return result.violations.map((candidate, index) => ({
    candidate_id: `${id}:C${String(index).padStart(3, '0')}`,
    candidate_sha256: sha256(candidate),
    ...candidate,
  }));
}

function validateVerdicts(id, candidates, result) {
  if (!result || result.clause !== id || !Array.isArray(result.verdicts)) {
    throw new Error(`${id}: verifier output is incomplete`);
  }
  if (result.verdicts.length !== candidates.length) {
    throw new Error(`${id}: verifier returned ${result.verdicts.length}/${candidates.length} verdicts`);
  }
  const byId = new Map(candidates.map((candidate) => [candidate.candidate_id, candidate]));
  const seen = new Set();
  for (const verdict of result.verdicts) {
    const candidate = byId.get(verdict.candidate_id);
    if (!candidate || seen.has(verdict.candidate_id)) throw new Error(`${id}: duplicate or unknown verdict ${verdict.candidate_id}`);
    seen.add(verdict.candidate_id);
    for (const key of ['file', 'line', 'severity']) {
      if (verdict[key] !== candidate[key]) throw new Error(`${id}: ${verdict.candidate_id} changed ${key}`);
    }
    if (!['CONFIRMED', 'REFUTED'].includes(verdict.verdict)
      || typeof verdict.evidence !== 'string' || !verdict.evidence.trim()
      || typeof verdict.mechanism !== 'string' || !verdict.mechanism.trim()
      || typeof verdict.trigger !== 'string' || !verdict.trigger.trim()) {
      throw new Error(`${id}: invalid verdict ${verdict.candidate_id}`);
    }
  }
  return result;
}

function bindArchivedVerdicts(id, candidates, result) {
  if (!result || !Array.isArray(result.verdicts) || result.verdicts.length !== candidates.length) {
    throw new Error(`${id}: archived verifier is incomplete`);
  }
  const remaining = [...candidates];
  const verdicts = result.verdicts.map((verdict) => {
    const index = remaining.findIndex((candidate) => candidate.file === verdict.file
      && candidate.line === verdict.line && candidate.severity === verdict.severity);
    if (index < 0) throw new Error(`${id}: archived verdict has no unique candidate match`);
    const [candidate] = remaining.splice(index, 1);
    return { candidate_id: candidate.candidate_id, ...verdict };
  });
  return validateVerdicts(id, candidates, { clause: id, verdicts });
}

function clauseText(sourceRoot, id) {
  const spec = readFileSync(path.join(sourceRoot, 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'), 'utf8');
  const start = spec.indexOf(`### ${id} `);
  if (start < 0) throw new Error(`${id}: clause not found in source`);
  const end = spec.indexOf('\n### INV-', start + 4);
  return spec.slice(start, end < 0 ? undefined : end);
}

function promptForSweep(sourceRoot, id) {
  return `You are completing a failed task from an exhaustive BrightPath audit. Work READ-ONLY in the exact detached source tree ${sourceRoot}.\n\n${clauseText(sourceRoot, id)}\n\n${GROUND_TRUTH}\n\nSweep EVERY surface named by the clause, not a sample. Convert the Falsified-by statement into concrete searches, report match counts and honest limits in coverage, open every plausible hit and its callers. Report only a concrete wrong result, lost data, crash, unauthorized access, or a check that cannot fail. Every finding needs an exact repository-relative file and line plus a reachable trigger. Empty violations is valid only after complete coverage. Do not edit, install, run Docker, or access the network.`;
}

function promptForVerifier(sourceRoot, id, candidates) {
  return `You are the adversarial verifier for ${id} in the exact detached BrightPath tree ${sourceRoot}. Work READ-ONLY.\n\n${clauseText(sourceRoot, id)}\n\n${GROUND_TRUTH}\n\nReturn exactly one verdict for every content-addressed candidate below. Try hard to REFUTE each: open the cited code and enclosing function, trace production callers/guards and the exact schema/type. CONFIRM only with a quoted decisive line and concrete reachable trigger. REFUTE with the exact line/contract that disproves it. Preserve candidate_id, file, line, and severity exactly; correct mechanism/trigger text in their fields. No omissions, duplicates, UNCERTAIN, or sampling.\n\nCANDIDATES:\n${JSON.stringify(candidates, null, 2)}`;
}

function invokeClaude({ cwd, prompt, schema, timeoutMs = 2_400_000 }) {
  return new Promise((resolve, reject) => {
    const child = spawn('claude', [
      '--print', '--safe-mode', '--no-session-persistence',
      '--permission-mode', 'dontAsk', '--tools', 'Read,Grep,Glob',
      '--effort', 'max', '--output-format', 'json',
      '--json-schema', JSON.stringify(schema), prompt,
    ], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    const timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error(`Claude exited ${code ?? signal}: ${stderr.trim()}`));
      else {
        try { resolve(parseClaudeEnvelope(stdout)); }
        catch (error) { reject(error); }
      }
    });
  });
}

async function withRetries(task, attempts = 3) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try { return await task(); }
    catch (error) {
      last = error;
      console.error(`attempt ${attempt}/${attempts} failed: ${error.message}`);
    }
  }
  throw last;
}

async function workerPool(items, limit, run) {
  let cursor = 0;
  const failures = [];
  async function worker() {
    while (cursor < items.length) {
      const item = items[cursor++];
      try { await run(item); }
      catch (error) {
        failures.push({ item, error });
        console.error(`${item}: FAILED: ${error.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (failures.length) throw new Error(`${failures.length}/${items.length} clause tasks failed: ${failures.map(({ item }) => item).join(', ')}`);
}

function loadRecoveredSweep(sweepDir, id, expected) {
  if (!sweepDir) throw new Error(`${id}: --sweep-dir is required because its archived sweep failed`);
  const artifact = JSON.parse(readFileSync(path.join(sweepDir, `${id}.sweep.json`), 'utf8'));
  if (artifact.kind !== 'clause_sweep' || artifact.clause_id !== id
    || artifact.workflow_sha256 !== expected.workflowSha
    || artifact.source_head !== expected.head) {
    throw new Error(`${id}: recovered sweep artifact is stale or unbound`);
  }
  return validateSweep(id, artifact.result);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const workflowText = readFileSync(options.workflow, 'utf8');
  const workflow = JSON.parse(workflowText);
  const workflowSha = sha256(workflowText);
  const head = validateSource(workflow, options.sourceRoot);
  const ids = workflow.args;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) throw new Error('workflow args are not a unique clause list');
  if (options.ids) {
    for (const id of options.ids) if (!ids.includes(id)) throw new Error(`unknown requested clause ${id}`);
  }
  const selected = ids.filter((id) => !options.ids || options.ids.has(id));
  const archived = archivedSweeps(workflow, options.transcripts);
  const archivedVerdicts = archivedVerifiers(workflow, options.transcripts);
  mkdirSync(options.outputDir, { recursive: true });

  const work = options.mode === 'sweep'
    ? selected.filter((id) => {
      const entry = archived.get(id);
      if (entry?.task.state !== 'done' || entry.outputs.length !== 1) return true;
      try {
        validateSweep(id, entry.outputs[0]);
        return false;
      } catch {
        return true;
      }
    })
    : selected.filter((id) => {
      const entry = archived.get(id);
      const sweep = entry?.task.state === 'done'
        ? validateSweep(id, entry.outputs.length === 1 ? entry.outputs[0] : null)
        : loadRecoveredSweep(options.sweepDir, id, { workflowSha, head });
      return sweep.violations.length > 0;
    });

  console.log(`${options.mode}: ${work.length} clause tasks on ${head} (parallel=${options.maxParallel})`);
  await workerPool(work, options.maxParallel, async (id) => {
    const extension = options.mode === 'sweep' ? 'sweep' : 'verdict';
    const target = path.join(options.outputDir, `${id}.${extension}.json`);
    const archivedEntry = archived.get(id);
    let input;
    let prompt;
    let schema;
    let validate;
    if (options.mode === 'sweep') {
      input = { clause: id, clause_text: clauseText(options.sourceRoot, id) };
      prompt = promptForSweep(options.sourceRoot, id);
      schema = sweepSchema(id);
      validate = (value) => validateSweep(id, value);
    } else {
      const sweep = archivedEntry?.task.state === 'done'
        ? validateSweep(id, archivedEntry.outputs.length === 1 ? archivedEntry.outputs[0] : null)
        : loadRecoveredSweep(options.sweepDir, id, { workflowSha, head });
      input = contentAddressCandidates(id, sweep);
      prompt = promptForVerifier(options.sourceRoot, id, input);
      schema = verifierSchema(id, input);
      validate = (value) => validateVerdicts(id, input, value);
    }
    const inputSha = sha256(input);
    if (existsSync(target)) {
      const prior = JSON.parse(readFileSync(target, 'utf8'));
      if (prior.workflow_sha256 === workflowSha && prior.source_head === head
        && prior.input_sha256 === inputSha && prior.kind === `clause_${extension}`) {
        validate(prior.result);
        console.log(`${id}: existing artifact valid`);
        return;
      }
      throw new Error(`${id}: refusing to overwrite stale artifact ${target}`);
    }
    console.log(`${id}: starting`);
    let result;
    const priorVerifier = archivedVerdicts.get(id);
    if (options.mode === 'verify' && priorVerifier?.task.state === 'done'
      && priorVerifier.outputs.length === 1) {
      try {
        result = bindArchivedVerdicts(id, input, priorVerifier.outputs[0]);
        console.log(`${id}: recovered complete archived verifier`);
      } catch (error) {
        console.error(`${id}: archived verifier rejected: ${error.message}`);
      }
    }
    if (!result) {
      result = validate(await withRetries(() => invokeClaude({
        cwd: options.sourceRoot, prompt, schema,
      })));
    }
    atomicJson(target, {
      schema_version: 1,
      kind: `clause_${extension}`,
      clause_id: id,
      workflow_sha256: workflowSha,
      source_head: head,
      input_sha256: inputSha,
      created_at: new Date().toISOString(),
      result,
    });
    console.log(`${id}: wrote ${target}`);
  });
}

main().catch((error) => {
  console.error(error.stack ?? error.message);
  process.exitCode = 1;
});
