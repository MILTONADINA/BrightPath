import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import type { TimetableVersionPolicyDto } from './dto/timetable-version.dto';
import { timetableIntentConflict } from './timetable-version-errors.helper';
import {
  requireTimetablePolicy,
  TIMETABLE_POLICY_SELECT,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
  type TimetablePolicyRow,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';

const FIELDS = [
  'allocation_model',
  'collision_rule',
  'margin_before_min',
  'margin_after_min',
  'notice_minutes',
  'custody_minutes',
  'accommodation_version',
  'max_slots_per_version',
  'max_slots_per_request',
] as const;

/**
 * Versioned scheduling policy (LB-07, FR-001, FR-019). There is no default: until a
 * school appends a version every operation that needs one refuses with
 * TIMETABLE.POLICY_NOT_CONFIGURED. Versions are append-only; the slot limits are
 * recorded here and bound the draft and publish operations.
 */
@Injectable()
export class TimetableVersionPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  create(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: TimetableVersionPolicyDto,
  ): Promise<TimetablePolicyRow> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        if (dto.max_slots_per_request > dto.max_slots_per_version) {
          throw new DomainException(
            ErrorCode.TIMETABLE_SLOT_LIMIT,
            'The per-request slot limit cannot exceed the per-version limit',
          );
        }
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const replay = await this.byIntent(tenantId, org, dto);
        if (replay) return replay;
        const latest = await this.prisma.timetable_policy_versions.findFirst({
          where: { tenant_id: tenantId, organization_id: org },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        try {
          return await this.prisma.timetable_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: org,
              version_no: (latest?.version_no ?? 0) + 1,
              intent_id: dto.intent_id,
              created_by: actorId,
              allocation_model: dto.allocation_model,
              collision_rule: dto.collision_rule,
              margin_before_min: dto.margin_before_min,
              margin_after_min: dto.margin_after_min,
              notice_minutes: dto.notice_minutes,
              custody_minutes: dto.custody_minutes,
              accommodation_version: dto.accommodation_version,
              max_slots_per_version: dto.max_slots_per_version,
              max_slots_per_request: dto.max_slots_per_request,
            },
            select: TIMETABLE_POLICY_SELECT,
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const winner = await this.byIntent(tenantId, org, dto);
          if (winner) return winner;
          throw new DomainException(
            ErrorCode.TIMETABLE_VERSION_CONFLICT,
            'Another policy version was appended concurrently; retry',
          );
        }
      },
    );
  }

  current(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ): Promise<TimetablePolicyRow> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        return requireTimetablePolicy(this.prisma, tenantId, org);
      },
    );
  }

  private async byIntent(
    tenantId: string,
    org: string,
    dto: TimetableVersionPolicyDto,
  ) {
    const row = await this.prisma.timetable_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        intent_id: dto.intent_id,
      },
      select: TIMETABLE_POLICY_SELECT,
    });
    if (!row) return null;
    if (FIELDS.some((field) => row[field] !== dto[field])) {
      throw timetableIntentConflict();
    }
    return row;
  }
}
