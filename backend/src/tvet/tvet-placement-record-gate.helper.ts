/**
 * Feature 92 FR-020: what a placement draft or decision proves inside the
 * writing transaction, and what a stored answer proves before it is repeated.
 */
import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  ReplayedThrough,
  type ReplayView,
} from '../common/interceptors/idempotency.interceptor';
import { tvetProducerApprovers } from './competency/tvet-producer-approvers.binding';
import {
  producerConflict,
  type NamedProducerApprovers,
} from './competency/tvet-producer-governance.helper';
import type {
  ProducerGate,
  ProducerSubmission,
} from './competency/tvet-producer-submission.types';
import {
  lockDrafterGrants,
  placementActor,
  requireApprover,
  requireDrafter,
  type PlacementActor,
  type PlacementRecordRequest,
} from './tvet-placement-record-authority.helper';

type Tx = Prisma.TransactionClient;
type Placement = Extract<ProducerSubmission, { family: 'placement_records' }>;

const EVIDENCE = /^(log|plan):([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

/** The reference must be stored evidence of this attachment. */
async function requireStoredEvidence(
  tx: Tx,
  actor: PlacementActor,
  attachmentId: string,
  reference: string,
) {
  const [, kind, id] = EVIDENCE.exec(reference) ?? [];
  const found =
    kind === 'log'
      ? await tx.$queryRaw<unknown[]>(Prisma.sql`
          SELECT e.id FROM public.placement_log_evidence e
          JOIN public.attachment_logbooks l
            ON l.tenant_id=e.tenant_id AND l.id=e.logbook_id
          WHERE e.tenant_id=${actor.tenantId}::uuid AND e.id=${id}::uuid
            AND e.organization_id=${actor.schoolId}::uuid
            AND e.scan_state <> 'rejected'
            AND l.attachment_id=${attachmentId}::uuid`)
      : kind === 'plan'
        ? await tx.$queryRaw<unknown[]>(Prisma.sql`
          SELECT id FROM public.placement_evidence_records
          WHERE tenant_id=${actor.tenantId}::uuid AND id=${id}::uuid
            AND subject_kind='plan' AND subject_id=${attachmentId}::uuid`)
        : [];
  if (!found.length)
    throw new UnprocessableEntityException({
      code: 'PLACEMENT.RECORD.EVIDENCE_REQUIRED',
      message: 'Choose stored evidence of this attachment.',
    });
}

export function draftGate(
  actor: PlacementActor,
  reference: string,
): ProducerGate {
  return {
    authority: async (tx) => {
      await lockDrafterGrants(tx, actor);
      await requireDrafter(tx, actor);
    },
    effect: (tx, stored) =>
      requireStoredEvidence(
        tx,
        actor,
        (stored as Placement).input.attachmentId,
        reference,
      ),
  };
}

/** Only the newest draft is published, by the version that was reviewed. */
export function decisionGate(
  actor: PlacementActor,
  approvers: NamedProducerApprovers,
): ProducerGate {
  return {
    authority: (tx) => requireApprover(tx, approvers, actor, tx),
    effect: async (tx, stored, review) => {
      const { attachmentId, baseVersion } = (stored as Placement).input;
      const drafts = await tx.$queryRaw<
        Array<{ id: string; version: number; drafts: number }>
      >(Prisma.sql`
        SELECT id, (row_number() OVER (ORDER BY created_at, id))::int AS version,
          (count(*) OVER ())::int AS drafts
        FROM public.tvet_producer_submissions
        WHERE tenant_id=${actor.tenantId}::uuid AND organization_id=${actor.schoolId}::uuid
          AND family='placement_records' AND attachment_id=${attachmentId}::uuid`);
      const own = drafts.find((draft) => draft.id === review!.submissionId);
      const approving = review!.decision === 'approve';
      if (
        !own ||
        own.version !== review!.reviewedVersion ||
        (approving && own.version !== own.drafts)
      )
        producerConflict();
      if (approving) {
        const latest = await tx.tvet_placement_record_versions.aggregate({
          where: {
            tenant_id: actor.tenantId,
            organization_id: actor.schoolId,
            attachment_id: attachmentId,
          },
          _max: { version_no: true },
        });
        if ((latest._max.version_no ?? 0) !== baseVersion) producerConflict();
      }
      await requireStoredEvidence(tx, actor, attachmentId, review!.evidenceRef);
    },
  };
}

const answeredId = (cached: unknown) => {
  const body = cached as { data?: { id?: string }; id?: string } | null;
  return body?.data?.id ?? body?.id ?? '';
};

/** A stored answer passes the live read its route passed. */
function replayedBy(act: 'draft' | 'decision') {
  const view: ReplayView = async (prisma, _tenant, cached, context) => {
    if (!context) return producerConflict();
    const request = context.switchToHttp().getRequest<PlacementRecordRequest>();
    const body = request.body as { organization_id?: unknown };
    const actor = await placementActor(prisma, request, body.organization_id);
    await prisma.$transaction(async (tx) => {
      if (act === 'draft') await requireDrafter(tx, actor);
      else
        await requireApprover(
          tx,
          tvetProducerApprovers(new NamedApproverService(prisma, request)),
          actor,
          tx,
        );
      const where = {
        id: answeredId(cached),
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
      };
      const stored =
        act === 'draft'
          ? await tx.tvet_producer_submissions.findFirst({ where })
          : await tx.tvet_producer_reviews.findFirst({ where });
      if (!stored) producerConflict();
    });
    return cached;
  };
  return ReplayedThrough(view);
}

export const DraftReplay = () => replayedBy('draft');
export const DecisionReplay = () => replayedBy('decision');
