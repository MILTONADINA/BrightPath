import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryDecideExceptionDto,
  TertiaryRequestExceptionDto,
} from './dto/tertiary-exceptions-appeals.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  tertiaryNotFound,
  tertiaryPolicyMissing,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import { assertLearnerInLeaf } from './tertiary-projection.helper';
import {
  loadApprovedRule,
  parseEligibilityRule,
  parseExceptionPolicy,
} from './tertiary-policy-rules.helper';
import {
  assertExceptionRequestWithinPolicy,
  EXCEPTION_SELECT,
  toExceptionView,
} from './tertiary-exception-rules.helper';
import { decideException } from './tertiary-exception-decide.helper';

/**
 * FR-008 / US-86.7: bounded, reasoned, expiring academic exceptions. Only a
 * separately granted capability approves; the requester never decides their
 * own request (also a database CHECK); approval binds the exact learner, exam
 * version and rule version; a stale rule or policy denies; supersession keeps
 * lineage. An administrator title alone grants nothing.
 */
@Injectable()
export class TertiaryExceptionsService {
  constructor(private readonly prisma: PrismaService) {}

  request(
    actor: TertiaryActor,
    dto: TertiaryRequestExceptionDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma,
        actor,
        'tertiary.attendance.exception.request',
        now,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.academic_exceptions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { ...EXCEPTION_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) return toExceptionView(replay);
      await assertLearnerInLeaf(this.prisma, actor, dto.learner_id);
      const rule = parseEligibilityRule(
        await loadApprovedRule(
          this.prisma,
          actor,
          'ELIGIBILITY',
          dto.rule_id,
          now,
        ),
      );
      const policy = parseExceptionPolicy(
        await loadApprovedRule(
          this.prisma,
          actor,
          'EXCEPTION',
          dto.exception_policy_id,
          now,
        ),
      );
      if (!rule || !policy) throw tertiaryPolicyMissing('exception');
      assertExceptionRequestWithinPolicy(dto, policy, now);
      if (dto.supersedes_id) {
        const previous = await this.prisma.academic_exceptions.findFirst({
          where: {
            ...scope,
            id: dto.supersedes_id,
            learner_id: dto.learner_id,
            exam_ref: dto.exam_ref,
          },
          select: { id: true },
        });
        if (!previous) throw tertiaryNotFound();
      }
      const row = await this.prisma.$transaction(async (tx) => {
        await recheckTertiaryCapability(
          tx,
          actor,
          'tertiary.attendance.exception.request',
        );
        const created = await tx.academic_exceptions.create({
          data: {
            ...scope,
            learner_id: dto.learner_id,
            exam_ref: dto.exam_ref,
            exam_version: dto.exam_version,
            rule_id: dto.rule_id,
            exception_policy_id: dto.exception_policy_id,
            reason: dto.reason,
            evidence_refs: dto.evidence_refs,
            requested_by: actor.userId,
            state: 'REQUESTED',
            expires_at: new Date(dto.expires_at),
            supersedes_id: dto.supersedes_id ?? null,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: EXCEPTION_SELECT,
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.exception.request',
          'academic_exception',
          created.id,
          {
            learner_id: created.learner_id,
            exam_ref: created.exam_ref,
            exam_version: created.exam_version,
          },
        );
        return created;
      });
      return toExceptionView(row);
    });
  }

  decide(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryDecideExceptionDto,
    now = new Date(),
  ) {
    return decideException(this.prisma, actor, id, dto, now);
  }
}
