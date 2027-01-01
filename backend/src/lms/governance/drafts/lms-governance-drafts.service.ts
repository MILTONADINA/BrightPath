import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, lms_governance_drafts } from '@prisma/client';
import { writeAuditWithFact } from '../../../audit/integrity/audit-legacy-with-fact.helper';
import { NamedApproverService } from '../../../approver-grants/named-approver.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { canonical } from '../../access-grants/access-governance';
import {
  lockedWrite,
  assertDrafter,
} from '../../governed-records/lms-governed-records.store';
import { LmsGovernedAuthorityService } from '../../governed-records/lms-governed-authority';
import { governanceReservationPolicy } from '../../lms-reservation-policy';
import { LMS_APPROVER_FAMILIES } from '../../lms-approver-families';
import type { LifecycleActor } from '../../lms-lifecycle-scope.service';
import {
  unavailable,
  validateGovernanceValues,
} from '../lms-governance-validation.helper';
import {
  DRAFT_LANE,
  requireSecondFactor,
  type DRAFTABLE_FAMILIES,
} from './lms-governance-bindings';
import { storeDraftEntries } from './lms-governance-draft-entries.helper';
import type {
  LmsGovernanceDraftDto,
  LmsGovernanceReturnDto,
} from './lms-governance-draft.dto';
import {
  draftView,
  publishedVersion,
} from './lms-governance-draft-view.helper';

export type DraftFamily = (typeof DRAFTABLE_FAMILIES)[number];
const PAGE = 20;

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
      const scope = this.scope(actor);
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
      const effectiveTo = new Date(input.effectiveTo);
      if (!(effectiveTo > new Date())) unavailable('GOVERNANCE_VALUES_INVALID');
      // The DTO instance carries every declared field; keep the stated ones.
      const entries = input.entries.map((entry) =>
        Object.fromEntries(
          Object.entries(entry).filter(([, value]) => value !== undefined),
        ),
      );
      await validateGovernanceValues(
        {
          tenantId: actor.tenantId,
          schoolId: actor.schoolId,
          family,
          profileVersion: DRAFT_LANE.version,
          artifactRef: DRAFT_LANE.artifactRef,
          subjectId: actor.personId,
          effectiveFrom: new Date(),
          effectiveTo,
          provenance: DRAFT_LANE.artifactRef,
          state: input.state,
          values: (input.state === 'withdrawn' && !entries.length
            ? {}
            : { entries }) as Prisma.InputJsonObject,
        },
        { ...DRAFT_LANE, operationIds: new Set<string>() },
        governanceReservationPolicy,
      );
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
      await this.audit(tx, actor, row, 'draft');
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
      const scope = this.scope(actor);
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
      await this.audit(tx, actor, draft, 'return');
      return draftView(tx, draft);
    });
  }

  /** The author's own drafts, newest first, with why one was returned. */
  async mine(actor: LifecycleActor, family: DraftFamily, before?: number) {
    const rows = await this.prisma.lms_governance_drafts.findMany({
      where: {
        ...this.scope(actor),
        family,
        author_id: actor.personId,
        ...(before === undefined ? {} : { draft_no: { lt: before } }),
      },
      orderBy: { draft_no: 'desc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    const items = [];
    for (const row of page) items.push(await draftView(this.prisma, row));
    return {
      items,
      nextBefore: rows.length > PAGE ? page[PAGE - 1].draft_no : null,
      publishedVersion: await publishedVersion(this.prisma, actor, family),
    };
  }

  /** Only the newest draft, and only while it waits and is not one's own. */
  async waiting(actor: LifecycleActor, family: DraftFamily) {
    const newest = await this.prisma.lms_governance_drafts.findFirst({
      where: { ...this.scope(actor), family },
      orderBy: { draft_no: 'desc' },
    });
    const view = newest && (await draftView(this.prisma, newest));
    const own =
      newest &&
      (await this.prisma.lms_governance_drafts.findFirst({
        where: {
          ...this.scope(actor),
          family,
          base_version: newest.base_version,
          author_id: actor.personId,
        },
        select: { id: true },
      }));
    return {
      items: view && view.status === 'waiting' && !own ? [view] : [],
      nextBefore: null,
      publishedVersion: await publishedVersion(this.prisma, actor, family),
    };
  }

  private scope(actor: LifecycleActor) {
    return { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  }

  private async audit(
    tx: Prisma.TransactionClient,
    actor: LifecycleActor,
    draft: lms_governance_drafts,
    act: 'draft' | 'return',
  ) {
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: actor.tenantId,
        school_id: actor.schoolId,
        user_id: actor.personId,
        action: `lms.governance.${draft.family}.${act}`,
        resource_type: 'LmsGovernanceDraft',
        resource_id: draft.id,
        status: 'success',
      },
    });
  }
}
