import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
import {
  ClinicVisitFilters,
  listClinicVisits,
} from './clinic-visits-list.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertClinicStudentInScope,
  requireClinicScope,
} from './clinic-visit-organization-scope.helper';
import { getScopedClinicVisitStatistics } from './clinic-visits-statistics.helper';
import {
  createClinicVisitRecord,
  removeClinicVisitRecord,
  updateClinicVisitRecord,
} from './clinic-visit-writes.helper';

/**
 * Clinic (infirmary) visit records. Every query is scoped by tenant_id (the
 * caller's, never the client's) on top of the clinic_visits_tenant_iso RLS
 * policy. Prisma Decimal/Date/Time values are normalised to the JSON shapes
 * the clients consume (number, YYYY-MM-DD, HH:mm:ss). Writes carry an intent
 * id and a ledger row (FR-011); see clinic-visit-writes.helper.
 */
@Injectable()
export class ClinicVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  // `userId` = authenticated caller. Clients treat attended_by as
  // server-derived and never send it; the offline replay derives it
  // (sync-clinic.runner: `attended_by: userId`), so the caller is stamped here.
  async create(
    tenantId: string,
    dto: CreateClinicVisitDto,
    userId?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return createClinicVisitRecord(
      this.prisma,
      tenantId,
      dto,
      userId,
      organizationScope,
    );
  }

  async findAll(
    tenantId: string,
    filters: ClinicVisitFilters = {},
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = requireClinicScope(organizationScope);
    return listClinicVisits(this.prisma, tenantId, filters, scope);
  }

  async findByStudent(
    tenantId: string,
    studentId: string,
    pagination: Pick<ClinicVisitFilters, 'page' | 'limit'> = {},
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = requireClinicScope(organizationScope);
    await assertClinicStudentInScope(this.prisma, tenantId, studentId, scope);
    return listClinicVisits(
      this.prisma,
      tenantId,
      {
        studentId,
        ...pagination,
      },
      scope,
    );
  }

  async update(
    tenantId: string,
    id: string,
    dto: UpdateClinicVisitDto,
    organizationScope?: ActorOrganizationScope,
    userId?: string,
  ) {
    return updateClinicVisitRecord(
      this.prisma,
      tenantId,
      id,
      dto,
      organizationScope,
      userId,
    );
  }

  async remove(
    tenantId: string,
    id: string,
    intentId: string,
    organizationScope?: ActorOrganizationScope,
    userId?: string,
  ) {
    return removeClinicVisitRecord(
      this.prisma,
      tenantId,
      id,
      intentId,
      organizationScope,
      userId,
    );
  }

  async getStatistics(
    tenantId: string,
    startDate?: string,
    endDate?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = requireClinicScope(organizationScope);
    return getScopedClinicVisitStatistics(
      this.prisma,
      tenantId,
      scope,
      startDate,
      endDate,
    );
  }
}
