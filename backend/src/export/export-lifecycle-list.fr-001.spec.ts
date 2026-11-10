import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import { listOwnExports } from './export-lifecycle-list.helper';

/**
 * FR-001 (BPB-API-COHORT-EXPORT, US-52.1): the export job list applies tenant,
 * requester and school predicates inside the query that the page is taken from.
 * A mixed cohort (own school, sibling school, another requester) returns only
 * the caller's visible rows, and the continuation never reaches an excluded row.
 */

const TENANT = '00000000-0000-4000-8000-0000000000b1';
const OTHER_TENANT = '00000000-0000-4000-8000-0000000000b9';
const USER = '00000000-0000-4000-8000-0000000000a1';
const OTHER_USER = '00000000-0000-4000-8000-0000000000a2';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';

type Row = {
  id: string;
  tenant_id: string;
  requester_id: string;
  organization_id: string;
  purpose: string;
  catalogue_operation_id: string;
  state: string;
  completeness: string | null;
  expires_at: Date | null;
  created_at: Date;
  state_changed_at: Date;
};

function job(id: string, overrides: Partial<Row> = {}): Row {
  return {
    id,
    tenant_id: TENANT,
    requester_id: USER,
    organization_id: ORG_A,
    purpose: 'ADMINISTRATIVE_REPORT',
    catalogue_operation_id: 'EXPORT.PURPOSE.ADMINISTRATIVE_REPORT',
    state: 'REQUESTED',
    completeness: null,
    expires_at: null,
    created_at: new Date('2026-11-10T10:00:00Z'),
    state_changed_at: new Date('2026-11-10T10:00:00Z'),
    ...overrides,
  };
}

const UUID = (n: number) =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

// Mixed cohort, newest first by created_at then id.
const COHORT: Row[] = [
  job(UUID(1), { created_at: new Date('2026-11-10T14:00:00Z') }),
  job(UUID(2), {
    organization_id: ORG_B,
    created_at: new Date('2026-11-10T13:00:00Z'),
  }),
  job(UUID(3), {
    requester_id: OTHER_USER,
    created_at: new Date('2026-11-10T12:00:00Z'),
  }),
  job(UUID(4), { created_at: new Date('2026-11-10T11:00:00Z') }),
  job(UUID(5), {
    tenant_id: OTHER_TENANT,
    created_at: new Date('2026-11-10T10:30:00Z'),
  }),
  job(UUID(6), { created_at: new Date('2026-11-10T09:00:00Z') }),
];

/** Applies the same predicates the service puts in the where, before any take. */
function visibleTo(
  rows: Row[],
  where: {
    tenant_id: string;
    requester_id: string;
    organization_id?: { in: string[] };
  },
): Row[] {
  return rows.filter(
    (r) =>
      r.tenant_id === where.tenant_id &&
      r.requester_id === where.requester_id &&
      (where.organization_id === undefined ||
        where.organization_id.in.includes(r.organization_id)),
  );
}

function newestFirst(rows: Row[]): Row[] {
  return [...rows].sort(
    (a, b) =>
      b.created_at.getTime() - a.created_at.getTime() ||
      (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  );
}

function makePrisma(scopeRows: { role: string; organization_id: string }[]) {
  const findMany = jest.fn(
    (args: {
      where: {
        tenant_id: string;
        requester_id: string;
        organization_id?: { in: string[] };
      };
      take: number;
      cursor?: { id: string };
      skip?: number;
    }) => {
      const ordered = newestFirst(visibleTo(COHORT, args.where));
      let start = 0;
      if (args.cursor) {
        const at = ordered.findIndex((r) => r.id === args.cursor?.id);
        start = at === -1 ? ordered.length : at + (args.skip ?? 0);
      }
      return Promise.resolve(ordered.slice(start, start + args.take));
    },
  );
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(scopeRows) },
    export_jobs: { findMany },
  };
}

describe('FR-001 export job list scoping', () => {
  it('FR-001 the where that the page is taken from carries tenant, requester and school before take', async () => {
    const prisma = makePrisma([{ role: 'principal', organization_id: ORG_A }]);

    await listOwnExports(prisma as never, USER, { limit: 10 });

    expect(prisma.export_jobs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          requester_id: USER,
          organization_id: { in: [ORG_A] },
        },
        take: 11,
      }),
    );
  });

  it('FR-001 a mixed cohort returns only the caller visible rows, never a sibling school or another requester', async () => {
    const prisma = makePrisma([{ role: 'principal', organization_id: ORG_A }]);

    const page = await listOwnExports(prisma as never, USER, { limit: 10 });

    expect(page.data.map((j) => j.id)).toEqual([UUID(1), UUID(4), UUID(6)]);
    expect(page.meta).toEqual({ limit: 10, hasMore: false, nextCursor: null });
  });

  it('FR-001 pages cover visible rows only and the continuation never reaches an excluded row', async () => {
    const prisma = makePrisma([{ role: 'principal', organization_id: ORG_A }]);

    const first = await listOwnExports(prisma as never, USER, { limit: 2 });
    expect(first.data.map((j) => j.id)).toEqual([UUID(1), UUID(4)]);
    expect(first.meta.hasMore).toBe(true);
    expect(first.meta.nextCursor).not.toBeNull();

    const second = await listOwnExports(prisma as never, USER, {
      limit: 2,
      after: first.meta.nextCursor ?? undefined,
    });
    expect(second.data.map((j) => j.id)).toEqual([UUID(6)]);
    expect(second.meta.hasMore).toBe(false);
  });

  it('FR-001 the list reports no total, so a page size cannot be read as a cohort total', async () => {
    const prisma = makePrisma([{ role: 'principal', organization_id: ORG_A }]);

    const page = await listOwnExports(prisma as never, USER, { limit: 10 });

    expect(Object.keys(page.meta).sort()).toEqual([
      'hasMore',
      'limit',
      'nextCursor',
    ]);
  });

  it('FR-001 a page above 100 rows is refused by the query DTO', () => {
    const tooBig = validateSync(
      plainToInstance(CursorListQueryDto, { limit: 101 }),
    );
    const ok = validateSync(
      plainToInstance(CursorListQueryDto, { limit: 100 }),
    );
    expect(tooBig.length).toBeGreaterThan(0);
    expect(ok).toHaveLength(0);
  });
});
