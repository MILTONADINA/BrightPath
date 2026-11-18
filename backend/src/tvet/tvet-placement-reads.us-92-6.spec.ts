import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TvetPlacementCapability } from '../common/capabilities/tvet-placement.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { listPlacementOutcomes } from './tvet-placement-outcome-read.helper';
import { listPlacementResultAppeals } from './tvet-placement-result-appeal-read.helper';

/**
 * feature-92 US-92.6 / FR-012 / FR-013 (BP-BLUEPRINT-0622-AC-001): the
 * outcome history and appeal reads the placement detail needs. History is
 * immutable, latest first, bounded at 100 per page, scoped by tenant + leaf
 * school + placement, and deny by default.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PLACEMENT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const ROW_SCOPE = {
  tenant_id: TENANT,
  organization_id: SCHOOL,
  placement_id: PLACEMENT,
};

class GrantOnly extends PlacementGrantSource {
  constructor(private readonly caps: TvetPlacementCapability[]) {
    super();
  }
  granted() {
    return Promise.resolve(this.caps);
  }
}
const grants = new GrantOnly([
  'placement.outcome.read',
  'placement.result.appeal.read',
]);

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const outcome = (n: number, overrides: Record<string, unknown> = {}) => ({
  id: uuid(n),
  placement_id: PLACEMENT,
  outcome_kind: 'suspended',
  base_version: n,
  reason: `Decision ${n}`,
  evidence_refs: [
    { kind: 'log_entry', id: uuid(900 + n) },
    { kind: 'bogus', id: 'x' },
  ],
  schema_version: null,
  decided_by: ACTOR,
  intent_id: `intent-outcome-${n}`,
  supersedes: n > 1 ? uuid(n - 1) : null,
  created_at: new Date(Date.UTC(2026, 10, n)),
  ...overrides,
});

const appeal = (n: number) => ({
  id: uuid(100 + n),
  placement_id: PLACEMENT,
  result_version_id: uuid(200 + n),
  grounds: `Grounds ${n}`,
  opened_by: ACTOR,
  intent_id: `intent-appeal-${n}`,
  created_at: new Date(Date.UTC(2026, 10, n)),
});

function harness(
  opts: {
    outcomes?: unknown[];
    appeals?: unknown[];
    versions?: unknown[];
  } = {},
) {
  const prisma = {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        student_id: 'stu-1',
        students: { organization_id: SCHOOL },
        student_program_enrollments: { program_id: 'prog-1' },
      }),
    },
    placement_outcomes: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue(opts.outcomes ?? []),
    },
    placement_result_appeals: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue(opts.appeals ?? []),
    },
    placement_result_versions: {
      findMany: jest.fn().mockResolvedValue(opts.versions ?? []),
    },
  };
  return { prisma, db: prisma as unknown as PrismaService };
}

const args = (organizationScope: typeof SCOPE | undefined = SCOPE) => ({
  tenantId: TENANT,
  actorId: ACTOR,
  organizationScope,
});

describe('US-92.6 placement outcome history read (FR-012)', () => {
  it('deny by default: no grant refuses and reads no outcome', async () => {
    const h = harness({ outcomes: [outcome(1)] });
    await expect(
      listPlacementOutcomes(
        h.db,
        new DenyAllPlacementGrantSource(),
        PLACEMENT,
        {},
        args(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED });
    expect(h.prisma.placement_outcomes.findMany).not.toHaveBeenCalled();
  });

  it('an out-of-scope placement is not found; a missing actor scope matches no school', async () => {
    const h = harness();
    h.prisma.industry_attachments.findFirst.mockResolvedValue(null);
    // An explicit absent scope: `args(undefined)` would fall back to the SCOPE default.
    const noScope = {
      tenantId: TENANT,
      actorId: ACTOR,
      organizationScope: undefined,
    };
    await expect(
      listPlacementOutcomes(h.db, grants, PLACEMENT, {}, noScope),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where =
      h.prisma.industry_attachments.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: PLACEMENT,
      tenant_id: TENANT,
      students: { organization_id: { in: [] } },
    });
  });

  it('lists immutable outcomes latest first under tenant + school + placement predicates', async () => {
    const h = harness({ outcomes: [outcome(2), outcome(1)] });
    const res = await listPlacementOutcomes(
      h.db,
      grants,
      PLACEMENT,
      {},
      args(),
    );
    const call = h.prisma.placement_outcomes.findMany.mock.calls[0][0];
    expect(call.where).toEqual(ROW_SCOPE);
    expect(call.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    expect(call.take).toBe(26);
    expect(res.data.map((o) => o.id)).toEqual([uuid(2), uuid(1)]);
    expect(res.data[0].supersedes).toBe(uuid(1));
    expect(res.data[0].evidence_refs).toEqual([
      { kind: 'log_entry', id: uuid(902) },
    ]);
    expect(res.next_cursor).toBeNull();
  });

  it('a page is bounded at 100 and hands back a keyset cursor', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => outcome(101 - i));
    const h = harness({ outcomes: rows });
    const res = await listPlacementOutcomes(
      h.db,
      grants,
      PLACEMENT,
      { limit: 500 },
      args(),
    );
    expect(h.prisma.placement_outcomes.findMany.mock.calls[0][0].take).toBe(
      101,
    );
    expect(res.data).toHaveLength(100);
    expect(res.next_cursor).toBe(res.data[99].id);
  });

  it('a cursor is resolved inside the same scope; a foreign cursor is refused, never followed', async () => {
    const h = harness();
    await expect(
      listPlacementOutcomes(
        h.db,
        grants,
        PLACEMENT,
        { cursor: uuid(77) },
        args(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      h.prisma.placement_outcomes.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...ROW_SCOPE, id: uuid(77) });
    expect(h.prisma.placement_outcomes.findMany).not.toHaveBeenCalled();

    const cursorAt = new Date(Date.UTC(2026, 10, 5));
    h.prisma.placement_outcomes.findFirst.mockResolvedValue({
      id: uuid(5),
      created_at: cursorAt,
    });
    await listPlacementOutcomes(
      h.db,
      grants,
      PLACEMENT,
      { cursor: uuid(5) },
      args(),
    );
    expect(h.prisma.placement_outcomes.findMany.mock.calls[0][0].where).toEqual(
      {
        ...ROW_SCOPE,
        OR: [
          { created_at: { lt: cursorAt } },
          { created_at: cursorAt, id: { lt: uuid(5) } },
        ],
      },
    );
  });

  it('the end date passing records nothing: with no decision the history is empty (no completed, no grade)', async () => {
    const res = await listPlacementOutcomes(
      harness().db,
      grants,
      PLACEMENT,
      {},
      args(),
    );
    expect(res).toEqual({ data: [], next_cursor: null });
  });
});

describe('US-92.6 placement result appeal read (FR-013)', () => {
  it('deny by default: no grant refuses and reads no appeal', async () => {
    const h = harness({ appeals: [appeal(1)] });
    await expect(
      listPlacementResultAppeals(
        h.db,
        new DenyAllPlacementGrantSource(),
        PLACEMENT,
        {},
        args(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED });
    expect(h.prisma.placement_result_appeals.findMany).not.toHaveBeenCalled();
  });

  it('marks an appeal pending until a result version names it, and links the resolving version', async () => {
    const h = harness({
      appeals: [appeal(2), appeal(1)],
      versions: [{ id: uuid(301), appeal_id: uuid(101) }],
    });
    const res = await listPlacementResultAppeals(
      h.db,
      grants,
      PLACEMENT,
      {},
      args(),
    );
    expect(
      h.prisma.placement_result_appeals.findMany.mock.calls[0][0].where,
    ).toEqual(ROW_SCOPE);
    expect(
      h.prisma.placement_result_versions.findMany.mock.calls[0][0].where,
    ).toEqual({
      ...ROW_SCOPE,
      appeal_id: { in: [uuid(102), uuid(101)] },
    });
    expect(res.data[0]).toMatchObject({
      id: uuid(102),
      pending: true,
      resolved_by_version_id: null,
    });
    expect(res.data[1]).toMatchObject({
      id: uuid(101),
      pending: false,
      resolved_by_version_id: uuid(301),
    });
  });

  it('an empty page does not query result versions', async () => {
    const h = harness();
    const res = await listPlacementResultAppeals(
      h.db,
      grants,
      PLACEMENT,
      { limit: 10 },
      args(),
    );
    expect(res).toEqual({ data: [], next_cursor: null });
    expect(h.prisma.placement_result_versions.findMany).not.toHaveBeenCalled();
    expect(
      h.prisma.placement_result_appeals.findMany.mock.calls[0][0].take,
    ).toBe(11);
  });

  it('a foreign cursor is refused', async () => {
    const h = harness();
    await expect(
      listPlacementResultAppeals(
        h.db,
        grants,
        PLACEMENT,
        { cursor: uuid(88) },
        args(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
