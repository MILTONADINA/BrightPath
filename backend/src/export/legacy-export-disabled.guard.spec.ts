import { HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ExportController } from './export.controller';
import { ExportGradesController } from './export-grades.controller';
import { ExportStudentsController } from './export-students.controller';
import { LegacyExportDisabledGuard } from './legacy-export-disabled.guard';

/**
 * SC-007 (legacy synchronous export routes unreachable in the V1 build).
 * Route scan: every controller that serves a legacy export route is guarded by
 * LegacyExportDisabledGuard, and that guard runs before any other guard.
 */
describe('SC-007 legacy synchronous export routes are unreachable in V1', () => {
  const legacyControllers = [
    ExportController,
    ExportStudentsController,
    ExportGradesController,
  ];

  it.each(legacyControllers.map((c) => [c.name, c]))(
    '%s runs LegacyExportDisabledGuard first, before authentication and roles',
    (_name, controller) => {
      const guards: unknown[] = Reflect.getMetadata(
        GUARDS_METADATA,
        controller as object,
      );
      expect(guards[0]).toBe(LegacyExportDisabledGuard);
    },
  );

  it('refuses with the registered RELEASE.OPERATION.DISABLED code and status 404', () => {
    const guard = new LegacyExportDisabledGuard();

    let caught: unknown;
    try {
      guard.canActivate();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(404);
    expect((caught as HttpException).getResponse()).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });
});
