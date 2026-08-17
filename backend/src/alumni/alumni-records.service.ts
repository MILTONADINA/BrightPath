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
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ALUMNI_EMPLOYMENT_ORDER } from './alumni-employment-order';
import { AlumniListQuery, listAlumniPage } from './alumni-list.helper';

@Injectable()
export class AlumniRecordsService {
  constructor(private prisma: PrismaService) {}

  async createAlumni(data: Prisma.alumniUncheckedCreateInput) {
    // R9-03: the client-supplied student_id must belong to the caller's tenant
    // before we stamp the new alumni row's tenant_id. Prisma bypasses RLS, so
    // without this check a tenant-A admin could create an alumni row (tenant A)
    // referencing tenant-B's student_id; findAlumniById/findAllAlumni then join
    // include:{ students:true } with no tenant predicate, leaking the foreign
    // student's PII. Mirrors convertToAlumni's existing students.findFirst guard.
    await this.assertStudentInTenant(
      String(data.student_id),
      String(data.tenant_id),
    );
    return this.prisma.alumni.create({ data });
  }

  /** Assert a student belongs to the caller's tenant; 404 on a foreign/missing id. */
  private async assertStudentInTenant(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
  }

  findAllAlumni(tenantId: string, query?: AlumniListQuery) {
    return listAlumniPage(this.prisma, tenantId, query);
  }

  async findAlumniById(id: string, tenantId: string) {
    // R55-01: do NOT eager-include alumni_contributions here. This read is gated
    // @Roles(ADMIN,PRINCIPAL,TEACHER) but contributions are financial donor PII
    // (amount, receipt_number, transaction_reference) whose dedicated endpoints
    // are ADMIN/PRINCIPAL-only — including them would leak donation history to
    // TEACHER. ADMIN/PRINCIPAL still read donations via the finance-gated
    // GET /alumni/donations?alumniId=; the portal never reads them from here.
    const alumni = await this.prisma.alumni.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        alumni_employment: { orderBy: ALUMNI_EMPLOYMENT_ORDER },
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
  ) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    });
    if (!student) throw new NotFoundException('Student not found');

    const existing = await this.prisma.alumni.findFirst({
      where: { student_id: studentId },
    });
    if (existing)
      throw new BadRequestException('Student already converted to alumni');

    return this.prisma.alumni.create({
      data: {
        student_id: studentId,
        current_email: null,
        current_phone: null,
        graduation_year: graduationYear,
        tenant_id: tenantId,
      },
    });
  }

  // ========== EMPLOYMENT ==========
  async addEmployment(
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedCreateInput,
  ) {
    const alumni = await this.prisma.alumni.findFirst({
      where: { id: data.alumni_id, tenant_id: tenantId },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    // Stamp tenant_id server-side (CreateEmploymentDto carries none, schema is
    // nullable). Without this the row's tenant_id stays NULL, so
    // deleteEmployment's tenant-scoped deleteMany({ id, tenant_id }) can never
    // match — the delete silently no-ops despite a 200 — and any future
    // tenant-scoped read/aggregate on alumni_employment misses the row.
    // Mirrors createAlumni/convertToAlumni.
    return this.prisma.alumni_employment.create({
      data: { ...data, tenant_id: tenantId },
    });
  }

  async updateEmployment(
    id: string,
    tenantId: string,
    data: Prisma.alumni_employmentUncheckedUpdateInput,
  ) {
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
    const employment = await this.prisma.alumni_employment.findFirst({
      where: { id, alumni: { tenant_id: tenantId } },
    });
    if (!employment) throw new NotFoundException('Employment record not found');
    return this.prisma.alumni_employment.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // ========== CONTRIBUTIONS / DONATIONS ==========

  /**
   * Mark a donation's thank-you (acknowledgment) as sent. Tenant-scoped so a
   * caller can only acknowledge donations within its own tenant.
   */
  async markContributionAcknowledged(id: string, tenantId: string) {
    const contribution = await this.prisma.alumni_contributions.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!contribution) throw new NotFoundException('Donation not found');
    return this.prisma.alumni_contributions.update({
      where: { id },
      data: {
        acknowledgment_sent: true,
        acknowledgment_date: await startOfTenantLocalDay(this.prisma, tenantId),
        updated_at: new Date(),
      },
    });
  }
}
