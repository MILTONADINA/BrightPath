/**
 * Feature 41 FR-001, FR-002 (BP-UX-JOURNEY-PACKAGE-001) and FR-003
 * (BP-PROFILE-AC-MATRIX-001): repository check over journey-package and
 * profile criterion-matrix records.
 *
 * Loads the records named by each directory's `index.json`, runs the pure
 * backend policies (`backend/src/common/ux-journeys/journey-package.policy.ts`
 * and `profile-matrix.policy.ts`) and returns one finding per missing, stale or
 * blanket-N/A cell and per self-approved, wireframe-only or incomplete
 * package. The policies are the single source of the rules; this module only
 * loads records, computes evidence digests and names findings.
 *
 * Not a registered gate (no gate without a clause): run it by hand or from a
 * future clause-cited gate. See README.md in this directory.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  evaluateJourneyPackage,
  JourneyPackage,
  NON_PACKAGE_EVIDENCE_KINDS,
  SELF_APPROVAL_ROLES,
} from '../../backend/src/common/ux-journeys/journey-package.policy';
import {
  evaluateProfileMatrix,
  ProfileCriterionMatrix,
} from '../../backend/src/common/ux-journeys/profile-matrix.policy';

export const JOURNEY_PACKAGE_INDEX_SCHEMA =
  'brightpath.ux.journey-package-index.v1';
export const PROFILE_MATRIX_INDEX_SCHEMA =
  'brightpath.ux.profile-matrix-index.v1';
export const DEFAULT_PACKAGES_DIR = 'docs/ux/journey-packages';
export const DEFAULT_MATRICES_DIR = 'docs/ux/profile-matrices';
/** Evidence refs with this prefix are repository files whose digest is checked. */
export const REPO_EVIDENCE_PREFIX = 'repo:';

export type FindingKind =
  // record loading
  | 'invalid_index'
  | 'invalid_record'
  | 'missing_record_file'
  | 'unindexed_record'
  | 'duplicate_subject'
  | 'required_package_absent'
  | 'required_matrix_absent'
  // journey package (FR-001 / FR-002)
  | 'package_incomplete'
  | 'self_approved'
  | 'wireframe_only'
  // profile matrix (FR-003)
  | 'missing_cell'
  | 'duplicate_cell'
  | 'blanket_na'
  | 'missing_evidence'
  | 'stale_cell'
  | 'missing_scenario_evidence'
  | 'missing_evidence_file';

export interface Finding {
  kind: FindingKind;
  /** Record file relative to the repository root. */
  file: string;
  /** journeyId or profileId, when known. */
  subject?: string;
  /** The exact missing element, cell or scenario. */
  ref?: string;
}

export interface CheckOptions {
  root: string;
  packagesDir?: string;
  matricesDir?: string;
  requiredJourneys?: string[];
  requiredProfiles?: string[];
}

export interface CheckResult {
  packagesChecked: number;
  matricesChecked: number;
  findings: Finding[];
}

interface LoadedRecord {
  file: string;
  value: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function rel(root: string, abs: string): string {
  return path.relative(root, abs).split(path.sep).join('/');
}

/** Resolve an index entry, refusing anything that escapes its directory. */
function resolveEntry(dirAbs: string, entry: string): string | null {
  if (!isString(entry) || path.isAbsolute(entry)) return null;
  const abs = path.resolve(dirAbs, entry);
  const inside = path.relative(dirAbs, abs);
  if (inside.startsWith('..') || path.isAbsolute(inside)) return null;
  return abs;
}

function loadIndexed(
  root: string,
  dir: string,
  schema: string,
  listKey: 'packages' | 'matrices',
  findings: Finding[],
): LoadedRecord[] {
  const dirAbs = path.resolve(root, dir);
  const indexAbs = path.join(dirAbs, 'index.json');
  const indexRel = rel(root, indexAbs);
  if (!existsSync(indexAbs)) {
    findings.push({ kind: 'invalid_index', file: indexRel, ref: 'absent' });
    return [];
  }
  let index: unknown;
  try {
    index = JSON.parse(readFileSync(indexAbs, 'utf8'));
  } catch {
    findings.push({ kind: 'invalid_index', file: indexRel, ref: 'json' });
    return [];
  }
  if (
    !isObject(index) ||
    index.schema !== schema ||
    !Array.isArray(index[listKey])
  ) {
    findings.push({ kind: 'invalid_index', file: indexRel, ref: 'shape' });
    return [];
  }

  const records: LoadedRecord[] = [];
  const indexed = new Set<string>();
  for (const entry of index[listKey] as unknown[]) {
    const abs = resolveEntry(dirAbs, entry as string);
    if (!abs) {
      findings.push({
        kind: 'invalid_index',
        file: indexRel,
        ref: String(entry),
      });
      continue;
    }
    indexed.add(abs);
    const file = rel(root, abs);
    if (!existsSync(abs) || !statSync(abs).isFile()) {
      findings.push({ kind: 'missing_record_file', file });
      continue;
    }
    try {
      records.push({ file, value: JSON.parse(readFileSync(abs, 'utf8')) });
    } catch {
      findings.push({ kind: 'invalid_record', file, ref: 'json' });
    }
  }

  // A record nobody indexed would be silently skipped: name it instead.
  for (const name of readdirSync(dirAbs)) {
    const abs = path.join(dirAbs, name);
    if (
      name.endsWith('.json') &&
      name !== 'index.json' &&
      !indexed.has(abs)
    ) {
      findings.push({ kind: 'unindexed_record', file: rel(root, abs) });
    }
  }
  return records;
}

function asJourneyPackage(value: unknown): JourneyPackage | null {
  if (!isObject(value)) return null;
  if (!isString(value.journeyId) || !isString(value.authorId)) return null;
  for (const key of ['wireframes', 'criteria', 'approvals']) {
    if (value[key] !== undefined && !Array.isArray(value[key])) return null;
  }
  return value as unknown as JourneyPackage;
}

function asMatrix(value: unknown): ProfileCriterionMatrix | null {
  if (!isObject(value)) return null;
  if (!isString(value.profileId)) return null;
  if (
    !Array.isArray(value.journeyCriteria) ||
    !Array.isArray(value.cells) ||
    !Array.isArray(value.scenarios)
  ) {
    return null;
  }
  return value as unknown as ProfileCriterionMatrix;
}

/** FR-002: an approval by the author, UX or engineering is self-approval. */
export function selfApprovals(pkg: JourneyPackage): string[] {
  return (pkg.approvals ?? [])
    .filter(
      (a) =>
        a.approverId === pkg.authorId || SELF_APPROVAL_ROLES.includes(a.role),
    )
    .map((a) => `${a.role}:${a.approverId}`);
}

/** FR-002: a package whose only wireframes are generated or prototypes. */
export function isWireframeOnly(pkg: JourneyPackage): boolean {
  const frames = pkg.wireframes ?? [];
  return (
    frames.length > 0 &&
    frames.every(
      (w) => !w.evidence || NON_PACKAGE_EVIDENCE_KINDS.includes(w.evidence.kind),
    )
  );
}

export function checkJourneyPackage(
  file: string,
  pkg: JourneyPackage,
): Finding[] {
  const subject = pkg.journeyId;
  const findings: Finding[] = [];
  for (const approval of selfApprovals(pkg)) {
    findings.push({ kind: 'self_approved', file, subject, ref: approval });
  }
  if (isWireframeOnly(pkg)) {
    findings.push({ kind: 'wireframe_only', file, subject });
  }
  for (const missing of evaluateJourneyPackage(pkg).missing) {
    findings.push({ kind: 'package_incomplete', file, subject, ref: missing });
  }
  return findings;
}

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/**
 * Current digests are computed here from `repo:` evidence files, never taken
 * from the record itself (a record cannot vouch for its own freshness).
 */
export function computeCurrentDigests(
  root: string,
  file: string,
  matrix: ProfileCriterionMatrix,
): { digests: Record<string, string>; findings: Finding[] } {
  const digests: Record<string, string> = {};
  const findings: Finding[] = [];
  for (const cell of matrix.cells) {
    const ref = cell.evidenceRef;
    if (!isString(ref) || !ref.startsWith(REPO_EVIDENCE_PREFIX)) continue;
    const target = resolveEntry(
      path.resolve(root),
      ref.slice(REPO_EVIDENCE_PREFIX.length),
    );
    if (!target || !existsSync(target) || !statSync(target).isFile()) {
      findings.push({
        kind: 'missing_evidence_file',
        file,
        subject: matrix.profileId,
        ref: `${cell.criterionId}:${ref}`,
      });
      continue;
    }
    digests[cell.criterionId] = sha256File(target);
  }
  return { digests, findings };
}

export function checkProfileMatrix(
  root: string,
  file: string,
  matrix: ProfileCriterionMatrix,
): Finding[] {
  const computed = computeCurrentDigests(root, file, matrix);
  const verdict = evaluateProfileMatrix({
    ...matrix,
    currentDigests: computed.digests,
  });
  return [
    ...computed.findings,
    ...verdict.failures.map((f) => ({
      kind: f.kind as FindingKind,
      file,
      subject: matrix.profileId,
      ref: f.ref,
    })),
  ];
}

export function runJourneyPackageCheck(options: CheckOptions): CheckResult {
  const root = path.resolve(options.root);
  const findings: Finding[] = [];

  const packageRecords = loadIndexed(
    root,
    options.packagesDir ?? DEFAULT_PACKAGES_DIR,
    JOURNEY_PACKAGE_INDEX_SCHEMA,
    'packages',
    findings,
  );
  const journeys = new Set<string>();
  let packagesChecked = 0;
  for (const record of packageRecords) {
    const pkg = asJourneyPackage(record.value);
    if (!pkg) {
      findings.push({ kind: 'invalid_record', file: record.file, ref: 'shape' });
      continue;
    }
    if (journeys.has(pkg.journeyId)) {
      findings.push({
        kind: 'duplicate_subject',
        file: record.file,
        subject: pkg.journeyId,
      });
    }
    journeys.add(pkg.journeyId);
    packagesChecked += 1;
    findings.push(...checkJourneyPackage(record.file, pkg));
  }

  const matrixRecords = loadIndexed(
    root,
    options.matricesDir ?? DEFAULT_MATRICES_DIR,
    PROFILE_MATRIX_INDEX_SCHEMA,
    'matrices',
    findings,
  );
  const profiles = new Set<string>();
  let matricesChecked = 0;
  for (const record of matrixRecords) {
    const matrix = asMatrix(record.value);
    if (!matrix) {
      findings.push({ kind: 'invalid_record', file: record.file, ref: 'shape' });
      continue;
    }
    if (profiles.has(matrix.profileId)) {
      findings.push({
        kind: 'duplicate_subject',
        file: record.file,
        subject: matrix.profileId,
      });
    }
    profiles.add(matrix.profileId);
    matricesChecked += 1;
    findings.push(...checkProfileMatrix(root, record.file, matrix));
  }

  for (const id of options.requiredJourneys ?? []) {
    if (!journeys.has(id)) {
      findings.push({
        kind: 'required_package_absent',
        file: options.packagesDir ?? DEFAULT_PACKAGES_DIR,
        subject: id,
      });
    }
  }
  for (const id of options.requiredProfiles ?? []) {
    if (!profiles.has(id)) {
      findings.push({
        kind: 'required_matrix_absent',
        file: options.matricesDir ?? DEFAULT_MATRICES_DIR,
        subject: id,
      });
    }
  }

  return { packagesChecked, matricesChecked, findings };
}

export function formatFinding(f: Finding): string {
  return [
    'FAIL',
    f.kind,
    f.subject ? `subject=${f.subject}` : null,
    f.ref ? `ref=${f.ref}` : null,
    `file=${f.file}`,
  ]
    .filter(Boolean)
    .join(' ');
}
