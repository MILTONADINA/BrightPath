import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { ConductInvestigationController } from './conduct-investigation.controller';
import { ConductInvestigationService } from './conduct-investigation.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-009 / FR-020 — an investigator is assigned to a conduct case only with a
 * clear, latest conflict-register check for that person, case and role. Route-level
 * tests drive the real controller and service against a Prisma stub.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const CASE_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '77777777-7777-4777-8777-777777777777';
const INVESTIGATOR = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

function bodyFor(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    investigator_user_id: INVESTIGATOR,
    ...overrides,
  };
}

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

function prismaWith(opts: {
  incident?: object | null;
  profile?: object | null;
  /** Latest investigator conflict check; null means no check recorded. */
  check?: object | null;
  replay?: object | null;
}) {
  const prisma = {
    // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: ORG }]),
    },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.incident === undefined
            ? { id: CASE_ID, student_id: STUDENT_ID }
            : opts.incident,
        ),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    profiles: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.profile === undefined ? { id: INVESTIGATOR } : opts.profile,
        ),
    },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.check === undefined ? { conflict_declared: false } : opts.check,
        ),
    },
    // FR-009 / US-60.1 preconditions: a triaged allegation and an active policy.
    conduct_allegations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'alg-1' }),
    },
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'pv-1',
        organization_id: ORG,
        jurisdiction: 'KE',
        effective_from: new Date('2026-01-01T00:00:00.000Z'),
        effective_until: null,
        appeal_window_days: 10,
        proof_standard: null,
        aggregate_min_cell_size: null,
        allowed_outcome_types: [],
      }),
    },
    conduct_investigations: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'inv-1',
        ...data,
      })),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductInvestigationController],
    providers: [
      ConductInvestigationService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductInvestigationController);
}

describe('FR-009 investigator assignment requires a clear conflict check (route level)', () => {
  it('FR-009 an investigator with no conflict check is refused (CONFLICT_UNDECLARED) with no write', async () => {
    const prisma = prismaWith({ check: null });
    const controller = await build(prisma);

    const attempt = controller.assign(
      CASE_ID,
      bodyFor() as never,
      requestFor(TENANT, ACTOR),
    );
    await expect(attempt).rejects.toThrow(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'CONFLICT_UNDECLARED' },
    });
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-009 an investigator who declared a conflict is refused (CONFLICT_DECLARED) with no write', async () => {
    const prisma = prismaWith({ check: { conflict_declared: true } });
    const controller = await build(prisma);

    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).rejects.toMatchObject({
      response: { code: 'CONFLICT_DECLARED' },
    });
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-009 a cleared investigator is assigned in one transaction with an audit row', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.assign(
      CASE_ID,
      bodyFor() as never,
      requestFor(TENANT, ACTOR),
    );

    expect(result).toEqual({ id: 'inv-1', replayed: false });
    expect(prisma.conduct_investigations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          behavior_incident_id: CASE_ID,
          investigator_user_id: INVESTIGATOR,
          assigned_by: ACTOR,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.investigator.assigned',
        }),
      }),
    );
    expect(prisma.conduct_conflict_checks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          behavior_incident_id: CASE_ID,
          person_user_id: INVESTIGATOR,
          role: 'investigator',
        }),
      }),
    );
  });

  it('FR-009 an investigator outside the case school is not found with no write', async () => {
    const prisma = prismaWith({ profile: null });
    const controller = await build(prisma);

    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-020 a case outside the caller tenant is not found before any gate', async () => {
    const prisma = prismaWith({ incident: null });
    const controller = await build(prisma);

    await expect(
      controller.assign(
        CASE_ID,
        bodyFor() as never,
        requestFor('tenant-2', ACTOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_conflict_checks.findFirst).not.toHaveBeenCalled();
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-009 an intent replayed with the same request returns the first assignment', async () => {
    const dto = bodyFor();
    const replay = {
      id: 'inv-0',
      request_digest: intakeRequestDigest({
        ...dto,
        incident_id: CASE_ID,
        actor_id: ACTOR,
      }),
    };
    const prisma = prismaWith({ replay });
    const controller = await build(prisma);

    const result = await controller.assign(
      CASE_ID,
      dto as never,
      requestFor(TENANT, ACTOR),
    );

    expect(result).toEqual({ id: 'inv-0', replayed: true });
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });

  it('FR-009 an intent reused for a different assignment is refused (409) with no write', async () => {
    const replay = { id: 'inv-0', request_digest: 'different-digest' };
    const prisma = prismaWith({ replay });
    const controller = await build(prisma);

    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).rejects.toThrow(ConflictException);
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });
});

describe('CONDUCT-SCOPE-assign (FR-020 NOT_PROVEN (investigator-assignment school scope only; the other conduct queries, writes, idempotency and audit are not asserted here), feature 60 Data Ownership): case school must be the caller school', () => {
  it('CONDUCT-SCOPE-assign-B: a school-B discipline manager is refused 404 with no write', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-assign-ROLE: a non-manage role at the case school does not admit', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: ORG },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_investigations.create).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-assign-A: a school-A discipline manager is allowed', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);
    await expect(
      controller.assign(CASE_ID, bodyFor() as never, requestFor(TENANT, ACTOR)),
    ).resolves.toEqual({ id: 'inv-1', replayed: false });
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
  });
});
