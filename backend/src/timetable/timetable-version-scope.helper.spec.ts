import { ForbiddenException } from '@nestjs/common';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import * as school from '../common/operational-school-scope.helper';

jest.mock('../common/operational-school-scope.helper', () => ({
  operationalSchoolExists: jest.fn(),
}));

const scope = (tenantWide: boolean, organizationIds: string[]) =>
  ({ tenantWide, organizationIds }) as never;

describe('timetableVersionSchool', () => {
  const findUnique = jest.fn();
  const prisma = { profiles: { findUnique } } as never;
  const exists = school.operationalSchoolExists as jest.Mock;
  beforeEach(() => {
    jest.resetAllMocks();
    exists.mockResolvedValue(true);
  });

  it('uses the profile school when it is inside the actor scope', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: 'o1',
      school_id: null,
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(false, ['o1', 'o2'])),
    ).resolves.toBe('o1');
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'a1' },
      select: { tenant_id: true, organization_id: true, school_id: true },
    });
    expect(exists).toHaveBeenCalledWith(prisma, 't1', 'o1');
  });

  it('falls back to the legacy school_id and allows tenant-wide scope', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: null,
      school_id: 's9',
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(true, [])),
    ).resolves.toBe('s9');
  });

  it('refuses a profile school outside the scope', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: 'o3',
      school_id: null,
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(false, ['o1'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(exists).not.toHaveBeenCalled();
  });

  it('refuses a missing or foreign-tenant profile', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(true, [])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    findUnique.mockResolvedValue({
      tenant_id: 'other',
      organization_id: 'o1',
      school_id: null,
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(true, [])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses the single scoped school when the profile has none', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: null,
      school_id: null,
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(false, ['o1'])),
    ).resolves.toBe('o1');
  });

  it('refuses to guess among several schools or for tenant-wide actors without a school', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: null,
      school_id: null,
    });
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(false, ['o1', 'o2'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(true, ['o1'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a school that no longer exists operationally', async () => {
    findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: 'o1',
      school_id: null,
    });
    exists.mockResolvedValue(false);
    await expect(
      timetableVersionSchool(prisma, 'a1', 't1', scope(false, ['o1'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
