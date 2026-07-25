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
 * The replay branch is a strict NO-OP: it returns the stored row untouched and
 * never re-applies the create payload. `ClinicVisitsService.create` builds
 * `data` with every optional clinical field coerced to a value (`diagnosis ??
 * null`, `status ?? 'observation'`, `return_to_class ?? true`), so writing it
 * over an existing row would silently erase clinical edits (diagnosis,
 * treatment, prescription, referral) made between the original create and the
 * replay — first write wins on a create, later edits belong to PATCH.
 *
 * Returns the stored row when the id already exists; returns null when the
 * caller should fall through to a fresh `create` (stamping `data.id`).
 */
export async function upsertClinicVisitById(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Prisma.clinic_visitsCreateInput,
): Promise<Row | null> {
  const existing = await prisma.clinic_visits.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!existing) {
    data.id = id;
    return null;
  }
  return existing;
}
