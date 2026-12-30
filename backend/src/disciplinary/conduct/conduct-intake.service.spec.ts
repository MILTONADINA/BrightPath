import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ConductIntakeService,
  INTENT_REUSED_MESSAGE,
} from './conduct-intake.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '11111111-1111-4111-8111-111111111111';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';

const dto = (overrides: Partial<CreateConductAllegationDto> = {}) =>
  Object.assign(new CreateConductAllegationDto(), {
    intent_id: INTENT,
    student_id: STUDENT,
    incident_type: 'fighting',
    severity: 'major',
    narrative: 'Learner pushed a peer during the break.',
    occurred_at: '2026-11-09T13:15:00+02:00',
    reported_at: '2026-11-09T15:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    reporter_contact_permitted: true,
    immediate_danger: false,
    ...overrides,
  });

const digestFor = (body: CreateConductAllegationDto) =>
  intakeRequestDigest({ ...body, actor_id: ACTOR });

describe('ConductIntakeService', () => {
  let service: ConductIntakeService;

  const tx = {
    behavior_incidents: { create: jest.fn() },
    conduct_allegations: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    conduct_allegations: {
      findFirst: jest.fn(),
      create: tx.conduct_allegations.create,
    },
    behavior_incidents: tx.behavior_incidents,
    ...auditFactsFake(),
    audit_logs: tx.audit_logs,
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConductIntakeService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConductIntakeService);

    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      organization_id: SCHOOL,
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: SCHOOL },
    ]);
    prisma.conduct_allegations.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockImplementation(
      (fn: (client: unknown) => Promise<unknown>) => fn(prisma),
    );
    tx.behavior_incidents.create.mockResolvedValue({ id: 'incident-1' });
    tx.conduct_allegations.create.mockResolvedValue({
      id: 'allegation-1',
      learner_status: 'allegation',
      triage_status: 'screened',
      request_digest: digestFor(dto()),
    });
    tx.audit_logs.create.mockResolvedValue({ id: 'audit-1' });
  });

  afterEach(() => jest.clearAllMocks());

  /** FR-001: intake creates an ALLEGATION record; its learner status stays allegation. */
  describe('FR-001 intake creates an allegation, not a finding', () => {
    it('writes the incident, allegation and audit row in one transaction', async () => {
      const result = await service.recordAllegation(TENANT, ACTOR, dto());

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.behavior_incidents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            student_id: STUDENT,
            status: 'allegation',
            reported_by: ACTOR,
          }),
        }),
      );
      expect(tx.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            action: 'conduct.allegation.recorded',
            school_id: SCHOOL,
          }),
        }),
      );
      expect(result).toEqual({
        allegation_id: 'allegation-1',
        learner_status: 'allegation',
        triage_status: 'screened',
        manual_response_required: false,
        replayed: false,
      });
    });

    it('stores the narrative as reported and derives the school from the student row', async () => {
      await service.recordAllegation(TENANT, ACTOR, dto());

      expect(tx.conduct_allegations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          narrative: 'Learner pushed a peer during the break.',
          learner_status: 'allegation',
          organization_id: SCHOOL,
          school_time_zone: 'Africa/Nairobi',
          occurred_at_instant: new Date('2026-11-09T11:15:00.000Z'),
        }),
      });
    });

    it('returns no finding, sanction or guilt field to the reporter', async () => {
      const result = await service.recordAllegation(TENANT, ACTOR, dto());

      expect(result).not.toHaveProperty('finding');
      expect(result).not.toHaveProperty('sanction');
      expect(result).not.toHaveProperty('guilt');
      expect(result).not.toHaveProperty('narrative');
    });

    it('scopes the student lookup to the tenant and the caller school leaf (AZ-037) and excludes deleted students', async () => {
      await service.recordAllegation(TENANT, ACTOR, dto());

      expect(prisma.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: STUDENT,
            tenant_id: TENANT,
            deleted_at: null,
            organization_id: { in: [SCHOOL] },
          },
        }),
      );
    });

    it('404s for a learner outside the tenant without writing anything', async () => {
      prisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.recordAllegation(TENANT, ACTOR, dto()),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  /** FR-009 / US-60.1: a replayed report yields one intake, and triage runs first. */
  describe('FR-009 replay returns one intake and triage runs at intake', () => {
    it('returns the stored intake for an identical replay and writes nothing', async () => {
      const body = dto();
      prisma.conduct_allegations.findFirst.mockResolvedValue({
        id: 'allegation-1',
        learner_status: 'allegation',
        triage_status: 'screened',
        request_digest: digestFor(body),
      });

      const result = await service.recordAllegation(TENANT, ACTOR, body);

      expect(result.replayed).toBe(true);
      expect(result.allegation_id).toBe('allegation-1');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses an intent_id reused for a different request', async () => {
      prisma.conduct_allegations.findFirst.mockResolvedValue({
        id: 'allegation-1',
        learner_status: 'allegation',
        triage_status: 'screened',
        request_digest: digestFor(dto()),
      });

      await expect(
        service.recordAllegation(
          TENANT,
          ACTOR,
          dto({ narrative: 'A different account entirely.' }),
        ),
      ).rejects.toThrow(new ConflictException(INTENT_REUSED_MESSAGE).message);
    });

    it('returns the winning intake when a concurrent request takes the unique key', async () => {
      const body = dto();
      prisma.conduct_allegations.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'allegation-winner',
          learner_status: 'allegation',
          triage_status: 'screened',
          request_digest: digestFor(body),
        });
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicate intent', {
          code: 'P2002',
          clientVersion: '7.10.0',
        }),
      );

      const result = await service.recordAllegation(TENANT, ACTOR, body);

      expect(result).toMatchObject({
        allegation_id: 'allegation-winner',
        replayed: true,
      });
    });

    it('sends an immediate-danger report to manual response without a finding', async () => {
      tx.conduct_allegations.create.mockResolvedValue({
        id: 'allegation-2',
        learner_status: 'allegation',
        triage_status: 'emergency_escalation',
        request_digest: digestFor(dto({ immediate_danger: true })),
      });

      const result = await service.recordAllegation(
        TENANT,
        ACTOR,
        dto({ immediate_danger: true }),
      );

      expect(result).toMatchObject({
        triage_status: 'emergency_escalation',
        manual_response_required: true,
        learner_status: 'allegation',
      });
    });
  });

  /** US-60.1: a criminal label is refused at intake without referral authority. */
  describe('US-60.1 criminal labels are denied at intake', () => {
    it('refuses a criminal label and writes nothing', async () => {
      const err = await service
        .recordAllegation(TENANT, ACTOR, dto({ label: 'criminal' }))
        .catch((e: unknown) => e);

      expect(err).toBeInstanceOf(UnprocessableEntityException);
      expect((err as UnprocessableEntityException).getResponse()).toEqual(
        expect.objectContaining({ code: 'LABEL_DENIED' }),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses an intake dated after its report', async () => {
      const err = await service
        .recordAllegation(
          TENANT,
          ACTOR,
          dto({
            occurred_at: '2026-11-10T00:00:00Z',
            reported_at: '2026-11-09T00:00:00Z',
          }),
        )
        .catch((e: unknown) => e);

      expect((err as UnprocessableEntityException).getResponse()).toEqual(
        expect.objectContaining({ code: 'INVALID_INSTANT' }),
      );
    });
  });
});
