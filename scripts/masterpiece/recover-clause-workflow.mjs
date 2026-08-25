#!/usr/bin/env node

/**
 * Fail-closed recovery for clause-sweep workflow archives.
 *
 * The Claude workflow reducer that prompted this tool used
 * `(verifier && verifier.verdicts) || []`. A failed verifier could therefore
 * look exactly like a successful verifier that refuted nothing. This importer
 * deliberately ignores the workflow's aggregate `result`: it reconstructs the
 * receipt from declared clauses, terminal task records, and StructuredOutput
 * calls preserved in each agent transcript.
 */

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPLETE = 'COMPLETE';
const INDETERMINATE = 'INDETERMINATE';
const TERMINAL_STATES = new Set(['done', 'error', 'cancelled', 'stopped']);
const SUCCESS_STATES = new Set(['done']);
const CLAUSE_ID = /INV-[A-Z]+-\d{3}/;
const EXACT_CLAUSE_ID = /^INV-[A-Z]+-\d{3}$/;

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function canonicalValue(value) {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalValue(value[key])]),
    );
  }
  return value;
}

function canonicalJson(value) {
  return JSON.stringify(canonicalValue(value));
}

function contentId(value) {
  return `sha256:${sha256(canonicalJson(value))}`;
}

function clauseFromOutput(value) {
  return typeof value === 'string' ? value.match(CLAUSE_ID)?.[0] ?? null : null;
}

function normalizedTaskLabel(label) {
  if (typeof label !== 'string') return null;
  const match = label.match(/^(sweep|verify):(INV-[A-Z]+-\d{3})(?: \(retry \d+\))?$/);
  if (!match) return null;
  return { kind: match[1], clause: match[2] };
}

function taskSummary(entry) {
  return {
    index: entry.index ?? null,
    label: entry.label ?? null,
    state: entry.state ?? null,
    attempt: entry.attempt ?? null,
    agent_id: entry.agentId ?? null,
    error: entry.error ?? null,
  };
}

function transcriptTask(prompt) {
  if (typeof prompt !== 'string') return null;
  const sweep = prompt.match(/\bYOUR CLAUSE:\s*(INV-[A-Z]+-\d{3})\b/);
  if (sweep) return { kind: 'sweep', clause: sweep[1] };
  const verifier = prompt.match(
    /\bADVERSARIAL VERIFIER for clause\s+(INV-[A-Z]+-\d{3})\b/,
  );
  return verifier ? { kind: 'verify', clause: verifier[1] } : null;
}

function transcriptStructuredOutputs(file) {
  const raw = readFileSync(file, 'utf8');
  const outputs = [];
  const parseErrors = [];
  let prompt = null;
  const lines = raw.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch (error) {
      parseErrors.push({ line: index + 1, error: String(error.message ?? error) });
      continue;
    }
    if (prompt === null && event?.type === 'user' && typeof event?.message?.content === 'string') {
      prompt = event.message.content;
    }
    const content = event?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block?.type === 'tool_use' && block?.name === 'StructuredOutput') {
        outputs.push(block.input);
      }
    }
  }
  return {
    bytes: Buffer.byteLength(raw),
    sha256: sha256(raw),
    outputs,
    parseErrors,
    task: transcriptTask(prompt),
  };
}

function transcriptSummary(record) {
  return {
    agent_id: record.agentId,
    file: record.file,
    referenced_by_progress: record.referenced,
    bytes: record.bytes,
    sha256: record.sha256,
    structured_output_count: record.outputs.length,
    parse_errors: record.parseErrors,
  };
}

function parseSourceBinding(workflow, overrides, addIssue) {
  const script = typeof workflow.script === 'string' ? workflow.script : '';
  const declaredRepo = overrides.sourceRepo
    ?? script.match(/\bconst\s+REPO\s*=\s*['"]([^'"]+)['"]/)?.[1]
    ?? null;
  const declaredRef = overrides.sourceHead
    ?? script.match(/\bHEAD\s+is\s+([0-9a-f]{7,64})\b/i)?.[1]
    ?? null;
  const source = {
    declared_repo: declaredRepo,
    declared_ref: declaredRef,
    resolved_commit: null,
    git_tree: null,
    source_manifest_sha256: null,
    binding_sha256: null,
  };

  if (!declaredRepo || !declaredRef) {
    addIssue('MISSING_SOURCE_BINDING', {
      detail: 'The workflow prompt must bind both its repository and source ref.',
    });
    return source;
  }
  const resolved = spawnSync(
    'git', ['-C', declaredRepo, 'rev-parse', '--verify', `${declaredRef}^{commit}`],
    { encoding: 'utf8' },
  );
  if (resolved.status !== 0) {
    addIssue('SOURCE_REF_UNRESOLVED', {
      detail: `${declaredRef} could not be resolved in ${declaredRepo}.`,
    });
    return source;
  }
  source.resolved_commit = resolved.stdout.trim();
  const tree = spawnSync(
    'git', ['-C', declaredRepo, 'rev-parse', '--verify', `${source.resolved_commit}^{tree}`],
    { encoding: 'utf8' },
  );
  const manifest = spawnSync(
    'git', ['-C', declaredRepo, 'ls-tree', '-r', '--full-tree', '-z', source.resolved_commit],
    { encoding: null, maxBuffer: 64 * 1024 * 1024 },
  );
  if (tree.status !== 0 || manifest.status !== 0) {
    addIssue('SOURCE_DIGEST_FAILED', {
      detail: `Could not derive the tree manifest for ${source.resolved_commit}.`,
    });
    return source;
  }
  source.git_tree = tree.stdout.trim();
  source.source_manifest_sha256 = sha256(manifest.stdout);
  source.binding_sha256 = sha256(canonicalJson({
    declared_repo: declaredRepo,
    declared_ref: declaredRef,
    resolved_commit: source.resolved_commit,
    git_tree: source.git_tree,
    source_manifest_sha256: source.source_manifest_sha256,
  }));
  return source;
}

function validateSweepOutput(output, clause, outputIndex, addIssue) {
  if (!output || typeof output !== 'object' || !Array.isArray(output.violations)
      || typeof output.coverage !== 'string') {
    addIssue('SWEEP_OUTPUT_INVALID', { clause, output_index: outputIndex });
    return { coverage: null, candidates: [] };
  }
  if (clauseFromOutput(output.clause) !== clause) {
    addIssue('SWEEP_CLAUSE_MISMATCH', {
      clause,
      output_index: outputIndex,
      reported_clause: output.clause ?? null,
    });
  }
  const candidates = [];
  for (let index = 0; index < output.violations.length; index += 1) {
    const candidate = output.violations[index];
    const valid = candidate && typeof candidate === 'object'
      && typeof candidate.file === 'string'
      && Number.isInteger(candidate.line)
      && typeof candidate.severity === 'string'
      && typeof candidate.mechanism === 'string'
      && typeof candidate.trigger === 'string';
    if (!valid) {
      addIssue('SWEEP_CANDIDATE_INVALID', {
        clause,
        output_index: outputIndex,
        candidate_index: index,
      });
      continue;
    }
    const content = {
      clause,
      file: candidate.file,
      line: candidate.line,
      severity: candidate.severity,
      mechanism: candidate.mechanism,
      trigger: candidate.trigger,
    };
    candidates.push({
      ...candidate,
      candidate_id: contentId(content),
      locator_id: contentId({ clause, file: candidate.file, line: candidate.line }),
      output_index: outputIndex,
      candidate_index: index,
    });
  }
  return { coverage: output.coverage, candidates };
}

function validateVerifierOutput(output, clause, addIssue) {
  if (!output || typeof output !== 'object' || !Array.isArray(output.verdicts)) {
    addIssue('VERIFIER_OUTPUT_INVALID', { clause });
    return [];
  }
  if (clauseFromOutput(output.clause) !== clause) {
    addIssue('VERIFIER_CLAUSE_MISMATCH', {
      clause,
      reported_clause: output.clause ?? null,
    });
  }
  return output.verdicts.map((verdict, index) => {
    const valid = verdict && typeof verdict === 'object'
      && typeof verdict.file === 'string'
      && Number.isInteger(verdict.line)
      && typeof verdict.severity === 'string'
      && ['CONFIRMED', 'REFUTED'].includes(verdict.verdict)
      && typeof verdict.evidence === 'string'
      && typeof verdict.mechanism === 'string'
      && typeof verdict.trigger === 'string';
    if (!valid) addIssue('VERDICT_INVALID', { clause, verdict_index: index });
    return {
      ...verdict,
      disposition_id: contentId({ clause, ...verdict }),
      verdict_index: index,
      matched_candidate_id: null,
      _valid: valid,
    };
  });
}

export function recoverClauseWorkflow({
  workflowPath,
  transcriptDir,
  sourceRepo = null,
  sourceHead = null,
}) {
  const absoluteWorkflow = path.resolve(workflowPath);
  const absoluteTranscripts = path.resolve(transcriptDir);
  const workflowRaw = readFileSync(absoluteWorkflow);
  const workflow = JSON.parse(workflowRaw.toString('utf8'));
  const issues = [];
  const addIssue = (code, fields = {}) => issues.push({ code, ...fields });

  const expectedClauses = Array.isArray(workflow.args)
    ? workflow.args.filter(
      (value) => typeof value === 'string' && EXACT_CLAUSE_ID.test(value),
    )
    : [];
  if (!Array.isArray(workflow.args) || expectedClauses.length !== workflow.args.length) {
    addIssue('WORKFLOW_ARGS_INVALID');
  }
  const duplicateClauses = expectedClauses.filter(
    (clause, index) => expectedClauses.indexOf(clause) !== index,
  );
  for (const clause of new Set(duplicateClauses)) {
    addIssue('DUPLICATE_EXPECTED_CLAUSE', { clause });
  }

  const progress = Array.isArray(workflow.workflowProgress) ? workflow.workflowProgress : [];
  if (!Array.isArray(workflow.workflowProgress)) addIssue('WORKFLOW_PROGRESS_INVALID');
  if (workflow.status !== 'completed') {
    addIssue('WORKFLOW_NOT_COMPLETED', { reported_status: workflow.status ?? null });
  }
  const taskMap = new Map();
  for (const entry of progress) {
    const normalized = normalizedTaskLabel(entry?.label);
    if (!normalized) {
      if (entry?.type === 'workflow_agent') {
        addIssue('UNRECOGNIZED_TASK', { label: entry.label ?? null });
      }
      continue;
    }
    const key = `${normalized.kind}:${normalized.clause}`;
    if (!expectedClauses.includes(normalized.clause)) {
      addIssue('UNEXPECTED_TASK', { label: entry.label });
    }
    const entries = taskMap.get(key) ?? [];
    entries.push(entry);
    taskMap.set(key, entries);
  }

  const referencedAgentIds = new Set(
    progress.map((entry) => entry?.agentId).filter((value) => typeof value === 'string'),
  );
  const transcriptManifest = [];
  const transcriptCache = new Map();
  const transcriptTaskMap = new Map();
  const agentTranscripts = [];
  if (existsSync(absoluteTranscripts)) {
    for (const name of readdirSync(absoluteTranscripts).filter((name) => name.endsWith('.jsonl')).sort()) {
      const file = path.join(absoluteTranscripts, name);
      if (!statSync(file).isFile()) continue;
      const agentMatch = name.match(/^agent-(.+)\.jsonl$/);
      if (!agentMatch) {
        const raw = readFileSync(file);
        transcriptManifest.push({ file: name, bytes: raw.byteLength, sha256: sha256(raw) });
        continue;
      }
      const agentId = agentMatch[1];
      const transcript = {
        ...transcriptStructuredOutputs(file),
        agentId,
        file: name,
        referenced: referencedAgentIds.has(agentId),
      };
      transcriptCache.set(agentId, transcript);
      agentTranscripts.push(transcript);
      transcriptManifest.push({
        file: name,
        bytes: transcript.bytes,
        sha256: transcript.sha256,
      });
      for (const error of transcript.parseErrors) {
        addIssue('TRANSCRIPT_INVALID_JSON', { agent_id: agentId, ...error });
      }
      if (!transcript.task) {
        addIssue('UNCLASSIFIED_AGENT_TRANSCRIPT', { agent_id: agentId });
        continue;
      }
      if (!expectedClauses.includes(transcript.task.clause)) {
        addIssue('UNEXPECTED_TRANSCRIPT_TASK', {
          agent_id: agentId,
          kind: transcript.task.kind,
          clause: transcript.task.clause,
        });
      }
      const taskKey = `${transcript.task.kind}:${transcript.task.clause}`;
      const attempts = transcriptTaskMap.get(taskKey) ?? [];
      attempts.push(transcript);
      transcriptTaskMap.set(taskKey, attempts);
      if (!transcript.referenced && transcript.outputs.length > 0) {
        addIssue('UNREFERENCED_STRUCTURED_OUTPUT', {
          agent_id: agentId,
          kind: transcript.task.kind,
          clause: transcript.task.clause,
          count: transcript.outputs.length,
        });
      }
    }
  } else {
    addIssue('TRANSCRIPT_DIRECTORY_MISSING', { transcript_dir: absoluteTranscripts });
  }
  const validateEntryTranscript = (entry, kind, clause) => {
    if (typeof entry.agentId !== 'string' || !entry.agentId) {
      addIssue('TASK_AGENT_ID_MISSING', { kind, clause, label: entry.label ?? null });
      return;
    }
    const transcript = transcriptCache.get(entry.agentId);
    if (!transcript) {
      addIssue('TRANSCRIPT_MISSING', { kind, clause, agent_id: entry.agentId });
      return;
    }
    if (transcript.task?.kind !== kind || transcript.task?.clause !== clause) {
      addIssue('TRANSCRIPT_TASK_MISMATCH', {
        kind,
        clause,
        agent_id: entry.agentId,
        transcript_task: transcript.task,
      });
    }
  };

  const clauses = [];
  const allCandidates = [];
  const allDispositions = [];
  for (const clause of expectedClauses) {
    const sweepEntries = taskMap.get(`sweep:${clause}`) ?? [];
    if (sweepEntries.length === 0) addIssue('MISSING_SWEEP_TASK', { clause });
    if (sweepEntries.length > 1) {
      addIssue('DUPLICATE_SWEEP_TASK', { clause, count: sweepEntries.length });
    }
    for (const entry of sweepEntries) {
      if (!TERMINAL_STATES.has(entry.state)) {
        addIssue('SWEEP_NOT_TERMINAL', { clause, state: entry.state ?? null });
      } else if (!SUCCESS_STATES.has(entry.state)) {
        addIssue('SWEEP_FAILED', {
          clause,
          state: entry.state,
          error: entry.error ?? null,
        });
      }
      validateEntryTranscript(entry, 'sweep', clause);
    }
    const sweepAttempts = transcriptTaskMap.get(`sweep:${clause}`) ?? [];
    const rawSweepOutputs = sweepAttempts.flatMap((attempt) => attempt.outputs);
    if (rawSweepOutputs.length !== 1) {
      addIssue('SWEEP_OUTPUT_COUNT', { clause, count: rawSweepOutputs.length });
    }
    const coverages = [];
    const candidates = [];
    rawSweepOutputs.forEach((output, outputIndex) => {
      const recovered = validateSweepOutput(output, clause, outputIndex, addIssue);
      if (recovered.coverage !== null) coverages.push(recovered.coverage);
      candidates.push(...recovered.candidates);
    });
    const candidateIdCounts = new Map();
    const locatorCounts = new Map();
    for (const candidate of candidates) {
      candidateIdCounts.set(candidate.candidate_id, (candidateIdCounts.get(candidate.candidate_id) ?? 0) + 1);
      locatorCounts.set(candidate.locator_id, (locatorCounts.get(candidate.locator_id) ?? 0) + 1);
    }
    for (const [candidateId, count] of candidateIdCounts) {
      if (count > 1) addIssue('DUPLICATE_CANDIDATE', { clause, candidate_id: candidateId, count });
    }
    for (const [locatorId, count] of locatorCounts) {
      if (count > 1) {
        addIssue('AMBIGUOUS_CANDIDATE_LOCATOR', { clause, locator_id: locatorId, count });
      }
    }
    allCandidates.push(...candidates);

    const verifierEntries = taskMap.get(`verify:${clause}`) ?? [];
    const verifierExpected = candidates.length > 0;
    if (verifierExpected && verifierEntries.length === 0) {
      addIssue('MISSING_VERIFIER_TASK', { clause, candidate_count: candidates.length });
    }
    if (!verifierExpected && verifierEntries.length > 0) {
      addIssue('UNEXPECTED_VERIFIER_TASK', { clause, count: verifierEntries.length });
    }
    if (verifierEntries.length > 1) {
      addIssue('DUPLICATE_VERIFIER_TASK', { clause, count: verifierEntries.length });
    }
    for (const entry of verifierEntries) {
      if (!TERMINAL_STATES.has(entry.state)) {
        addIssue('VERIFIER_NOT_TERMINAL', { clause, state: entry.state ?? null });
      } else if (!SUCCESS_STATES.has(entry.state)) {
        addIssue('VERIFIER_FAILED', {
          clause,
          state: entry.state,
          error: entry.error ?? null,
        });
      }
      validateEntryTranscript(entry, 'verify', clause);
    }
    const verifierAttempts = transcriptTaskMap.get(`verify:${clause}`) ?? [];
    const rawVerifierOutputs = verifierAttempts.flatMap((attempt) => attempt.outputs);
    if (verifierExpected && rawVerifierOutputs.length !== 1) {
      addIssue('VERIFIER_OUTPUT_COUNT', { clause, count: rawVerifierOutputs.length });
    }
    if (!verifierExpected && rawVerifierOutputs.length > 0) {
      addIssue('EXTRA_VERIFIER_OUTPUT', { clause, count: rawVerifierOutputs.length });
    }
    const dispositions = rawVerifierOutputs.flatMap(
      (output) => validateVerifierOutput(output, clause, addIssue),
    );
    const candidatesByLocator = new Map();
    for (const candidate of candidates) {
      const values = candidatesByLocator.get(candidate.locator_id) ?? [];
      values.push(candidate);
      candidatesByLocator.set(candidate.locator_id, values);
    }
    const verdictsByCandidate = new Map();
    for (const disposition of dispositions) {
      if (!disposition._valid) continue;
      const locator = contentId({ clause, file: disposition.file, line: disposition.line });
      const matches = candidatesByLocator.get(locator) ?? [];
      if (matches.length !== 1) {
        addIssue(matches.length === 0 ? 'EXTRA_VERDICT' : 'AMBIGUOUS_VERDICT', {
          clause,
          verdict_index: disposition.verdict_index,
          file: disposition.file,
          line: disposition.line,
        });
        continue;
      }
      disposition.matched_candidate_id = matches[0].candidate_id;
      const matched = verdictsByCandidate.get(matches[0].candidate_id) ?? [];
      matched.push(disposition);
      verdictsByCandidate.set(matches[0].candidate_id, matched);
    }
    for (const candidate of candidates) {
      const matches = verdictsByCandidate.get(candidate.candidate_id) ?? [];
      if (matches.length === 0) {
        addIssue('MISSING_VERDICT', { clause, candidate_id: candidate.candidate_id });
      } else if (matches.length > 1) {
        addIssue('DUPLICATE_VERDICT', {
          clause,
          candidate_id: candidate.candidate_id,
          count: matches.length,
        });
      }
    }
    for (const disposition of dispositions) delete disposition._valid;
    allDispositions.push(...dispositions);

    clauses.push({
      clause,
      sweep: {
        tasks: sweepEntries.map(taskSummary),
        transcript_attempts: sweepAttempts.map(transcriptSummary),
        structured_output_count: rawSweepOutputs.length,
        coverage: coverages,
        candidates,
      },
      verifier: {
        expected: verifierExpected,
        tasks: verifierEntries.map(taskSummary),
        transcript_attempts: verifierAttempts.map(transcriptSummary),
        structured_output_count: rawVerifierOutputs.length,
        dispositions,
      },
      issue_codes: [...new Set(
        issues.filter((issue) => issue.clause === clause).map((issue) => issue.code),
      )],
    });
  }

  const referencedTaskKeys = new Set(
    expectedClauses.flatMap((clause) => [`sweep:${clause}`, `verify:${clause}`]),
  );
  for (const key of taskMap.keys()) {
    if (!referencedTaskKeys.has(key)) addIssue('UNEXPECTED_TASK_KEY', { task: key });
  }
  const source = parseSourceBinding(workflow, { sourceRepo, sourceHead }, addIssue);
  const issueCounts = {};
  for (const issue of issues) issueCounts[issue.code] = (issueCounts[issue.code] ?? 0) + 1;
  const workflowDigests = {
    workflow_file_sha256: sha256(workflowRaw),
    workflow_script_sha256: sha256(typeof workflow.script === 'string' ? workflow.script : ''),
    workflow_args_sha256: sha256(canonicalJson(workflow.args ?? null)),
    reported_result_sha256: sha256(canonicalJson(workflow.result ?? null)),
    transcript_manifest_sha256: sha256(canonicalJson(transcriptManifest)),
  };
  const counts = {
    agent_transcripts: agentTranscripts.length,
    referenced_agent_transcripts: agentTranscripts.filter((entry) => entry.referenced).length,
    unreferenced_agent_transcripts: agentTranscripts.filter((entry) => !entry.referenced).length,
    unreferenced_structured_outputs: agentTranscripts
      .filter((entry) => !entry.referenced)
      .reduce((sum, entry) => sum + entry.outputs.length, 0),
    expected_sweeps: expectedClauses.length,
    sweep_tasks_present: clauses.filter((entry) => entry.sweep.tasks.length > 0).length,
    sweep_tasks_missing: clauses.filter((entry) => entry.sweep.tasks.length === 0).length,
    sweep_tasks_terminal: clauses.filter(
      (entry) => entry.sweep.tasks.length === 1
        && TERMINAL_STATES.has(entry.sweep.tasks[0].state),
    ).length,
    sweep_tasks_done: clauses.filter(
      (entry) => entry.sweep.tasks.length === 1 && entry.sweep.tasks[0].state === 'done',
    ).length,
    sweep_tasks_failed: clauses.filter(
      (entry) => entry.sweep.tasks.some((task) => task.state !== 'done'),
    ).length,
    sweep_structured_outputs: clauses.reduce(
      (sum, entry) => sum + entry.sweep.structured_output_count, 0,
    ),
    sweep_output_missing_clauses: clauses.filter(
      (entry) => entry.sweep.structured_output_count === 0,
    ).length,
    sweep_output_duplicate_clauses: clauses.filter(
      (entry) => entry.sweep.structured_output_count > 1,
    ).length,
    recovered_candidates: allCandidates.length,
    unique_candidates: new Set(allCandidates.map((item) => item.candidate_id)).size,
    expected_verifiers: clauses.filter((entry) => entry.verifier.expected).length,
    verifier_tasks_present: clauses.filter((entry) => entry.verifier.tasks.length > 0).length,
    verifier_tasks_missing: clauses.filter(
      (entry) => entry.verifier.expected && entry.verifier.tasks.length === 0,
    ).length,
    verifier_tasks_terminal: clauses.filter(
      (entry) => entry.verifier.tasks.length === 1
        && TERMINAL_STATES.has(entry.verifier.tasks[0].state),
    ).length,
    verifier_tasks_done: clauses.filter(
      (entry) => entry.verifier.tasks.length === 1 && entry.verifier.tasks[0].state === 'done',
    ).length,
    verifier_tasks_failed: clauses.filter(
      (entry) => entry.verifier.tasks.some((task) => task.state !== 'done'),
    ).length,
    verifier_structured_outputs: clauses.reduce(
      (sum, entry) => sum + entry.verifier.structured_output_count, 0,
    ),
    verifier_output_missing_clauses: clauses.filter(
      (entry) => entry.verifier.expected && entry.verifier.structured_output_count === 0,
    ).length,
    verifier_output_duplicate_clauses: clauses.filter(
      (entry) => entry.verifier.structured_output_count > 1,
    ).length,
    recovered_dispositions: allDispositions.length,
    matched_dispositions: allDispositions.filter((item) => item.matched_candidate_id).length,
    confirmed: allDispositions.filter((item) => item.verdict === 'CONFIRMED').length,
    refuted: allDispositions.filter((item) => item.verdict === 'REFUTED').length,
    issues: issues.length,
  };
  const status = issues.length === 0 ? COMPLETE : INDETERMINATE;
  return {
    schema_version: 1,
    status,
    source,
    workflow: {
      path: absoluteWorkflow,
      transcript_dir: absoluteTranscripts,
      run_id: workflow.runId ?? null,
      reported_status: workflow.status ?? null,
      expected_clauses: expectedClauses,
      digests: workflowDigests,
      transcript_manifest: transcriptManifest,
    },
    counts,
    issue_counts: issueCounts,
    issues,
    clauses,
    inventory_digests: {
      candidates_sha256: sha256(canonicalJson(allCandidates)),
      dispositions_sha256: sha256(canonicalJson(allDispositions)),
      recovery_inputs_sha256: sha256(canonicalJson({ source, workflow: workflowDigests })),
    },
  };
}

export function atomicWriteInventory(outputPath, inventory) {
  const absolute = path.resolve(outputPath);
  mkdirSync(path.dirname(absolute), { recursive: true });
  const temporary = path.join(
    path.dirname(absolute),
    `.${path.basename(absolute)}.tmp-${process.pid}-${Date.now()}`,
  );
  let descriptor = null;
  try {
    descriptor = openSync(temporary, 'wx', 0o600);
    writeFileSync(descriptor, `${JSON.stringify(inventory, null, 2)}\n`);
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = null;
    renameSync(temporary, absolute);
    const directory = openSync(path.dirname(absolute), 'r');
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
  } finally {
    if (descriptor !== null) closeSync(descriptor);
    if (existsSync(temporary)) unlinkSync(temporary);
  }
}

function usage() {
  return [
    'Usage: node scripts/masterpiece/recover-clause-workflow.mjs',
    '  --workflow <workflow.json> --transcripts <agent-jsonl-dir>',
    '  [--output <inventory.json>] [--source-repo <repo>] [--source-head <ref>]',
  ].join('\n');
}

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--help' || flag === '-h') return { help: true };
    const key = {
      '--workflow': 'workflowPath',
      '--transcripts': 'transcriptDir',
      '--output': 'outputPath',
      '--source-repo': 'sourceRepo',
      '--source-head': 'sourceHead',
    }[flag];
    if (!key || index + 1 >= argv.length) throw new Error(`Unknown or incomplete option: ${flag}`);
    options[key] = argv[index + 1];
    index += 1;
  }
  if (!options.workflowPath || !options.transcriptDir) {
    throw new Error('--workflow and --transcripts are required');
  }
  return options;
}

function fatalInventory(error, options) {
  return {
    schema_version: 1,
    status: INDETERMINATE,
    source: null,
    workflow: {
      path: options.workflowPath ? path.resolve(options.workflowPath) : null,
      transcript_dir: options.transcriptDir ? path.resolve(options.transcriptDir) : null,
    },
    counts: { issues: 1 },
    issue_counts: { RECOVERY_FATAL: 1 },
    issues: [{ code: 'RECOVERY_FATAL', detail: String(error.message ?? error) }],
    clauses: [],
    inventory_digests: null,
  };
}

function main() {
  let options = {};
  try {
    options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(usage());
      return;
    }
    const inventory = recoverClauseWorkflow(options);
    if (options.outputPath) atomicWriteInventory(options.outputPath, inventory);
    const summary = `${inventory.status}: ${inventory.counts.recovered_candidates ?? 0} candidates, `
      + `${inventory.counts.matched_dispositions ?? 0} matched dispositions, `
      + `${inventory.counts.issues} issues`;
    console.error(summary);
    if (inventory.status !== COMPLETE) process.exitCode = 2;
  } catch (error) {
    const inventory = fatalInventory(error, options);
    if (options.outputPath) atomicWriteInventory(options.outputPath, inventory);
    console.error(`INDETERMINATE: ${inventory.issues[0].detail}`);
    process.exitCode = 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
