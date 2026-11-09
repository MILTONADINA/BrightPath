import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { resolveCreateOrganizationId } from './student-create-organization.helper';
import {
  runStudentReceiptTransaction,
  runStudentSerializableTransaction,
} from './student-transaction.helper';
import { auditCreatedStudent } from './student-create-audit.helper';
import { assertTenantSeatAvailable } from '../entitlements/tenant-seat-quota.helper';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { resolveStudentCreationCalendarDates } from './student-creation-calendar-date.helper';
import {
  claimStudentBulkImportEffect,
  reconcileStudentBulkImportEffect,
  type StudentBulkImportEffectIdentity,
} from './student-bulk-import-effect.helper';
import { runLegacyStudentBulkImport } from './students-mutations-bulk-import.helper';

@Injectable()
export class StudentsMutationsService {
  private readonly logger = new Logger(StudentsMutationsService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private createHelpers: StudentsCreateHelpersService,
    private consentPolicy: ChildConsentPolicyService,
  ) {}

  async create(
    data: CreateStudentDto,
    userId: string,
    options: {
      profileId?: string;
      currentStatus?: string;
      organizationId?: string;
      bulkImportEffect?: StudentBulkImportEffectIdentity;
    } = {},
  ) {
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true, organization_id: true },
        })
      : null;
    const tenant_id = user?.tenant_id;
    if (!tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to create student',
      );
    // INV-TENANCY-002: the school comes from the authorizing role row, not the
    // profile alone. An explicit organizationId is already scope-checked by
    // its caller (createInOrganization / createProvisioned / legacy import).
    const organization_id =
      (await resolveCreateOrganizationId(
        this.prisma,
        tenant_id,
        userId,
        user?.organization_id ?? null,
        options.organizationId,
      )) ?? '';
    if (!organization_id)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Caller organization is required to create student',
      );
    const org = await this.prisma.organizations.findFirst({
      where: { id: organization_id, tenant_id },
      select: { id: true },
    });
    if (!org)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Organization ID is required and could not be resolved',
      );
    const effect = options.bulkImportEffect;
    if (
      effect &&
      (effect.tenantId !== tenant_id ||
        effect.organizationId !== organization_id)
    ) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'Bulk import effect scope does not match the authenticated actor',
      );
    }

    const { dateOfBirth: dob, enrollmentDate } =
      await resolveStudentCreationCalendarDates(this.prisma, tenant_id, {
        dateOfBirth: data.date_of_birth,
        enrollmentDate: data.enrollment_date,
      });
    const admissionNumber = normalizeAdmissionNumber(data.admission_number);

    const effectId = effect ? randomUUID() : null;
    const operation = async (tx: Prisma.TransactionClient) => {
      if (effect) {
        const replay = await reconcileStudentBulkImportEffect(tx, effect);
        if (replay) return { student: replay, replayed: true };
        await claimStudentBulkImportEffect(tx, effect, effectId!);
      }
      // INV-CONC-030: policy decision, student, and legal basis share one
      // serializable history, so no pre-transaction policy snapshot commits.
      const consentPolicy = await this.consentPolicy.getPolicy(tenant_id, tx);
      const { age, isMinor } = this.consentPolicy.enforceAtCreation(
        data,
        consentPolicy,
      );
      await assertTenantSeatAvailable(
        tx,
        tenant_id,
        QuotaCounterKey.MAX_STUDENTS,
      );
      const student = await tx.students.create({
        data: {
          ...(effectId ? { id: effectId } : {}),
          first_name: data.first_name,
          middle_name: data.middle_name || null,
          last_name: data.last_name,
          preferred_name: data.preferred_name || null,
          admission_number: admissionNumber,
          date_of_birth: dob,
          gender: data.gender,
          nationality: data.nationality?.trim().toUpperCase() || null,
          national_id: data.national_id?.trim() || null,
          special_needs: data.special_needs || null,
          enrollment_date: enrollmentDate,
          tenant_id,
          organization_id,
          profile_id: options.profileId ?? null,
          ...(options.currentStatus && {
            current_status: options.currentStatus,
          }),
        },
      });

      await this.createHelpers.attachGuardian(tx, student.id, data, tenant_id);
      await this.createHelpers.attachMedicalRecord(
        tx,
        student.id,
        data,
        tenant_id,
      );
      await this.createHelpers.attachEnrollment(
        tx,
        student.id,
        data,
        tenant_id,
        organization_id,
      );

      if (consentPolicy.enabled && isMinor) {
        await this.consentPolicy.recordConsent(tx, {
          tenantId: tenant_id,
          studentId: student.id,
          policy: consentPolicy,
          age,
          recordedBy: userId,
        });
      }

      return { student, replayed: false };
    };
    const outcome = effect
      ? await runStudentReceiptTransaction(this.prisma, operation)
      : await runStudentSerializableTransaction(this.prisma, operation);

    if (!outcome.replayed) {
      auditCreatedStudent(
        this.auditService,
        outcome.student,
        tenant_id,
        userId,
        data,
      );
    }

    return outcome.student;
  }

  async bulkImport(students: unknown[], tenantId: string, userId: string) {
    return runLegacyStudentBulkImport(
      students,
      tenantId,
      userId,
      (data, actor) => this.create(data, actor),
      this.logger,
    );
  }
}
