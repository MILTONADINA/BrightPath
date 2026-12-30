import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import {
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  programmeDb,
  type Row,
} from '../institution-rules/academic-programme.spec-helper';
import { universityThesisSubmissions } from './university-dvc-dashboard.helper';
import { universityTestContext } from './university-test-context.spec-helper';

/*
 * STRUCT-PROG-003 (audit item J084): the DVC thesis list names a programme by
 * the version in force, read for all rows at once.
 */

const RENAMED = 'e1000000-0000-4000-8000-000000000001';
const IN_SCHOOL_B = 'e1000000-0000-4000-8000-000000000002';
const UNPUBLISHED = 'e1000000-0000-4000-8000-000000000003';
const NOT_YET = 'e1000000-0000-4000-8000-000000000004';
const ONLY_ELSEWHERE = 'e1000000-0000-4000-8000-000000000005';

const DRAFT_ELSEWHERE = 'e1000000-0000-4000-8000-000000000006';
const DRAFT_FOREIGN = 'e1000000-0000-4000-8000-000000000007';

const SCHOOL_OF: Record<string, string> = {
  [RENAMED]: SCHOOL_A,
  [IN_SCHOOL_B]: SCHOOL_B,
  [UNPUBLISHED]: SCHOOL_A,
  [NOT_YET]: SCHOOL_A,
  [ONLY_ELSEWHERE]: SCHOOL_A,
  [DRAFT_ELSEWHERE]: SCHOOL_A,
  [DRAFT_FOREIGN]: SCHOOL_A,
};

interface Publication {
  programme: string;
  no: number;
  name: string;
  from?: string;
  school?: string;
  tenant?: string;
  draftSchool?: string;
  draftTenant?: string;
}

const PUBLISHED: Publication[] = [
  // The in-force number again elsewhere, listed first: a read that lost its
  // school or tenant predicate would take one of these.
  { programme: RENAMED, no: 2, name: 'Same number, school', school: SCHOOL_B },
  { programme: RENAMED, no: 2, name: 'Same number, tenant', tenant: T2 },
  { programme: RENAMED, no: 1, name: 'First name' },
  { programme: RENAMED, no: 2, name: 'Name in force', from: '2026-01-01' },
  { programme: RENAMED, no: 3, name: 'Future name', from: '2999-01-01' },
  // Rows the database would refuse; the query must not read them either.
  { programme: RENAMED, no: 8, name: 'Other school name', school: SCHOOL_B },
  { programme: RENAMED, no: 9, name: 'Other tenant name', tenant: T2 },
  { programme: ONLY_ELSEWHERE, no: 1, name: 'Elsewhere', school: SCHOOL_B },
  { programme: IN_SCHOOL_B, no: 1, name: 'B name', school: SCHOOL_B },
  { programme: NOT_YET, no: 1, name: 'Not yet', from: '2999-01-01' },
  {
    programme: DRAFT_ELSEWHERE,
    no: 1,
    name: 'Draft of another school',
    draftSchool: SCHOOL_B,
  },
  {
    programme: DRAFT_FOREIGN,
    no: 1,
    name: 'Draft of another tenant',
    draftTenant: T2,
  },
];

function dashboard(programmeIds: string[]) {
  const key = (p: Publication) =>
    `${p.programme}-${p.no}-${p.school ?? SCHOOL_A}-${p.tenant ?? T1}`;
  const programmes = programmeDb({
    academic_programme_drafts: [
      ...PUBLISHED.map((p) => ({
        id: key(p),
        tenant_id: p.draftTenant ?? p.tenant ?? T1,
        organization_id: p.draftSchool ?? p.school ?? SCHOOL_A,
        name: p.name,
      })),
      {
        id: 'never-published',
        tenant_id: T1,
        organization_id: SCHOOL_A,
        programme_id: UNPUBLISHED,
        name: 'Drafted only',
      },
    ],
    academic_programme_versions: PUBLISHED.map((p) => ({
      id: `version-${key(p)}`,
      tenant_id: p.tenant ?? T1,
      organization_id: p.school ?? SCHOOL_A,
      programme_id: p.programme,
      version_no: p.no,
      draft_id: key(p),
      effective_from: new Date(`${p.from ?? '2025-01-01'}T00:00:00Z`),
    })),
  });
  const thesis_submissions = {
    findMany: async ({
      include,
    }: {
      include: { academic_programs: { select: Row } };
    }) =>
      Promise.all(
        programmeIds.map(async (programmeId, index) => {
          const record = selectHonouringPrisma({
            programme: {
              findUnique: () =>
                Promise.resolve({
                  name: 'Record name',
                  academic_departments: {
                    faculties: { organization_id: SCHOOL_OF[programmeId] },
                  },
                }),
            },
          });
          const find: (args: { select: Row }) => Promise<Row> =
            record.programme.findUnique;
          return {
            id: `thesis-${index}`,
            program_id: programmeId,
            students: { first_name: 'A', last_name: 'B' },
            academic_programs: await find({
              select: include.academic_programs.select,
            }),
          };
        }),
      ),
  };
  const prisma = Object.assign(programmes.prisma, { thesis_submissions });
  const reads = () =>
    [
      prisma.academic_programme_versions.groupBy,
      prisma.academic_programme_versions.findMany,
      prisma.academic_programme_drafts.findMany,
    ].reduce((sum, read) => sum + jest.mocked(read).mock.calls.length, 0);
  return { prisma, reads };
}

const namesFor = async (programmeIds: string[], school: string | null = null) =>
  (
    await universityThesisSubmissions(
      dashboard(programmeIds).prisma,
      universityTestContext(T1, 'user-1', 'admin', school),
    )
  ).map((row) => row.academic_programs.name);

describe('STRUCT-PROG-003 the DVC thesis list names the programme version in force', () => {
  it('AC5 takes the superseding publication, not the future-dated one', async () => {
    expect(await namesFor([RENAMED])).toEqual(['Name in force']);
  });

  it('AC5 takes each programme from its own school, for a tenant-wide or a school reader', async () => {
    expect(await namesFor([RENAMED, IN_SCHOOL_B])).toEqual([
      'Name in force',
      'B name',
    ]);
    expect(await namesFor([RENAMED], SCHOOL_A)).toEqual(['Name in force']);
  });

  it('AC5 reads as before without a published version of its own school in force', async () => {
    expect(await namesFor([UNPUBLISHED, NOT_YET, ONLY_ELSEWHERE])).toEqual([
      'Record name',
      'Record name',
      'Record name',
    ]);
  });

  it('AC5 reads no draft held by another school or tenant', async () => {
    expect(await namesFor([DRAFT_ELSEWHERE, DRAFT_FOREIGN])).toEqual([
      'Record name',
      'Record name',
    ]);
  });

  it('AC5 reads the versions in the same number of calls for one row or a hundred', async () => {
    const counts: number[] = [];
    for (const programmeIds of [
      [RENAMED],
      Array.from({ length: 100 }, (_, i) => (i % 2 ? RENAMED : IN_SCHOOL_B)),
    ]) {
      const { prisma, reads } = dashboard(programmeIds);
      await universityThesisSubmissions(prisma, universityTestContext(T1));
      counts.push(reads());
    }
    expect(counts).toEqual([3, 3]);
  });

  it('AC5 keeps the wire shape: the programme is its name only', async () => {
    const [row] = await universityThesisSubmissions(
      dashboard([RENAMED]).prisma,
      universityTestContext(T1),
    );
    expect(Object.keys(row.academic_programs)).toEqual(['name']);
  });

  it('AC5 reads no version when there is no thesis', async () => {
    const { prisma, reads } = dashboard([]);
    await expect(
      universityThesisSubmissions(prisma, universityTestContext(T1)),
    ).resolves.toEqual([]);
    expect(reads()).toBe(0);
  });
});
