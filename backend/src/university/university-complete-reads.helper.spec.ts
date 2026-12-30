import type { Prisma } from '@prisma/client';
import {
  readOfferingSections,
  readReservedHolders,
  readWaitlistOffers,
  readWaitlistPositions,
} from './university-complete-reads.helper';
import { loadRegistrationSources } from './university-registration-sources.helper';
import { waitlistEligibility } from './university-waitlist.helper';

const leaf = { tenant_id: 't1', organization_id: 'o1' };
const PAGE = 500;

/** A findMany that serves `total` id-ordered rows honouring take / cursor / skip. */
function pagedFindMany(
  total: number,
  extra: (i: number) => object = () => ({}),
) {
  const all = Array.from({ length: total }, (_, i) => ({
    id: `id-${String(i).padStart(5, '0')}`,
    ...extra(i),
  }));
  return jest.fn(
    async (args: { take: number; cursor?: { id: string }; skip?: number }) => {
      const start = args.cursor
        ? all.findIndex((r) => r.id === args.cursor!.id) + (args.skip ?? 0)
        : 0;
      return all.slice(start, start + args.take);
    },
  );
}

describe('university complete reads (INV-TRUTH-004)', () => {
  const cases: Array<[string, string, (tx: never) => Promise<unknown[]>]> = [
    [
      'waitlist positions',
      'tertiary_waitlist_positions',
      (tx) => readWaitlistPositions(tx, leaf, 'off'),
    ],
    [
      'waitlist offers',
      'tertiary_waitlist_offers',
      (tx) => readWaitlistOffers(tx, leaf, 'off', 'rel'),
    ],
    [
      'reserved holders',
      'tertiary_course_reservations',
      (tx) => readReservedHolders(tx, 't1', 'off'),
    ],
    [
      'offering sections',
      'tertiary_offering_sections',
      (tx) => readOfferingSections(tx, leaf, 'off'),
    ],
  ];

  it.each(cases)(
    'exhausts every page of %s without dropping a row',
    async (_name, model, read) => {
      const findMany = pagedFindMany(PAGE * 2 + 37);
      const rows = await read({ [model]: { findMany } } as never);
      expect(rows).toHaveLength(PAGE * 2 + 37);
      expect(new Set(rows.map((r) => (r as { id: string }).id)).size).toBe(
        PAGE * 2 + 37,
      );
      expect(findMany).toHaveBeenCalledTimes(3);
      for (const [args] of findMany.mock.calls) expect(args.take).toBe(PAGE);
      expect(findMany.mock.calls[1][0]).toMatchObject({ skip: 1 });
    },
  );

  it('throws at the ceiling instead of truncating', async () => {
    const findMany = jest.fn(async () =>
      Array.from({ length: PAGE }, (_, i) => ({ id: `x${Math.random()}${i}` })),
    );
    await expect(
      readWaitlistPositions(
        { tertiary_waitlist_positions: { findMany } } as never,
        leaf,
        'off',
      ),
    ).rejects.toThrow(/ceiling/);
  });
});

describe('university bounded reads pass an exact take', () => {
  it('waitlistEligibility bounds the students read by the positions', async () => {
    const students = { findMany: jest.fn().mockResolvedValue([]) };
    const reservations = { findMany: jest.fn().mockResolvedValue([]) };
    await waitlistEligibility(
      { students, tertiary_course_reservations: reservations } as never,
      leaf,
      'off',
      'prog',
      [
        { student_id: 's1', status: 'waiting' },
        { student_id: 's2', status: 'waiting' },
      ],
    );
    expect(students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2 }),
    );
    expect(reservations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: PAGE }),
    );
  });

  it('loadRegistrationSources walks multi-page held reservations and bounds the rest', async () => {
    const held = pagedFindMany(PAGE + 3, (i) => ({ offering_id: `off-${i}` }));
    const offerings = { findMany: jest.fn().mockResolvedValue([]) };
    const versions = { findMany: jest.fn().mockResolvedValue([]) };
    const publications = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };
    const evidence = { count: jest.fn().mockResolvedValue(0) };
    const tx = {
      tertiary_course_reservations: { findMany: held },
      course_offerings: offerings,
      tertiary_policy_facts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      tertiary_registration_policies: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      tertiary_catalogue_publications: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      tertiary_achievement_evidence: evidence,
      tertiary_course_versions: versions,
      tertiary_offering_publications: publications,
    } as unknown as Prisma.TransactionClient;
    const result = await loadRegistrationSources(
      tx,
      leaf,
      'stu',
      { academic_year_id: 'ay', semester: 1 },
      [],
      new Date(),
    );
    expect(held).toHaveBeenCalledTimes(2);
    expect(offerings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: PAGE + 3 }),
    );
    expect(publications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 0 }),
    );
    expect(versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: PAGE }),
    );
    expect(result.held).toHaveLength(0);
  });
});
