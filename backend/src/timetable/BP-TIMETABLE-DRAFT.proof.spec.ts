import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { TimetableVersionSlotDto } from './dto/timetable-version.dto';
import { TimetableVersionDraftService } from './timetable-version-draft.service';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionUtilizationService } from './timetable-version-utilization.service';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  DRAFT_ROW,
  INTENT,
  makePrisma,
  ORG,
  PERIOD,
  POLICY,
  POLICY_ID,
  PUBLISHED_ROW,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

const slot: TimetableVersionSlotDto = {
  class_section_id: '00000000-0000-4000-8000-000000000d01',
  subject_id: '00000000-0000-4000-8000-000000000d02',
  local_day: 2,
  local_start: '09:00',
  local_end: '09:40',
  local_date_from: '2026-09-07',
  local_date_to: '2026-09-28',
  room_id: '00000000-0000-4000-8000-000000000d03',
  staff_ids: ['00000000-0000-4000-8000-000000000d04'],
};

async function build() {
  const prisma = makePrisma();
  prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    pointer_version: 5,
    version_id: VERSION,
  });
  prisma.terms.findFirst.mockResolvedValue({
    id: PERIOD,
    start_date: new Date('2026-09-01T00:00:00Z'),
    end_date: new Date('2026-12-15T00:00:00Z'),
  });
  prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionDraftService,
      TimetableVersionPublishService,
      TimetableVersionWithdrawService,
      TimetableVersionUtilizationService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    prisma,
    draft: module.get(TimetableVersionDraftService),
    publish: module.get(TimetableVersionPublishService),
    withdraw: module.get(TimetableVersionWithdrawService),
    utilization: module.get(TimetableVersionUtilizationService),
  };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const b = error.getResponse() as { code?: string; details?: unknown };
    return { status: error.getStatus(), code: b.code, details: b.details };
  }
  return null;
}

describe('BP-BLUEPRINT-0516-001 FR-007 utilization states scope, interval, source versions and completeness', () => {
  const query = { period_id: PERIOD, from: '2026-09-07', to: '2026-09-30' };

  it('BP-BLUEPRINT-0516-001 FR-007 a report whose published source predates the policy is not labelled complete and says which source is stale', async () => {
    const { prisma, utilization } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      id: 'policy-newer',
    });
    prisma.$queryRaw.mockResolvedValue([]);
    const report = await utilization.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness.complete).toBe(false);
    expect(report.completeness.reasons).toContain('stale_policy_source');
    expect(report.source_versions).toMatchObject({
      published_policy_version_id: POLICY_ID,
      current_policy_version_id: 'policy-newer',
    });
  });

  it('BP-BLUEPRINT-0516-001 FR-007 a complete report carries the scope, interval with timezone and every source version', async () => {
    const { prisma, utilization } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
    prisma.$queryRaw.mockResolvedValue([
      { resource_kind: 'staff', resources: 2, reserved_minutes: 300 },
    ]);
    const report = await utilization.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness).toEqual({ complete: true, reasons: [] });
    expect(report.scope).toEqual({ organization_id: ORG, period_id: PERIOD });
    expect(report.interval).toEqual({
      from: '2026-09-07',
      to: '2026-09-30',
      timezone: 'Africa/Nairobi',
    });
    expect(report.source_versions).toMatchObject({
      published_version_id: VERSION,
      pointer_version: 5,
    });
    expect(report.totals).toEqual([
      { resource_kind: 'staff', resources: 2, reserved_minutes: 300 },
    ]);
  });

  it('BP-BLUEPRINT-0516-001 FR-007 with no published version nothing is counted and the report is incomplete', async () => {
    const { prisma, utilization } = await build();
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: null,
      pointer_version: 1,
    });
    const report = await utilization.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness).toEqual({
      complete: false,
      reasons: ['no_published_version'],
    });
    expect(report.totals).toEqual([]);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-DRAFT-001 FR-008 validation reports every collision without changing the published projection', () => {
  it('BP-TIMETABLE-DRAFT-001 FR-008 teacher, class, subject, room, resource and timezone collisions are all returned and the draft is not marked valid', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    const report = [
      { type: 'teacher_collision', slot_no: 1, other_slot_no: 2 },
      { type: 'class_collision', slot_no: 1, other_slot_no: 3 },
      { type: 'subject_collision', slot_no: 2, other_slot_no: 3 },
      { type: 'room_collision', slot_no: 1, other_slot_no: 4 },
      { type: 'resource_collision', slot_no: 2, other_slot_no: 4 },
      { type: 'timezone_mismatch', slot_no: 5 },
    ];
    prisma.$queryRaw.mockResolvedValue([{ report }]);
    const view = await draft.validate(ACTOR, TENANT, SCOPE, DRAFT);
    expect(view.errors.map((e) => e.type)).toEqual(report.map((e) => e.type));
    expect(view).toMatchObject({ valid: false, state: 'draft' });
  });

  it('BP-TIMETABLE-DRAFT-001 FR-008 a validation that finds nothing only writes to the draft row of this tenant and school, never the pointer or a published version', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    const view = await draft.validate(ACTOR, TENANT, SCOPE, DRAFT);
    expect(view).toMatchObject({ valid: true, state: 'validated' });
    expect(prisma.timetable_versions.updateMany).toHaveBeenCalledTimes(1);
    expect(
      prisma.timetable_versions.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: DRAFT,
      tenant_id: TENANT,
      organization_id: ORG,
      state: { in: ['draft', 'validated'] },
    });
    for (const [sql] of prisma.$queryRaw.mock.calls) {
      expect((sql as string[]).join('?')).not.toContain(
        'timetable_version_publish',
      );
    }
  });

  it('BP-TIMETABLE-DRAFT-001 FR-008 a draft bound to an unknown academic period is refused as a visible wrong_period error', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    prisma.terms.findFirst.mockResolvedValue(null);
    const result = await refusal(
      draft.createDraft(ACTOR, TENANT, SCOPE, {
        intent_id: INTENT,
        name: 'Term 2',
        period_id: PERIOD,
      }),
    );
    expect(result).toEqual({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: [{ type: 'wrong_period' }] },
    });
    expect(prisma.terms.findFirst.mock.calls[0][0].where).toMatchObject({
      id: PERIOD,
      tenant_id: TENANT,
    });
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-DRAFT-001 FR-009 a draft never overwrites the published version', () => {
  it('BP-TIMETABLE-DRAFT-001 FR-009 a new draft records the pointer it was based on and never updates the pointer or a published row', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    prisma.timetable_versions.create.mockResolvedValue(DRAFT_ROW);
    await draft.createDraft(ACTOR, TENANT, SCOPE, {
      intent_id: INTENT,
      name: 'Term 1',
      period_id: PERIOD,
    });
    const data = prisma.timetable_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ state: 'draft', base_version: 5 });
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-DRAFT-001 FR-009 editing a draft replaces only that draft version slots and leaves the draft needing validation', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      state: 'validated',
    });
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.timetable_version_slots.deleteMany.mockResolvedValue({ count: 3 });
    prisma.timetable_version_slots.createMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    const view = await draft.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_revision: 1,
      mode: 'replace',
      slots: [slot],
    });
    expect(view).toMatchObject({ state: 'draft', valid: false });
    expect(
      prisma.timetable_version_slots.deleteMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: DRAFT,
    });
  });

  it('BP-TIMETABLE-DRAFT-001 FR-009 an edit against an older revision is a visible version conflict and writes no slots', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 0 });
    const result = await refusal(
      draft.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: INTENT,
        base_revision: 0,
        mode: 'replace',
        slots: [slot],
      }),
    );
    expect(result).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_VERSION_CONFLICT,
    });
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-DRAFT-001 FR-010 draft, publish, view and withdraw are independent operations', () => {
  it('BP-TIMETABLE-DRAFT-001 FR-010 withdrawing a publication reports the draft retained and never edits or deletes the draft', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'fact-7' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      id: 'fact-7',
      version_id: VERSION,
      effective_at: new Date('2026-11-21T09:00:00Z'),
      notice_message: null,
      reason: 'Venue closed',
    });
    prisma.timetable_versions.findFirst
      .mockResolvedValueOnce({ state: 'published', source_draft_id: DRAFT })
      .mockResolvedValueOnce({ id: DRAFT });
    const view = await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
      intent_id: INTENT,
      base_version: 1,
      effective_at: '2026-11-21T09:00:00Z',
      reason: 'Venue closed',
    });
    expect(view.draft_retained).toBe(true);
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-DRAFT-001 FR-010 drafting and validating call no publish or withdraw database function', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    await draft.validate(ACTOR, TENANT, SCOPE, DRAFT);
    const sql = prisma.$queryRaw.mock.calls
      .map(([s]) => (s as string[]).join('?'))
      .join('\n');
    expect(sql).not.toMatch(/timetable_version_(publish|withdraw)/);
  });
});

describe('BP-TIMETABLE-DRAFT-001 US-89.4 draft collisions and stale bases stay visible', () => {
  it('BP-TIMETABLE-DRAFT-001 US-89.4: collisions are reported without marking the draft valid, a stale edit is a visible conflict and the published projection is never written', async () => {
    const { prisma, draft } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(DRAFT_ROW);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.$queryRaw.mockResolvedValue([
      {
        report: [
          { type: 'teacher_collision', slot_no: 1 },
          { type: 'stale_base', slot_no: 2 },
        ],
      },
    ]);
    const view = await draft.validate(ACTOR, TENANT, SCOPE, DRAFT);
    expect(view.errors.map((e) => e.type)).toEqual([
      'teacher_collision',
      'stale_base',
    ]);
    expect(view.valid).toBe(false);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 0 });
    expect(
      await refusal(
        draft.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, {
          intent_id: INTENT,
          base_revision: 0,
          mode: 'replace',
          slots: [slot],
        }),
      ),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_VERSION_CONFLICT,
    });
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
    expect(prisma.timetable_publication_pointer.updateMany).toBeUndefined();
    for (const [sql] of prisma.$queryRaw.mock.calls) {
      expect((sql as string[]).join('?')).not.toMatch(
        /timetable_version_(publish|withdraw)/,
      );
    }
  });
});
