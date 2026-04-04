import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AlumniService {
  constructor(private prisma: PrismaService) {}

  // ========== ALUMNI ==========
  async createAlumni(data: Prisma.alumniUncheckedCreateInput) {
    return this.prisma.alumni.create({ data });
  }

  async findAllAlumni(
    tenantId: string,
    filters?: {
      graduationYear?: number;
      search?: string;
    },
  ) {
    const where: Prisma.alumniWhereInput = { tenant_id: tenantId };

    if (filters?.graduationYear) where.graduation_year = filters.graduationYear;
    // Note: full_name, last_class_id, status don't exist in current schema
    // Will work after migration 20250101000009 is applied
    if (filters?.search) {
      where.OR = [
        { current_email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.alumni.findMany({
      where,
      include: {
        students: true,
        alumni_employment: { orderBy: { start_date: 'desc' }, take: 1 },
      },
      orderBy: { graduation_year: 'desc' },
      take: 100,
    });
  }

  async findAlumniById(id: string, tenantId: string) {
    const alumni = await this.prisma.alumni.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: true,
        alumni_employment: { orderBy: { start_date: 'desc' } },
        alumni_contributions: { orderBy: { contribution_date: 'desc' } },
        alumni_event_registrations: { include: { alumni_events: true } },
      },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    return alumni;
  }

  async updateAlumni(
    id: string,
    tenantId: string,
    data: Prisma.alumniUncheckedUpdateInput,
  ) {
    await this.findAlumniById(id, tenantId);
    return this.prisma.alumni.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteAlumni(id: string, tenantId: string) {
    await this.findAlumniById(id, tenantId);
    return this.prisma.alumni.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // Convert student to alumni on graduation
  async convertToAlumni(
    studentId: string,
    tenantId: string,
    graduationYear: number,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
    });

    if (!student) throw new NotFoundException('Student not found');

    // Check if already converted
    const existing = await this.prisma.alumni.findFirst({
      where: { student_id: studentId },
    });
    if (existing)
      throw new BadRequestException('Student already converted to alumni');

    // Create alumni record (only use fields that exist in schema)
    const alumni = await this.prisma.alumni.create({
      data: {
        student_id: studentId,
        current_email: null,
        current_phone: null,
        graduation_year: graduationYear,
        tenant_id: tenantId,
      },
    });

    return alumni;
  }

  // ========== EMPLOYMENT ==========
  async addEmployment(tenantId: string, data: Prisma.alumni_employmentUncheckedCreateInput) {
    // Verify the parent alumni record belongs to this tenant
    const alumni = await this.prisma.alumni.findFirst({
      where: { id: data.alumni_id, tenant_id: tenantId },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    return this.prisma.alumni_employment.create({ data });
  }

  async updateEmployment(
    id: string,
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedUpdateInput,
  ) {
    // Verify ownership via parent alumni's tenant_id
    const employment = await this.prisma.alumni_employment.findFirst({
      where: { id, alumni: { tenant_id: tenantId } },
    });
    if (!employment) throw new NotFoundException('Employment record not found');
    return this.prisma.alumni_employment.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteEmployment(id: string, tenantId: string) {
    // Verify ownership via parent alumni's tenant_id
    const employment = await this.prisma.alumni_employment.findFirst({
      where: { id, alumni: { tenant_id: tenantId } },
    });
    if (!employment) throw new NotFoundException('Employment record not found');
    return this.prisma.alumni_employment.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== CONTRIBUTIONS/DONATIONS ==========
  async addContribution(data: Prisma.alumni_contributionsUncheckedCreateInput) {
    return this.prisma.alumni_contributions.create({ data });
  }

  async findContributions(
    tenantId: string,
    filters?: {
      alumniId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.alumni_contributionsWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.alumniId) where.alumni_id = filters.alumniId;
    if (filters?.type) where.contribution_type = filters.type;
    if (filters?.fromDate || filters?.toDate) {
      where.contribution_date = {};
      if (filters?.fromDate) where.contribution_date.gte = filters.fromDate;
      if (filters?.toDate) where.contribution_date.lte = filters.toDate;
    }

    return this.prisma.alumni_contributions.findMany({
      where,
      include: { alumni: true },
      orderBy: { contribution_date: 'desc' },
      take: 100,
    });
  }

  // ========== EVENTS ==========
  async createEvent(data: Prisma.alumni_eventsUncheckedCreateInput) {
    return this.prisma.alumni_events.create({ data });
  }

  async findAllEvents(
    tenantId: string,
    filters?: {
      upcoming?: boolean;
    },
  ) {
    const where: Prisma.alumni_eventsWhereInput = { tenant_id: tenantId };

    if (filters?.upcoming) {
      where.event_date = { gte: new Date() };
    }
    // Note: event_type doesn't exist in alumni_events schema

    return this.prisma.alumni_events.findMany({
      where,
      include: { _count: { select: { alumni_event_registrations: true } } },
      orderBy: { event_date: 'asc' },
      take: 100,
    });
  }

  async findEventById(id: string, tenantId: string) {
    const event = await this.prisma.alumni_events.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        alumni_event_registrations: { include: { alumni: true } },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async updateEvent(
    id: string,
    tenantId: string,
    data: Prisma.alumni_eventsUncheckedUpdateInput,
  ) {
    await this.findEventById(id, tenantId);
    return this.prisma.alumni_events.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteEvent(id: string, tenantId: string) {
    await this.findEventById(id, tenantId);
    return this.prisma.alumni_events.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== EVENT REGISTRATIONS ==========
  async registerForEvent(alumniId: string, eventId: string, tenantId: string) {
    // Verify the alumni belongs to this tenant
    const alumni = await this.prisma.alumni.findFirst({
      where: { id: alumniId, tenant_id: tenantId },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');

    // Verify the event belongs to this tenant
    const event = await this.prisma.alumni_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
    });
    if (!event) throw new NotFoundException('Event not found');

    // Check if already registered
    const existing = await this.prisma.alumni_event_registrations.findFirst({
      where: { alumni_id: alumniId, event_id: eventId },
    });
    if (existing)
      throw new BadRequestException('Already registered for this event');

    return this.prisma.alumni_event_registrations.create({
      data: {
        alumni_id: alumniId,
        event_id: eventId,
        attendance_status: 'registered',
      },
    });
  }

  async cancelEventRegistration(registrationId: string, tenantId: string) {
    // Verify ownership via parent alumni's tenant_id
    const registration = await this.prisma.alumni_event_registrations.findFirst({
      where: { id: registrationId, alumni: { tenant_id: tenantId } },
    });
    if (!registration) throw new NotFoundException('Registration not found');
    return this.prisma.alumni_event_registrations.update({
      where: { id: registrationId },
      data: { attendance_status: 'cancelled' },
    });
  }

  async markAttendance(registrationId: string, tenantId: string) {
    // Verify ownership via parent alumni's tenant_id
    const registration = await this.prisma.alumni_event_registrations.findFirst({
      where: { id: registrationId, alumni: { tenant_id: tenantId } },
    });
    if (!registration) throw new NotFoundException('Registration not found');
    return this.prisma.alumni_event_registrations.update({
      where: { id: registrationId },
      data: { attendance_status: 'attended' },
    });
  }

  // ========== STATS ==========
  async getAlumniStats(tenantId: string) {
    const [totalAlumni, activeAlumni, totalContributions, upcomingEvents] =
      await Promise.all([
        this.prisma.alumni.count({ where: { tenant_id: tenantId } }),
        this.prisma.alumni.count({
          where: { tenant_id: tenantId, is_contactable: true },
        }),
        this.prisma.alumni_contributions.aggregate({
          where: { tenant_id: tenantId },
          _sum: { amount: true },
          _count: true,
        }),
        this.prisma.alumni_events.count({
          where: { tenant_id: tenantId, event_date: { gte: new Date() } },
        }),
      ]);

    // Get alumni by graduation year (last 10 years)
    const currentYear = new Date().getFullYear();
    const graduationYears = await this.prisma.alumni.groupBy({
      by: ['graduation_year'],
      where: {
        tenant_id: tenantId,
        graduation_year: { gte: currentYear - 10 },
      },
      _count: true,
    });

    return {
      totalAlumni,
      activeAlumni,
      totalContributions: totalContributions._count,
      totalContributionAmount: totalContributions._sum.amount ?? 0,
      upcomingEvents,
      graduationYearBreakdown: graduationYears,
    };
  }
}
