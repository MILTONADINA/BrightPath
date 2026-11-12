import { Reflector } from '@nestjs/core';
import { OfflinePreloadController } from './offline-preload.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OfflinePreloadController', () => {
  let service: { preload: jest.Mock };
  let controller: OfflinePreloadController;
  const bundle = {
    students: [],
    classes: [],
    subjects: [],
    attendance: [],
    messages: [],
  };
  const req = (sub: string) => ({ user: { sub, tenant_id: 'tenant-1' } }) as never;
  const envelope = { journey_id: 'offline.preload' };
  let envelopes: { requireAdmitted: jest.Mock };

  beforeEach(() => {
    service = { preload: jest.fn().mockResolvedValue(bundle) };
    // Feature 39 FR-001: an admitted envelope stub; denial is covered by
    // offline-envelope-admission.fr-001.spec.ts.
    envelopes = { requireAdmitted: jest.fn().mockReturnValue(envelope) };
    controller = new OfflinePreloadController(service as never, envelopes as never);
  });

  it('delegates preload using the JWT subject', async () => {
    const out = await controller.preload(req('user-1'));
    expect(service.preload).toHaveBeenCalledWith('user-1');
    expect(envelopes.requireAdmitted).toHaveBeenCalledWith('offline.preload', 'user-1', 'tenant-1');
    expect(out).toEqual({ ...bundle, envelope });
  });

  describe('RBAC posture (guard metadata)', () => {
    const reflector = new Reflector();

    it('never applies @SkipRoles at the class or handler level', () => {
      expect(
        reflector.get(SKIP_ROLES_KEY, OfflinePreloadController),
      ).toBeUndefined();
      expect(
        reflector.get(
          SKIP_ROLES_KEY,
          OfflinePreloadController.prototype.preload,
        ),
      ).toBeUndefined();
    });

    it('gates preload behind staff roles only', () => {
      const roles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        OfflinePreloadController.prototype.preload,
        OfflinePreloadController,
      ]);
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.SCHOOL_ADMIN,
        UserRole.PRINCIPAL,
        UserRole.DEPUTY_PRINCIPAL,
        UserRole.DIRECTOR_OF_STUDIES,
        UserRole.REGISTRAR,
        UserRole.HOD,
        UserRole.CLASS_TEACHER,
        UserRole.TEACHER,
      ]);
      expect(roles).not.toContain(UserRole.PARENT);
      expect(roles).not.toContain(UserRole.STUDENT);
    });
  });
});
