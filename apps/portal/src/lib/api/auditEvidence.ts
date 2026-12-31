/**
 * Feature 78 (BP-AUDIT-EXPORT-001) audit evidence client.
 *
 * Same-origin NestJS API only (backendApi); no Supabase. Mirrors
 * backend/src/audit/dto/security-audit.dto.ts and the snapshot, verification
 * and grant views the audit services return. Online-only: nothing here is
 * cached, persisted or queued, and the downloaded artifact is handed to the
 * browser once and its object URL revoked (FR-005, Security, Privacy & Offline).
 */
import { backendApi } from './backendApi';
import { assertCompleteAuditArtifact } from './auditEvidence-artifact';

export {
  classifyAuditEvidenceError,
  type AuditEvidenceError,
  type AuditEvidenceErrorKind,
} from './auditEvidence-errors';

export const AUDIT_EXPORT_PURPOSES = ['RETENTION', 'LEGAL_HOLD'] as const;
export type AuditExportPurpose = (typeof AUDIT_EXPORT_PURPOSES)[number];

export const AUDIT_GRANT_PURPOSES = [
  'INCIDENT_INVESTIGATION',
  'LEGAL_HOLD',
  'RIGHTS_REQUEST',
] as const;
export type AuditGrantPurpose = (typeof AUDIT_GRANT_PURPOSES)[number];

export const AUDIT_BREAK_CLASSES = [
  'MUTATION',
  'INSERTION',
  'DELETION',
  'REORDER',
  'TRUNCATION_TAIL',
  'TRUNCATION_HEAD',
  'ROLLBACK',
  'CHECKPOINT_INVALID',
  'MANIFEST_MISMATCH',
] as const;
export type AuditBreakClass = (typeof AUDIT_BREAK_CLASSES)[number];

/** SecurityAuditCreateExportDto. */
export interface AuditExportRequest {
  intent_id: string;
  purpose: AuditExportPurpose;
  purpose_reference: string;
  organization_id?: string;
  window_start: string;
  window_end: string;
  recipient: string;
  destination: string;
  irreversible_disclosure_acknowledged: true;
  /** Only a support principal under an exceptional grant supplies it. */
  tenant_id?: string;
}

export type AuditExportManifest = Record<string, unknown> & {
  fact_count?: number;
  declared_total?: number;
  completeness?: 'COMPLETE' | 'PARTIAL';
  digest?: string;
};

/** snapshotView() in backend/src/audit/audit-export.helper.ts. */
export interface AuditExportSnapshot {
  id: string;
  status: 'READY' | 'EXPIRED';
  purpose: string;
  scope_kind: string;
  organization_id: string | null;
  window_start: string;
  window_end: string;
  upper_sequence: number;
  declared_total: number;
  completeness: 'COMPLETE' | 'PARTIAL';
  policy_version: string;
  manifest_digest: string;
  manifest: AuditExportManifest | null;
  expires_at: string;
  created_at: string;
}

/** AuditVerification in the backend policy helper; a break is a 200, not an error. */
export type AuditVerification =
  | { status: 'VERIFIED'; fact_count: number; head_hash: string | null }
  | {
      status: 'BROKEN';
      break_class: AuditBreakClass;
      sequence: number | null;
      index: number | null;
    };

export type AuditVerifyRequest =
  | { manifest: Record<string, unknown>; tenant_id?: string }
  | { from_sequence?: number; through_sequence?: number; tenant_id?: string };

/** SecurityAuditRequestGrantDto. */
export interface AuditGrantRequest {
  intent_id: string;
  tenant_id: string;
  grantee_id: string;
  purpose: AuditGrantPurpose;
  purpose_reference: string;
  duration_minutes: number;
}

/** AuditAccessGrantService view(); carries no payload and no requester. */
export interface AuditAccessGrant {
  id: string;
  tenant_id: string;
  grantee_id: string;
  purpose: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  requested_at: string;
  approved_at: string | null;
  expires_at: string;
  revoked_at: string | null;
}

/** AuditSearchQueryDto (owned by the audit-core feature). */
export interface AuditSearchFilters {
  actor_id?: string;
  entity_type?: string;
  entity_id?: string;
  action?: string;
  created_from?: string;
  created_to?: string;
  school_id?: string;
  tenant_id?: string;
  after?: string;
  limit?: number;
}

export interface AuditSearchItem {
  id: string;
  tenant_id: string;
  school_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: string;
  created_at: string;
}

export interface AuditSearchPage {
  data: AuditSearchItem[];
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

/** Interactive pages never exceed 100 rows (FR-012). */
export const AUDIT_PAGE_SIZE_MAX = 100;

/** How long the transient object URL for a saved artifact survives. */
const DOWNLOAD_URL_LIFETIME_MS = 1_000;

export function newAuditIntentId(): string {
  return crypto.randomUUID();
}

const idempotent = (key: string) => ({ headers: { 'Idempotency-Key': key } });

function tenantParams(tenantId?: string) {
  return tenantId ? { params: { tenant_id: tenantId } } : {};
}

export async function searchAuditFacts(filters: AuditSearchFilters): Promise<AuditSearchPage> {
  const limit = Math.min(filters.limit ?? 50, AUDIT_PAGE_SIZE_MAX);
  const params: Record<string, string | number> = { limit };
  for (const [key, value] of Object.entries(filters)) {
    if (key !== 'limit' && typeof value === 'string' && value.trim() !== '') {
      params[key] = value.trim();
    }
  }
  const { data } = await backendApi.get<AuditSearchPage>('/audit-logs', { params });
  return data;
}

export async function createAuditExport(request: AuditExportRequest): Promise<AuditExportSnapshot> {
  const { data } = await backendApi.post<AuditExportSnapshot>(
    '/audit-logs/exports',
    request,
    idempotent(request.intent_id),
  );
  return data;
}

export async function getAuditExport(id: string, tenantId?: string): Promise<AuditExportSnapshot> {
  const { data } = await backendApi.get<AuditExportSnapshot>(
    `/audit-logs/exports/${encodeURIComponent(id)}`,
    tenantParams(tenantId),
  );
  return data;
}

/**
 * Retrieval revalidates requester, purpose, scope and artifact identity on the
 * server and commits the disclosure receipt before bytes flow. Only a complete
 * artifact is saved, once, through a transient object URL; nothing is cached.
 */
export async function requestAuditExportDownload(id: string, tenantId?: string): Promise<void> {
  const response = await backendApi.get<Blob>(
    `/audit-logs/exports/${encodeURIComponent(id)}/download`,
    { ...tenantParams(tenantId), responseType: 'blob' },
  );
  await assertCompleteAuditArtifact(response.data);
  const url = URL.createObjectURL(response.data);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `audit-evidence-${id}.ndjson`;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Revoking synchronously after click() can cancel the save in some
    // browsers; release the transient URL shortly after instead.
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
  }
}

export async function verifyAuditManifest(request: AuditVerifyRequest): Promise<AuditVerification> {
  const { data } = await backendApi.post<AuditVerification>('/audit-logs/verify', request);
  return data;
}

export async function requestAccessGrant(request: AuditGrantRequest): Promise<AuditAccessGrant> {
  const { data } = await backendApi.post<AuditAccessGrant>(
    '/audit-logs/access-grants',
    request,
    idempotent(request.intent_id),
  );
  return data;
}

export async function approveAccessGrant(
  grantId: string,
  tenantId: string,
  idempotencyKey: string,
): Promise<AuditAccessGrant> {
  const { data } = await backendApi.post<AuditAccessGrant>(
    `/audit-logs/access-grants/${encodeURIComponent(grantId)}/approve`,
    { tenant_id: tenantId },
    idempotent(idempotencyKey),
  );
  return data;
}

export async function revokeAccessGrant(
  grantId: string,
  tenantId: string,
  idempotencyKey: string,
): Promise<AuditAccessGrant> {
  const { data } = await backendApi.post<AuditAccessGrant>(
    `/audit-logs/access-grants/${encodeURIComponent(grantId)}/revoke`,
    { tenant_id: tenantId },
    idempotent(idempotencyKey),
  );
  return data;
}

/**
 * Accept a bare manifest, a `{ type: 'manifest', manifest }` line, or the
 * NDJSON artifact (only its first line is read). Returns null when the text
 * holds no manifest object.
 */
export function parseAuditManifestText(text: string): Record<string, unknown> | null {
  const firstLine = text.trimStart().split('\n', 1)[0] ?? '';
  const candidates = [text.trim(), firstLine.trim()];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) continue;
      const record = parsed as Record<string, unknown>;
      if (record.type === 'manifest' && typeof record.manifest === 'object' && record.manifest) {
        return record.manifest as Record<string, unknown>;
      }
      return record;
    } catch {
      // try the next candidate
    }
  }
  return null;
}
