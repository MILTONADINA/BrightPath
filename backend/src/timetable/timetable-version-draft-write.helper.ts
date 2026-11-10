import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import type {
  TimetableVersionCreateDraftDto,
  TimetableVersionSaveEntriesDto,
} from './dto/timetable-version.dto';
import {
  DRAFT_SELECT,
  slotCreateData,
  toDraftView,
} from './timetable-version-draft.helper';
import { timetableIntentConflict } from './timetable-version-errors.helper';
import type { TimetablePolicyRow } from './timetable-version-policy.helper';

/** The draft this intent created, or null; the same request replays, another conflicts. */
export async function draftByIntent(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  dto: TimetableVersionCreateDraftDto,
) {
  const row = await prisma.timetable_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      draft_intent_id: dto.intent_id,
    },
    select: DRAFT_SELECT,
  });
  if (!row) return null;
  if (row.name !== dto.name || row.period_id !== dto.period_id) {
    throw timetableIntentConflict();
  }
  return toDraftView(row);
}

/** Insert the draft; a lost race on the intent returns the winner. */
export async function createDraftRow(
  prisma: PrismaService,
  input: {
    actorId: string;
    tenantId: string;
    org: string;
    policyId: string;
    timezone: string;
    baseVersion: number;
    dto: TimetableVersionCreateDraftDto;
  },
) {
  try {
    const row = await prisma.timetable_versions.create({
      data: {
        tenant_id: input.tenantId,
        organization_id: input.org,
        period_id: input.dto.period_id,
        state: 'draft',
        name: input.dto.name,
        school_timezone: input.timezone,
        policy_version_id: input.policyId,
        base_version: input.baseVersion,
        draft_intent_id: input.dto.intent_id,
        created_by: input.actorId,
      },
      select: DRAFT_SELECT,
    });
    return toDraftView(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await draftByIntent(
      prisma,
      input.tenantId,
      input.org,
      input.dto,
    );
    if (winner) return winner;
    throw error;
  }
}

/** Slot ceilings recorded in the policy (FR-019). */
export function assertSlotLimits(
  policy: TimetablePolicyRow,
  currentCount: number,
  dto: TimetableVersionSaveEntriesDto,
): number {
  const total =
    dto.mode === 'replace' ? dto.slots.length : currentCount + dto.slots.length;
  if (
    dto.slots.length > policy.max_slots_per_request ||
    total > policy.max_slots_per_version
  ) {
    throw new DomainException(
      ErrorCode.TIMETABLE_SLOT_LIMIT,
      'The request exceeds the slot limits recorded in the scheduling policy',
      {
        max_slots_per_request: policy.max_slots_per_request,
        max_slots_per_version: policy.max_slots_per_version,
      },
    );
  }
  return total;
}

/**
 * Replace or append slots in one transaction. The compare-and-set on `revision` makes
 * a concurrent edit lose with a version conflict; any edit returns the draft to `draft`
 * (it must be validated again) and rebinds it to the current policy and pointer.
 */
export async function writeDraftSlots(
  prisma: PrismaService,
  input: {
    tenantId: string;
    org: string;
    draftId: string;
    policyId: string;
    baseVersion: number;
    timezone: string;
    total: number;
    dto: TimetableVersionSaveEntriesDto;
  },
): Promise<void> {
  const { tenantId, org, draftId, dto } = input;
  await prisma.$transaction(async (tx) => {
    const moved = await tx.timetable_versions.updateMany({
      where: {
        id: draftId,
        tenant_id: tenantId,
        organization_id: org,
        revision: dto.base_revision,
        state: { in: ['draft', 'validated'] },
      },
      data: {
        state: 'draft',
        revision: { increment: 1 },
        slot_count: input.total,
        policy_version_id: input.policyId,
        base_version: input.baseVersion,
        school_timezone: input.timezone,
        validation_report: Prisma.JsonNull,
        validated_at: null,
        validated_by: null,
        updated_at: new Date(),
      },
    });
    if (moved.count !== 1) {
      throw new DomainException(
        ErrorCode.TIMETABLE_VERSION_CONFLICT,
        'The draft changed since you loaded it; reload and review',
      );
    }
    const scope = {
      tenant_id: tenantId,
      organization_id: org,
      version_id: draftId,
    };
    let first = 1;
    if (dto.mode === 'replace') {
      await tx.timetable_version_slots.deleteMany({ where: scope });
    } else {
      const last = await tx.timetable_version_slots.aggregate({
        where: scope,
        _max: { slot_no: true },
      });
      first = (last._max.slot_no ?? 0) + 1;
    }
    await tx.timetable_version_slots.createMany({
      data: dto.slots.map((slot, i) =>
        slotCreateData(tenantId, org, draftId, first + i, slot),
      ),
    });
  });
}
