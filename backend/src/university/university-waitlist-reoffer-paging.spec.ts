import type { Prisma } from '@prisma/client';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { reofferReleasedSeat } from './university-waitlist-response.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { matches, type Row } from './university-tertiary-prisma.spec-helper';

/*
 * INV-TRUTH-004 — the waitlist reoffer must choose the next ELIGIBLE learner
 * from the WHOLE waitlist. A single page (the former `take: 500`) silently
 * dropped everyone past rank 500. The Prisma double below honours
 * where / orderBy (array) / cursor / skip / take honestly, so the walk is
 * proven to cross pages with no drop and no duplicate.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const RELEASE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };
const pad = (n: number) => String(n).padStart(5, '0');
const learner = (n: number) => `learner-${pad(n)}`;

const cmpv = (a: unknown, b: unknown) => (a! < b! ? -1 : a! > b! ? 1 : 0);

/** where -> orderBy (object or array) -> cursor/skip -> take, as Prisma does. */
function page(rows: Row[], args: Row = {}): Row[] {
  const order = ([] as Array<Record<string, 'asc' | 'desc'>>).concat(
    (args.orderBy as never) ?? [],
  );
  let out = rows.filter((r) => matches(r, args.where as Row));
  out = [...out].sort((a, b) => {
    for (const o of order) {
      const [[key, dir]] = Object.entries(o);
      const c = cmpv(a[key], b[key]);
      if (c !== 0) return dir === 'desc' ? -c : c;
    }
    return 0;
  });
  const cursor = args.cursor as { id: string } | undefined;
  if (cursor) {
    const at = out.findIndex((r) => r.id === cursor.id);
    if (at < 0) throw new Error('cursor row not found in the ordered set');
    out = out.slice(at);
  }
  out = out.slice((args.skip as number) ?? 0);
  return args.take === undefined ? out : out.slice(0, args.take as number);
}

interface World {
  positions: Row[];
  offers: Row[];
}

function buildWorld(total: number, opts: { eligibleFrom: number }): World {
  // ranks 1..total; the first 500 already had an offer for this release,
  // everyone between 501 and eligibleFrom-1 is no longer waiting.
  const positions = Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    return {
      id: `pos-${pad(n)}`,
      ...leaf,
      offering_id: OFFERING,
      student_id: learner(n),
      rank: n,
      status: n >= opts.eligibleFrom ? 'waiting' : 'withdrawn',
    };
  });
  const offers = Array.from({ length: 500 }, (_, i) => ({
    id: `offer-${pad(i + 1)}`,
    ...leaf,
    offering_id: OFFERING,
    release_id: RELEASE,
    student_id: learner(i + 1),
    status: 'declined',
    expires_at: new Date('2026-11-01T00:00:00Z'),
  }));
  return { positions, offers };
}

function harness(world: World) {
  const positionCalls: Row[] = [];
  const created: Row[] = [];
  const updated: Row[] = [];
  const studentsAll = world.positions.map((p) => ({
    id: p.student_id,
    ...leaf,
    current_status: 'active',
    deleted_at: null,
  }));
  const tables: Record<string, Row[]> = {
    tertiary_waitlist_offers: world.offers,
    students: studentsAll,
    tertiary_course_reservations: [],
    programs: [{ id: 'prog-1', ...leaf, program_code: 'BSC-CS' }],
    student_program_enrollments: world.positions.map((p) => ({
      id: `enr-${p.id}`,
      tenant_id: TENANT,
      student_id: p.student_id,
      status: 'active',
      program_id: 'prog-1',
    })),
  };
  const delegate = (name: string) => ({
    findMany: jest.fn(async (args: Row) => {
      if (name === 'tertiary_waitlist_positions') {
        positionCalls.push(args);
        return page(world.positions, args);
      }
      return page(tables[name] ?? [], args);
    }),
    findFirst: jest.fn(
      async (args: Row) => page(tables[name] ?? [], args)[0] ?? null,
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      created.push({ table: name, ...data });
      return { id: `${name}-new`, ...data };
    }),
    updateMany: jest.fn(async (args: Row) => {
      updated.push({ table: name, ...args });
      return { count: 1 };
    }),
  });
  const cache = new Map<string, ReturnType<typeof delegate>>();
  const facts = auditFactsFake();
  const tx = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        // The chained audit fact (feature 15 FR-003): lock and append.
        if (name === '$executeRaw') return facts.$executeRaw;
        if (name === 'audit_facts') return facts.audit_facts;
        if (!cache.has(name)) cache.set(name, delegate(name));
        return cache.get(name);
      },
    },
  ) as unknown as Prisma.TransactionClient;
  return { tx, positionCalls, created, updated };
}

const context = {
  tenantId: TENANT,
  userId: 'user-1',
  organizationScope: { tenantWide: true, organizationIds: [] },
} as unknown as UniversityAuthorizationContext;

const closedOffer = {
  id: 'offer-closing',
  offering_id: OFFERING,
  student_id: 'learner-closing',
  release_id: RELEASE,
  status: 'declined',
  expires_at: new Date('2026-11-17T00:00:00Z'),
  responded_at: new Date('2026-11-18T00:00:00Z'),
  response_intent_id: 'intent-decline',
};

const reoffer = (tx: Prisma.TransactionClient) =>
  reofferReleasedSeat(
    tx,
    context,
    leaf,
    closedOffer,
    { programmeKey: 'BSC-CS', offerExpiryHours: 48 },
    new Date('2026-11-18T12:00:00Z'),
  );

describe('university-waitlist-response.helper:reofferReleasedSeat paging', () => {
  it('offers a learner at position 501 after the first 500 already had an offer', async () => {
    const world = buildWorld(1200, { eligibleFrom: 501 });
    const h = harness(world);
    const next = await reoffer(h.tx);
    expect(next?.studentId).toBe(learner(501));
    expect(
      h.created.find((c) => c.table === 'tertiary_waitlist_offers'),
    ).toMatchObject({ student_id: learner(501), release_id: RELEASE });
  });

  it('crosses pages to the first eligible learner at position 1101 when 501..1100 are ineligible', async () => {
    const world = buildWorld(1200, { eligibleFrom: 1101 });
    const h = harness(world);
    const next = await reoffer(h.tx);
    expect(next?.studentId).toBe(learner(1101));
    expect(h.updated).toEqual([
      expect.objectContaining({
        table: 'tertiary_waitlist_positions',
        where: expect.objectContaining({ student_id: learner(1101) }),
        data: { status: 'offered' },
      }),
    ]);
  });

  it('walks every position exactly once, in rank order, in full pages with a keyset cursor', async () => {
    const world = buildWorld(1200, { eligibleFrom: 1101 });
    const h = harness(world);
    await reoffer(h.tx);
    expect(h.positionCalls.map((c) => c.take)).toEqual([500, 500, 500]);
    expect(h.positionCalls[0].cursor).toBeUndefined();
    expect(h.positionCalls[1]).toMatchObject({
      cursor: { id: 'pos-00500' },
      skip: 1,
    });
    expect(h.positionCalls[2]).toMatchObject({
      cursor: { id: 'pos-01000' },
      skip: 1,
    });
    // reconstruct what the walk saw: no drop, no duplicate
    const seen = h.positionCalls.flatMap((c) =>
      page(world.positions, c).map((r) => r.id as string),
    );
    expect(seen).toHaveLength(1200);
    expect(new Set(seen).size).toBe(1200);
    expect(seen).toEqual(world.positions.map((p) => p.id));
  });

  it('returns null when nobody in the whole waitlist is eligible', async () => {
    const world = buildWorld(1200, { eligibleFrom: 99_999 });
    const h = harness(world);
    expect(await reoffer(h.tx)).toBeNull();
    expect(h.created).toEqual([]);
  });

  it('the paging double itself is honest (guards the guard)', () => {
    const rows = Array.from({ length: 7 }, (_, i) => ({
      id: `r${i}`,
      rank: 7 - i,
    }));
    const args = { orderBy: [{ rank: 'asc' }, { id: 'asc' }] };
    const a = page(rows, { ...args, take: 3 });
    const b = page(rows, {
      ...args,
      take: 3,
      cursor: { id: a[2].id },
      skip: 1,
    });
    expect([...a, ...b].map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
