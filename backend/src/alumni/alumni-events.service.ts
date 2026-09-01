import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertAlumniEventOrganizerInTenant,
  addContributionIdempotently,
  ALUMNI_DONOR_INCLUDE,
  eventDetailIncludeForScope,
} from './alumni-events-tenant-guard';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { getAlumniStats } from './alumni-events-stats.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertAlumniInScope,
  contributionAlumniScopeWhere,
  eventOrganizerScopeWhere,
  eventRegistrationScopeWhere,
} from './alumni-organization-scope.helper';
import {
  cancelScopedEventRegistration,
  markScopedEventAttendance,
  registerScopedAlumniForEvent,
} from './alumni-event-registration-scope.helper';

@Injectable()
export class AlumniEventsService {
  constructor(private prisma: PrismaService) {}

  async addContribution(
    data: Prisma.alumni_contributionsUncheckedCreateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    await assertAlumniInScope(
      this.prisma,
      String(data.tenant_id),
      String(data.alumni_id),
      scope,
    );
    return addContributionIdempotently(this.prisma, data);
  }

  async findContributions(
    tenantId: string,
    filters:
      | {
          alumniId?: string;
          type?: string;
          fromDate?: Date;
          toDate?: Date;
        }
      | undefined,
    scope: ActorOrganizationScope | undefined,
  ) {
    const where: Prisma.alumni_contributionsWhereInput = {
      tenant_id: tenantId,
      ...contributionAlumniScopeWhere(scope),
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
      include: ALUMNI_DONOR_INCLUDE,
      orderBy: { contribution_date: 'desc' },
      take: 100,
    });
  }

  async createEvent(
    data: Prisma.alumni_eventsUncheckedCreateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    await assertAlumniEventOrganizerInTenant(
      this.prisma,
      data.tenant_id,
      data.organizer_id,
      scope,
    );
    return this.prisma.alumni_events.create({ data });
  }

  async findAllEvents(
    tenantId: string,
    filters: { upcoming?: boolean } | undefined,
    scope: ActorOrganizationScope | undefined,
  ) {
    const where: Prisma.alumni_eventsWhereInput = {
      tenant_id: tenantId,
      ...eventOrganizerScopeWhere(scope),
    };
    // event_date is @db.Date: { gte: start-of-tenant-local-day } INCLUDES today.
    if (filters?.upcoming)
      where.event_date = {
        gte: await startOfTenantLocalDay(this.prisma, tenantId),
      };

    return this.prisma.alumni_events.findMany({
      where,
      include: {
        _count: {
          select: {
            alumni_event_registrations: {
              where: eventRegistrationScopeWhere(tenantId, scope),
            },
          },
        },
      },
      orderBy: { event_date: 'asc' },
      take: 100,
    });
  }

  async findEventById(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    const event = await this.prisma.alumni_events.findFirst({
      where: { id, tenant_id: tenantId, ...eventOrganizerScopeWhere(scope) },
      include: eventDetailIncludeForScope(scope),
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async updateEvent(
    id: string,
    tenantId: string,
    data: Prisma.alumni_eventsUncheckedUpdateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    await this.findEventById(id, tenantId, scope);
    await assertAlumniEventOrganizerInTenant(
      this.prisma,
      tenantId,
      data.organizer_id,
      scope,
    );
    return this.prisma.alumni_events.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteEvent(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    await this.findEventById(id, tenantId, scope);
    return this.prisma.alumni_events.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async registerForEvent(
    alumniId: string,
    eventId: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return registerScopedAlumniForEvent(
      this.prisma,
      alumniId,
      eventId,
      tenantId,
      scope,
    );
  }

  async cancelEventRegistration(
    registrationId: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return cancelScopedEventRegistration(
      this.prisma,
      registrationId,
      tenantId,
      scope,
    );
  }

  async markAttendance(
    registrationId: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return markScopedEventAttendance(
      this.prisma,
      registrationId,
      tenantId,
      scope,
    );
  }

  async getAlumniStats(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return getAlumniStats(this.prisma, tenantId, scope);
  }
}
