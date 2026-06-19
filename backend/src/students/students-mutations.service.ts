import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';

@Injectable()
export class StudentsMutationsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private createHelpers: StudentsCreateHelpersService,
    private consentPolicy: ChildConsentPolicyService,
  ) {}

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

    return this.prisma.$transaction(async (tx) => {
      const student = await tx.students.create({
        data: {
          first_name: data.first_name,
          middle_name: data.middle_name || null,
          last_name: data.last_name,
          preferred_name: data.preferred_name || null,
          admission_number: data.admission_number,
          date_of_birth: new Date(data.date_of_birth),
          gender: data.gender,
          special_needs: data.special_needs || null,
          enrollment_date: new Date(data.enrollment_date),
          tenant_id,
          organization_id,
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

      this.auditService.log({
        tenantId: tenant_id,
        userId,
        action: 'CREATE',
        resourceType: 'Student',
        resourceId: student.id,
        changes: {
          firstName: data.first_name,
          lastName: data.last_name,
          admissionNumber: data.admission_number,
        },
      });

      return student;
    });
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
        errors.push({
          row: i,
          message: e instanceof Error ? e.message : 'Unknown error',
        });
      }
    }
    return { successful, failed, errors, context: { tenantId, userId } };
  }
}
