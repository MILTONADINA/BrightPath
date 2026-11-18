import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { logPlacementDenial } from './tvet-placement-conflict.helper';

/** A version with this many disputes is far outside intended use; the newest are enough to see a hold. */
const MAX_DISPUTES_PER_VERSION = 100;

/** Placement states in which no new attestation is accepted (FR-009). */
export const PLACEMENT_ATTESTATION_STOPPED = ['suspended', 'terminated'];

/**
 * The state of the dispute hold on one exact entry version: `open` is an
 * unresolved dispute, `upheld` a resolved one that keeps the version
 * unattestable (it has to be corrected). Only a human resolution lifts a hold;
 * nothing here reads the clock.
 */
export async function entryDisputeHold(
  prisma: PrismaService,
  tenantId: string,
  logbookId: string,
  entryVersion: number,
) {
  const disputes = await prisma.placement_log_disputes.findMany({
    where: {
      tenant_id: tenantId,
      logbook_id: logbookId,
      entry_version: entryVersion,
    },
    include: { resolutions: true },
    orderBy: { created_at: 'desc' },
    take: MAX_DISPUTES_PER_VERSION,
  });
  const open = disputes.find((d) => d.resolutions.length === 0) ?? null;
  const upheld = disputes.some((d) =>
    d.resolutions.some((r) => r.outcome === 'upheld'),
  );
  return { open, upheld };
}

/**
 * FR-009 attestation stop conditions, shared by the learner and supervisor
 * routes: a corrected (superseded) entry, a suspended or terminated placement
 * and a disputed version are each refused with a typed code before any write.
 * The suspended-site refusal names the human recovery route; automation never
 * picks emergency or transfer.
 */
export async function assertEntryAttestable(
  prisma: PrismaService,
  args: {
    tenantId: string;
    logbookId: string;
    entryVersion: number;
    placementStatus: string;
    operation: string;
  },
): Promise<void> {
  const { tenantId, logbookId, entryVersion, operation } = args;
  const refuse = (
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) => {
    logPlacementDenial(operation, code);
    return new DomainException(code, message, details);
  };
  if (PLACEMENT_ATTESTATION_STOPPED.includes(args.placementStatus)) {
    throw refuse(
      ErrorCode.PLACEMENT_SITE_SUSPENDED,
      'The placement is suspended or terminated; new attestations are stopped',
      { recovery: 'emergency_or_transfer_by_human_authority' },
    );
  }
  const successors = await prisma.attachment_logbooks.count({
    where: { tenant_id: tenantId, supersedes_id: logbookId },
  });
  if (successors > 0) {
    throw refuse(
      ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
      'The entry was corrected; attest the superseding entry',
    );
  }
  const hold = await entryDisputeHold(
    prisma,
    tenantId,
    logbookId,
    entryVersion,
  );
  if (hold.open || hold.upheld) {
    throw refuse(
      ErrorCode.PLACEMENT_ENTRY_DISPUTED,
      'The entry version is disputed and awaits a human resolution',
    );
  }
}
