import 'reflect-metadata';
import { NotFoundException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { ThrottlerException } from '@nestjs/throttler';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { completeSanction } from './disciplinary-sanction-complete.helper';
import { createScopedSanction } from './disciplinary-sanction-create.helper';
import { ConductIntakeController } from './conduct/conduct-intake.controller';
import { ConductRetentionController } from './conduct/conduct-retention.controller';
import {
  CONDUCT_INTAKE_THROTTLE,
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
  assertConductSchoolIntakeBudget,
} from './conduct/conduct-throttle';

/**
 * FR-020 (feature 60): every legacy discipline query and write predicates the
 * tenant AND the school leaf (the row's student in the caller's schools);
 * Prisma runs as service_role and bypasses RLS. A foreign-school id is the
 * identical 404, the pass-through create and the DELETE are retired, every
 * mutation is audited in its transaction and every route carries the conduct
 * throttle class.
 */

const TENANT = '00000000-0000-4000-8000-000000000001';
const ACTOR = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const ID = '00000000-0000-4000-8000-000000000003';
const STUDENT = '00000000-0000-4000-8000-000000000004';
const actor = { tenantId: TENANT, actorId: ACTOR };
const SCHOOL_LEAF = { tenant_id: TENANT, organization_id: { in: [SCHOOL_A] } };

function prismaMock() {
  const prisma: Record<string, any> = {
    // A school-A admin: the role row carries the school (ADR-006).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
    },
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    discipline_actions: {
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn(),
    },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    disciplinary_sanctions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    counseling_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    students: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

const asPrisma = (p: Record<string, any>) => p as unknown as PrismaService;

describe('FR-020 legacy discipline: tenant AND school-leaf predicates', () => {
  let prisma: Record<string, any>;
  beforeEach(() => {
    prisma = prismaMock();
  });

  it('incident read predicates tenant, live row and the student school leaf', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await expect(service.findIncidentById(ID, actor)).rejects.toThrow(
      NotFoundException,
    );
    const where = prisma.behavior_incidents.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: ID,
      tenant_id: TENANT,
      deleted_at: null,
      students: SCHOOL_LEAF,
    });
  });

  it('a foreign-school incident is the same 404 as a missing one', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    const missing = await service
      .findIncidentById(ID, actor)
      .catch((e: Error) => e);
    const foreign = await service
      .findIncidentById(ID, actor)
      .catch((e: Error) => e);
    expect(missing).toBeInstanceOf(NotFoundException);
    expect((foreign as Error).message).toBe((missing as Error).message);
  });

  it('incident list carries the school leaf and stays paginated', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await service.findAllIncidents(actor, { limit: 500 });
    const args = prisma.behavior_incidents.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ students: SCHOOL_LEAF });
    expect(args.take).toBeLessThanOrEqual(100);
  });

  it('incident update is scoped, 404s on a foreign school and writes nothing', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await expect(
      service.updateIncident(ID, actor, { description: 'x' }),
    ).rejects.toThrow(NotFoundException);
    const where = prisma.behavior_incidents.updateMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ id: ID, students: SCHOOL_LEAF });
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('incident update audits inside the same transaction', async () => {
    prisma.behavior_incidents.updateMany.mockResolvedValue({ count: 1 });
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await service.updateIncident(ID, actor, { description: 'x' });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'discipline.incident.updated',
        resource_id: ID,
      }),
    });
  });

  it('an action cannot attach to a foreign-school incident', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await expect(
      service.createAction(actor, {
        incident_id: ID,
        action_type: 'detention',
        action_date: '2026-11-01',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.discipline_actions.create).not.toHaveBeenCalled();
  });

  it('action update reaches the action only through the scoped incident', async () => {
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await expect(service.updateAction(ID, actor, {})).rejects.toThrow(
      NotFoundException,
    );
    const where = prisma.discipline_actions.updateMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: ID,
      tenant_id: TENANT,
      behavior_incidents: { students: SCHOOL_LEAF },
    });
  });

  it('hearing schedule, list and outcome are school-leaf scoped', async () => {
    const service = new DisciplinaryHearingsService(asPrisma(prisma));
    await expect(
      service.scheduleHearing(actor, {
        incident_id: ID,
        hearing_date: '2026-11-20',
        panel_members: ['Principal'],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.disciplinary_hearings.create).not.toHaveBeenCalled();

    await service.findHearings(actor);
    expect(
      prisma.disciplinary_hearings.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      behavior_incidents: { students: SCHOOL_LEAF },
    });

    await expect(
      service.recordHearingOutcome(ID, actor, { decision: 'x', notes: 'y' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('sanction list predicates the student and the parent incident leaf', async () => {
    const service = new DisciplinaryHearingsService(asPrisma(prisma));
    await service.findSanctions(actor);
    expect(
      prisma.disciplinary_sanctions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      students: SCHOOL_LEAF,
      behavior_incidents: { students: SCHOOL_LEAF },
    });
  });

  it('sanction create refuses a foreign-school incident before any gate', async () => {
    await expect(
      createScopedSanction(
        asPrisma(prisma),
        actor,
        {
          incident_id: ID,
          student_id: STUDENT,
          sanction_type: 'detention',
          start_date: '2026-11-20',
        },
        { approvalReference: 'APR-1', approverId: ID },
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('sanction completion of a foreign-school sanction is a 404', async () => {
    await expect(completeSanction(asPrisma(prisma), ID, actor)).rejects.toThrow(
      NotFoundException,
    );
    expect(
      prisma.disciplinary_sanctions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ID, tenant_id: TENANT, students: SCHOOL_LEAF });
    expect(prisma.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });

  it('counseling list and update are school-leaf scoped', async () => {
    // Feature 10 FR-007: the school scope is the capability scope (school A),
    // never a role row; the caller's own staff row is the assignment.
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-a' });
    const scopeA = { tenantWide: false, organizationIds: [SCHOOL_A] };
    const access = new CounselingLegacyAccessService(asPrisma(prisma), {
      log: jest.fn(),
    } as never);
    const service = new DisciplinaryCounselingService(asPrisma(prisma), access);
    await service.findCounselingSessions(actor, scopeA);
    expect(
      prisma.counseling_sessions.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, students: SCHOOL_LEAF });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    await expect(
      service.updateCounselingSession(ID, actor, scopeA, { notes: 'n' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('stats count only rows of the caller schools', async () => {
    const service = new DisciplinaryStatsService(
      asPrisma(prisma),
      {} as CounselingLegacyAccessService,
    );
    await service.getDisciplinaryStats(actor);
    expect(
      prisma.behavior_incidents.count.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, students: SCHOOL_LEAF });
    expect(
      prisma.disciplinary_sanctions.count.mock.calls[0][0].where,
    ).toMatchObject({ students: SCHOOL_LEAF });
  });

  it('a caller with no authorizing role row is refused before any read', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await expect(service.findIncidentById(ID, actor)).rejects.toThrow();
    expect(prisma.behavior_incidents.findFirst).not.toHaveBeenCalled();
  });
});

describe('FR-020 retired legacy routes', () => {
  it('POST /disciplinary/incidents refuses with the registered conduct code', () => {
    const controller = new DisciplinaryController({} as never);
    let thrown: unknown;
    try {
      controller.createIncident();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.CONDUCT_INTAKE_LEGACY_RETIRED,
    );
  });

  it('no DELETE route remains on any legacy discipline controller', () => {
    for (const ctrl of [
      DisciplinaryController,
      DisciplinaryActionsController,
      DisciplinaryHearingsController,
      DisciplinarySanctionsController,
      DisciplinaryCounselingController,
    ]) {
      expect(Object.getOwnPropertyNames(ctrl.prototype).length).toBeGreaterThan(
        0,
      );
      for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
        const handler = (ctrl.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler);
        expect(method).not.toBe(RequestMethod.DELETE);
      }
    }
  });
});

describe('FR-020 conduct throttle class', () => {
  const limitOf = (handler: unknown) =>
    Reflect.getMetadata('THROTTLER:LIMITlong', handler as object);

  it('exports the spec limits on the shared long (60 s) tier', () => {
    expect(CONDUCT_INTAKE_THROTTLE).toEqual({
      long: { limit: 10, ttl: 60_000 },
    });
    expect(CONDUCT_MUTATION_THROTTLE).toEqual({
      long: { limit: 30, ttl: 60_000 },
    });
    expect(CONDUCT_READ_THROTTLE).toEqual({ long: { limit: 60, ttl: 60_000 } });
  });

  it('applies intake, mutation and read classes to the routes', () => {
    expect(limitOf(ConductIntakeController.prototype.recordAllegation)).toBe(
      10,
    );
    expect(limitOf(DisciplinaryController.prototype.findAllIncidents)).toBe(60);
    expect(limitOf(DisciplinaryController.prototype.updateIncident)).toBe(30);
    expect(
      limitOf(DisciplinarySanctionsController.prototype.createSanction),
    ).toBe(30);
    expect(limitOf(DisciplinaryCounselingController.prototype.getStats)).toBe(
      60,
    );
  });

  it('per-school intake budget: over 200/24 h is a 429 with Retry-After', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL_A }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
      },
    };
    const rateLimit = {
      check: jest
        .fn()
        .mockResolvedValue({ allowed: false, current: 201, remaining: 0 }),
    };
    const res = { setHeader: jest.fn() };
    await expect(
      assertConductSchoolIntakeBudget(
        asPrisma(prisma),
        rateLimit as unknown as RateLimitService,
        res,
        TENANT,
        ACTOR,
        STUDENT,
      ),
    ).rejects.toThrow(ThrottlerException);
    expect(rateLimit.check).toHaveBeenCalledWith(
      `conduct-intake:${TENANT}:${SCHOOL_A}`,
      200,
      86_400,
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
  });

  it('an unknown student consumes no school budget (no existence oracle)', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
      },
    };
    const rateLimit = { check: jest.fn() };
    await assertConductSchoolIntakeBudget(
      asPrisma(prisma),
      rateLimit as unknown as RateLimitService,
      undefined,
      TENANT,
      ACTOR,
      STUDENT,
    );
    expect(rateLimit.check).not.toHaveBeenCalled();
  });

  it('retention execution stays denied until a per-tenant single-run guard exists', () => {
    const controller = new ConductRetentionController({} as never, {} as never);
    let thrown: unknown;
    try {
      controller.executeRun(
        {} as never,
        {
          user: { tenant_id: TENANT, sub: ACTOR },
        } as never,
      );
    } catch (error) {
      thrown = error;
    }
    expect((thrown as DomainException).code).toBe(
      ErrorCode.CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE,
    );
  });
});
