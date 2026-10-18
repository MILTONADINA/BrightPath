import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTransportReadOrganizationWhere,
  TRANSPORT_DRIVER_LIST_ROLES,
  TRANSPORT_ROUTE_LIST_ROLES,
  TRANSPORT_STATS_ROLES,
  TRANSPORT_VEHICLE_LIST_ROLES,
} from './transport-read-organization-scope.helper';

describe('transport read organization scope', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
  } as unknown as PrismaService;

  afterEach(() => jest.clearAllMocks());

  it('keeps only the role rows authorizing each full-catalog read', async () => {
    const rows = [
      { role: 'admin', organization_id: 'org-admin' },
      { role: 'teacher', organization_id: 'org-teacher' },
      { role: 'parent', organization_id: 'org-parent' },
      { role: 'transport_officer', organization_id: 'org-officer' },
      { role: 'driver', organization_id: 'org-driver' },
      { role: 'student', organization_id: 'org-student' },
    ];
    (prisma.user_roles.findMany as jest.Mock).mockResolvedValue(rows);

    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'mixed-actor',
        TRANSPORT_ROUTE_LIST_ROLES,
      ),
    ).resolves.toEqual({
      organization_id: {
        in: ['org-admin', 'org-teacher', 'org-parent', 'org-officer'],
      },
    });
    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'mixed-actor',
        TRANSPORT_VEHICLE_LIST_ROLES,
      ),
    ).resolves.toEqual({
      organization_id: {
        in: ['org-admin', 'org-teacher', 'org-officer'],
      },
    });
    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'mixed-actor',
        TRANSPORT_DRIVER_LIST_ROLES,
      ),
    ).resolves.toEqual({ organization_id: { in: ['org-admin'] } });
    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'mixed-actor',
        TRANSPORT_STATS_ROLES,
      ),
    ).resolves.toEqual({ organization_id: { in: ['org-admin'] } });
  });

  it('preserves a tenant-wide qualifying role row', async () => {
    (prisma.user_roles.findMany as jest.Mock).mockResolvedValue([
      { role: 'admin', organization_id: null },
      { role: 'student', organization_id: 'org-b' },
    ]);

    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'actor-1',
        TRANSPORT_STATS_ROLES,
      ),
    ).resolves.toEqual({});
  });

  it('fails closed when no same-row role authorizes the read', async () => {
    (prisma.user_roles.findMany as jest.Mock).mockResolvedValue([
      { role: 'driver', organization_id: 'org-b' },
      { role: 'student', organization_id: 'org-c' },
    ]);

    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        'actor-1',
        TRANSPORT_STATS_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed before querying on a missing actor identity', async () => {
    await expect(
      resolveTransportReadOrganizationWhere(
        prisma,
        'tenant-1',
        '',
        TRANSPORT_ROUTE_LIST_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });
});
