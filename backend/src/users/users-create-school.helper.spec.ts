import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveCreateProfileSchool } from './users-create-school.helper';

function prisma(found: { id: string } | null) {
  const findFirst = jest.fn().mockResolvedValue(found);
  return {
    client: { organizations: { findFirst } } as unknown as PrismaService,
    findFirst,
  };
}

const multiSchool = {
  tenantWide: false,
  organizationIds: ['school-a', 'school-b'],
} as never;
const tenantWide = { tenantWide: true, organizationIds: [] } as never;

describe('resolveCreateProfileSchool (INV-TENANCY-002)', () => {
  it('a multi-school admin files the profile under the named in-scope school', async () => {
    const { client } = prisma(null);
    await expect(
      resolveCreateProfileSchool(client, 't1', multiSchool, 'school-b'),
    ).resolves.toBe('school-b');
  });

  it('a multi-school admin cannot name a school outside its scope', async () => {
    const { client } = prisma(null);
    await expect(
      resolveCreateProfileSchool(client, 't1', multiSchool, 'school-z'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a multi-school admin without a named school is refused as ambiguous', async () => {
    const { client } = prisma(null);
    await expect(
      resolveCreateProfileSchool(client, 't1', multiSchool, undefined),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a tenant-wide admin may only name a school of its own tenant', async () => {
    const { client, findFirst } = prisma(null);
    await expect(
      resolveCreateProfileSchool(client, 't1', tenantWide, 'school-other'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'school-other', tenant_id: 't1' },
      select: { id: true },
    });
  });

  it('a tenant-wide admin naming a tenant school files the profile there', async () => {
    const { client } = prisma({ id: 'school-a' });
    await expect(
      resolveCreateProfileSchool(client, 't1', tenantWide, 'school-a'),
    ).resolves.toBe('school-a');
  });

  it('a tenant-wide admin without a named school writes no school', async () => {
    const { client, findFirst } = prisma(null);
    await expect(
      resolveCreateProfileSchool(client, 't1', tenantWide, undefined),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });
});
