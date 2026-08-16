import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export function generatePlaintextBackupCodes(count: number): string[] {
  return Array.from({ length: count }, () => randomBytes(4).toString('hex'));
}

function hashCode(code: string): string {
  return createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
}

/** Serialize replacement before the invalidation statement takes a snapshot. */
export async function replaceMfaBackupCodes(
  prisma: PrismaService,
  userId: string,
  tenantId: string | undefined,
  codes: string[],
): Promise<void> {
  const now = new Date();
  const tenant = tenantId ?? null;
  const values = codes.map(
    (code) => Prisma.sql`(${userId}::uuid, ${tenant}::uuid, ${hashCode(code)})`,
  );
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`mfa-backup:${userId}`}))`,
    );
    await tx.$executeRaw(Prisma.sql`
      UPDATE public.mfa_backup_codes
         SET used_at = ${now}
       WHERE user_id = ${userId}::uuid AND used_at IS NULL
    `);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.mfa_backup_codes (user_id, tenant_id, code_hash)
      VALUES ${Prisma.join(values)}
    `);
  });
}
