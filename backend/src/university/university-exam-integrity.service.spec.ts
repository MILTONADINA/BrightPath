import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamIntegrityService } from './university-exam-integrity.service';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import {
  RecordCustodyGapDto,
  RecordIntegrityIncidentDto,
} from './dto/university-exam-integrity.dto';
import { universityTestContext } from './university-test-context.spec-helper';

const SLOT_ID = '22222222-2222-4222-8222-222222222222';
const REG_ID = '11111111-1111-4111-8111-111111111111';
const INCIDENT_INTENT = '99999999-9999-4999-8999-999999999999';
const GAP_INTENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function incidentBody(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordIntegrityIncidentDto, {
    timetable_id: SLOT_ID,
    registration_id: REG_ID,
    incident_kind: 'suspicion',
    reason: '  Duplicate script cover observed  ',
    evidence_ref: 'EVD-0001',
    intent_id: INCIDENT_INTENT,
    ...overrides,
  });
}

describe('FR-018 integrity incidents and custody gaps', () => {
  let integrity: UniversityExamIntegrityService;
  let custody: UniversityExamCustodyService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    tx = {
      university_exam_integrity_incidents: { create: jest.fn() },
      university_exam_integrity_evidence: { create: jest.fn() },
    };
    prisma = {
      university_exam_timetable: { findFirst: jest.fn() },
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_integrity_incidents: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      university_exam_custody_gaps: { findFirst: jest.fn(), create: jest.fn() },
      university_exam_seat_reservations: {
        update: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamIntegrityService,
        UniversityExamCustodyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    integrity = module.get(UniversityExamIntegrityService);
    custody = module.get(UniversityExamCustodyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-018 refuses any incident kind that is a proven finding by validation', async () => {
    const dto = incidentBody({ incident_kind: 'proven_misconduct' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('FR-018 records a suspicion as suspected with evidence in its own partition', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT_ID,
    });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_integrity_incidents.create.mockResolvedValue({
      id: 'inc-1',
      timetable_id: SLOT_ID,
      registration_id: REG_ID,
      incident_kind: 'suspicion',
      incident_status: 'suspected',
      created_at: new Date('2026-11-10T12:00:00Z'),
    });

    const result = await integrity.recordIncident(context, incidentBody());

    expect(tx.university_exam_integrity_incidents.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        incident_status: 'suspected',
        reason: 'Duplicate script cover observed',
        recorded_by: 'u1',
      }),
    });
    expect(tx.university_exam_integrity_evidence.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        incident_id: 'inc-1',
        evidence_ref: 'EVD-0001',
      }),
    });
    expect(result).not.toHaveProperty('evidence_ref');
    expect(result).not.toHaveProperty('recorded_by');
    expect(result.incident_status).toBe('suspected');
  });

  it('FR-018 records a seat substitution as denied and changes no seat or learner', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT_ID,
    });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_integrity_incidents.create.mockResolvedValue({
      id: 'inc-2',
      timetable_id: SLOT_ID,
      registration_id: REG_ID,
      incident_kind: 'seat_substitution',
      incident_status: 'denied',
      created_at: new Date(),
    });

    const result = await integrity.recordIncident(
      context,
      incidentBody({
        incident_kind: 'seat_substitution',
        evidence_ref: undefined,
        intent_id: '12121212-1212-4121-8121-121212121212',
      }),
    );

    expect(result.incident_status).toBe('denied');
    expect(
      prisma.university_exam_seat_reservations.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
    expect(tx.university_exam_integrity_evidence.create).not.toHaveBeenCalled();
  });

  it('FR-018 refuses an incident for a slot or registration outside the tenant', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
    await expect(
      integrity.recordIncident(context, incidentBody()),
    ).rejects.toThrow(NotFoundException);
    expect(
      tx.university_exam_integrity_incidents.create,
    ).not.toHaveBeenCalled();
    expect(prisma.university_exam_timetable.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: SLOT_ID, tenant_id: 't1' } }),
    );
  });

  it('FR-018 replays the same intent and refuses the intent reused for another incident', async () => {
    const existing = {
      id: 'inc-1',
      timetable_id: SLOT_ID,
      registration_id: REG_ID,
      incident_kind: 'suspicion',
      incident_status: 'suspected',
      created_at: new Date(),
    };
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      existing,
    );

    const replayed = await integrity.recordIncident(context, incidentBody());
    expect(replayed.id).toBe('inc-1');
    expect(
      tx.university_exam_integrity_incidents.create,
    ).not.toHaveBeenCalled();

    await expect(
      integrity.recordIncident(
        context,
        incidentBody({ incident_kind: 'learner_substitution' }),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-018 restricted list returns projections without evidence and clamps the page to 100', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT_ID,
    });
    prisma.university_exam_integrity_incidents.findMany.mockResolvedValue([
      {
        id: 'inc-1',
        timetable_id: SLOT_ID,
        registration_id: REG_ID,
        incident_kind: 'suspicion',
        incident_status: 'suspected',
        created_at: new Date(),
        reason: 'private reason',
        recorded_by: 'u9',
      },
    ]);

    const rows = await integrity.listIncidents(context, SLOT_ID, 500);

    expect(
      prisma.university_exam_integrity_incidents.findMany,
    ).toHaveBeenCalledWith(expect.objectContaining({ take: 100 }));
    expect(rows[0]).not.toHaveProperty('reason');
    expect(rows[0]).not.toHaveProperty('recorded_by');
    expect(rows[0].incident_status).toBe('suspected');
  });

  it('FR-018 records an attributable custody gap between two named actors', async () => {
    prisma.university_exam_custody_gaps.findFirst.mockResolvedValue(null);
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT_ID,
    });
    prisma.university_exam_custody_gaps.create.mockResolvedValue({
      id: 'gap-1',
      timetable_id: SLOT_ID,
    });

    await custody.recordGap(
      context,
      SLOT_ID,
      plainToInstance(RecordCustodyGapDto, {
        handover_kind: 'paper',
        gap_from_actor: 'Invigilator A',
        gap_to_actor: 'Custodian B',
        gap_reason: 'Fire alarm interrupted the scripts handover',
        intent_id: GAP_INTENT,
      }),
    );

    expect(prisma.university_exam_custody_gaps.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        timetable_id: SLOT_ID,
        handover_kind: 'paper',
        gap_from_actor: 'Invigilator A',
        gap_to_actor: 'Custodian B',
        recorded_by: 'u1',
        intent_id: GAP_INTENT,
      }),
    });
  });

  it('FR-018 refuses a custody gap with the same actor on both sides', async () => {
    await expect(
      custody.recordGap(
        context,
        SLOT_ID,
        plainToInstance(RecordCustodyGapDto, {
          handover_kind: 'digital',
          gap_from_actor: 'Same Person',
          gap_to_actor: 'Same Person',
          gap_reason: 'Session dropped',
          intent_id: GAP_INTENT,
        }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.university_exam_custody_gaps.create).not.toHaveBeenCalled();
  });
});
