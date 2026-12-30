import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluateIncidentEvidenceAccess,
  findForbiddenIncidentInference,
  incidentRecordExternalEffects,
  retentionExpiryFrom,
  type IncidentActorRole,
  type IncidentEvidenceAccessVerdict,
} from '../common/graph-security-operations-policy-helper';
import {
  auditSecurityOperation,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';

/**
 * Restricted incident evidence helpers (FR-004..FR-006). The incident row holds
 * only the allegation summary; descriptions, persons and witnesses live in the
 * append-only evidence versions, readable only by CURRENT incident actors and
 * re-authorized at every read.
 */

/** Placeholder kept in the legacy NOT NULL column; text lives in versions. */
export const RESTRICTED_DESCRIPTION_PLACEHOLDER = '[restricted evidence]';

export const INCIDENT_ACTOR_READ_CAP = 200;
export const INCIDENT_VERSION_READ_CAP = 100;

export type IncidentRow = {
  id: string;
  incident_type: string;
  severity: string;
  title: string;
  location: string;
  occurred_at: Date;
  status: string;
  retention_class: string | null;
  legal_hold: boolean;
  created_at: Date;
};

/** The non-evidence summary. No dangerousness, score or label exists. */
export function incidentSummary(row: IncidentRow) {
  return {
    id: row.id,
    incident_type: row.incident_type,
    severity: row.severity,
    title: row.title,
    location: row.location,
    occurred_at: row.occurred_at,
    status: row.status,
    retention_class: row.retention_class,
    legal_hold: row.legal_hold,
    external_reports: incidentRecordExternalEffects(),
  };
}

/** FR-004: refuse any payload that names a forbidden inference. */
export function assertNoIncidentInference(payload: object): void {
  const found = findForbiddenIncidentInference(
    payload as Record<string, unknown>,
  );
  if (found.length > 0) {
    throw new DomainException(
      ErrorCode.SECURITY_INCIDENT_INFERENCE_FORBIDDEN,
      'An incident records an allegation only; no risk inference is stored',
      { fields: found },
    );
  }
}

type RetentionRecordKind =
  'incident_evidence' | 'visitor_entry' | 'round_observation';

/**
 * The period that governs records already held: the latest version, ended or
 * not. Ending a policy stops new collection and never lifts an expiry (RP-1).
 */
function heldRetentionPolicy(
  prisma: Pick<PrismaService, 'security_retention_policies'>,
  actor: SecurityActor,
  recordKind: RetentionRecordKind,
  retentionClass?: string | null,
) {
  return prisma.security_retention_policies.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      record_kind: recordKind,
      ...(retentionClass ? { retention_class: retentionClass } : {}),
    },
    orderBy: { version: 'desc' },
  });
}

/** The policy new collection runs under: none once the latest is ended. */
export async function latestRetentionPolicy(
  prisma: Pick<
    PrismaService,
    'security_retention_policies' | 'security_retention_policy_ends'
  >,
  actor: SecurityActor,
  recordKind: RetentionRecordKind,
  retentionClass?: string | null,
) {
  const latest = await heldRetentionPolicy(
    prisma,
    actor,
    recordKind,
    retentionClass,
  );
  if (!latest) return null;
  const ended = await prisma.security_retention_policy_ends.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      policy_id: latest.id,
    },
    select: { id: true },
  });
  return ended ? null : latest;
}

export async function findIncidentInSchool(
  prisma: Pick<PrismaService, 'security_incidents'>,
  actor: SecurityActor,
  incidentId: string,
): Promise<IncidentRow> {
  const row = await prisma.security_incidents.findFirst({
    where: {
      id: incidentId,
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    },
  });
  if (!row) throw securityRecordNotFound();
  return row;
}

/**
 * FR-005 per-read gate. Facts are re-read on every call (no cached grant);
 * a denial is audited without payload and answered non-disclosingly.
 */
export async function authorizeEvidenceRead(
  prisma: PrismaService,
  actor: SecurityActor,
  incident: IncidentRow,
  now: Date,
): Promise<Extract<IncidentEvidenceAccessVerdict, { allowed: true }>> {
  const actors = await prisma.security_incident_actors.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      incident_id: incident.id,
      principal_id: actor.userId,
    },
    take: INCIDENT_ACTOR_READ_CAP,
  });
  const policy = incident.retention_class
    ? await heldRetentionPolicy(
        prisma,
        actor,
        'incident_evidence',
        incident.retention_class,
      )
    : null;
  const verdict = evaluateIncidentEvidenceAccess({
    principalId: actor.userId,
    principalInIncidentSchool: true,
    actors: actors.map((a) => ({
      principalId: a.principal_id,
      role: a.role as IncidentActorRole,
      effectiveFrom: a.effective_from,
      effectiveTo: a.effective_to,
    })),
    now,
    retentionExpiresAt: retentionExpiryFrom(incident.created_at, policy),
    legalHold: incident.legal_hold,
  });
  if (verdict.allowed) return verdict;
  await prisma.$transaction(async (tx) =>
    auditSecurityOperation(tx, actor, {
      action: 'security.incident.evidence_read_denied',
      resourceType: 'SecurityIncident',
      resourceId: incident.id,
      status: 'denied',
    }),
  );
  if (verdict.reason === 'not_actor') throw securityRecordNotFound();
  throw new DomainException(
    ErrorCode.SECURITY_INCIDENT_ACCESS_ENDED,
    'Evidence access has ended',
  );
}
