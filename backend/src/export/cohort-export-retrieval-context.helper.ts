import type { export_retrievals, Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CohortExportPurpose,
  CohortExportState,
} from './api-cohort-export.helper';
import type {
  CohortExportActor,
  CohortExportGrantTable,
} from './cohort-export-ports';
import { currentlyHoldsCapability } from './cohort-export-generation.helper';
import { exportAuditRow } from './cohort-export-mapping.helper';
import {
  EXPORT_IRREVERSIBILITY_NOTICE,
  EXPORT_IRREVERSIBILITY_NOTICE_KEY,
  PROXY_CHUNK_BYTES,
  type GrantView,
  type RetrievalJobView,
  type RetrievalRecipientView,
} from './cohort-export-retrieval.helper';
import type { CohortExportRetrievalDto } from './dto/api-cohort-export.dto';
import { cohortScopeWhere } from './cohort-totals.helper';

/** Recipient rows read per retrieval decision (bounded by the request DTO cap of 10). */
const RECIPIENT_READ_LIMIT = 50;

export interface RetrievalContext {
  row: { id: string; organization_id: string } | null;
  job: RetrievalJobView | null;
  recipients: RetrievalRecipientView[];
  callerAuthorized: boolean;
  artifact: { object_ref: string; size_bytes: number } | null;
}

/**
 * BPB-API-COHORT-EXPORT FR-011/FR-014/FR-015: read the CURRENT facts a retrieval decision
 * needs. Every read carries tenant AND leaf predicates; the caller's authority is the
 * live role rows in the export's leaf, never the token's cached roles.
 */
export async function loadRetrievalContext(
  prisma: PrismaService,
  grants: CohortExportGrantTable,
  actor: CohortExportActor,
  exportId: string,
): Promise<RetrievalContext> {
  const row = await prisma.export_jobs.findFirst({
    where: {
      AND: [cohortScopeWhere(actor.tenantId, actor.scope), { id: exportId }],
    },
    select: {
      id: true,
      organization_id: true,
      purpose: true,
      state: true,
      artifact_digest: true,
      expires_at: true,
      official_document: true,
      issuer_key_id: true,
    },
  });
  if (!row) {
    return {
      row: null,
      job: null,
      recipients: [],
      callerAuthorized: false,
      artifact: null,
    };
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: row.organization_id,
  };
  const [recipients, callerAuthorized, artifact] = await Promise.all([
    prisma.export_recipients.findMany({
      where: { ...scope, export_id: row.id },
      select: { recipient_id: true, confirmed_at: true, revoked_at: true },
      take: RECIPIENT_READ_LIMIT,
    }),
    currentlyHoldsCapability(
      prisma,
      grants,
      actor.tenantId,
      actor.actorId,
      row.organization_id,
      row.purpose as CohortExportPurpose,
      'RETRIEVE',
    ),
    row.artifact_digest
      ? prisma.export_artifacts.findFirst({
          where: { ...scope, digest: row.artifact_digest },
          select: { object_ref: true, size_bytes: true },
        })
      : Promise.resolve(null),
  ]);
  return {
    row: { id: row.id, organization_id: row.organization_id },
    job: {
      state: row.state as CohortExportState,
      purpose: row.purpose as CohortExportPurpose,
      organization_id: row.organization_id,
      artifact_digest: row.artifact_digest,
      expires_at: row.expires_at,
      official_document: row.official_document,
      issuer_key_id: row.issuer_key_id,
      // Export jobs are created only by the server generator; uploads live elsewhere.
      origin: 'GENERATED',
    },
    recipients,
    callerAuthorized,
    artifact,
  };
}

export function toGrantView(r: export_retrievals): GrantView {
  return {
    export_id: r.export_id,
    requester_id: r.requester_id,
    purpose: r.purpose as CohortExportPurpose,
    artifact_digest: r.artifact_digest,
    expires_at: r.expires_at,
    revoked_at: r.revoked_at,
  };
}

export function retrievalAuditRow(
  actor: CohortExportActor,
  organizationId: string,
  exportId: string,
  purpose: CohortExportPurpose,
): Prisma.audit_logsUncheckedCreateInput {
  return exportAuditRow(
    actor.tenantId,
    organizationId,
    actor.actorId,
    exportId,
    'export.retrieval_granted',
    { purpose },
  );
}

export interface DisclosureAndGrantInput {
  actor: CohortExportActor;
  organizationId: string;
  exportId: string;
  retrievalId: string;
  /** An expired or revoked grant under the same intent releases its intent key. */
  supersededGrantId: string | null;
  purpose: CohortExportPurpose;
  intentId: string;
  requestDigest: string;
  artifactDigest: string;
  expiresAt: Date;
}

/**
 * FR-011: ONE transaction, receipt first, then the grant, then the audit row. If the
 * receipt insert fails the transaction rolls back and no grant exists.
 */
export async function commitDisclosureAndGrant(
  prisma: PrismaService,
  i: DisclosureAndGrantInput,
): Promise<void> {
  const scope = {
    tenant_id: i.actor.tenantId,
    organization_id: i.organizationId,
  };
  await prisma.$transaction(async (tx) => {
    if (i.supersededGrantId) {
      await tx.export_retrievals.updateMany({
        where: { ...scope, id: i.supersededGrantId },
        data: { intent_id: null },
      });
    }
    await tx.export_disclosure_receipts.create({
      data: {
        ...scope,
        export_id: i.exportId,
        retrieval_id: i.retrievalId,
        requester_id: i.actor.actorId,
        purpose: i.purpose,
        artifact_digest: i.artifactDigest,
      },
    });
    await tx.export_retrievals.create({
      data: {
        ...scope,
        id: i.retrievalId,
        export_id: i.exportId,
        requester_id: i.actor.actorId,
        purpose: i.purpose,
        intent_id: i.intentId,
        request_digest: i.requestDigest,
        grant_kind: 'PROXY',
        artifact_digest: i.artifactDigest,
        expires_at: i.expiresAt,
        cutoff_boundary: 'CHUNK',
      },
    });
    await tx.audit_logs.create({
      data: retrievalAuditRow(i.actor, i.organizationId, i.exportId, i.purpose),
    });
  });
}

export function toRetrievalDto(
  id: string,
  expiresAt: Date,
  digest: string,
): CohortExportRetrievalDto {
  return {
    retrieval_id: id,
    grant_kind: 'PROXY',
    expires_at: expiresAt.toISOString(),
    artifact_digest: digest,
    chunk_bytes: PROXY_CHUNK_BYTES,
    irreversibility_notice_key: EXPORT_IRREVERSIBILITY_NOTICE_KEY,
    irreversibility_notice: EXPORT_IRREVERSIBILITY_NOTICE,
  };
}
