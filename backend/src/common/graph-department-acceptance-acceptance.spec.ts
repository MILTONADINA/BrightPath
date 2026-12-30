/**
 * BPA-DEPARTMENT-ACCEPTANCE D5 - validator acceptance over a register fixture.
 *
 * End-to-end: a CSV register fixture is parsed, every reason code is produced
 * by a deliberately incomplete row, the complete row is EVIDENCED, and each
 * named mutation target (drop a required category, let NOT_APPLICABLE pass
 * without a receipt, accept denial-only evidence, skip the digest check, skip
 * the independence check) would flip at least one assertion below.
 * Clause: INV-VERIFY-091.
 */
import {
  AcceptanceVerdict,
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DEPARTMENT_ACCEPTANCE_REASON_CODES,
  DEPARTMENT_ADVERSE_CATEGORY_LABELS,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
  departmentAcceptanceExitCode,
  parseDepartmentAcceptanceRegister,
  renderDepartmentAcceptanceReport,
} from './graph-department-acceptance-policy-helper';

// ---- fixtures (test-only ids and category names, never school data)
const IMPLEMENTATION_AUTHOR_A = 'commit-author:implementer-a';
const INDEPENDENT_REVIEWER_R = 'commit-author:reviewer-r';
const FIXTURE_AC = 'BP-BLUEPRINT-0171-AC-001';

function fixtureRow(
  overrides: Partial<DepartmentAtomicRow> = {},
): DepartmentAtomicRow {
  return {
    requirement_id: 'BP-BLUEPRINT-0171-001',
    catalogue_operation_id: 'backend:GET /api/v1/departments/:id',
    acceptance_ids: [FIXTURE_AC],
    implementation_authors: [IMPLEMENTATION_AUTHOR_A],
    target_profile: 'PILOT_ONLINE_ONLY',
    ...overrides,
  };
}

function fixtureEvidence(
  category: DepartmentAdverseCategory | 'success_path',
  overrides: Partial<EvidenceItem> = {},
): EvidenceItem {
  const success = category === 'success_path';
  return {
    category,
    success_or_adverse: success ? 'SUCCESS_PATH' : 'ADVERSE',
    asserted_outcome: success ? 'ALLOWED' : 'DENIED',
    test_anchor: `JEST-CASE backend/src/departments/fixture.spec.ts::${category}`,
    reviewed_digest: `sha256:${category}`,
    current_digest: `sha256:${category}`,
    author: INDEPENDENT_REVIEWER_R,
    author_authority: 'ACTIVE',
    catalogue_operation_ids: ['backend:GET /api/v1/departments/:id'],
    acceptance_ids: [FIXTURE_AC],
    ...overrides,
  };
}

function completeEvidence(
  overrides: Partial<EvidenceItem> = {},
): EvidenceItem[] {
  return [
    fixtureEvidence('success_path', overrides),
    ...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES.map((c) =>
      fixtureEvidence(c, overrides),
    ),
  ];
}

const CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
);
const HEADER = [
  'schema_version',
  'profile_id',
  'record_kind',
  'requirement_id',
  ...CRITERIA,
].join(',');
const line = (req: string, cells: (c: string) => string): string =>
  ['1', 'FIXTURE', 'ATOMIC_REQUIREMENT', req, ...CRITERIA.map(cells)].join(',');

/** One requirement per reason code plus the complete row. */
const REQ = {
  complete: 'BP-FIXTURE-COMPLETE-001',
  missingApplicability: 'BP-FIXTURE-PENDING-001',
  noReceipt: 'BP-FIXTURE-NORECEIPT-001',
  denialOnly: 'BP-FIXTURE-DENIAL-001',
  noSuccess: 'BP-FIXTURE-NOSUCCESS-001',
  missingCategory: 'BP-FIXTURE-CATEGORY-001',
  stale: 'BP-FIXTURE-STALE-001',
  selfAuthored: 'BP-FIXTURE-SELF-001',
} as const;

const REGISTER_CSV = [
  HEADER,
  line(REQ.complete, (c) =>
    c === 'BP_GLOBAL_AC_012' ? 'N/A:receipt-owner-7' : 'APPLIES',
  ),
  line(REQ.missingApplicability, (c) =>
    c === 'BP_GLOBAL_AC_005' ? 'PENDING' : 'APPLIES',
  ),
  line(REQ.noReceipt, (c) => (c === 'BP_GLOBAL_AC_009' ? 'N/A' : 'APPLIES')),
  line(REQ.denialOnly, () => 'APPLIES'),
  line(REQ.noSuccess, () => 'APPLIES'),
  line(REQ.missingCategory, () => 'APPLIES'),
  line(REQ.stale, () => 'APPLIES'),
  line(REQ.selfAuthored, () => 'APPLIES'),
].join('\n');

const opFor = (req: string): string =>
  `backend:GET /api/v1/departments/${req.toLowerCase()}`;

const rowFor = (req: string): DepartmentAtomicRow =>
  fixtureRow({ requirement_id: req, catalogue_operation_id: opFor(req) });

const evidenceFor = (
  req: string,
  edit: (e: EvidenceItem) => EvidenceItem | null = (e) => e,
) =>
  completeEvidence({ catalogue_operation_ids: [opFor(req)] })
    .map((e) => ({ ...e, test_anchor: `${e.test_anchor}#${req}` }))
    .map(edit)
    .filter((e): e is EvidenceItem => e !== null);

function buildFixture(): {
  rows: DepartmentAtomicRow[];
  evidence: EvidenceItem[];
} {
  const rows = Object.values(REQ).map(rowFor);
  const evidence = [
    ...evidenceFor(REQ.complete),
    ...evidenceFor(REQ.missingApplicability),
    ...evidenceFor(REQ.noReceipt),
    ...evidenceFor(REQ.denialOnly, (e) =>
      e.success_or_adverse === 'SUCCESS_PATH'
        ? { ...e, asserted_outcome: 'DENIED' }
        : null,
    ),
    ...evidenceFor(REQ.noSuccess, (e) =>
      e.success_or_adverse === 'SUCCESS_PATH' ? null : e,
    ),
    ...evidenceFor(REQ.missingCategory, (e) =>
      e.category === 'stale_or_revoked_authority' ? null : e,
    ),
    ...evidenceFor(REQ.stale, (e) =>
      e.category === 'duplicate_or_concurrent_transition'
        ? { ...e, current_digest: 'sha256:edited-after-review' }
        : e,
    ),
    ...evidenceFor(REQ.selfAuthored, (e) =>
      e.category === 'sibling_school'
        ? { ...e, author: IMPLEMENTATION_AUTHOR_A }
        : e,
    ),
  ];
  return { rows, evidence };
}

function run(): Map<string, AcceptanceVerdict> {
  const { rows, evidence } = buildFixture();
  const verdicts = assertDepartmentAcceptance(
    rows,
    evidence,
    parseDepartmentAcceptanceRegister(REGISTER_CSV),
  );
  return new Map(verdicts.map((v) => [v.requirement_id, v]));
}

describe('department acceptance acceptance', () => {
  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const byReq = run();

    // The complete row (including an N/A cell with a receipt) is admitted.
    expect(byReq.get(REQ.complete)).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });

    // Mutation: let NOT_APPLICABLE pass without receipt -> this fails.
    expect(byReq.get(REQ.noReceipt)).toMatchObject({
      verdict: 'REJECTED',
      reasons: [
        { code: 'NOT_APPLICABLE_WITHOUT_RECEIPT', subject: 'BP_GLOBAL_AC_009' },
      ],
    });
    expect(byReq.get(REQ.missingApplicability)).toMatchObject({
      verdict: 'APPLICABILITY_PENDING',
      reasons: [{ code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_005' }],
    });

    // Mutation: accept denial-only evidence -> this fails.
    const denial = byReq.get(REQ.denialOnly)!;
    expect(denial.verdict).not.toBe('EVIDENCED');
    expect(denial.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
    expect(
      denial.reasons.filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY'),
    ).toHaveLength(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES.length);

    expect(byReq.get(REQ.noSuccess)!.verdict).not.toBe('EVIDENCED');
    expect(byReq.get(REQ.noSuccess)).toMatchObject({
      reasons: [
        { code: 'DENIAL_ONLY_EVIDENCE', subject: 'success path' },
        { code: 'MISSING_SUCCESS_PATH', subject: 'success path' },
      ],
    });

    // Mutation: remove a required category -> this fails.
    expect(byReq.get(REQ.missingCategory)).toMatchObject({
      verdict: 'APPLICABILITY_PENDING',
      reasons: [
        {
          code: 'MISSING_ADVERSE_CATEGORY',
          subject: 'stale or revoked authority',
        },
      ],
    });

    // Mutation: skip the digest check -> this fails.
    const stale = byReq.get(REQ.stale)!;
    expect(stale.verdict).toBe('APPLICABILITY_PENDING');
    expect(stale.reasons.map((r) => r.code)).toEqual([
      'MISSING_ADVERSE_CATEGORY',
      'STALE_EVIDENCE',
    ]);
    expect(stale.reasons[0].subject).toBe('duplicate or concurrent transition');

    // Mutation: skip the independence check -> this fails.
    const self = byReq.get(REQ.selfAuthored)!;
    expect(self.verdict).toBe('APPLICABILITY_PENDING');
    expect(self.reasons.map((r) => r.code)).toEqual([
      'MISSING_ADVERSE_CATEGORY',
      'NOT_INDEPENDENT',
    ]);
    expect(self.reasons[0].subject).toBe('sibling school');

    // Every closed reason code is produced by the fixture.
    const produced = new Set(
      [...byReq.values()].flatMap((v) => v.reasons.map((r) => r.code)),
    );
    expect([...produced].sort()).toEqual(
      [...DEPARTMENT_ACCEPTANCE_REASON_CODES].sort(),
    );

    // A targeted row that is not EVIDENCED blocks admission.
    expect(departmentAcceptanceExitCode([...byReq.values()])).toBe(1);
  });

  it('removing any required category from evidence re-opens exactly that category', () => {
    expect(
      Array.from(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).length,
    ).toBeGreaterThan(0);
    for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
      const [v] = assertDepartmentAcceptance(
        [rowFor(REQ.complete)],
        evidenceFor(REQ.complete, (e) => (e.category === category ? null : e)),
        parseDepartmentAcceptanceRegister(REGISTER_CSV),
      );
      expect(v.reasons).toEqual([
        {
          code: 'MISSING_ADVERSE_CATEGORY',
          subject: DEPARTMENT_ADVERSE_CATEGORY_LABELS[category],
        },
      ]);
    }
  });

  it('is byte-identical across two runs (SC-003)', () => {
    const first = renderDepartmentAcceptanceReport([...run().values()]);
    const second = renderDepartmentAcceptanceReport([...run().values()]);
    expect(second).toBe(first);
  });

  it('renders a Markdown table with a header row and no wrapped prose', () => {
    const report = renderDepartmentAcceptanceReport([...run().values()]);
    const [title, blank, header, divider, ...rows] = report.split('\n');
    expect(title).toBe('Department acceptance report, page 1 of 1');
    expect(blank).toBe('');
    expect(header).toBe(
      '| catalogue_operation_id | requirement_id | verdict | reason | next action |',
    );
    expect(divider).toBe('| --- | --- | --- | --- | --- |');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.startsWith('| ')).toBe(true);
      expect(row.endsWith(' |')).toBe(true);
      expect(row.split(' | ')).toHaveLength(5);
      expect(row).toMatch(/\| (EVIDENCED|APPLICABILITY_PENDING|REJECTED) \|/);
    }
  });

  it('reports ids and category names only, never test source text', () => {
    const report = renderDepartmentAcceptanceReport([...run().values()]);
    expect(report).not.toMatch(/expect\(|describe\(|sha256:/);
  });
});
