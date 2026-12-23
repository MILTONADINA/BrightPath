import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  auditSecurityOperation,
  isUniqueViolation,
  securityIntentDigest,
  type SecurityActor,
} from './security-operations.helper';
import {
  assertNoIncidentInference,
  authorizeEvidenceRead,
  findIncidentInSchool,
  incidentSummary,
  INCIDENT_VERSION_READ_CAP,
  latestRetentionPolicy,
  RESTRICTED_DESCRIPTION_PLACEHOLDER,
} from './security-incident-evidence.helper';
import { appendIncidentEvidence } from './security-incident-evidence-append.helper';
import type { CreateIncidentDto } from './dto/security-ops.dto';
import type { SecurityOpsIncidentEvidenceDto } from './dto/security-operations.dto';

/**
 * Restricted incident record (US-33.3; FR-004, FR-005, FR-006).
 *
 * Recording stores an allegation: a summary row, evidence version 1 and the
 * reporter as the first actor, all in one transaction with the audit row. It
 * computes no dangerousness, score or label and makes no external call.
 */
@Injectable()
export class SecurityIncidentEvidenceService {
  constructor(private readonly prisma: PrismaService) {}

  async record(actor: SecurityActor, dto: CreateIncidentDto, now = new Date()) {
    assertNoIncidentInference(dto);
    const digest = securityIntentDigest('security_incident.record', actor, dto);
    const prior = await this.prisma.security_incidents.findFirst({
      where: {
        id: dto.id,
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
      },
    });
    if (prior) return incidentSummary(prior);
    const policy = await latestRetentionPolicy(
      this.prisma,
      actor,
      'incident_evidence',
    );
    if (!policy) {
      throw new DomainException(
        ErrorCode.SECURITY_RETENTION_UNCONFIGURED,
        'No lawful retention class is configured; no incident evidence is collected',
      );
    }
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    };
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const incident = await tx.security_incidents.create({
          data: {
            id: dto.id,
            ...scope,
            incident_type: dto.incident_type,
            severity: dto.severity,
            title: dto.title,
            description: RESTRICTED_DESCRIPTION_PLACEHOLDER,
            location: dto.location,
            occurred_at: dto.occurred_at ? new Date(dto.occurred_at) : now,
            reported_by: actor.userId,
            witnesses: [],
            persons_involved: [],
            status: 'open',
            retention_class: policy.retention_class,
            retention_policy_version: policy.version,
            legal_hold: false,
            created_at: now,
            updated_at: now,
          },
        });
        await tx.security_incident_evidence_versions.create({
          data: {
            ...scope,
            incident_id: dto.id,
            version: 1,
            description: dto.description,
            persons_involved: [],
            witnesses: [],
            typed_references: [],
            reason: 'initial report',
            recorded_by: actor.userId,
            intent_id: dto.id,
            request_digest: digest,
            created_at: now,
          },
        });
        await tx.security_incident_actors.create({
          data: {
            ...scope,
            incident_id: dto.id,
            principal_id: actor.userId,
            role: 'reporter',
            effective_from: now,
            added_by: actor.userId,
            intent_id: dto.id,
          },
        });
        await auditSecurityOperation(tx, actor, {
          action: 'security.incident.recorded',
          resourceType: 'SecurityIncident',
          resourceId: dto.id,
        });
        return incident;
      });
      return incidentSummary(row);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await findIncidentInSchool(this.prisma, actor, dto.id);
      return incidentSummary(winner);
    }
  }

  /** FR-005: evidence for a current actor only, re-authorized on this call. */
  async readEvidence(
    actor: SecurityActor,
    incidentId: string,
    now = new Date(),
  ) {
    const incident = await findIncidentInSchool(this.prisma, actor, incidentId);
    const verdict = await authorizeEvidenceRead(
      this.prisma,
      actor,
      incident,
      now,
    );
    const versions =
      await this.prisma.security_incident_evidence_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          incident_id: incidentId,
        },
        select: {
          version: true,
          description: true,
          persons_involved: true,
          witnesses: true,
          typed_references: true,
          reason: true,
          created_at: true,
        },
        orderBy: { version: 'asc' },
        take: INCIDENT_VERSION_READ_CAP,
      });
    await this.prisma.$transaction(async (tx) =>
      auditSecurityOperation(tx, actor, {
        action: 'security.incident.evidence_read',
        resourceType: 'SecurityIncidentEvidence',
        resourceId: incidentId,
        changes: { role: verdict.role },
      }),
    );
    return {
      incident: incidentSummary(incident),
      reader_role: verdict.role,
      current: versions[versions.length - 1] ?? null,
      versions,
    };
  }

  /** FR-006: a correction appends version N+1; the original is never erased. */
  async appendEvidence(
    actor: SecurityActor,
    incidentId: string,
    dto: SecurityOpsIncidentEvidenceDto,
    now = new Date(),
  ) {
    return appendIncidentEvidence(this.prisma, actor, incidentId, dto, now);
  }
}
