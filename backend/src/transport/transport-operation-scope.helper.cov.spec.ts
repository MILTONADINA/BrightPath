import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  assertDriverVehicleOrganization,
  assertStudentRouteOrganization,
  assertTransportTripOrganizations,
} from './transport-operation-scope.helper';

jest.mock('./transport-read-organization-scope.helper', () => ({
  TRANSPORT_WRITE_ROLES: ['admin'],
  resolveTransportOrganizationScope: jest
    .fn()
    .mockResolvedValue({ tenantWide: false, organizationIds: ['org-1'] }),
  transportOrganizationWhere: jest
    .fn()
    .mockReturnValue({ organization_id: { in: ['org-1'] } }),
}));

function prisma(over: Record<string, unknown> = {}) {
  return {
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
    },
    transport_routes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
    },
    route_stops: { findFirst: jest.fn().mockResolvedValue({ id: 'stop-1' }) },
    transport_drivers: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
    },
    transport_vehicles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
    },
    ...over,
  } as never;
}

describe('transport operation scope', () => {
  it('requires the student, route, and optional stop in one school', async () => {
    const db = prisma();
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1'),
    ).resolves.toEqual({ organizationId: 'org-1' });
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1', 'stop-1'),
    ).resolves.toEqual({ organizationId: 'org-1' });
    expect(db.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 's1',
          tenant_id: 't1',
          deleted_at: null,
        }),
      }),
    );

    db.students.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_routes.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.route_stops.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1', 'stop-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_routes.findFirst.mockResolvedValueOnce({
      organization_id: 'org-2',
    });
    await expect(
      assertStudentRouteOrganization(db, 't1', 'u1', 's1', 'r1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires the driver and vehicle in one school', async () => {
    const db = prisma();
    await expect(
      assertDriverVehicleOrganization(db, 't1', 'u1', 'd1', 'v1'),
    ).resolves.toEqual({ organizationId: 'org-1' });
    db.transport_drivers.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertDriverVehicleOrganization(db, 't1', 'u1', 'd1', 'v1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_vehicles.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertDriverVehicleOrganization(db, 't1', 'u1', 'd1', 'v1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_drivers.findFirst.mockResolvedValueOnce({
      organization_id: 'org-2',
    });
    await expect(
      assertDriverVehicleOrganization(db, 't1', 'u1', 'd1', 'v1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires trip parts in the vehicle school when they are supplied', async () => {
    const db = prisma();
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', null, null),
    ).resolves.toEqual({ organizationId: 'org-1' });
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', 'r1', 'd1'),
    ).resolves.toEqual({ organizationId: 'org-1' });
    db.transport_vehicles.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', 'r1', 'd1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_routes.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', 'r1', null),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_drivers.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', null, 'd1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_routes.findFirst.mockResolvedValueOnce({
      organization_id: 'org-2',
    });
    await expect(
      assertTransportTripOrganizations(db, 't1', 'u1', 'v1', 'r1', 'd1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
