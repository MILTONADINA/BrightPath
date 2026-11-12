import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RightsStore,
  WorkItemState,
  rightsClosable,
  rightsTransitionAllowed,
} from './rights-case-policy.helper';
import {
  applyWorkItemAttempt,
  correctionIsAppend,
} from './rights-fulfilment.helper';
import {
  PrivacyActor,
  auditPrivacy,
  loadScopedCase,
  intentConflict,
  isUniqueViolation,
  notFound,
  staleVersion,
} from './privacy-rights-scope.helper';
import {
  PrivacyAppendCorrectionDto,
  PrivacyCloseRightsCaseDto,
  PrivacyRecordWorkItemAttemptDto,
} from './dto/privacy-rights-fulfilment.dto';
import { invalidTransition } from './rights-case-decision.service';

const LINK_VIEW = {
  id: true,
  fact_domain: true,
  superseded_fact_ref: true,
  new_fact_ref: true,
  propagation: true,
  created_at: true,
} satisfies Prisma.correction_linksSelect;

/**
 * Feature 83 US-83.9 / US-83.11 / FR-016: work-item attempts (idempotent per
 * attempt id), append-only correction links and closure with an immutable
 * copy-by-copy receipt. A case closes only when every work item is DONE or
 * lawfully EXCEPTED; a failed provider or backup item keeps it open.
 */
@Injectable()
export class RightsCaseFulfilmentService {
  constructor(private readonly prisma: PrismaService) {}

  async recordAttempt(
    actor: PrivacyActor,
    caseId: string,
    store: RightsStore,
    dto: PrivacyRecordWorkItemAttemptDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await loadScopedCase(tx, actor, caseId);
      const item = await tx.rights_work_items.findFirst({
        where: { tenant_id: actor.tenantId, case_id: caseId, store },
        select: { id: true, state: true, retries: true, attempt_ids: true },
      });
      if (!item) throw notFound();
      const next = applyWorkItemAttempt(
        {
          state: item.state as WorkItemState,
          retries: item.retries,
          attemptIds: item.attempt_ids,
        },
        { attemptId: dto.attempt_id, outcome: dto.outcome },
      );
      if (next.changed) {
        const res = await tx.rights_work_items.updateMany({
          where: {
            id: item.id,
            tenant_id: actor.tenantId,
            state: item.state,
            retries: item.retries,
          },
          data: {
            state: next.state,
            retries: next.retries,
            attempt_ids: next.attemptIds,
            updated_at: new Date(),
          },
        });
        if (res.count !== 1) throw staleVersion();
        await auditPrivacy(
          tx,
          actor,
          'privacy.rights_work_item.attempted',
          'rights_case',
          caseId,
          {
            store,
            state: next.state,
          },
        );
      }
      return {
        store,
        state: next.state,
        retries: next.retries,
        changed: next.changed,
      };
    });
  }

  async close(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyCloseRightsCaseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await loadScopedCase(tx, actor, caseId);
      if (current.version !== dto.expected_version) throw staleVersion();
      if (!rightsTransitionAllowed(current.status as 'DECIDED', 'CLOSED')) {
        throw invalidTransition();
      }
      const items = await tx.rights_work_items.findMany({
        where: { tenant_id: actor.tenantId, case_id: caseId },
        select: { store: true, state: true, lawful_exception_ref: true },
        orderBy: { store: 'asc' },
        take: 20,
      });
      const verdict = rightsClosable(
        items.map((i) => ({
          store: i.store as RightsStore,
          state: i.state as WorkItemState,
          lawfulExceptionRef: i.lawful_exception_ref,
        })),
      );
      if (!verdict.closable) {
        throw new DomainException(
          ErrorCode.RIGHTS_CASE_NOT_CLOSABLE,
          'Every work item must be complete or lawfully excepted before closure',
          { open_stores: verdict.openStores },
        );
      }
      const now = new Date();
      const res = await tx.rights_cases.updateMany({
        where: {
          id: caseId,
          tenant_id: actor.tenantId,
          version: current.version,
        },
        data: {
          status: 'CLOSED',
          closed_at: now,
          updated_at: now,
          version: { increment: 1 },
        },
      });
      if (res.count !== 1) throw staleVersion();
      const copies = items.map((i) => ({
        store: i.store,
        state: i.state,
        lawful_exception_ref: i.lawful_exception_ref,
      }));
      await tx.rights_receipts.create({
        data: {
          tenant_id: actor.tenantId,
          case_id: caseId,
          copies,
          notice: dto.notice,
          appeal_path: dto.appeal_path,
          closed_at: now,
          issued_by: actor.userId,
        },
      });
      await auditPrivacy(
        tx,
        actor,
        'privacy.rights_case.closed',
        'rights_case',
        caseId,
        {
          work_items: items.length,
        },
      );
      return {
        case_id: caseId,
        status: 'CLOSED' as const,
        closed_at: now,
        copies,
      };
    });
  }

  async appendCorrection(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyAppendCorrectionDto,
  ) {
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
    try {
      return await this.prisma.$transaction(async (tx) => {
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
          select: LINK_VIEW,
        });
        await auditPrivacy(
          tx,
          actor,
          'privacy.correction_link.appended',
          'rights_case',
          caseId,
          {
            fact_domain: dto.fact_domain,
          },
        );
        return link;
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const prior = await this.prisma.correction_links.findFirst({
        where: {
          tenant_id: actor.tenantId,
          intent_id: dto.intent_id,
          case_id: caseId,
        },
        select: LINK_VIEW,
      });
      const same =
        prior?.superseded_fact_ref === dto.superseded_fact_ref &&
        prior?.new_fact_ref === dto.new_fact_ref;
      if (!prior || !same) throw intentConflict();
      return prior;
    }
  }
}
