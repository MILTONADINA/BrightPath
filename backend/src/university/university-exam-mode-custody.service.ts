import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecordModeCustodyProfileDto } from './dto/university-exam-mode-custody.dto';

/**
 * FR-016 mode custody profiles. Append-only per (tenant, exam mode) with
 * expected_version and intent_id replay; the write is audited in the same
 * transaction. Profiles are never shared across modes.
 */
@Injectable()
export class UniversityExamModeCustodyService {
  constructor(private readonly prisma: PrismaService) {}

  async recordProfile(
    context: UniversityAuthorizationContext,
    dto: RecordModeCustodyProfileDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay =
      await this.prisma.university_exam_mode_custody_profiles.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) return this.sameOrConflict(replay, dto);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.university_exam_mode_custody_profiles.findFirst(
          {
            where: { tenant_id: tenantId, exam_mode: dto.exam_mode },
            orderBy: { profile_version: 'desc' },
            select: { profile_version: true },
          },
        );
        const current = latest?.profile_version ?? 0;
        if (current !== dto.expected_version) {
          throw new DomainException(
            ErrorCode.STATE_CONFLICT,
            'Mode custody profile changed; re-read the latest version',
          );
        }
        const created = await tx.university_exam_mode_custody_profiles.create({
          data: {
            tenant_id: tenantId,
            exam_mode: dto.exam_mode,
            profile_version: current + 1,
            custody_ref: dto.custody_ref,
            identity_ref: dto.identity_ref,
            accessible_participation_ref: dto.accessible_participation_ref,
            timing_ref: dto.timing_ref,
            submission_receipt_ref: dto.submission_receipt_ref,
            interruption_recovery_ref: dto.interruption_recovery_ref,
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: 'university.exam_mode_custody.recorded',
            severity: 'info',
            description: 'Examination mode custody profile recorded',
            metadata: {
              exam_mode: dto.exam_mode,
              profile_version: current + 1,
            },
          },
        });
        return created;
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new DomainException(
          ErrorCode.STATE_CONFLICT,
          'Mode custody profile changed; re-read the latest version',
        );
      }
      throw error;
    }
  }

  private sameOrConflict(
    existing: {
      exam_mode: string;
      custody_ref: string;
      identity_ref: string;
      accessible_participation_ref: string;
      timing_ref: string;
      submission_receipt_ref: string;
      interruption_recovery_ref: string;
    },
    dto: RecordModeCustodyProfileDto,
  ) {
    const same =
      existing.exam_mode === dto.exam_mode &&
      existing.custody_ref === dto.custody_ref &&
      existing.identity_ref === dto.identity_ref &&
      existing.accessible_participation_ref ===
        dto.accessible_participation_ref &&
      existing.timing_ref === dto.timing_ref &&
      existing.submission_receipt_ref === dto.submission_receipt_ref &&
      existing.interruption_recovery_ref === dto.interruption_recovery_ref;
    if (!same) {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'intent_id was already used for another mode custody profile',
      );
    }
    return existing;
  }
}
