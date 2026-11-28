import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  AcceptanceVerdict,
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
  DEPARTMENT_ACCEPTANCE_REASON_CODES,
  DEPARTMENT_ADVERSE_CATEGORY_LABELS,
  DepartmentAcceptanceReasonCode,
  ApplicabilityRow,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
  departmentAcceptanceExitCode,
  departmentAcceptanceReasonCopy,
  parseDepartmentAcceptanceRegister,
  renderDepartmentAcceptanceReport,
  summariseDepartmentAcceptance,
} from './graph-department-acceptance-policy-helper';

// ---- fixtures (test-only ids and category names, never school data)

const IMPLEMENTATION_AUTHOR_A = 'commit-author:implementer-a';
const INDEPENDENT_REVIEWER_R = 'commit-author:reviewer-r';
const FIXTURE_AC = 'BP-BLUEPRINT-0171-AC-001';
const FIXTURE_REQUIREMENT = 'BP-BLUEPRINT-0171-001';
const FIXTURE_OPERATION = 'backend:GET /api/v1/departments/:id';
const FIXTURE_PROFILE = 'PILOT_ONLINE_ONLY';
const FIXTURE_CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
);

function fixtureRow(
  overrides: Partial<DepartmentAtomicRow> = {},
): DepartmentAtomicRow {
  return {
    requirement_id: FIXTURE_REQUIREMENT,
    catalogue_operation_id: FIXTURE_OPERATION,
    acceptance_ids: [FIXTURE_AC],
    implementation_authors: [IMPLEMENTATION_AUTHOR_A],
    target_profile: FIXTURE_PROFILE,
    ...overrides,
  };
}

function fixtureRegister(
  requirementId = FIXTURE_REQUIREMENT,
  decide: (
    criterion: string,
  ) => Pick<ApplicabilityRow, 'decision' | 'receipt_ref'> = () => ({
    decision: 'APPLIES',
    receipt_ref: null,
  }),
): ApplicabilityRow[] {
  return FIXTURE_CRITERIA.map((criterion) => ({
    requirement_id: requirementId,
    criterion,
    ...decide(criterion),
  }));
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
    catalogue_operation_ids: [FIXTURE_OPERATION],
    acceptance_ids: [FIXTURE_AC],
    ...overrides,
  };
}

/** The complete fixture: success path plus every adverse category. */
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

/** Production denies the route: the only evidence is a 403/404 test. */
function denialOnlyEvidence(): EvidenceItem[] {
  return [
    fixtureEvidence('success_path', {
      asserted_outcome: 'DENIED',
      test_anchor:
        'JEST-CASE backend/src/departments/fixture.spec.ts::production denies the route',
    }),
  ];
}

const codes = (v: AcceptanceVerdict): DepartmentAcceptanceReasonCode[] => [
  ...new Set(v.reasons.map((r) => r.code)),
];

function expectMalformed(run: () => unknown, rowKey: string): void {
  let caught: unknown;
  try {
    run();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(DomainException);
  const ex = caught as DomainException;
  expect(ex.code).toBe(
    ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
  );
  expect(ex.details).toMatchObject({ row_key: rowKey });
}

describe('graph department acceptance policy helper', () => {
  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    // Given: implementation, a "production denies the route" test, and
    // partial applicability cells (two PENDING).
    const register = fixtureRegister(undefined, (c) =>
      c === 'BP_GLOBAL_AC_005' || c === 'BP_GLOBAL_AC_006'
        ? { decision: 'PENDING', receipt_ref: null }
        : { decision: 'APPLIES', receipt_ref: null },
    );
    const [verdict] = assertDepartmentAcceptance(
      [fixtureRow()],
      denialOnlyEvidence(),
      register,
    );

    // Then: explicit applicability and adverse cases are required...
    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(verdict.reasons).toEqual(
      expect.arrayContaining([
        { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_005' },
        { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_006' },
      ]),
    );
    for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
      expect(verdict.reasons).toContainEqual({
        code: 'MISSING_ADVERSE_CATEGORY',
        subject: DEPARTMENT_ADVERSE_CATEGORY_LABELS[category],
      });
    }
    // ...and blanket production denial is insufficient for the success path.
    expect(codes(verdict)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );

    // The complete fixture is EVIDENCED.
    const [complete] = assertDepartmentAcceptance(
      [fixtureRow()],
      completeEvidence(),
      fixtureRegister(),
    );
    expect(complete).toEqual({
      requirement_id: 'BP-BLUEPRINT-0171-001',
      catalogue_operation_id: 'backend:GET /api/v1/departments/:id',
      target_profile: FIXTURE_PROFILE,
      verdict: 'EVIDENCED',
      reasons: [],
    });
  });

  it('keeps the required adverse-category list frozen and complete (FR-003)', () => {
    expect(Object.isFrozen(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES)).toBe(
      true,
    );
    expect(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).toHaveLength(12);
    expect(Object.keys(DEPARTMENT_ADVERSE_CATEGORY_LABELS).sort()).toEqual(
      [...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES].sort(),
    );
  });

  describe('one fixture per reason code produces exactly that reason', () => {
    const run = (evidence = completeEvidence(), register = fixtureRegister()) =>
      assertDepartmentAcceptance([fixtureRow()], evidence, register)[0];

    it('MISSING_APPLICABILITY: an absent register cell is pending', () => {
      const register = fixtureRegister().filter(
        (c) => c.criterion !== 'BP_GLOBAL_AC_002',
      );
      // Another requirement keeps the column in the criterion universe.
      register.push(...fixtureRegister('BP-OTHER-ROW-001'));
      const v = run(undefined, register);
      expect(v.verdict).toBe('APPLICABILITY_PENDING');
      expect(v.reasons).toEqual([
        { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_002' },
      ]);
    });

    it('NOT_APPLICABLE_WITHOUT_RECEIPT: N/A without a receipt is rejected', () => {
      const v = run(
        undefined,
        fixtureRegister(undefined, (c) =>
          c === 'BP_GLOBAL_AC_003'
            ? { decision: 'NOT_APPLICABLE', receipt_ref: null }
            : { decision: 'APPLIES', receipt_ref: null },
        ),
      );
      expect(v.verdict).toBe('REJECTED');
      expect(v.reasons).toEqual([
        { code: 'NOT_APPLICABLE_WITHOUT_RECEIPT', subject: 'BP_GLOBAL_AC_003' },
      ]);
    });

    it('accepts NOT_APPLICABLE with a receipt', () => {
      const v = run(
        undefined,
        fixtureRegister(undefined, (c) =>
          c === 'BP_GLOBAL_AC_003'
            ? { decision: 'NOT_APPLICABLE', receipt_ref: 'receipt:dec-1' }
            : { decision: 'APPLIES', receipt_ref: null },
        ),
      );
      expect(v.verdict).toBe('EVIDENCED');
    });

    // OWNER DECISION PENDING: the spec copy says "Rejected" for denial-only
    // evidence while its edge case says APPLICABILITY_PENDING. This is the one
    // test that pins REJECTED; every row anchor asserts only "not EVIDENCED".
    it('DENIAL_ONLY_EVIDENCE: a 403/404 test never proves the success path', () => {
      const evidence = completeEvidence().filter(
        (e) => e.success_or_adverse === 'ADVERSE',
      );
      const v = run(evidence);
      expect(v.verdict).toBe('REJECTED');
      expect(codes(v)).toEqual([
        'DENIAL_ONLY_EVIDENCE',
        'MISSING_SUCCESS_PATH',
      ]);
    });

    it('MISSING_SUCCESS_PATH: adverse proofs that allow cannot stand in for success', () => {
      const evidence = completeEvidence()
        .filter((e) => e.success_or_adverse === 'ADVERSE')
        .map((e) => ({ ...e, asserted_outcome: 'ALLOWED' as const }));
      const v = run(evidence);
      expect(v.verdict).toBe('APPLICABILITY_PENDING');
      expect(v.reasons).toEqual([
        { code: 'MISSING_SUCCESS_PATH', subject: 'success path' },
      ]);
    });

    it('MISSING_ADVERSE_CATEGORY: names the exact missing category', () => {
      const evidence = completeEvidence().filter(
        (e) => e.category !== 'sibling_school',
      );
      const v = run(evidence);
      expect(v.verdict).toBe('APPLICABILITY_PENDING');
      expect(v.reasons).toEqual([
        { code: 'MISSING_ADVERSE_CATEGORY', subject: 'sibling school' },
      ]);
    });

    it('STALE_EVIDENCE: a changed digest reverts the category to pending', () => {
      const evidence = completeEvidence().map((e) =>
        e.category === 'wrong_tenant'
          ? { ...e, current_digest: 'sha256:changed' }
          : e,
      );
      const v = run(evidence);
      expect(v.verdict).toBe('APPLICABILITY_PENDING');
      expect(v.reasons).toEqual([
        { code: 'MISSING_ADVERSE_CATEGORY', subject: 'wrong tenant' },
        {
          code: 'STALE_EVIDENCE',
          subject:
            'JEST-CASE backend/src/departments/fixture.spec.ts::wrong_tenant',
        },
      ]);
    });

    it('STALE_EVIDENCE: a test that no longer exists is stale', () => {
      const evidence = completeEvidence().map((e) =>
        e.category === 'success_path' ? { ...e, current_digest: null } : e,
      );
      expect(codes(run(evidence))).toEqual([
        'MISSING_SUCCESS_PATH',
        'STALE_EVIDENCE',
      ]);
    });

    it('NOT_INDEPENDENT: evidence authored by the implementation author does not count', () => {
      const evidence = completeEvidence().map((e) =>
        e.category === 'retention_or_deletion'
          ? { ...e, author: IMPLEMENTATION_AUTHOR_A }
          : e,
      );
      const v = run(evidence);
      expect(v.verdict).toBe('APPLICABILITY_PENDING');
      expect(v.reasons).toEqual([
        { code: 'MISSING_ADVERSE_CATEGORY', subject: 'retention or deletion' },
        {
          code: 'NOT_INDEPENDENT',
          subject:
            'JEST-CASE backend/src/departments/fixture.spec.ts::retention_or_deletion',
        },
      ]);
    });

    it('NOT_INDEPENDENT: a revoked reviewer is not independent', () => {
      const evidence = completeEvidence().map((e) =>
        e.category === 'manual_recovery'
          ? { ...e, author_authority: 'REVOKED' as const }
          : e,
      );
      expect(codes(run(evidence))).toEqual([
        'MISSING_ADVERSE_CATEGORY',
        'NOT_INDEPENDENT',
      ]);
    });

    it('an independent item clears a category even when a self-authored one exists', () => {
      const evidence = [
        ...completeEvidence(),
        fixtureEvidence('wrong_tenant', {
          author: IMPLEMENTATION_AUTHOR_A,
          test_anchor: 'JEST-CASE x.spec.ts::self',
        }),
      ];
      expect(run(evidence).verdict).toBe('EVIDENCED');
    });
  });

  describe('adverse-category applicability', () => {
    const withCategory = (
      category: string,
      decision: 'APPLIES' | 'NOT_APPLICABLE' | 'PENDING',
      receipt_ref: string | null,
      target_profile: string | null = FIXTURE_PROFILE,
    ) =>
      assertDepartmentAcceptance(
        [fixtureRow({ target_profile })],
        completeEvidence().filter((e) => e.category !== category),
        [
          ...fixtureRegister(),
          {
            requirement_id: 'BP-BLUEPRINT-0171-001',
            criterion: category,
            decision,
            receipt_ref,
          },
        ],
      )[0];

    it('a non-offline adverse category decided NOT_APPLICABLE with a receipt still needs evidence (FR-003)', () => {
      expect(
        withCategory('correction_or_appeal', 'NOT_APPLICABLE', 'receipt:x')
          .verdict,
      ).toBe('APPLICABILITY_PENDING');
    });

    it('a PENDING adverse category decision is named', () => {
      const v = withCategory('correction_or_appeal', 'PENDING', null);
      expect(v.reasons).toContainEqual({
        code: 'MISSING_APPLICABILITY',
        subject: 'correction or appeal',
      });
    });

    it('offline is NOT_APPLICABLE only when the receipt cites the online-only profile', () => {
      expect(
        withCategory(
          'offline_restart_or_conflict',
          'NOT_APPLICABLE',
          `profile:${FIXTURE_PROFILE}`,
        ).verdict,
      ).toBe('EVIDENCED');
      const uncited = withCategory(
        'offline_restart_or_conflict',
        'NOT_APPLICABLE',
        'receipt:x',
      );
      expect(uncited.verdict).toBe('REJECTED');
      expect(uncited.reasons).toEqual(
        expect.arrayContaining([
          {
            code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
            subject: 'offline restart or conflict',
          },
          {
            code: 'MISSING_ADVERSE_CATEGORY',
            subject: 'offline restart or conflict',
          },
        ]),
      );
      expect(
        withCategory(
          'offline_restart_or_conflict',
          'NOT_APPLICABLE',
          'profile:x',
          null,
        ).verdict,
      ).toBe('REJECTED');
    });
  });

  describe('evidence scope', () => {
    it('a shared test counts only when it names both operation ids and each AC', () => {
      const second = 'backend:PATCH /api/v1/departments/:id';
      const shared = completeEvidence({
        catalogue_operation_ids: [
          'backend:GET /api/v1/departments/:id',
          second,
        ],
      });
      const verdicts = assertDepartmentAcceptance(
        [fixtureRow(), fixtureRow({ catalogue_operation_id: second })],
        shared,
        fixtureRegister(),
      );
      expect(verdicts.map((v) => v.verdict)).toEqual([
        'EVIDENCED',
        'EVIDENCED',
      ]);

      const missingAc = assertDepartmentAcceptance(
        [
          fixtureRow({
            acceptance_ids: ['BP-BLUEPRINT-0171-AC-001', 'BP-X-AC-002'],
          }),
        ],
        completeEvidence(),
        fixtureRegister(),
      )[0];
      expect(missingAc.verdict).not.toBe('EVIDENCED');
    });

    it('a new global criterion makes every existing row pending for it', () => {
      const register = [
        ...fixtureRegister(),
        {
          requirement_id: 'BP-OTHER-ROW-001',
          criterion: 'BP_GLOBAL_AC_014',
          decision: 'APPLIES' as const,
          receipt_ref: null,
        },
      ];
      const [v] = assertDepartmentAcceptance(
        [fixtureRow()],
        completeEvidence(),
        register,
      );
      expect(v.reasons).toEqual([
        { code: 'MISSING_APPLICABILITY', subject: 'BP_GLOBAL_AC_014' },
      ]);
    });

    it('duplicate evidence items are deduplicated deterministically', () => {
      const evidence = [...completeEvidence(), ...completeEvidence()];
      expect(
        assertDepartmentAcceptance([fixtureRow()], evidence, fixtureRegister()),
      ).toEqual(
        assertDepartmentAcceptance(
          [fixtureRow()],
          completeEvidence(),
          fixtureRegister(),
        ),
      );
    });
  });

  describe('determinism', () => {
    it('output is deep-equal across invocations with shuffled input order', () => {
      const rows = [
        fixtureRow(),
        fixtureRow({
          catalogue_operation_id: 'backend:DELETE /api/v1/departments/:id',
        }),
        fixtureRow({ requirement_id: 'BP-OTHER-ROW-001' }),
      ];
      const evidence = completeEvidence().slice(0, 7);
      const register = [
        ...fixtureRegister(),
        ...fixtureRegister('BP-OTHER-ROW-001'),
      ];
      const first = assertDepartmentAcceptance(rows, evidence, register);
      const second = assertDepartmentAcceptance(
        [...rows].reverse(),
        [...evidence].reverse(),
        [...register].reverse(),
      );
      expect(second).toEqual(first);
      expect(renderDepartmentAcceptanceReport(second)).toBe(
        renderDepartmentAcceptanceReport(first),
      );
    });

    it('does not mutate its inputs', () => {
      const rows = [fixtureRow()];
      const evidence = completeEvidence();
      const register = fixtureRegister();
      const snapshot = JSON.stringify([rows, evidence, register]);
      assertDepartmentAcceptance(rows, evidence, register);
      expect(JSON.stringify([rows, evidence, register])).toBe(snapshot);
    });
  });

  describe('malformed input throws the typed error with the row key', () => {
    const key = 'BP-BLUEPRINT-0171-001|backend:GET /api/v1/departments/:id';

    it('duplicate row key', () => {
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [fixtureRow(), fixtureRow()],
            [],
            fixtureRegister(),
          ),
        key,
      );
    });

    it('wildcard operation id', () => {
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [
              fixtureRow({
                catalogue_operation_id: 'backend:GET /api/v1/departments/*',
              }),
            ],
            [],
            [],
          ),
        'BP-BLUEPRINT-0171-001|backend:GET /api/v1/departments/*',
      );
    });

    it('family-level operation and requirement ids', () => {
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [fixtureRow({ catalogue_operation_id: 'departments' })],
            [],
            [],
          ),
        'BP-BLUEPRINT-0171-001|departments',
      );
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [fixtureRow({ requirement_id: 'BP-BLUEPRINT-0171' })],
            [],
            [],
          ),
        'BP-BLUEPRINT-0171|backend:GET /api/v1/departments/:id',
      );
    });

    it('missing implementation authors', () => {
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [fixtureRow({ implementation_authors: [] })],
            [],
            [],
          ),
        key,
      );
    });

    it('unknown evidence category', () => {
      const bad = {
        ...fixtureEvidence('wrong_tenant'),
        category: 'vibes',
      } as never;
      expectMalformed(
        () =>
          assertDepartmentAcceptance([fixtureRow()], [bad], fixtureRegister()),
        'JEST-CASE backend/src/departments/fixture.spec.ts::wrong_tenant',
      );
    });

    it('missing receipt reference field', () => {
      const cell = {
        requirement_id: 'BP-BLUEPRINT-0171-001',
        criterion: 'BP_GLOBAL_AC_001',
        decision: 'APPLIES',
      } as never;
      expectMalformed(
        () => assertDepartmentAcceptance([fixtureRow()], [], [cell]),
        'BP-BLUEPRINT-0171-001|BP_GLOBAL_AC_001',
      );
    });

    it('unknown criterion', () => {
      const cell = {
        requirement_id: 'BP-BLUEPRINT-0171-001',
        criterion: 'SOMETHING',
        decision: 'APPLIES',
        receipt_ref: null,
      } as const;
      expectMalformed(
        () => assertDepartmentAcceptance([fixtureRow()], [], [cell as never]),
        'BP-BLUEPRINT-0171-001|SOMETHING',
      );
    });
  });

  describe('register parser', () => {
    const header =
      'schema_version,profile_id,record_kind,requirement_id,BP_GLOBAL_AC_001,BP_GLOBAL_AC_002';

    it('parses APPLIES, PENDING and N/A:<receipt> cells', () => {
      const csv = `${header}\n1,P,ATOMIC,BP-BLUEPRINT-0171-001,APPLIES,N/A:receipt-9\n1,P,ATOMIC,BP-OTHER-ROW-001,PENDING,N/A\n`;
      expect(parseDepartmentAcceptanceRegister(csv)).toEqual([
        {
          requirement_id: 'BP-BLUEPRINT-0171-001',
          criterion: 'BP_GLOBAL_AC_001',
          decision: 'APPLIES',
          receipt_ref: null,
        },
        {
          requirement_id: 'BP-BLUEPRINT-0171-001',
          criterion: 'BP_GLOBAL_AC_002',
          decision: 'NOT_APPLICABLE',
          receipt_ref: 'receipt-9',
        },
        {
          requirement_id: 'BP-OTHER-ROW-001',
          criterion: 'BP_GLOBAL_AC_001',
          decision: 'PENDING',
          receipt_ref: null,
        },
        {
          requirement_id: 'BP-OTHER-ROW-001',
          criterion: 'BP_GLOBAL_AC_002',
          decision: 'NOT_APPLICABLE',
          receipt_ref: null,
        },
      ]);
    });

    it('an unparsable register throws the typed error', () => {
      expectMalformed(() => parseDepartmentAcceptanceRegister(''), 'register');
      expectMalformed(
        () =>
          parseDepartmentAcceptanceRegister(
            `${header}\n1,P,A,BP-X-ROW-001,MAYBE,APPLIES`,
          ),
        'register line 2',
      );
      expectMalformed(
        () => parseDepartmentAcceptanceRegister(`${header}\n1,P,A`),
        'register line 2',
      );
      expectMalformed(
        () => parseDepartmentAcceptanceRegister('a,b\n1,2'),
        'register',
      );
    });
  });

  describe('report', () => {
    it('states that nothing is proposed when no row is targeted', () => {
      const verdicts = assertDepartmentAcceptance(
        [fixtureRow({ target_profile: null })],
        [],
        fixtureRegister(),
      );
      expect(renderDepartmentAcceptanceReport(verdicts)).toBe(
        DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
      );
      expect(departmentAcceptanceExitCode(verdicts)).toBe(0);
    });

    it('every verdict line carries the verdict word and reason code as text', () => {
      const verdicts = assertDepartmentAcceptance(
        [fixtureRow()],
        denialOnlyEvidence(),
        fixtureRegister(),
      );
      const lines = renderDepartmentAcceptanceReport(verdicts)
        .split('\n')
        .filter((l) => l.startsWith('| backend:'));
      expect(lines.length).toBe(verdicts[0].reasons.length);
      for (const line of lines) {
        expect(line).toContain('REJECTED');
        expect(
          DEPARTMENT_ACCEPTANCE_REASON_CODES.some((c) =>
            line.includes(`| ${c} |`),
          ),
        ).toBe(true);
        expect(line.includes('\u001b[')).toBe(false);
      }
      expect(departmentAcceptanceExitCode(verdicts)).toBe(1);
    });

    it('each reason code renders the registered copy naming the item and next action', () => {
      expect(
        departmentAcceptanceReasonCopy({
          code: 'DENIAL_ONLY_EVIDENCE',
          subject: 'success path',
        }),
      ).toBe(
        'Rejected: the only evidence is that production denies the route. Add a success-path proof and the missing adverse cases.',
      );
      expect(
        departmentAcceptanceReasonCopy({
          code: 'MISSING_ADVERSE_CATEGORY',
          subject: 'sibling school',
        }),
      ).toBe(
        'Pending: no evidence for category `sibling school`. Add an independent test and re-run.',
      );
      expect(
        departmentAcceptanceReasonCopy({
          code: 'STALE_EVIDENCE',
          subject: 'x',
        }),
      ).toBe('Pending: the test changed since it was reviewed. Re-review it.');
      for (const code of DEPARTMENT_ACCEPTANCE_REASON_CODES) {
        const copy = departmentAcceptanceReasonCopy({
          code,
          subject: 'subject-x',
        });
        expect(copy).toMatch(/^(Rejected|Pending): /);
      }
    });

    it('an evidenced row renders and exits zero', () => {
      const verdicts = assertDepartmentAcceptance(
        [fixtureRow()],
        completeEvidence(),
        fixtureRegister(),
      );
      expect(renderDepartmentAcceptanceReport(verdicts)).toContain(
        '| EVIDENCED | - |',
      );
      expect(departmentAcceptanceExitCode(verdicts)).toBe(0);
    });

    it('caps a page at 100 table rows', () => {
      const rows = Array.from({ length: 30 }, (_, i) =>
        fixtureRow({
          catalogue_operation_id: `backend:GET /api/v1/departments/r${i}`,
        }),
      );
      const verdicts = assertDepartmentAcceptance(rows, [], fixtureRegister());
      const page1 = renderDepartmentAcceptanceReport(verdicts, 1);
      const body = page1.split('\n').filter((l) => l.startsWith('| backend:'));
      expect(body).toHaveLength(100);
      expect(page1).toMatch(/^Department acceptance report, page 1 of \d+/);
      const last = renderDepartmentAcceptanceReport(verdicts, 999);
      expect(last).toMatch(/page (\d+) of \1/);
    });

    it('summarises counts per verdict and per missing category', () => {
      const verdicts = assertDepartmentAcceptance(
        [fixtureRow(), fixtureRow({ requirement_id: 'BP-OTHER-ROW-001' })],
        completeEvidence().filter((e) => e.category !== 'sibling_school'),
        [...fixtureRegister(), ...fixtureRegister('BP-OTHER-ROW-001')],
      );
      expect(summariseDepartmentAcceptance(verdicts)).toEqual({
        by_verdict: { EVIDENCED: 0, APPLICABILITY_PENDING: 2, REJECTED: 0 },
        by_missing_category: { 'sibling school': 2 },
      });
    });
  });
});
