import { createHash } from 'crypto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingDormitoryWhere,
  boardingRecordOrganizationWhere,
} from './boarding-organization-scope.helper';
import { intentConflict } from './boarding-placement-effect.helper';
import type {
  OpenRollCallDto,
  SubmitRollCallDto,
} from './dto/boarding-roll-call.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function rollDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * BP-BOARDING-ROLL-CALL-001: opening a roll starts every placed learner UNMARKED.
 * One roll exists per dormitory and day, so a second open returns the first.
 */
export async function openRollCall(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  actorId: string,
  dto: OpenRollCallDto,
) {
  const dormitory = await prisma.dormitories.findFirst({
    where: { id: dto.dormitory_id, ...boardingDormitoryWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!dormitory) throw new NotFoundException('Dormitory not found');
  const rollDate = new Date(dto.roll_date);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.boarding_roll_calls.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dormitory.organization_id,
        dormitory_id: dormitory.id,
        roll_date: rollDate,
      },
    });
    const rollCall =
      existing ??
      (await tx.boarding_roll_calls.create({
        data: {
          tenant_id: tenantId,
          organization_id: dormitory.organization_id,
          dormitory_id: dormitory.id,
          roll_date: rollDate,
          version: 1,
          opened_by: actorId,
        },
      }));
    if (!existing) {
      // Every occupied bed must start UNMARKED: a partial read would silently
      // drop learners from the roll (INV-TRUTH-004), so walk the whole set.
      const placed = await readCompleteSet(
        'occupied beds of the dormitory',
        (take, cursorId) =>
          tx.bed_allocations.findMany({
            where: {
              status: 'occupied',
              dormitory_id: dormitory.id,
              ...boardingBedAllocationWhere(tenantId, scope),
            },
            select: { id: true, student_id: true },
            orderBy: { id: 'asc' },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          }),
        { pageSize: 500, ceiling: 20000 },
      );
      const unique = [...new Set(placed.map((row) => row.student_id))];
      await tx.boarding_roll_call_entries.createMany({
        data: unique.map((studentId) => ({
          tenant_id: tenantId,
          organization_id: dormitory.organization_id,
          roll_call_id: rollCall.id,
          student_id: studentId,
          status: 'UNMARKED',
        })),
      });
    }
    return {
      id: rollCall.id,
      dormitory_id: rollCall.dormitory_id,
      roll_date: rollDay(rollCall.roll_date),
      version: rollCall.version,
    };
  }, SERIALIZABLE);
}

function submissionDigest(
  actorId: string,
  rollCallId: string,
  dto: SubmitRollCallDto,
) {
  const entries = [...dto.entries]
    .sort((a, b) => a.learner_id.localeCompare(b.learner_id))
    .map((entry) => [entry.learner_id, entry.status]);
  const canonical = JSON.stringify([
    actorId,
    rollCallId,
    dto.base_version,
    entries,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Compare-and-set submission. A submission based on an older version than the
 * roll's current version is not merged: it is kept as STALE and refused with
 * STALE_ROSTER, so both versions remain. A replay under the same intent returns
 * the stored outcome; another payload under that intent is INTENT_CONFLICT.
 */
export async function submitRollCall(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  actorId: string,
  rollCallId: string,
  dto: SubmitRollCallDto,
) {
  const digest = submissionDigest(actorId, rollCallId, dto);
  const outcome = await prisma.$transaction(async (tx) => {
    const rollCall = await tx.boarding_roll_calls.findFirst({
      where: {
        id: rollCallId,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
    });
    if (!rollCall) throw new NotFoundException('Roll call not found');

    const replay = await tx.boarding_roll_call_submissions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: rollCall.organization_id,
        intent_id: dto.intent_id,
        roll_call_id: rollCall.id,
      },
    });
    if (replay) {
      if (replay.effect_digest !== digest) throw intentConflict();
      return {
        outcome: replay.outcome,
        version: replay.resulting_version ?? rollCall.version,
        submissionId: replay.id,
        base: replay.base_version,
      };
    }

    const learnerIds = [...new Set(dto.entries.map((e) => e.learner_id))];
    const onRoster = await tx.boarding_roll_call_entries.count({
      where: {
        roll_call_id: rollCall.id,
        tenant_id: tenantId,
        organization_id: rollCall.organization_id,
        student_id: { in: learnerIds },
      },
    });
    if (onRoster !== learnerIds.length) {
      throw new DomainException(
        ErrorCode.BOARDING_ROLL_CALL_LEARNER_NOT_ON_ROSTER,
        'A submitted learner is not on this roll call',
      );
    }

    const entries = dto.entries.map((e) => ({
      learner_id: e.learner_id,
      status: e.status,
    }));
    const stale = async (currentVersion: number) => {
      const row = await tx.boarding_roll_call_submissions.create({
        data: {
          tenant_id: tenantId,
          organization_id: rollCall.organization_id,
          roll_call_id: rollCall.id,
          base_version: dto.base_version,
          resulting_version: null,
          outcome: 'STALE',
          entries,
          submitted_by: actorId,
          intent_id: dto.intent_id,
          effect_digest: digest,
        },
      });
      return {
        outcome: 'STALE',
        version: currentVersion,
        submissionId: row.id,
        base: dto.base_version,
      };
    };
    if (dto.base_version !== rollCall.version) return stale(rollCall.version);

    const nextVersion = rollCall.version + 1;
    const cas = await tx.boarding_roll_calls.updateMany({
      where: {
        id: rollCall.id,
        tenant_id: tenantId,
        organization_id: rollCall.organization_id,
        version: rollCall.version,
      },
      data: { version: { increment: 1 } },
    });
    if (cas.count !== 1) return stale(rollCall.version);

    const now = new Date();
    for (const entry of dto.entries) {
      const marked = entry.status !== 'UNMARKED';
      await tx.boarding_roll_call_entries.updateMany({
        where: {
          roll_call_id: rollCall.id,
          tenant_id: tenantId,
          organization_id: rollCall.organization_id,
          student_id: entry.learner_id,
        },
        data: {
          status: entry.status,
          marked_by: marked ? actorId : null,
          marked_at: marked ? now : null,
        },
      });
    }
    const applied = await tx.boarding_roll_call_submissions.create({
      data: {
        tenant_id: tenantId,
        organization_id: rollCall.organization_id,
        roll_call_id: rollCall.id,
        base_version: dto.base_version,
        resulting_version: nextVersion,
        outcome: 'APPLIED',
        entries,
        submitted_by: actorId,
        intent_id: dto.intent_id,
        effect_digest: digest,
      },
    });
    return {
      outcome: 'APPLIED',
      version: nextVersion,
      submissionId: applied.id,
      base: dto.base_version,
    };
  }, SERIALIZABLE);

  if (outcome.outcome === 'STALE') {
    throw new DomainException(
      ErrorCode.BOARDING_ROLL_CALL_STALE_ROSTER,
      'The roll changed since this roster was opened; both versions are kept',
      {
        current_version: outcome.version,
        submitted_version: outcome.base,
        submission_id: outcome.submissionId,
      },
    );
  }
  return {
    id: rollCallId,
    version: outcome.version,
    submission_id: outcome.submissionId,
    outcome: outcome.outcome,
  };
}

/** The current roll, its entries (keyset-paged) and every stale submission kept. */
export async function getRollCall(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  rollCallId: string,
  query: { limit?: number; after?: string },
) {
  const limit = query.limit ?? 100;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer from 1 to 100');
  }
  if (query.after !== undefined && !UUID.test(query.after)) {
    throw new BadRequestException('after must be a learner id');
  }
  const rollCall = await prisma.boarding_roll_calls.findFirst({
    where: {
      id: rollCallId,
      tenant_id: tenantId,
      ...boardingRecordOrganizationWhere(scope),
    },
  });
  if (!rollCall) throw new NotFoundException('Roll call not found');

  const entries = await prisma.boarding_roll_call_entries.findMany({
    where: {
      roll_call_id: rollCall.id,
      tenant_id: tenantId,
      organization_id: rollCall.organization_id,
      ...(query.after ? { student_id: { gt: query.after } } : {}),
    },
    select: {
      student_id: true,
      status: true,
      marked_by: true,
      marked_at: true,
    },
    orderBy: [{ student_id: 'asc' }],
    take: limit + 1,
  });
  const hasMore = entries.length > limit;
  const page = hasMore ? entries.slice(0, limit) : entries;
  const conflicts = await prisma.boarding_roll_call_submissions.findMany({
    where: {
      roll_call_id: rollCall.id,
      tenant_id: tenantId,
      organization_id: rollCall.organization_id,
      outcome: 'STALE',
    },
    select: {
      id: true,
      base_version: true,
      submitted_by: true,
      submitted_at: true,
      entries: true,
    },
    orderBy: [{ submitted_at: 'desc' }, { id: 'desc' }],
    take: 100,
  });
  return {
    roll_call: {
      id: rollCall.id,
      dormitory_id: rollCall.dormitory_id,
      roll_date: rollDay(rollCall.roll_date),
      version: rollCall.version,
    },
    entries: page,
    next_after: hasMore ? page[page.length - 1].student_id : null,
    conflicting_submissions: conflicts,
  };
}
