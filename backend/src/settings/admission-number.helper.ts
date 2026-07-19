import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Atomically claim the next admission number for a tenant, SEEDING a settings
 * row when none exists.
 *
 * The old path returned a constant '0001' whenever the tenant had no
 * `admission_number_settings` row — so every new student in such a tenant got
 * the same admission number. This single `INSERT ... ON CONFLICT` statement
 * both seeds the row on first use (claiming start_number 1, next 2) and
 * increments-and-returns thereafter, so it is race-safe: two concurrent
 * admissions each receive a distinct, advancing number.
 */
export async function claimNextAdmissionNumber(
  prisma: PrismaService,
  tenantId: string,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ current_number: number }>>(
    Prisma.sql`
      INSERT INTO public.admission_number_settings (tenant_id, current_number, updated_at)
      VALUES (${tenantId}::uuid, 2, now())
      ON CONFLICT (tenant_id) DO UPDATE
      SET current_number = COALESCE(admission_number_settings.current_number, 1) + 1,
          updated_at = now()
      RETURNING current_number - 1 AS current_number`,
  );
  return Number(rows?.[0]?.current_number ?? 1);
}
