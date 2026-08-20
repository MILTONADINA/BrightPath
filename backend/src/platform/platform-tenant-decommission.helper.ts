import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Decommission a tenant. Deliberately NOT a hard delete.
 *
 * 325 tables carry `ON DELETE CASCADE` to tenants(id) — students, grades,
 * payments, medical records, audit logs, every one of them. So
 * `prisma.tenants.delete()` behind an unconfirmed DELETE route erased an entire
 * school in a single statement: no dependant count, no confirmation, no
 * transaction, and nothing to restore from, because `tenants` has no
 * deleted_at either. The service spec asserted that behaviour, which is how it
 * survived review.
 *
 * The live table exposes `status` and `is_active`, which is what the rest of
 * the platform already reads to decide whether a tenant is live. Flipping those
 * is reversible and keeps the financial and academic record intact — which is
 * what "remove this school" almost always means. A genuine purge, for a GDPR
 * erasure or a wound-down customer, is a deliberate evidenced operation and
 * does not belong behind the same button.
 */
export async function decommissionTenant(
  prisma: Pick<PrismaService, 'tenants'>,
  id: string,
): Promise<{ success: true; id: string; decommissioned: true }> {
  const tenant = await prisma.tenants.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!tenant) throw new NotFoundException('Tenant not found');

  await prisma.tenants.update({
    where: { id },
    data: {
      status: 'decommissioned',
      is_active: false,
      updated_at: new Date(),
    },
  });
  return { success: true, id, decommissioned: true };
}
