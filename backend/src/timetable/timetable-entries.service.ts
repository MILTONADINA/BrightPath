import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import {
  listTimetableEntriesPage,
  TimetableEntriesPageQuery,
} from './timetable-entries-pagination.helper';
import {
  bulkCreateTimetableEntriesInTransaction,
  createTimetableEntryInTransaction,
  updateTimetableEntryInTransaction,
} from './timetable-entry-write.helper';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import {
  MISSING_TIMETABLE_ACTOR,
  resolveTimetableOrganizationScope,
  resolveTimetableTargetOrganization,
  timetableEntryOrganizationWhere,
} from './timetable-organization-scope.helper';
import {
  TIMETABLE_DESTRUCTIVE_ROLES,
  TIMETABLE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';
import { timetableEntriesWhere } from './timetable-entry-query.helper';

/** Bounded transaction budget for the validated 1,000-entry import limit. */
const TIMETABLE_WRITE_TRANSACTION_OPTIONS = {
  maxWait: 2_000,
  timeout: 10_000,
} as const;

@Injectable()
export class TimetableEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  async createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    return this.prisma.$transaction(
      (tx) => createTimetableEntryInTransaction(tx, data, tenantId, scope),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
  }

  async findEntries(
    tenantId: string,
    filters: {
      timetableId?: string;
      classSectionId?: string;
      teacherId?: string;
      dayOfWeek?: string;
    } & TimetableEntriesPageQuery = {},
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_READ_ROLES,
    );
    const where = timetableEntriesWhere(tenantId, scope, filters);
    return listTimetableEntriesPage(this.prisma, where, filters);
  }

  async findEntryById(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    capabilityRoles: readonly string[] = TIMETABLE_READ_ROLES,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
    const entry = await this.prisma.timetable_entries.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...timetableEntryOrganizationWhere(scope),
      },
      include: {
        class_sections: true,
        subjects: { select: SUBJECT_APPLIED_SELECT },
        staff: { select: STAFF_IDENTITY_SELECT },
        timetables: true,
      },
    });

    if (!entry) throw new NotFoundException('Timetable entry not found');
    return entry;
  }

  async updateEntry(
    id: string,
    tenantId: string,
    data: Prisma.timetable_entriesUncheckedUpdateInput,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    return this.prisma.$transaction(
      (tx) => updateTimetableEntryInTransaction(tx, id, tenantId, data, scope),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
  }

  async deleteEntry(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const entry = await this.findEntryById(
      id,
      tenantId,
      actorUserId,
      TIMETABLE_DESTRUCTIVE_ROLES,
    );
    return this.prisma.timetable_entries.deleteMany({
      where: { id, tenant_id: tenantId, timetable_id: entry.timetable_id },
    });
  }

  async bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    return this.prisma.$transaction(
      (tx) =>
        bulkCreateTimetableEntriesInTransaction(tx, entries, tenantId, scope),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
  }

  async clearTimetable(
    timetableId: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    await resolveTimetableTargetOrganization(
      this.prisma,
      timetableId,
      tenantId,
      actorUserId,
      TIMETABLE_DESTRUCTIVE_ROLES,
    );
    return this.prisma.timetable_entries.deleteMany({
      where: { timetable_id: timetableId, tenant_id: tenantId },
    });
  }

  /** Delete every timetable entry for a class section, tenant-scoped. */
  async clearByClass(
    classSectionId: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_DESTRUCTIVE_ROLES,
    );
    const { count } = await this.prisma.timetable_entries.deleteMany({
      where: {
        class_section_id: classSectionId,
        tenant_id: tenantId,
        ...timetableEntryOrganizationWhere(scope),
      },
    });
    return { success: true, deleted: count };
  }
}
