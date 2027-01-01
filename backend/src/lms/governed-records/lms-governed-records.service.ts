import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { canonical, unavailable } from '../access-grants/access-governance';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from '../lms-discussion-contribution.port';
import { payloadsOf } from './lms-governed-content.helper';
import {
  assertAction,
  assertSubjects,
  normalize,
  project,
} from './lms-governed-projections.helper';
import {
  appendRecord,
  assertDrafter,
  chainHead,
  lockedWrite,
  replayedRecord,
} from './lms-governed-records.store';
import { governedView } from './lms-governed-records.view';
import {
  GOVERNED,
  LMS_GOVERNED_AUTHORITY,
  type GovernedActor,
  type GovernedDraftInput,
  type GovernedFamily,
  type GovernedPublishInput,
  type GovernedRow,
  type LmsGovernedAuthority,
} from './lms-governed-records.contract';

/**
 * One lifecycle for the three governed record kinds: a staff member drafts, a
 * different named person publishes, and every record is appended.
 */
@Injectable()
export class LmsGovernedRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_GOVERNED_AUTHORITY)
    private readonly authority: LmsGovernedAuthority,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly contributions: LmsDiscussionContributionPort,
  ) {}

  async draft(
    actor: GovernedActor,
    family: GovernedFamily,
    input: GovernedDraftInput,
  ) {
    const { chainId, payload } = normalize(family, input.payload);
    const request = canonical({ actor, family, input });
    return lockedWrite(this.prisma, actor, async (tx) => {
      await assertDrafter(this.authority, tx, actor, actor.personId);
      const replay = await replayedRecord(tx, actor, input.intentId, request);
      if (replay) return governedView(tx, actor, replay);
      const head = await chainHead(tx, actor, family, chainId);
      if ((head?.version_no ?? 0) !== input.baseVersion)
        unavailable('LMS.GOVERNED.BASE_VERSION_STALE');
      assertAction(family, input.action, head);
      await assertSubjects(tx, this.contributions, actor, payload, false);
      return appendRecord(
        tx,
        actor,
        family,
        {
          stage: 'draft',
          chain_id: chainId,
          version_no: input.baseVersion + 1,
          action: input.action,
          reason: input.reason,
          evidence_ref: input.evidenceRef,
          drafter_id: actor.personId,
          intent_id: input.intentId,
          request,
        },
        payload,
      );
    });
  }

  publish(
    actor: GovernedActor,
    family: GovernedFamily,
    draftId: string,
    input: GovernedPublishInput,
  ) {
    const request = canonical({ actor, family, draftId, input });
    return lockedWrite(this.prisma, actor, async (tx) => {
      await this.authority.requireNamedApprover(
        actor.schoolId,
        GOVERNED[family].approver,
        actor.personId,
        tx,
      );
      const replay = await replayedRecord(tx, actor, input.intentId, request);
      if (replay) return governedView(tx, actor, replay);
      const draft = await this.pending(tx, actor, family, draftId);
      await assertDrafter(this.authority, tx, actor, draft.drafter_id);
      const head = await chainHead(tx, actor, family, draft.chain_id);
      if ((head?.version_no ?? 0) !== draft.version_no - 1)
        unavailable('LMS.GOVERNED.BASE_VERSION_STALE');
      assertAction(family, draft.action, head);
      const [payload] = await payloadsOf(tx, actor, [draft]);
      await assertSubjects(tx, this.contributions, actor, payload, true);
      const now = new Date();
      const until = input.effectiveUntil ?? null;
      if (until && (family === 'discussion-holds' || !(until > now)))
        unavailable('LMS.GOVERNED.INVALID_WINDOW');
      const recordRef = await project(
        tx,
        family,
        actor,
        draft.action,
        payload,
        head,
        now,
      );
      return appendRecord(
        tx,
        actor,
        family,
        {
          stage: 'published',
          chain_id: draft.chain_id,
          version_no: draft.version_no,
          action: draft.action,
          reason: draft.reason,
          evidence_ref: draft.evidence_ref,
          drafter_id: draft.drafter_id,
          publisher_id: actor.personId,
          draft_id: draft.id,
          record_ref: recordRef,
          intent_id: input.intentId,
          request,
          effective_from: now,
          effective_until: until,
        },
        payload,
      );
    });
  }

  /** A draft of this school that someone else wrote. */
  private async pending(
    tx: Prisma.TransactionClient,
    actor: GovernedActor,
    family: GovernedFamily,
    draftId: string,
  ): Promise<GovernedRow> {
    const draft: GovernedRow | null = await tx.lms_governed_records.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family: GOVERNED[family].stored,
        stage: 'draft',
        id: draftId,
      },
    });
    if (!draft) throw new NotFoundException();
    const latest = await tx.lms_governed_records.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family: GOVERNED[family].stored,
        chain_id: draft.chain_id,
        version_no: draft.version_no,
        stage: 'draft',
      },
      orderBy: { created_at: 'desc' },
      select: { id: true },
    });
    if (latest?.id !== draft.id) unavailable('LMS.GOVERNED.BASE_VERSION_STALE');
    if (draft.drafter_id === actor.personId)
      throw new ForbiddenException({
        code: 'LMS.GOVERNED.SELF_APPROVAL_DENIED',
      });
    return draft;
  }
}
