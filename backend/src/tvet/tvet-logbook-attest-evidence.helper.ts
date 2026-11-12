import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { LOGBOOK_EVIDENCE_PURPOSES } from './dto/logbook-evidence.dto';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

/**
 * The only scan state that lets an evidence item count (feature-92 FR-008).
 * A quarantined, rejected or unscanned item is a claim, never proof.
 */
export const CONCLUSIVE_EVIDENCE_SCAN_STATE = 'released';

export interface AttestationEvidenceArgs {
  tenantId: string;
  organizationId: string;
  organizationScope?: ActorOrganizationScope;
  placementId: string;
  logbookId: string;
  entryVersion: number;
  operation: string;
}

function refuse(
  operation: string,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): never {
  logPlacementDenial(operation, code);
  throw new DomainException(code, message, details);
}

/**
 * feature-92 FR-007 / FR-008 / US-92.4: an attestation requires the approved
 * minimum evidence. The minimum is the plan obligation recorded immutably at
 * start (placement_starts.min_evidence_items), never the latest published
 * obligations. A placement with no recorded start, or a start with no usable
 * minimum, is deny-by-default (PLACEMENT.PLAN.UNCONFIGURED). Only items bound
 * to this exact entry version, released from quarantine and carrying an
 * allowed purpose count; a quarantined or wrong-purpose item never does.
 * Below the minimum the attestation is refused with PLACEMENT.EVIDENCE.MISSING
 * and nothing is written. Tenant and school predicates are explicit because
 * Prisma connects as service_role and bypasses RLS.
 */
export async function assertAttestationMinimumEvidence(
  prisma: PrismaService,
  args: AttestationEvidenceArgs,
): Promise<{ required: number; counted: number }> {
  const { tenantId, operation } = args;
  const scope = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const start = await prisma.placement_starts.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: args.placementId,
      industry_attachments: scope,
    },
    select: { id: true, min_evidence_items: true },
  });
  const required = start?.min_evidence_items;
  if (
    !start ||
    typeof required !== 'number' ||
    !Number.isInteger(required) ||
    required < 0
  ) {
    refuse(
      operation,
      ErrorCode.PLACEMENT_PLAN_UNCONFIGURED,
      'The started plan records no minimum evidence; attestation is unavailable',
    );
  }

  const counted =
    required === 0
      ? 0
      : await prisma.placement_log_evidence.count({
          where: {
            tenant_id: tenantId,
            organization_id: args.organizationId,
            logbook_id: args.logbookId,
            entry_version: args.entryVersion,
            scan_state: CONCLUSIVE_EVIDENCE_SCAN_STATE,
            purpose: { in: [...LOGBOOK_EVIDENCE_PURPOSES] },
          },
        });
  if (counted < required) {
    refuse(
      operation,
      ErrorCode.PLACEMENT_EVIDENCE_MISSING,
      'The entry version has less conclusive evidence than the plan minimum',
      { required, counted },
    );
  }
  return { required, counted };
}
