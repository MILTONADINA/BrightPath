import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Row = Prisma.clinic_visitsGetPayload<Record<string, never>>;

/**
 * R9-22: idempotent offline-replay write for a clinic visit.
 *
 * A device reuses ONE client-minted UUID for the online POST `id` and the
 * offline-replay op, so a write the server committed but whose response was
 * lost dedupes here instead of double-inserting a medical record. The
 * existence check is tenant-scoped, so a guessed/foreign id can never overwrite
 * another tenant's clinic record.
 *
 * Returns the row when the id already exists (updated in place); returns null
 * when the caller should fall through to a fresh `create` (stamping `data.id`).
 */
export async function upsertClinicVisitById(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Prisma.clinic_visitsCreateInput,
): Promise<Row | null> {
  const existing = await prisma.clinic_visits.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!existing) {
    data.id = id;
    return null;
  }
  return prisma.clinic_visits.update({
    where: { id },
    data: { ...data, updated_at: new Date() },
  });
}
