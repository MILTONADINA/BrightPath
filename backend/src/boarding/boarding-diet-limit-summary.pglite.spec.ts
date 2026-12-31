// Feature 06 FR-014 DL-5 on a real PostgreSQL engine (PGlite in a child
// process): the SQL under test is the exact statement the catering dietary view
// emits. A clinical record with a dietary note is present for every case, so a
// view that reads it shows it.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingCateringService } from './boarding-catering.service';

const RUNNER = join(__dirname, 'boarding-diet-limits.pglite-runner.mjs');
const T = '10000000-0000-4000-8000-000000000001';
const OTHER_T = '10000000-0000-4000-8000-000000000002';
const ORG_A = '20000000-0000-4000-8000-000000000001';
const ORG_B = '20000000-0000-4000-8000-000000000002';
const id = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// learner n: [n, tenant, school, deleted]
const LEARNERS: [number, string, string, boolean][] = [
  [1, T, ORG_A, false],
  [2, T, ORG_A, false],
  [3, T, ORG_A, true],
  [4, T, ORG_B, false],
  [5, OTHER_T, ORG_A, false],
];
// [tenant, school, learner, text, withdrawn]
const DECLARED: [string, string, number, string, boolean][] = [
  [T, ORG_A, 1, 'No pork', false],
  [T, ORG_A, 1, 'no pork', false],
  [T, ORG_A, 2, 'No pork', false],
  [T, ORG_A, 2, 'Halal', true],
  [T, ORG_A, 3, 'Withdrawn learner limit', false],
  [T, ORG_B, 4, 'Vegetarian', false],
  [OTHER_T, ORG_A, 5, 'Other tenant limit', false],
  // Declared to a school the learner is no longer in.
  [T, ORG_B, 1, 'Former school limit', false],
];

const DDL = [
  `CREATE TABLE public.students (id uuid, tenant_id uuid,
     organization_id uuid, deleted_at timestamptz);`,
  `CREATE TABLE public.medical_records (tenant_id uuid, student_id uuid,
     special_dietary_requirements text);`,
  `CREATE TABLE public.boarding_diet_limits (tenant_id uuid,
     organization_id uuid, student_id uuid, diet_limit varchar(100),
     withdrawn_at timestamptz);`,
  ...LEARNERS.map(
    ([n, tenant, school, deleted]) =>
      `INSERT INTO public.students VALUES ('${id(n)}', '${tenant}', '${school}', ${deleted ? 'now()' : 'NULL'});
       INSERT INTO public.medical_records VALUES ('${tenant}', '${id(n)}', 'CLINICAL ONLY');`,
  ),
  ...DECLARED.map(
    ([tenant, school, n, text, withdrawn]) =>
      `INSERT INTO public.boarding_diet_limits VALUES ('${tenant}', '${school}', '${id(n)}', '${text}', ${withdrawn ? 'now()' : 'NULL'});`,
  ),
].join('\n');

// 101 learners in one school, each with a different limit; the 101st, whose text
// sorts last, has the peanut allergy.
const CROWD = Array.from({ length: 101 }, (_, i) => {
  const n = 1000 + i;
  const text =
    i === 100 ? 'no peanuts' : `allergy ${String(i + 1).padStart(3, '0')}`;
  return `INSERT INTO public.students VALUES ('${id(n)}', '${T}', '${ORG_A}', NULL);
    INSERT INTO public.boarding_diet_limits VALUES ('${T}', '${ORG_A}', '${id(n)}', '${text}', NULL);`;
});
const CROWD_DDL = [DDL, ...CROWD].join('\n');

interface Statement {
  text: string;
  values: unknown[];
}

/** Runs the real service read, each of its statements on PGlite. */
async function dietView(organizationIds?: string[], ddl = DDL) {
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: ({ text, values }: Statement) => {
      const out = execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify({ ddl, text, values }),
        encoding: 'utf8',
        timeout: 60_000,
      });
      return Promise.resolve(JSON.parse(out) as unknown);
    },
  }) as PrismaService;
  const view = await new BoardingCateringService(
    prisma,
  ).listDietaryRequirements(
    T,
    organizationIds ? { tenantWide: false, organizationIds } : undefined,
  );
  return view.map((row) => [row.type.toLowerCase(), row.count]);
}

describe('FR-014 DL-5 the catering dietary view', () => {
  jest.setTimeout(120_000);

  it('counts distinct live learners per current declaration in one school', async () => {
    await expect(dietView([ORG_A])).resolves.toEqual([['no pork', 2]]);
  });

  it('covers both schools of the tenant for a tenant-wide actor and no other tenant', async () => {
    await expect(dietView()).resolves.toEqual([
      ['no pork', 2],
      ['vegetarian', 1],
    ]);
  });

  it('keeps the 101st limit: the allergy of the 101st learner is not cut off', async () => {
    const view = await dietView([ORG_A], CROWD_DDL);
    expect(view).toContainEqual(['no peanuts', 1]);
    // 101 crowd limits and 'No pork' from the shared seed, which ranks first.
    expect(view).toHaveLength(102);
    expect(view[0]).toEqual(['no pork', 2]);
  });
});
