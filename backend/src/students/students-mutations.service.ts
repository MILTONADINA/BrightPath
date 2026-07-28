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

@Injectable()
export class StudentsMutationsService {
  private readonly logger = new Logger(StudentsMutationsService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private createHelpers: StudentsCreateHelpersService,
    private consentPolicy: ChildConsentPolicyService,
  ) {}

  /** Parse a required date string; reject blank/Invalid Date with a clean 400. */
  private parseRequiredDate(
    value: string | undefined | null,
    field: string,
  ): Date {
    if (value === undefined || value === null || value === '')
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        `${field} is required`,
      );
    const d = new Date(value);
    if (Number.isNaN(d.getTime()))
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        `${field} is not a valid date`,
      );
    return d;
  }

  async create(data: CreateStudentDto, userId: string) {
    // SECURITY: tenant_id/organization_id are ALWAYS derived from the
    // authenticated caller's profile. Any client-supplied value on the DTO is
    // ignored so a caller can never create a student under another tenant.
    let tenant_id = '';
    if (userId) {
      const user = await this.prisma.profiles.findUnique({
        where: { id: userId },
      });
      tenant_id = user?.tenant_id ?? '';
    }
    if (!tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to create student',
      );

    // PLAN CAP NOT ENFORCED HERE — deliberately reverted 2026-07-26.
    // Enforcing against tenants.max_students bricks enrolment: that column is
    // `Int? @default(100)` (schema.prisma model tenants), so EVERY tenant
    // carries a 100 cap by schema default, not by plan decision. A 900-student
    // secondary school could not enrol student #101. There is no trustworthy
    // per-tenant limit today — plan_catalog exposes only an unstructured
    // `features Json?` with no student limit — so the cap source is a product
    // decision, not an audit fix. See docs/audit/MEGA_SWEEP_BACKLOG.md.

    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id },
      select: { id: true },
    });
    if (!org)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Organization ID is required and could not be resolved',
      );
    const organization_id = org.id;

    // COPPA / GDPR-K: gate enrollment of a minor (throws 422 if policy unmet).
    const consentPolicy = await this.consentPolicy.getPolicy(tenant_id);
    const { age, isMinor } = this.consentPolicy.enforceAtCreation(
      data,
      consentPolicy,
    );

    // students.date_of_birth / enrollment_date are NOT NULL @db.Date columns.
    // A blank/malformed CSV cell (e.g. p_date_of_birth: '' from the bulk-import
    // DTO, which intentionally allows an empty value) becomes new Date('') =
    // Invalid Date — the consent gate treats that as a non-minor and lets it
    // through, then Prisma rejects the Invalid Date with an unhandled runtime
    // error => HTTP 500. Validate here, at the shared sink, so EVERY caller
    // gets a clean 400 (VALIDATION_ERROR) for either date field instead.
    const dob = this.parseRequiredDate(data.date_of_birth, 'date_of_birth');
    // A future date_of_birth would persist a negative age (and mislead the
    // consent/minor gate). Reject anything after the end of today.
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (dob.getTime() > endOfToday.getTime())
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'date_of_birth cannot be in the future',
      );
    const enrollmentDate = this.parseRequiredDate(
      data.enrollment_date,
      'enrollment_date',
    );
    const admissionNumber = normalizeAdmissionNumber(data.admission_number);

    const student = await runStudentSerializableTransaction(
      this.prisma,
      async (tx) => {
        const student = await tx.students.create({
          data: {
            first_name: data.first_name,
            middle_name: data.middle_name || null,
            last_name: data.last_name,
            preferred_name: data.preferred_name || null,
            admission_number: admissionNumber,
            date_of_birth: dob,
            gender: data.gender,
            special_needs: data.special_needs || null,
            enrollment_date: enrollmentDate,
            tenant_id,
            organization_id,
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

        // Document the legal basis for processing a minor's data (audit trail).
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
    // Collect a diagnostic per failed row instead of discarding the error —
    // the caller (and the importing user) needs to know WHICH rows broke and why.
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
        // Log the raw error server-side but return only a client-safe message —
        // a raw Prisma error leaks column/constraint names and other tenants'
        // values.
        errors.push({
          row: i,
          message: sanitizeImportError(this.logger, e, i),
        });
      }
    }
    return { successful, failed, errors, context: { tenantId, userId } };
  }
}
