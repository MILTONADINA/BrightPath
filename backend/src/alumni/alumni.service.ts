import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { AlumniListQuery } from './alumni-list.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertNoImplicitAlumniEnrolmentUpdate,
  redactAlumniContact,
} from './alumni-community-capability.helper';

@Injectable()
export class AlumniService {
  constructor(
    private readonly records: AlumniRecordsService,
    private readonly events: AlumniEventsService,
  ) {}

  // Alumni records
  createAlumni(
    data: Prisma.alumniUncheckedCreateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.createAlumni(data, scope);
  }
  findAllAlumni(
    tenantId: string,
    query?: AlumniListQuery,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.findAllAlumni(tenantId, scope, query);
  }
  findAlumniById(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    return this.records
      .findAlumniById(id, tenantId, scope)
      .then((row) => redactAlumniContact(row));
  }
  updateAlumni(
    id: string,
    tenantId: string,
    data: Prisma.alumniUncheckedUpdateInput,
    scope?: ActorOrganizationScope,
  ) {
    assertNoImplicitAlumniEnrolmentUpdate(data);
    return this.records.updateAlumni(id, tenantId, data, scope);
  }
  deleteAlumni(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    return this.records.deleteAlumni(id, tenantId, scope);
  }
  convertToAlumni(
    studentId: string,
    tenantId: string,
    graduationYear: number,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.convertToAlumni(
      studentId,
      tenantId,
      graduationYear,
      scope,
    );
  }

  // Employment
  addEmployment(
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedCreateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.addEmployment(tenantId, data, scope);
  }
  updateEmployment(
    id: string,
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedUpdateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.updateEmployment(id, tenantId, data, scope);
  }
  deleteEmployment(
    id: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.deleteEmployment(id, tenantId, scope);
  }

  // Contributions
  addContribution(
    data: Prisma.alumni_contributionsUncheckedCreateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.addContribution(data, scope);
  }
  markContributionAcknowledged(
    id: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.records.markContributionAcknowledged(id, tenantId, scope);
  }
  findContributions(
    tenantId: string,
    filters:
      | {
          alumniId?: string;
          type?: string;
          fromDate?: Date;
          toDate?: Date;
        }
      | undefined,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.findContributions(tenantId, filters, scope);
  }

  // Events
  createEvent(
    data: Prisma.alumni_eventsUncheckedCreateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.createEvent(data, scope);
  }
  findAllEvents(
    tenantId: string,
    filters: { upcoming?: boolean } | undefined,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.findAllEvents(tenantId, filters, scope);
  }
  findEventById(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    return this.events.findEventById(id, tenantId, scope);
  }
  updateEvent(
    id: string,
    tenantId: string,
    data: Prisma.alumni_eventsUncheckedUpdateInput,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.updateEvent(id, tenantId, data, scope);
  }
  deleteEvent(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    return this.events.deleteEvent(id, tenantId, scope);
  }

  // Event registrations
  registerForEvent(
    alumniId: string,
    eventId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.registerForEvent(alumniId, eventId, tenantId, scope);
  }
  cancelEventRegistration(
    registrationId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.cancelEventRegistration(registrationId, tenantId, scope);
  }
  markAttendance(
    registrationId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.events.markAttendance(registrationId, tenantId, scope);
  }

  // Stats
  getAlumniStats(tenantId: string, scope?: ActorOrganizationScope) {
    return this.events.getAlumniStats(tenantId, scope);
  }
}
