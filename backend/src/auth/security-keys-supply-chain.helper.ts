/**
 * Feature 80 operator-path helpers: capability and step-up checks, row
 * mapping and the release-evidence summary. Services stay thin.
 */
import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  holdsSecurityKeysCapability,
  type SecurityKeysCapability,
} from '../common/capabilities/security-keys-supply-chain.capabilities';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import type {
  KeyPurpose,
  KeyState,
} from '../common/graph-security-keys-supply-chain-policy-helper';
import type { Surface } from '../common/deployment-artifact-identity.helper';
import type {
  SecurityKeysKeyVersionDto,
  SecurityKeysReleaseEvidenceDto,
  SecurityKeysRotationDto,
} from './dto/security-keys-supply-chain.dto';

/** Step-up proof younger than 5 minutes (API Requirements). */
export const KEY_STEP_UP_WINDOW_MS = 5 * 60 * 1000;
/** A rotation request older than 24 hours cannot be approved. */
export const ROTATION_REQUEST_TTL_MS = 24 * 60 * 60 * 1000;
/** Default and maximum page size (cross-spec convention 4). */
export const KEY_PAGE_DEFAULT = 25;
export const KEY_PAGE_MAX = 100;

export interface OperatorPrincipal {
  userId: string;
  tenantId: string;
  sessionId: string;
}

export function operatorPrincipal(
  req: AuthenticatedRequest,
): OperatorPrincipal {
  const userId = req.user?.sub;
  const tenantId = req.user?.tenant_id;
  const sessionId = req.user?.sessionId;
  if (!userId || !tenantId)
    throw new DomainException(
      ErrorCode.SECURITY_CAPABILITY_DENIED,
      'Not permitted',
    );
  return { userId, tenantId, sessionId: sessionId ?? '' };
}

/** Deny-by-default catalogue capability; the denial carries no identifier. */
export function requireCapability(
  principal: OperatorPrincipal,
  capability: SecurityKeysCapability,
): void {
  if (!holdsSecurityKeysCapability(principal.userId, capability))
    throw new DomainException(
      ErrorCode.SECURITY_CAPABILITY_DENIED,
      'Not permitted',
    );
}

export function requireFreshStepUp(
  authenticatedAt: Date | null,
  now: Date,
): void {
  if (!authenticatedAt)
    throw new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Step-up required',
    );
  const age = now.getTime() - authenticatedAt.getTime();
  if (age < 0 || age > KEY_STEP_UP_WINDOW_MS)
    throw new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Step-up required',
    );
}

export function requireIdempotencyKey(key: string | undefined): string {
  const trimmed = key?.trim();
  if (!trimmed || trimmed.length > 255)
    throw new BadRequestException('Idempotency-Key header is required');
  return trimmed;
}

export function pageLimit(limit: number | undefined): number {
  if (!limit) return KEY_PAGE_DEFAULT;
  return Math.min(Math.max(1, Math.trunc(limit)), KEY_PAGE_MAX);
}

export interface KeyVersionRow {
  id: string;
  purpose: string;
  key_id: string;
  state: string;
  fingerprint_prefix: string;
  created_at: Date;
  rotated_at: Date | null;
  retire_after: Date | null;
}

export function toKeyVersionDto(
  row: KeyVersionRow,
  now: Date,
): SecurityKeysKeyVersionDto {
  return {
    purpose: row.purpose as KeyPurpose,
    key_id: row.key_id,
    state: row.state as KeyState,
    fingerprint_prefix: row.fingerprint_prefix,
    created_at: row.created_at.toISOString(),
    rotated_at: row.rotated_at?.toISOString() ?? null,
    retire_after: row.retire_after?.toISOString() ?? null,
    key_version_age_days: Math.floor(
      (now.getTime() - row.created_at.getTime()) / 86_400_000,
    ),
  };
}

export interface RotationRow {
  id: string;
  purpose: string;
  requested_key_id: string;
  status: string;
  requested_at: Date;
  approved_at: Date | null;
}

export function toRotationDto(row: RotationRow): SecurityKeysRotationDto {
  return {
    id: row.id,
    purpose: row.purpose as KeyPurpose,
    requested_key_id: row.requested_key_id,
    status: row.status as SecurityKeysRotationDto['status'],
    requested_at: row.requested_at.toISOString(),
    approved_at: row.approved_at?.toISOString() ?? null,
  };
}

export interface EvidenceRow {
  artifact_digest: string;
  tree_hash: string;
  catalogue_digest: string;
  kind: string;
  result: string;
  population_count: number;
  captured_at: Date;
}

/** Kinds that must all be present and passing for a complete evidence set. */
export const REQUIRED_EVIDENCE_KINDS = [
  'SCAN',
  'PROVENANCE',
  'SBOM',
  'DEPLOYMENT',
] as const;

/**
 * Summarise the newest artifact's evidence. The verified digest is reported
 * only after a passing DEPLOYMENT (post-activation) verification; no evidence
 * is EVIDENCE_MISSING, never a pass.
 */
export function summariseEvidence(
  surface: Surface,
  rows: readonly EvidenceRow[],
): SecurityKeysReleaseEvidenceDto {
  if (rows.length === 0)
    throw new DomainException(
      ErrorCode.SECURITY_EVIDENCE_MISSING,
      'No evidence recorded for this artifact',
    );
  const newest = rows[0];
  const forArtifact = rows.filter(
    (r) => r.artifact_digest === newest.artifact_digest,
  );
  const latest = new Map<string, EvidenceRow>();
  for (const r of forArtifact) if (!latest.has(r.kind)) latest.set(r.kind, r);
  const complete = REQUIRED_EVIDENCE_KINDS.every(
    (k) =>
      latest.get(k)?.result === 'PASS' &&
      (latest.get(k)?.population_count ?? 0) > 0,
  );
  const deployed = latest.get('DEPLOYMENT');
  return {
    surface,
    verified_artifact_digest:
      deployed?.result === 'PASS' ? newest.artifact_digest : null,
    tree_hash: newest.tree_hash,
    catalogue_digest: newest.catalogue_digest,
    evidence: [...latest.values()].map((r) => ({
      kind: r.kind,
      result: r.result,
      population_count: r.population_count,
      captured_at: r.captured_at.toISOString(),
    })),
    complete,
  };
}
