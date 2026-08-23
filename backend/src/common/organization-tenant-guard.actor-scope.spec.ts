import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertOrganizationAccessibleToActor,
  assertOrganizationInTenant,
  resolveActorOrganizationId,
} from './organization-tenant-guard';

/**
 * INV-TENANCY-002 — the repo's canonical organization-FK guard compared
 * `tenant_id` only, so a client-supplied `organization_id` was accepted on the
 * authority of a role row from a DIFFERENT school: a school-A librarian created
 * catalogue rows inside school B, a school-A admin read school B's programmes.
 */
describe('organization tenant guard — actor scope', () => {
  const makePrisma = (
    roleRows: { role: string; organization_id?: string | null }[],
    organizations: { id: string }[] = [{ id: 'school-a' }],
  ) =>
    ({
      organizations: {
        findFirst: jest.fn(
          async ({ where }: { where: { id?: string } }) =>
            organizations.find((org) => !where.id || org.id === where.id) ??
            null,
        ),
        findMany: jest.fn().mockResolvedValue(organizations),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    }) as never;

  it('refuses an in-tenant organization the caller has no role row for', async () => {
    const prisma = makePrisma(
      [{ role: 'admin', organization_id: 'school-a' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'admin-a'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-a', 'admin-a'),
    ).resolves.toBeUndefined();
  });

  it('still 404s an organization belonging to another tenant', async () => {
    const prisma = makePrisma([{ role: 'admin' }], []);

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-x', 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('leaves a tenant-wide caller unaffected', async () => {
    const prisma = makePrisma([{ role: 'admin' }], [{ id: 'school-b' }]);

    await expect(
      assertOrganizationInTenant(prisma, 't1', 'school-b', 'admin-1'),
    ).resolves.toBeUndefined();
  });

  it('the strict form requires the caller to be named', async () => {
    const prisma = makePrisma([{ role: 'admin' }]);

    await expect(
      assertOrganizationAccessibleToActor(prisma, 't1', '', 'school-a'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('resolves the caller own school instead of any school in the tenant', async () => {
    const prisma = makePrisma(
      [{ role: 'admin', organization_id: 'school-b' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      resolveActorOrganizationId(prisma, 't1', 'admin-b'),
    ).resolves.toBe('school-b');
  });

  it('refuses to invent a school for a multi-school tenant', async () => {
    const prisma = makePrisma(
      [{ role: 'owner' }],
      [{ id: 'school-a' }, { id: 'school-b' }],
    );

    await expect(
      resolveActorOrganizationId(prisma, 't1', 'owner-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('keeps the single-organization tenant working', async () => {
    const prisma = makePrisma([{ role: 'owner' }], [{ id: 'school-a' }]);

    await expect(
      resolveActorOrganizationId(prisma, 't1', 'owner-1'),
    ).resolves.toBe('school-a');
  });
});
