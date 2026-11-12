import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { Prisma } from '@prisma/client';
import {
  assertNoAlumniContributionDependents,
  deleteAlumniWithoutContributions,
} from './alumni-delete-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ALUMNI_EMPLOYMENT_ORDER } from './alumni-employment-order';
import { AlumniListQuery, listAlumniPage } from './alumni-list.helper';
import {
  addAlumniEmployment,
  updateAlumniEmployment,
  deleteAlumniEmployment,
} from './alumni-employment.helper';
import { ALUMNI_EVENT_REGISTRATION_LIVE_SELECT } from './alumni-registration.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  assertStudentInAlumniScope,
} from './alumni-organization-scope.helper';
import { acknowledgeAlumniContribution } from './alumni-contribution-acknowledgment.helper';
import { withoutImplicitAlumniEnrolment } from './alumni-community-capability.helper';

@Injectable()
export class AlumniRecordsService {
  constructor(private prisma: PrismaService) {}

  async createAlumni(
    data: Prisma.alumniUncheckedCreateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    await assertStudentInAlumniScope(
      this.prisma,
      String(data.tenant_id),
      String(data.student_id),
      scope,
    );
    return this.prisma.alumni.create({
      data: withoutImplicitAlumniEnrolment(data),
    });
  }

  findAllAlumni(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    query?: AlumniListQuery,
  ) {
    return listAlumniPage(this.prisma, tenantId, scope, query);
  }

  async findAlumniById(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    // R55-01: do NOT eager-include alumni_contributions here. This read is gated
    // @Roles(ADMIN,PRINCIPAL,TEACHER) but contributions are financial donor PII
    // (amount, receipt_number, transaction_reference) whose dedicated endpoints
    // are ADMIN/PRINCIPAL-only — including them would leak donation history to
    // TEACHER. ADMIN/PRINCIPAL still read donations via the finance-gated
    // GET /alumni/donations?alumniId=; the portal never reads them from here.
    const alumni = await this.prisma.alumni.findFirst({
      where: { id, tenant_id: tenantId, ...alumniStudentScopeWhere(scope) },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        alumni_employment: { orderBy: ALUMNI_EMPLOYMENT_ORDER },
        alumni_event_registrations: {
          select: {
            ...ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
            alumni_events: true,
          },
        },
      },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    return alumni;
  }

  async updateAlumni(
    id: string,
    tenantId: string,
    data: Prisma.alumniUncheckedUpdateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    await this.findAlumniById(id, tenantId, scope);
    return this.prisma.alumni.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteAlumni(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    await this.findAlumniById(id, tenantId, scope);
    // R10-08: alumni is hard-delete only and alumni_contributions (financial
    // donation records: amount, receipt_number, transaction_reference,
    // tax_deductible) Cascade — block the wipe when contributions exist instead
    // of irreversibly destroying financial history.
    // NOT justified by RESTRICT: schema.prisma declares alumni_contributions
    // .alumni_id as Restrict, but that comes from 20260816120000_w006, which is
    // NOT APPLIED (ledger stops at 20260726140338). The LIVE constraint is still
    // ON DELETE CASCADE, so a donation committed between the count and the
    // delete is destroyed and the P2003 fallback never fires. Hold the alumni
    // row locked across both until w006 is applied.
    return deleteParentWithLockedGuard(
      this.prisma,
      'alumni',
      id,
      tenantId,
      () => new NotFoundException('Alumni record not found'),
      async (tx) => {
        await assertNoAlumniContributionDependents(
          tx as unknown as PrismaService,
          id,
          tenantId,
        );
        return deleteAlumniWithoutContributions(
          tx as unknown as PrismaService,
          id,
          tenantId,
        );
      },
    );
  }

  async convertToAlumni(
    studentId: string,
    tenantId: string,
    graduationYear: number,
    scope: ActorOrganizationScope | undefined,
  ) {
    await assertStudentInAlumniScope(this.prisma, tenantId, studentId, scope);

    const existing = await this.prisma.alumni.findFirst({
      where: { student_id: studentId, tenant_id: tenantId },
    });
    if (existing)
      throw new BadRequestException('Student already converted to alumni');

    return this.prisma.alumni.create({
      data: {
        student_id: studentId,
        current_email: null,
        current_phone: null,
        is_contactable: false, // FR-012: graduation never enrols a directory
        graduation_year: graduationYear,
        tenant_id: tenantId,
      },
    });
  }

  async addEmployment(
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedCreateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    return addAlumniEmployment(this.prisma, tenantId, data, scope);
  }

  async updateEmployment(
    id: string,
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedUpdateInput,
    scope: ActorOrganizationScope | undefined,
  ) {
    return updateAlumniEmployment(this.prisma, id, tenantId, data, scope);
  }

  async deleteEmployment(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return deleteAlumniEmployment(this.prisma, id, tenantId, scope);
  }

  // ========== CONTRIBUTIONS / DONATIONS ==========

  /**
   * Mark a donation's thank-you (acknowledgment) as sent. Tenant-scoped so a
   * caller can only acknowledge donations within its own tenant.
   */
  async markContributionAcknowledged(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ) {
    return acknowledgeAlumniContribution(this.prisma, id, tenantId, scope);
  }
}
