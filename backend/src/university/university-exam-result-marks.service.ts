import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { EnterResultMarkDto } from './dto/university-exam-results.dto';
import {
  assertPolicyConfigured,
  normaliseMark,
} from './university-exam-results.helper';

/**
 * FR-017 mark entry. A mark is a new versioned row against the registration's
 * pseudonymous script (one key per registration, created on first entry). It
 * binds grader, rubric and examined version. Entry requires a configured policy
 * and an approved registration; the mark and its audit row commit together.
 */
@Injectable()
export class UniversityExamResultMarksService {
  constructor(private readonly prisma: PrismaService) {}

  async enterMark(
    context: UniversityAuthorizationContext,
    dto: EnterResultMarkDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.prisma.university_exam_mark_entries.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return replay;
    const policy = await this.prisma.university_exam_grading_policies.findFirst(
      {
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
      },
    );
    assertPolicyConfigured(policy);
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: dto.registration_id, tenant_id: tenantId },
        select: { id: true, status: true },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }
    if (registration.status !== 'approved') {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'Only an approved registration can be marked',
      );
    }
    const mark = normaliseMark(dto.mark);
    return this.prisma.$transaction(async (tx) => {
      const key = await this.scriptKeyFor(
        tx,
        tenantId,
        dto.registration_id,
        userId,
      );
      const latest = await tx.university_exam_mark_entries.findFirst({
        where: { tenant_id: tenantId, registration_id: dto.registration_id },
        orderBy: { mark_version: 'desc' },
        select: { mark_version: true },
      });
      const entry = await tx.university_exam_mark_entries.create({
        data: {
          tenant_id: tenantId,
          registration_id: dto.registration_id,
          mark_version: (latest?.mark_version ?? 0) + 1,
          script_pseudonym: key.script_pseudonym,
          mark,
          grader_user_id: userId,
          rubric_ref: dto.rubric_ref,
          examined_version_ref: dto.examined_version_ref,
          intent_id: dto.intent_id,
        },
      });
      await tx.security_audit_log.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          event_type: 'university.exam_mark.entered',
          severity: 'info',
          description: 'Versioned exam mark entered',
          metadata: { mark_version: entry.mark_version },
        },
      });
      return entry;
    });
  }

  /** One pseudonym per registration; the key row is reachable only by service_role. */
  private async scriptKeyFor(
    tx: Prisma.TransactionClient,
    tenantId: string,
    registrationId: string,
    userId: string,
  ) {
    const existing = await tx.university_exam_script_keys.findFirst({
      where: { tenant_id: tenantId, registration_id: registrationId },
    });
    if (existing) return existing;
    return tx.university_exam_script_keys.create({
      data: {
        tenant_id: tenantId,
        registration_id: registrationId,
        script_pseudonym: randomUUID(),
        issued_by: userId,
      },
    });
  }
}
