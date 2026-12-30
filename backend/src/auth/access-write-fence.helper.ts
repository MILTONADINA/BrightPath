import { Prisma } from '@prisma/client';

/**
 * The removal's half of the write fence (FEATURE-30 FR-019; migration
 * 20261223215300). Every grant write and revocation record also writes the row
 * of its school and its person. A SERIALIZABLE removal that writes the same
 * row is aborted by PostgreSQL when a writer committed after its snapshot, and
 * its retry reads what that writer wrote. Take the grant locks first, school
 * before person.
 */
export async function fenceAccessWrites(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  tenantId: string,
  kind: 'school' | 'person',
  subjectId: string,
): Promise<void> {
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.access_write_fences AS f
      (tenant_id, subject_kind, subject_id)
    VALUES (${tenantId}::uuid, ${kind}, ${subjectId}::uuid)
    ON CONFLICT (tenant_id, subject_kind, subject_id)
    DO UPDATE SET writes = f.writes + 1
  `);
}
