import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertSameIntent,
  auditSecurityOperation,
  isUniqueViolation,
  securityIntentDigest,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  assertNoIncidentInference,
  authorizeEvidenceRead,
  findIncidentInSchool,
} from './security-incident-evidence.helper';
import type { SecurityOpsIncidentEvidenceDto } from './dto/security-operations.dto';

/** FR-006 append path of SecurityIncidentEvidenceService: version N+1, never an erase. */
export async function appendIncidentEvidence(
  prisma: PrismaService,
  actor: SecurityActor,
  incidentId: string,
  dto: SecurityOpsIncidentEvidenceDto,
  now: Date,
) {
  assertNoIncidentInference(dto);
  const incident = await findIncidentInSchool(prisma, actor, incidentId);
  await authorizeEvidenceRead(prisma, actor, incident, now);
  const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  const digest = securityIntentDigest(
    'security.incident.evidence_append',
    actor,
    { incidentId, ...dto },
  );
  const replay = await prisma.security_incident_evidence_versions.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
    select: { incident_id: true, version: true, request_digest: true },
  });
  if (replay) {
    if (replay.incident_id !== incidentId) throw securityRecordNotFound();
    assertSameIntent(replay.request_digest, digest);
    return { incident_id: incidentId, version: replay.version };
  }
  const last = await prisma.security_incident_evidence_versions.findFirst({
    where: { ...scope, incident_id: incidentId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const version = (last?.version ?? 0) + 1;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.security_incident_evidence_versions.create({
        data: {
          ...scope,
          incident_id: incidentId,
          version,
          description: dto.description,
          persons_involved: dto.persons_involved ?? [],
          witnesses: dto.witnesses ?? [],
          typed_references: (dto.typed_references ?? []).map((r) => ({
            kind: r.kind,
            reference: r.reference,
          })),
          reason: dto.reason,
          recorded_by: actor.userId,
          intent_id: dto.intent_id,
          request_digest: digest,
          created_at: now,
        },
      });
      await auditSecurityOperation(tx, actor, {
        action: 'security.incident.evidence_appended',
        resourceType: 'SecurityIncidentEvidence',
        resourceId: incidentId,
        changes: { version },
      });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw new DomainException(
      ErrorCode.SYNC_CONFLICT,
      'Another version was appended first; retry with a new intent',
    );
  }
  return { incident_id: incidentId, version };
}
