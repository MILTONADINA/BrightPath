import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductCaseListService } from './conduct-case-list.service';

/**
 * FR-008 (BP-BLUEPRINT-0741-001): the conduct case list returns only school
 * leaves where the caller holds a current purpose grant, carries the tenant and
 * an explicit school-leaf predicate, is keyset-paginated (default 25, max 100)
 * and names withheld partitions by class only.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const NOW = new Date('2026-11-12T08:00:00Z');

function grant(
  partition: string,
  organizationId = SCHOOL_A,
  expiresAt: Date | null = null,
) {
  return {
    partition,
    principal_id: PRINCIPAL,
    tenant_id: TENANT,
    organization_id: organizationId,
    expires_at: expiresAt,
  };
}

function incident(id: string, minute: number) {
  return {
    id,
    created_at: new Date(Date.UTC(2026, 10, 1, 8, minute)),
    students: { organization_id: SCHOOL_A },
    conduct_allegations: [
      {
        id: `${id.slice(0, -1)}f`,
        learner_status: 'allegation',
        reported_at_instant: new Date('2026-11-01T07:00:00Z'),
      },
    ],
  };
}

function build(opts: {
  roles?: { role: string; organization_id: string | null }[];
  grants?: ReturnType<typeof grant>[];
  incidents?: ReturnType<typeof incident>[];
}) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: UserRole.ADMIN, organization_id: SCHOOL_A }],
        ),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(opts.grants ?? []),
    },
    behavior_incidents: {
      findMany: jest.fn().mockResolvedValue(opts.incidents ?? []),
    },
  };
  const service = new ConductCaseListService(
    prisma as unknown as PrismaService,
  );
  return { prisma, service };
}

describe('FR-008 conduct case list', () => {
  it('refuses a caller with no discipline role row (403) before any read', async () => {
    const { prisma, service } = build({ roles: [] });
    await expect(
      service.listCases(TENANT, PRINCIPAL, {}, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.behavior_incidents.findMany).not.toHaveBeenCalled();
  });

  it('lists nothing for a role holder with no purpose grant (no universal access)', async () => {
    const { prisma, service } = build({
      roles: [{ role: UserRole.ADMIN, organization_id: null }],
    });
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(page).toEqual({ items: [], next_cursor: null });
    expect(prisma.behavior_incidents.findMany).not.toHaveBeenCalled();
  });

  it('predicates tenant and the granted school leaf explicitly', async () => {
    const { prisma, service } = build({
      grants: [grant('allegation')],
      incidents: [incident('00000000-0000-4000-8000-0000000000c1', 1)],
    });
    await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    const args = prisma.behavior_incidents.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: TENANT,
      deleted_at: null,
      students: {
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
    });
    expect(args.select.conduct_allegations.where).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
    expect(
      prisma.conduct_purpose_grants.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      principal_id: PRINCIPAL,
      organization_id: { in: [SCHOOL_A] },
      withdrawals: { none: {} },
      OR: [{ expires_at: null }, { expires_at: { gt: NOW } }],
    });
  });

  it('does not list a granted school outside the caller role scope', async () => {
    const { prisma, service } = build({
      roles: [{ role: UserRole.ADMIN, organization_id: SCHOOL_B }],
      grants: [grant('allegation', SCHOOL_A)],
    });
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(page.items).toEqual([]);
    expect(prisma.behavior_incidents.findMany).not.toHaveBeenCalled();
  });

  it('defaults to 25 rows and caps the page at 100', async () => {
    const { prisma, service } = build({ grants: [grant('allegation')] });
    await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(prisma.behavior_incidents.findMany.mock.calls[0][0].take).toBe(26);
    await service.listCases(TENANT, PRINCIPAL, { limit: 500 }, NOW);
    expect(prisma.behavior_incidents.findMany.mock.calls[1][0].take).toBe(101);
  });

  it('returns a keyset cursor when more rows exist and orders newest first', async () => {
    const rows = [
      incident('00000000-0000-4000-8000-0000000000c1', 3),
      incident('00000000-0000-4000-8000-0000000000c2', 2),
      incident('00000000-0000-4000-8000-0000000000c3', 1),
    ];
    const { prisma, service } = build({
      grants: [grant('allegation')],
      incidents: rows,
    });
    const page = await service.listCases(TENANT, PRINCIPAL, { limit: 2 }, NOW);
    expect(page.items).toHaveLength(2);
    expect(page.next_cursor).toEqual(expect.any(String));
    expect(prisma.behavior_incidents.findMany.mock.calls[0][0].orderBy).toEqual(
      [{ created_at: 'desc' }, { id: 'desc' }],
    );
  });

  it('matches the portal ConductCaseSummary wire shape', async () => {
    const { service } = build({
      grants: [grant('allegation')],
      incidents: [incident('00000000-0000-4000-8000-0000000000c1', 1)],
    });
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(Object.keys(page).sort()).toEqual(['items', 'next_cursor']);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'allegation_id',
      'granted_partitions',
      'incident_id',
      'learner_status',
      'reported_at',
      'withheld_partitions',
    ]);
    expect(page.items[0].reported_at).toBe('2026-11-01T07:00:00.000Z');
  });
});
