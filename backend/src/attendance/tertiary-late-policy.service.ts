import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { lateStateFor } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryConfigureLatePolicyDto } from './dto/tertiary-late-policy.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  rethrowTertiaryUnique,
  tertiaryNotFound,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import {
  effectiveLatePolicy,
  LATE_SELECT,
  toView,
} from './tertiary-late-policy.helper';

export { effectiveLatePolicy } from './tertiary-late-policy.helper';

/**
 * FR-005 / US-86.4: versioned late semantics for one session policy version.
 * Absent row = no late semantics; a removal is a new REMOVED version, so the
 * history stays attributable. No code path converts lates into absences.
 */
@Injectable()
export class TertiaryLatePolicyService {
  constructor(private readonly prisma: PrismaService) {}

  read(actor: TertiaryActor, sessionPolicyId: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma,
        actor,
        'tertiary.attendance.late_policy.configure',
        now,
      );
      await this.assertSessionPolicy(actor, sessionPolicyId);
      return toView(sessionPolicyId, await this.head(actor, sessionPolicyId));
    });
  }

  /** The late state of an arrival under the current policy (no policy: raw minutes). */
  async lateStateOf(
    actor: TertiaryActor,
    sessionPolicyId: string,
    minutes: number,
  ) {
    return lateStateFor(
      effectiveLatePolicy(await this.head(actor, sessionPolicyId)),
      minutes,
    );
  }

  configure(
    actor: TertiaryActor,
    sessionPolicyId: string,
    dto: TertiaryConfigureLatePolicyDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma,
        actor,
        'tertiary.attendance.late_policy.configure',
        now,
      );
      await this.assertSessionPolicy(actor, sessionPolicyId);
      const digest = tertiaryRequestDigest({ sessionPolicyId, ...dto });
      const replay = replayOrConflict(
        await this.prisma.attendance_late_policies.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: actor.organizationId,
            intent_id: dto.intent_id,
          },
          select: { ...LATE_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) return toView(sessionPolicyId, replay);
      try {
        const row = await this.prisma.$transaction(async (tx) => {
          await recheckTertiaryCapability(
            tx,
            actor,
            'tertiary.attendance.late_policy.configure',
          );
          const head = await tx.attendance_late_policies.findFirst({
            where: {
              tenant_id: actor.tenantId,
              organization_id: actor.organizationId,
              policy_version_id: sessionPolicyId,
            },
            orderBy: { version_no: 'desc' },
            select: { id: true, version_no: true },
          });
          if ((head?.version_no ?? 0) !== dto.base_version) {
            throw new DomainException(
              ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
              'The late policy changed since it was read',
              { current_version: head?.version_no ?? 0 },
            );
          }
          const created = await tx.attendance_late_policies.create({
            data: {
              tenant_id: actor.tenantId,
              organization_id: actor.organizationId,
              policy_version_id: sessionPolicyId,
              version_no: dto.base_version + 1,
              status: dto.remove ? 'REMOVED' : 'ACTIVE',
              grace_interval_minutes: dto.remove
                ? null
                : (dto.grace_interval_minutes ?? null),
              late_state_meaning: dto.remove
                ? null
                : (dto.late_state_meaning ?? null),
              aggregate_consequence: dto.remove
                ? null
                : (dto.aggregate_consequence ?? null),
              supersedes_id: head?.id ?? null,
              intent_id: dto.intent_id,
              request_digest: digest,
              created_by: actor.userId,
            },
            select: LATE_SELECT,
          });
          await auditTertiary(
            tx,
            actor,
            'tertiary.late_policy.configure',
            'attendance_late_policy',
            created.id,
            {
              status: created.status,
              version_no: created.version_no,
              session_policy_id: sessionPolicyId,
            },
          );
          return created;
        });
        return toView(sessionPolicyId, row);
      } catch (error) {
        return rethrowTertiaryUnique(
          error,
          'A concurrent change already used this base version',
        );
      }
    });
  }

  private head(actor: TertiaryActor, sessionPolicyId: string) {
    return this.prisma.attendance_late_policies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        policy_version_id: sessionPolicyId,
      },
      orderBy: { version_no: 'desc' },
      select: LATE_SELECT,
    });
  }

  private async assertSessionPolicy(
    actor: TertiaryActor,
    sessionPolicyId: string,
  ) {
    const policy = await this.prisma.attendance_policy_versions.findFirst({
      where: {
        id: sessionPolicyId,
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      },
      select: { id: true },
    });
    if (!policy) throw tertiaryNotFound();
  }
}
