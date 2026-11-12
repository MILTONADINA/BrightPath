import { Reflector } from '@nestjs/core';
import { OfflinePreloadController } from './offline-preload.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OfflinePreloadController', () => {
  let service: { preload: jest.Mock };
  const datasets = { describe: jest.fn() };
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
    controller = new OfflinePreloadController(
      service as never,
      datasets as never,
    );
  });

  it('FR-001: the dataset policy route delegates the validated dataset id and returns no tenant data', () => {
    datasets.describe.mockReturnValue({ dataset_id: 'staff_offline_preload' });
    expect(
      controller.describeDataset({ datasetId: 'staff_offline_preload' }),
    ).toEqual({ dataset_id: 'staff_offline_preload' });
    expect(datasets.describe).toHaveBeenCalledWith('staff_offline_preload');
  });

  it('FR-029: refuses the unlisted legacy bundle before delegating to the service', () => {
    let caught: unknown;
    try {
      void controller.preload(req('user-1'));
    } catch (err) {
      caught = err;
    }
    expect((caught as { code?: string }).code).toBe('SYNC.DATASET.NOT_LISTED');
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

    it('FR-001: the dataset policy route is staff-only and never skips roles', () => {
      const handler = OfflinePreloadController.prototype.describeDataset;
      expect(reflector.get(SKIP_ROLES_KEY, handler)).toBeUndefined();
      const roles = reflector.get<string[]>(ROLES_KEY, handler);
      expect(roles).toContain(UserRole.TEACHER);
      expect(roles).not.toContain(UserRole.PARENT);
      expect(roles).not.toContain(UserRole.STUDENT);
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
