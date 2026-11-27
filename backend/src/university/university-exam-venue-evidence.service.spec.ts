import { BadRequestException, ConflictException } from '@nestjs/common';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-009 venue evidence recording and withdrawal', () => {
  const TENANT = 'tenant-1';
  const VENUE = '00000000-0000-0000-0000-0000000000e1';
  const INTENT = '00000000-0000-0000-0000-0000000000f1';
  const context = universityTestContext(TENANT, 'officer-1');
  const body = {
    evidence_kind: 'safety_inspection' as const,
    evidence_ref: ' INS-2026-07 ',
    valid_from: '2026-03-01T00:00:00.000Z',
    valid_until: '2026-06-01T00:00:00.000Z',
    intent_id: INTENT,
  };

  const prisma = {
    university_exam_venues: { findFirst: jest.fn() },
    university_exam_venue_evidence: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  let service: UniversityExamVenueEvidenceService;

  beforeEach(() => {
    service = new UniversityExamVenueEvidenceService(
      prisma as unknown as PrismaService,
    );
    prisma.university_exam_venues.findFirst.mockResolvedValue({ id: VENUE });
    prisma.university_exam_venue_evidence.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-009: records evidence against a tenant venue with its validity window and actor', async () => {
    prisma.university_exam_venue_evidence.create.mockResolvedValue({
      id: 'e1',
    });

    await expect(service.recordEvidence(context, VENUE, body)).resolves.toEqual(
      { id: 'e1' },
    );
    expect(prisma.university_exam_venue_evidence.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        exam_venue_id: VENUE,
        evidence_kind: 'safety_inspection',
        evidence_ref: 'INS-2026-07',
        valid_from: new Date('2026-03-01T00:00:00.000Z'),
        valid_until: new Date('2026-06-01T00:00:00.000Z'),
        recorded_by: 'officer-1',
        intent_id: INTENT,
      }),
    });
  });

  it('FR-009: refuses an inverted or empty evidence window before any write', async () => {
    await expect(
      service.recordEvidence(context, VENUE, {
        ...body,
        valid_until: '2026-03-01T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.university_exam_venue_evidence.create).not.toHaveBeenCalled();
  });

  it('FR-009: a replayed intent returns the original evidence without a second record', async () => {
    prisma.university_exam_venue_evidence.findFirst.mockResolvedValue({
      id: 'e1',
      exam_venue_id: VENUE,
      evidence_kind: 'safety_inspection',
      evidence_ref: 'INS-2026-07',
    });

    await expect(service.recordEvidence(context, VENUE, body)).resolves.toEqual(
      expect.objectContaining({ id: 'e1' }),
    );
    expect(prisma.university_exam_venue_evidence.create).not.toHaveBeenCalled();
  });

  it('FR-009: withdrawal is a recorded state change, refused once already withdrawn', async () => {
    prisma.university_exam_venue_evidence.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(service.withdrawEvidence(context, 'e1')).resolves.toEqual({
      id: 'e1',
      withdrawn: true,
    });
    expect(
      prisma.university_exam_venue_evidence.updateMany,
    ).toHaveBeenCalledWith({
      where: { id: 'e1', tenant_id: TENANT, withdrawn_at: null },
      data: { withdrawn_at: expect.any(Date) },
    });
    await expect(
      service.withdrawEvidence(context, 'e1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
