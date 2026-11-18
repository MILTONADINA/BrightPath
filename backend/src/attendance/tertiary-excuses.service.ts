import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { excuseOutcomeVisibility } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryDecideExcuseDto, TertiaryRequestExcuseDto } from './dto/tertiary-excuses.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  requireTertiaryCapabilityOpaque,
  rethrowTertiaryUnique,
  tertiaryNotFound,
  tertiaryPolicyMissing,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { assertLearnerInLeaf } from './tertiary-projection.helper';
import { loadApprovedRule, parseExcuseRule } from './tertiary-policy-rules.helper';
import {
  assertExcuseDecisionWithinRule,
  ExcuseReads,
} from './tertiary-excuse-read.helper';

/**
 * FR-004 / US-86.3: absence excuses with protected health evidence kept in a
 * separate partition. The main row holds only the operational outcome; health
 * evidence is stored quarantined and is readable only through the reviewer
 * capability (every read audited). Decisions are append-only versions and the
 * original session event (feature 85 commit) is never rewritten.
 */
@Injectable()
export class TertiaryExcusesService {
  private readonly reads: ExcuseReads;

  constructor(private readonly prisma: PrismaService) {
    this.reads = new ExcuseReads(prisma);
  }

  request(actor: TertiaryActor, dto: TertiaryRequestExcuseDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.excuse.request', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.attendance_excuses.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.reads.outcome(actor, replay.id);
      const session = await this.prisma.attendance_sessions.findFirst({
        where: { ...scope, id: dto.session_id },
        select: { id: true },
      });
      if (!session) throw tertiaryNotFound();
      await assertLearnerInLeaf(this.prisma, actor, dto.learner_id);
      const rule = parseExcuseRule(await loadApprovedRule(this.prisma, actor, 'EXCUSE', dto.policy_rule_id, now));
      if (!rule) throw tertiaryPolicyMissing('excuse');
      if (!rule.reasonCategories.includes(dto.reason_category)) {
        throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'reason_category is not in the approved excuse policy');
      }
      const id = await this.prisma.$transaction(async (tx) => {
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
            data: refs.map((ref) => ({ ...scope, excuse_id: excuse.id, evidence_ref: ref, scan_state: 'QUARANTINED' })),
          });
        }
        await auditTertiary(tx, actor, 'tertiary.excuse.request', 'attendance_excuse', excuse.id, {
          reason_category: dto.reason_category,
          health_evidence_items: refs.length,
        });
        return excuse.id;
      });
      return this.reads.outcome(actor, id);
    });
  }

  decide(actor: TertiaryActor, id: string, dto: TertiaryDecideExcuseDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.excuse.decide', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const excuse = await this.prisma.attendance_excuses.findFirst({
        where: { ...scope, id },
        select: { id: true, policy_rule_id: true, minimum_evidence: true },
      });
      if (!excuse) throw tertiaryNotFound();
      const digest = tertiaryRequestDigest({ id, ...dto });
      const replay = replayOrConflict(
        await this.prisma.attendance_excuse_decisions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.reads.outcome(actor, id);
      const rule = parseExcuseRule(await loadApprovedRule(this.prisma, actor, 'EXCUSE', excuse.policy_rule_id, now));
      if (!rule) throw tertiaryPolicyMissing('excuse');
      assertExcuseDecisionWithinRule(dto, rule, excuse.minimum_evidence);
      try {
        await this.prisma.$transaction(async (tx) => {
          const head = await tx.attendance_excuse_decisions.findFirst({
            where: { ...scope, excuse_id: id },
            orderBy: { version_no: 'desc' },
            select: { version_no: true },
          });
          if ((head?.version_no ?? 0) !== dto.base_version) {
            throw new DomainException(ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE, 'The excuse decision changed since it was read');
          }
          const effect = dto.outcome === 'APPROVED' ? (dto.denominator_effect ?? null) : null;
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
          await auditTertiary(tx, actor, 'tertiary.excuse.decide', 'attendance_excuse', id, {
            outcome: dto.outcome,
            version_no: dto.base_version + 1,
          });
        });
      } catch (error) {
        rethrowTertiaryUnique(error, 'A concurrent decision already used this base version');
      }
      return this.reads.outcome(actor, id);
    });
  }

  /** Operational outcome only: the ordinary lecturer view. */
  outcome(actor: TertiaryActor, id: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(this.prisma, actor, 'tertiary.attendance.projection.read', now);
      return this.reads.outcome(actor, id);
    });
  }

  /** Restricted evidence: reviewer capability only, any other caller 404; every read audited. */
  evidence(actor: TertiaryActor, id: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(this.prisma, actor, 'tertiary.attendance.excuse.evidence.review', now);
      const view = await this.reads.outcome(actor, id);
      const items = await this.reads.evidenceItems(actor, id);
      await auditTertiary(this.prisma, actor, 'tertiary.excuse.evidence.read', 'attendance_excuse', id, {
        items: items.length,
      });
      const visible = excuseOutcomeVisibility('HEALTH_EVIDENCE_REVIEWER', {
        outcome: view.outcome as 'REQUESTED' | 'APPROVED' | 'REJECTED',
        denominatorEffect: view.denominator_effect,
        evidence: items,
      });
      return {
        ...view,
        evidence: (visible.evidence ?? []).map((e) => ({ scan_state: e.scanState, reference: e.reference })),
      };
    });
  }
}
