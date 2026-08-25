import { PayloadTooLargeException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { clinicStudentScopeWhere } from './clinic-visit-organization-scope.helper';

describe('clinicStudentScopeWhere materialisation ceiling', () => {
  it('fails closed before an exhaustive student page exceeds 200,000 rows', async () => {
    const fullPage = Array.from({ length: 500 }, (_, index) => ({
      id: `student-${index}`,
    }));
    const findMany = jest
      .fn()
      .mockImplementationOnce(async () => fullPage)
      .mockImplementation(async () =>
        findMany.mock.calls.length <= 400
          ? fullPage
          : [{ id: 'student-overflow' }],
      );
    const prisma = { students: { findMany } } as unknown as PrismaService;

    await expect(
      clinicStudentScopeWhere(prisma, 'tenant-1', {
        tenantWide: false,
        organizationIds: ['school-1'],
      }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(findMany).toHaveBeenCalledTimes(401);
  });
});
