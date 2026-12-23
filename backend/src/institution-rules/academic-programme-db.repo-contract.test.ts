import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * STRUCT-PROG-001/002/005, database half: the whole migration chain is replayed
 * into an in-process PostgreSQL and the refusals are asserted there. A
 * *.repo-contract.test.ts because it reads outside backend/ (INV-VERIFY-010).
 */

type Result = {
  rows?: Record<string, unknown>[];
  error?: string;
  code?: string;
};

const root = join(__dirname, '../../..');
const MIGRATIONS = [
  '20261223225300_academic_programme_versions.sql',
  '20261223225400_programme_version_programme_record.sql',
];
const sqlOf = (file: string) =>
  readFileSync(join(root, 'supabase/migrations', file), 'utf8');
/** The count query exactly as written down for the owner. */
const countQuery = /```sql\n([\s\S]*?)```/.exec(
  readFileSync(
    join(root, 'docs/evidence/nb-academic-structure-r2-trace.md'),
    'utf8',
  ),
)![1];

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T1 = uid(1, 1);
const T2 = uid(1, 2);
const T3 = uid(1, 3);
const ORG1 = uid(2, 1);
const ORG1B = uid(2, 4);
const ORG2 = uid(2, 2);
const ORG3 = uid(2, 3);
const DRAFTER = uid(3, 1);
const APPROVER = uid(3, 2);
const DRAFT = uid(4, 1);
const PROGRAMME = uid(5, 1);
const PROGRAMME2 = uid(5, 2);
const PROGRAMME3 = uid(5, 3);

const tenant = (id: string, n: number) =>
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
   VALUES ('${id}', 't${n}', 'school', 't${n}', 'KE')`;
const org = (id: string, tenantId: string, name: string) =>
  `INSERT INTO public.organizations (id, tenant_id, name, type)
   VALUES ('${id}', '${tenantId}', '${name}', 'school')`;
const department = (n: number, tenantId: string, orgId: string) =>
  `INSERT INTO public.faculties (id, tenant_id, organization_id, faculty_name, faculty_code)
   VALUES ('${uid(6, n)}', '${tenantId}', '${orgId}', 'f', 'F${n}');
   INSERT INTO public.academic_departments (id, tenant_id, faculty_id, name, code)
   VALUES ('${uid(7, n)}', '${tenantId}', '${uid(6, n)}', 'd', 'D${n}')`;
const record = (id: string, tenantId: string, n: number) =>
  `INSERT INTO public.academic_programs
     (id, tenant_id, department_id, name, code, program_type, duration_years, total_credits,
      coordinator_id, accreditation_status, accreditation_body, is_active)
   VALUES ('${id}', '${tenantId}', '${uid(7, n)}', 'p', 'P${n}', 'degree', 3.0, 360,
      NULL, NULL, NULL, true)`;
const draft = (
  id: string,
  tenantId: string,
  orgId: string,
  programme: string,
  key: string,
) =>
  `INSERT INTO public.academic_programme_drafts
     (id, tenant_id, organization_id, programme_id, department_id, code, name, program_type,
      duration_years, total_credits, is_offered, effective_from, base_version, reason,
      drafted_by, intent_id, intent_digest)
   VALUES ('${id}', '${tenantId}', '${orgId}', '${programme}', '${uid(7, 1)}', 'P1', 'p', 'degree',
      3.0, 360, true, '2026-01-01Z', 0, 'minute', '${DRAFTER}', '${key}', 'x')`;
const publish = (
  tenantId: string,
  orgId: string,
  draftId: string,
  programme: string,
  by: string,
  draftedBy = DRAFTER,
) =>
  `INSERT INTO public.academic_programme_versions
     (tenant_id, organization_id, programme_id, version_no, draft_id, drafted_by, published_by,
      effective_from, intent_id)
   VALUES ('${tenantId}', '${orgId}', '${programme}', 1, '${draftId}', '${draftedBy}', '${by}',
      '2026-01-01Z', 'p')`;
const curriculum = `INSERT INTO public.curriculum_rule_versions
    (tenant_id, organization_id, programme_id, version_no, duration, credit, grading,
     practical, attachment, source_document_ref, intent_id, intent_digest, created_by)
  VALUES ('${T1}', '${ORG1}', '${PROGRAMME}', 1, '{}', '{}', '{}', '{}', '{}', 'doc',
     '${uid(8, 1)}', 'x', '${DRAFTER}')`;
/** Today's writer shape: no academic_program_id. */
const tertiary = (key: string, column = '', value = '') =>
  `INSERT INTO public.tertiary_programme_versions
     (tenant_id, organization_id, programme_key, version, effective_from, intent_id, actor_id${column})
   VALUES ('${T1}', '${ORG1}', '${key}', 1, '2026-01-01', '${key}', '${DRAFTER}'${value})`;

const TABLES = ['academic_programme_drafts', 'academic_programme_versions'];
const asReplica = (...steps: string[]) =>
  [
    'SET session_replication_role = replica',
    ...steps,
    'SET session_replication_role = origin',
  ].join(';');

const STEPS = {
  // Triggers off for the parent rows only; none of them is under test here.
  seed: asReplica(
    tenant(T1, 1),
    tenant(T2, 2),
    tenant(T3, 3),
    org(ORG1, T1, 'a'),
    org(ORG1B, T1, 'b'),
    org(ORG2, T2, 'c'),
    org(ORG3, T3, 'd'),
    department(1, T1, ORG1),
    department(2, T2, ORG2),
    department(3, T3, ORG3),
  ),
  rls: `SELECT relname, relrowsecurity FROM pg_class
        WHERE relname IN ('${TABLES.join("','")}') ORDER BY relname`,
  grants: `SELECT r, p, has_table_privilege(r, 'public.' || t, p) AS held
           FROM unnest(ARRAY['${TABLES.join("','")}']) t,
                unnest(ARRAY['anon','authenticated','service_role']) r,
                unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p`,
  foreignSchool: draft(uid(4, 9), T1, ORG2, PROGRAMME, 'x'),
  draft: draft(DRAFT, T1, ORG1, PROGRAMME, 'd'),
  noRecord: publish(T1, ORG1, DRAFT, PROGRAMME, APPROVER),
  // What the publication does first: the record, written as the service role.
  record: `SET ROLE service_role; ${record(PROGRAMME, T1, 1)}; RESET ROLE`,
  selfPublish: publish(T1, ORG1, DRAFT, PROGRAMME, DRAFTER),
  siblingSchool: publish(T1, ORG1B, DRAFT, PROGRAMME, APPROVER),
  // The drafter publishing their own draft under another drafter's name.
  misstatedDrafter: publish(T1, ORG1, DRAFT, PROGRAMME, DRAFTER, APPROVER),
  publish: `SET ROLE service_role; ${publish(T1, ORG1, DRAFT, PROGRAMME, APPROVER)}; RESET ROLE`,
  curriculum,
  updateDraft: `UPDATE public.academic_programme_drafts SET name = 'z'`,
  updateVersion: `UPDATE public.academic_programme_versions SET version_no = 2`,
  deleteVersion: `DELETE FROM public.academic_programme_versions`,
  deleteDraft: `DELETE FROM public.academic_programme_drafts`,
  deleteProgramme: `DELETE FROM public.academic_programs WHERE id = '${PROGRAMME}'`,
  otherRecord: record(PROGRAMME2, T2, 2),
  legacyVersion: tertiary('OLD'),
  foreignProgramme: tertiary('X', ', academic_program_id', `, '${PROGRAMME2}'`),
  filedVersion: tertiary('NEW', ', academic_program_id', `, '${PROGRAMME}'`),
  stored: `SELECT programme_key, academic_program_id
           FROM public.tertiary_programme_versions ORDER BY programme_key`,
  count: countQuery,
  // Removing a tenant through its cascade is already refused on this chain
  // (finance_materialization_generations), so the carve-out is exercised as the
  // cascade meets it: the tenant row is gone, its records are then removed.
  thirdTenant: asReplica(
    record(PROGRAMME3, T3, 3),
    draft(uid(4, 3), T3, ORG3, PROGRAMME3, 'd3'),
    publish(T3, ORG3, uid(4, 3), PROGRAMME3, APPROVER),
    `DELETE FROM public.tenants WHERE id = '${T3}'`,
  ),
  removeOrphans: [...TABLES]
    .reverse()
    .map((t) => `DELETE FROM public.${t} WHERE tenant_id = '${T3}'`)
    .join(';'),
};

describe('academic programme records in PostgreSQL', () => {
  let failures: { file: string }[];
  const got = {} as Record<keyof typeof STEPS, Result>;

  beforeAll(() => {
    const out = execFileSync(
      process.execPath,
      [join(__dirname, '../billing/nb-academic-structure-pglite-runner.mjs')],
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

  it('applies both migrations and accepts the publication path', () => {
    expect(failures.filter((f) => MIGRATIONS.includes(f.file))).toEqual([]);
    for (const key of [
      'seed',
      'draft',
      'record',
      'publish',
      'otherRecord',
    ] as const) {
      expect([key, got[key].error]).toEqual([key, undefined]);
    }
  });

  it('lets institution rules reference a published programme', () => {
    expect(got.curriculum.error).toBeUndefined();
  });

  it('enables row security and grants client roles nothing', () => {
    expect(got.rls.rows).toEqual(
      TABLES.map((relname) => ({ relname, relrowsecurity: true })),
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
    ['foreignSchool', '23514'],
    ['noRecord', '23514'],
    ['selfPublish', '23514'],
    ['siblingSchool', '23514'],
    ['misstatedDrafter', '23503'],
    ['updateDraft', '55000'],
    ['updateVersion', '55000'],
    ['deleteVersion', '55000'],
    ['deleteDraft', '55000'],
    ['deleteProgramme', '23503'],
    ['foreignProgramme', '23503'],
  ] as const)('refuses %s with %s', (key, sqlstate) => {
    expect(got[key].code).toBe(sqlstate);
  });

  it('keeps a version written as today and counts it for the owner', () => {
    expect(got.stored.rows).toEqual([
      { programme_key: 'NEW', academic_program_id: PROGRAMME },
      { programme_key: 'OLD', academic_program_id: null },
    ]);
    expect(got.count.rows).toEqual([
      {
        tenant_id: T1,
        organization_id: ORG1,
        versions_without_programme: 1,
        programme_keys: 1,
      },
    ]);
  });

  it('writes no row of its own', () => {
    for (const file of MIGRATIONS) {
      expect(sqlOf(file)).not.toMatch(/^\s*(INSERT|UPDATE|DELETE|TRUNCATE)\b/m);
    }
  });

  it('lets the records of a removed tenant be removed', () => {
    expect(got.thirdTenant.error).toBeUndefined();
    expect(got.removeOrphans.error).toBeUndefined();
  });
});
