import { ForbiddenException } from '@nestjs/common';
import { AuthController } from './auth.controller';

describe('AuthController permission target organization scope', () => {
  const request = {
    user: { sub: 'caller', tenant_id: 'tenant-1' },
  } as never;
  const controllerWith = (callerRows: unknown[], targetRows: unknown[]) => {
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce(callerRows)
        .mockResolvedValueOnce(targetRows),
    };
    return {
      controller: new AuthController(prisma as never, {} as never),
      prisma,
    };
  };

  it('denies admin@school-A inspecting a school-B user', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('does not union an unrelated school-B role into admin authority', async () => {
    const { controller } = controllerWith(
      [
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('preserves same-school inspection', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ role: 'teacher', organization_id: 'school-a' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).resolves.toEqual({ allowed: true, roles: ['teacher'] });
  });

  it('preserves explicit tenant-wide evaluator authority', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: null }],
      [{ role: 'teacher', organization_id: 'school-b' }],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).resolves.toEqual({ allowed: true, roles: ['teacher'] });
  });

  it('fails closed when the target has no organization-bearing role row', async () => {
    const { controller } = controllerWith(
      [{ role: 'admin', organization_id: 'school-a' }],
      [],
    );
    await expect(
      controller.checkPermission(request, {
        userId: 'target',
        action: 'read.grades',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
