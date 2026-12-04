import { NotFoundException } from '@nestjs/common';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';

export function normalizeWhitelistedEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Database-serialized upsert for the logical (tenant, normalized email) row. */
export function writeEmailWhitelistLogicalRecord(
  prisma: PrismaService,
  tenantId: string,
  email: string,
  description: string,
) {
  const normalizedEmail = normalizeWhitelistedEmail(email);
  return withNaturalKeyLock(
    prisma,
    'email-whitelist',
    [tenantId, normalizedEmail],
    async (tx) => {
      const existing = await tx.email_whitelist.findFirst({
        where: {
          tenant_id: tenantId,
          email_pattern: exactInsensitive(normalizedEmail),
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (!existing) {
        return tx.email_whitelist.create({
          data: {
            tenant_id: tenantId,
            email_pattern: normalizedEmail,
            description,
            is_active: true,
          },
        });
      }
      await tx.email_whitelist.updateMany({
        where: { id: existing.id, tenant_id: tenantId },
        data: { description, is_active: true, updated_at: new Date() },
      });
      const row = await tx.email_whitelist.findFirst({
        where: { id: existing.id, tenant_id: tenantId },
      });
      if (!row) throw new NotFoundException('Whitelisted email not found');
      return row;
    },
  );
}

/** Deactivate every historical duplicate belonging to the selected logical key. */
export async function deactivateEmailWhitelistLogicalRecord(
  prisma: PrismaService,
  tenantId: string,
  id: string,
): Promise<void> {
  const selected = await prisma.email_whitelist.findFirst({
    where: { id, tenant_id: tenantId },
    select: { email_pattern: true },
  });
  if (!selected) throw new NotFoundException('Whitelisted email not found');
  const normalizedEmail = normalizeWhitelistedEmail(selected.email_pattern);
  await withNaturalKeyLock(
    prisma,
    'email-whitelist',
    [tenantId, normalizedEmail],
    async (tx) => {
      await tx.email_whitelist.updateMany({
        where: {
          tenant_id: tenantId,
          email_pattern: exactInsensitive(normalizedEmail),
          is_active: true,
        },
        data: { is_active: false, updated_at: new Date() },
      });
    },
  );
}
