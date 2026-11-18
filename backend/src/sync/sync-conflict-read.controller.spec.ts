import { BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';

// FR-021: GET /sync/conflicts/:conflictId and POST .../resolution.

const CONFLICT_ID = '99999999-9999-4999-8999-999999999999';

describe('SyncConflictReadController FR-021 routes', () => {
  const read = { read: jest.fn() };
  const resolutions = { get: jest.fn(), resolve: jest.fn() };
  const controller = new SyncConflictReadController(
    read as never,
    resolutions as never,
  );
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
  } as never;
  const noTenant = { user: { sub: 'user-1' } } as never;
  const dto = {
    resolution_version: 1,
    intent_id: '55555555-5555-4555-8555-555555555555',
    idempotency_key: 'intent-resolution-01',
    action: 'KEEP_SERVER',
  } as SyncConflictResolutionDto;

  beforeEach(() => jest.clearAllMocks());

  it('FR-021: keeps authentication and role guards on the conflict routes', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, SyncConflictReadController),
    ).toEqual(expect.arrayContaining([SupabaseGuard, RolesGuard]));
  });

  it('FR-021: GET passes the server-derived tenant and principal', async () => {
    resolutions.get.mockResolvedValue({ conflict_id: CONFLICT_ID });

    await controller.getConflict(req, { conflictId: CONFLICT_ID });

    expect(resolutions.get).toHaveBeenCalledWith(
      CONFLICT_ID,
      'tenant-1',
      'user-1',
    );
  });

  it('FR-021: POST resolution passes the body, principal, tenant and assigned roles', async () => {
    resolutions.resolve.mockResolvedValue({ published: false });

    await controller.resolve(req, { conflictId: CONFLICT_ID }, dto);

    expect(resolutions.resolve).toHaveBeenCalledWith(
      CONFLICT_ID,
      dto,
      'user-1',
      'tenant-1',
      ['teacher'],
    );
  });

  it('FR-021: both routes refuse a request without tenant context before the service', () => {
    expect(() =>
      controller.getConflict(noTenant, { conflictId: CONFLICT_ID }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.resolve(noTenant, { conflictId: CONFLICT_ID }, dto),
    ).toThrow(BadRequestException);
    expect(resolutions.get).not.toHaveBeenCalled();
    expect(resolutions.resolve).not.toHaveBeenCalled();
  });

  it('FR-021: POST resolution is throttled', () => {
    expect(
      Reflect.getMetadata(
        'THROTTLER:LIMITlong',
        SyncConflictReadController.prototype.resolve,
      ),
    ).toBe(60);
  });
});
