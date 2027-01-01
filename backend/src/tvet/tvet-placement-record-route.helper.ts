/** Feature 92 FR-020: the three placement record acts of the controller. */
import type { PrismaService } from '../prisma/prisma.service';
import {
  listGovernedRequests,
  reviewGovernedRequest,
  submitPlacementRecordRequest,
} from './competency/tvet-governed-records-controller.helper';
import type { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import type { NamedProducerApprovers } from './competency/tvet-producer-governance.helper';
import type {
  TvetGovernedQueryDto,
  TvetPlacementRecordRequestDto,
  TvetPlacementRecordReviewDto,
} from './dto/tvet-governed-records.dto';
import {
  placementActor,
  type PlacementRecordRequest,
} from './tvet-placement-record-authority.helper';
import { placementDraftFacts } from './tvet-placement-record-choices.helper';
import { decisionGate, draftGate } from './tvet-placement-record-gate.helper';

export async function draftPlacementRecord(
  service: TvetGovernedProducersService,
  prisma: PrismaService,
  req: PlacementRecordRequest,
  dto: TvetPlacementRecordRequestDto,
) {
  const actor = await placementActor(prisma, req, dto.organization_id);
  const made = await submitPlacementRecordRequest(
    service,
    req,
    dto,
    draftGate(actor, dto.evidence_ref),
  );
  const facts = await placementDraftFacts(prisma, actor, [made.id]);
  return { ...made, ...facts.get(made.id) };
}

export async function listPlacementRecords(
  service: TvetGovernedProducersService,
  prisma: PrismaService,
  req: PlacementRecordRequest,
  query: TvetGovernedQueryDto,
) {
  const actor = await placementActor(prisma, req, query.organization_id);
  const approver = req.placementApprover === true;
  // A draft holder who is not the approver sees their own drafts only.
  const page = await listGovernedRequests(service, req, 'placement_records', {
    ...query,
    own: approver ? query.own : 'true',
  });
  const facts = await placementDraftFacts(
    prisma,
    actor,
    page.data.map((row) => row.id),
  );
  return {
    ...page,
    data: page.data.map((row) => ({ ...row, ...facts.get(row.id) })),
    may_review: approver,
  };
}

export async function reviewPlacementRecord(
  service: TvetGovernedProducersService,
  prisma: PrismaService,
  approvers: NamedProducerApprovers,
  req: PlacementRecordRequest,
  requestId: string,
  dto: TvetPlacementRecordReviewDto,
) {
  const actor = await placementActor(prisma, req, dto.organization_id);
  return reviewGovernedRequest(
    service,
    req,
    'placement_records',
    requestId,
    dto,
    decisionGate(actor, approvers),
    dto.reviewed_version,
  );
}
