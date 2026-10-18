import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { FinanceStudentFeesController } from './finance-student-fees.controller';

describe('FinanceStudentFeesController', () => {
  const scope = { tenantWide: false, organizationIds: ['school-1'] };
  const request = {
    user: { sub: 'user-1' },
    organizationScope: scope,
  } as any;

  it('forwards pagination and organization scope to both page shapes', async () => {
    const dashboard = {
      getStudentFees: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      getStudentFeesDetailed: jest
        .fn()
        .mockResolvedValue({ data: [], meta: {} }),
    };
    const controller = new FinanceStudentFeesController(dashboard as any);
    await controller.list(request, 'student-1', {
      limit: 40,
      after: 'cursor-1',
    });
    await controller.detailed(request, 'student-1', {
      limit: 20,
      after: 'cursor-2',
    });
    expect(dashboard.getStudentFees).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      40,
      'cursor-1',
      scope,
    );
    expect(dashboard.getStudentFeesDetailed).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      20,
      'cursor-2',
      scope,
    );
  });

  it('admits payer roles only behind ParentChildGuard', () => {
    for (const method of ['list', 'detailed'] as const) {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        FinanceStudentFeesController.prototype[method],
      ) as string[];
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.PARENT, UserRole.STUDENT]),
      );
    }
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      FinanceStudentFeesController,
    ) as Array<{ name?: string }>;
    expect(guards.map((guard) => guard.name)).toContain(ParentChildGuard.name);
  });
});
