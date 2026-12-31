import { execFileSync } from 'child_process';
import { join } from 'path';

/**
 * Feature 88 J156, database half: the whole migration chain runs in an
 * in-process PostgreSQL. A waiver names the course it is for, and each course
 * has its own history. Reads outside backend/, so *.repo-contract.test.ts.
 */
type Result = { rows?: Record<string, unknown>[]; error?: string };

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = uid(1, 1);
const SCHOOL = uid(2, 1);
const PROGRAMME = uid(5, 1);
const LEARNER = uid(9, 1);
const EVIDENCE = uid(10, 1);
const FIRST = uid(10, 2);

const fact = (over: Record<string, string | number | null>) => {
  const row: Record<string, string | number | null> = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'prerequisite_waiver',
    programme_id: PROGRAMME,
    subject_id: LEARNER,
    subject_person_id: uid(9, 2),
    criterion: 'MATH',
    version: 1,
    policy_id: uid(11, 2),
    state: 'accepted',
    effective_from: '2026-01-01Z',
    effective_to: '2099-01-01Z',
    reason: 'r',
    evidence_references: '{x}',
    rule_version: 1,
    rule_course_key: 'PHYS',
    evidence_id: EVIDENCE,
    actor_id: uid(3, 1),
    request: 'x',
    ...over,
  };
  const values = Object.values(row).map((v) =>
    v === null ? 'NULL' : typeof v === 'number' ? v : `'${v}'`,
  );
  return `INSERT INTO public.university_qualification_facts (${Object.keys(row).join(',')}) VALUES (${values.join(',')})`;
};
const achievement = {
  family: 'achievement',
  policy_id: uid(11, 1),
  source_kind: 'published_result',
  source_id: 's',
  source_version: 1,
  passed: 'true',
  transfer_corrected: 'false',
  grade_state: 'published',
  rule_version: null,
  evidence_id: null,
};
const policy = (n: number, family: string) =>
  `INSERT INTO public.university_qualification_policies
     (id, tenant_id, organization_id, family, programme_id, version, codes, effective_from,
      effective_to, reason, evidence_references, actor_id, intent_id, request, draft_id)
   VALUES ('${uid(11, n)}','${TENANT}','${SCHOOL}','${family}','${PROGRAMME}',1,'{MATH}',
      '2026-01-01Z','2099-01-01Z','r','{x}','${uid(3, 1)}','p${n}','x','${uid(12, n)}')`;

const STEPS = {
  // Triggers and parent checks off for the parent rows only.
  seed: [
    'SET session_replication_role = replica',
    `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ('${TENANT}','t','school','t','KE')`,
    `INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ('${SCHOOL}','${TENANT}','a','school')`,
    `INSERT INTO public.academic_programs (id, tenant_id, department_id, name, code, program_type, duration_years, total_credits, is_active)
       VALUES ('${PROGRAMME}','${TENANT}','${uid(7, 1)}','p','P','degree',3.0,360,true)`,
    policy(1, 'achievement'),
    policy(2, 'prerequisite_waiver'),
    'SET session_replication_role = origin',
  ].join(';'),
  evidence: fact({
    ...achievement,
    id: EVIDENCE,
    rule_course_key: '',
    intent_id: 'e',
  }),
  achievementWithCourse: fact({
    ...achievement,
    criterion: 'BIO',
    intent_id: 'e2',
  }),
  waiverWithoutCourse: fact({ rule_course_key: '', intent_id: 'none' }),
  waiverWithBlankCourse: fact({ rule_course_key: '  ', intent_id: 'blank' }),
  first: fact({ id: FIRST, intent_id: 'w1' }),
  otherCourse: fact({ rule_course_key: 'CHEM', intent_id: 'w2' }),
  sameCourseAgain: fact({ intent_id: 'w3' }),
  crossCourseSuccessor: fact({
    rule_course_key: 'CHEM',
    version: 2,
    supersedes_id: FIRST,
    intent_id: 'w4',
  }),
  successor: fact({
    version: 2,
    supersedes_id: FIRST,
    state: 'revoked',
    intent_id: 'w5',
  }),
  stored: `SELECT rule_course_key, version, state FROM public.university_qualification_facts
           WHERE family = 'prerequisite_waiver' ORDER BY rule_course_key, version`,
};

describe('qualification records in PostgreSQL', () => {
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
    expect(
      parsed.failures.filter((f) =>
        f.file.includes('university_qualification'),
      ),
    ).toEqual([]);
    Object.keys(STEPS).forEach((key, i) => {
      got[key as keyof typeof STEPS] = parsed.results[i];
    });
  }, 300_000);

  it('keeps one history per course', () => {
    for (const key of [
      'seed',
      'evidence',
      'first',
      'otherCourse',
      'successor',
    ] as const)
      expect([key, got[key].error]).toEqual([key, undefined]);
    expect(got.stored.rows).toEqual([
      { rule_course_key: 'CHEM', version: 1, state: 'accepted' },
      { rule_course_key: 'PHYS', version: 1, state: 'accepted' },
      { rule_course_key: 'PHYS', version: 2, state: 'revoked' },
    ]);
  });
  it.each([
    ['achievementWithCourse', /check constraint/],
    ['waiverWithoutCourse', /check constraint/],
    ['waiverWithBlankCourse', /check constraint/],
    ['sameCourseAgain', /uq_qualification_fact_version/],
    ['crossCourseSuccessor', /QUALIFICATION_LINEAGE_CONFLICT/],
  ] as const)('refuses %s', (key, message) => {
    expect(got[key].error).toMatch(message);
  });
});
