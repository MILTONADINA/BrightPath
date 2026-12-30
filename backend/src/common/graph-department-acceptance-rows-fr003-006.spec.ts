/**
 * BPA-DEPARTMENT-ACCEPTANCE row anchors: one describe block per spec row id of
 * features/feature-12-department-acceptance.md (FR-003, FR-004, FR-005,
 * FR-006), including the CI report wrapper of API Requirements
 * "CI invocation".
 *
 * Asserts only behaviour the spec states. Test-only ids and category names,
 * never school data. Clause: INV-VERIFY-091.
 */
import { readFileSync } from 'fs';
import { relative, resolve } from 'path';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  AcceptanceVerdict,
  ApplicabilityRow,
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
  DEPARTMENT_ADVERSE_CATEGORY_LABELS,
  DepartmentAcceptanceReasonCode,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
} from './graph-department-acceptance-policy-helper';
import {
  DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
  DEPARTMENT_ACCEPTANCE_REGISTER_PATH,
  runDepartmentAcceptanceCli,
  runDepartmentAcceptanceReport,
} from './graph-department-acceptance-report-runner';
import {
  DEPARTMENT_ACCEPTANCE_TASKS_PATH,
  parseImplementationBoundaries,
} from './graph-department-acceptance-boundary.helper';
import {
  GIT_CHANGED_PATHS_ARGS,
  GIT_IDENTITY_FORMAT,
  gitCommitIdentitySource,
  resolveDepartmentRows,
  type DepartmentAtomicRowInput,
} from './graph-department-acceptance-identity.helper';
import {
  FIXTURE_CRITERIA,
  FIXTURE_D2_PATH,
  FIXTURE_D3_PATH,
  FIXTURE_D4_PATH,
  FIXTURE_OPERATION,
  FIXTURE_REQUIREMENT,
  IMPLEMENTATION_AUTHOR_A,
  completeEvidence,
  fixtureEvidence,
  fixtureRegister,
  fixtureRow,
  fixtureTasksJson,
} from './graph-department-acceptance.fixtures';

// Paths are repository-relative ('backend/...'); they resolve from this
// package root so the canonical backend-only mount reads the same files.
const BACKEND_ROOT = resolve(__dirname, '..', '..');
const readRepo = (rel: string): string =>
  readFileSync(resolve(BACKEND_ROOT, relative('backend', rel)), 'utf8');

/**
 * The 12 BLUEPRINT.md 5.3 categories, keyed by constant value, with the exact
 * wording of FR-003 / INV-VERIFY-091 ("where enabled" is the offline rule).
 */
const BLUEPRINT_5_3_CATEGORIES: ReadonlyArray<
  [DepartmentAdverseCategory, string]
> = [
  ['wrong_tenant', 'wrong tenant'],
  ['sibling_school', 'sibling school'],
  ['wrong_resource_or_relationship', 'wrong resource or relationship'],
  ['role_title_confusion', 'role-title confusion'],
  ['stale_or_revoked_authority', 'stale or revoked authority'],
  ['duplicate_or_concurrent_transition', 'duplicate or concurrent transition'],
  ['offline_restart_or_conflict', 'offline restart or conflict'],
  ['sensitive_field_disclosure', 'sensitive-field disclosure'],
  ['file_provider_or_money_failure', 'file/provider/money failure'],
  ['correction_or_appeal', 'correction or appeal'],
  ['retention_or_deletion', 'retention or deletion'],
  ['manual_recovery', 'rehearsed manual recovery'],
];

const runOne = (
  row: DepartmentAtomicRow,
  evidence: EvidenceItem[],
  register: readonly ApplicabilityRow[] = fixtureRegister(),
): AcceptanceVerdict => {
  const verdicts = assertDepartmentAcceptance([row], evidence, register);
  expect(verdicts).toHaveLength(1);
  return verdicts[0];
};

const subjectsOf = (
  v: AcceptanceVerdict,
  code: DepartmentAcceptanceReasonCode,
): string[] =>
  v.reasons
    .filter((r) => r.code === code)
    .map((r) => r.subject)
    .sort();

const codesOf = (v: AcceptanceVerdict): DepartmentAcceptanceReasonCode[] => [
  ...new Set(v.reasons.map((r) => r.code)),
];

const label = (c: DepartmentAdverseCategory): string =>
  DEPARTMENT_ADVERSE_CATEGORY_LABELS[c];

const rowKey = (row: DepartmentAtomicRow): string =>
  `${row.requirement_id}|${row.catalogue_operation_id}`;

function expectMalformed(run: () => unknown, key: string): void {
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
  expect(ex.code).toBe('VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT');
  expect(ex.details).toMatchObject({ row_key: key });
}

/** Complete evidence with one item replaced (same category) by `replacement`. */
const replaceItem = (
  category: DepartmentAdverseCategory | 'success_path',
  replacement: Partial<EvidenceItem>,
): EvidenceItem[] =>
  completeEvidence().map((e) =>
    e.category === category ? fixtureEvidence(category, replacement) : e,
  );

describe('FR-003', () => {
  it('BP-BLUEPRINT-0171-001 FR-003: adverse cases cover at minimum the 12 BLUEPRINT.md 5.3 categories, each one required, with offline exempt only where not enabled', () => {
    // The frozen required list is exactly the 12 categories, each labelled.
    expect(Object.isFrozen(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES)).toBe(
      true,
    );
    expect([...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES].sort()).toEqual(
      BLUEPRINT_5_3_CATEGORIES.map(([key]) => key).sort(),
    );
    for (const [category] of BLUEPRINT_5_3_CATEGORIES) {
      expect(label(category).length).toBeGreaterThan(0);
      // Each category is required: without it the row is pending, named.
      const verdict = runOne(
        fixtureRow(),
        completeEvidence().filter((e) => e.category !== category),
      );
      expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
      expect(verdict.reasons).toEqual([
        { code: 'MISSING_ADVERSE_CATEGORY', subject: label(category) },
      ]);
    }
    expect(runOne(fixtureRow(), completeEvidence())).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });

    // "Where enabled": offline is NOT_APPLICABLE only with a receipt citing
    // the row's online-only target profile; otherwise it stays required.
    const noOffline = completeEvidence().filter(
      (e) => e.category !== 'offline_restart_or_conflict',
    );
    const offlineCell = (receipt_ref: string | null): ApplicabilityRow => ({
      requirement_id: FIXTURE_REQUIREMENT,
      criterion: 'offline_restart_or_conflict',
      decision: 'NOT_APPLICABLE',
      receipt_ref,
    });
    const row = fixtureRow();
    expect(
      runOne(row, noOffline, [
        ...fixtureRegister(),
        offlineCell(`receipt online-only ${row.target_profile}`),
      ]),
    ).toMatchObject({ verdict: 'EVIDENCED', reasons: [] });
    expect(
      runOne(row, noOffline, [
        ...fixtureRegister(),
        offlineCell('receipt for another profile'),
      ]).reasons,
    ).toEqual([
      {
        code: 'NOT_APPLICABLE_WITHOUT_RECEIPT',
        subject: label('offline_restart_or_conflict'),
      },
      {
        code: 'MISSING_ADVERSE_CATEGORY',
        subject: label('offline_restart_or_conflict'),
      },
    ]);

    // Every other category stays required: a NOT_APPLICABLE decision with a
    // receipt (even one citing the online-only profile) exempts none of them.
    for (const [category] of BLUEPRINT_5_3_CATEGORIES) {
      if (category === 'offline_restart_or_conflict') continue;
      const cell: ApplicabilityRow = {
        requirement_id: FIXTURE_REQUIREMENT,
        criterion: category,
        decision: 'NOT_APPLICABLE',
        receipt_ref: `receipt online-only ${row.target_profile}`,
      };
      expect(
        runOne(
          row,
          completeEvidence().filter((e) => e.category !== category),
          [...fixtureRegister(), cell],
        ),
      ).toMatchObject({
        verdict: 'APPLICABILITY_PENDING',
        reasons: [
          { code: 'MISSING_ADVERSE_CATEGORY', subject: label(category) },
        ],
      });
    }
  });

  it('the frozen adverse-category constant holds exactly the 12 BLUEPRINT.md 5.3 categories', () => {
    expect(Object.isFrozen(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES)).toBe(
      true,
    );
    expect(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).toHaveLength(12);
    expect([...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES].sort()).toEqual(
      BLUEPRINT_5_3_CATEGORIES.map(([key]) => key).sort(),
    );
    expect(new Set(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).size).toBe(12);
  });

  it('the constant cannot be weakened at runtime', () => {
    const list: string[] = DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES as never;
    expect(() => list.pop()).toThrow(TypeError);
    expect(() => list.push('extra')).toThrow(TypeError);
    expect(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).toHaveLength(12);
  });

  it('every category has a plain-language label for the report', () => {
    expect(
      Array.from(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES).length,
    ).toBeGreaterThan(0);
    for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
      expect(typeof label(category)).toBe('string');
      expect(label(category).length).toBeGreaterThan(0);
    }
  });

  it.each(BLUEPRINT_5_3_CATEGORIES)(
    'omitting evidence for %s yields MISSING_ADVERSE_CATEGORY naming its label',
    (category) => {
      const evidence = completeEvidence().filter(
        (e) => e.category !== category,
      );
      const verdict = runOne(fixtureRow(), evidence);

      expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
      expect(verdict.reasons).toEqual([
        { code: 'MISSING_ADVERSE_CATEGORY', subject: label(category) },
      ]);
    },
  );

  it('with every category evidenced and every criterion decided the row is EVIDENCED', () => {
    expect(runOne(fixtureRow(), completeEvidence())).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });
  });
});

describe('FR-004', () => {
  it('BP-BLUEPRINT-0171-001 FR-004: success-path and adverse proofs are separate artifacts: one test anchor serving both roles counts for neither, a denial never satisfies the success path and a success-path proof never satisfies an adverse category', () => {
    // Separate artifacts: the success-path test anchor resubmitted as the
    // wrong-tenant adverse proof counts for neither role, so the row is not
    // EVIDENCED and names both gaps; distinct anchors are EVIDENCED.
    const successAnchor = fixtureEvidence('success_path').test_anchor;
    const reused = runOne(
      fixtureRow(),
      replaceItem('wrong_tenant', { test_anchor: successAnchor }),
    );
    expect(reused.verdict).not.toBe('EVIDENCED');
    expect(reused.verdict).toBe('REJECTED');
    expect(reused.reasons).toEqual([
      { code: 'DENIAL_ONLY_EVIDENCE', subject: 'success path' },
      { code: 'MISSING_SUCCESS_PATH', subject: 'success path' },
      { code: 'MISSING_ADVERSE_CATEGORY', subject: label('wrong_tenant') },
    ]);
    const distinct = completeEvidence();
    expect(new Set(distinct.map((e) => e.test_anchor)).size).toBe(
      distinct.length,
    );
    expect(runOne(fixtureRow(), distinct)).toMatchObject({
      verdict: 'EVIDENCED',
      reasons: [],
    });

    // A denial in the success-path slot: rejected as denial-only, while the
    // adverse proofs still count for their own categories.
    const denial = runOne(
      fixtureRow(),
      replaceItem('success_path', { asserted_outcome: 'DENIED' }),
    );
    expect(denial.verdict).toBe('REJECTED');
    expect(codesOf(denial)).toEqual([
      'DENIAL_ONLY_EVIDENCE',
      'MISSING_SUCCESS_PATH',
    ]);
    expect(subjectsOf(denial, 'MISSING_ADVERSE_CATEGORY')).toEqual([]);

    // Adverse items asserting ALLOWED cannot stand in for the success path.
    const adverseOnly = completeEvidence()
      .filter((e) => e.category !== 'success_path')
      .map((e) => ({ ...e, asserted_outcome: 'ALLOWED' as const }));
    expect(codesOf(runOne(fixtureRow(), adverseOnly))).toContain(
      'MISSING_SUCCESS_PATH',
    );

    // Vice versa: a success-path item never clears an adverse category.
    const successForTenant = [
      ...completeEvidence().filter((e) => e.category !== 'wrong_tenant'),
      fixtureEvidence('success_path', {
        test_anchor:
          'JEST-CASE backend/src/departments/fixture.spec.ts::wrong tenant succeeds',
        reviewed_digest: 'sha256:success-wrong-tenant',
        current_digest: 'sha256:success-wrong-tenant',
      }),
    ];
    expect(runOne(fixtureRow(), successForTenant).reasons).toEqual([
      { code: 'MISSING_ADVERSE_CATEGORY', subject: label('wrong_tenant') },
    ]);

    // One artifact cannot claim both roles: a cross-tagged item is malformed.
    const anchor =
      'JEST-CASE backend/src/departments/fixture.spec.ts::tagged both';
    const tagged: EvidenceItem = {
      ...fixtureEvidence('wrong_tenant', { test_anchor: anchor }),
      category: 'success_path',
    };
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [fixtureRow()],
          [...completeEvidence(), tagged],
          fixtureRegister(),
        ),
      anchor,
    );
  });

  it('a denial (DENIED) item never satisfies the success path: DENIAL_ONLY_EVIDENCE and REJECTED', () => {
    const evidence = replaceItem('success_path', {
      asserted_outcome: 'DENIED',
    });
    const verdict = runOne(fixtureRow(), evidence);

    expect(verdict.verdict).toBe('REJECTED');
    expect(codesOf(verdict)).toEqual([
      'DENIAL_ONLY_EVIDENCE',
      'MISSING_SUCCESS_PATH',
    ]);
    // The adverse proofs are still counted for their own categories.
    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual([]);
  });

  it('an adverse item that asserts ALLOWED does not satisfy the success path either', () => {
    const evidence = completeEvidence()
      .filter((e) => e.category !== 'success_path')
      .map((e) => ({ ...e, asserted_outcome: 'ALLOWED' as const }));
    const verdict = runOne(fixtureRow(), evidence);

    expect(verdict.verdict).not.toBe('EVIDENCED');
    expect(codesOf(verdict)).toContain('MISSING_SUCCESS_PATH');
  });

  it('a SUCCESS_PATH item never clears an adverse category', () => {
    const evidence = [
      ...completeEvidence().filter((e) => e.category !== 'wrong_tenant'),
      fixtureEvidence('success_path', {
        test_anchor:
          'JEST-CASE backend/src/departments/fixture.spec.ts::wrong tenant succeeds',
        reviewed_digest: 'sha256:success-wrong-tenant',
        current_digest: 'sha256:success-wrong-tenant',
      }),
    ];
    const verdict = runOne(fixtureRow(), evidence);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(verdict.reasons).toEqual([
      { code: 'MISSING_ADVERSE_CATEGORY', subject: label('wrong_tenant') },
    ]);
  });

  it('a success-path item tagged with an adverse category is malformed input naming its anchor', () => {
    const anchor =
      'JEST-CASE backend/src/departments/fixture.spec.ts::tagged success';
    const tagged = {
      ...fixtureEvidence('success_path', { test_anchor: anchor }),
      category: 'wrong_tenant' as const,
    };
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [fixtureRow()],
          [...completeEvidence(), tagged],
          fixtureRegister(),
        ),
      anchor,
    );
  });

  it('an adverse item tagged with the success_path category is malformed input naming its anchor', () => {
    const anchor =
      'JEST-CASE backend/src/departments/fixture.spec.ts::tagged adverse';
    const tagged: EvidenceItem = {
      ...fixtureEvidence('wrong_tenant', { test_anchor: anchor }),
      category: 'success_path',
    };
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [fixtureRow()],
          [...completeEvidence(), tagged],
          fixtureRegister(),
        ),
      anchor,
    );
  });
});

describe('FR-005', () => {
  const SELF = { author: IMPLEMENTATION_AUTHOR_A };
  const REVOKED = { author_authority: 'REVOKED' as const };

  it("BP-BLUEPRINT-0171-001 FR-005: the validator receives each row's implementation authors as an input read from the commit identities of its own D3/D4 change (a named commit must change a D3/D4 write path the task catalogue declares for the row's requirement, be a non-merge commit in HEAD's history, and is never a free-text field), marks evidence by any of them NOT_INDEPENDENT, and a category whose only evidence is NOT_INDEPENDENT stays APPLICABILITY_PENDING", () => {
    // A fake git object store. `own` is the row's D3 change by the
    // implementer; `other` is a real commit by someone else that changes only
    // a D2 path; `merge` is a merge commit (diff-tree lists nothing without
    // -m); `unmerged` changes the boundary but is not in HEAD's history.
    const sha = 'b'.repeat(40);
    const other = 'd'.repeat(40);
    const merge = 'e'.repeat(40);
    const unmerged = 'f'.repeat(40);
    const store: Record<
      string,
      { show: string; paths: string[]; inHead: boolean }
    > = {
      [sha]: {
        show: 'Implementer@Example.org\u0000ci@example.org\u0000session-1\u0000session-2\n',
        paths: ['backend/src/departments/README.md', FIXTURE_D3_PATH],
        inHead: true,
      },
      [other]: {
        show: 'reviewer@example.org\u0000reviewer@example.org\n',
        paths: [FIXTURE_D2_PATH],
        inHead: true,
      },
      [merge]: {
        show: 'reviewer@example.org\u0000reviewer@example.org\n',
        paths: [],
        inHead: true,
      },
      [unmerged]: {
        show: 'reviewer@example.org\u0000reviewer@example.org\n',
        paths: [FIXTURE_D4_PATH],
        inHead: false,
      },
    };
    const gitCalls: string[][] = [];
    const runGit = (args: readonly string[]): string => {
      gitCalls.push([...args]);
      if (args[0] === 'merge-base') {
        if (args[3] !== 'HEAD' || !store[args[2]]?.inHead) {
          throw new Error('not an ancestor');
        }
        return '';
      }
      // Only a commit object answers; git refuses to peel a blob or tree.
      const last = args[args.length - 1];
      const commit = store[last.replace(/\^\{commit\}$/, '')];
      if (!last.endsWith('^{commit}') || !commit) {
        throw new Error('unknown revision');
      }
      return args[0] === 'show' ? commit.show : `${commit.paths.join('\n')}\n`;
    };
    const source = gitCommitIdentitySource(runGit);
    const boundaries = parseImplementationBoundaries(fixtureTasksJson());
    const boundary = boundaries.get(FIXTURE_REQUIREMENT)!;
    // The boundary is the D3 and D4 write paths, never the D2 one.
    expect(boundary).toEqual([FIXTURE_D4_PATH, FIXTURE_D3_PATH]);
    const identities = [
      'claude-session:session-1',
      'claude-session:session-2',
      'commit-author:implementer@example.org',
      'commit-committer:ci@example.org',
    ];
    expect(source(`commit:${sha}`, boundary)).toEqual(identities);
    expect(gitCalls).toEqual([
      ['show', '-s', GIT_IDENTITY_FORMAT, `${sha}^{commit}`],
      [...GIT_CHANGED_PATHS_ARGS, `${sha}^{commit}`],
      ['merge-base', '--is-ancestor', sha, 'HEAD'],
    ]);
    // Bound to the row's own D3/D4 change: another author's real commit
    // outside the boundary, a merge and an unmerged commit resolve to nothing.
    expect(source(`commit:${other}`, boundary)).toEqual([]);
    expect(source(`commit:${merge}`, boundary)).toEqual([]);
    expect(source(`commit:${unmerged}`, boundary)).toEqual([]);
    expect(source(`commit:${sha}`, [FIXTURE_D2_PATH])).toEqual([]);

    const input: DepartmentAtomicRowInput = {
      ...toInput(fixtureRow()),
      implementation_refs: [`commit:${sha}`],
    };
    const [row] = resolveDepartmentRows([input], source, boundaries);
    expect(row.implementation_authors).toEqual(identities);

    // Evidence written by any of those identities is NOT_INDEPENDENT; a
    // category whose only evidence is not independent stays pending.
    for (const author of identities) {
      const evidence = replaceItem('sibling_school', { author });
      const anchor = evidence.find(
        (e) => e.category === 'sibling_school',
      )!.test_anchor;
      const verdict = runOne(row, evidence);
      expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
      expect(subjectsOf(verdict, 'NOT_INDEPENDENT')).toEqual([anchor]);
      expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual([
        label('sibling_school'),
      ]);
    }
    // An independent reviewer's evidence clears the row.
    expect(runOne(row, completeEvidence())).toMatchObject({
      verdict: 'EVIDENCED',
    });

    // Through the CI report: the row names commits; its authors come from git.
    const csv = registerCsv();
    const run = (
      rows: readonly object[],
      evidence: EvidenceItem[],
      tasksJson: string | null = fixtureTasksJson(),
    ) =>
      runDepartmentAcceptanceReport({
        registerCsv: csv,
        rowsJson: JSON.stringify(rows),
        evidenceJson: JSON.stringify(evidence),
        mode: 'blocking',
        identitySource: source,
        tasksJson,
      });
    expect(run([input], completeEvidence()).exitCode).toBe(0);
    const selfAuthored = run(
      [input],
      replaceItem('manual_recovery', { author: identities[0] }),
    );
    expect(selfAuthored.exitCode).toBe(1);
    expect(selfAuthored.stdout).toContain('| NOT_INDEPENDENT |');

    // Never from a free-text field, never another change: a row that supplies
    // its own authors, names no commit, names anything but an exact commit, a
    // commit git cannot show, or a real commit that is not its own D3/D4
    // change (outside the boundary, a merge, not in HEAD), or whose
    // requirement has no D3/D4 boundary, is malformed input naming the row
    // key; no verdict is printed.
    const key = rowKey(fixtureRow());
    const refused: object[] = [
      { ...input, implementation_authors: ['commit-author:someone-else'] },
      { ...input, implementation_refs: [] },
      { ...input, implementation_refs: undefined },
      { ...input, implementation_refs: ['implementer@example.org'] },
      { ...input, implementation_refs: [`commit:${sha.toUpperCase()}`] },
      { ...input, implementation_refs: [`commit:${'c'.repeat(40)}`] },
      { ...input, implementation_refs: [`commit:${other}`] },
      { ...input, implementation_refs: [`commit:${merge}`] },
      { ...input, implementation_refs: [`commit:${unmerged}`] },
      { ...input, implementation_refs: [`commit:${sha}`, `commit:${other}`] },
    ];
    for (const bad of refused) {
      expect(run([bad], completeEvidence())).toEqual({
        stdout: `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT ${key}`,
        exitCode: DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
      });
    }
    const otherReq = { ...input, requirement_id: 'BP-BLUEPRINT-0999-001' };
    expect(run([otherReq], completeEvidence())).toEqual({
      stdout: `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT BP-BLUEPRINT-0999-001|${FIXTURE_OPERATION}`,
      exitCode: DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
    });
    // The refusal names why, and git is never asked about a row that has no
    // D3/D4 boundary.
    const problem = (
      rowInput: DepartmentAtomicRowInput,
      calls: string[][] = [],
    ): unknown => {
      try {
        resolveDepartmentRows(
          [rowInput],
          (ref, b) => {
            calls.push([ref, ...b]);
            return source(ref, b);
          },
          boundaries,
        );
      } catch (err) {
        return (err as DomainException).details?.problem;
      }
      return 'resolved';
    };
    const noBoundaryCalls: string[][] = [];
    expect(problem(otherReq, noBoundaryCalls)).toBe(
      'no D3/D4 implementation boundary for the requirement',
    );
    expect(noBoundaryCalls).toEqual([]);
    expect(
      problem({ ...input, implementation_refs: [`commit:${other}`] }),
    ).toBe(`commit:${other} is not a D3/D4 change of this row`);
    // Without the task catalogue no boundary is known: fail closed.
    expect(run([input], completeEvidence(), null)).toEqual({
      stdout: 'VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT tasks',
      exitCode: DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
    });
    // With no identity source injected nothing resolves: fail closed.
    expect(
      runDepartmentAcceptanceReport({
        registerCsv: csv,
        rowsJson: JSON.stringify([input]),
        evidenceJson: JSON.stringify(completeEvidence()),
        mode: 'blocking',
        tasksJson: fixtureTasksJson(),
      }).exitCode,
    ).toBe(DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE);
  });

  it.each([
    ['an implementation author', SELF],
    ['a revoked reviewer', REVOKED],
  ])(
    'FR-005: adverse evidence written by %s is NOT_INDEPENDENT and leaves that category pending',
    (_who, override) => {
      const evidence = replaceItem('sibling_school', override);
      const anchor = evidence.find(
        (e) => e.category === 'sibling_school',
      )!.test_anchor;
      const verdict = runOne(fixtureRow(), evidence);

      expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
      expect(subjectsOf(verdict, 'NOT_INDEPENDENT')).toEqual([anchor]);
      expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual([
        label('sibling_school'),
      ]);
      expect(codesOf(verdict).sort()).toEqual([
        'MISSING_ADVERSE_CATEGORY',
        'NOT_INDEPENDENT',
      ]);
    },
  );

  it('FR-005: success-path evidence written by an implementation author leaves the success path pending', () => {
    const evidence = replaceItem('success_path', SELF);
    const verdict = runOne(fixtureRow(), evidence);

    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(codesOf(verdict).sort()).toEqual([
      'MISSING_SUCCESS_PATH',
      'NOT_INDEPENDENT',
    ]);
  });

  it('FR-005: any member of implementation_authors, not only the first, makes evidence not independent', () => {
    const second = 'commit-author:implementer-b';
    const row = fixtureRow({
      implementation_authors: [IMPLEMENTATION_AUTHOR_A, second],
    });
    const verdict = runOne(
      row,
      replaceItem('manual_recovery', { author: second }),
    );

    expect(subjectsOf(verdict, 'MISSING_ADVERSE_CATEGORY')).toEqual([
      label('manual_recovery'),
    ]);
    expect(subjectsOf(verdict, 'NOT_INDEPENDENT')).toHaveLength(1);
  });

  it('FR-005: an independent item for the same category clears it even beside a self-authored one', () => {
    const selfAuthored = fixtureEvidence('sibling_school', {
      ...SELF,
      test_anchor:
        'JEST-CASE backend/src/departments/fixture.spec.ts::self sibling',
    });
    const verdict = runOne(fixtureRow(), [...completeEvidence(), selfAuthored]);

    expect(verdict).toMatchObject({ verdict: 'EVIDENCED', reasons: [] });
  });

  it.each([
    ['missing', undefined],
    ['empty', []],
    ['holding an empty identity', ['']],
  ])(
    'FR-005: implementation_authors %s throws the typed malformed-input error naming the row key',
    (_case, authors) => {
      const row: DepartmentAtomicRow = {
        ...fixtureRow(),
        implementation_authors: authors,
      } as never;
      expectMalformed(
        () =>
          assertDepartmentAcceptance(
            [row],
            completeEvidence(),
            fixtureRegister(),
          ),
        rowKey(fixtureRow()),
      );
    },
  );
});

// -------------------------------------------------------------------- FR-006

const HELPER_PATH =
  'backend/src/common/graph-department-acceptance-policy-helper.ts';
const WRAPPER_PATH = 'backend/scripts/department-acceptance-report.ts';
const RUNNER_PATH =
  'backend/src/common/graph-department-acceptance-report-runner.ts';

const registerCsv = (decision = 'APPLIES'): string =>
  [
    ['requirement_id', ...FIXTURE_CRITERIA].join(','),
    [FIXTURE_REQUIREMENT, ...FIXTURE_CRITERIA.map(() => decision)].join(','),
  ].join('\n');

/** The one D3/D4 commit of the fixture row; its author is implementer A. */
const FIXTURE_COMMIT = `commit:${'a'.repeat(40)}`;
const fixtureIdentities = (ref: string): readonly string[] =>
  ref === FIXTURE_COMMIT ? [IMPLEMENTATION_AUTHOR_A] : [];

/** A validator row as the CI report receives it: commits, never authors. */
const toInput = (row: DepartmentAtomicRow): DepartmentAtomicRowInput => ({
  requirement_id: row.requirement_id,
  catalogue_operation_id: row.catalogue_operation_id,
  acceptance_ids: row.acceptance_ids,
  implementation_refs: [FIXTURE_COMMIT],
  target_profile: row.target_profile,
});

const report = (
  rows: readonly object[] | null,
  evidence: EvidenceItem[] | null,
  mode: 'report-only' | 'blocking',
  csv = registerCsv(),
) =>
  runDepartmentAcceptanceReport({
    registerCsv: csv,
    rowsJson: rows === null ? null : JSON.stringify(rows),
    evidenceJson: evidence === null ? null : JSON.stringify(evidence),
    mode,
    identitySource: fixtureIdentities,
    tasksJson: fixtureTasksJson(),
  });

const jsonLines = (stdout: string): Array<Record<string, unknown>> =>
  stdout
    .split('\n')
    .filter((l) => l.startsWith('{'))
    .map((l) => JSON.parse(l) as Record<string, unknown>);

describe('FR-006 (the whole-row proof reads docs/ and is graph-department-acceptance-fr006.repo-contract.test.ts)', () => {
  it('FR-006: the frozen constant JSDoc in the helper cites INV-VERIFY-091', () => {
    const source = readRepo(HELPER_PATH);
    const decl = source.indexOf(
      'export const DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES',
    );
    expect(decl).toBeGreaterThan(0);
    const before = source.slice(0, decl);
    const jsdoc = before.slice(before.lastIndexOf('/**'));
    expect(jsdoc.trimEnd().endsWith('*/')).toBe(true);
    expect(jsdoc).toContain('INV-VERIFY-091');
    expect(source).toMatch(
      /DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES = Object\.freeze\(/,
    );
  });

  it('FR-006: the CI wrapper and its runner cite INV-VERIFY-091 and FR-006, and use no DB, network or environment', () => {
    for (const path of [WRAPPER_PATH, RUNNER_PATH]) {
      const source = readRepo(path);
      expect(source).toContain('INV-VERIFY-091');
      expect(source).toContain('FR-006');
      expect(source).not.toMatch(
        /process\.env|@prisma\/client|PrismaService|https?:\/\/|\bfetch\(/,
      );
    }
    expect(readRepo(WRAPPER_PATH)).toContain('runDepartmentAcceptanceCli');
  });

  it('no rows proposed: prints the nothing-to-check message and exits 0 in both modes', () => {
    for (const mode of ['report-only', 'blocking'] as const) {
      const result = report(null, null, mode);
      expect(result.stdout.split('\n')[0]).toBe(
        DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
      );
      expect(result.exitCode).toBe(0);
      expect(result.stdout).not.toContain('| catalogue_operation_id |');
    }
  });

  it('all evidenced: the table says so, one structured line per row, summary counts, exit 0 when blocking', () => {
    const result = report(
      [toInput(fixtureRow())],
      completeEvidence(),
      'blocking',
    );

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(
      '| catalogue_operation_id | requirement_id | verdict | reason | next action |',
    );
    expect(result.stdout).toContain(
      `| ${FIXTURE_OPERATION} | ${FIXTURE_REQUIREMENT} | EVIDENCED | - | All evidence is present. |`,
    );
    const lines = jsonLines(result.stdout);
    expect(
      lines.filter((l) => l.event === 'department_acceptance.row'),
    ).toEqual([
      {
        event: 'department_acceptance.row',
        catalogue_operation_id: FIXTURE_OPERATION,
        verdict: 'EVIDENCED',
        missing_categories: [],
      },
    ]);
    expect(
      lines.find((l) => l.event === 'department_acceptance.summary'),
    ).toMatchObject({
      by_verdict: { EVIDENCED: 1, APPLICABILITY_PENDING: 0, REJECTED: 0 },
      by_missing_category: {},
    });
  });

  it('pending: one line per missing category, missing categories logged without test source text', () => {
    const evidence = completeEvidence().filter(
      (e) =>
        e.category !== 'sibling_school' && e.category !== 'manual_recovery',
    );
    const blocking = report([toInput(fixtureRow())], evidence, 'blocking');
    const reportOnly = report([toInput(fixtureRow())], evidence, 'report-only');

    expect(blocking.exitCode).toBe(1);
    expect(reportOnly.exitCode).toBe(0);
    expect(reportOnly.stdout).toBe(
      blocking.stdout.replace('"mode":"blocking"', '"mode":"report-only"'),
    );
    expect(
      blocking.stdout.match(/\| MISSING_ADVERSE_CATEGORY \|/g),
    ).toHaveLength(2);
    expect(blocking.stdout).toContain('`sibling school`');
    expect(blocking.stdout).toContain('`rehearsed manual recovery`');
    const lines = jsonLines(blocking.stdout);
    const row = lines.find((l) => l.event === 'department_acceptance.row')!;
    expect(row).toMatchObject({ verdict: 'APPLICABILITY_PENDING' });
    expect(row.missing_categories).toEqual([
      'rehearsed manual recovery',
      'sibling school',
    ]);
    for (const l of lines) expect(JSON.stringify(l)).not.toContain('JEST-CASE');
    expect(
      lines.find((l) => l.event === 'department_acceptance.summary'),
    ).toMatchObject({
      by_verdict: { EVIDENCED: 0, APPLICABILITY_PENDING: 1, REJECTED: 0 },
      by_missing_category: {
        'rehearsed manual recovery': 1,
        'sibling school': 1,
      },
    });
  });

  it('rejected: a denial-only row blocks admission in blocking mode and only reports in report-only mode', () => {
    const evidence = replaceItem('success_path', {
      asserted_outcome: 'DENIED',
    });
    const blocking = report([toInput(fixtureRow())], evidence, 'blocking');

    expect(blocking.exitCode).toBe(1);
    expect(blocking.stdout).toContain('| REJECTED | DENIAL_ONLY_EVIDENCE |');
    expect(
      report([toInput(fixtureRow())], evidence, 'report-only').exitCode,
    ).toBe(0);
  });

  it('a row not targeted at any profile is not being admitted and never blocks', () => {
    const result = report(
      [toInput(fixtureRow({ target_profile: null }))],
      [],
      'blocking',
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout.split('\n')[0]).toBe(
      DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
    );
  });

  it.each(['report-only', 'blocking'] as const)(
    'malformed input in %s mode prints only the typed error code and row key, no table, and exits 2',
    (mode) => {
      const bad = { ...fixtureRow(), implementation_authors: [] };
      const result = report([bad], completeEvidence(), mode);

      expect(result.exitCode).toBe(DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE);
      expect(result.stdout).toBe(
        `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT ${rowKey(fixtureRow())}`,
      );
    },
  );

  it('an unparsable register, rows file or evidence file is malformed input named by its role', () => {
    const base = {
      rowsJson: null,
      evidenceJson: null,
      mode: 'blocking' as const,
    };
    expect(runDepartmentAcceptanceReport({ ...base, registerCsv: '' })).toEqual(
      {
        stdout: 'VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT register',
        exitCode: 2,
      },
    );
    expect(
      runDepartmentAcceptanceReport({
        ...base,
        registerCsv: registerCsv(),
        rowsJson: '{',
      }),
    ).toEqual({
      stdout: 'VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT rows',
      exitCode: 2,
    });
    expect(
      runDepartmentAcceptanceReport({
        ...base,
        registerCsv: registerCsv(),
        evidenceJson: '{}',
      }),
    ).toEqual({
      stdout: 'VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT evidence',
      exitCode: 2,
    });
  });

  describe('CLI arguments', () => {
    const files: Record<string, string> = {
      [DEPARTMENT_ACCEPTANCE_REGISTER_PATH]: registerCsv(),
      [DEPARTMENT_ACCEPTANCE_TASKS_PATH]: fixtureTasksJson(),
      'rows.json': JSON.stringify([toInput(fixtureRow())]),
      'partial.json': JSON.stringify(
        completeEvidence().filter((e) => e.category !== 'wrong_tenant'),
      ),
    };
    const readText = (path: string): string => {
      if (!(path in files)) throw new Error('ENOENT');
      return files[path];
    };

    it('defaults to report-only and no rows', () => {
      const result = runDepartmentAcceptanceCli([], readText);
      expect(result.exitCode).toBe(0);
      expect(result.stdout.split('\n')[0]).toBe(
        DEPARTMENT_ACCEPTANCE_NO_ROWS_MESSAGE,
      );
    });

    it('reads --rows and --evidence; --mode=blocking returns the verdict exit code', () => {
      const argv = ['--rows', 'rows.json', '--evidence=partial.json'];
      const cli = (args: string[]) =>
        runDepartmentAcceptanceCli(args, readText, fixtureIdentities);
      expect(cli(argv).exitCode).toBe(0);
      expect(cli([...argv, '--mode=blocking']).exitCode).toBe(1);
      expect(cli([...argv, '--mode', 'report-only']).exitCode).toBe(0);
    });

    it.each([
      [['--mode=strict'], 'arguments'],
      [['--unknown'], 'arguments'],
      [['--rows'], 'arguments'],
      [['--page=0'], 'arguments'],
      [['--rows', 'missing.json'], 'rows'],
      [['--evidence', 'missing.json'], 'evidence'],
    ])('%j is malformed input named %s and exits 2', (argv, key) => {
      expect(runDepartmentAcceptanceCli(argv, readText)).toEqual({
        stdout: `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT ${key}`,
        exitCode: 2,
      });
    });

    it('a missing register is malformed input named register', () => {
      expect(
        runDepartmentAcceptanceCli([], () => {
          throw new Error('ENOENT');
        }),
      ).toEqual({
        stdout: 'VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT register',
        exitCode: 2,
      });
    });
  });
});
