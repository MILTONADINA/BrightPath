import { BadRequestException, NotFoundException } from '@nestjs/common';
import { assertOrganizationInTenant } from './organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';

describe('assertOrganizationInTenant (R42-02)', () => {
  const findFirst = jest.fn();
  const prisma = {
    organizations: { findFirst },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
  } as unknown as PrismaService;

  afterEach(() => jest.clearAllMocks());

  it('returns early (no query) when organizationId is undefined', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', undefined, 'actor-1', [
        'owner',
      ]),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('returns early (no query) when organizationId is null', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', null, 'actor-1', [
        'owner',
      ]),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('rejects (no query) a non-string organizationId with a 400, not a TypeError 500', async () => {
    for (const value of [123, {}, ['x'], true]) {
      await expect(
        assertOrganizationInTenant(
          prisma,
          'tenant-1',
          value as unknown as string,
          'actor-1',
          ['owner'],
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('rejects (no query) an empty-string organizationId: it is not "no school"', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', '', 'actor-1', ['owner']),
    ).rejects.toThrow('organization_id must not be empty');
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('resolves when the organization belongs to the caller tenant', async () => {
    findFirst.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
    });

    await expect(
      assertOrganizationInTenant(
        prisma,
        'tenant-1',
        '11111111-1111-4111-8111-111111111111',
        'actor-1',
        ['owner'],
      ),
    ).resolves.toBeUndefined();

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: '11111111-1111-4111-8111-111111111111',
        tenant_id: 'tenant-1',
      },
      select: { id: true },
    });
  });

  it('throws NotFoundException for a foreign-tenant organization', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      assertOrganizationInTenant(
        prisma,
        'tenant-1',
        '22222222-2222-4222-8222-222222222222',
        'actor-1',
        ['owner'],
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
