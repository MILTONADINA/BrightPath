import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  assertIncidentInTenant,
  assertHearingInTenant,
} from './disciplinary.helpers';
import { toHearingTime } from './disciplinary-time.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { recordHearingOutcome } from './disciplinary-hearing-outcome.helper';
import { completeSanction } from './disciplinary-sanction-complete.helper';
import { assertSanctionNotReopened } from './disciplinary-sanction-update.helper';
import { assertPresiderInTenant } from './disciplinary-presider.guard';

@Injectable()
export class DisciplinaryHearingsService {
  constructor(private prisma: PrismaService) {}

  // ========== HEARINGS ==========
  async scheduleHearing(
    data: Prisma.disciplinary_hearingsUncheckedCreateInput,
  ) {
    // R8-10/R8-11: confirm the body incident_id belongs to the caller's tenant
    // before create, else the findHearings include leaks the foreign student PII.
    await assertIncidentInTenant(this.prisma, data.tenant_id, data.incident_id);
    await assertPresiderInTenant(this.prisma, data.tenant_id, data.presided_by);
    const { hearing_time, ...rest } = data;
    return this.prisma.disciplinary_hearings.create({
      data: {
        ...rest,
        hearing_time: toHearingTime(hearing_time as string),
      },
    });
  }

  async findHearings(
    tenantId: string,
    filters?: {
      incidentId?: string;
      studentId?: string;
      status?: string;
      upcoming?: boolean;
    },
  ) {
    const where: Prisma.disciplinary_hearingsWhereInput = {
      tenant_id: tenantId,
      // R6-04: drop hearings whose required parent incident was soft-deleted at
      // the top-level where (can't filter inside the include) so PII never leaks.
      behavior_incidents: { deleted_at: null },
    };
    if (filters?.incidentId) where.incident_id = filters.incidentId;
    // Merge studentId into the parent-incident relation filter, preserving the
    // soft-delete predicate; map the advertised status filter onto `decision`.
    if (filters?.studentId) {
      where.behavior_incidents = {
        ...(where.behavior_incidents as Prisma.behavior_incidentsWhereInput),
        student_id: filters.studentId,
      };
    }
    if (filters?.status) where.decision = filters.status;
    if (filters?.upcoming) {
      // hearing_date is @db.Date: start-of-tenant-local-day INCLUDES today.
      where.hearing_date = {
        gte: await startOfTenantLocalDay(this.prisma, tenantId),
      };
      where.decision = 'pending';
    }

    return this.prisma.disciplinary_hearings.findMany({
      where,
      include: {
        behavior_incidents: {
          include: {
            students: {
              select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
        },
      },
      orderBy: { hearing_date: 'asc' },
      take: 100,
    });
  }

  async updateHearing(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_hearingsUncheckedUpdateInput,
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    return this.prisma.disciplinary_hearings.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async recordHearingOutcome(
    id: string,
    tenantId: string,
    outcome: { decision: string; notes: string; sanctionRecommended?: string },
  ) {
    return recordHearingOutcome(this.prisma, id, tenantId, outcome);
  }

  // ========== SANCTIONS ==========
  async createSanction(
    data: Prisma.disciplinary_sanctionsUncheckedCreateInput,
  ) {
    // R8-10: validate every client-supplied FK against the caller's tenant
    // before create, else findSanctions' include leaks tenant-B's student PII.
    await assertIncidentInTenant(this.prisma, data.tenant_id, data.incident_id);
    await assertStudentInTenant(this.prisma, data.tenant_id, data.student_id);
    if (data.hearing_id) {
      await assertHearingInTenant(this.prisma, data.tenant_id, data.hearing_id);
    }
    return this.prisma.disciplinary_sanctions.create({ data });
  }

  async findSanctions(
    tenantId: string,
    filters?: {
      studentId?: string;
      incidentId?: string;
      type?: string;
      status?: string;
      active?: boolean;
    },
  ) {
    const where: Prisma.disciplinary_sanctionsWhereInput = {
      tenant_id: tenantId,
      // R6-04: behavior_incidents is soft-deleted (deleted_at) and the parent
      // FK is required to-one, so it can't be filtered inside the include. Drop
      // sanctions whose parent incident was soft-deleted at the top-level where
      // so the deleted incident's PII never leaks via the include.
      behavior_incidents: { deleted_at: null },
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.incidentId) where.incident_id = filters.incidentId;
    if (filters?.type) where.sanction_type = filters.type;
    if (filters?.status) where.status = filters.status;
    if (filters?.active) {
      where.status = 'active';
      // end_date is @db.Date: a sanction ending today is still active (gte).
      const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
      where.OR = [{ end_date: null }, { end_date: { gte: startOfToday } }];
    }

    return this.prisma.disciplinary_sanctions.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        behavior_incidents: true,
      },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async updateSanction(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_sanctionsUncheckedUpdateInput,
  ) {
    const sanction = await this.prisma.disciplinary_sanctions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!sanction) throw new NotFoundException('Sanction not found');
    assertSanctionNotReopened(sanction.status, data);
    return this.prisma.disciplinary_sanctions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async completeSanction(id: string, tenantId: string, notes?: string) {
    return completeSanction(this.prisma, id, tenantId, notes);
  }
}
