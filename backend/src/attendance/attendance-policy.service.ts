import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION,
  canonicalJson,
  isUniqueViolation,
} from './attendance-intent.helper';
import { attendanceSchoolScope } from './attendance-configured-session-read.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';
import {
  AttendancePolicyView,
  POLICY_SELECT,
  PolicyRow,
  policyConfigurationJson,
  policyConfigurationPlain,
  policyPublishRefusal,
  toPolicyView,
} from './attendance-policy.helper';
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
    dto: CreatePolicyDraftDto,
  ): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
        );
        const replay = await this.draftByIntent(tenantId, organizationId, dto);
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
          const winner = await this.draftByIntent(tenantId, organizationId, dto);
          if (winner) return winner;
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_VERSION_CONFLICT,
            'Another attendance policy draft was created concurrently; retry',
          );
        }
      },
    );
  }

  /** The draft this intent created: the same configuration returns it; another is a conflict. */
  private async draftByIntent(
    tenantId: string,
    organizationId: string,
    dto: CreatePolicyDraftDto,
  ): Promise<AttendancePolicyView | null> {
    const row = await this.prisma.attendance_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        draft_intent_id: dto.intent_id,
      },
      select: POLICY_SELECT,
    });
    if (!row) return null;
    const wanted = canonicalJson(policyConfigurationPlain(dto.configuration));
    if (canonicalJson(row.configuration) !== wanted) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_INTENT_CONFLICT,
        'This intent was already used for a different policy draft',
      );
    }
    return toPolicyView(row);
  }

  publish(
    actorId: string,
    tenantId: string,
    versionId: string,
    dto: PublishPolicyDto,
  ): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
        );
        const row = await this.findVersion(tenantId, organizationId, versionId);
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
          await this.prisma.$executeRaw`SELECT public.attendance_policy_publish(${tenantId}::uuid, ${organizationId}::uuid, ${versionId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid)`;
        } catch (error) {
          return this.publishRefusal(error, tenantId, organizationId, versionId, dto);
        }
        const published = await this.findVersion(tenantId, organizationId, versionId);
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

  /** Map a refusal from the publish function; a same-intent retry returns the version. */
  private async publishRefusal(
    error: unknown,
    tenantId: string,
    organizationId: string,
    versionId: string,
    dto: PublishPolicyDto,
  ): Promise<AttendancePolicyView> {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('uq_attendance_policy_publish_intent')) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_INTENT_CONFLICT,
        'This intent was already used to publish a different policy version',
      );
    }
    const refusal = policyPublishRefusal(error);
    if (!refusal) throw error;
    // A concurrent retry of this same publish intent won the race: return its result.
    const row = await this.findVersion(tenantId, organizationId, versionId);
    if (row && row.publish_intent_id === dto.intent_id) return toPolicyView(row);
    throw refusal;
  }

  current(actorId: string, tenantId: string): Promise<AttendancePolicyView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
        );
        const row = await this.prisma.attendance_policy_versions.findFirst({
          where: { tenant_id: tenantId, organization_id: organizationId, status: 'published' },
          select: POLICY_SELECT,
        });
        if (!row) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
            'No published attendance policy; the school must publish one',
          );
        }
        return toPolicyView(row);
      },
    );
  }

  list(
    actorId: string,
    tenantId: string,
    query: PoliciesQueryDto,
  ): Promise<CursorPage<AttendancePolicyView>> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION,
      async () => {
        const organizationId = await attendanceSchoolScope(
          this.prisma,
          actorId,
          tenantId,
        );
        const limit = query.limit ?? 20;
        const rows = await this.prisma.attendance_policy_versions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            ...(query.before_version_no
              ? { version_no: { lt: query.before_version_no } }
              : {}),
          },
          select: POLICY_SELECT,
          orderBy: { version_no: 'desc' },
          take: limit + 1,
        });
        return pageOf(rows.map(toPolicyView), limit, (v) => String(v.version_no));
      },
    );
  }

  private findVersion(
    tenantId: string,
    organizationId: string,
    versionId: string,
  ): Promise<PolicyRow | null> {
    return this.prisma.attendance_policy_versions.findFirst({
      where: { id: versionId, tenant_id: tenantId, organization_id: organizationId },
      select: POLICY_SELECT,
    });
  }
}
