import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TimetableEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Reject impossible slots (end before start, non-positive period). */
  private assertValidSlot(data: Prisma.timetable_entriesUncheckedCreateInput) {
    const toMin = (t: unknown): number | null => {
      if (typeof t !== 'string') return null;
      const [h, m] = t.split(':').map(Number);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
    };
    const s = toMin(data.start_time);
    const e = toMin(data.end_time);
    if (s != null && e != null && s >= e)
      throw new BadRequestException('start_time must be before end_time');
    if (data.period_number != null && Number(data.period_number) < 1)
      throw new BadRequestException('period_number must be >= 1');
  }

  async createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    this.assertValidSlot(data);
    return this.prisma.timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
      },
    });
  }

  async findEntries(
    tenantId: string,
    filters?: {
      timetableId?: string;
      classSectionId?: string;
      teacherId?: string;
      dayOfWeek?: string;
    },
  ) {
    const where: Prisma.timetable_entriesWhereInput = { tenant_id: tenantId };

    if (filters?.timetableId) where.timetable_id = filters.timetableId;
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.teacherId) where.teacher_id = filters.teacherId;
    if (filters?.dayOfWeek) where.day_of_week = filters.dayOfWeek;

    return this.prisma.timetable_entries.findMany({
      where,
      take: 100,
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
        timetables: true,
      },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  async findEntryById(id: string, tenantId: string) {
    const entry = await this.prisma.timetable_entries.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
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
  ) {
    await this.findEntryById(id, tenantId);
    return this.prisma.timetable_entries.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
      },
    });
  }

  async deleteEntry(id: string, tenantId: string) {
    await this.findEntryById(id, tenantId);
    return this.prisma.timetable_entries.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
    const withTenant = entries.map((e) => ({ ...e, tenant_id: tenantId }));
    return this.prisma.timetable_entries.createMany({
      data: withTenant,
      skipDuplicates: true,
    });
  }

  async clearTimetable(timetableId: string, tenantId: string) {
    return this.prisma.timetable_entries.deleteMany({
      where: { timetable_id: timetableId, tenant_id: tenantId },
    });
  }
}
