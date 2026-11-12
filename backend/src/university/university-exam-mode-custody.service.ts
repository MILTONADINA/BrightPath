import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecordModeCustodyProfileDto } from './dto/university-exam-mode-custody.dto';
import {
  CUSTODY_REF_FIELDS,
  custodyRefsOf,
  type CustodyRefs,
} from './university-exam-mode-custody.helper';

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
            ...custodyRefsOf(dto),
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
    existing: CustodyRefs & { exam_mode: string },
    dto: RecordModeCustodyProfileDto,
  ) {
    const same =
      existing.exam_mode === dto.exam_mode &&
      CUSTODY_REF_FIELDS.every((field) => existing[field] === dto[field]);
    if (!same) {
      throw new DomainException(
        ErrorCode.STATE_CONFLICT,
        'intent_id was already used for another mode custody profile',
      );
    }
    return existing;
  }
}
