import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { assertTimetableFksInTenant } from './timetable-tenant-guard';
import { createTimetableForTenant } from './timetable-create.helper';
import { CreateTimetableDto } from './dto/timetable.dto';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

@Injectable()
export class TimetableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entries: TimetableEntriesService,
    private readonly schedules: TimetableSchedulesService,
    private readonly statsSvc: TimetableStatsService,
    private readonly activation: TimetableActivationService,
  ) {}

  // ========== TIMETABLES ==========

  create(dto: CreateTimetableDto, tenantId: string) {
    // org-stamp + FK guard + explicit allowlist live in the helper to keep this
    // service under the backend god-file line limit (R9-01-sib).
    return createTimetableForTenant(this.prisma, dto, tenantId);
  }

  async findAll(
    tenantId: string,
    filters?: { academicYearId?: string; isActive?: boolean; termId?: string },
  ) {
    const where: Prisma.timetablesWhereInput = { tenant_id: tenantId };
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    if (filters?.isActive !== undefined) where.is_active = filters.isActive;
    if (filters?.termId) where.term_id = filters.termId;

    return this.prisma.timetables.findMany({
      where,
      take: 100,
      include: {
        academic_years: true,
        terms: true,
        _count: { select: { timetable_entries: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findById(id: string, tenantId: string) {
    const timetable = await this.prisma.timetables.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        academic_years: true,
        terms: true,
        timetable_entries: {
          include: {
            class_sections: true,
            // INV-CONTRACT-008: `subjects: true` drags in `department_id`,
            subjects: { select: SUBJECT_APPLIED_SELECT }, // unapplied → P2022
            staff: { select: STAFF_IDENTITY_SELECT },
          },
          orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
        },
      },
    });

    if (!timetable) throw new NotFoundException('Timetable not found');
    return timetable;
  }

  async findActive(tenantId: string) {
    return this.prisma.timetables.findFirst({
      where: { tenant_id: tenantId, is_active: true },
      include: { academic_years: true, terms: true },
    });
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.timetablesUncheckedUpdateInput,
  ) {
    await this.findById(id, tenantId);
    await assertTimetableFksInTenant(this.prisma, tenantId, data); // R9-01-sib
    // is_active is a single-active state transition, NOT a free-form field write:
    // delegate so PATCH is_active=true runs the atomic deactivate-all + activate-
    // one transition instead of corrupting findActive() with a 2-active state.
    return this.activation.applyUpdate(id, tenantId, data);
  }

  async delete(id: string, tenantId: string) {
    await this.findById(id, tenantId);
    return this.prisma.timetables.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async setActive(id: string, tenantId: string) {
    // findById 404s a cross-tenant id; the activation transition below is keyed
    // only by id, so ownership must be proven here first. The atomic single-
    // active-flag transition (R17-04-sib) lives in TimetableActivationService.
    await this.findById(id, tenantId);
    return this.activation.setActive(id, tenantId);
  }

  getStats(tenantId: string) {
    return this.statsSvc.getStats(tenantId);
  }

  // ========== ENTRIES (delegated) ==========
  createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    return this.entries.createEntry(data, tenantId);
  }
  findEntries(
    tenantId: string,
    filters?: Parameters<TimetableEntriesService['findEntries']>[1],
  ) {
    return this.entries.findEntries(tenantId, filters);
  }
  findEntryById(id: string, tenantId: string) {
    return this.entries.findEntryById(id, tenantId);
  }
  updateEntry(
    id: string,
    tenantId: string,
    data: Prisma.timetable_entriesUncheckedUpdateInput,
  ) {
    return this.entries.updateEntry(id, tenantId, data);
  }
  deleteEntry(id: string, tenantId: string) {
    return this.entries.deleteEntry(id, tenantId);
  }
  bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
    return this.entries.bulkCreateEntries(entries, tenantId);
  }
  clearTimetable(timetableId: string, tenantId: string) {
    return this.entries.clearTimetable(timetableId, tenantId);
  }

  // ========== SCHEDULES (delegated) ==========
  async getTeacherSchedule(teacherId: string, tenantId: string) {
    const active = await this.findActive(tenantId);
    return this.schedules.getTeacherSchedule(
      teacherId,
      tenantId,
      active?.id ?? null,
    );
  }
  async getClassSchedule(classSectionId: string, tenantId: string) {
    const active = await this.findActive(tenantId);
    return this.schedules.getClassSchedule(
      classSectionId,
      tenantId,
      active?.id ?? null,
    );
  }
  async checkConflicts(
    tenantId: string,
    data: Parameters<TimetableSchedulesService['checkConflicts']>[2],
  ) {
    const active = await this.findActive(tenantId);
    return this.schedules.checkConflicts(tenantId, active?.id ?? null, data);
  }
  async getAvailableSlots(
    tenantId: string,
    filters: Parameters<TimetableSchedulesService['getAvailableSlots']>[2],
  ) {
    const active = await this.findActive(tenantId);
    return this.schedules.getAvailableSlots(
      tenantId,
      active?.id ?? null,
      filters,
    );
  }
  async assignTeacher(
    tenantId: string,
    data: Parameters<TimetableSchedulesService['assignTeacher']>[1],
  ) {
    const activeId = data.timetableId
      ? null
      : ((await this.findActive(tenantId))?.id ?? null);
    return this.schedules.assignTeacher(
      tenantId,
      data,
      data.timetableId ?? activeId,
    );
  }
}
