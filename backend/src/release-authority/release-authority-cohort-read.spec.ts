import { readCohortAssignments } from './release-authority-cohort-read.helper';
import { resolveCohort } from './profile-selector.helper';

type Row = {
  id: string;
  target_key: string;
  tenant_id: string;
  school_id: string | null;
  cohort_id: string | null;
  revision: number;
  generation: bigint;
  effective_from: Date;
  effective_to: Date;
  created_at: Date;
};

const T = '00000000-0000-0000-0000-00000000000a';
const S1 = '00000000-0000-0000-0000-0000000000s1'.replace('s1', '01');
const S2 = '00000000-0000-0000-0000-000000000002';
const from = new Date('2026-01-01T00:00:00Z');
const to = new Date('2027-01-01T00:00:00Z');
const now = new Date('2026-06-01T00:00:00Z');

function row(
  i: number,
  school: string | null,
  cohort: string | null,
  gen: number,
): Row {
  return {
    id: `id-${String(i).padStart(5, '0')}`,
    target_key: 'tgt',
    tenant_id: T,
    school_id: school,
    cohort_id: cohort,
    revision: 1,
    generation: BigInt(gen),
    effective_from: from,
    effective_to: to,
    created_at: from,
  };
}

/** A faithful in-memory table: honours where (incl. generation), orderBy and take. */
function prismaOver(rows: Row[]) {
  const match = (w: Record<string, unknown>) => (r: Row) =>
    Object.entries(w).every(
      ([k, v]) => (r as Record<string, unknown>)[k] === v,
    );
  const t = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        [...rows]
          .filter(match(where))
          .sort((a, b) => Number(b.generation - a.generation))[0] ?? null,
    ),
    findMany: jest.fn(
      async ({
        where,
        take,
      }: {
        where: Record<string, unknown>;
        take: number;
      }) =>
        rows
          .filter(match(where))
          .sort((a, b) => a.id.localeCompare(b.id))
          .slice(0, take),
    ),
  };
  return { prisma: { release_authority_cohort_assignments: t } as never, t };
}

describe('OP-GATES release-authority cohort read', () => {
  it("a school with long history cannot push another scope's current assignment out of the read", async () => {
    const rows: Row[] = [];
    for (let g = 1; g <= 300; g += 1) rows.push(row(g, S2, `noisy-${g}`, g)); // 300 generations elsewhere
    rows.push(row(9001, S1, 'pilot', 5));
    rows.push(row(9002, null, 'tenant-wide', 7));
    const { prisma } = prismaOver(rows);
    const got = await readCohortAssignments(prisma, 'tgt', T, S1);
    expect(got.map((r) => r.cohort_id).sort()).toEqual([
      'pilot',
      'tenant-wide',
    ]);
    expect(resolveCohort(got, { tenant_id: T, school_id: S1 }, now)).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'pilot', revision: 1 },
    });
  });

  it('returns every row of the newest generation so a disagreement stays AMBIGUOUS', async () => {
    const rows = [row(1, S1, 'a', 3), row(2, S1, 'b', 3), row(3, S1, 'old', 2)];
    const { prisma } = prismaOver(rows);
    const got = await readCohortAssignments(prisma, 'tgt', T, S1);
    expect(got.map((r) => r.cohort_id).sort()).toEqual(['a', 'b']);
    expect(resolveCohort(got, { tenant_id: T, school_id: S1 }, now)).toEqual({
      kind: 'AMBIGUOUS',
    });
  });

  it('reads only the tenant-wide scope for an actor with no school', async () => {
    const { prisma, t } = prismaOver([
      row(1, S1, 'a', 1),
      row(2, null, 'tw', 1),
    ]);
    const got = await readCohortAssignments(prisma, 'tgt', T, null);
    expect(got.map((r) => r.cohort_id)).toEqual(['tw']);
    expect(t.findFirst).toHaveBeenCalledTimes(1);
  });
});
