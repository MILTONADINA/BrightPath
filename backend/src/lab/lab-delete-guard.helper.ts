import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Guard the hard delete of a `lab_equipment` row.
 *
 * `lab_maintenance.equipment_id` is declared
 * `@relation(fields: [equipment_id], references: [id], onDelete: Cascade, onUpdate: NoAction)`
 * (schema.prisma:2938, mirrored by
 * `lab_maintenance_equipment_id_fkey ... ON DELETE CASCADE` in
 * 20260117000000_baseline.sql:12249). So a plain
 * `lab_equipment.deleteMany({ id })` silently takes every maintenance row for
 * that asset with it — including `cost Decimal(10,2)` (schema.prisma:2933),
 * `performed_by` and `completed_at`. That is the asset register's service
 * history AND a finance trail, destroyed with no warning and no recovery path.
 *
 * `lab_equipment` has NO `deleted_at` column (schema.prisma:2894-2919 — verified,
 * not assumed), so a soft delete is not available without a migration. We
 * therefore follow the other half of the established shape used by
 * `student-soft-delete.helper.ts`: history is retained BY DESIGN, so refuse the
 * destructive delete once history exists and steer the caller to a terminal
 * status instead. `lab_equipment.status` is a free-form `VARCHAR(50)` with no
 * CHECK constraint (baseline.sql:3337) and `UpdateEquipmentStatusDto` accepts
 * any string <= 50 chars, so retiring the asset via
 * `PATCH /lab/equipment/:id/status` is already a supported configuration — no
 * new column, enum or endpoint is invented here.
 *
 * Equipment with no maintenance history (e.g. a mistyped asset created minutes
 * ago) still deletes exactly as before, so the mistake-cleanup path is intact.
 *
 * TENANT NOTE — the count is deliberately keyed on `equipment_id` ALONE:
 *   - the caller (`LabService.deleteEquipment`) has already proven the equipment
 *     belongs to the caller's tenant via `findEquipmentById(id, tenantId)`, which
 *     404s on a missing/foreign id, so this is never reachable for another
 *     tenant's asset and is not a cross-tenant existence oracle;
 *   - the FK cascade itself is tenant-blind. A maintenance row mis-stamped with
 *     a foreign `tenant_id` (possible for rows written before `createMaintenance`
 *     started validating equipment ownership) would still be destroyed by the
 *     cascade. A `tenant_id`-scoped count would not see it and would let exactly
 *     the row we are trying to protect be deleted.
 */
export async function assertEquipmentSafeToDelete(
  prisma: Pick<PrismaService, 'lab_maintenance'>,
  equipmentId: string,
): Promise<void> {
  const historyCount = await prisma.lab_maintenance.count({
    where: { equipment_id: equipmentId },
  });

  if (historyCount > 0) {
    throw new ConflictException(
      `Cannot delete lab equipment: ${historyCount} maintenance record(s) ` +
        'reference it, and deleting the equipment would permanently destroy ' +
        'their maintenance and cost history. Retire the asset instead via ' +
        "PATCH /lab/equipment/{id}/status (e.g. 'retired' or 'out_of_order').",
    );
  }
}
