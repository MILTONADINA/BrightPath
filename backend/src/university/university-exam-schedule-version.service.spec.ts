import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamScheduleVersionService } from './university-exam-schedule-version.service';
import { PublishScheduleVersionDto } from './dto/university-exam-schedule-version.dto';
import { universityTestContext } from './university-test-context.spec-helper';

// FR-007 revalidation has its own spec; this spec isolates the FR-012 transaction.
jest.mock('./university-exam-schedule-publish.helper', () => ({
  assertScheduleCurrent: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-1';
const USER = '33333333-3333-4333-8333-333333333333';
const INTENT = '22222222-2222-4222-8222-222222222222';
const SLOT_A = '11111111-1111-4111-8111-111111111111';
const SLOT_B = '11111111-1111-4111-8111-222222222222';
const STAFF_1 = '44444444-4444-4444-8444-444444444441';
const STAFF_2 = '44444444-4444-4444-8444-444444444442';

function slot(id: string, venue: string | null = null, from = 7, to = 9) {
  return {
    id,
    tenant_id: TENANT,
    exam_venue_id: venue,
    exam_date: new Date('2026-05-10T00:00:00Z'),
    start_time: new Date('1970-01-01T09:00:00Z'),
    end_time: new Date('1970-01-01T11:00:00Z'),
    school_timezone: 'Africa/Lusaka',
    calendar_id: 'exam-calendar',
    start_instant: new Date(Date.UTC(2026, 4, 10, from)),
    end_instant: new Date(Date.UTC(2026, 4, 10, to)),
    published_at: null,
    published_by: null,
    exam_mode: 'written',
  };
}

function dto(overrides: Record<string, unknown> = {}) {
  return plainToInstance(PublishScheduleVersionDto, {
    slot_ids: [SLOT_B, SLOT_A],
    intent_id: INTENT,
    ...overrides,
  });
}

describe('FR-012 atomic immutable schedule publication', () => {
  let service: UniversityExamScheduleVersionService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext(TENANT, USER);

  beforeEach(async () => {
    tx = {
      university_exam_timetable: {
        findMany: jest
          .fn()
          .mockResolvedValue([slot(SLOT_A), slot(SLOT_B, null, 12, 14)]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      university_exam_schedule_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'version-1' }),
      },
      university_exam_schedule_version_slots: { createMany: jest.fn() },
      university_exam_invigilators: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { staff_id: STAFF_1 },
            { staff_id: STAFF_1 },
            { staff_id: STAFF_2 },
          ]),
      },
      university_exam_publication_notifications: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      security_audit_log: { create: jest.fn().mockResolvedValue({}) },
      university_exam_mode_custody_profiles: {
        findFirst: jest.fn(({ where }: { where: { exam_mode: string } }) =>
          Promise.resolve(
            where.exam_mode === 'written' ? { id: 'profile-written' } : null,
          ),
        ),
      },
    };
    prisma = {
      university_exam_schedule_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      university_exam_publication_notifications: { createMany: jest.fn() },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamScheduleVersionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamScheduleVersionService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-012 publishes one immutable version with pending notifications and audit in one serializable transaction', async () => {
    const result = await service.publishVersion(context, dto());

    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
    expect(tx.university_exam_schedule_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        version_number: 1,
        intent_id: INTENT,
        slot_count: 2,
      }),
    });
    expect(
      tx.university_exam_schedule_version_slots.createMany,
    ).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          schedule_version_id: 'version-1',
          timetable_id: SLOT_A,
        }),
        expect.objectContaining({
          schedule_version_id: 'version-1',
          timetable_id: SLOT_B,
        }),
      ]),
    });
    const outbox =
      tx.university_exam_publication_notifications.createMany.mock.calls[0][0];
    expect(outbox.data).toHaveLength(2);
    expect(
      outbox.data.every((row: any) => row.dispatch_status === 'pending'),
    ).toBe(true);
    expect(tx.security_audit_log.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      id: 'version-1',
      schedule_version: 1,
      slot_count: 2,
      replayed: false,
    });
  });

  it('FR-012 a failure after the version write rolls back: no notification is written outside the transaction', async () => {
    tx.security_audit_log.create.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      'audit unavailable',
    );
    expect(tx.university_exam_schedule_versions.create).toHaveBeenCalledTimes(
      1,
    );
    expect(
      prisma.university_exam_publication_notifications.createMany,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_schedule_versions.findFirst,
    ).toHaveBeenCalledTimes(1);
  });

  it('FR-012 replaying the same intent and slot set returns the stored version and never republishes', async () => {
    prisma.university_exam_schedule_versions.findFirst.mockResolvedValueOnce({
      id: 'version-1',
      version_number: 1,
      slot_count: 2,
      slots: [{ timetable_id: SLOT_B }, { timetable_id: SLOT_A }],
    });

    const result = await service.publishVersion(context, dto());

    expect(result).toEqual({
      id: 'version-1',
      schedule_version: 1,
      slot_count: 2,
      replayed: true,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 the same intent with a different slot set is refused as a conflict', async () => {
    prisma.university_exam_schedule_versions.findFirst.mockResolvedValueOnce({
      id: 'version-1',
      version_number: 1,
      slot_count: 1,
      slots: [{ timetable_id: SLOT_A }],
    });

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-012 two members that overlap in one venue are refused before any write', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([
      slot(SLOT_A, 'venue-1', 7, 9),
      slot(SLOT_B, 'venue-1', 8, 10),
    ]);

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.university_exam_timetable.updateMany).not.toHaveBeenCalled();
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 a slot already published is refused and nothing is marked published', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([
      { ...slot(SLOT_A), published_at: new Date('2026-05-01T00:00:00Z') },
      slot(SLOT_B, null, 12, 14),
    ]);

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.university_exam_timetable.updateMany).not.toHaveBeenCalled();
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 a member colliding with a slot already published in the same venue is refused', async () => {
    tx.university_exam_timetable.findMany
      .mockResolvedValueOnce([
        slot(SLOT_A, 'venue-1', 7, 9),
        slot(SLOT_B, null, 12, 14),
      ])
      .mockResolvedValueOnce([{ id: 'published-elsewhere' }]);

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an unknown or foreign slot id is refused as not found', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([slot(SLOT_A)]);

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 the next version number follows the latest; prior versions are not rewritten', async () => {
    tx.university_exam_schedule_versions.findFirst.mockResolvedValueOnce({
      version_number: 3,
    });

    const result = await service.publishVersion(context, dto());

    expect(tx.university_exam_schedule_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version_number: 4 }),
    });
    expect(result.schedule_version).toBe(4);
    expect(tx.university_exam_schedule_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { version_number: 'desc' } }),
    );
  });

  it('FR-012 a recipient set at the 500-row cap is refused rather than silently truncated', async () => {
    tx.university_exam_invigilators.findMany.mockResolvedValueOnce(
      Array.from({ length: 500 }, (_, i) => ({
        staff_id: `44444444-4444-4444-8444-${String(i).padStart(12, '0')}`,
      })),
    );

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.university_exam_invigilators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500 }),
    );
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-012 a recipient set just under the cap is published in full', async () => {
    tx.university_exam_invigilators.findMany.mockResolvedValueOnce(
      Array.from({ length: 499 }, (_, i) => ({
        staff_id: `44444444-4444-4444-8444-${String(i).padStart(12, '0')}`,
      })),
    );

    await service.publishVersion(context, dto());

    expect(
      tx.university_exam_publication_notifications.createMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            recipient_staff_id: '44444444-4444-4444-8444-000000000498',
          }),
        ]),
      }),
    );
  });

  it('FR-022 venue race: two slots in one venue over an overlapping interval refuse the whole version', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([
      slot(SLOT_A, 'venue-1', 9, 11),
      slot(SLOT_B, 'venue-1', 10, 12),
    ]);

    await expect(service.publishVersion(context, dto())).rejects.toThrow(
      'Schedule version has a venue conflict between two slots; nothing published',
    );
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
    expect(tx.university_exam_timetable.updateMany).not.toHaveBeenCalled();
  });

  it('FR-022 venue race: back-to-back slots in one venue do not conflict under the half-open interval', async () => {
    tx.university_exam_timetable.findMany
      .mockResolvedValueOnce([
        slot(SLOT_A, 'venue-1', 9, 11),
        slot(SLOT_B, 'venue-1', 11, 12),
      ])
      .mockResolvedValueOnce([]);

    const result = await service.publishVersion(context, dto());

    expect(result.schedule_version).toBe(1);
    expect(tx.university_exam_schedule_versions.create).toHaveBeenCalled();
  });

  it('FR-012 a school-scoped caller cannot publish a tenant schedule version', async () => {
    const schoolScoped = universityTestContext(TENANT, USER, 'dean', 'org-1');

    await expect(service.publishVersion(schoolScoped, dto())).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-016 a practical slot is refused when only a written profile exists; nothing is published', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([
      { ...slot(SLOT_A), exam_mode: 'practical' },
      slot(SLOT_B, null, 12, 14),
    ]);

    await expect(service.publishVersion(context, dto())).rejects.toMatchObject({
      code: 'POLICY.MISSING',
    });
    expect(
      tx.university_exam_mode_custody_profiles.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ exam_mode: 'practical' }),
      }),
    );
    expect(tx.university_exam_timetable.updateMany).not.toHaveBeenCalled();
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-016 a written profile does not satisfy an oral slot even when the written mode is configured', async () => {
    tx.university_exam_timetable.findMany.mockResolvedValueOnce([
      { ...slot(SLOT_A), exam_mode: 'oral' },
    ]);

    await expect(
      service.publishVersion(context, dto({ slot_ids: [SLOT_A] })),
    ).rejects.toMatchObject({ code: 'POLICY.MISSING' });
    expect(tx.university_exam_schedule_versions.create).not.toHaveBeenCalled();
  });

  it.each(['digital', 'take_home'])(
    'FR-016 paper custody cannot prove a %s sitting: a written-only profile refuses the slot, nothing is published',
    async (examMode) => {
      tx.university_exam_mode_custody_profiles.findFirst.mockImplementation(
        ({ where }: { where: { exam_mode: string } }) =>
          Promise.resolve(where.exam_mode === 'written' ? { id: 'w-1' } : null),
      );
      tx.university_exam_timetable.findMany.mockResolvedValueOnce([
        { ...slot(SLOT_A), exam_mode: examMode },
      ]);

      await expect(
        service.publishVersion(context, dto({ slot_ids: [SLOT_A] })),
      ).rejects.toMatchObject({ code: 'POLICY.MISSING' });
      expect(
        tx.university_exam_schedule_versions.create,
      ).not.toHaveBeenCalled();
      expect(tx.university_exam_timetable.updateMany).not.toHaveBeenCalled();
    },
  );

  it('FR-012 validation refuses an empty set, a set above 100 slots, duplicate ids and a non-UUID intent', async () => {
    const empty = await validate(dto({ slot_ids: [] }));
    const tooMany = await validate(
      dto({
        slot_ids: Array.from(
          { length: 101 },
          (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`,
        ),
      }),
    );
    const duplicate = await validate(dto({ slot_ids: [SLOT_A, SLOT_A] }));
    const badIntent = await validate(dto({ intent_id: 'not-a-uuid' }));
    const valid = await validate(dto());

    expect(empty.length).toBeGreaterThan(0);
    expect(tooMany.length).toBeGreaterThan(0);
    expect(duplicate.length).toBeGreaterThan(0);
    expect(badIntent.length).toBeGreaterThan(0);
    expect(valid).toHaveLength(0);
  });
  it('FR-012 (INV-TRUTH-004) slot_count is every requested slot: the slot read is bounded by the request, not by a fixed cap', async () => {
    // Fewer ids than the DTO maximum, so a fixed take of 100 is visible.
    const ids = Array.from(
      { length: 37 },
      (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`,
    );
    // The double honours `take`, as the database does.
    tx.university_exam_timetable.findMany.mockImplementation(
      ({ where, take }: { where: { id: { in: string[] } }; take: number }) =>
        Promise.resolve(where.id.in.map((id) => slot(id)).slice(0, take)),
    );
    tx.university_exam_timetable.updateMany.mockImplementation(
      ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve({ count: where.id.in.length }),
    );
    const result = await service.publishVersion(
      context,
      dto({ slot_ids: ids }),
    );
    expect(tx.university_exam_timetable.findMany.mock.calls[0][0]).toEqual({
      where: { id: { in: ids }, tenant_id: TENANT },
      take: ids.length,
    });
    expect(result).toMatchObject({ slot_count: ids.length });
    expect(
      tx.university_exam_schedule_versions.create.mock.calls[0][0].data
        .slot_count,
    ).toBe(ids.length);
    expect(
      tx.university_exam_schedule_version_slots.createMany.mock.calls[0][0]
        .data,
    ).toHaveLength(ids.length);
  });
});
