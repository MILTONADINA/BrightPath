import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * INV-TENANCY-100: a school or person named in a request body is looked up with
 * the caller's tenant in the WHERE before anything is written. The service role
 * bypasses RLS, a tenant-wide role scope covers any string, and the foreign keys
 * do not carry the tenant. A foreign id, an unknown id and a row that fails the
 * school rule all answer with the same 404 message.
 */

/** A leaf school of the tenant (never a group root); returns its stored id. */
export async function requireTenantSchool(
  db: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationId: string,
  notFoundMessage: string,
): Promise<string> {
  const school = await db.organizations.findFirst({
    where: {
      id: organizationId,
      tenant_id: tenantId,
      type: { not: 'group' },
    },
    select: { id: true },
  });
  if (!school) throw new NotFoundException(notFoundMessage);
  return school.id;
}

/**
 * A user of the tenant. `organizationId` is passed when the person is given a
 * school's record: the profile must then belong to that school.
 */
export async function requireTenantPerson(
  db: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  personId: string,
  notFoundMessage: string,
  organizationId?: string,
): Promise<void> {
  const person = await db.profiles.findFirst({
    where: {
      id: personId,
      tenant_id: tenantId,
      ...(organizationId ? { organization_id: organizationId } : {}),
    },
    select: { id: true },
  });
  if (!person) throw new NotFoundException(notFoundMessage);
}
