import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';
import * as slotTime from './exam-slot-time-guard';

/** TERM-scoped exam slots; tenant from JWT, soft deletes. course_id carries a
 * LIVE FK to `courses(id)`, so FK checks + list enrichment must use courses. */
@Injectable()
export class ExamTimetableSlotsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException('No tenant resolved for caller');
    }
    return profile.tenant_id;
  }

  private static toTime(this: void, value: string): Date {
    const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
    return new Date(`1970-01-01T${full}Z`);
  }

  private loadCourse(tenantId: string, courseId: string) {
    return this.prisma.courses.findFirst({
      where: { id: courseId, tenant_id: tenantId },
      select: { id: true },
    });
  }

  async list(userId: string, query: ListExamSlotsQueryDto) {
    const tenantId = await this.resolveTenant(userId);
    const rows = await this.prisma.exam_timetable_slots.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(query.term_id ? { term_id: query.term_id } : {}),
      },
      orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
      take: 100,
    });
    const ids = [...new Set(rows.map((r) => r.course_id))].filter(
      (id): id is string => !!id,
    );
    const courses = ids.length
      ? await this.prisma.courses.findMany({
          // prisma-scan-allow-unbounded: bounded by in:ids (fills Course column).
          where: { id: { in: ids }, tenant_id: tenantId },
          select: { id: true, course_code: true, course_name: true },
        })
      : [];
    const byId = new Map(
      courses.map((c) => [c.id, { code: c.course_code, name: c.course_name }]),
    );
    // @db.Time reads come back as 1970-01-01 Dates; clients need "HH:mm".
    return rows.map((r) => ({
      ...r,
      start_time: r.start_time?.toISOString().slice(11, 16) ?? null,
      end_time: r.end_time?.toISOString().slice(11, 16) ?? null,
      courses: r.course_id ? (byId.get(r.course_id) ?? null) : null,
    }));
  }

  async create(userId: string, dto: CreateExamSlotDto) {
    const tenantId = await this.resolveTenant(userId);
    const term = await this.prisma.terms.findFirst({
      where: { id: dto.term_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!term) {
      throw new NotFoundException('Term not found for this tenant');
    }
    if (!(await this.loadCourse(tenantId, dto.course_id))) {
      throw new NotFoundException('Course not found for this tenant');
    }
    if (dto.invigilator_id) {
      const invigilator = await this.prisma.staff.findFirst({
        where: { id: dto.invigilator_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!invigilator) {
        throw new NotFoundException('Invigilator not found');
      }
    }

    const examDate = new Date(dto.exam_date);
    const startTime = ExamTimetableSlotsService.toTime(dto.start_time);
    const endTime = ExamTimetableSlotsService.toTime(dto.end_time);
    slotTime.assertSlotTimes(startTime, endTime);
    const venue = dto.venue?.trim() ?? null;

    // Idempotency: dedup a byte-identical re-submit on the full natural key.
    const existing = await this.prisma.exam_timetable_slots.findFirst({
      where: {
        tenant_id: tenantId,
        term_id: dto.term_id,
        course_id: dto.course_id,
        exam_date: examDate,
        start_time: startTime,
        venue,
        deleted_at: null,
      },
    });
    if (existing) return existing;

    return this.prisma.exam_timetable_slots.create({
      data: {
        tenant_id: tenantId,
        term_id: dto.term_id,
        course_id: dto.course_id,
        exam_date: examDate,
        start_time: startTime,
        end_time: endTime,
        venue,
        invigilator_id: dto.invigilator_id ?? null,
      },
    });
  }

  async update(userId: string, slotId: string, dto: UpdateExamSlotDto) {
    const tenantId = await this.resolveTenant(userId);
    // Tenant-scope the slot before mutating (guards IDOR); pull stored times so
    // a partial PATCH can be merged + re-validated against the create invariant.
    const existing = await this.prisma.exam_timetable_slots.findFirst({
      where: { id: slotId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, start_time: true, end_time: true },
    });
    if (!existing) {
      throw new NotFoundException('Exam slot not found for this tenant');
    }
    if (dto.term_id) {
      const term = await this.prisma.terms.findFirst({
        where: { id: dto.term_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!term) throw new NotFoundException('Term not found for this tenant');
    }
    if (dto.course_id && !(await this.loadCourse(tenantId, dto.course_id))) {
      throw new NotFoundException('Course not found for this tenant');
    }
    if (dto.invigilator_id) {
      const invigilator = await this.prisma.staff.findFirst({
        where: { id: dto.invigilator_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!invigilator) {
        throw new NotFoundException('Invigilator not found');
      }
    }

    const toTime = ExamTimetableSlotsService.toTime;
    const data: Prisma.exam_timetable_slotsUpdateInput = {};
    if (dto.term_id !== undefined) data.term_id = dto.term_id;
    if (dto.course_id !== undefined) data.course_id = dto.course_id;
    if (dto.exam_date !== undefined) data.exam_date = new Date(dto.exam_date);
    if (dto.start_time !== undefined) data.start_time = toTime(dto.start_time);
    if (dto.end_time !== undefined) data.end_time = toTime(dto.end_time);
    if (dto.venue !== undefined) data.venue = dto.venue?.trim() ?? null;
    if (dto.invigilator_id !== undefined) {
      data.invigilator_id = dto.invigilator_id ?? null;
    }

    // Re-run the create-path time invariant over the MERGED times.
    slotTime.assertSlotTimesForUpdate(existing, dto, toTime);
    return this.prisma.exam_timetable_slots.update({
      where: { id: slotId },
      data,
    });
  }

  async remove(userId: string, slotId: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.exam_timetable_slots.findFirst({
      where: { id: slotId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Exam slot not found for this tenant');
    }

    await this.prisma.exam_timetable_slots.update({
      where: { id: slotId },
      data: { deleted_at: new Date() },
    });
    return { success: true };
  }
}
