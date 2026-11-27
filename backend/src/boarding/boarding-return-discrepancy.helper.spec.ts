import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  listOpenReturnDiscrepancies,
  resolveReturnDiscrepancy,
} from './boarding-return-discrepancy.helper';

/**
 * BP-BOARDING-RETURN-001 reconciliation (US-06.8). The list and resolve paths
 * are school-scoped, bounded, and expose no welfare or contact detail.
 */
describe('BPA-BOARDING US-06.8 return reconciliation (BP-BOARDING-RETURN-001)', () => {
  const TENANT = 'tenant-1';
  const SCHOOL_A = { tenantWide: false, organizationIds: ['school-a'] };

  function makePrisma(rows: Array<Record<string, unknown>>) {
    const discrepancies = {
      findMany: jest.fn(async (_args: { select?: Record<string, boolean> }) =>
        rows.filter((r) => r.status === 'open'),
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const org = (where.organization_id as { in?: string[] } | undefined)
            ?.in;
          const hit = rows.find(
            (r) =>
              r.id === where.id &&
              r.tenant_id === where.tenant_id &&
              (!org || org.includes(r.organization_id as string)),
          );
          return hit ? { ...hit } : null;
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = rows.find(
            (r) => r.id === where.id && r.status === where.status,
          );
          if (hit) Object.assign(hit, data);
          return { count: hit ? 1 : 0 };
        },
      ),
    };
    return {
      prisma: {
        boarding_return_discrepancies: discrepancies,
      } as unknown as PrismaService,
      discrepancies,
    };
  }

  const open = {
    id: 'd1',
    tenant_id: TENANT,
    organization_id: 'school-a',
    exeat_id: 'e1',
    kind: 'DUPLICATE_RETURN',
    status: 'open',
    observed_at: new Date('2026-03-27T17:45:00Z'),
    created_at: new Date('2026-03-27T17:46:00Z'),
  };

  it('BP-BOARDING-RETURN-AC-001: the open discrepancy list is bounded to 100 and returns no welfare or contact fields', async () => {
    const { prisma, discrepancies } = makePrisma([open]);
    const rows = await listOpenReturnDiscrepancies(
      prisma,
      TENANT,
      1000,
      SCHOOL_A,
    );

    expect(discrepancies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          status: 'open',
          organization_id: { in: ['school-a'] },
        }),
        take: 100,
      }),
    );
    const select = discrepancies.findMany.mock.calls[0][0].select ?? {};
    expect(Object.keys(select).sort()).toEqual([
      'created_at',
      'exeat_id',
      'id',
      'kind',
      'observed_at',
      'status',
    ]);
    expect(rows).toHaveLength(1);
  });

  it('BP-BOARDING-RETURN-AC-001: a resolved discrepancy leaves the open list and records who resolved it; a second resolve is refused', async () => {
    const { prisma, discrepancies } = makePrisma([{ ...open }]);

    const resolved = await resolveReturnDiscrepancy(
      prisma,
      'd1',
      TENANT,
      'matron-1',
      'Checked with house parent',
      SCHOOL_A,
    );
    expect(resolved).toMatchObject({ status: 'resolved' });
    expect(discrepancies.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'resolved',
          resolved_by: 'matron-1',
          resolution_note: 'Checked with house parent',
        }),
      }),
    );

    await expect(
      resolveReturnDiscrepancy(
        prisma,
        'd1',
        TENANT,
        'matron-1',
        'Again',
        SCHOOL_A,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-BOARDING-RETURN-AC-001: a discrepancy outside the actor school is answered as not found', async () => {
    const { prisma } = makePrisma([{ ...open }]);
    const otherSchool = { tenantWide: false, organizationIds: ['school-b'] };

    await expect(
      resolveReturnDiscrepancy(
        prisma,
        'd1',
        TENANT,
        'matron-1',
        'Note',
        otherSchool,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
