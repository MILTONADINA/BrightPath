import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertAlumniEventOrganizerInTenant,
  findRecentDuplicateContribution,
} from './alumni-events-tenant-guard';

@Injectable()
export class AlumniEventsService {
  constructor(private prisma: PrismaService) {}

  async addContribution(data: Prisma.alumni_contributionsUncheckedCreateInput) {
    // 404 a foreign alumni_id before writing the contribution (cross-tenant FK).
    const alumni = await this.prisma.alumni.findFirst({
      where: { id: data.alumni_id, tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    const dup = await findRecentDuplicateContribution(this.prisma, data);
    if (dup) return dup;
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
      include: {
        alumni: {
          include: {
            students: { select: { first_name: true, last_name: true } },
          },
        },
      }, // R54-01: nest student so the donor name resolves; PII clamp — name only, not national_id/dob/guardian_*
      orderBy: { contribution_date: 'desc' },
      take: 100,
    });
  }

  async createEvent(data: Prisma.alumni_eventsUncheckedCreateInput) {
    // R9-03-sib: validate the optional client-supplied organizer_id is in-tenant.
    await assertAlumniEventOrganizerInTenant(
      this.prisma,
      data.tenant_id,
      data.organizer_id,
    );
    return this.prisma.alumni_events.create({ data });
  }

  async findAllEvents(tenantId: string, filters?: { upcoming?: boolean }) {
    const where: Prisma.alumni_eventsWhereInput = { tenant_id: tenantId };
    if (filters?.upcoming) where.event_date = { gte: new Date() };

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
      include: { alumni_event_registrations: { include: { alumni: true } } },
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
    // R9-03-sib: a client-supplied organizer_id on update must also be in-tenant.
    await assertAlumniEventOrganizerInTenant(
      this.prisma,
      tenantId,
      data.organizer_id,
    );
    return this.prisma.alumni_events.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteEvent(id: string, tenantId: string) {
    await this.findEventById(id, tenantId);
    return this.prisma.alumni_events.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async registerForEvent(alumniId: string, eventId: string, tenantId: string) {
    const alumni = await this.prisma.alumni.findFirst({
      where: { id: alumniId, tenant_id: tenantId },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');

    const event = await this.prisma.alumni_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
    });
    if (!event) throw new NotFoundException('Event not found');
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
    const registration = await this.prisma.alumni_event_registrations.findFirst(
      {
        where: { id: registrationId, alumni: { tenant_id: tenantId } },
      },
    );
    if (!registration) throw new NotFoundException('Registration not found');
    return this.prisma.alumni_event_registrations.update({
      where: { id: registrationId },
      data: { attendance_status: 'cancelled' },
    });
  }

  async markAttendance(registrationId: string, tenantId: string) {
    const registration = await this.prisma.alumni_event_registrations.findFirst(
      {
        where: { id: registrationId, alumni: { tenant_id: tenantId } },
      },
    );
    if (!registration) throw new NotFoundException('Registration not found');
    return this.prisma.alumni_event_registrations.update({
      where: { id: registrationId },
      data: { attendance_status: 'attended' },
    });
  }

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
