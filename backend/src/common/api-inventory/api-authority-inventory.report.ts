import { createHash } from 'node:crypto';
import { compareApiAuthorityReleaseDecision } from './api-authority-release-decision.helper';
import type {
  ApiAuthorityAdmissionEntry,
  ApiAuthorityDecisionFinding,
  ApiAuthorityReleaseDecisionVerifier,
  ApiAuthoritySignedReleaseDecision,
} from './api-authority-release-decision.helper';
import {
  buildApiAuthorityInventory,
  diffApiAuthorityInventory,
} from './api-authority-inventory.builder';
import type {
  ApiAuthorityInventoryEntry,
  ApiAuthorityInventoryEvidence,
  ApiAuthorityInventoryMismatch,
  ApiAuthorityOpenApiDocument,
} from './api-authority-inventory.types';

export const API_AUTHORITY_REPORT_MAX_PAGE_SIZE = 100;

export interface ApiAuthorityInventoryReportEntry extends ApiAuthorityInventoryEntry {
  /** Release-admission verdict; never a statement that the route works. */
  admission: ApiAuthorityAdmissionEntry['admission'];
}

export interface ApiAuthorityInventoryReport {
  report_version: 1;
  artifact_digest: string;
  entry_count: number;
  entries: ApiAuthorityInventoryReportEntry[];
  mismatches: ApiAuthorityInventoryMismatch[];
  decision_findings: ApiAuthorityDecisionFinding[];
  /** sha256 of the canonical JSON of every field above. */
  report_digest: string;
}

export interface ApiAuthorityInventoryReportInput {
  document: ApiAuthorityOpenApiDocument;
  evidence: ApiAuthorityInventoryEvidence;
  /** Route keys scanned from the controller graph; null skips the mismatch diff. */
  controllerRouteKeys: readonly string[] | null;
  decision: ApiAuthoritySignedReleaseDecision | null;
  verifier?: ApiAuthorityReleaseDecisionVerifier;
}

export const apiAuthoritySha256 = (text: string): string =>
  createHash('sha256').update(text).digest('hex');

export function buildApiAuthorityInventoryReport(
  input: ApiAuthorityInventoryReportInput,
): ApiAuthorityInventoryReport {
  const artifactDigest = input.evidence.artifact_digest;
  const inventory = buildApiAuthorityInventory(input.document, input.evidence);
  const { admissions, findings } = compareApiAuthorityReleaseDecision(
    inventory,
    artifactDigest,
    input.decision,
    input.verifier,
  );
  const entries = inventory.map((entry, index) => ({
    ...entry,
    admission: admissions[index].admission,
  }));
  const body = {
    report_version: 1 as const,
    artifact_digest: artifactDigest,
    entry_count: entries.length,
    entries,
    mismatches: input.controllerRouteKeys
      ? diffApiAuthorityInventory(inventory, input.controllerRouteKeys)
      : [],
    decision_findings: findings,
  };
  return { ...body, report_digest: apiAuthoritySha256(JSON.stringify(body)) };
}

export interface ApiAuthorityInventoryPage {
  page: number;
  page_size: number;
  total: number;
  report_digest: string;
  entries: ApiAuthorityInventoryReportEntry[];
}

/** Tool-output paging: at most 100 entries per page. */
export function pageApiAuthorityInventoryReport(
  report: ApiAuthorityInventoryReport,
  page: number,
  pageSize = API_AUTHORITY_REPORT_MAX_PAGE_SIZE,
): ApiAuthorityInventoryPage {
  const size = Math.min(
    Math.max(Math.trunc(pageSize) || 1, 1),
    API_AUTHORITY_REPORT_MAX_PAGE_SIZE,
  );
  const index = Math.max(Math.trunc(page) || 1, 1);
  return {
    page: index,
    page_size: size,
    total: report.entry_count,
    report_digest: report.report_digest,
    entries: report.entries.slice((index - 1) * size, index * size),
  };
}
