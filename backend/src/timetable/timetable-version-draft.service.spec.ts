import { Test } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionDraftService } from './timetable-version-draft.service';
import type { TimetableVersionSlotDto } from './dto/timetable-version.dto';
import {
  ACTOR,
  DRAFT,
  DRAFT_ROW,
  INTENT,
  makePrisma,
  ORG,
  PERIOD,
  POLICY,
  SCOPE,
  TENANT,
} from './timetable-version.spec-helper';

const slot = (n: number): TimetableVersionSlotDto => ({
  class_section_id: `00000000-0000-4000-8000-00000000050${n % 10}`,
  subject_id: '00000000-0000-4000-8000-000000000601',
  local_day: 1,
  local_start: '08:00',
  local_end: '08:40',
  local_date_from: '2026-09-07',
  local_date_to: '2026-09-28',
  room_id: '00000000-0000-4000-8000-000000000701',
  staff_ids: ['00000000-0000-4000-8000-000000000801'],
});

async function build() {
  const prisma = makePrisma();
  prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    pointer_version: 3,
  });
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionDraftService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionDraftService) };
}

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      return (error.getResponse() as { code?: string }).code;
    }
    throw error;
  }
  return null;
};

describe('FR-009 / FR-015 a draft never alters or replaces the published version', () => {
  it('FR-009 creates a separate draft row bound to the school, period, timezone and current pointer', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    prisma.terms.findFirst.mockResolvedValue({ id: PERIOD });
    prisma.timetable_versions.create.mockResolvedValue(DRAFT_ROW);
    const view = await service.createDraft(ACTOR, TENANT, SCOPE, {
      intent_id: INTENT,
      name: 'Term 1',
      period_id: PERIOD,
    });
    expect(
      prisma.timetable_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      state: 'draft',
      school_timezone: 'Africa/Nairobi',
      base_version: 3,
      draft_intent_id: INTENT,
    });
    expect(view).toMatchObject({ id: DRAFT, state: 'draft', valid: false });
  });

  it('FR-009 an edit writes only draft or validated rows and the draft slots, never a published row', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      state: 'validated',
    });
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.timetable_version_slots.deleteMany.mockResolvedValue({ count: 0 });
    prisma.timetable_version_slots.createMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    await service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_revision: 1,
      mode: 'replace',
      slots: [slot(1)],
    });
    for (const [args] of prisma.timetable_versions.updateMany.mock.calls) {
      expect(args.where.state).toEqual({ in: ['draft', 'validated'] });
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where.organization_id).toBe(ORG);
    }
    const first = prisma.timetable_versions.updateMany.mock.calls[0][0];
    expect(first.data).toMatchObject({
      state: 'draft',
      revision: { increment: 1 },
    });
    expect(
      prisma.timetable_version_slots.deleteMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: DRAFT,
    });
    const rows =
      prisma.timetable_version_slots.createMany.mock.calls[0][0].data;
    expect(rows[0]).toMatchObject({
      slot_no: 1,
      version_id: DRAFT,
      organization_id: ORG,
    });
    expect(rows[0].cohort_ids).toContain(slot(1).class_section_id);
  });

  it('FR-015 an edited draft is never presented as valid until it is deliberately validated', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.timetable_version_slots.deleteMany.mockResolvedValue({ count: 0 });
    prisma.timetable_version_slots.createMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    const saved = await service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_revision: 1,
      mode: 'replace',
      slots: [slot(1)],
    });
    expect(saved).toMatchObject({ state: 'draft', valid: false, errors: [] });
    const validated = await service.validate(ACTOR, TENANT, SCOPE, DRAFT);
    expect(validated).toMatchObject({ state: 'validated', valid: true });
  });
});

describe('FR-008 / US-89.4 validation lists every collision and leaves the published projection unchanged', () => {
  it('FR-008 returns each error with its type and slot and keeps the draft unvalidated', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    const report = [
      { type: 'teacher_collision', slot_no: 1, other_slot_no: 2 },
      { type: 'room_collision', slot_no: 1, other_slot_no: 2 },
      { type: 'cross_school', kind: 'room', slot_no: 3 },
      { type: 'impossible_local_time', slot_no: 4 },
      { type: 'overlapping_terms' },
      { type: 'stale_base' },
    ];
    prisma.$queryRaw.mockResolvedValue([{ report }]);
    const view = await service.validate(ACTOR, TENANT, SCOPE, DRAFT);
    expect(view.valid).toBe(false);
    expect(view.state).toBe('draft');
    expect(view.errors).toEqual(report);
    expect(
      prisma.timetable_versions.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      state: 'draft',
      validated_at: null,
      validated_by: null,
    });
    // US-89.4: nothing the validation does can address a published row.
    expect(
      prisma.timetable_versions.updateMany.mock.calls[0][0].where.state,
    ).toEqual({
      in: ['draft', 'validated'],
    });
  });

  it('US-89.4 a concurrent edit during validation is a version conflict, not a silent overwrite', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 0 });
    expect(await code(service.validate(ACTOR, TENANT, SCOPE, DRAFT))).toBe(
      ErrorCode.TIMETABLE_VERSION_CONFLICT,
    );
  });

  it('US-89.4 a draft outside the caller school is not found', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(await code(service.get(ACTOR, TENANT, SCOPE, DRAFT))).toBe(
      ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
    );
    expect(
      prisma.timetable_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });
});

describe('FR-002 a stale edit is a reviewable version conflict', () => {
  it('FR-002 refuses an edit made against an old revision and retains the prior draft rows', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      revision: 4,
    });
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 0 });
    expect(
      await code(
        service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
          intent_id: INTENT,
          base_revision: 3,
          mode: 'replace',
          slots: [slot(1)],
        }),
      ),
    ).toBe(ErrorCode.TIMETABLE_VERSION_CONFLICT);
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
  });
});

describe('FR-019 slot bounds recorded as policy', () => {
  it('FR-019 refuses more slots in one request than the policy allows', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      max_slots_per_request: 2,
    });
    expect(
      await code(
        service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
          intent_id: INTENT,
          base_revision: 1,
          mode: 'replace',
          slots: [slot(1), slot(2), slot(3)],
        }),
      ),
    ).toBe(ErrorCode.TIMETABLE_SLOT_LIMIT);
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-019 refuses an append that would take the version past its slot ceiling', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      slot_count: 1999,
    });
    expect(
      await code(
        service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
          intent_id: INTENT,
          base_revision: 1,
          mode: 'append',
          slots: [slot(1), slot(2)],
        }),
      ),
    ).toBe(ErrorCode.TIMETABLE_SLOT_LIMIT);
  });

  it('FR-019 appends after the highest existing slot number within the ceiling', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      slot_count: 5,
    });
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.timetable_version_slots.aggregate.mockResolvedValue({
      _max: { slot_no: 5 },
    });
    prisma.timetable_version_slots.createMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    await service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_revision: 1,
      mode: 'append',
      slots: [slot(1)],
    });
    expect(
      prisma.timetable_version_slots.createMany.mock.calls[0][0].data[0]
        .slot_no,
    ).toBe(6);
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
  });
});

describe('FR-001 / LB-07 no policy has a default', () => {
  it('refuses to draft until the school has configured a timetable policy', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(null);
    expect(
      await code(
        service.createDraft(ACTOR, TENANT, SCOPE, {
          intent_id: INTENT,
          name: 'x',
          period_id: PERIOD,
        }),
      ),
    ).toBe(ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED);
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });

  it('FR-018 a draft intent reused for a different draft is an idempotency conflict', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      name: 'Other',
    });
    expect(
      await code(
        service.createDraft(ACTOR, TENANT, SCOPE, {
          intent_id: INTENT,
          name: 'Term 1',
          period_id: PERIOD,
        }),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    const replay = await (async () => {
      prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
      return service.createDraft(ACTOR, TENANT, SCOPE, {
        intent_id: INTENT,
        name: 'Term 1',
        period_id: PERIOD,
      });
    })();
    expect(replay.id).toBe(DRAFT);
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });

  it('refuses an unknown academic period with a wrong_period error', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    prisma.terms.findFirst.mockResolvedValue(null);
    expect(
      await code(
        service.createDraft(ACTOR, TENANT, SCOPE, {
          intent_id: INTENT,
          name: 'x',
          period_id: PERIOD,
        }),
      ),
    ).toBe(ErrorCode.TIMETABLE_VALIDATION_FAILED);
  });
});
