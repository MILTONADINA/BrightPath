/**
 * Feature 83 US-83.9 / FR-016: append-only correction links, extracted from
 * RightsCaseFulfilmentService (god-file cap) without behaviour change.
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { correctionIsAppend } from './rights-fulfilment.helper';
import {
  PrivacyActor,
  auditPrivacy,
  intentConflict,
  isUniqueViolation,
  loadScopedCase,
} from './privacy-rights-scope.helper';
import { PrivacyAppendCorrectionDto } from './dto/privacy-rights-fulfilment.dto';
import { invalidTransition } from './rights-case-transition-helper';

type Tx = Prisma.TransactionClient;

export const CORRECTION_LINK_VIEW = {
  id: true,
  fact_domain: true,
  superseded_fact_ref: true,
  new_fact_ref: true,
  propagation: true,
  created_at: true,
} satisfies Prisma.correction_linksSelect;

/** FR-016: refuses anything but a linked superseding append. */
export function assertCorrectionIsAppend(dto: PrivacyAppendCorrectionDto) {
  const verdict = correctionIsAppend({
    kind: 'APPEND_SUPERSEDING',
    supersededFactRef: dto.superseded_fact_ref,
    newFactRef: dto.new_fact_ref,
    reason: dto.reason,
  });
  if (!verdict.append) {
    throw new DomainException(
      ErrorCode.RIGHTS_CORRECTION_NOT_APPEND,
      'A correction must link a new fact to the superseded one',
    );
  }
}

/** Writes one correction link and its audit row inside the caller's tx. */
export async function writeCorrectionLink(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
  dto: PrivacyAppendCorrectionDto,
) {
  const current = await loadScopedCase(tx, actor, caseId);
  if (
    current.case_type !== 'CORRECTION' ||
    (current.status !== 'FULFILLING' && current.status !== 'DECIDED') ||
    current.decision === null ||
    current.decision === 'DENIED'
  ) {
    throw invalidTransition();
  }
  const link = await tx.correction_links.create({
    data: {
      tenant_id: actor.tenantId,
      case_id: caseId,
      fact_domain: dto.fact_domain,
      superseded_fact_ref: dto.superseded_fact_ref,
      new_fact_ref: dto.new_fact_ref,
      reason: dto.reason,
      propagation: (dto.propagation ?? []).map((p) => ({
        target: p.target,
        state: p.state,
      })) as Prisma.InputJsonValue,
      actor_id: actor.userId,
      intent_id: dto.intent_id,
    },
    select: CORRECTION_LINK_VIEW,
  });
  await auditPrivacy(
    tx,
    actor,
    'privacy.correction_link.appended',
    'rights_case',
    caseId,
    { fact_domain: dto.fact_domain },
  );
  return link;
}

/**
 * Replay of a committed intent: the same request returns the prior link; a
 * different request under the same intent_id is the idempotency conflict.
 */
export async function replayCorrectionIntent(
  prisma: Pick<PrismaService, 'correction_links'>,
  actor: PrivacyActor,
  caseId: string,
  dto: PrivacyAppendCorrectionDto,
  err: unknown,
) {
  if (!isUniqueViolation(err)) throw err;
  const prior = await prisma.correction_links.findFirst({
    where: {
      tenant_id: actor.tenantId,
      intent_id: dto.intent_id,
      case_id: caseId,
    },
    select: CORRECTION_LINK_VIEW,
  });
  const same =
    prior?.superseded_fact_ref === dto.superseded_fact_ref &&
    prior?.new_fact_ref === dto.new_fact_ref;
  if (!prior || !same) throw intentConflict();
  return prior;
}
