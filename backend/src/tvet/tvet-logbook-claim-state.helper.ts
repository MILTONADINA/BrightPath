import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAttachmentOwnedBySelf,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';
import { entryDisputeHold } from './tvet-logbook-hold.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

export type LogbookClaimState =
  | 'claimed'
  | 'attested_by_learner'
  | 'attested_by_supervisor'
  | 'disputed'
  | 'superseded';

/**
 * Pure derivation of an entry's claim state from recorded facts. It takes no
 * time input: an employer outage, a missing supervisor or an elapsed review
 * period leaves a claim `claimed` and a dispute `disputed`; only a recorded
 * attestation, a human dispute resolution or a correction changes it.
 */
export function deriveClaimState(facts: {
  superseded: boolean;
  disputeHeld: boolean;
  learnerAttested: boolean;
  supervisorAttested: boolean;
}): LogbookClaimState {
  if (facts.superseded) return 'superseded';
  if (facts.disputeHeld) return 'disputed';
  if (facts.supervisorAttested) return 'attested_by_supervisor';
  if (facts.learnerAttested) return 'attested_by_learner';
  return 'claimed';
}

/** FR-009 read: the claim state of the entry's current version, tenant and school scoped. */
export async function logbookClaimState(
  prisma: PrismaService,
  args: { entryId: string; ctx: AttachmentOwnershipContext },
) {
  const { entryId, ctx } = args;
  const { tenantId } = ctx;
  const entry = await prisma.attachment_logbooks.findFirst({
    where: {
      id: entryId,
      tenant_id: tenantId,
      industry_attachments: ctx.organizationScope
        ? attachmentOrganizationWhere(ctx.organizationScope)
        : {},
    },
    select: { attachment_id: true, entry_version: true },
  });
  if (!entry) throw new NotFoundException('Logbook entry not found');
  await assertAttachmentOwnedBySelf(prisma, ctx, entry.attachment_id);

  const [successors, attestations, hold] = await Promise.all([
    prisma.attachment_logbooks.count({
      where: { tenant_id: tenantId, supersedes_id: entryId },
    }),
    prisma.placement_log_attestations.findMany({
      where: {
        tenant_id: tenantId,
        logbook_id: entryId,
        entry_version: entry.entry_version,
      },
      select: { kind: true },
      take: 100,
    }),
    entryDisputeHold(prisma, tenantId, entryId, entry.entry_version),
  ]);
  const learnerAttested = attestations.some((a) => a.kind === 'learner');
  const supervisorAttested = attestations.some((a) => a.kind === 'supervisor');
  return {
    entry_id: entryId,
    entry_version: entry.entry_version,
    claim_state: deriveClaimState({
      superseded: successors > 0,
      disputeHeld: hold.open !== null || hold.upheld,
      learnerAttested,
      supervisorAttested,
    }),
    learner_attested: learnerAttested,
    supervisor_attested: supervisorAttested,
    open_dispute_id: hold.open?.id ?? null,
    // True until a supervisor of record attests this exact version.
    supervisor_attestation_pending: !supervisorAttested,
  };
}
