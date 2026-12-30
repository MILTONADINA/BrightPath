jest.mock('./offline-recovery.helper', () => ({
  offlineRecoveryBoundaryForActor: jest
    .fn()
    .mockResolvedValue({ boundary: 'none' }),
  pageOfflineRecoveryAdmissions: jest.fn(),
}));
import { ForbiddenException } from '@nestjs/common';
import { offlineRecoveryBoundaryForActor } from './offline-recovery.helper';
import { OfflineRecoveryController } from './offline-recovery.controller';

describe('offline recovery controller', () => {
  const prisma = { tag: 'prisma' };
  const controller = new OfflineRecoveryController(prisma as never);

  it('reads the boundary for the authenticated actor', async () => {
    await expect(
      controller.boundary({ user: { tenant_id: 't', sub: 'u' } } as never),
    ).resolves.toEqual({ boundary: 'none' });
    expect(offlineRecoveryBoundaryForActor).toHaveBeenCalledWith(
      prisma,
      't',
      'u',
    );
  });

  it('forbids an admissions read while the grant table is empty', () => {
    expect(() =>
      controller.admissions(
        { userRoles: ['platform_admin'] } as never,
        {} as never,
      ),
    ).toThrow(ForbiddenException);
  });
});
