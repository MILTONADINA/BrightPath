import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NamedApproverService } from '../../../approver-grants/named-approver.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { canonical } from '../../access-grants/access-governance';
import {
  lockedWrite,
  assertDrafter,
} from '../../governed-records/lms-governed-records.store';
import { LmsGovernedAuthorityService } from '../../governed-records/lms-governed-authority';
import { LMS_APPROVER_FAMILIES } from '../../lms-approver-families';
import type { LifecycleActor } from '../../lms-lifecycle-scope.service';
import { unavailable } from '../lms-governance-validation.helper';
import {
  requireSecondFactor,
  type DRAFTABLE_FAMILIES,
} from './lms-governance-bindings';
import { storeDraftEntries } from './lms-governance-draft-entries.helper';
import { checkedDraft } from './lms-governance-draft-check.helper';
import type {
  LmsGovernanceDraftDto,
  LmsGovernanceReturnDto,
} from './lms-governance-draft.dto';
import {
  draftView,
  publishedVersion,
} from './lms-governance-draft-view.helper';
import {
  auditDraft,
  draftScope,
  myDrafts,
  waitingDraft,
} from './lms-governance-draft-reads.helper';

export type DraftFamily = (typeof DRAFTABLE_FAMILIES)[number];

/**
 * FR-009.d: a staff member drafts; the school's named approver publishes the
 * newest draft (the governance publish route) or returns it with a reason.
 * Every row is appended. No reason text reaches a log or an audit row.
 */
@Injectable()
export class LmsGovernanceDrafts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  async draft(
    actor: LifecycleActor,
    family: DraftFamily,
    input: Omit<LmsGovernanceDraftDto, 'schoolId'>,
  ) {
    const request = canonical(
      JSON.parse(
        JSON.stringify({
          person: actor.personId,
          school: actor.schoolId,
          family,
          input,
        }),
      ) as object,
    );
    return lockedWrite(this.prisma, actor, async (tx) => {
      await assertDrafter(
        new LmsGovernedAuthorityService(this.named),
        tx,
        actor,
        actor.personId,
      );
      const scope = draftScope(actor);
      const prior = await tx.lms_governance_drafts.findFirst({
        where: { ...scope, intent_id: input.intentId },
      });
      if (prior) {
        if (prior.request !== request)
          unavailable('GOVERNANCE_INTENT_CONFLICT');
        return draftView(tx, prior);
      }
      const version = await publishedVersion(tx, actor, family);
      if (version !== input.baseVersion)
        unavailable('GOVERNANCE_BASE_VERSION_STALE');
      const { effectiveTo, entries } = await checkedDraft(actor, family, input);
      const newest = await tx.lms_governance_drafts.findFirst({
        where: { ...scope, family },
        orderBy: { draft_no: 'desc' },
        select: { draft_no: true },
      });
      const row = await tx.lms_governance_drafts.create({
        data: {
          ...scope,
          family,
          draft_no: (newest?.draft_no ?? 0) + 1,
          base_version: version,
          author_id: actor.personId,
          target_state: input.state,
          reason: input.reason,
          effective_to: effectiveTo,
          entry_count: entries.length,
          intent_id: input.intentId,
          request,
          operation_id: `lms.governance.${family}.draft`,
        },
      });
      await storeDraftEntries(tx, row, entries);
      await auditDraft(tx, actor, row, 'draft');
      return draftView(tx, row);
    });
  }

  async sendBack(
    actor: LifecycleActor,
    family: DraftFamily,
    draftId: string,
    input: Omit<LmsGovernanceReturnDto, 'schoolId'>,
    sessionId: string | null | undefined,
  ) {
    const request = canonical({
      person: actor.personId,
      school: actor.schoolId,
      family,
      draftId,
      intentId: input.intentId,
      reason: input.reason,
    });
    return lockedWrite(this.prisma, actor, async (tx) => {
      await this.named.requireNamedApprover(
        actor.schoolId,
        LMS_APPROVER_FAMILIES[family],
        actor.personId,
        tx,
      );
      await requireSecondFactor(tx, actor.personId, sessionId);
      const scope = draftScope(actor);
      const draft = await tx.lms_governance_drafts.findFirst({
        where: { ...scope, family, id: draftId },
      });
      if (!draft) throw new NotFoundException();
      const prior = await tx.lms_governance_draft_returns.findFirst({
        where: { ...scope, intent_id: input.intentId },
      });
      if (prior) {
        if (prior.request !== request)
          unavailable('GOVERNANCE_INTENT_CONFLICT');
        return draftView(tx, draft);
      }
      if (draft.author_id === actor.personId)
        throw new ForbiddenException({ code: 'LMS.GOVERNANCE.OWN_DRAFT' });
      const view = await draftView(tx, draft);
      if (view.status !== 'waiting')
        unavailable('GOVERNANCE_BASE_VERSION_STALE');
      await tx.lms_governance_draft_returns.create({
        data: {
          ...scope,
          draft_id: draft.id,
          returned_by: actor.personId,
          reason: input.reason,
          intent_id: input.intentId,
          request,
          operation_id: `lms.governance.${family}.return`,
        },
      });
      await auditDraft(tx, actor, draft, 'return');
      return draftView(tx, draft);
    });
  }

  mine(actor: LifecycleActor, family: DraftFamily, before?: number) {
    return myDrafts(this.prisma, actor, family, before);
  }

  waiting(actor: LifecycleActor, family: DraftFamily) {
    return waitingDraft(this.prisma, actor, family);
  }
}
