import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ConductHearingReceiptService,
  RECEIPT_REUSED_MESSAGE,
} from './conduct-hearing-receipt.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { CreateHearingReceiptDto } from '../dto/conduct-hearing-receipt.dto';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '11111111-1111-4111-8111-111111111111';
const HEARING = '55555555-5555-4555-8555-555555555555';
const INCIDENT = '66666666-6666-4666-8666-666666666666';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '77777777-7777-4777-8777-777777777777';

const dto = (overrides: Partial<CreateHearingReceiptDto> = {}) =>
  Object.assign(new CreateHearingReceiptDto(), {
    intent_id: INTENT,
    receipt_kind: 'notice_delivered',
    accessible: true,
    delivered_on: '2026-11-12',
    ...overrides,
  });

const receiptRow = (row: Record<string, unknown>) => ({
  receipt_kind: 'notice_delivered',
  party_role: null,
  accessible: true,
  delivered_on: new Date('2026-11-12T00:00:00Z'),
  ...row,
});

describe('FR-006 hearing receipts wired through the service and finalization', () => {
  let service: ConductHearingReceiptService;

  const tx = {
    conduct_hearing_receipts: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    // FR-020: the hearings service resolves the caller's school scope from
    // its role rows; this caller is a tenant-wide admin.
    user_roles: { findMany: jest.fn() },
    disciplinary_hearings: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    behavior_incidents: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    // FR-011: an incident with no allegations has nothing to decide per allegation.
    conduct_allegations: {
      findMany: jest.fn().mockResolvedValue([]),
      // FR-017: no safeguarding escalation on this case.
      findFirst: jest.fn().mockResolvedValue(null),
    },
    // FR-017: a competent policy (named jurisdiction) is in force.
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ jurisdiction: 'KE' }),
    },
    conduct_protective_measures: { findFirst: jest.fn() },
    conduct_hearing_receipts: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: tx.conduct_hearing_receipts.create,
    },
    ...auditFactsFake(),
    audit_logs: tx.audit_logs,
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConductHearingReceiptService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConductHearingReceiptService);

    prisma.disciplinary_hearings.findFirst.mockResolvedValue({
      incident_id: INCIDENT,
      is_final: false,
      hearing_date: new Date('2026-11-20T00:00:00Z'),
    });
    prisma.behavior_incidents.findFirst.mockResolvedValue({
      student_id: STUDENT,
    });
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.conduct_hearing_receipts.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) =>
      fn(tx),
    );
    tx.conduct_hearing_receipts.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'receipt-1',
        ...data,
      }),
    );
  });

  it('refuses a receipt for a hearing outside the caller tenant without writing', async () => {
    prisma.disciplinary_hearings.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.recordReceipt(TENANT, ACTOR, HEARING, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('refuses a receipt once the hearing outcome is final', async () => {
    prisma.disciplinary_hearings.findFirst.mockResolvedValueOnce({
      incident_id: INCIDENT,
      is_final: true,
      hearing_date: new Date('2026-11-20T00:00:00Z'),
    });
    await expect(
      service.recordReceipt(TENANT, ACTOR, HEARING, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('records one append-only receipt with the school leaf in the audit row', async () => {
    const result = await service.recordReceipt(TENANT, ACTOR, HEARING, dto());
    expect(result).toEqual({
      receipt_id: 'receipt-1',
      receipt_kind: 'notice_delivered',
      replayed: false,
    });
    expect(tx.conduct_hearing_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        hearing_id: HEARING,
        intent_id: INTENT,
        receipt_kind: 'notice_delivered',
        party_role: null,
        accessible: true,
        recorded_by: ACTOR,
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        action: 'conduct.hearing_receipt.recorded',
        school_id: SCHOOL,
      }),
    });
  });

  it('replays the same intent and request as the one stored receipt', async () => {
    const body = dto();
    const digest = intakeRequestDigest({
      ...body,
      hearing_id: HEARING,
      actor_id: ACTOR,
    });
    prisma.conduct_hearing_receipts.findFirst.mockResolvedValueOnce({
      id: 'receipt-1',
      receipt_kind: 'notice_delivered',
      request_digest: digest,
    });
    const result = await service.recordReceipt(TENANT, ACTOR, HEARING, body);
    expect(result.replayed).toBe(true);
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('refuses reuse of an intent_id for a different request', async () => {
    prisma.conduct_hearing_receipts.findFirst.mockResolvedValueOnce({
      id: 'receipt-1',
      receipt_kind: 'notice_delivered',
      request_digest: 'a'.repeat(64),
    });
    await expect(
      service.recordReceipt(TENANT, ACTOR, HEARING, dto()),
    ).rejects.toThrow(RECEIPT_REUSED_MESSAGE);
  });

  it('refuses an invalid receipt shape with a 422 carrying only the code', async () => {
    const error = await service
      .recordReceipt(
        TENANT,
        ACTOR,
        HEARING,
        dto({ receipt_kind: 'notice_delivered', party_role: 'learner' }),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'RECEIPT_INVALID' },
    );
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('finalization of a hearing is refused with no receipts and accepted once they bind it', async () => {
    const hearings = await Test.createTestingModule({
      providers: [
        DisciplinaryHearingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const outcomes = hearings.get(DisciplinaryHearingsService);
    const outcome = { decision: 'upheld', notes: 'Reasoned decision.' };
    const actor = { tenantId: TENANT, actorId: ACTOR };
    prisma.disciplinary_hearings.findFirst.mockResolvedValue({
      id: HEARING,
      hearing_date: new Date('2026-11-20T00:00:00Z'),
    });
    prisma.disciplinary_hearings.updateMany.mockResolvedValue({ count: 1 });

    // The FR-017 rights gate re-reads the receipt kinds after the FR-006 gate.
    prisma.conduct_hearing_receipts.findMany.mockResolvedValue([]);
    prisma.conduct_hearing_receipts.findMany.mockResolvedValueOnce([]);
    const refused = await outcomes
      .recordHearingOutcome(HEARING, actor, outcome)
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(UnprocessableEntityException);
    expect(
      (refused as UnprocessableEntityException).getResponse(),
    ).toMatchObject({ code: 'NOTICE_MISSING' });
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();

    prisma.conduct_hearing_receipts.findMany.mockResolvedValueOnce([
      receiptRow({ receipt_kind: 'notice_delivered' }),
      receiptRow({
        receipt_kind: 'participant_present',
        party_role: 'learner',
        accessible: false,
        delivered_on: null,
      }),
      receiptRow({
        receipt_kind: 'participant_present',
        party_role: 'advocate',
        accessible: false,
        delivered_on: null,
      }),
    ]);
    await outcomes.recordHearingOutcome(HEARING, actor, outcome);
    expect(prisma.disciplinary_hearings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: HEARING, tenant_id: TENANT, is_final: { not: true } },
      }),
    );
  });
  it('CONDUCT-SCOPE-hearing-receipt-B: a school-B discipline manager is refused 404 with no write', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    await expect(
      service.recordReceipt(TENANT, ACTOR, HEARING, dto()),
    ).rejects.toThrow(NotFoundException);
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-hearing-receipt-ROLE: a teacher at the hearing school does not admit', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: SCHOOL },
    ]);
    await expect(
      service.recordReceipt(TENANT, ACTOR, HEARING, dto()),
    ).rejects.toThrow(NotFoundException);
    expect(tx.conduct_hearing_receipts.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-hearing-receipt-A: a school-A discipline manager records it', async () => {
    const result = await service.recordReceipt(TENANT, ACTOR, HEARING, dto());
    expect(result.replayed).toBe(false);
    expect(tx.conduct_hearing_receipts.create).toHaveBeenCalled();
  });
});
