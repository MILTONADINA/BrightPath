import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
// prettier-ignore
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  buildClinicVisitCreateData,
  buildClinicVisitUpdateData,
  upsertClinicVisitById,
} from './clinic-visits.helpers';
import {
  ClinicVisitFilters,
  clinicVisitResponse,
  listClinicVisits,
} from './clinic-visits-list.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertClinicStudentInScope } from './clinic-visit-organization-scope.helper';
import { getScopedClinicVisitStatistics } from './clinic-visits-statistics.helper';

/**
 * Clinic (infirmary) visit records. Every query is scoped by tenant_id (the
 * caller's, never the client's) on top of the clinic_visits_tenant_iso RLS
 * policy. Prisma Decimal/Date/Time values are normalised to the JSON shapes
 * the clients consume (number, YYYY-MM-DD, HH:mm:ss).
 */
@Injectable()
export class ClinicVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  private static requireScope(scope: ActorOrganizationScope | undefined) {
    if (!scope) {
      throw new ForbiddenException('Clinic organization scope is required');
    }
    return scope;
  }

  // `userId` = authenticated caller. Clients treat attended_by as
  // server-derived and never send it; the offline replay derives it
  // (sync-clinic.runner: `attended_by: userId`) but this path stored NULL,
  // so one nurse's visit was attributed offline and anonymous online.
  async create(
    tenantId: string,
    dto: CreateClinicVisitDto,
    userId?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
    const organizationId = await assertClinicStudentInScope(
      this.prisma,
      tenantId,
      dto.student_id,
      scope,
    );
    const data = buildClinicVisitCreateData(
      tenantId,
      organizationId,
      dto,
      userId,
    );
    // R9-22: honour the client-supplied id for idempotent offline replay so a
    // committed-but-response-lost online POST dedupes instead of double-inserting.
    if (dto.id) {
      const existing = await upsertClinicVisitById(
        this.prisma,
        tenantId,
        organizationId,
        dto.id,
        data,
      );
      if (existing) return clinicVisitResponse(existing);
    }
    const row = await this.prisma.clinic_visits.create({ data });
    return clinicVisitResponse(row);
  }

  async findAll(
    tenantId: string,
    filters: ClinicVisitFilters = {},
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
    return listClinicVisits(this.prisma, tenantId, filters, scope);
  }

  async findByStudent(
    tenantId: string,
    studentId: string,
    pagination: Pick<ClinicVisitFilters, 'page' | 'limit'> = {},
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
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
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
    const existing = await this.ensureExists(tenantId, id);
    await assertClinicStudentInScope(
      this.prisma,
      tenantId,
      existing.student_id,
      scope,
    );
    // Moving a visit to another learner moves it to that learner's school.
    let movedOrganizationId: string | undefined;
    if (dto.student_id !== undefined) {
      await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
      movedOrganizationId = await assertClinicStudentInScope(
        this.prisma,
        tenantId,
        dto.student_id,
        scope,
      );
    }
    const data: Prisma.clinic_visitsUpdateInput = {
      ...buildClinicVisitUpdateData(dto),
      ...(movedOrganizationId ? { organization_id: movedOrganizationId } : {}),
    };
    // FR-010: the write re-asserts tenant, school, learner and live row.
    const [row] = await this.prisma.clinic_visits.updateManyAndReturn({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: existing.organization_id,
        deleted_at: null,
        student_id: existing.student_id,
      },
      data,
    });
    if (!row) throw new NotFoundException(`Clinic visit ${id} not found`);
    return clinicVisitResponse(row);
  }

  async remove(
    tenantId: string,
    id: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
    const existing = await this.ensureExists(tenantId, id);
    await assertClinicStudentInScope(
      this.prisma,
      tenantId,
      existing.student_id,
      scope,
    );
    // BDB-5: clinic_visits is a medical record — soft-delete (tenant-scoped),
    // never hard delete.
    await this.prisma.clinic_visits.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    return { success: true };
  }

  async getStatistics(
    tenantId: string,
    startDate?: string,
    endDate?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    const scope = ClinicVisitsService.requireScope(organizationScope);
    return getScopedClinicVisitStatistics(
      this.prisma,
      tenantId,
      scope,
      startDate,
      endDate,
    );
  }

  private async ensureExists(tenantId: string, id: string) {
    const found = await this.prisma.clinic_visits.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, student_id: true, organization_id: true },
    });
    if (!found) throw new NotFoundException(`Clinic visit ${id} not found`);
    return found;
  }
}
