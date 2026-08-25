import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { runStudentSerializableTransaction } from './student-transaction.helper';
import { auditCreatedStudent } from './student-create-audit.helper';
import { assertTenantSeatAvailable } from '../entitlements/tenant-seat-quota.helper';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { resolveStudentCreationCalendarDates } from './student-creation-calendar-date.helper';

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
    } = {},
  ) {
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true, organization_id: true },
        })
      : null;
    const tenant_id = user?.tenant_id ?? '';
    const organization_id =
      options.organizationId ?? user?.organization_id ?? '';
    if (!tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to create student',
      );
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

    const { dateOfBirth: dob, enrollmentDate } =
      await resolveStudentCreationCalendarDates(this.prisma, tenant_id, {
        dateOfBirth: data.date_of_birth,
        enrollmentDate: data.enrollment_date,
      });
    const admissionNumber = normalizeAdmissionNumber(data.admission_number);

    const student = await runStudentSerializableTransaction(
      this.prisma,
      async (tx) => {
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

        await this.createHelpers.attachGuardian(
          tx,
          student.id,
          data,
          tenant_id,
        );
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

        return student;
      },
    );

    auditCreatedStudent(this.auditService, student, tenant_id, userId, data);

    return student;
  }

  async bulkImport(students: unknown[], tenantId: string, userId: string) {
    let successful = 0;
    let failed = 0;
    // Preserve a safe diagnostic per failed input row.
    const errors: { row: number; message: string }[] = [];
    const rows = students as Record<string, unknown>[];
    for (let i = 0; i < rows.length; i++) {
      try {
        await this.create(
          { ...rows[i], tenant_id: tenantId } as unknown as CreateStudentDto,
          userId,
        );
        successful++;
      } catch (e) {
        failed++;
        // sanitizeImportError logs raw detail and returns only a safe message.
        errors.push({
          row: i,
          message: sanitizeImportError(this.logger, e, i),
        });
      }
    }
    return { successful, failed, errors, context: { tenantId, userId } };
  }
}
