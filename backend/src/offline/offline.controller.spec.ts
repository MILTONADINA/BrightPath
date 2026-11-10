import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OfflineController } from './offline.controller';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('OfflineController', () => {
  let packs: {
    list: jest.Mock;
    create: jest.Mock;
    recordDownload: jest.Mock;
    logInstall: jest.Mock;
  };
  let controller: OfflineController;
  const req = (tenant?: string | null) =>
    ({ user: { sub: 'u1', tenant_id: tenant } }) as never;

  beforeEach(() => {
    packs = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'p1' }),
      recordDownload: jest.fn().mockResolvedValue(undefined),
      logInstall: jest.fn().mockResolvedValue(undefined),
    };
    controller = new OfflineController(packs as never);
  });

  it('rejects a request with no tenant context', () => {
    expect(() => controller.list(req(null))).toThrow(BadRequestException);
    expect(() => controller.list({ user: undefined } as never)).toThrow(
      BadRequestException,
    );
  });

  it('lists packs, forwarding the class filter', async () => {
    await controller.list(req('t1'), 'cls-1');
    expect(packs.list).toHaveBeenCalledWith('t1', 'cls-1');
  });

  it('creates a pack scoped to the JWT tenant', async () => {
    await controller.create(req('t1'), { name: 'X' });
    expect(packs.create).toHaveBeenCalledWith('t1', { name: 'X' });
  });

  it('records a download using the JWT user + tenant', async () => {
    const out = await controller.download(req('t1'), 'pack-1', {
      device_info: { device_id: 'd1' },
    });
    expect(packs.recordDownload).toHaveBeenCalledWith('t1', 'u1', 'pack-1', {
      device_id: 'd1',
    });
    expect(out).toEqual({ success: true });
  });

  it('FR-011: refuses a PWA install with RELEASE.OPERATION.DISABLED while PWA mode is off, writing nothing', async () => {
    await expect(
      controller.install(req('t1'), {
        device_info: { platform: 'android' },
        install_source: 'browser',
      }),
    ).rejects.toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    expect(packs.logInstall).not.toHaveBeenCalled();
  });

  describe('RBAC posture (guard metadata)', () => {
    const reflector = new Reflector();
    // Mirror RolesGuard.canActivate: SKIP_ROLES is resolved [handler, class]
    // first and short-circuits, so a class-level skip would defeat any
    // method @Roles(). These assertions prove the skip is NOT on the class.
    const skip = (method: keyof OfflineController) =>
      reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, [
        OfflineController.prototype[method],
        OfflineController,
      ]);
    const roles = (method: keyof OfflineController) =>
      reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        OfflineController.prototype[method],
        OfflineController,
      ]);

    it('does NOT apply @SkipRoles() at the class level', () => {
      expect(reflector.get(SKIP_ROLES_KEY, OfflineController)).toBeUndefined();
    });

    it('keeps consumer routes (list/download/install) auth-only via @SkipRoles', () => {
      expect(skip('list')).toBe(true);
      expect(skip('download')).toBe(true);
      expect(skip('install')).toBe(true);
      // No role policy on consumer routes (skip is sufficient).
      expect(roles('list')).toBeUndefined();
    });

    it('gates the authoring write (create) behind staff roles, never skipped', () => {
      expect(skip('create')).toBeUndefined();
      expect(roles('create')).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ]);
    });
  });
});
