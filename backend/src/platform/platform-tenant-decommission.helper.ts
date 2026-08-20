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
 * The live table exposes `status` and `is_active`. An earlier version of this
 * comment claimed those were "what the rest of the platform already reads to
 * decide whether a tenant is live" — they were not. NOTHING read either column,
 * so this flip revoked nothing and every account in a terminated school kept
 * working. The hard delete at least revoked access as a side effect, via
 * profiles_tenant_id_fkey ON DELETE CASCADE, and replacing it with an
 * unenforced flag removed that without putting anything in its place.
 *
 * They ARE enforced now: auth/tenant-active.guard.ts refuses authentication for
 * a tenant in this state, wired into SupabaseStrategy.validate(). Flipping the
 * flag is reversible — PATCH /platform/tenants/:id with {status:'active'}
 * clears BOTH columns, because updateTenant derives is_active from status; an
 * earlier version wrote status alone and left the tenant permanently locked
 * out — and keeps the financial and academic record intact, which is what
 * "remove this school" almost always means. A genuine purge, for a GDPR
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
