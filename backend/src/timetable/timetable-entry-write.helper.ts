import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertNoTimetableConflicts } from './timetable-conflict-guard';
import { assertTimetableEntryFksInTenant } from './timetable-entry-tenant-guard';
import {
  assertValidSlot,
  assertValidSlotForUpdate,
} from './timetable-slot-guard';
import { coerceSlotTimes } from './timetable-time-coerce';
import { assertNoConflictsForUpdate } from './timetable-update-conflict-guard';
import { lockTimetableEntryWriteScopes } from './timetable-entry-write-lock.helper';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const ENTRY_INCLUDE = {
  class_sections: true,
  subjects: { select: SUBJECT_APPLIED_SELECT },
  staff: { select: STAFF_IDENTITY_SELECT },
} satisfies Prisma.timetable_entriesInclude;

/**
 * Create one entry inside the caller's transaction. The parent lock MUST stay
 * before the committed-candidate query: taking it after the read would still
 * let two requests both observe no conflict and double-book a teacher or room.
 */
export async function createTimetableEntryInTransaction(
  tx: Prisma.TransactionClient,
  data: Prisma.timetable_entriesUncheckedCreateInput,
  tenantId: string,
  organizationScope?: ActorOrganizationScope,
) {
  assertValidSlot(data);
  // R9-01: validate every client FK belongs to the caller's tenant before the
  // create — otherwise the include join below leaks the foreign tenant's
  // subject/section names and teacher PII.
  await assertTimetableEntryFksInTenant(
    tx,
    tenantId,
    [data],
    organizationScope,
  );
  await lockTimetableEntryWriteScopes(tx, tenantId, [data.timetable_id]);
  // R63: reject a teacher/class/room double-booking (the DB @@unique only
  // covers one section's exact period, not a resource across two sections).
  await assertNoTimetableConflicts(tx, tenantId, [data]);
  // Coerce validated HH:MM strings to @db.Time-compatible Date values; Prisma
  // rejects a raw HH:MM string with PrismaClientValidationError.
  return tx.timetable_entries.create({
    data: { ...coerceSlotTimes(data), tenant_id: tenantId },
    include: ENTRY_INCLUDE,
  });
}

/**
 * Update an entry in the same transaction that owns the target timetable lock.
 */
export async function updateTimetableEntryInTransaction(
  tx: Prisma.TransactionClient,
  id: string,
  tenantId: string,
  data: Prisma.timetable_entriesUncheckedUpdateInput,
  organizationScope?: ActorOrganizationScope,
) {
  // Read only enough to identify the stable parent lock. This is NOT the
  // authoritative merge snapshot: concurrent PATCHes may change another field
  // while this transaction waits for the timetable lock.
  const scope = await tx.timetable_entries.findFirst({
    where: { id, tenant_id: tenantId },
    select: { timetable_id: true },
  });
  if (!scope) throw new NotFoundException('Timetable entry not found');

  // The public UpdateTimetableEntryDto cannot move timetable_id. The broader
  // internal Prisma type can, so include any requested target to make that
  // direct move's conflict check lock both parents in deterministic order.
  const requestedTimetableId =
    typeof data.timetable_id === 'string' ? data.timetable_id : null;
  await lockTimetableEntryWriteScopes(tx, tenantId, [
    scope.timetable_id,
    requestedTimetableId,
  ]);
  // Re-read AFTER the parent lock. Without this, two partial PATCHes can merge
  // against the same stale row, then combine (for example Tuesday + teacher B)
  // into a double-booking neither stale conflict check examined.
  const existing = await tx.timetable_entries.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!existing) throw new NotFoundException('Timetable entry not found');
  // Re-run the create-path slot invariant over the MERGED row. Without this,
  // PATCH admitted start_time >= end_time and corrupted the weekly grid.
  assertValidSlotForUpdate(existing, data);
  // R14-01: a client-supplied FK re-point must be proven in-tenant; otherwise
  // the response include can expose a foreign subject, section, or teacher.
  const fkFields = [
    'timetable_id',
    'class_section_id',
    'subject_id',
    'teacher_id',
  ] as const;
  const presentFks: Partial<Record<(typeof fkFields)[number], string>> = {};
  for (const field of fkFields) {
    const value = data[field];
    if (typeof value === 'string') presentFks[field] = value;
  }
  await assertTimetableEntryFksInTenant(
    tx,
    tenantId,
    [{ ...existing, ...presentFks }],
    organizationScope,
  );

  // The merged-row candidate query excludes this entry, but still has to run
  // after the parent lock or concurrent PATCH/create requests can both pass it.
  await assertNoConflictsForUpdate(tx, tenantId, existing, data, id);
  return tx.timetable_entries.update({
    // tenant_id remains explicit even after the scoped read because service_role
    // bypasses RLS and every backend predicate must enforce tenant isolation.
    where: { id, tenant_id: tenantId },
    data: { ...coerceSlotTimes(data), updated_at: new Date() },
    include: ENTRY_INCLUDE,
  });
}

/**
 * Bulk-create entries atomically after locking all affected timetable parents.
 */
export async function bulkCreateTimetableEntriesInTransaction(
  tx: Prisma.TransactionClient,
  entries: Prisma.timetable_entriesUncheckedCreateInput[],
  tenantId: string,
  organizationScope?: ActorOrganizationScope,
) {
  // The DTO checks HH:MM format and period>=1, not start<end. One impossible
  // slot rejects the whole batch before any database write.
  entries.forEach((entry) => assertValidSlot(entry));
  // R9-01: one foreign FK rejects the WHOLE batch so no cross-tenant include
  // can later expose the foreign row's names or teacher PII.
  await assertTimetableEntryFksInTenant(
    tx,
    tenantId,
    entries,
    organizationScope,
  );
  await lockTimetableEntryWriteScopes(
    tx,
    tenantId,
    entries.map((entry) => entry.timetable_id),
  );
  // R63: reject both intra-batch and committed teacher/class/room overlaps.
  await assertNoTimetableConflicts(tx, tenantId, entries);
  const withTenant = entries.map((entry) => ({
    ...coerceSlotTimes(entry),
    tenant_id: tenantId,
  }));
  return tx.timetable_entries.createMany({
    data: withTenant,
    skipDuplicates: true,
  });
}
