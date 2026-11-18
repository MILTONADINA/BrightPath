import { createHash } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
} from './boarding-organization-scope.helper';
import {
  PHYSICAL_STATE,
  physicalStateOf,
  type PhysicalState,
} from './boarding-physical-state.helper';
import { intentConflict } from './boarding-placement-effect.helper';
import type { RecordOccupancyDto } from './dto/boarding-occupancy.dto';

/** The latest certain or uncertain observation for one learner. */
export interface ProjectedOccupancy {
  state: PhysicalState;
  location: string | null;
  observed_at: Date | null;
  observed_by: string | null;
}

interface ObservationRow {
  student_id: string;
  location: string;
  physical_state: string;
  observed_at: Date;
  observed_by: string;
  uncertain: boolean;
}

function observationState(row: ObservationRow) {
  if (row.physical_state === PHYSICAL_STATE.PRESENT)
    return { state: PHYSICAL_STATE.PRESENT } as const;
  if (row.physical_state === PHYSICAL_STATE.ABSENT)
    return { state: PHYSICAL_STATE.ABSENT } as const;
  return null;
}

/**
 * FR-003 / FR-013: a learner's physical state is the latest certain
 * observation. An uncertain observation that is not older than the latest
 * certain one holds the learner at NOT_RECORDED until a later certain
 * observation supersedes it. A placement or leave row never sets a state.
 */
export async function projectOccupancy(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
  scope: ActorOrganizationScope,
): Promise<Map<string, ProjectedOccupancy>> {
  const projected = new Map<string, ProjectedOccupancy>();
  if (studentIds.length === 0) return projected;
  const select = {
    student_id: true,
    location: true,
    physical_state: true,
    observed_at: true,
    observed_by: true,
    uncertain: true,
  } as const;
  const [certain, contested] = await Promise.all([
    prisma.boarding_occupancy_observations.findMany({
      where: {
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
        student_id: { in: studentIds },
        uncertain: false,
      },
      select,
      distinct: ['student_id'],
      orderBy: [
        { student_id: 'asc' },
        { observed_at: 'desc' },
        { created_at: 'desc' },
      ],
      // distinct student_id: at most one row per requested learner.
      take: studentIds.length,
    }),
    prisma.boarding_occupancy_observations.findMany({
      where: {
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
        student_id: { in: studentIds },
        uncertain: true,
      },
      select,
      distinct: ['student_id'],
      orderBy: [
        { student_id: 'asc' },
        { observed_at: 'desc' },
        { created_at: 'desc' },
      ],
      // distinct student_id: at most one row per requested learner.
      take: studentIds.length,
    }),
  ]);
  const latestCertain = new Map(certain.map((row) => [row.student_id, row]));
  for (const row of contested) {
    const clean = latestCertain.get(row.student_id);
    if (!clean || row.observed_at >= clean.observed_at) {
      projected.set(row.student_id, {
        state: physicalStateOf(null),
        location: null,
        observed_at: row.observed_at,
        observed_by: row.observed_by,
      });
      latestCertain.delete(row.student_id);
    }
  }
  for (const [studentId, row] of latestCertain) {
    projected.set(studentId, {
      state: physicalStateOf(observationState(row)),
      location: row.location,
      observed_at: row.observed_at,
      observed_by: row.observed_by,
    });
  }
  for (const studentId of studentIds) {
    if (!projected.has(studentId)) {
      projected.set(studentId, {
        state: physicalStateOf(null),
        location: null,
        observed_at: null,
        observed_by: null,
      });
    }
  }
  return projected;
}

function occupancyEffectDigest(actorId: string, dto: RecordOccupancyDto) {
  const canonical = JSON.stringify([
    actorId,
    dto.learner_id,
    dto.location,
    dto.physical_state,
    new Date(dto.observed_at).toISOString(),
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Records one observation under its intent. A replay with the same payload
 * returns the stored row; the same intent with another payload is a conflict.
 * Two observations that disagree at the same or an earlier instant (a
 * simultaneous or out-of-order move) are stored as uncertain and refused with
 * UNCERTAIN_STATE so a person reconciles them. Duplicate roll-forward (same
 * location and state) is accepted and never changes the projected count.
 */
export async function recordOccupancy(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  actorId: string,
  dto: RecordOccupancyDto,
) {
  const student = await prisma.students.findFirst({
    where: { id: dto.learner_id, ...boardingStudentWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Learner not found');

  const digest = occupancyEffectDigest(actorId, dto);
  const observedAt = new Date(dto.observed_at);
  const result = await prisma.$transaction(
    async (tx) => {
      const replay = await tx.boarding_occupancy_observations.findFirst({
        where: {
          tenant_id: tenantId,
          intent_id: dto.intent_id,
          ...boardingRecordOrganizationWhere(scope),
        },
      });
      if (replay) {
        if (replay.effect_digest !== digest) throw intentConflict();
        return { observation: replay, uncertain: replay.uncertain };
      }
      const latest = await tx.boarding_occupancy_observations.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
          student_id: student.id,
          uncertain: false,
        },
        orderBy: [{ observed_at: 'desc' }, { created_at: 'desc' }],
      });
      const contested =
        latest !== null &&
        observedAt <= latest.observed_at &&
        (latest.location !== dto.location ||
          latest.physical_state !== dto.physical_state);
      const observation = await tx.boarding_occupancy_observations.create({
        data: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
          student_id: student.id,
          location: dto.location,
          physical_state: dto.physical_state,
          observed_at: observedAt,
          observed_by: actorId,
          uncertain: contested,
          intent_id: dto.intent_id,
          effect_digest: digest,
        },
      });
      return { observation, uncertain: contested };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (result.uncertain) {
    throw new DomainException(
      ErrorCode.BOARDING_OCCUPANCY_UNCERTAIN_STATE,
      'The observation contradicts the latest observation and is listed for reconciliation',
      { observation_id: result.observation.id },
    );
  }
  return result.observation;
}
