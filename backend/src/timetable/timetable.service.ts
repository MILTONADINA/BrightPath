import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableEntryFacadeHelper } from './timetable-entry-facade.helper';
import { assertTimetableFksInTenant } from './timetable-tenant-guard';
import { createTimetableForTenant } from './timetable-create.helper';
import { CreateTimetableDto } from './dto/timetable.dto';
import {
  findActiveTimetableForActor,
  findTimetableForActor,
  listTimetablesForActor,
} from './timetable-scoped-crud.helper';
import { MISSING_TIMETABLE_ACTOR } from './timetable-organization-scope.helper';
import {
  TIMETABLE_DESTRUCTIVE_ROLES,
  TIMETABLE_ACTIVE_READ_ROLES,
  TIMETABLE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';

@Injectable()
export class TimetableService extends TimetableEntryFacadeHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedules: TimetableSchedulesService,
    private readonly statsSvc: TimetableStatsService,
    private readonly activation: TimetableActivationService,
    entries: TimetableEntriesService,
  ) {
    super(entries);
  }

  create(dto: CreateTimetableDto, tenantId: string, actorUserId: string) {
    return createTimetableForTenant(this.prisma, dto, tenantId, actorUserId);
  }

  async findAll(
    tenantId: string,
    filters?: { academicYearId?: string; isActive?: boolean; termId?: string },
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return listTimetablesForActor(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_READ_ROLES,
      filters,
    );
  }

  findById(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    capabilityRoles: readonly string[] = TIMETABLE_READ_ROLES,
  ) {
    return findTimetableForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
  }

  findActive(
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    capabilityRoles: readonly string[] = TIMETABLE_READ_ROLES,
  ) {
    return findActiveTimetableForActor(
      this.prisma,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.timetablesUncheckedUpdateInput,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const timetable = await this.findById(
      id,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    await assertTimetableFksInTenant(this.prisma, tenantId, data); // R9-01-sib
    return this.activation.applyUpdate(
      id,
      tenantId,
      timetable.organization_id,
      data,
    );
  }

  async delete(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const timetable = await this.findById(
      id,
      tenantId,
      actorUserId,
      TIMETABLE_DESTRUCTIVE_ROLES,
    );
    return this.prisma.timetables.deleteMany({
      where: { id, tenant_id: tenantId, organization_id: timetable.organization_id }, // prettier-ignore
    });
  }

  async setActive(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const timetable = await this.findById(
      id,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    return this.activation.setActive(id, tenantId, timetable.organization_id);
  }

  getStats(tenantId: string, actorUserId = MISSING_TIMETABLE_ACTOR) {
    return this.statsSvc.getStats(tenantId, actorUserId);
  }

  async getTeacherSchedule(
    teacherId: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const active = await this.findActive(
      tenantId,
      actorUserId,
      TIMETABLE_ACTIVE_READ_ROLES,
    );
    return this.schedules.getTeacherSchedule(teacherId, tenantId, active?.id ?? null); // prettier-ignore
  }
  async getClassSchedule(
    classSectionId: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const active = await this.findActive(
      tenantId,
      actorUserId,
      TIMETABLE_ACTIVE_READ_ROLES,
    );
    return this.schedules.getClassSchedule(classSectionId, tenantId, active?.id ?? null); // prettier-ignore
  }
  async checkConflicts(
    tenantId: string,
    data: Parameters<TimetableSchedulesService['checkConflicts']>[2],
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const active = await this.findActive(tenantId, actorUserId);
    return this.schedules.checkConflicts(tenantId, active?.id ?? null, data);
  }
  async getAvailableSlots(
    tenantId: string,
    filters: Parameters<TimetableSchedulesService['getAvailableSlots']>[2],
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const active = await this.findActive(tenantId, actorUserId);
    return this.schedules.getAvailableSlots(
      tenantId,
      active?.id ?? null,
      filters,
    );
  }
  async assignTeacher(
    tenantId: string,
    data: Parameters<TimetableSchedulesService['assignTeacher']>[1],
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    const activeId = data.timetableId
      ? null
      : ((await this.findActive(tenantId, actorUserId))?.id ?? null);
    return this.schedules.assignTeacher(
      tenantId,
      data,
      data.timetableId ?? activeId,
      actorUserId,
    );
  }
}
