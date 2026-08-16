import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { AlumniListQuery } from './alumni-list.helper';

@Injectable()
export class AlumniService {
  constructor(
    private readonly records: AlumniRecordsService,
    private readonly events: AlumniEventsService,
  ) {}

  // Alumni records
  createAlumni(data: Prisma.alumniUncheckedCreateInput) {
    return this.records.createAlumni(data);
  }
  findAllAlumni(tenantId: string, query?: AlumniListQuery) {
    return this.records.findAllAlumni(tenantId, query);
  }
  findAlumniById(id: string, tenantId: string) {
    return this.records.findAlumniById(id, tenantId);
  }
  updateAlumni(
    id: string,
    tenantId: string,
    data: Prisma.alumniUncheckedUpdateInput,
  ) {
    return this.records.updateAlumni(id, tenantId, data);
  }
  deleteAlumni(id: string, tenantId: string) {
    return this.records.deleteAlumni(id, tenantId);
  }
  convertToAlumni(studentId: string, tenantId: string, graduationYear: number) {
    return this.records.convertToAlumni(studentId, tenantId, graduationYear);
  }

  // Employment
  addEmployment(
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedCreateInput,
  ) {
    return this.records.addEmployment(tenantId, data);
  }
  updateEmployment(
    id: string,
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedUpdateInput,
  ) {
    return this.records.updateEmployment(id, tenantId, data);
  }
  deleteEmployment(id: string, tenantId: string) {
    return this.records.deleteEmployment(id, tenantId);
  }

  // Contributions
  addContribution(data: Prisma.alumni_contributionsUncheckedCreateInput) {
    return this.events.addContribution(data);
  }
  markContributionAcknowledged(id: string, tenantId: string) {
    return this.records.markContributionAcknowledged(id, tenantId);
  }
  findContributions(
    tenantId: string,
    filters?: {
      alumniId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    return this.events.findContributions(tenantId, filters);
  }

  // Events
  createEvent(data: Prisma.alumni_eventsUncheckedCreateInput) {
    return this.events.createEvent(data);
  }
  findAllEvents(tenantId: string, filters?: { upcoming?: boolean }) {
    return this.events.findAllEvents(tenantId, filters);
  }
  findEventById(id: string, tenantId: string) {
    return this.events.findEventById(id, tenantId);
  }
  updateEvent(
    id: string,
    tenantId: string,
    data: Prisma.alumni_eventsUncheckedUpdateInput,
  ) {
    return this.events.updateEvent(id, tenantId, data);
  }
  deleteEvent(id: string, tenantId: string) {
    return this.events.deleteEvent(id, tenantId);
  }

  // Event registrations
  registerForEvent(alumniId: string, eventId: string, tenantId: string) {
    return this.events.registerForEvent(alumniId, eventId, tenantId);
  }
  cancelEventRegistration(registrationId: string, tenantId: string) {
    return this.events.cancelEventRegistration(registrationId, tenantId);
  }
  markAttendance(registrationId: string, tenantId: string) {
    return this.events.markAttendance(registrationId, tenantId);
  }

  // Stats
  getAlumniStats(tenantId: string) {
    return this.events.getAlumniStats(tenantId);
  }
}
