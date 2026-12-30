import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductOutcomeObligationCreateDto } from '../dto/conduct-outcome-obligation.dto';
import { ConductOutcomeObligationService } from './conduct-outcome-obligation.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { assertExecutionAllowed } from './conduct-outcome-execution.policy';
import { ConductGateError } from './conduct-errors';

/**
 * FR-007 (BP-BLUEPRINT-0740-001): support and money obligations are separate
 * records with their own authority. A fine is never accepted on a conduct
 * route or carried by a sanction; the financial kind is refused before any
 * read or write; the support link needs its own approver and the outcome grant.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const ACTOR = '00000000-0000-4000-8000-000000000002';
const OUTCOME_APPROVER = '00000000-0000-4000-8000-000000000003';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const OUTCOME = '00000000-0000-4000-8000-0000000000b1';
const INCIDENT = '00000000-0000-4000-8000-0000000000c1';
const STUDENT = '00000000-0000-4000-8000-0000000000d1';
const COUNSELING = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';
const NOW = new Date('2026-11-12T08:00:00Z');

const SUPPORT_DTO: ConductOutcomeObligationCreateDto = {
  intent_id: INTENT,
  obligation_kind: 'support',
  linked_record_id: COUNSELING,
  reason: 'Counseling plan agreed alongside the outcome',
};

function build(
  opts: {
    approvedBy?: string | null;
    grants?: string[];
    supportStudent?: string | null;
    prior?: unknown;
  } = {},
) {
  const created = {
    id: '00000000-0000-4000-8000-0000000000aa',
    sanction_id: OUTCOME,
    obligation_kind: 'support',
    linked_record_id: COUNSELING,
    approved_by: ACTOR,
    request_digest: 'x',
    created_at: NOW,
  };
  const tx = {
    conduct_outcome_obligations: {
      create: jest.fn().mockResolvedValue(created),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { role: UserRole.PRINCIPAL, organization_id: SCHOOL },
        ]),
    },
    disciplinary_sanctions: {
      findFirst: jest.fn().mockResolvedValue({
        id: OUTCOME,
        incident_id: INCIDENT,
        student_id: STUDENT,
        approved_by:
          opts.approvedBy === undefined ? OUTCOME_APPROVER : opts.approvedBy,
        students: { organization_id: SCHOOL },
      }),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(
        (opts.grants ?? ['outcome']).map((partition) => ({
          partition,
          principal_id: ACTOR,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          expires_at: null,
        })),
      ),
    },
    conduct_outcome_obligations: {
      findFirst: jest.fn().mockResolvedValue(opts.prior ?? null),
    },
    counseling_sessions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.supportStudent === null
            ? null
            : { student_id: opts.supportStudent ?? STUDENT },
        ),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const service = new ConductOutcomeObligationService(
    prisma as unknown as PrismaService,
  );
  return { prisma, tx, service };
}

describe('FR-007 separate support and money obligations', () => {
  it('refuses the financial kind before any read or write', async () => {
    const { prisma, service } = build();
    const attempt = service.linkObligation(
      TENANT,
      ACTOR,
      OUTCOME,
      {
        ...SUPPORT_DTO,
        obligation_kind: 'financial',
      },
      NOW,
    );
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'FINANCIAL_OBLIGATION_DISABLED' },
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.disciplinary_sanctions.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('never accepts an amount, currency or fine field on the conduct route', async () => {
    for (const extra of [
      { amount: '50.00' },
      { currency: 'KES' },
      { fine_amount: 50 },
    ]) {
      const dto = plainToInstance(ConductOutcomeObligationCreateDto, {
        ...SUPPORT_DTO,
        ...extra,
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it('links a support record under its own approver, with an audit row in one transaction', async () => {
    const { tx, service } = build();
    const result = await service.linkObligation(
      TENANT,
      ACTOR,
      OUTCOME,
      SUPPORT_DTO,
      NOW,
    );
    expect(result).toMatchObject({
      outcome_id: OUTCOME,
      obligation_kind: 'support',
      approved_by: ACTOR,
      replayed: false,
    });
    const data = tx.conduct_outcome_obligations.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      sanction_id: OUTCOME,
      approved_by: ACTOR,
    });
    expect(data).not.toHaveProperty('amount');
    expect(data).not.toHaveProperty('currency');
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'conduct.outcome.obligation_linked',
        school_id: SCHOOL,
      }),
    });
  });

  it('refuses the outcome approver as the obligation approver', async () => {
    const { prisma, service } = build({ approvedBy: ACTOR });
    await expect(
      service.linkObligation(TENANT, ACTOR, OUTCOME, SUPPORT_DTO, NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_SEPARATE' } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an outcome with no recorded approver', async () => {
    const { service } = build({ approvedBy: null });
    const attempt = service.linkObligation(
      TENANT,
      ACTOR,
      OUTCOME,
      SUPPORT_DTO,
      NOW,
    );
    await expect(attempt).rejects.toBeInstanceOf(ConflictException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'OUTCOME_NOT_APPROVED' },
    });
  });

  it('a counseling record of another learner is refused', async () => {
    const { service } = build({
      supportStudent: '00000000-0000-4000-8000-0000000000d9',
    });
    await expect(
      service.linkObligation(TENANT, ACTOR, OUTCOME, SUPPORT_DTO, NOW),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('replays an identical intent and refuses a different body under the same intent', async () => {
    const digest = intakeRequestDigest({
      ...SUPPORT_DTO,
      outcome_id: OUTCOME,
      actor_id: ACTOR,
    });
    const stored = {
      id: '00000000-0000-4000-8000-0000000000aa',
      sanction_id: OUTCOME,
      obligation_kind: 'support',
      linked_record_id: COUNSELING,
      approved_by: ACTOR,
      request_digest: digest,
      created_at: NOW,
    };
    const replay = build({ prior: stored });
    await expect(
      replay.service.linkObligation(TENANT, ACTOR, OUTCOME, SUPPORT_DTO, NOW),
    ).resolves.toMatchObject({ replayed: true });
    expect(replay.prisma.$transaction).not.toHaveBeenCalled();
    const conflict = build({
      prior: { ...stored, request_digest: 'f'.repeat(64) },
    });
    await expect(
      conflict.service.linkObligation(TENANT, ACTOR, OUTCOME, SUPPORT_DTO, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('the outcome execution gate refuses a sanction that carries a fine', () => {
    let refusal: unknown;
    try {
      assertExecutionAllowed({
        finding: { id: 'h', status: 'substantiated' },
        outcome: {
          id: OUTCOME,
          findingId: 'h',
          approverId: OUTCOME_APPROVER,
          executorId: ACTOR,
          outcomeType: 'detention',
          reason: 'r',
          localInterval: '2026-11-13/2026-11-14',
          conditions: null,
          fine: '50.00',
        },
        policy: { allowedOutcomeTypes: ['detention'] },
        executorHasPermission: true,
        stayActive: false,
        protectedRightsConflict: false,
      });
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(ConductGateError);
    expect((refusal as ConductGateError).code).toBe('MONEY_ON_SANCTION');
  });
});
