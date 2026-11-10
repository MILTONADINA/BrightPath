import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_POLICY_INTENTS_MIGRATION,
  isUniqueViolation,
} from './attendance-intent.helper';
import { attendanceSchoolScope } from './attendance-configured-session-read.helper';
import { type CursorPage } from './attendance-page.helper';
import {
  AttendancePolicyView,
  POLICY_SELECT,
  policyConfigurationJson,
  toPolicyView,
} from './attendance-policy.helper';
import {
  currentPolicy,
  findPolicyVersion,
  listPolicies,
} from './attendance-policy-read.helper';
import {
  policyDraftByIntent,
  publishReplayOrRefuse,
} from './attendance-policy-replay.helper';
import {
  CreatePolicyDraftDto,
  PoliciesQueryDto,
  PublishPolicyDto,
} from './dto/attendance-policy.dto';

/**
 * Attendance policy versions (BP-ATTENDANCE-POLICY-001, FR-011, FR-012). There is
 * no default policy: a school drafts a configuration and publishes it deliberately.
 * Publication supersedes the previous version in the same database transaction.
 */
@Injectable()
export class AttendancePolicyService {
  constructor(private readonly prisma: PrismaService) {}

  createDraft(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    dto: CreatePolicyDraftDto,
  ): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_POLICY_INTENTS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
          roleScope,
        );
        const replay = await policyDraftByIntent(
          this.prisma,
          tenantId,
          organizationId,
          dto,
        );
        if (replay) return replay;
        const latest = await this.prisma.attendance_policy_versions.findFirst({
          where: { tenant_id: tenantId, organization_id: organizationId },
          select: { version_no: true },
          orderBy: { version_no: 'desc' },
        });
        try {
          const row = await this.prisma.attendance_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: organizationId,
              version_no: (latest?.version_no ?? 0) + 1,
              status: 'draft',
              configuration: policyConfigurationJson(dto.configuration),
              draft_intent_id: dto.intent_id,
            },
            select: POLICY_SELECT,
          });
          return toPolicyView(row);
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          // Lost race: the same intent, or another draft took this version number.
          const winner = await policyDraftByIntent(
            this.prisma,
            tenantId,
            organizationId,
            dto,
          );
          if (winner) return winner;
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_VERSION_CONFLICT,
            'Another attendance policy draft was created concurrently; retry',
          );
        }
      },
    );
  }

  publish(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    versionId: string,
    dto: PublishPolicyDto,
  ): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_POLICY_INTENTS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
          roleScope,
        );
        const row = await findPolicyVersion(
          this.prisma,
          tenantId,
          organizationId,
          versionId,
        );
        if (!row) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_NOT_FOUND,
            'Attendance policy version not found',
          );
        }
        // Same intent: the version this intent published, unchanged.
        if (row.publish_intent_id === dto.intent_id) return toPolicyView(row);
        if (row.status !== 'draft') {
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT,
            'Only a draft attendance policy can be published',
          );
        }
        try {
          // The database function validates the configuration and supersedes the
          // previous published version in the same transaction.
          await this.prisma
            .$executeRaw`SELECT public.attendance_policy_publish(${tenantId}::uuid, ${organizationId}::uuid, ${versionId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid)`;
        } catch (error) {
          return publishReplayOrRefuse(
            this.prisma,
            error,
            tenantId,
            organizationId,
            versionId,
            dto,
          );
        }
        const published = await findPolicyVersion(
          this.prisma,
          tenantId,
          organizationId,
          versionId,
        );
        if (!published) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_NOT_FOUND,
            'Attendance policy version not found',
          );
        }
        return toPolicyView(published);
      },
    );
  }

  current(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
  ): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_POLICY_INTENTS_MIGRATION,
      () => currentPolicy(this.prisma, actorId, tenantId, roleScope),
    );
  }

  list(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    query: PoliciesQueryDto,
  ): Promise<CursorPage<AttendancePolicyView>> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_POLICY_INTENTS_MIGRATION,
      () => listPolicies(this.prisma, actorId, tenantId, roleScope, query),
    );
  }
}
