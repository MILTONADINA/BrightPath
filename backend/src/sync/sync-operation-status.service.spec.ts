import { NotFoundException } from '@nestjs/common';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

// FR-012: GET /sync/operations/:intentId/status, scoped to the intent's own
// principal, tenant and leaf school. Anything else is the identical 404.

const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('FR-012 authenticated intent status', () => {
  function build(
    models: Record<string, unknown>,
    roleRows = [{ role: 'teacher', organization_id: SCHOOL_A }],
  ) {
    const prisma = withOperationDefaults(models, roleRows);
    return { service: new SyncOperationStatusService(prisma), prisma };
  }

  it('FR-012: answers COMMITTED to the intent principal, predicated on principal, tenant and school', async () => {
    const { service, prisma } = build({
      sync_operation_intents: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'COMMITTED',
          operation_id: 'attendance_records.upsert',
          record_id: 'r1',
        }),
      },
    });

    const result = await service.status(INTENT_ID, 'tenant-1', 'user-1');

    expect(result).toEqual({
      intent_id: INTENT_ID,
      status: 'COMMITTED',
      operation_id: 'attendance_records.upsert',
      record_id: 'r1',
    });
    expect(prisma.sync_operation_intents.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        intent_id: INTENT_ID,
        principal_id: 'user-1',
        AND: [
          {
            OR: [
              { organization_id: { in: [SCHOOL_A] } },
              { organization_id: null },
            ],
          },
        ],
      },
      select: { status: true, operation_id: true, record_id: true },
    });
  });

  it('FR-012: another principal intent (no row matches the principal predicate) answers 404, identical to an unknown intent', async () => {
    const other = build({});
    const unknown = build({});

    const a = await other.service
      .status(INTENT_ID, 'tenant-1', 'not-the-author')
      .catch((e: unknown) => e);
    const b = await unknown.service
      .status('77777777-7777-4777-8777-777777777777', 'tenant-1', 'user-1')
      .catch((e: unknown) => e);

    expect(a).toBeInstanceOf(NotFoundException);
    expect((a as NotFoundException).getResponse()).toEqual(
      (b as NotFoundException).getResponse(),
    );
    // The principal is part of the query, so a foreign intent can never be read.
    expect(
      (other.prisma.sync_operation_intents.findFirst as jest.Mock).mock
        .calls[0][0].where,
    ).toMatchObject({ principal_id: 'not-the-author' });
  });

  it('FR-012: a school-scoped actor never matches a sibling-school intent (the school predicate is in the query)', async () => {
    const { service, prisma } = build({});

    await service
      .status(INTENT_ID, 'tenant-1', 'user-1')
      .catch(() => undefined);

    const where = (prisma.sync_operation_intents.findFirst as jest.Mock).mock
      .calls[0][0].where;
    expect(JSON.stringify(where)).toContain(SCHOOL_A);
    expect(JSON.stringify(where)).not.toContain(SCHOOL_B);
  });

  it('FR-012: a tenant-wide actor adds no school predicate but keeps the principal and tenant', async () => {
    const { service, prisma } = build({}, [
      { role: 'admin', organization_id: null },
    ]);

    await service
      .status(INTENT_ID, 'tenant-1', 'user-1')
      .catch(() => undefined);

    expect(
      (prisma.sync_operation_intents.findFirst as jest.Mock).mock.calls[0][0]
        .where,
    ).toEqual({
      tenant_id: 'tenant-1',
      intent_id: INTENT_ID,
      principal_id: 'user-1',
      AND: [],
    });
  });

  it('FR-012: an intent that ended in a conflict answers CONFLICTED with the conflict id', async () => {
    const { service } = build({
      sync_conflicts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          operation_id: 'grades.upsert',
          record_id: 'r2',
        }),
      },
    });

    await expect(
      service.status(INTENT_ID, 'tenant-1', 'user-1'),
    ).resolves.toEqual({
      intent_id: INTENT_ID,
      status: 'CONFLICTED',
      operation_id: 'grades.upsert',
      record_id: 'r2',
      conflict_id: 'c1',
    });
  });
});
