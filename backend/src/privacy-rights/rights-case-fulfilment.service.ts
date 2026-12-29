import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RightsStore, WorkItemState } from './rights-case-policy.helper';
import { applyWorkItemAttempt } from './rights-fulfilment.helper';
import {
  PrivacyActor,
  auditPrivacy,
  loadScopedCase,
  notFound,
  staleVersion,
} from './privacy-rights-scope.helper';
import {
  PrivacyAppendCorrectionDto,
  PrivacyCloseRightsCaseDto,
  PrivacyRecordWorkItemAttemptDto,
} from './dto/privacy-rights-fulfilment.dto';
import { closeRightsCase } from './rights-case-closure-helper';
import {
  assertCorrectionIsAppend,
  replayCorrectionIntent,
  writeCorrectionLink,
} from './rights-case-correction-helper';
import { destructiveItemHoldBasis } from './rights-case-legal-hold.helper';

/**
 * Feature 83 US-83.9 / US-83.11 / FR-016: work-item attempts (idempotent per
 * attempt id), append-only correction links and closure with an immutable
 * copy-by-copy receipt. A case closes only when every work item is DONE or
 * lawfully EXCEPTED; a failed provider or backup item keeps it open. A legal
 * hold in force at the attempt excepts a destructive item instead.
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
      const current = await loadScopedCase(tx, actor, caseId);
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
      let { state, retries } = next;
      if (next.changed) {
        // FR-013: a hold published after the decision stops the item; the
        // reported outcome stays in the audit row.
        const basis = await destructiveItemHoldBasis(
          tx,
          actor,
          caseId,
          current.case_type,
          store,
        );
        if (basis !== null) {
          state = 'EXCEPTED';
          retries = item.retries;
        }
        const res = await tx.rights_work_items.updateMany({
          where: {
            id: item.id,
            tenant_id: actor.tenantId,
            case_id: caseId,
            state: item.state,
            retries: item.retries,
          },
          data: {
            state,
            retries,
            attempt_ids: next.attemptIds,
            ...(basis === null ? {} : { lawful_exception_ref: basis }),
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
            state,
            ...(basis === null
              ? {}
              : {
                  reported_outcome: dto.outcome,
                  lawful_exception_ref: basis,
                }),
          },
        );
      }
      return { store, state, retries, changed: next.changed };
    });
  }

  async close(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyCloseRightsCaseDto,
  ) {
    return this.prisma.$transaction((tx) =>
      closeRightsCase(tx, actor, caseId, dto),
    );
  }

  async appendCorrection(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyAppendCorrectionDto,
  ) {
    assertCorrectionIsAppend(dto);
    try {
      return await this.prisma.$transaction((tx) =>
        writeCorrectionLink(tx, actor, caseId, dto),
      );
    } catch (err) {
      return replayCorrectionIntent(this.prisma, actor, caseId, dto, err);
    }
  }
}
