import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSameIntent,
  auditSecurityOperation,
  isUniqueViolation,
  principalInSchool,
  securityIntentDigest,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import { findIncidentInSchool } from './security-incident-evidence.helper';
import type { SecurityOpsIncidentActorDto } from './dto/security-operations.dto';

/**
 * Incident actor changes (FR-005), by a holder of `security.incident.review`
 * in the same leaf school. Adding an actor is the ONLY way evidence access is
 * granted; ending it closes the window and the very next read is denied. Rows
 * are never deleted: the effective window is the history.
 */
export interface SecurityIncidentActorView {
  id: string;
  incident_id: string;
  principal_id: string;
  role: string;
  effective_from: Date;
  effective_to: Date | null;
}

@Injectable()
export class SecurityIncidentActorsService {
  constructor(private readonly prisma: PrismaService) {}

  async change(
    actor: SecurityActor,
    incidentId: string,
    dto: SecurityOpsIncidentActorDto,
    now = new Date(),
  ): Promise<SecurityIncidentActorView> {
    await findIncidentInSchool(this.prisma, actor, incidentId);
    if (!(await principalInSchool(this.prisma, actor, dto.principal_id))) {
      throw securityRecordNotFound();
    }
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    };
    const digest = securityIntentDigest(
      'security.incident.actor_change',
      actor,
      { incidentId, ...dto },
    );
    const replay = await this.prisma.security_incident_actors.findFirst({
      where: {
        ...scope,
        OR: [{ intent_id: dto.intent_id }, { end_intent_id: dto.intent_id }],
      },
    });
    if (replay) {
      const replayDigest =
        replay.end_intent_id === dto.intent_id
          ? replay.end_request_digest
          : replay.request_digest;
      assertSameIntent(replayDigest ?? 'other-operation', digest);
      return this.project(replay);
    }
    const active = await this.prisma.security_incident_actors.findFirst({
      where: {
        ...scope,
        incident_id: incidentId,
        principal_id: dto.principal_id,
        role: dto.role,
        effective_to: null,
      },
    });
    if (dto.action === 'add') {
      if (active) return this.project(active);
      try {
        const row = await this.prisma.$transaction(async (tx) => {
          const created = await tx.security_incident_actors.create({
            data: {
              ...scope,
              incident_id: incidentId,
              principal_id: dto.principal_id,
              role: dto.role,
              effective_from: now,
              added_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await auditSecurityOperation(tx, actor, {
            action: 'security.incident.actor_added',
            resourceType: 'SecurityIncidentActor',
            resourceId: created.id,
            changes: { role: dto.role },
          });
          return created;
        });
        return this.project(row);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        return this.change(actor, incidentId, dto, now);
      }
    }
    if (!active) throw securityRecordNotFound();
    const ended = await this.prisma.$transaction(async (tx) => {
      const res = await tx.security_incident_actors.updateMany({
        where: { ...scope, id: active.id, effective_to: null },
        data: {
          effective_to: now,
          ended_by: actor.userId,
          end_intent_id: dto.intent_id,
          end_request_digest: digest,
        },
      });
      if (res.count === 1) {
        await auditSecurityOperation(tx, actor, {
          action: 'security.incident.actor_ended',
          resourceType: 'SecurityIncidentActor',
          resourceId: active.id,
          changes: { role: dto.role },
        });
      }
      return tx.security_incident_actors.findFirst({
        where: { ...scope, id: active.id },
      });
    });
    if (!ended) throw securityRecordNotFound();
    return this.project(ended);
  }

  private project(row: SecurityIncidentActorView): SecurityIncidentActorView {
    return {
      id: row.id,
      incident_id: row.incident_id,
      principal_id: row.principal_id,
      role: row.role,
      effective_from: row.effective_from,
      effective_to: row.effective_to,
    };
  }
}
