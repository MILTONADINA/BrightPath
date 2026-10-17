import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReplaceTimetableEntryDto } from './dto/replace-timetable-entries.dto';
import { assertNoTimetableConflicts } from './timetable-conflict-guard';
import { assertTimetableEntryFksInTenant } from './timetable-entry-tenant-guard';
import { lockTimetableEntryWriteScopes } from './timetable-entry-write-lock.helper';
import {
  MISSING_TIMETABLE_ACTOR,
  resolveTimetableOrganizationScope,
  timetableOrganizationWhere,
} from './timetable-organization-scope.helper';
import { TIMETABLE_DESTRUCTIVE_ROLES } from './timetable-policy.roles';
import { assertValidSlot } from './timetable-slot-guard';
import { coerceSlotTimes } from './timetable-time-coerce';

const REPLACEMENT_TRANSACTION_OPTIONS = {
  maxWait: 2_000,
  timeout: 10_000,
} as const;

@Injectable()
export class TimetableEntryReplacementService {
  constructor(private readonly prisma: PrismaService) {}

  async replace(
    timetableId: string,
    requestedEntries: ReplaceTimetableEntryDto[],
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const organizationScope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_DESTRUCTIVE_ROLES,
    );
    const entries: Prisma.timetable_entriesUncheckedCreateInput[] =
      requestedEntries.map((entry) => ({
        ...entry,
        timetable_id: timetableId,
        tenant_id: tenantId,
      }));

    return this.prisma.$transaction(async (tx) => {
      // Serialize replacement against every create/update/bulk path that owns
      // this same stable parent lock. No destructive write occurs before the
      // target and every replacement row have been validated.
      await lockTimetableEntryWriteScopes(tx, tenantId, [timetableId]);
      const target = await tx.timetables.findFirst({
        where: {
          id: timetableId,
          tenant_id: tenantId,
          ...timetableOrganizationWhere(organizationScope),
        },
        select: { id: true },
      });
      if (!target) throw new NotFoundException('Timetable not found');

      entries.forEach((entry) => assertValidSlot(entry));
      await assertTimetableEntryFksInTenant(
        tx,
        tenantId,
        entries,
        organizationScope,
      );

      const deleted = await tx.timetable_entries.deleteMany({
        where: { timetable_id: timetableId, tenant_id: tenantId },
      });
      // The old rows are gone only inside this still-uncommitted transaction;
      // any validation/create failure rolls the deletion back.
      await assertNoTimetableConflicts(tx, tenantId, entries);
      const created =
        entries.length === 0
          ? { count: 0 }
          : await tx.timetable_entries.createMany({
              data: entries.map((entry) => ({
                ...coerceSlotTimes(entry),
                tenant_id: tenantId,
              })),
            });
      await tx.timetables.updateMany({
        where: { id: timetableId, tenant_id: tenantId },
        data: { updated_at: new Date() },
      });
      return { success: true, deleted: deleted.count, created: created.count };
    }, REPLACEMENT_TRANSACTION_OPTIONS);
  }
}
