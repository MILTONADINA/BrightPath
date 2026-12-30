/**
 * BPA-DEPARTMENT-ACCEPTANCE row anchors: one describe block per spec row id of
 * features/feature-12-department-acceptance.md (US-12.1, FR-001, FR-002).
 *
 * Asserts only behaviour the spec states. Test-only ids and category names,
 * never school data. Clause: INV-VERIFY-091.
 */
import {
  ApplicabilityRow,
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DEPARTMENT_ACCEPTANCE_REASON_CODES,
  DEPARTMENT_ACCEPTANCE_VERDICTS,
  DEPARTMENT_ADVERSE_CATEGORY_LABELS,
  DepartmentAcceptanceReasonCode,
  DepartmentAdverseCategory,
  AcceptanceVerdict,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
  departmentAcceptanceExitCode,
  renderDepartmentAcceptanceReport,
} from './graph-department-acceptance-policy-helper';
import {
  FIXTURE_CRITERIA,
  FIXTURE_PROFILE,
  FIXTURE_REQUIREMENT,
  completeEvidence,
  denialOnlyEvidence,
  fixtureEvidence,
  fixtureRegister,
  fixtureRow,
} from './graph-department-acceptance.fixtures';
import {
  DEPARTMENT_CONTROLLER_MANIFEST,
  DEPARTMENT_DECIDED_REGISTER,
  DEPARTMENT_EXEMPLAR_REGISTER,
  DEPARTMENT_EXEMPLAR_ROW,
  DEPARTMENT_SERVICE_LEGACY_MANIFEST,
  manifestEvidence,
} from './department-acceptance-manifest.fixtures';

const ALL_LABELS = DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES.map(
  (c) => DEPARTMENT_ADVERSE_CATEGORY_LABELS[c],
);
const labelsExcept = (...present: DepartmentAdverseCategory[]): string[] =>
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES.filter((c) => !present.includes(c))
    .map((c) => DEPARTMENT_ADVERSE_CATEGORY_LABELS[c])
    .sort();

const subjectsOf = (
  v: AcceptanceVerdict,
  code: DepartmentAcceptanceReasonCode,
): string[] =>
  v.reasons
    .filter((r) => r.code === code)
    .map((r) => r.subject)
    .sort();

const codesOf = (v: AcceptanceVerdict): DepartmentAcceptanceReasonCode[] =>
  v.reasons.map((r) => r.code);

/** The register cells committed for BP-BLUEPRINT-0171-001: 013 APPLIES, 001..012 PENDING. */
const PENDING_GLOBAL_CRITERIA = FIXTURE_CRITERIA.filter(
  (c) => c !== 'BP_GLOBAL_AC_013',
);

const runOne = (
  row: DepartmentAtomicRow,
  evidence: EvidenceItem[],
  register: readonly ApplicabilityRow[],
): AcceptanceVerdict => {
  const verdicts = assertDepartmentAcceptance([row], evidence, register);
  expect(verdicts).toHaveLength(1);
  return verdicts[0];
};

const adverseCell = (
  category: DepartmentAdverseCategory,
  decision: ApplicabilityRow['decision'],
  receipt_ref: string | null = null,
): ApplicabilityRow => ({
  requirement_id: FIXTURE_REQUIREMENT,
  criterion: category,
  decision,
  receipt_ref,
});

describe('US-12.1', () => {
  it('a row whose only success-side evidence is "production denies the route", with partial PENDING cells, is not EVIDENCED', () => {
    const verdict = runOne(
      fixtureRow(),
      denialOnlyEvidence(),
      DEPARTMENT_EXEMPLAR_REGISTER,
    );

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
    // Every missing adverse category is named, one reason per category.
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual(
      [...ALL_LABELS].sort(),
    );
    // The partial applicability cells are named, never read as satisfied.
    expect(subjectsOf(verdict, 'MISSING_APPLICABILITY')).toEqual(
      PENDING_GLOBAL_CRITERIA,
    );
    // A targeted row that is not EVIDENCED is not admitted.
    expect(verdict.target_profile).toBe(FIXTURE_PROFILE);
    expect(departmentAcceptanceExitCode([verdict])).not.toBe(0);
  });

  it('a row whose only evidence is a 403/404 adverse test proves no success path and names the other categories', () => {
    const verdict = runOne(
      fixtureRow(),
      [fixtureEvidence('wrong_tenant')],
      fixtureRegister(),
    );

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual(
      labelsExcept('wrong_tenant'),
    );
    expect(departmentAcceptanceExitCode([verdict])).toBe(1);
  });

  it('the departments exemplar, evidenced only by its controller denial tests, is not EVIDENCED when targeted', () => {
    const row = { ...DEPARTMENT_EXEMPLAR_ROW, target_profile: FIXTURE_PROFILE };
    const verdict = runOne(
      row,
      manifestEvidence(DEPARTMENT_CONTROLLER_MANIFEST),
      DEPARTMENT_EXEMPLAR_REGISTER,
    );

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual(
      labelsExcept('wrong_tenant', 'role_title_confusion'),
    );
    expect(subjectsOf(verdict, 'MISSING_APPLICABILITY')).toEqual(
      PENDING_GLOBAL_CRITERIA,
    );
    expect(departmentAcceptanceExitCode([verdict])).toBe(1);
  });
});

describe('FR-001', () => {
  it('the complete fixture with every global criterion decided is EVIDENCED', () => {
    const verdict = runOne(fixtureRow(), completeEvidence(), fixtureRegister());
    expect(verdict).toMatchObject({ verdict: 'EVIDENCED', reasons: [] });
  });

  it('a missing global criterion cell yields MISSING_APPLICABILITY for that criterion', () => {
    const register = fixtureRegister().filter(
      (c) => c.criterion !== 'BP_GLOBAL_AC_007',
    );
    // Another requirement still carries the column, so it is a global criterion.
    const other = fixtureRegister('BP-FIXTURE-OTHER-001');
    const verdict = runOne(fixtureRow(), completeEvidence(), [
      ...register,
      ...other,
    ]);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(verdict.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_007' },
    ]);
  });

  it('a PENDING global criterion cell yields MISSING_APPLICABILITY and is never read as satisfied', () => {
    const register = fixtureRegister(FIXTURE_REQUIREMENT, (c) => ({
      decision: c === 'BP_GLOBAL_AC_004' ? 'PENDING' : 'APPLIES',
      receipt_ref: null,
    }));
    const verdict = runOne(fixtureRow(), completeEvidence(), register);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(verdict.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_004' },
    ]);
  });

  it('a newly added global criterion makes an existing row pending for it until decided', () => {
    const newColumn: ApplicabilityRow = {
      requirement_id: 'BP-FIXTURE-OTHER-001',
      criterion: 'BP_GLOBAL_AC_014',
      decision: 'APPLIES',
      receipt_ref: null,
    };
    const verdict = runOne(fixtureRow(), completeEvidence(), [
      ...fixtureRegister(),
      newColumn,
    ]);

    expect(verdict.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_014' },
    ]);
  });

  it('NOT_APPLICABLE on a global criterion without a receipt yields NOT_APPLICABLE_WITHOUT_RECEIPT', () => {
    const register = fixtureRegister(FIXTURE_REQUIREMENT, (c) =>
      c === 'BP_GLOBAL_AC_009'
        ? { decision: 'NOT_APPLICABLE', receipt_ref: null }
        : { decision: 'APPLIES', receipt_ref: null },
    );
    const verdict = runOne(fixtureRow(), completeEvidence(), register);

    expect(verdict.verdict).toBe('REJECTED');
    expect(verdict.reasons).toEqual([
      { code: 'NOT_APPLICABLE_WITHOUT_RECEIPT', subject: 'BP_GLOBAL_AC_009' },
    ]);
  });

  it('NOT_APPLICABLE on a global criterion with a receipt is an explicit decision', () => {
    const register = fixtureRegister(FIXTURE_REQUIREMENT, (c) =>
      c === 'BP_GLOBAL_AC_009'
        ? { decision: 'NOT_APPLICABLE', receipt_ref: 'receipt-owner-9' }
        : { decision: 'APPLIES', receipt_ref: null },
    );
    expect(runOne(fixtureRow(), completeEvidence(), register).verdict).toBe(
      'EVIDENCED',
    );
  });

  it('a PENDING adverse category cell yields MISSING_APPLICABILITY naming the category', () => {
    const register = [
      ...fixtureRegister(),
      adverseCell('correction_or_appeal', 'PENDING'),
    ];
    const verdict = runOne(fixtureRow(), completeEvidence(), register);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(verdict.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'correction or appeal' },
    ]);
  });

  it('NOT_APPLICABLE on an adverse category without a receipt yields NOT_APPLICABLE_WITHOUT_RECEIPT', () => {
    const register = [
      ...fixtureRegister(),
      adverseCell('retention_or_deletion', 'NOT_APPLICABLE'),
    ];
    const verdict = runOne(fixtureRow(), completeEvidence(), register);

    expect(verdict.verdict).toBe('REJECTED');
    expect(verdict.reasons).toEqual([
      {
        code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
        subject: 'retention or deletion',
      },
    ]);
  });

  it('an adverse category with neither a decision nor evidence is never skipped', () => {
    const evidence = completeEvidence().filter(
      (e) => e.category !== 'manual_recovery',
    );
    const verdict = runOne(fixtureRow(), evidence, fixtureRegister());

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(verdict.reasons).toEqual([
      {
        code: 'MISSING_ADVERSE_CATEGORY',
        subject: 'rehearsed manual recovery',
      },
    ]);
  });

  it('a blanket denial never satisfies the success path, even with every adverse case proven', () => {
    const evidence = completeEvidence().map((e) =>
      e.success_or_adverse === 'SUCCESS_PATH'
        ? { ...e, asserted_outcome: 'DENIED' as const }
        : e,
    );
    const verdict = runOne(fixtureRow(), evidence, fixtureRegister());

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual([]);
  });

  it('an adverse test that asserts ALLOWED cannot stand in for the success-path proof', () => {
    const evidence = [
      ...completeEvidence().filter(
        (e) => e.success_or_adverse !== 'SUCCESS_PATH',
      ),
      fixtureEvidence('wrong_tenant', {
        asserted_outcome: 'ALLOWED',
        test_anchor:
          'JEST-CASE backend/src/departments/fixture.spec.ts::own tenant allowed',
      }),
    ];
    const verdict = runOne(fixtureRow(), evidence, fixtureRegister());

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toContain('MISSING_SUCCESS_PATH');
  });
});

describe('BP-BLUEPRINT-0171-001 requirement rows', () => {
  it('BP-BLUEPRINT-0171-001 FR-001: every global criterion and adverse category needs an explicit decision and blanket denial never proves the success path', () => {
    // Complete decisions + evidence: the only EVIDENCED outcome.
    expect(
      runOne(fixtureRow(), completeEvidence(), fixtureRegister()),
    ).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });

    // A PENDING global criterion is never read as satisfied.
    const pendingGlobal = fixtureRegister(FIXTURE_REQUIREMENT, (c) => ({
      decision: c === 'BP_GLOBAL_AC_004' ? 'PENDING' : 'APPLIES',
      receipt_ref: null,
    }));
    const g = runOne(fixtureRow(), completeEvidence(), pendingGlobal);
    expect(g.verdict).toBe('APPLICABILITY_PENDING');
    expect(g.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_004' },
    ]);

    // A PENDING adverse category is named, not skipped.
    const a = runOne(fixtureRow(), completeEvidence(), [
      ...fixtureRegister(),
      adverseCell('correction_or_appeal', 'PENDING'),
    ]);
    expect(a.reasons).toEqual([
      { code: 'MISSING_APPLICABILITY', subject: 'correction or appeal' },
    ]);

    // Every adverse category lacking evidence is reported (denial-only row).
    const denial = runOne(
      fixtureRow(),
      denialOnlyEvidence(),
      fixtureRegister(),
    );
    expect(denial.verdict).not.toBe('EVIDENCED');
    expect(
      subjectsOf(denial, 'MISSING_ADVERSE_CATEGORY').length,
    ).toBeGreaterThan(0);

    // Blanket production denial does not prove the success path even with all adverse cases.
    const blanket = completeEvidence().map((e) =>
      e.success_or_adverse === 'SUCCESS_PATH'
        ? { ...e, asserted_outcome: 'DENIED' as const }
        : e,
    );
    const b = runOne(fixtureRow(), blanket, fixtureRegister());
    expect(b.verdict).not.toBe('EVIDENCED');
    expect(codesOf(b)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
  });
});

describe('FR-002', () => {
  const REQ = {
    complete: 'BP-FIXTURE-COMPLETE-001',
    pending: 'BP-FIXTURE-PENDING-001',
    rejected: 'BP-FIXTURE-NORECEIPT-001',
    category: 'BP-FIXTURE-CATEGORY-001',
  } as const;
  const opFor = (req: string): string =>
    `backend:GET /api/v1/departments/${req.toLowerCase()}`;
  const rowFor = (
    req: string,
    target: string | null = FIXTURE_PROFILE,
  ): DepartmentAtomicRow =>
    fixtureRow({
      requirement_id: req,
      catalogue_operation_id: opFor(req),
      target_profile: target,
    });
  const evidenceFor = (
    req: string,
    drop: DepartmentAdverseCategory[] = [],
  ): EvidenceItem[] =>
    completeEvidence({ catalogue_operation_ids: [opFor(req)] })
      .filter((e) => !drop.includes(e.category as DepartmentAdverseCategory))
      .map((e) => ({ ...e, test_anchor: `${e.test_anchor}#${req}` }));
  const DROPPED: DepartmentAdverseCategory[] = [
    'sibling_school',
    'offline_restart_or_conflict',
    'file_provider_or_money_failure',
  ];
  const register = (): ApplicabilityRow[] => [
    ...fixtureRegister(REQ.complete),
    ...fixtureRegister(REQ.pending, (c) => ({
      decision: c === 'BP_GLOBAL_AC_002' ? 'PENDING' : 'APPLIES',
      receipt_ref: null,
    })),
    ...fixtureRegister(REQ.rejected, (c) =>
      c === 'BP_GLOBAL_AC_011'
        ? { decision: 'NOT_APPLICABLE', receipt_ref: null }
        : { decision: 'APPLIES', receipt_ref: null },
    ),
    ...fixtureRegister(REQ.category),
  ];
  const run = (
    target: string | null = FIXTURE_PROFILE,
  ): Map<string, AcceptanceVerdict> => {
    const rows = Object.values(REQ).map((r) => rowFor(r, target));
    const evidence = [
      ...evidenceFor(REQ.complete),
      ...evidenceFor(REQ.pending),
      ...evidenceFor(REQ.rejected),
      ...evidenceFor(REQ.category, DROPPED),
    ];
    const verdicts = assertDepartmentAcceptance(rows, evidence, register());
    return new Map(verdicts.map((v) => [v.requirement_id, v]));
  };

  it('BP-BLUEPRINT-0171-001 FR-002: every row is classified EVIDENCED, APPLICABILITY_PENDING or REJECTED, each missing evidence category is named, and a row with any pending item is never admitted to a release profile', () => {
    const byReq = run();

    // Exactly one verdict per row, from the closed set.
    expect([...byReq.keys()].sort()).toEqual(Object.values(REQ).sort());
    for (const v of byReq.values()) {
      expect(DEPARTMENT_ACCEPTANCE_VERDICTS).toContain(v.verdict);
    }
    expect(byReq.get(REQ.complete)).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });
    expect(byReq.get(REQ.pending)).toMatchObject({
      verdict: 'APPLICABILITY_PENDING',
      reasons: [{ code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_002' }],
    });
    expect(byReq.get(REQ.rejected)).toMatchObject({
      verdict: 'REJECTED',
      reasons: [
        { code: 'NOT_APPLICABLE_WITHOUT_RECEIPT', subject: 'BP_GLOBAL_AC_011' },
      ],
    });

    // Each missing category is listed by its name, in the verdict and report.
    const category = byReq.get(REQ.category)!;
    const missing = DROPPED.map(
      (c) => DEPARTMENT_ADVERSE_CATEGORY_LABELS[c],
    ).sort();
    expect(category.verdict).toBe('APPLICABILITY_PENDING');
    expect(category.reasons).toEqual(
      missing.map((subject) => ({ code: 'MISSING_ADVERSE_CATEGORY', subject })),
    );
    const report = renderDepartmentAcceptanceReport([category]);
    for (const name of missing) expect(report).toContain(`\`${name}\``);

    // Admission: only the EVIDENCED targeted row passes; any pending or
    // rejected targeted row blocks.
    expect(departmentAcceptanceExitCode([byReq.get(REQ.complete)!])).toBe(0);
    for (const req of [REQ.pending, REQ.rejected, REQ.category]) {
      expect(departmentAcceptanceExitCode([byReq.get(req)!])).toBe(1);
    }
    expect(departmentAcceptanceExitCode([...byReq.values()])).toBe(1);
  });

  it('classifies every row with exactly one verdict out of EVIDENCED, APPLICABILITY_PENDING and REJECTED', () => {
    const byReq = run();

    expect([...byReq.keys()].sort()).toEqual(Object.values(REQ).sort());
    for (const v of byReq.values()) {
      expect(DEPARTMENT_ACCEPTANCE_VERDICTS).toContain(v.verdict);
      for (const r of v.reasons)
        expect(DEPARTMENT_ACCEPTANCE_REASON_CODES).toContain(r.code);
    }
    expect(byReq.get(REQ.complete)).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });
    expect(byReq.get(REQ.pending)!.verdict).toBe('APPLICABILITY_PENDING');
    expect(byReq.get(REQ.rejected)!.verdict).toBe('REJECTED');
    expect(byReq.get(REQ.category)!.verdict).toBe('APPLICABILITY_PENDING');
  });

  it('names every missing evidence category, with no generic message', () => {
    const category = run().get(REQ.category)!;
    const expected = DROPPED.map(
      (c) => DEPARTMENT_ADVERSE_CATEGORY_LABELS[c],
    ).sort();

    expect(category.reasons).toEqual(
      expected.map((subject) => ({
        code: 'MISSING_ADVERSE_CATEGORY',
        subject,
      })),
    );
    const report = renderDepartmentAcceptanceReport([category]);
    for (const label of expected) expect(report).toContain(`\`${label}\``);
  });

  it('every reason of every row names a specific subject', () => {
    const named = new Set<string>([
      ...ALL_LABELS,
      ...FIXTURE_CRITERIA,
      'success path',
    ]);
    expect(Array.from(run().values()).length).toBeGreaterThan(0);
    for (const v of run().values()) {
      for (const r of v.reasons) expect(named.has(r.subject)).toBe(true);
    }
  });

  it('a row with any pending category gives a non-zero exit code when targeted for a profile', () => {
    const targeted = run(FIXTURE_PROFILE);
    expect(departmentAcceptanceExitCode([targeted.get(REQ.category)!])).toBe(1);
    expect(departmentAcceptanceExitCode([targeted.get(REQ.pending)!])).toBe(1);
    expect(departmentAcceptanceExitCode([targeted.get(REQ.rejected)!])).toBe(1);
    expect(departmentAcceptanceExitCode([targeted.get(REQ.complete)!])).toBe(0);
    expect(departmentAcceptanceExitCode([...targeted.values()])).toBe(1);
    // A row not proposed for any profile is not being admitted.
    expect(departmentAcceptanceExitCode([...run(null).values()])).toBe(0);
  });

  it('a renamed or deleted exemplar test reverts its category to pending and names it', () => {
    const renamed = manifestEvidence([
      ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
      {
        file: 'departments.service.spec.ts',
        title:
          'rehearsed manual recovery restores a department (title no longer exists)',
        category: 'manual_recovery',
        asserted_outcome: 'ALLOWED',
      },
    ]);
    const row = { ...DEPARTMENT_EXEMPLAR_ROW, target_profile: FIXTURE_PROFILE };
    const verdict = runOne(row, renamed, DEPARTMENT_DECIDED_REGISTER);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toContain(
      'rehearsed manual recovery',
    );
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual(
      labelsExcept(
        'wrong_tenant',
        'wrong_resource_or_relationship',
        'sensitive_field_disclosure',
        'retention_or_deletion',
      ),
    );
    expect(subjectsOf(verdict, 'STALE_EVIDENCE')).toEqual([
      'JEST-CASE backend/src/departments/departments.service.spec.ts::rehearsed manual recovery restores a department (title no longer exists)',
    ]);
    expect(departmentAcceptanceExitCode([verdict])).toBe(1);
  });
});
