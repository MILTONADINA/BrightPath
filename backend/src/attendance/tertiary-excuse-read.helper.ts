import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { excuseOutcomeVisibility } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import type { TertiaryDecideExcuseDto } from './dto/tertiary-excuses.dto';
import type { TertiaryExcuseRule } from './tertiary-policy-rules.helper';
import {
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

/** Restricted evidence items per excuse are bounded (the request caps them). */
const EVIDENCE_PAGE = 20;

/**
 * An approval needs a denominator effect from the approved policy and, when
 * the policy requires it, the minimum (non-clinical) evidence. Quarantined
 * health evidence never satisfies the minimum evidence rule.
 */
export function assertExcuseDecisionWithinRule(
  dto: TertiaryDecideExcuseDto,
  rule: TertiaryExcuseRule,
  minimumEvidence: string | null,
): void {
  if (dto.outcome !== 'APPROVED') return;
  if (
    !dto.denominator_effect ||
    !rule.denominatorEffects.includes(dto.denominator_effect)
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'An approval needs a denominator effect from the approved excuse policy',
    );
  }
  if (rule.minimumEvidenceRequired && !minimumEvidence) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_PENDING_EVIDENCE,
      'The approved excuse policy requires minimum evidence before approval',
    );
  }
}

/** Scoped excuse reads (tenant AND school leaf on every query). */
export class ExcuseReads {
  constructor(private readonly prisma: PrismaService) {}

  /** The operational outcome through the lecturer visibility rule: no evidence fields. */
  async outcome(actor: TertiaryActor, id: string) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const excuse = await this.prisma.attendance_excuses.findFirst({
      where: { ...scope, id },
      select: {
        id: true,
        session_id: true,
        learner_id: true,
        outcome: true,
        denominator_effect: true,
      },
    });
    if (!excuse) throw tertiaryNotFound();
    const head = await this.prisma.attendance_excuse_decisions.findFirst({
      where: { ...scope, excuse_id: id },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    const visible = excuseOutcomeVisibility('LECTURER', {
      outcome: excuse.outcome as 'REQUESTED' | 'APPROVED' | 'REJECTED',
      denominatorEffect: excuse.denominator_effect,
      evidence: [],
    });
    return {
      id: excuse.id,
      session_id: excuse.session_id,
      learner_id: excuse.learner_id,
      outcome: visible.outcome,
      denominator_effect: visible.denominatorEffect,
      decision_version: head?.version_no ?? 0,
    };
  }

  async evidenceItems(actor: TertiaryActor, id: string) {
    const rows = await this.prisma.attendance_excuse_evidence.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        excuse_id: id,
      },
      select: { evidence_ref: true, scan_state: true },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: EVIDENCE_PAGE,
    });
    return rows.map((r) => {
      const scanState: 'CLEAN' | 'QUARANTINED' =
        r.scan_state === 'CLEAN' ? 'CLEAN' : 'QUARANTINED';
      return { scanState, reference: r.evidence_ref };
    });
  }
}
