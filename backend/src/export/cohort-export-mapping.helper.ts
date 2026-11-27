import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  CohortExportPurpose,
  CohortExportState,
} from './api-cohort-export.helper';
import { officialDocumentStateFor } from './cohort-export-issuance.helper';
import { EXPORT_IRREVERSIBILITY_NOTICE_KEY } from './cohort-export-retrieval.helper';
import type { CohortExportJobDto } from './dto/api-cohort-export.dto';

/** Columns of export_jobs that a response may show (no storage ref, no filters). */
export const COHORT_EXPORT_JOB_SELECT = {
  id: true,
  purpose: true,
  catalogue_operation_id: true,
  state: true,
  failure_reason: true,
  completeness: true,
  cohort_row_count: true,
  truncation_evidence: true,
  as_of: true,
  expires_at: true,
  state_changed_at: true,
  official_document: true,
} as const;

export type CohortExportJobRow = Prisma.export_jobsGetPayload<{
  select: typeof COHORT_EXPORT_JOB_SELECT;
}>;

export function toCohortExportJobDto(
  row: CohortExportJobRow,
  now: Date,
): CohortExportJobDto {
  return {
    id: row.id,
    purpose: row.purpose as CohortExportPurpose,
    catalogue_operation_id: row.catalogue_operation_id,
    state: row.state as CohortExportState,
    failure_reason: row.failure_reason,
    completeness: (row.completeness as 'COMPLETE' | 'PARTIAL' | null) ?? null,
    cohort_row_count: row.cohort_row_count,
    truncation_evidence:
      (row.truncation_evidence as CohortExportJobDto['truncation_evidence']) ??
      null,
    as_of: row.as_of ? row.as_of.toISOString() : null,
    expires_at: row.expires_at ? row.expires_at.toISOString() : null,
    state_age_seconds: Math.max(
      0,
      Math.floor((now.getTime() - row.state_changed_at.getTime()) / 1000),
    ),
    document_state: row.official_document
      ? officialDocumentStateFor(row.state)
      : null,
    irreversibility_notice_key: EXPORT_IRREVERSIBILITY_NOTICE_KEY,
  };
}

/** Same body for absent, foreign, out-of-scope or denied: existence never leaks. */
export function exportNotFound(): DomainException {
  return new DomainException(ErrorCode.EXPORT_NOT_FOUND, 'Export not found');
}

export function intentReused(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent id is already bound to a different export request.',
  });
}

/** Canonical digest of a request body (keys sorted) for intent binding. */
export function requestDigest(body: Record<string, unknown>): string {
  const canonical = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(canonical);
    if (v && typeof v === 'object') {
      return Object.keys(v as object)
        .sort()
        .map((k) => [k, canonical((v as Record<string, unknown>)[k])]);
    }
    return v;
  };
  return createHash('sha256')
    .update(JSON.stringify(canonical(body)), 'utf8')
    .digest('hex');
}

/** Audit row written inside the same transaction as the state change. */
export function exportAuditRow(
  tenantId: string,
  organizationId: string,
  actorId: string,
  exportId: string,
  action: string,
  changes: Record<string, unknown>,
): Prisma.audit_logsUncheckedCreateInput {
  return {
    tenant_id: tenantId,
    school_id: organizationId,
    user_id: actorId,
    action,
    resource_type: 'export_job',
    resource_id: exportId,
    changes: changes as Prisma.InputJsonValue,
    status: 'success',
  };
}
