/**
 * BPA-DEPARTMENT-ACCEPTANCE D2 - department acceptance evidence validator.
 *
 * Pure, deterministic verdict function: before any specialist department
 * outcome can be admitted to a release profile, its atomic row must carry an
 * explicit applicability decision for every global criterion and independent
 * success-path plus adverse-case evidence. A blanket production denial is never
 * accepted as proof that a valid success path works.
 *
 * Deliberately has NO I/O: no Prisma, no Nest module, no clock, no network.
 * Incomplete evidence is never an exception - it is returned as a verdict with
 * closed reason codes. Malformed input throws a DomainException with
 * ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT naming the
 * offending row key, and no partial output is produced.
 *
 * Normative clause: INV-VERIFY-091 (docs/architecture/specs/
 * PLATFORM_INVARIANTS_SPEC.md) owns the required adverse-category list and the
 * verdict rule. Spec: features/feature-12-department-acceptance.md
 * (FR-001..FR-006, BP-BLUEPRINT-0171-001 / BP-BLUEPRINT-0171-AC-001).
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

// --------------------------------------------------------------- vocabulary

/**
 * The adverse-case categories every department atomic row must evidence
 * (FR-003, BLUEPRINT.md 5.3). Only offline restart or conflict is conditional
 * ("where enabled"): it alone may be decided NOT_APPLICABLE, with a receipt
 * citing the row's online-only target profile.
 *
 * Owned by INV-VERIFY-091. Weakening this list requires editing that clause.
 */
export const DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES = Object.freeze([
  'wrong_tenant',
  'sibling_school',
  'wrong_resource_or_relationship',
  'role_title_confusion',
  'stale_or_revoked_authority',
  'duplicate_or_concurrent_transition',
  'offline_restart_or_conflict',
  'sensitive_field_disclosure',
  'file_provider_or_money_failure',
  'correction_or_appeal',
  'retention_or_deletion',
  'manual_recovery',
] as const);
export type DepartmentAdverseCategory =
  (typeof DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES)[number];

/** Plain-language labels used in every report line (spec UX copy). */
export const DEPARTMENT_ADVERSE_CATEGORY_LABELS: Readonly<
  Record<DepartmentAdverseCategory, string>
> = Object.freeze({
  wrong_tenant: 'wrong tenant',
  sibling_school: 'sibling school',
  wrong_resource_or_relationship: 'wrong resource or relationship',
  role_title_confusion: 'role-title confusion',
  stale_or_revoked_authority: 'stale or revoked authority',
  duplicate_or_concurrent_transition: 'duplicate or concurrent transition',
  offline_restart_or_conflict: 'offline restart or conflict',
  sensitive_field_disclosure: 'sensitive-field disclosure',
  file_provider_or_money_failure: 'file, provider or money failure',
  correction_or_appeal: 'correction or appeal',
  retention_or_deletion: 'retention or deletion',
  manual_recovery: 'rehearsed manual recovery',
});

/** The success-path evidence slot; never satisfiable by an adverse item. */
export const DEPARTMENT_SUCCESS_PATH_CATEGORY = 'success_path' as const;

/** Global criteria columns of PRODUCT_REQUIREMENT_REGISTER.csv. */
export const DEPARTMENT_GLOBAL_CRITERION_PATTERN = /^BP_GLOBAL_AC_\d{3}$/;

export const DEPARTMENT_ACCEPTANCE_VERDICTS = Object.freeze([
  'EVIDENCED',
  'APPLICABILITY_PENDING',
  'REJECTED',
] as const);
export type DepartmentAcceptanceVerdictValue =
  (typeof DEPARTMENT_ACCEPTANCE_VERDICTS)[number];

/** Closed reason-code enum, in report order. */
export const DEPARTMENT_ACCEPTANCE_REASON_CODES = Object.freeze([
  'MISSING_APPLICABILITY',
  'NOT_APPLICABLE_WITHOUT_RECEIPT',
  'DENIAL_ONLY_EVIDENCE',
  'MISSING_SUCCESS_PATH',
  'MISSING_ADVERSE_CATEGORY',
  'STALE_EVIDENCE',
  'NOT_INDEPENDENT',
] as const);
export type DepartmentAcceptanceReasonCode =
  (typeof DEPARTMENT_ACCEPTANCE_REASON_CODES)[number];

/** Reason codes that make a row REJECTED rather than merely pending. */
const REJECTING_REASONS: ReadonlySet<DepartmentAcceptanceReasonCode> = new Set([
  'NOT_APPLICABLE_WITHOUT_RECEIPT',
  'DENIAL_ONLY_EVIDENCE',
]);

export type ApplicabilityDecision = 'APPLIES' | 'NOT_APPLICABLE' | 'PENDING';

// ------------------------------------------------------------------- inputs

/** A future specialist outcome, keyed by exact requirement + operation id. */
export interface DepartmentAtomicRow {
  readonly requirement_id: string;
  readonly catalogue_operation_id: string;
  readonly acceptance_ids: readonly string[];
  /** Commit/receipt identities of the D3/D4 change; never free text. */
  readonly implementation_authors: readonly string[];
  /** Release profile the row is proposed for, or null when not proposed. */
  readonly target_profile: string | null;
}

/**
 * One applicability decision. `criterion` is a register column
 * (BP_GLOBAL_AC_NNN) or an adverse category. `receipt_ref` MUST be present
 * (null when absent); a NOT_APPLICABLE decision needs a non-empty receipt.
 */
export interface ApplicabilityRow {
  readonly requirement_id: string;
  readonly criterion: string;
  readonly decision: ApplicabilityDecision;
  readonly receipt_ref: string | null;
}

export interface EvidenceItem {
  readonly category: DepartmentAdverseCategory | 'success_path';
  readonly success_or_adverse: 'SUCCESS_PATH' | 'ADVERSE';
  /** What the test asserts: the request is allowed, or it is denied. */
  readonly asserted_outcome: 'ALLOWED' | 'DENIED';
  /** e.g. `JEST-CASE backend/src/x.spec.ts::title`. */
  readonly test_anchor: string;
  /** Digest recorded when the evidence was reviewed. */
  readonly reviewed_digest: string;
  /** Digest of the test now; null when the test no longer exists. */
  readonly current_digest: string | null;
  readonly author: string;
  /** REVOKED when the author's reviewer authority was withdrawn. */
  readonly author_authority: 'ACTIVE' | 'REVOKED';
  /** Every operation id and AC the test names (shared tests name each). */
  readonly catalogue_operation_ids: readonly string[];
  readonly acceptance_ids: readonly string[];
}

// ------------------------------------------------------------------ outputs

export interface DepartmentAcceptanceReason {
  readonly code: DepartmentAcceptanceReasonCode;
  /** Category label, criterion id or test anchor the reason is about. */
  readonly subject: string;
}

export interface AcceptanceVerdict {
  readonly requirement_id: string;
  readonly catalogue_operation_id: string;
  readonly target_profile: string | null;
  readonly verdict: DepartmentAcceptanceVerdictValue;
  readonly reasons: readonly DepartmentAcceptanceReason[];
}

// --------------------------------------------------------------- validation

const WILDCARD = /[*?%]/;
const REQUIREMENT_ID = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3}$/;
const OPERATION_ID =
  /^(?:backend:(?:GET|POST|PUT|PATCH|DELETE) \/\S+|edge:[a-z0-9][a-z0-9-]*|job:\S+)$/;
const ADVERSE_SET: ReadonlySet<string> = new Set(
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
);

function malformed(rowKey: string, problem: string): never {
  throw new DomainException(
    ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
    `Malformed department acceptance input at ${rowKey}: ${problem}`,
    { row_key: rowKey, problem },
  );
}

const rowKeyOf = (requirementId: string, operationId: string): string =>
  `${requirementId}|${operationId}`;

function assertExactRequirementId(id: unknown, key: string): void {
  if (typeof id !== 'string' || WILDCARD.test(id) || !REQUIREMENT_ID.test(id)) {
    malformed(key, 'requirement id is a wildcard, family-level or invalid');
  }
}

function assertExactOperationId(id: unknown, key: string): void {
  if (typeof id !== 'string' || WILDCARD.test(id) || !OPERATION_ID.test(id)) {
    malformed(
      key,
      'catalogue_operation_id is a wildcard, family-level or invalid',
    );
  }
}

function validateRows(rows: readonly DepartmentAtomicRow[]): void {
  const seen = new Set<string>();
  for (const row of rows) {
    const key = rowKeyOf(
      String(row.requirement_id),
      String(row.catalogue_operation_id),
    );
    assertExactRequirementId(row.requirement_id, key);
    assertExactOperationId(row.catalogue_operation_id, key);
    if (seen.has(key)) malformed(key, 'duplicate row key');
    seen.add(key);
    if (!Array.isArray(row.acceptance_ids) || row.acceptance_ids.length === 0) {
      malformed(key, 'acceptance_ids is missing');
    }
    if (
      !Array.isArray(row.implementation_authors) ||
      row.implementation_authors.length === 0 ||
      row.implementation_authors.some((a) => typeof a !== 'string' || a === '')
    ) {
      malformed(key, 'implementation_authors is missing');
    }
    if (row.target_profile !== null && typeof row.target_profile !== 'string') {
      malformed(key, 'target_profile must be a string or null');
    }
  }
}

function validateRegister(register: readonly ApplicabilityRow[]): void {
  const seen = new Set<string>();
  for (const cell of register) {
    const key = `${String(cell.requirement_id)}|${String(cell.criterion)}`;
    assertExactRequirementId(cell.requirement_id, key);
    const isCriterion =
      typeof cell.criterion === 'string' &&
      (DEPARTMENT_GLOBAL_CRITERION_PATTERN.test(cell.criterion) ||
        ADVERSE_SET.has(cell.criterion));
    if (!isCriterion) malformed(key, 'unknown criterion or category');
    if (!['APPLIES', 'NOT_APPLICABLE', 'PENDING'].includes(cell.decision)) {
      malformed(key, 'unknown applicability decision');
    }
    if (!('receipt_ref' in cell) || cell.receipt_ref === undefined) {
      malformed(key, 'receipt reference field is missing');
    }
    if (seen.has(key)) malformed(key, 'duplicate applicability row');
    seen.add(key);
  }
}

function validateEvidence(evidence: readonly EvidenceItem[]): void {
  for (const item of evidence) {
    const key = String(item.test_anchor);
    if (typeof item.test_anchor !== 'string' || item.test_anchor === '') {
      malformed(key, 'test anchor is missing');
    }
    if (item.success_or_adverse === 'SUCCESS_PATH') {
      if (item.category !== DEPARTMENT_SUCCESS_PATH_CATEGORY) {
        malformed(
          key,
          'a success-path item must use the success_path category',
        );
      }
    } else if (item.success_or_adverse === 'ADVERSE') {
      if (!ADVERSE_SET.has(item.category)) malformed(key, 'unknown category');
    } else {
      malformed(key, 'success_or_adverse must be SUCCESS_PATH or ADVERSE');
    }
    if (!['ALLOWED', 'DENIED'].includes(item.asserted_outcome)) {
      malformed(key, 'asserted_outcome must be ALLOWED or DENIED');
    }
    if (!['ACTIVE', 'REVOKED'].includes(item.author_authority)) {
      malformed(key, 'author_authority must be ACTIVE or REVOKED');
    }
    if (typeof item.author !== 'string' || item.author === '') {
      malformed(key, 'author is missing');
    }
    if (
      typeof item.reviewed_digest !== 'string' ||
      item.reviewed_digest === ''
    ) {
      malformed(key, 'reviewed digest is missing');
    }
    if (
      !Array.isArray(item.catalogue_operation_ids) ||
      !Array.isArray(item.acceptance_ids)
    ) {
      malformed(key, 'operation ids and acceptance ids are required');
    }
    for (const op of item.catalogue_operation_ids)
      assertExactOperationId(op, key);
  }
}

// ------------------------------------------------------------------ verdict

/** Deterministic dedupe key: duplicate evidence items collapse to one. */
const evidenceKey = (e: EvidenceItem): string =>
  [
    e.test_anchor,
    e.category,
    e.success_or_adverse,
    e.asserted_outcome,
    e.reviewed_digest,
    e.current_digest ?? '',
    e.author,
    e.author_authority,
    [...e.catalogue_operation_ids].sort().join(','),
    [...e.acceptance_ids].sort().join(','),
  ].join('\u0000');

function dedupeEvidence(evidence: readonly EvidenceItem[]): EvidenceItem[] {
  const byKey = new Map<string, EvidenceItem>();
  for (const e of evidence) byKey.set(evidenceKey(e), e);
  return [...byKey.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, e]) => e);
}

const appliesToRow = (e: EvidenceItem, row: DepartmentAtomicRow): boolean =>
  e.catalogue_operation_ids.includes(row.catalogue_operation_id) &&
  row.acceptance_ids.every((ac) => e.acceptance_ids.includes(ac));

/**
 * FR-004: a success-path proof and an adverse proof MUST be separate
 * artifacts. A test anchor submitted for the same row both as a SUCCESS_PATH
 * item and as an ADVERSE item is one artifact claiming both roles, so it
 * counts for neither. This is incomplete evidence, not malformed input: the
 * row reports the success path and the category as missing.
 */
function withoutReusedAnchors(items: readonly EvidenceItem[]): EvidenceItem[] {
  const anchorsOf = (kind: EvidenceItem['success_or_adverse']): Set<string> =>
    new Set(
      items
        .filter((e) => e.success_or_adverse === kind)
        .map((e) => e.test_anchor),
    );
  const success = anchorsOf('SUCCESS_PATH');
  const adverse = anchorsOf('ADVERSE');
  return items.filter(
    (e) => !(success.has(e.test_anchor) && adverse.has(e.test_anchor)),
  );
}

type ItemState = 'USABLE' | 'STALE' | 'NOT_INDEPENDENT';

function itemState(e: EvidenceItem, row: DepartmentAtomicRow): ItemState {
  if (e.current_digest === null || e.current_digest !== e.reviewed_digest) {
    return 'STALE';
  }
  if (
    e.author_authority === 'REVOKED' ||
    row.implementation_authors.includes(e.author)
  ) {
    return 'NOT_INDEPENDENT';
  }
  return 'USABLE';
}

const label = (category: string): string =>
  (DEPARTMENT_ADVERSE_CATEGORY_LABELS as Record<string, string>)[category] ??
  category;

function applicabilityReasons(
  row: DepartmentAtomicRow,
  criteria: readonly string[],
  cells: ReadonlyMap<string, ApplicabilityRow>,
): { reasons: DepartmentAcceptanceReason[]; exempt: Set<string> } {
  const reasons: DepartmentAcceptanceReason[] = [];
  const exempt = new Set<string>();
  for (const criterion of criteria) {
    const cell = cells.get(criterion);
    if (!cell || cell.decision === 'PENDING') {
      reasons.push({ code: 'MISSING_APPLICABILITY', subject: criterion });
    } else if (cell.decision === 'NOT_APPLICABLE' && !cell.receipt_ref) {
      reasons.push({
        code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
        subject: criterion,
      });
    }
  }
  for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
    const cell = cells.get(category);
    if (!cell) continue; // undecided adverse category: evidence is required
    if (cell.decision === 'PENDING') {
      reasons.push({ code: 'MISSING_APPLICABILITY', subject: label(category) });
      continue;
    }
    if (cell.decision !== 'NOT_APPLICABLE') continue;
    if (!cell.receipt_ref) {
      reasons.push({
        code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
        subject: label(category),
      });
      continue;
    }
    // FR-003: every category is required; only offline restart or conflict
    // is conditional ("where enabled"), so a receipt can exempt nothing else.
    if (category !== 'offline_restart_or_conflict') continue;
    // Offline is N/A only for an online-only profile the receipt cites.
    const citesProfile =
      row.target_profile !== null &&
      cell.receipt_ref.includes(row.target_profile);
    if (!citesProfile) {
      reasons.push({
        code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
        subject: label(category),
      });
    } else {
      exempt.add(category);
    }
  }
  return { reasons, exempt };
}

function evidenceReasons(
  row: DepartmentAtomicRow,
  items: readonly EvidenceItem[],
  exempt: ReadonlySet<string>,
): DepartmentAcceptanceReason[] {
  const reasons: DepartmentAcceptanceReason[] = [];
  const scoped = withoutReusedAnchors(
    items.filter((e) => appliesToRow(e, row)),
  );
  const states = scoped.map((e) => ({ e, state: itemState(e, row) }));
  const usable = states.filter((s) => s.state === 'USABLE').map((s) => s.e);
  const unusableFor = (category: string): void => {
    for (const s of states) {
      if (s.e.category !== category || s.state === 'USABLE') continue;
      reasons.push({
        code: s.state === 'STALE' ? 'STALE_EVIDENCE' : 'NOT_INDEPENDENT',
        subject: s.e.test_anchor,
      });
    }
  };

  // FR-004: only an ALLOWED success-path item proves the success path.
  const hasSuccess = usable.some(
    (e) =>
      e.success_or_adverse === 'SUCCESS_PATH' &&
      e.asserted_outcome === 'ALLOWED',
  );
  if (!hasSuccess) {
    // Denial-only: no success-path test asserts ALLOWED at all (not even a
    // stale or self-authored one), and every usable item asserts a denial.
    const anySuccessAttempt = scoped.some(
      (e) =>
        e.success_or_adverse === 'SUCCESS_PATH' &&
        e.asserted_outcome === 'ALLOWED',
    );
    const denialOnly =
      !anySuccessAttempt &&
      usable.length > 0 &&
      usable.every((e) => e.asserted_outcome === 'DENIED');
    if (denialOnly)
      reasons.push({ code: 'DENIAL_ONLY_EVIDENCE', subject: 'success path' });
    reasons.push({ code: 'MISSING_SUCCESS_PATH', subject: 'success path' });
    unusableFor(DEPARTMENT_SUCCESS_PATH_CATEGORY);
  }

  for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
    if (exempt.has(category)) continue;
    const proven = usable.some(
      (e) => e.success_or_adverse === 'ADVERSE' && e.category === category,
    );
    if (proven) continue;
    reasons.push({
      code: 'MISSING_ADVERSE_CATEGORY',
      subject: label(category),
    });
    unusableFor(category);
  }
  return reasons;
}

const reasonOrder = (code: DepartmentAcceptanceReasonCode): number =>
  DEPARTMENT_ACCEPTANCE_REASON_CODES.indexOf(code);

function sortReasons(
  reasons: readonly DepartmentAcceptanceReason[],
): DepartmentAcceptanceReason[] {
  const unique = new Map<string, DepartmentAcceptanceReason>();
  for (const r of reasons) unique.set(`${r.code}|${r.subject}`, r);
  return [...unique.values()].sort(
    (a, b) =>
      reasonOrder(a.code) - reasonOrder(b.code) ||
      (a.subject < b.subject ? -1 : a.subject > b.subject ? 1 : 0),
  );
}

function verdictFor(
  reasons: readonly DepartmentAcceptanceReason[],
): DepartmentAcceptanceVerdictValue {
  if (reasons.length === 0) return 'EVIDENCED';
  return reasons.some((r) => REJECTING_REASONS.has(r.code))
    ? 'REJECTED'
    : 'APPLICABILITY_PENDING';
}

/**
 * Classify every department atomic row as EVIDENCED, APPLICABILITY_PENDING or
 * REJECTED, naming each missing item (FR-001..FR-005, INV-VERIFY-091).
 *
 * The global criteria are every BP_GLOBAL_AC_NNN column present anywhere in
 * the register, so a newly added column makes every row pending for it.
 */
export function assertDepartmentAcceptance(
  rows: readonly DepartmentAtomicRow[],
  evidence: readonly EvidenceItem[],
  register: readonly ApplicabilityRow[],
): AcceptanceVerdict[] {
  validateRows(rows);
  validateRegister(register);
  validateEvidence(evidence);

  const criteria = [
    ...new Set(
      register
        .map((c) => c.criterion)
        .filter((c) => DEPARTMENT_GLOBAL_CRITERION_PATTERN.test(c)),
    ),
  ].sort();
  const cellsByRequirement = new Map<string, Map<string, ApplicabilityRow>>();
  for (const cell of register) {
    const cells =
      cellsByRequirement.get(cell.requirement_id) ??
      new Map<string, ApplicabilityRow>();
    cells.set(cell.criterion, cell);
    cellsByRequirement.set(cell.requirement_id, cells);
  }
  const items = dedupeEvidence(evidence);

  return [...rows]
    .sort((a, b) => {
      const ka = rowKeyOf(a.catalogue_operation_id, a.requirement_id);
      const kb = rowKeyOf(b.catalogue_operation_id, b.requirement_id);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    })
    .map((row) => {
      const cells = cellsByRequirement.get(row.requirement_id) ?? new Map();
      const applicability = applicabilityReasons(row, criteria, cells);
      const reasons = sortReasons([
        ...applicability.reasons,
        ...evidenceReasons(row, items, applicability.exempt),
      ]);
      return {
        requirement_id: row.requirement_id,
        catalogue_operation_id: row.catalogue_operation_id,
        target_profile: row.target_profile,
        verdict: verdictFor(reasons),
        reasons,
      };
    });
}

// ----------------------------------------------------------- register parse

/**
 * Parse PRODUCT_REQUIREMENT_REGISTER.csv into applicability rows. Cells are
 * `APPLIES`, `PENDING`, `N/A:<decision-receipt-ref>` (NOT_APPLICABLE with a
 * receipt) or a bare `N/A` / `NOT_APPLICABLE` (no receipt). An unparsable
 * register throws the typed malformed-input error; nothing is admitted.
 */
export function parseDepartmentAcceptanceRegister(
  csv: string,
): ApplicabilityRow[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) malformed('register', 'register is empty');
  if (csv.includes('"'))
    malformed('register', 'quoted CSV fields are not supported');
  const header = lines[0].split(',');
  const reqIdx = header.indexOf('requirement_id');
  if (reqIdx < 0) malformed('register', 'requirement_id column is missing');
  const criteria = header
    .map((name, idx) => ({ name, idx }))
    .filter((c) => DEPARTMENT_GLOBAL_CRITERION_PATTERN.test(c.name));
  const out: ApplicabilityRow[] = [];
  lines.slice(1).forEach((line, n) => {
    const cells = line.split(',');
    if (cells.length !== header.length) {
      malformed(
        `register line ${n + 2}`,
        'column count differs from the header',
      );
    }
    for (const c of criteria) {
      out.push({
        requirement_id: cells[reqIdx],
        criterion: c.name,
        ...parseCell(cells[c.idx], `register line ${n + 2}`),
      });
    }
  });
  return out;
}

function parseCell(
  raw: string,
  key: string,
): { decision: ApplicabilityDecision; receipt_ref: string | null } {
  const value = raw.trim();
  if (value === 'APPLIES' || value === 'PENDING') {
    return { decision: value, receipt_ref: null };
  }
  if (value === 'N/A' || value === 'NOT_APPLICABLE') {
    return { decision: 'NOT_APPLICABLE', receipt_ref: null };
  }
  if (value.startsWith('N/A:')) {
    const receipt = value.slice(4).trim();
    return {
      decision: 'NOT_APPLICABLE',
      receipt_ref: receipt === '' ? null : receipt,
    };
  }
  return malformed(key, `unknown applicability cell "${value}"`);
}

// ------------------------------------------------------------------- report

export const DEPARTMENT_ACCEPTANCE_REPORT_PAGE_SIZE = 100;
export const DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE =
  'No department row is proposed for admission; nothing to check.';

/** Registered copy per reason code: what happened and what to do next. */
export function departmentAcceptanceReasonCopy(
  reason: DepartmentAcceptanceReason,
): string {
  switch (reason.code) {
    case 'DENIAL_ONLY_EVIDENCE':
      return 'Rejected: the only evidence is that production denies the route. Add a success-path proof and the missing adverse cases.';
    case 'MISSING_ADVERSE_CATEGORY':
      return `Pending: no evidence for category \`${reason.subject}\`. Add an independent test and re-run.`;
    case 'STALE_EVIDENCE':
      return 'Pending: the test changed since it was reviewed. Re-review it.';
    case 'MISSING_APPLICABILITY':
      return `Pending: no applicability decision for \`${reason.subject}\`. Record APPLIES, or NOT_APPLICABLE with a receipt, and re-run.`;
    case 'NOT_APPLICABLE_WITHOUT_RECEIPT':
      return `Rejected: \`${reason.subject}\` is marked not applicable without a valid receipt. Add the decision receipt or mark it APPLIES.`;
    case 'MISSING_SUCCESS_PATH':
      return 'Pending: no success-path proof. Add an independent test that the valid request succeeds and re-run.';
    case 'NOT_INDEPENDENT':
      return 'Pending: this evidence was written by the implementation author or a revoked reviewer. Ask an independent reviewer to add it.';
  }
}

const cell = (value: string): string => value.replace(/\|/g, '\\|');

/**
 * Render the CI/review report for rows targeted at a release profile as a
 * Markdown table (one line per missing item, verdict word and reason code as
 * text), at most 100 table rows per page.
 */
export function renderDepartmentAcceptanceReport(
  verdicts: readonly AcceptanceVerdict[],
  page = 1,
): string {
  const targeted = verdicts.filter((v) => v.target_profile !== null);
  if (targeted.length === 0) return DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE;
  const lines: string[][] = [];
  for (const v of targeted) {
    const base = [v.catalogue_operation_id, v.requirement_id, v.verdict];
    if (v.reasons.length === 0)
      lines.push([...base, '-', 'All evidence is present.']);
    for (const r of v.reasons) {
      lines.push([...base, r.code, departmentAcceptanceReasonCopy(r)]);
    }
  }
  const pages = Math.max(
    1,
    Math.ceil(lines.length / DEPARTMENT_ACCEPTANCE_REPORT_PAGE_SIZE),
  );
  const current = Math.min(Math.max(1, Math.trunc(page)), pages);
  const start = (current - 1) * DEPARTMENT_ACCEPTANCE_REPORT_PAGE_SIZE;
  const body = lines
    .slice(start, start + DEPARTMENT_ACCEPTANCE_REPORT_PAGE_SIZE)
    .map((l) => `| ${l.map(cell).join(' | ')} |`);
  return [
    `Department acceptance report, page ${current} of ${pages}`,
    '',
    '| catalogue_operation_id | requirement_id | verdict | reason | next action |',
    '| --- | --- | --- | --- | --- |',
    ...body,
  ].join('\n');
}

/** Non-zero when any row targeted for admission is not EVIDENCED. */
export function departmentAcceptanceExitCode(
  verdicts: readonly AcceptanceVerdict[],
): 0 | 1 {
  return verdicts.some(
    (v) => v.target_profile !== null && v.verdict !== 'EVIDENCED',
  )
    ? 1
    : 0;
}

/** Counts per verdict and per missing category for the run summary. */
export function summariseDepartmentAcceptance(
  verdicts: readonly AcceptanceVerdict[],
): {
  readonly by_verdict: Record<DepartmentAcceptanceVerdictValue, number>;
  readonly by_missing_category: Record<string, number>;
} {
  const byVerdict = { EVIDENCED: 0, APPLICABILITY_PENDING: 0, REJECTED: 0 };
  const byMissing: Record<string, number> = {};
  for (const v of verdicts) {
    byVerdict[v.verdict] += 1;
    for (const r of v.reasons) {
      if (r.code !== 'MISSING_ADVERSE_CATEGORY') continue;
      byMissing[r.subject] = (byMissing[r.subject] ?? 0) + 1;
    }
  }
  const sorted = Object.fromEntries(
    Object.entries(byMissing).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  return { by_verdict: byVerdict, by_missing_category: sorted };
}
