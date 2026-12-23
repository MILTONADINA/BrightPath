import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TertiaryDecideExcuseDto,
  TertiaryRequestExcuseDto,
} from './dto/tertiary-excuses.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  rethrowTertiaryUnique,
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
  parseExcuseRule,
} from './tertiary-policy-rules.helper';
import {
  assertExcuseDecisionWithinRule,
  ExcuseReads,
} from './tertiary-excuse-read.helper';

/** FR-004 / US-86.3 excuse request write (TertiaryExcusesService.request). */
export function requestExcuse(
  prisma: PrismaService,
  reads: ExcuseReads,
  actor: TertiaryActor,
  dto: TertiaryRequestExcuseDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.excuse.request',
      now,
    );
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const digest = tertiaryRequestDigest(dto);
    const replay = replayOrConflict(
      await prisma.attendance_excuses.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return reads.outcome(actor, replay.id);
    const session = await prisma.attendance_sessions.findFirst({
      where: { ...scope, id: dto.session_id },
      select: { id: true },
    });
    if (!session) throw tertiaryNotFound();
    await assertLearnerInLeaf(prisma, actor, dto.learner_id);
    const rule = parseExcuseRule(
      await loadApprovedRule(prisma, actor, 'EXCUSE', dto.policy_rule_id, now),
    );
    if (!rule) throw tertiaryPolicyMissing('excuse');
    if (!rule.reasonCategories.includes(dto.reason_category)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'reason_category is not in the approved excuse policy',
      );
    }
    const id = await prisma.$transaction(async (tx) => {
      await recheckTertiaryCapability(
        tx,
        actor,
        'tertiary.attendance.excuse.request',
      );
      const excuse = await tx.attendance_excuses.create({
        data: {
          ...scope,
          session_id: dto.session_id,
          learner_id: dto.learner_id,
          reason_category: dto.reason_category,
          minimum_evidence: dto.minimum_evidence ?? null,
          policy_rule_id: dto.policy_rule_id,
          requested_by: actor.userId,
          outcome: 'REQUESTED',
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: { id: true },
      });
      const refs = dto.health_evidence_refs ?? [];
      if (refs.length > 0) {
        await tx.attendance_excuse_evidence.createMany({
          data: refs.map((ref) => ({
            ...scope,
            excuse_id: excuse.id,
            evidence_ref: ref,
            scan_state: 'QUARANTINED',
          })),
        });
      }
      await auditTertiary(
        tx,
        actor,
        'tertiary.excuse.request',
        'attendance_excuse',
        excuse.id,
        {
          reason_category: dto.reason_category,
          health_evidence_items: refs.length,
        },
      );
      return excuse.id;
    });
    return reads.outcome(actor, id);
  });
}

/** FR-004 / US-86.3 append-only excuse decision (TertiaryExcusesService.decide). */
export function decideExcuse(
  prisma: PrismaService,
  reads: ExcuseReads,
  actor: TertiaryActor,
  id: string,
  dto: TertiaryDecideExcuseDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.excuse.decide',
      now,
    );
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const excuse = await prisma.attendance_excuses.findFirst({
      where: { ...scope, id },
      select: { id: true, policy_rule_id: true, minimum_evidence: true },
    });
    if (!excuse) throw tertiaryNotFound();
    const digest = tertiaryRequestDigest({ id, ...dto });
    const replay = replayOrConflict(
      await prisma.attendance_excuse_decisions.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return reads.outcome(actor, id);
    const rule = parseExcuseRule(
      await loadApprovedRule(
        prisma,
        actor,
        'EXCUSE',
        excuse.policy_rule_id,
        now,
      ),
    );
    if (!rule) throw tertiaryPolicyMissing('excuse');
    assertExcuseDecisionWithinRule(dto, rule, excuse.minimum_evidence);
    try {
      await prisma.$transaction(async (tx) => {
        await recheckTertiaryCapability(
          tx,
          actor,
          'tertiary.attendance.excuse.decide',
        );
        const head = await tx.attendance_excuse_decisions.findFirst({
          where: { ...scope, excuse_id: id },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        if ((head?.version_no ?? 0) !== dto.base_version) {
          throw new DomainException(
            ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
            'The excuse decision changed since it was read',
          );
        }
        const effect =
          dto.outcome === 'APPROVED' ? (dto.denominator_effect ?? null) : null;
        await tx.attendance_excuse_decisions.create({
          data: {
            ...scope,
            excuse_id: id,
            version_no: dto.base_version + 1,
            outcome: dto.outcome,
            denominator_effect: effect,
            reason: dto.reason,
            decided_by: actor.userId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await tx.attendance_excuses.updateMany({
          where: { ...scope, id },
          data: { outcome: dto.outcome, denominator_effect: effect },
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.excuse.decide',
          'attendance_excuse',
          id,
          {
            outcome: dto.outcome,
            version_no: dto.base_version + 1,
          },
        );
      });
    } catch (error) {
      rethrowTertiaryUnique(
        error,
        'A concurrent decision already used this base version',
      );
    }
    return reads.outcome(actor, id);
  });
}
