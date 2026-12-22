import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { requireUnrevokedRoundAssignment } from './security-round-assignment-lifecycle.helper';
import {
  isCaptureAhead,
  isLateSync,
  projectRoundObservation,
} from '../common/graph-security-operations-policy-helper';
import {
  afterSecurityCursor,
  assertSameIntent,
  auditSecurityOperation,
  decodeSecurityCursor,
  isUniqueViolation,
  securityIntentDigest,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  requireOwnRoundAssignment,
  ROUND_OBSERVATION_READ_CAP,
  roundNotAssigned,
  roundTimeAhead,
  roundView,
  type RoundObservationRow,
} from './security-round-observations.helper';
import type {
  SecurityOpsCursorQueryDto,
  SecurityOpsRoundObservationDto,
} from './dto/security-operations.dto';

/**
 * Assigned guard rounds with truthful completion (US-33.2; FR-010..FR-012).
 *
 * `security_round_observation.record` is the allowlisted typed operation: the
 * client `id` is the intent id, a duplicate reconciles to the one stored
 * observation, and a replay NEVER overwrites the stored row (so it cannot undo
 * a later correction or re-own the observation).
 */
@Injectable()
export class SecurityRoundObservationsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    actor: SecurityActor,
    roundId: string,
    dto: SecurityOpsRoundObservationDto,
    now = new Date(),
  ) {
    const capturedAt = new Date(dto.captured_at);
    if (isCaptureAhead(capturedAt, now)) throw roundTimeAhead(now);
    const digest = securityIntentDigest(
      'security_round_observation.record',
      actor,
      { roundId, ...dto },
    );
    const prior = await this.findObservation(actor, dto.id);
    if (prior) {
      await requireOwnRoundAssignment(this.prisma, actor, roundId);
      return this.reconcile(actor, prior, roundId, digest);
    }
    try {
      const row = await withNaturalKeyLock(
        this.prisma,
        'security-round-authority',
        [actor.tenantId, actor.schoolId, roundId],
        async (tx) => {
          const assignment = await requireOwnRoundAssignment(
            tx,
            actor,
            roundId,
          );
          const late = isLateSync(now, assignment.window_end);
          const created = await tx.security_round_observations.create({
            data: {
              id: dto.id,
              tenant_id: actor.tenantId,
              organization_id: actor.schoolId,
              round_id: roundId,
              assignment_id: assignment.id,
              officer_id: actor.userId,
              checkpoint: dto.checkpoint.trim(),
              status: dto.status ?? 'clear',
              captured_at: capturedAt,
              synced_at: now,
              location_present: dto.location_present,
              late,
              request_digest: digest,
            },
          });
          await auditSecurityOperation(tx, actor, {
            action: 'security.round.observation_recorded',
            resourceType: 'SecurityRoundObservation',
            resourceId: dto.id,
            changes: { late, location_present: dto.location_present },
          });
          return created;
        },
      );
      return {
        outcome: 'recorded' as const,
        observation: projectRoundObservation(row),
      };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.findObservation(actor, dto.id);
      if (!winner) throw securityRecordNotFound();
      await requireOwnRoundAssignment(this.prisma, actor, roundId);
      return this.reconcile(actor, winner, roundId, digest);
    }
  }

  async get(actor: SecurityActor, roundId: string) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    };
    const assignment = await this.prisma.security_round_assignments.findFirst({
      where: { ...scope, round_id: roundId, officer_id: actor.userId },
    });
    if (!assignment) throw securityRecordNotFound();
    await requireUnrevokedRoundAssignment(this.prisma, actor, assignment.id);
    const observations = await this.prisma.security_round_observations.findMany(
      {
        where: { ...scope, round_id: roundId, officer_id: actor.userId },
        orderBy: [{ captured_at: 'asc' }, { id: 'asc' }],
        take: ROUND_OBSERVATION_READ_CAP,
      },
    );
    return roundView(assignment, observations);
  }

  /** The caller's own assignments (preload authority = own window only). */
  async listOwnAssignments(
    actor: SecurityActor,
    query: SecurityOpsCursorQueryDto,
  ) {
    const limit = securityPageLimit(query.limit);
    const rows = await this.prisma.security_round_assignments.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        officer_id: actor.userId,
        revocation: { is: null },
        ...afterSecurityCursor(decodeSecurityCursor(query.cursor)),
      },
      select: {
        id: true,
        round_id: true,
        window_start: true,
        window_end: true,
        required_checkpoints: true,
        created_at: true,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    return securityPage(rows, limit);
  }

  /** A duplicate: the stored row wins; only its own officer may see it. */
  private reconcile(
    actor: SecurityActor,
    prior: RoundObservationRow,
    roundId: string,
    digest: string,
  ) {
    if (prior.officer_id !== actor.userId || prior.round_id !== roundId) {
      throw roundNotAssigned();
    }
    assertSameIntent(prior.request_digest, digest);
    return {
      outcome: 'duplicate_reconciled' as const,
      observation: projectRoundObservation(prior),
    };
  }

  private findObservation(actor: SecurityActor, id: string) {
    return this.prisma.security_round_observations.findFirst({
      where: { id, tenant_id: actor.tenantId, organization_id: actor.schoolId },
    }) as Promise<RoundObservationRow | null>;
  }
}
