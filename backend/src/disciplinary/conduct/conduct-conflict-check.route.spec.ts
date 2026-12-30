import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { ConductConflictCheckController } from './conduct-conflict-check.controller';
import { ConductConflictCheckService } from './conduct-conflict-check.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-009 / FR-013 / US-60.6 — the conduct conflict register. A check is recorded
 * by the authenticated actor for a case and a person of the same school; foreign
 * or other-school cases and people are 404; an intent replay returns the first
 * check and writes nothing.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const CASE_ID = '33333333-3333-4333-8333-333333333333';
const PERSON_ID = '44444444-4444-4444-8444-444444444444';
const CHECKER = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

function bodyFor(overrides: Record<string, unknown> = {}) {
  return {
    incident_id: CASE_ID,
    person_user_id: PERSON_ID,
    role: 'appeal_reviewer',
    conflict_declared: false,
    intent_id: INTENT,
    ...overrides,
  };
}

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

function prismaWith(opts: {
  incident?: object | null;
  person?: object | null;
  replay?: object | null;
  roles?: Array<{ role: string; organization_id: string | null }>;
}) {
  const prisma = {
    // AUTHFIELD-CONDUCT-002: by default the checker manages discipline at ORG.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: 'principal', organization_id: ORG }],
        ),
    },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.incident === undefined
            ? { id: CASE_ID, student_id: 'student-1' }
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
          opts.person === undefined ? { id: PERSON_ID } : opts.person,
        ),
    },
    conduct_conflict_checks: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'check-1',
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
    controllers: [ConductConflictCheckController],
    providers: [
      ConductConflictCheckService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductConflictCheckController);
}

describe('FR-009 / FR-013 conduct conflict register (route level)', () => {
  it('FR-009 a check is recorded with the authenticated actor as checker and the case school', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.record(
      bodyFor({ conflict_declared: true }) as never,
      requestFor(TENANT, CHECKER),
    );

    expect(result).toEqual({ id: 'check-1', replayed: false });
    expect(prisma.conduct_conflict_checks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        behavior_incident_id: CASE_ID,
        person_user_id: PERSON_ID,
        role: 'appeal_reviewer',
        conflict_declared: true,
        checked_by: CHECKER,
        intent_id: INTENT,
      }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('FR-009 a foreign-tenant or foreign-school case is 404 with no write', async () => {
    const prisma = prismaWith({ incident: null });
    const controller = await build(prisma);

    await expect(
      controller.record(bodyFor() as never, requestFor(TENANT, CHECKER)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
  });

  it('FR-009 a person who is not a current user of the case school is 404 with no write', async () => {
    const prisma = prismaWith({ person: null });
    const controller = await build(prisma);

    await expect(
      controller.record(bodyFor() as never, requestFor(TENANT, CHECKER)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PERSON_ID,
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'active',
        }),
      }),
    );
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
  });

  it('FR-009 a replayed intent returns the first check and writes nothing', async () => {
    const prisma = prismaWith({
      replay: {
        id: 'check-1',
        behavior_incident_id: CASE_ID,
        person_user_id: PERSON_ID,
        role: 'appeal_reviewer',
        conflict_declared: false,
      },
    });
    const controller = await build(prisma);

    const result = await controller.record(
      bodyFor() as never,
      requestFor(TENANT, CHECKER),
    );

    expect(result).toEqual({ id: 'check-1', replayed: true });
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
  });

  it('FR-009 an intent reused for a different check is refused with 409', async () => {
    const prisma = prismaWith({
      replay: {
        id: 'check-1',
        behavior_incident_id: CASE_ID,
        person_user_id: PERSON_ID,
        role: 'appeal_reviewer',
        conflict_declared: false,
      },
    });
    const controller = await build(prisma);

    await expect(
      controller.record(
        bodyFor({ conflict_declared: true }) as never,
        requestFor(TENANT, CHECKER),
      ),
    ).rejects.toThrow(ConflictException);
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
  });
  it('AUTHFIELD-CONDUCT-002: a discipline manager of another school cannot record a check on this school case (404, no write)', async () => {
    // The checker manages discipline at org-2 only; the case belongs to org-1.
    const prisma = prismaWith({
      roles: [{ role: 'principal', organization_id: 'org-2' }],
    });
    const controller = await build(prisma);

    await expect(
      controller.record(bodyFor() as never, requestFor(TENANT, CHECKER)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('AUTHFIELD-CONDUCT-002: a non-discipline role at the case school does not authorize a check', async () => {
    const prisma = prismaWith({
      roles: [
        { role: 'principal', organization_id: 'org-2' },
        { role: 'teacher', organization_id: ORG },
      ],
    });
    const controller = await build(prisma);

    await expect(
      controller.record(bodyFor() as never, requestFor(TENANT, CHECKER)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_conflict_checks.create).not.toHaveBeenCalled();
  });
});
