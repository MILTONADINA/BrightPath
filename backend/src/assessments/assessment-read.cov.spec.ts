import { ForbiddenException } from '@nestjs/common';
import {
  assessmentOrganizationScopeWhere,
  assessmentReadScopeWhere,
} from './assessment-read.helper';

const T = 'tenant-1';

describe('assessmentOrganizationScopeWhere edges', () => {
  const prisma = { user_roles: { findMany: jest.fn() } } as never;

  it('applies no extra predicate without a caller or without roles', async () => {
    expect(await assessmentOrganizationScopeWhere(prisma, T)).toEqual({});
    expect(
      await assessmentOrganizationScopeWhere(prisma, T, {
        userId: 'u',
        roles: [],
      }),
    ).toEqual({});
    expect(
      await assessmentOrganizationScopeWhere(prisma, T, { userId: 'u' }),
    ).toEqual({});
  });

  it('fails closed on a caller without identity', async () => {
    await expect(
      assessmentOrganizationScopeWhere(prisma, T, {
        userId: '',
        roles: ['teacher'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('assessmentReadScopeWhere', () => {
  it('fails closed on a missing identity', async () => {
    await expect(
      assessmentReadScopeWhere({} as never, T, { userId: '' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('matches nothing for a caller with no recognised role', async () => {
    expect(
      await assessmentReadScopeWhere({} as never, T, {
        userId: 'u',
        roles: ['student'],
      }),
    ).toEqual({
      tenant_id: T,
      OR: [{ id: { in: [] } }],
    });
  });
});
