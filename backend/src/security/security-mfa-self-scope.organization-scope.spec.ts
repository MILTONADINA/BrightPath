import { ForbiddenException } from '@nestjs/common';
import { assertMfaSelfOrAdmin } from './security-mfa-self-scope';

type RoleRow = {
  user_id: string;
  role: string;
  organization_id: string | null;
};

describe('assertMfaSelfOrAdmin organization capability scope', () => {
  const request = (caller = 'caller') =>
    ({ user: { sub: caller, tenant_id: 'tenant-1' } }) as never;
  const prismaWith = (rows: RoleRow[]) =>
    ({ $queryRaw: jest.fn().mockResolvedValue(rows) }) as never;

  it('preserves self-service without reading another identity', async () => {
    const prisma = prismaWith([]);
    await expect(
      assertMfaSelfOrAdmin(prisma, request(), 'caller'),
    ).resolves.toBeUndefined();
    expect((prisma as any).$queryRaw).not.toHaveBeenCalled();
  });

  it('denies admin@school-A recovery of a school-B user', async () => {
    const prisma = prismaWith([
      { user_id: 'caller', role: 'admin', organization_id: 'school-a' },
      { user_id: 'target', role: 'teacher', organization_id: 'school-b' },
    ]);
    await expect(
      assertMfaSelfOrAdmin(prisma, request(), 'target'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('does not let an unrelated school-B role widen admin@school-A', async () => {
    const prisma = prismaWith([
      { user_id: 'caller', role: 'admin', organization_id: 'school-a' },
      { user_id: 'caller', role: 'student', organization_id: 'school-b' },
      { user_id: 'target', role: 'teacher', organization_id: 'school-b' },
    ]);
    await expect(
      assertMfaSelfOrAdmin(prisma, request(), 'target'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('preserves same-school elevated recovery', async () => {
    const prisma = prismaWith([
      { user_id: 'caller', role: 'admin', organization_id: 'school-a' },
      { user_id: 'target', role: 'teacher', organization_id: 'school-a' },
    ]);
    await expect(
      assertMfaSelfOrAdmin(prisma, request(), 'target'),
    ).resolves.toBeUndefined();
  });

  it('preserves an explicit tenant-wide elevated row', async () => {
    const prisma = prismaWith([
      { user_id: 'caller', role: 'admin', organization_id: null },
      { user_id: 'target', role: 'teacher', organization_id: 'school-b' },
    ]);
    await expect(
      assertMfaSelfOrAdmin(prisma, request(), 'target'),
    ).resolves.toBeUndefined();
  });

  it('fails closed for an absent or ambiguous target school', async () => {
    await expect(
      assertMfaSelfOrAdmin(
        prismaWith([
          { user_id: 'caller', role: 'admin', organization_id: 'school-a' },
        ]),
        request(),
        'target',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertMfaSelfOrAdmin(
        prismaWith([
          { user_id: 'caller', role: 'admin', organization_id: 'school-a' },
          { user_id: 'caller', role: 'admin', organization_id: 'school-b' },
          { user_id: 'target', role: 'teacher', organization_id: 'school-a' },
          { user_id: 'target', role: 'teacher', organization_id: 'school-b' },
        ]),
        request(),
        'target',
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
