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
            case_id: caseId,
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
          { store, state: next.state },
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
