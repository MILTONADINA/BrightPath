/**
 * Feature 49 FR-019: the one receipt reader. A receipt counts only when a
 * second person verified it and the school's records still say what was
 * verified. A journey receipt is the journey
 * record (FR-021).
 */
import type { Prisma } from '@prisma/client';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type {
  EvidenceFamily,
  EvidencePolicy,
  EvidenceReceiptReader,
  VerifiedEvidence,
} from '../governed-evidence/evidence-contract';
import {
  FIELD_OF,
  RECEIPT_AUDIENCE,
  dataDigest,
  governingDefinition,
  receiptMembers,
} from './receipt-data.helper';
import { journeyEvidence } from './journey-record-evidence.helper';

const DAY = 86_400_000;
/** PROVISIONAL: a snapshot is in force 90 days, its verification 365. */
export const SNAPSHOT_DAYS = 90;
const POLICY_DAYS = 365;

export class StoredEvidenceReceiptReader implements EvidenceReceiptReader {
  async loadVerified(
    tx: Prisma.TransactionClient,
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    receiptId: string,
  ): Promise<VerifiedEvidence | null> {
    if (family === 'JOURNEY') return journeyEvidence(tx, ctx, receiptId);
    const where = { ...leafWhere(ctx), id: receiptId, family };
    const row = await tx.alumni_evidence_receipts.findFirst({ where });
    const verified = await tx.alumni_evidence_receipt_verifications.findFirst({
      where: { ...leafWhere(ctx), receipt_id: receiptId },
    });
    if (!row || !verified) return null;
    const definition = await governingDefinition(tx, ctx, row.definition_id);
    if (!definition || definition.version !== row.definition_version) {
      return null;
    }
    const purpose = definition.purpose as string;
    const members = await receiptMembers(tx, ctx, family, purpose);
    if (!members || dataDigest(definition, members) !== row.data_digest) {
      return null;
    }
    const ref = `alumni_metric_definitions:${definition.id}:v${definition.version}`;
    const policy: EvidencePolicy = {
      versionRef: ref,
      sourceInventoryRef: definition.event_inventory_ref as string,
      purpose,
      audience: RECEIPT_AUDIENCE,
      legalBasisRef: definition.legal_basis_ref as string,
      retentionRef: definition.retention as string,
      correctionRef: definition.correction_route as string,
      methodologyRef: ref,
      publishedBy: verified.verified_by,
      authoredBy: definition.created_by,
      effectiveFrom: definition.created_at,
      effectiveUntil: new Date(
        verified.verified_at.getTime() + POLICY_DAYS * DAY,
      ),
      minCohort: definition.min_cohort as number,
    };
    const basis = {
      id: row.id,
      tenantId: ctx.tenantId,
      organizationId: ctx.organizationId,
      policy,
      snapshotAt: row.snapshot_at,
      expiresAt: new Date(row.snapshot_at.getTime() + SNAPSHOT_DAYS * DAY),
      sourceEvidenceRef: `alumni_evidence_receipts:${row.id}`,
      reason: row.reason_code,
      supersedesRef: row.supersedes_submission_id,
    };
    return family === 'METRIC_VALUES'
      ? {
          ...basis,
          family,
          metricId: definition.id,
          definitionVersion: definition.version,
          field: FIELD_OF[family],
          reducer: 'COUNT_MATCHES',
          denominatorRule: 'GRANTED_POPULATION',
          nonresponseEvidenceRef: `alumni_evidence_receipts:${row.id}`,
          cohortDigest: row.data_digest,
          members,
        }
      : { ...basis, family, level: 'COUNTRY', filterKey: 'ALL', members };
  }
}
