import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  assertExamVenueSchedulable,
  localWallTimeToInstant,
} from './university-exam-venue-safety.helper';
import { PrismaService } from '../prisma/prisma.service';

describe('FR-009 venue safety evidence', () => {
  const TENANT = 'tenant-1';
  const VENUE = '00000000-0000-0000-0000-0000000000e1';
  const SESSION = {
    exam_venue_id: VENUE,
    exam_date: '2026-03-09',
    start_time: '09:00',
    end_time: '11:00',
  };
  const ALL_KINDS = [
    { evidence_kind: 'accessibility' },
    { evidence_kind: 'safety_inspection' },
    { evidence_kind: 'power' },
    { evidence_kind: 'equipment' },
  ];

  const prisma = {
    university_exam_venues: { findFirst: jest.fn() },
    tenants: { findFirst: jest.fn() },
    university_exam_venue_evidence: { findMany: jest.fn(), groupBy: jest.fn() },
  };
  const db = prisma as unknown as PrismaService;

  beforeEach(() => {
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      id: VENUE,
      capacity: 120,
      is_active: true,
    });
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.university_exam_venue_evidence.groupBy.mockResolvedValue(ALL_KINDS);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-009: converts school-local wall time to canonical instants across a DST change', () => {
    // New York: DST starts 2026-03-08 02:00 local, so 09:00 on 03-09 is EDT (UTC-4).
    expect(
      localWallTimeToInstant(
        '2026-03-09',
        '09:00',
        'America/New_York',
      ).toISOString(),
    ).toBe('2026-03-09T13:00:00.000Z');
    // Nairobi has no DST: 09:00 local is 06:00 UTC.
    expect(
      localWallTimeToInstant(
        '2026-03-09',
        '09:00:30',
        'Africa/Nairobi',
      ).toISOString(),
    ).toBe('2026-03-09T06:00:30.000Z');
  });

  it('FR-009: schedules a session when every required evidence kind covers its interval', async () => {
    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).resolves.toBeUndefined();
    expect(prisma.university_exam_venue_evidence.groupBy).toHaveBeenCalledWith({
      by: ['evidence_kind'],
      where: {
        tenant_id: TENANT,
        exam_venue_id: VENUE,
        withdrawn_at: null,
        valid_from: { lte: new Date('2026-03-09T06:00:00.000Z') },
        valid_until: { gte: new Date('2026-03-09T08:00:00.000Z') },
        evidence_kind: { in: ALL_KINDS.map((k) => k.evidence_kind) },
      },
      orderBy: { evidence_kind: 'asc' },
    });
  });

  it('FR-009 (INV-TRUTH-004): evidence coverage is a database aggregate, so a capped read full of other kinds cannot hide a required kind', async () => {
    // A capped read of 100 rows of other kinds would report every required
    // kind missing; the aggregate over the required kinds holds all four.
    prisma.university_exam_venue_evidence.findMany.mockResolvedValue(
      Array.from({ length: 100 }, (_, n) => ({ evidence_kind: `other_${n}` })),
    );
    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).resolves.toBeUndefined();
    // And a kind the aggregate lacks is named, whatever else exists.
    prisma.university_exam_venue_evidence.groupBy.mockResolvedValue(
      ALL_KINDS.filter((k) => k.evidence_kind !== 'power'),
    );
    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).rejects.toThrow('Exam venue lacks current evidence for: power');
  });

  it('FR-009: refuses a venue with capacity but no safety evidence (capacity is not evidence)', async () => {
    prisma.university_exam_venue_evidence.groupBy.mockResolvedValue([
      { evidence_kind: 'accessibility' },
    ]);

    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).rejects.toThrow('safety_inspection, power, equipment');
  });

  it('FR-009: refuses an inactive or zero-capacity venue before any evidence check', async () => {
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      id: VENUE,
      capacity: 0,
      is_active: true,
    });

    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.university_exam_venue_evidence.groupBy,
    ).not.toHaveBeenCalled();
  });

  it('FR-009: a venue in another tenant is not found', async () => {
    prisma.university_exam_venues.findFirst.mockResolvedValue(null);

    await expect(
      assertExamVenueSchedulable(db, TENANT, SESSION),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.university_exam_venues.findFirst).toHaveBeenCalledWith({
      where: { id: VENUE, tenant_id: TENANT },
      select: { id: true, capacity: true, is_active: true },
    });
  });

  it('FR-009: no venue on the slot needs no venue evidence', async () => {
    await expect(
      assertExamVenueSchedulable(db, TENANT, {
        ...SESSION,
        exam_venue_id: undefined,
      }),
    ).resolves.toBeUndefined();
    expect(prisma.university_exam_venues.findFirst).not.toHaveBeenCalled();
  });
});
