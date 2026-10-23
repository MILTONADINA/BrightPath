import { ForbiddenException } from '@nestjs/common';
import { FilesManagementController } from '../files/files-management.controller';
import { SettingsSystemController } from '../settings/settings-system.controller';
import { TransportController } from '../transport/transport.controller';
import { TransportRoutesController } from '../transport/transport-routes.controller';

/**
 * Happy path of handlers converted to requireTenantId/requireActorId: the
 * tenant and actor from the JWT (never '') reach the service unchanged, and a
 * driver is scoped by the actor, not by an empty identity.
 */
const VEHICLE_ID = '11111111-1111-4111-8111-111111111111';
const ROUTE_ID = '22222222-2222-4222-8222-222222222222';
const user = { sub: 'actor-1', tenant_id: 'tenant-1' };

function prismaWithAssignment() {
  return {
    driver_vehicle_assignments: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'a-1',
          vehicle_id: VEHICLE_ID,
          route_id: ROUTE_ID,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
      ]),
    },
  };
}

describe('request identity happy path', () => {
  it('files deleteFile forwards tenant and actor', async () => {
    const files = { deleteFile: jest.fn().mockResolvedValue(undefined) };
    const controller = new FilesManagementController(files as never);
    await controller.deleteFile('file-1', { user } as never);
    expect(files.deleteFile).toHaveBeenCalledWith(
      'file-1',
      'tenant-1',
      'actor-1',
    );
  });

  it('settings getSystem reads the JWT tenant', async () => {
    const service = { getSystemSetting: jest.fn().mockResolvedValue('v') };
    const controller = new SettingsSystemController(service as never);
    await controller.getSystem('k', { user } as never);
    expect(service.getSystemSetting).toHaveBeenCalledWith(
      'tenant-1',
      'k',
      'general',
    );
  });

  it('driver findVehicle checks assignment for the actor, then reads', async () => {
    const prisma = prismaWithAssignment();
    const service = { findVehicleById: jest.fn().mockResolvedValue({}) };
    const controller = new TransportController(
      service as never,
      prisma as never,
    );
    await controller.findVehicle(VEHICLE_ID, {
      user,
      authorizedRoles: ['driver'],
    } as never);
    expect(service.findVehicleById).toHaveBeenCalledWith(
      VEHICLE_ID,
      'tenant-1',
      'actor-1',
    );
    await expect(
      controller.findVehicle(ROUTE_ID, {
        user,
        authorizedRoles: ['driver'],
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('driver findRoute checks assignment for the actor, then reads', async () => {
    const prisma = prismaWithAssignment();
    const service = { findRouteById: jest.fn().mockResolvedValue({}) };
    const controller = new TransportRoutesController(
      service as never,
      prisma as never,
    );
    await controller.findRoute(ROUTE_ID, {
      user,
      authorizedRoles: ['driver'],
      userRoles: ['driver'],
    } as never);
    expect(service.findRouteById).toHaveBeenCalledWith(
      ROUTE_ID,
      'tenant-1',
      false,
      'actor-1',
    );
  });
});
