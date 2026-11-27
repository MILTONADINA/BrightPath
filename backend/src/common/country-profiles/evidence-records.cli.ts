/**
 * Feature 11 repository evidence runner (FR-001, FR-002, FR-003, FR-007,
 * FR-008, US-11.1, US-11.3, SC-003, SC-004).
 *
 * The spec (API Requirements) says: "No research, journey or device-envelope
 * write endpoint exists: those are repository evidence records validated in
 * CI". This runner is that CI validation. It loads every JSON evidence
 * envelope under `docs/product/country-evidence/`, dispatches each by `kind`
 * to the existing pure validator, prints every failing rule id, and exits
 * non-zero when any record is invalid.
 *
 * Envelope (`bp.country-evidence.v1`, documented in the directory README):
 *   { schema, kind, id, evidential, status, non_evidential_notice?,
 *     claim_scope? (RESEARCH_RECORD only), record }
 *
 * - `evidential: true` records MUST pass their validator with zero refusals.
 *   A target-profile proposal's `research_refs` must also resolve to an
 *   evidential, valid RESEARCH_RECORD envelope in this directory whose bytes
 *   match the cited sha256.
 * - `evidential: false` records (templates/examples) are never citable as
 *   evidence. Their validator refusals are printed as INFO only, but some
 *   rules stay fatal for every record: an ENABLED label, personal-data-shaped
 *   values, identifying participant fields, and a malformed envelope.
 *
 * NON-ACTIVATING: nothing here admits, enables or activates a profile; the
 * signed release profile (ADR-007) is the only admission authority.
 *
 * Usage: node dist/.../evidence-records.cli.js [--dir <evidence dir>]
 * Exit codes: 0 all records valid, 1 at least one failing rule, 2 usage error.
 */
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { asRecord, isNonEmptyString } from './evidence-shape.helper';
import { validateDeviceEnvelope } from './device-envelope.validator';
import { validateJourneyStudy } from './journey-study.validator';
import {
  isAdmissibleForRuntimeRelease,
  isContentAddressedEvidenceRef,
  isCountryProfileCatalogueStatus,
  validateTargetProfileProposal,
} from './profile-proposal.validator';
import { validateResearchRecord } from './research-record.validator';
import {
  validateProfileRecoveryExercise,
  type ProfileRecoveryExercise,
} from '../release-recovery/recovery-exercise.validator';

export const EVIDENCE_ENVELOPE_SCHEMA = 'bp.country-evidence.v1' as const;
export const EVIDENCE_DIR_RELATIVE = 'docs/product/country-evidence' as const;

export const EVIDENCE_RECORD_KINDS = [
  'RESEARCH_RECORD',
  'JOURNEY_STUDY',
  'DEVICE_ENVELOPE',
  'TARGET_PROFILE_PROPOSAL',
  // FR-007 / BP-RELEASE-AC-010: a compromise or game-day exercise is
  // repository evidence, never a tenant row (Key Entities).
  'PROFILE_RECOVERY_EXERCISE',
] as const;
export type EvidenceRecordKind = (typeof EVIDENCE_RECORD_KINDS)[number];

/** Bounds: a repository evidence file is a small reviewed document. */
export const MAX_EVIDENCE_FILES = 500;
export const MAX_EVIDENCE_FILE_BYTES = 256 * 1024;

/** Refusals that stay fatal even for a non-evidential example. */
const ALWAYS_FATAL_REFUSALS: ReadonlySet<string> = new Set([
  'PROPOSAL_LABELLED_ENABLED',
  'IDENTIFYING_FIELD_PRESENT',
  'EMAIL_SHAPED_VALUE',
  'PHONE_SHAPED_VALUE',
  'NAME_SHAPED_VALUE',
  'PARTICIPANT_NOT_PSEUDONYMOUS',
]);

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Same accept set as /[^\s@]+@[^\s@]+\.[^\s@]+/ in linear time; see
// journey-study.validator.ts (SEC-F21 sibling, CWE-1333).
export const EMAIL_SHAPE = /[^\s@]@[^\s@][^\s@.]*\.[^\s@]/;
/** Nine or more digits, as in journey-study.validator (ISO dates excluded). */
const PHONE_SHAPE = /(?:\+|\b)\d(?:[\s.\-()]*\d){8,}/;

export interface EvidenceFile {
  /** Path relative to the repository root, POSIX separators. */
  readonly relPath: string;
  readonly bytes: Buffer;
}

export interface EvidenceFinding {
  readonly relPath: string;
  readonly rule: string;
}

export interface EvidenceRunResult {
  readonly checked: number;
  readonly failures: readonly EvidenceFinding[];
  readonly infos: readonly EvidenceFinding[];
}

interface ParsedEnvelope {
  readonly file: EvidenceFile;
  readonly envelope: Readonly<Record<string, unknown>> | null;
}

export function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function isKind(value: unknown): value is EvidenceRecordKind {
  return (
    typeof value === 'string' &&
    (EVIDENCE_RECORD_KINDS as readonly string[]).includes(value)
  );
}

/** Every string in `value` (keys excluded), depth-bounded. */
function collectStrings(value: unknown, out: string[], depth = 0): void {
  if (depth > 16) return;
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1);
  } else if (value !== null && typeof value === 'object') {
    for (const item of Object.values(value))
      collectStrings(item, out, depth + 1);
  }
}

/** Personal-data-shaped strings are refused in any repository record. */
function scanPersonalData(
  envelope: Readonly<Record<string, unknown>>,
): string[] {
  const strings: string[] = [];
  collectStrings(envelope, strings);
  const rules = new Set<string>();
  for (const value of strings) {
    if (isContentAddressedEvidenceRef(value)) continue;
    if (EMAIL_SHAPE.test(value)) rules.add('ENVELOPE.EMAIL_SHAPED_VALUE');
    if (PHONE_SHAPE.test(value)) rules.add('ENVELOPE.PHONE_SHAPED_VALUE');
  }
  return [...rules];
}

function checkEnvelopeShape(
  envelope: Readonly<Record<string, unknown>>,
): string[] {
  const rules: string[] = [];
  if (envelope.schema !== EVIDENCE_ENVELOPE_SCHEMA)
    rules.push('ENVELOPE.SCHEMA_UNKNOWN');
  if (!isKind(envelope.kind)) rules.push('ENVELOPE.KIND_UNKNOWN');
  if (typeof envelope.id !== 'string' || !ID_PATTERN.test(envelope.id)) {
    rules.push('ENVELOPE.ID_INVALID');
  }
  if (typeof envelope.evidential !== 'boolean')
    rules.push('ENVELOPE.EVIDENTIAL_NOT_BOOLEAN');
  if (envelope.status === 'ENABLED') {
    // ENABLED belongs only to the signed release profile (ADR-007).
    rules.push('ENVELOPE.ENABLED_LABEL_REFUSED');
  } else if (!isCountryProfileCatalogueStatus(envelope.status)) {
    rules.push('ENVELOPE.STATUS_INVALID');
  }
  if (envelope.evidential === false) {
    if (envelope.status !== 'PROPOSAL')
      rules.push('ENVELOPE.NON_EVIDENTIAL_STATUS_NOT_PROPOSAL');
    if (!isNonEmptyString(envelope.non_evidential_notice)) {
      rules.push('ENVELOPE.NON_EVIDENTIAL_NOTICE_MISSING');
    }
  }
  if (asRecord(envelope.record) === null)
    rules.push('ENVELOPE.RECORD_NOT_AN_OBJECT');
  return rules;
}

/** Runs the kind's validator; returns its refusal ids (empty when valid). */
export function validatorRefusals(
  kind: EvidenceRecordKind,
  envelope: Readonly<Record<string, unknown>>,
): readonly string[] {
  switch (kind) {
    case 'RESEARCH_RECORD':
      return validateResearchRecord(envelope.record, envelope.claim_scope)
        .reasons;
    case 'JOURNEY_STUDY':
      return validateJourneyStudy(envelope.record).reasons;
    case 'DEVICE_ENVELOPE':
      return validateDeviceEnvelope(envelope.record).reasons;
    case 'TARGET_PROFILE_PROPOSAL':
      return validateTargetProfileProposal(envelope.record).reasons;
    case 'PROFILE_RECOVERY_EXERCISE':
      // The validator is defensive about shape; an odd record is EXERCISE_MALFORMED.
      return validateProfileRecoveryExercise(
        envelope.record as unknown as ProfileRecoveryExercise,
      ).errors;
  }
}

function resolveResearchRef(
  ref: string,
  byPath: ReadonlyMap<string, ParsedEnvelope>,
): string | null {
  const at = ref.lastIndexOf('@sha256:');
  const refPath = path.posix.normalize(ref.slice(0, at));
  const digest = ref.slice(at + '@sha256:'.length);
  if (!refPath.startsWith(`${EVIDENCE_DIR_RELATIVE}/`))
    return 'REF_OUTSIDE_EVIDENCE_DIR';
  const target = byPath.get(refPath);
  if (!target) return 'REF_TARGET_MISSING';
  if (sha256Hex(target.file.bytes) !== digest) return 'REF_DIGEST_MISMATCH';
  const envelope = target.envelope;
  if (!envelope || envelope.kind !== 'RESEARCH_RECORD')
    return 'REF_TARGET_NOT_RESEARCH';
  if (envelope.evidential !== true) return 'REF_TARGET_NOT_EVIDENTIAL';
  if (
    checkEnvelopeShape(envelope).length > 0 ||
    validatorRefusals('RESEARCH_RECORD', envelope).length > 0
  ) {
    return 'REF_TARGET_INVALID';
  }
  return null;
}

function checkOne(
  parsed: ParsedEnvelope,
  byPath: ReadonlyMap<string, ParsedEnvelope>,
  failures: EvidenceFinding[],
  infos: EvidenceFinding[],
): void {
  const relPath = parsed.file.relPath;
  const fail = (rule: string) => failures.push({ relPath, rule });
  const envelope = parsed.envelope;
  if (!envelope) {
    fail('ENVELOPE.NOT_JSON_OBJECT');
    return;
  }
  const shapeRules = checkEnvelopeShape(envelope);
  shapeRules.forEach(fail);
  scanPersonalData(envelope).forEach(fail);
  if (!isKind(envelope.kind) || asRecord(envelope.record) === null) return;

  const kind = envelope.kind;
  const refusals = validatorRefusals(kind, envelope);
  const evidential = envelope.evidential === true;
  for (const refusal of refusals) {
    const rule = `${kind}.${refusal}`;
    if (evidential || ALWAYS_FATAL_REFUSALS.has(refusal)) fail(rule);
    else infos.push({ relPath, rule });
  }
  if (kind === 'TARGET_PROFILE_PROPOSAL') {
    // FR-008: a proposal never satisfies runtime release admission. This is
    // asserted, not configurable: a change that made it admissible fails CI.
    if (isAdmissibleForRuntimeRelease(envelope.record).admissible !== false) {
      fail(`${kind}.PROPOSAL_ADMITTED`);
    }
    const refs = asRecord(envelope.record)?.research_refs;
    if (evidential && Array.isArray(refs)) {
      for (const ref of refs) {
        if (!isContentAddressedEvidenceRef(ref)) continue;
        const refRule = resolveResearchRef(ref, byPath);
        if (refRule) fail(`${kind}.${refRule}`);
      }
    }
  }
}

function parseFile(file: EvidenceFile): ParsedEnvelope {
  try {
    return {
      file,
      envelope: asRecord(JSON.parse(file.bytes.toString('utf8'))),
    };
  } catch {
    return { file, envelope: null };
  }
}

/** Pure check over already-loaded files; deterministic order. */
export function checkEvidenceFiles(
  files: readonly EvidenceFile[],
): EvidenceRunResult {
  const failures: EvidenceFinding[] = [];
  const infos: EvidenceFinding[] = [];
  const sorted = [...files].sort((a, b) => a.relPath.localeCompare(b.relPath));
  const parsed = sorted.map(parseFile);
  const byPath = new Map(parsed.map((p) => [p.file.relPath, p]));
  const seenIds = new Map<string, string>();
  for (const entry of parsed) {
    checkOne(entry, byPath, failures, infos);
    const id = entry.envelope?.id;
    if (typeof id === 'string') {
      if (seenIds.has(id)) {
        failures.push({
          relPath: entry.file.relPath,
          rule: 'ENVELOPE.ID_DUPLICATE',
        });
      } else {
        seenIds.set(id, entry.file.relPath);
      }
    }
  }
  return Object.freeze({
    checked: parsed.length,
    failures: Object.freeze(failures),
    infos: Object.freeze(infos),
  });
}

export interface EvidenceLoadResult {
  readonly files: readonly EvidenceFile[];
  readonly failures: readonly EvidenceFinding[];
}

/**
 * Loads every `*.json` under `evidenceDir` (recursive). Symbolic links are
 * refused (never followed), oversized files and file-count overflow fail.
 */
export function loadEvidenceFiles(
  repoRoot: string,
  evidenceDir: string,
): EvidenceLoadResult {
  const files: EvidenceFile[] = [];
  const failures: EvidenceFinding[] = [];
  const toRel = (abs: string) =>
    path.relative(repoRoot, abs).split(path.sep).join('/');
  const walk = (dir: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        failures.push({
          relPath: toRel(abs),
          rule: 'ENVELOPE.SYMLINK_REFUSED',
        });
      } else if (entry.isDirectory()) {
        walk(abs);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        if (files.length >= MAX_EVIDENCE_FILES) {
          failures.push({
            relPath: toRel(abs),
            rule: 'ENVELOPE.TOO_MANY_FILES',
          });
          return;
        }
        if (fs.statSync(abs).size > MAX_EVIDENCE_FILE_BYTES) {
          failures.push({
            relPath: toRel(abs),
            rule: 'ENVELOPE.FILE_TOO_LARGE',
          });
          continue;
        }
        files.push({ relPath: toRel(abs), bytes: fs.readFileSync(abs) });
      }
    }
  };
  walk(evidenceDir);
  return { files, failures };
}

/** Walks up from `start` to the directory that contains the evidence dir. */
export function findRepoRoot(start: string): string | null {
  let current = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(current, EVIDENCE_DIR_RELATIVE)))
      return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

export interface CliIo {
  readonly cwd: string;
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

export function runEvidenceRecordsCli(
  argv: readonly string[],
  io: CliIo,
): number {
  let dirArg: string | null = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dir' && isNonEmptyString(argv[i + 1])) {
      dirArg = argv[i + 1];
      i += 1;
    } else {
      io.err(`usage: evidence-records.cli [--dir <${EVIDENCE_DIR_RELATIVE}>]`);
      return 2;
    }
  }
  let repoRoot: string | null;
  let evidenceDir: string;
  if (dirArg) {
    evidenceDir = path.resolve(io.cwd, dirArg);
    repoRoot = path.resolve(
      evidenceDir,
      ...EVIDENCE_DIR_RELATIVE.split('/').map(() => '..'),
    );
  } else {
    repoRoot = findRepoRoot(io.cwd);
    evidenceDir = repoRoot ? path.join(repoRoot, EVIDENCE_DIR_RELATIVE) : '';
  }
  if (
    !repoRoot ||
    !fs.existsSync(evidenceDir) ||
    !fs.statSync(evidenceDir).isDirectory()
  ) {
    io.err(`FAIL ${EVIDENCE_DIR_RELATIVE} EVIDENCE_DIR_MISSING`);
    return 1;
  }
  const loaded = loadEvidenceFiles(repoRoot, evidenceDir);
  const result = checkEvidenceFiles(loaded.files);
  const failures = [...loaded.failures, ...result.failures];
  for (const info of result.infos)
    io.out(`INFO ${info.relPath} ${info.rule} (non-evidential)`);
  for (const failure of failures)
    io.err(`FAIL ${failure.relPath} ${failure.rule}`);
  io.out(
    `country-evidence: ${result.checked} record(s), ${failures.length} failing rule(s)`,
  );
  return failures.length === 0 ? 0 : 1;
}

/* istanbul ignore next -- process entry point; logic is in runEvidenceRecordsCli */
if (require.main === module) {
  process.exitCode = runEvidenceRecordsCli(process.argv.slice(2), {
    cwd: process.cwd(),
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
  });
}
