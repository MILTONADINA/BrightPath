import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type PrincipalMemberClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * Require an active staff identity in the transfer tenant and lock it for the
 * rest of the current transaction. staff.user_id is unique and is the stable
 * tenant-membership link even for legacy profiles whose tenant_id is null.
 */
export async function assertActivePrincipalMember(
  prisma: PrincipalMemberClient,
  tenantId: string,
  userId: string,
  label: 'Source' | 'Target',
): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT s.id
      FROM public.staff AS s
      JOIN public.profiles AS p ON p.id = s.user_id
     WHERE s.tenant_id = ${tenantId}::uuid
       AND s.user_id = ${userId}::uuid
       AND s.deleted_at IS NULL
       AND LOWER(s.employment_status) <> 'terminated'
       AND p.archived_at IS NULL
       AND LOWER(COALESCE(p.status, 'active')) = 'active'
     LIMIT 1
       FOR UPDATE OF s, p
  `);

  if (rows.length === 0) {
    throw new BadRequestException(
      `${label} principal is not active staff in this tenant`,
    );
  }
}
