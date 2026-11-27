import { Test } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSanctionDto } from '../dto/disciplinary.dto';

/**
 * FR-007 (BP-BLUEPRINT-0740-001) / FR-012 (BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001)
 * / US-60.5 — the execution policy runs at sanction approval (createSanction)
 * and execution (completeSanction): money is never a sanction field, counseling
 * is never a sanction, the approver never executes, the exact type must be
 * permitted by the policy in force at execution, and a protected-rights
 * conflict denies before any effect.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const HEARING = 'hearing-1';
const INCIDENT = 'incident-1';
const SANCTION = 'sanction-1';
// FR-020: the service takes the server-derived actor (a tenant-wide admin
// here); the executor is the actor, never a body field.
const actorAs = (actorId: string) => ({ tenantId: TENANT, actorId });

function storedSanction(overrides: Record<string, unknown> = {}) {
  return {
    id: SANCTION,
    tenant_id: TENANT,
    incident_id: INCIDENT,
    hearing_id: HEARING,
    student_id: 'student-1',
    sanction_type: 'suspension',
    start_date: new Date('2026-11-12T00:00:00Z'),
    end_date: null,
    duration_days: 3,
    conditions: null,
    fine_amount: null,
    status: 'active',
    approval_reference: 'approval-7',
    approved_by: 'approver-1',
    imposed_by: 'executor-1',
    ...overrides,
  };
}

function prismaWith(
  opts: {
    allowed?: string[] | null;
    sanction?: object;
    escalated?: boolean;
  } = {},
) {
  const policy =
    opts.allowed === null
      ? null
      : {
          jurisdiction: 'KE',
          allowed_outcome_types: opts.allowed ?? ['suspension'],
        };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: INCIDENT, student_id: 'student-1' }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'student-1', organization_id: ORG }),
    },
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(policy),
    },
    conduct_hearing_receipts: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_allegations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.escalated ? { id: 'allegation-1' } : null),
    },
    conduct_protective_measures: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_conflict_checks: {
      findFirst: jest.fn().mockResolvedValue({ conflict_declared: false }),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'approver-1' }) },
    conduct_appeals: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_appeal_decisions: { findMany: jest.fn().mockResolvedValue([]) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue({
        id: HEARING,
        is_final: true,
        decision: 'substantiated',
      }),
    },
    disciplinary_sanctions: {
      findFirst: jest.fn().mockResolvedValue(storedSanction(opts.sanction)),
      create: jest.fn().mockResolvedValue({ id: SANCTION }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

async function build(prisma: object): Promise<DisciplinaryHearingsService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      DisciplinaryHearingsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(DisciplinaryHearingsService);
}

type SanctionInput = Omit<
  CreateSanctionDto,
  'approval_reference' | 'approver_user_id'
>;

/** Approve a new sanction as executor-1 under approval-7 by approver-1. */
function createSanction(
  service: DisciplinaryHearingsService,
  overrides: Partial<SanctionInput> = {},
) {
  const dto: SanctionInput = {
    incident_id: INCIDENT,
    student_id: 'student-1',
    hearing_id: HEARING,
    sanction_type: 'suspension',
    start_date: '2026-11-12',
    duration_days: 3,
    ...overrides,
  };
  return service.createSanction(actorAs('executor-1'), dto, {
    approvalReference: 'approval-7',
    approverId: 'approver-1',
  });
}

async function gateCodeOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      return (error.getResponse() as { code?: string }).code;
    }
    throw error;
  }
  return undefined;
}

describe('FR-007 approval: money and support stay off the sanction', () => {
  it('FR-007 a fine can never be written onto a new sanction', async () => {
    const prisma = prismaWith();
    const service = await build(prisma);
    // fine_amount is not a CreateSanctionDto field (the whitelist pipe rejects
    // it); a stray key that reached the service is still never persisted.
    const dto = Object.assign(new CreateSanctionDto(), {
      incident_id: INCIDENT,
      student_id: 'student-1',
      hearing_id: HEARING,
      sanction_type: 'suspension',
      start_date: '2026-11-12',
      fine_amount: '25.50',
    });

    await service.createSanction(actorAs('executor-1'), dto, {
      approvalReference: 'approval-7',
      approverId: 'approver-1',
    });

    const { data } = prisma.disciplinary_sanctions.create.mock.calls[0][0];
    expect(data).not.toHaveProperty('fine_amount');
  });

  it('FR-007 counseling is never a sanction even when the policy lists it', async () => {
    const prisma = prismaWith({ allowed: ['counseling'] });
    const service = await build(prisma);

    const code = await gateCodeOf(
      createSanction(service, { sanction_type: 'counseling' }),
    );

    expect(code).toBe('OUTCOME_NOT_PERMITTED');
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-007 the exact approved outcome is stored when every gate passes', async () => {
    const prisma = prismaWith();
    const service = await build(prisma);

    await createSanction(service);

    expect(prisma.disciplinary_sanctions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sanction_type: 'suspension',
        approval_reference: 'approval-7',
        approved_by: 'approver-1',
        imposed_by: 'executor-1',
      }),
    });
  });
});

describe('FR-012 execution applies only the approved outcome of a valid finding', () => {
  it('FR-012 the approver cannot execute the sanction they approved', async () => {
    const prisma = prismaWith();
    const service = await build(prisma);

    const code = await gateCodeOf(
      service.completeSanction(SANCTION, actorAs('approver-1')),
    );

    expect(code).toBe('SEPARATION_VIOLATION');
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 a sanction with no named approver is never executed', async () => {
    const prisma = prismaWith({ sanction: { approved_by: null } });
    const service = await build(prisma);

    const code = await gateCodeOf(
      service.completeSanction(SANCTION, actorAs('executor-1')),
    );

    expect(code).toBe('EXECUTION_NOT_PERMITTED');
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 a type the policy in force no longer permits is not executed', async () => {
    const prisma = prismaWith({ allowed: ['warning'] });
    const service = await build(prisma);

    const code = await gateCodeOf(
      service.completeSanction(SANCTION, actorAs('executor-1')),
    );

    expect(code).toBe('OUTCOME_NOT_PERMITTED');
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 a legacy fine on the stored sanction blocks its execution', async () => {
    const prisma = prismaWith({
      sanction: { fine_amount: new Prisma.Decimal('10.00') },
    });
    const service = await build(prisma);

    const code = await gateCodeOf(
      service.completeSanction(SANCTION, actorAs('executor-1')),
    );

    expect(code).toBe('MONEY_ON_SANCTION');
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 a protected-rights conflict denies execution before any effect', async () => {
    const prisma = prismaWith({ escalated: true });
    const service = await build(prisma);

    const code = await gateCodeOf(
      service.completeSanction(SANCTION, actorAs('executor-1')),
    );

    expect(code).toBe('RIGHTS_CONFLICT');
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 a valid separate executor completes the approved sanction', async () => {
    const prisma = prismaWith();
    const service = await build(prisma);

    await service.completeSanction(SANCTION, actorAs('executor-1'));

    expect(prisma.disciplinary_sanctions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: SANCTION,
          tenant_id: TENANT,
          status: { not: 'completed' },
        },
      }),
    );
    const calls = prisma.disciplinary_hearings.findFirst.mock.calls;
    const hearingWhere = calls[calls.length - 1][0].where;
    expect(hearingWhere).toMatchObject({
      tenant_id: TENANT,
      behavior_incidents: { students: { organization_id: ORG } },
    });
  });
});
