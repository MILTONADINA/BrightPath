import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  backupCodeDigest,
  generateBackupCode,
} from './mfa-backup-code-digest.helper';

export function generatePlaintextBackupCodes(count: number): string[] {
  return Array.from({ length: count }, () => generateBackupCode());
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
  // Digest first: with no key configured this throws before any row changes.
  const values = codes.map(
    (code) =>
      Prisma.sql`(${userId}::uuid, ${tenant}::uuid, ${backupCodeDigest(userId, code)})`,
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
