/** FR-004 / FR-006 export-snapshot facts: recipient verification, bounded counts, views. */
import { ErrorCode } from '../common/errors/error-codes';
import { EXPORT_ROW_CEILING } from '../common/graph-provider-data-exchange-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from './provider-data-exchange.helper';

export interface ExportDenial {
  code: ErrorCode;
  message: string;
}

type Scope = { tenant_id: string; organization_id: string };

export const SNAPSHOT_SELECT = {
  id: true,
  intent_id: true,
  dataset: true,
  purpose: true,
  recipient_id: true,
  columns: true,
  row_count: true,
  is_partial: true,
  partial_reason: true,
  expires_at: true,
  acknowledged_at: true,
  created_at: true,
} as const;

export interface SnapshotRow {
  id: string;
  intent_id: string;
  dataset: string;
  purpose: string;
  recipient_id: string;
  columns: string[];
  row_count: number;
  is_partial: boolean;
  partial_reason: string | null;
  expires_at: Date;
  acknowledged_at: Date;
  created_at: Date;
}

export function snapshotDigest(s: {
  dataset: string;
  purpose: string;
  recipient_id: string;
}): string {
  // Columns are derived server-side from the purpose, so the request identity
  // is dataset + purpose + recipient.
  return canonicalJson({
    dataset: s.dataset,
    purpose: s.purpose,
    recipient_id: s.recipient_id,
  });
}

export function toSnapshotView(r: SnapshotRow) {
  return {
    id: r.id,
    intent_id: r.intent_id,
    dataset: r.dataset,
    purpose: r.purpose,
    recipient_id: r.recipient_id,
    columns: r.columns,
    row_count: r.row_count,
    is_partial: r.is_partial,
    partial_reason: r.partial_reason,
    completeness_code: r.is_partial ? ErrorCode.EXPORT_PARTIAL : null,
    expires_at: r.expires_at.toISOString(),
    acknowledged_at: r.acknowledged_at.toISOString(),
    created_at: r.created_at.toISOString(),
  };
}

/**
 * The destination must be a same-tenant, same-school recipient that is
 * verified, unexpired and verified for THIS purpose (purpose B on a purpose-A
 * recipient is refused). Another tenant's or school's recipient is not found.
 * Returns null when the recipient may receive the snapshot.
 */
export async function checkRecipientForPurpose(
  prisma: PrismaService,
  scope: Scope,
  recipientId: string,
  purpose: string,
  now: Date,
): Promise<ExportDenial | null> {
  const recipient = await prisma.external_recipients.findFirst({
    where: { ...scope, id: recipientId },
    select: { verification_state: true, expires_at: true, purposes: true },
  });
  if (!recipient) {
    return {
      code: ErrorCode.EXCHANGE_RECIPIENT_NOT_FOUND,
      message: 'Recipient not found',
    };
  }
  const verified =
    recipient.verification_state === 'verified' &&
    recipient.expires_at !== null &&
    recipient.expires_at.getTime() > now.getTime() &&
    recipient.purposes.includes(purpose);
  return verified
    ? null
    : {
        code: ErrorCode.RECIPIENT_NOT_VERIFIED,
        message: 'The recipient is not verified for this purpose',
      };
}

/**
 * Counts the dataset inside tenant + school. Reaching the ceiling is reported
 * (totalAvailable > rowCount) so the snapshot declares itself partial instead
 * of silently truncating.
 */
export async function countExportRows(
  prisma: PrismaService,
  scope: Scope,
  dataset: 'students' | 'staff',
): Promise<{ rowCount: number; totalAvailable: number }> {
  const where = { ...scope, deleted_at: null };
  const total =
    dataset === 'students'
      ? await prisma.students.count({ where })
      : await prisma.staff.count({ where });
  return {
    rowCount: Math.min(total, EXPORT_ROW_CEILING),
    totalAvailable: total,
  };
}
