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
  const req = (sub: string) => ({ user: { sub } }) as never;

  beforeEach(() => {
    service = { preload: jest.fn().mockResolvedValue(bundle) };
    controller = new OfflinePreloadController(service as never);
  });

  it('FR-010: preload is disabled before any read while no offline journey is admitted', () => {
    let caught: unknown;
    try {
      void controller.preload(req('user-1'));
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    expect(service.preload).not.toHaveBeenCalled();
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
