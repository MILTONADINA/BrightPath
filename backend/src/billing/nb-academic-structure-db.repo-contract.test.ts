import { execFileSync } from 'child_process';
import { join } from 'path';

/**
 * STRUCT-SUBJ-002 and STRUCT-TERM-002, database half: the whole migration chain
 * is replayed into an in-process PostgreSQL and the refusals are asserted there.
 * A *.repo-contract.test.ts because it reads outside backend/ (INV-VERIFY-010).
 */

type Result = {
  rows?: Record<string, unknown>[];
  error?: string;
  code?: string;
};

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T1 = uid(1, 1);
const T2 = uid(1, 2);
const T3 = uid(1, 3);
const ORG1 = uid(2, 1);
const ORG2 = uid(2, 2);
const ORG3 = uid(2, 3);
const DRAFTER = uid(3, 1);
const APPROVER = uid(3, 2);
const DRAFT = uid(4, 1);
const DRAFT2 = uid(4, 2);
const DRAFT3 = uid(4, 3);
const GRADE = uid(9, 1);
const PERIOD1 = uid(5, 1);
const PERIOD2 = uid(5, 2);
const PERIOD3 = uid(5, 3);
const ENROLMENT = uid(6, 1);

const tenant = (id: string, n: number) =>
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
   VALUES ('${id}', 't${n}', 'school', 't${n}', 'KE')`;
const org = (id: string, tenantId: string) =>
  `INSERT INTO public.organizations (id, tenant_id, name, type)
   VALUES ('${id}', '${tenantId}', 'o', 'school')`;
const draft = (id: string, tenantId: string, orgId: string, key: string) =>
  `INSERT INTO public.subject_catalogue_drafts
     (id, tenant_id, organization_id, subject_code, is_core, base_version, reason, drafted_by, intent_id)
   VALUES ('${id}', '${tenantId}', '${orgId}', 'MATH', true, 0, 'minute', '${DRAFTER}', '${key}')`;
const intent = (
  tenantId: string,
  orgId: string,
  draftId: string,
  key: string,
  by = DRAFTER,
  core = true,
) =>
  `INSERT INTO public.subject_catalogue_draft_intents
     (tenant_id, organization_id, intent_id, draft_id, subject_code, is_core, drafted_by)
   VALUES ('${tenantId}', '${orgId}', '${key}', '${draftId}', 'MATH', ${core}, '${by}')`;
const publish = (
  tenantId: string,
  orgId: string,
  draftId: string,
  by: string,
  core = true,
) =>
  `INSERT INTO public.subject_catalogue_versions
     (tenant_id, organization_id, subject_code, is_core, version_no, draft_id, drafted_by, published_by, intent_id)
   VALUES ('${tenantId}', '${orgId}', 'MATH', ${core}, 1, '${draftId}', '${DRAFTER}', '${by}', 'p')`;
const cohortDraft = (id: string, key: string, cohort: string) =>
  `INSERT INTO public.subject_catalogue_drafts
     (id, tenant_id, organization_id, subject_code, is_core, base_version, reason, drafted_by, intent_id,
      grade_level_id, program_id, effective_from)
   VALUES ('${id}', '${T1}', '${ORG1}', 'MATH', true, 0, 'minute', '${DRAFTER}', '${key}', ${cohort})`;
// Version 1 again, beside the school-wide version 1: another series.
const cohortPublish = (cohort: string, key: string) =>
  `INSERT INTO public.subject_catalogue_versions
     (tenant_id, organization_id, subject_code, is_core, version_no, draft_id, drafted_by, published_by, intent_id,
      grade_level_id, program_id, effective_from)
   VALUES ('${T1}', '${ORG1}', 'MATH', true, 1, '${DRAFT2}', '${DRAFTER}', '${APPROVER}', '${key}', ${cohort})`;
const period = (id: string, tenantId: string, orgId: string) =>
  `INSERT INTO public.tertiary_academic_period_versions
     (id, tenant_id, organization_id, period_key, version, model, timezone, start_date, end_date,
      registration_start, registration_end, add_drop_end, exam_start, exam_end,
      result_publication_date, effective_from, intent_id, actor_id)
   VALUES ('${id}', '${tenantId}', '${orgId}', 'S1', 1, 'semester', 'UTC', '2026-01-01', '2026-05-01',
     '2025-12-01', '2025-12-20', '2026-01-10', '2026-04-01', '2026-04-10', '2026-05-10',
     '2026-01-01', '${id}', '${DRAFTER}')`;
const bind = (value: string) =>
  `UPDATE public.student_course_enrollments SET academic_period_version_id = ${value}
   WHERE id = '${ENROLMENT}'`;

const NEW_TABLES = [
  'subject_catalogue_draft_intents',
  'subject_catalogue_drafts',
  'subject_catalogue_versions',
];

const STEPS = {
  // Triggers off for the parent rows only (a school needs a profile row and
  // more, none of it under test here).
  seed: [
    'SET session_replication_role = replica',
    tenant(T1, 1),
    tenant(T2, 2),
    tenant(T3, 3),
    org(ORG1, T1),
    org(ORG2, T2),
    org(ORG3, T3),
    'SET session_replication_role = origin',
  ].join(';'),
  rls: `SELECT relname, relrowsecurity FROM pg_class
        WHERE relname IN ('${NEW_TABLES.join("','")}') ORDER BY relname`,
  grants: `SELECT t, r, p, has_table_privilege(r, 'public.' || t, p) AS held
           FROM unnest(ARRAY['${NEW_TABLES.join("','")}']) t,
                unnest(ARRAY['anon','authenticated','service_role']) r,
                unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p`,
  foreignSchool: draft(uid(4, 9), T1, ORG2, 'x'),
  draft: draft(DRAFT, T1, ORG1, 'd'),
  intents: [intent(T1, ORG1, DRAFT, 'd'), intent(T1, ORG1, DRAFT, 'd2')].join(
    ';',
  ),
  intentTwice: intent(T1, ORG1, DRAFT, 'd2'),
  intentOtherAuthor: intent(T1, ORG1, DRAFT, 'd3', APPROVER),
  intentOtherContent: intent(T1, ORG1, DRAFT, 'd3', DRAFTER, false),
  intentOtherSchool: intent(T2, ORG2, DRAFT, 'd3'),
  updateIntent: `UPDATE public.subject_catalogue_draft_intents SET intent_id = 'z'`,
  deleteIntent: `DELETE FROM public.subject_catalogue_draft_intents`,
  selfPublish: publish(T1, ORG1, DRAFT, DRAFTER),
  otherContent: publish(T1, ORG1, DRAFT, APPROVER, false),
  publish: publish(T1, ORG1, DRAFT, APPROVER),
  // STRUCT-SUBJ-007: the cohort and date columns.
  cohortDraft: cohortDraft(DRAFT2, 'c1', `'${GRADE}', NULL, '2026-01-05'`),
  twoCohorts: cohortDraft(
    uid(4, 5),
    'c2',
    `'${GRADE}', '${GRADE}', '2026-01-05'`,
  ),
  undatedCohort: cohortDraft(uid(4, 6), 'c3', `'${GRADE}', NULL, NULL`),
  otherCohort: cohortPublish(`NULL, NULL, NULL`, 'c4'),
  cohortVersion: cohortPublish(`'${GRADE}', NULL, '2026-01-05'`, 'c5'),
  updateDraft: `UPDATE public.subject_catalogue_drafts SET is_core = false`,
  updateVersion: `UPDATE public.subject_catalogue_versions SET version_no = 2`,
  deleteVersion: `DELETE FROM public.subject_catalogue_versions`,
  deleteDraft: `DELETE FROM public.subject_catalogue_drafts`,
  periods: [period(PERIOD1, T1, ORG1), period(PERIOD2, T2, ORG2)].join(';'),
  updatePeriod: `UPDATE public.tertiary_academic_period_versions SET end_date = '2026-06-01'`,
  deletePeriod: `DELETE FROM public.tertiary_academic_period_versions WHERE id = '${PERIOD1}'`,
  // Parents of the enrolment are not the subject here, so it is seeded with
  // referential checks off and then exercised with them on.
  enrolment: `SET session_replication_role = replica;
    INSERT INTO public.student_course_enrollments (id, tenant_id, student_id, course_id, status)
    VALUES ('${ENROLMENT}', '${T1}', '${uid(7, 1)}', '${uid(8, 1)}', 'enrolled');
    SET session_replication_role = origin`,
  bindForeignTenant: bind(`'${PERIOD2}'`),
  bind: bind(`'${PERIOD1}'`),
  rebind: bind(`'${PERIOD2}'`),
  unbind: bind('NULL'),
  statusChange: `UPDATE public.student_course_enrollments SET status = 'withdrawn'
    WHERE id = '${ENROLMENT}' RETURNING status, academic_period_version_id`,
  // Removing a tenant through its cascade is already refused on this chain
  // (finance_materialization_generations), so the carve-out is exercised as the
  // cascade meets it: the tenant row is gone, its records are then removed.
  thirdTenantRows: [
    'SET session_replication_role = replica',
    draft(DRAFT3, T3, ORG3, 'd3'),
    intent(T3, ORG3, DRAFT3, 'd3'),
    publish(T3, ORG3, DRAFT3, APPROVER),
    period(PERIOD3, T3, ORG3),
    `DELETE FROM public.tenants WHERE id = '${T3}'`,
    'SET session_replication_role = origin',
  ].join(';'),
  removeOrphans: [
    'subject_catalogue_versions',
    'subject_catalogue_drafts',
    'tertiary_academic_period_versions',
  ]
    .map((t) => `DELETE FROM public.${t} WHERE tenant_id = '${T3}'`)
    .join(';'),
  left: `SELECT
    (SELECT count(*)::int FROM public.subject_catalogue_draft_intents WHERE tenant_id = '${T3}') AS intents,
    (SELECT count(*)::int FROM public.subject_catalogue_versions WHERE tenant_id = '${T3}') AS versions,
    (SELECT count(*)::int FROM public.tertiary_academic_period_versions WHERE tenant_id = '${T3}') AS periods`,
};

describe('academic structure records in PostgreSQL', () => {
  let failures: { file: string }[];
  const got = {} as Record<keyof typeof STEPS, Result>;

  beforeAll(() => {
    const out = execFileSync(
      process.execPath,
      [join(__dirname, 'nb-academic-structure-pglite-runner.mjs')],
      {
        input: JSON.stringify(Object.values(STEPS)),
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    const parsed = JSON.parse(out.toString()) as {
      failures: { file: string }[];
      results: Result[];
    };
    failures = parsed.failures;
    Object.keys(STEPS).forEach((key, i) => {
      got[key as keyof typeof STEPS] = parsed.results[i];
    });
  }, 300_000);

  it('applies both migrations of this change and seeds the fixture', () => {
    expect(failures.filter((f) => f.file.startsWith('20261231000000'))).toEqual(
      [],
    );
    expect(failures.filter((f) => f.file.startsWith('202612230010'))).toEqual(
      [],
    );
    for (const key of [
      'seed',
      'draft',
      'intents',
      'publish',
      'cohortDraft',
      'cohortVersion',
      'periods',
      'enrolment',
    ] as const) {
      expect([key, got[key].error]).toEqual([key, undefined]);
    }
  });

  it('enables row security and grants client roles nothing', () => {
    expect(got.rls.rows).toEqual(
      NEW_TABLES.map((relname) => ({ relname, relrowsecurity: true })),
    );
    const held = got.grants
      .rows!.filter((row) => row.held)
      .map((row) => `${String(row.r)}:${String(row.p)}`);
    expect([...new Set(held)].sort()).toEqual([
      'service_role:INSERT',
      'service_role:SELECT',
    ]);
  });

  it.each([
    ['foreignSchool', '23503'],
    ['intentTwice', '23505'],
    ['intentOtherAuthor', '23503'],
    ['intentOtherContent', '23503'],
    ['intentOtherSchool', '23503'],
    ['updateIntent', '55000'],
    ['deleteIntent', '55000'],
    ['selfPublish', '23514'],
    ['twoCohorts', '23514'],
    ['undatedCohort', '23514'],
    ['otherCohort', '23514'],
    ['otherContent', '23503'],
    ['updateDraft', '55000'],
    ['updateVersion', '55000'],
    ['deleteVersion', '55000'],
    ['deleteDraft', '55000'],
    ['updatePeriod', '55000'],
    ['deletePeriod', '55000'],
    ['bindForeignTenant', '23503'],
    ['rebind', '55000'],
    ['unbind', '55000'],
  ] as const)('refuses %s with %s', (key, sqlstate) => {
    expect(got[key].code).toBe(sqlstate);
  });

  it('lets a bound enrolment change status and keep its version', () => {
    expect(got.bind.error).toBeUndefined();
    expect(got.statusChange.rows).toEqual([
      { status: 'withdrawn', academic_period_version_id: PERIOD1 },
    ]);
  });

  it('lets the records of a removed tenant be removed', () => {
    expect(got.thirdTenantRows.error).toBeUndefined();
    expect(got.removeOrphans.error).toBeUndefined();
    expect(got.left.rows).toEqual([{ intents: 0, versions: 0, periods: 0 }]);
  });
});
