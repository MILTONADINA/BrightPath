import { registerForEventTx as f49RegisterForEventTx } from './alumni-registration.helper';
import { nextSettlementStep as f49NextSettlementStep } from '../alumni-outcomes/alumni-restriction.helper';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaService } from '../prisma/prisma.service';

const T = 'tenant-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('AlumniEventsService — @db.Date upcoming boundary', () => {
  let service: AlumniEventsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      alumni_events: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      alumni: { count: jest.fn().mockResolvedValue(0) },
      // FR-006: overview totals read the contribution-family finance index.
      alumni_contribution_families: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
    };
    prisma.alumni.groupBy = jest.fn().mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniEventsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AlumniEventsService);
  });

  afterEach(() => jest.clearAllMocks());

  // Locking test for the @db.Date off-by-one fix: event_date is a calendar date
  // stored at UTC midnight, so an "upcoming" filter must use the start of the
  // tenant-local day (which INCLUDES today's events), not the current INSTANT
  // `new Date()` (which would exclude an event dated today once the clock passes
  // midnight). With a UTC tenant the gte boundary sits exactly at UTC midnight.
  it('findAllEvents({ upcoming }) filters from start-of-tenant-day, including today', async () => {
    await service.findAllEvents(T, { upcoming: true }, TENANT_WIDE);
    const where = prisma.alumni_events.findMany.mock.calls.at(-1)[0].where;
    const gte: Date = where.event_date.gte;
    expect(gte).toBeInstanceOf(Date);
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(gte.getUTCSeconds()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
    expect(prisma.tenants.findUnique).toHaveBeenCalled();
    expect(prisma.alumni_events.findMany.mock.calls.at(-1)[0].include).toEqual({
      _count: {
        select: {
          alumni_event_registrations: {
            where: { tenant_id: T },
          },
        },
      },
    });
  });

  it('scopes registration counts to the event organizer school', async () => {
    await service.findAllEvents(T, undefined, {
      tenantWide: false,
      organizationIds: ['school-a'],
    });
    expect(prisma.alumni_events.findMany.mock.calls.at(-1)[0].include).toEqual({
      _count: {
        select: {
          alumni_event_registrations: {
            where: {
              tenant_id: T,
              alumni: {
                is: {
                  tenant_id: T,
                  students: { is: { organization_id: { in: ['school-a'] } } },
                },
              },
            },
          },
        },
      },
    });
  });

  it('getAlumniStats counts upcoming events from start-of-tenant-day', async () => {
    await service.getAlumniStats(T, TENANT_WIDE);
    const upcomingCall = prisma.alumni_events.count.mock.calls.at(-1)[0];
    const gte: Date = upcomingCall.where.event_date.gte;
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
  });

  it('feature-44 FR-006 / US-44.3: overview totals sum only finance-proved settled contributions, never LEGACY_UNVERIFIED claims', async () => {
    prisma.alumni_contribution_families.findMany.mockResolvedValueOnce([
      {
        id: 'f-1',
        finance_settlement_id: 's-1',
        restricted_allocation_id: null,
        mandate_id: null,
        correction_id: null,
      },
    ]);
    prisma.alumni_contribution_families.count.mockResolvedValueOnce(1);
    const stats = await service.getAlumniStats(T, TENANT_WIDE);
    // Only settled finance families are scanned; legacy rows are only counted.
    expect(
      prisma.alumni_contribution_families.findMany.mock.calls.at(-1)[0].where,
    ).toEqual({
      tenant_id: T,
      family: 'finance',
      state: 'RECEIVED_SETTLED',
      leaf_organization_id: { not: null },
    });
    expect(
      prisma.alumni_contribution_families.count.mock.calls.at(-1)[0].where,
    ).toEqual({ tenant_id: T, family: 'LEGACY_UNVERIFIED' });
    // The finance port is unconfigured in this build: nothing is proved, so
    // nothing is summed and both claims are reported as unproved.
    expect(stats).toMatchObject({
      totalContributions: 0,
      totalContributionAmount: '0.00',
      contributionCurrency: null,
      mixedCurrency: false,
      contributionAmountsByCurrency: [],
      contributionUnprovedCount: 2,
    });
  });
});

// ===========================================================================
// addContribution — F0565 (over-broad duplicate key silently drops a real
// donation) and F0566 (unlocked read-then-write double-counts a donation).
//
// The duplicate check is exercised against an in-memory table with a Prisma-
// shaped `where` matcher, so these assert the QUERY ACTUALLY SELECTS the right
// rows rather than that some particular object literal was passed.
// ===========================================================================
const ALUMNI = 'alumni-77';
const DB_TODAY = new Date('2026-08-18T00:00:00.000Z');
const GIFT_DATE = new Date('2026-08-18T00:00:00.000Z');

type Row = Record<string, unknown>;

/** Minimal Prisma `where` evaluator: undefined filters are dropped, `{ gte }` is
 *  a range, Dates compare by instant, everything else is strict equality. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([column, filter]) => {
    if (filter === undefined) return true;
    const actual = row[column];
    if (filter !== null && typeof filter === 'object' && 'gte' in filter) {
      const gte = (filter as { gte: Date }).gte;
      return Number(actual as Date) >= Number(gte);
    }
    if (filter instanceof Date)
      return Number(actual as Date) === Number(filter);
    return actual === filter;
  });
}

function makeDb(rows: Row[]) {
  let seq = 0;
  const tx = {
    $queryRaw: jest.fn(async (query: unknown) => {
      const sql = JSON.stringify(query);
      if (/CURRENT_DATE/.test(sql)) return [{ today: '2026-08-18' }];
      return [{ id: ALUMNI }];
    }),
    alumni_contributions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          rows.find((row) => matches(row, where)) ?? null,
      ),
      // Emulates what Postgres stores for this route: absent nullable columns
      // land as NULL, an absent contribution_date takes the CURRENT_DATE default.
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row: Row = {
          id: `written-${++seq}`,
          tenant_id: data.tenant_id,
          alumni_id: data.alumni_id,
          contribution_type: data.contribution_type,
          description: data.description,
          contribution_date: data.contribution_date ?? DB_TODAY,
          currency: data.currency ?? null,
          purpose: data.purpose ?? null,
          payment_method: data.payment_method ?? null,
          created_at: new Date(),
        };
        rows.push(row);
        return row;
      }),
    },
  };
  const prisma: any = {
    alumni: { findFirst: jest.fn().mockResolvedValue({ id: ALUMNI }) },
    $transaction: jest.fn((cb: any) => cb(tx)),
    // Root-client twins: the fixed path must never touch these.
    $queryRaw: jest.fn(),
    alumni_contributions: { findFirst: jest.fn(), create: jest.fn() },
  };
  return { prisma, tx, rows };
}

async function makeService(prisma: unknown): Promise<AlumniEventsService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      AlumniEventsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const service = module.get(AlumniEventsService);
  const addContribution = service.addContribution.bind(service);
  service.addContribution = ((data, scope = TENANT_WIDE) =>
    addContribution(data, scope)) as AlumniEventsService['addContribution'];
  return service;
}

/** A financial gift of 100 KES to the library fund, recorded 5s ago. */
function kesGift(overrides: Row = {}): Row {
  return {
    id: 'fixture-kes-gift',
    tenant_id: T,
    alumni_id: ALUMNI,
    contribution_type: 'financial',
    description: 'FIXTURE library fund gift',
    contribution_date: GIFT_DATE,
    currency: 'KES',
    purpose: null,
    payment_method: null,
    created_at: new Date(Date.now() - 5_000),
    ...overrides,
  };
}

/** The create payload matching kesGift() exactly, as the controller builds it. */
function kesPayload(overrides: Row = {}): any {
  return {
    tenant_id: T,
    alumni_id: ALUMNI,
    contribution_type: 'financial',
    description: 'FIXTURE library fund gift',
    contribution_date: GIFT_DATE,
    currency: 'KES',
    ...overrides,
  };
}

describe('AlumniEventsService.addContribution — donation idempotency', () => {
  afterEach(() => jest.clearAllMocks());

  // REGRESSION F0565: the old key matched only (tenant, alumni, type, amount,
  // contribution_date), so 100 KES followed by 100 USD in the same minute
  // returned the KES row and the USD donation was never recorded.
  it('REGRESSION F0565: records a same-amount gift in a different currency', async () => {
    const db = makeDb([kesGift()]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ currency: 'USD' }),
    );

    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.id).not.toBe('fixture-kes-gift');
    expect(result.currency).toBe('USD');
    expect(db.rows).toHaveLength(2);
  });

  // REGRESSION F0565: two in-kind gifts both carry amount = null, so the old
  // key collapsed them; only the description tells them apart.
  it('REGRESSION F0565: records a second in-kind gift with a different description', async () => {
    const db = makeDb([
      kesGift({
        id: 'fixture-in-kind-desks',
        currency: null,
        contribution_type: 'in_kind',
        description: 'FIXTURE in-kind: 40 desks',
      }),
    ]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({
        currency: undefined,
        contribution_type: 'in_kind',
        description: 'FIXTURE in-kind: 12 laptops',
      }),
    );

    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.id).not.toBe('fixture-in-kind-desks');
    expect(result.description).toBe('FIXTURE in-kind: 12 laptops');
  });

  // REGRESSION F0565: the same pledge settled twice by two different methods
  // (cash at the desk, then M-Pesa) is two donations, not one.
  it('REGRESSION F0565: records a gift with a different payment method', async () => {
    const db = makeDb([kesGift({ payment_method: 'FIXTURE-cash' })]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ payment_method: 'FIXTURE-mpesa' }),
    );

    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.payment_method).toBe('FIXTURE-mpesa');
    expect(db.rows).toHaveLength(2);
  });

  // REGRESSION F0565: a differently-purposed gift is a different donation.
  it('REGRESSION F0565: records a gift with a different purpose', async () => {
    const db = makeDb([kesGift({ purpose: 'FIXTURE bursary fund' })]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ purpose: 'FIXTURE science lab' }),
    );

    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.purpose).toBe('FIXTURE science lab');
  });

  // REGRESSION F0566: two concurrent retries both read "no duplicate" and both
  // insert unless the check and the insert are one locked step. There is no
  // @@unique on alumni_contributions to catch the second write.
  it('REGRESSION F0566: checks and inserts inside ONE FOR UPDATE-locked transaction', async () => {
    const db = makeDb([]);
    const service = await makeService(db.prisma);

    await service.addContribution(kesPayload());

    expect(db.prisma.$transaction).toHaveBeenCalledTimes(1);
    const lockSql = JSON.stringify(db.tx.$queryRaw.mock.calls[0][0]);
    expect(lockSql).toMatch(/FOR UPDATE/);
    expect(lockSql).toMatch(/public\.alumni/);
    // The lock must be taken BEFORE the duplicate read, and both the read and
    // the write must use the transaction client, never the root client.
    const lockOrder = db.tx.$queryRaw.mock.invocationCallOrder[0];
    const readOrder =
      db.tx.alumni_contributions.findFirst.mock.invocationCallOrder[0];
    const writeOrder =
      db.tx.alumni_contributions.create.mock.invocationCallOrder[0];
    expect(lockOrder).toBeLessThan(readOrder);
    expect(readOrder).toBeLessThan(writeOrder);
    expect(db.prisma.alumni_contributions.create).not.toHaveBeenCalled();
    expect(db.prisma.alumni_contributions.findFirst).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a byte-identical resubmit inside the window returns the first row', async () => {
    const db = makeDb([kesGift()]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(kesPayload());

    expect(result.id).toBe('fixture-kes-gift');
    expect(db.tx.alumni_contributions.create).not.toHaveBeenCalled();
    expect(db.rows).toHaveLength(1);
  });

  it('PRESERVATION: an identical pledge OUTSIDE the 60s window is a new donation', async () => {
    const db = makeDb([
      kesGift({ created_at: new Date(Date.now() - 600_000) }),
    ]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(kesPayload());

    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.id).not.toBe('fixture-kes-gift');
    expect(db.rows).toHaveLength(2);
  });

  it('PRESERVATION: the first-ever contribution for a donor is created', async () => {
    const db = makeDb([]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(kesPayload());

    expect(db.tx.alumni_contributions.findFirst).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('written-1');
    expect(result.currency).toBe('KES');
  });

  it('PRESERVATION: an omitted contribution_date matches the DB CURRENT_DATE default', async () => {
    const db = makeDb([kesGift({ contribution_date: DB_TODAY })]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ contribution_date: undefined }),
    );

    // The default day is read from the DB in-transaction, not built from an instant.
    expect(JSON.stringify(db.tx.$queryRaw.mock.calls[1][0])).toMatch(
      /CURRENT_DATE/,
    );
    expect(result.id).toBe('fixture-kes-gift');
    expect(db.tx.alumni_contributions.create).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a payload with a column outside the duplicate key is recorded, not suppressed', async () => {
    const db = makeDb([kesGift()]);
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ transaction_reference: 'FIXTURE-TXN-9' }),
    );

    // Cannot prove the two rows are the same donation -> record the money.
    expect(db.tx.alumni_contributions.findFirst).not.toHaveBeenCalled();
    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.id).not.toBe('fixture-kes-gift');
  });

  it('PRESERVATION: an unresolvable default date records the donation rather than suppressing it', async () => {
    const db = makeDb([kesGift({ contribution_date: DB_TODAY })]);
    // CURRENT_DATE cannot be resolved -> the key is unprovable -> fail closed.
    db.tx.$queryRaw.mockImplementation(async (query: unknown) =>
      /CURRENT_DATE/.test(JSON.stringify(query)) ? [] : [{ id: ALUMNI }],
    );
    const service = await makeService(db.prisma);

    const result: any = await service.addContribution(
      kesPayload({ contribution_date: undefined }),
    );

    expect(db.tx.alumni_contributions.findFirst).not.toHaveBeenCalled();
    expect(db.tx.alumni_contributions.create).toHaveBeenCalledTimes(1);
    expect(result.id).not.toBe('fixture-kes-gift');
  });

  it('PRESERVATION: a foreign/unknown alumnus 404s and writes nothing', async () => {
    const db = makeDb([]);
    db.prisma.alumni.findFirst.mockResolvedValue(null);
    const service = await makeService(db.prisma);

    await expect(service.addContribution(kesPayload())).rejects.toThrow(
      'Alumni not found',
    );
    expect(db.prisma.alumni.findFirst).toHaveBeenCalledWith({
      where: { id: ALUMNI, tenant_id: T },
      select: { id: true },
    });
    expect(db.tx.alumni_contributions.create).not.toHaveBeenCalled();
    expect(db.rows).toHaveLength(0);
  });

  it('PRESERVATION: an alumnus that vanishes under the lock still 404s', async () => {
    const db = makeDb([]);
    db.tx.$queryRaw.mockImplementation(async (query: unknown) =>
      /CURRENT_DATE/.test(JSON.stringify(query))
        ? [{ today: '2026-08-18' }]
        : [],
    );
    const service = await makeService(db.prisma);

    await expect(service.addContribution(kesPayload())).rejects.toThrow(
      'Alumni not found',
    );
    expect(db.tx.alumni_contributions.create).not.toHaveBeenCalled();
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0733-AC-001 races event capacity and retains one authorized reservation with an explicit conflict and no fabricated attendance', async () => {
    // A serialized double: each transaction sees the rows committed before it.
    const rows: Array<{
      id: string;
      alumni_id: string;
      event_id: string;
      attendance_status: string;
      tenant_id?: string;
    }> = [];
    const tx = {
      alumni_event_registrations: {
        findFirst: jest.fn(
          async ({
            where,
          }: {
            where: { alumni_id: string; event_id: string };
          }) =>
            rows.find(
              (r) =>
                r.alumni_id === where.alumni_id &&
                r.event_id === where.event_id,
            ) ?? null,
        ),
        count: jest.fn(
          async ({ where }: { where: { event_id: string } }) =>
            rows.filter(
              (r) =>
                r.event_id === where.event_id &&
                r.attendance_status !== 'cancelled',
            ).length,
        ),
        create: jest.fn(
          async ({
            data,
          }: {
            data: {
              alumni_id: string;
              event_id: string;
              tenant_id: string;
              attendance_status: string;
            };
          }) => {
            const row = { id: `reg-${rows.length + 1}`, ...data };
            rows.push(row);
            return row;
          },
        ),
        update: jest.fn(),
      },
    };
    const attempt = (alumniId: string) =>
      f49RegisterForEventTx(tx as never, {
        alumniId,
        eventId: 'ev-1',
        tenantId: 't-1',
        maxAttendees: 1,
      });
    // The caller runs each registration in a Serializable transaction, so the
    // racing second transaction observes the first one's committed row.
    const outcomes: Array<'OK' | { getStatus(): number }> = [];
    for (const alumniId of ['al-1', 'al-2']) {
      outcomes.push(
        await attempt(alumniId).then(
          () => 'OK' as const,
          (e: { getStatus(): number }) => e,
        ),
      );
    }
    expect(outcomes[0]).toBe('OK');
    expect(outcomes[1]).toMatchObject({
      code: 'ALUMNI.EVENT.CAPACITY_CONFLICT',
      details: { state: 'CONFLICT', attendance_recorded: false },
    });
    expect((outcomes[1] as { getStatus(): number }).getStatus()).toBe(409);
    // Exactly one reservation retained; the loser fabricated no attendance row.
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      alumni_id: 'al-1',
      attendance_status: 'registered',
      tenant_id: 't-1',
    });
    expect(rows.some((r) => r.attendance_status === 'attended')).toBe(false);
    // A retry of the retained reservation returns it; it is never created twice.
    expect(
      f49NextSettlementStep({
        state: 'CONFLICT',
        retained_operation_id: rows[0].id,
      }),
    ).toBe('RETURN_EXISTING');
  });
});
