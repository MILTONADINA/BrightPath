import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConductProtectiveMeasureController } from './conduct-protective-measure.controller';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import { PROTECTIVE_ACTIONS } from './conduct-protective-measure.policy';
import { intakeRequestDigest } from './conduct-intake.helper';
import { CreateProtectiveMeasureDto } from '../dto/conduct-protective-measure.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-002 / US-60.2 — an emergency protective measure is distinct, time-bounded,
 * owned by a named safety authority, escalates when overdue or expired, and is
 * never a finding or a sanction. Route-level tests drive the real controller and
 * service against a Prisma stub; the stub has no finding or sanction delegate.
 */
const INCIDENT_ID = '33333333-3333-4333-8333-333333333333';
const CLIENT_AUTHORITY_ID = '44444444-4444-4444-8444-444444444444';
const INTENT_ID = '55555555-5555-4555-8555-555555555555';
const ACTOR = 'user-1';

const hoursFromNow = (h: number) =>
  new Date(Date.now() + h * 3600_000).toISOString();

const validDto = (): CreateProtectiveMeasureDto =>
  Object.assign(new CreateProtectiveMeasureDto(), {
    intent_id: INTENT_ID,
    action: 'supervised_contact',
    reason_code: 'safety_interim',
    review_by: hoursFromNow(24),
    expires_at: hoursFromNow(48),
  });

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

function prismaWith(opts: {
  incident?: object | null;
  student?: object | null;
  replay?: object | null;
  rows?: object[];
  /** FR-002 safety capability: held for this school, elsewhere, or not at all. */
  safety?: 'same' | 'elsewhere' | 'none';
}) {
  const safety = opts.safety ?? 'same';
  const prisma = {
    // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: 'org-1' }]),
    },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.incident === undefined ? { student_id: 's1' } : opts.incident,
        ),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.student === undefined
            ? { id: 's1', organization_id: 'org-1' }
            : opts.student,
        ),
    },
    conduct_protective_measures: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      findMany: jest.fn().mockResolvedValue(opts.rows ?? []),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'pm-1',
        ...data,
      })),
    },
    // FR-002 independent reviews: none recorded unless a test adds one.
    conduct_measure_reviews: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_safety_assignments: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          safety === 'none' ? [] : [{ organization_id: 'org-1' }],
        ),
      findFirst: jest.fn(
        async ({ where }: { where: { organization_id?: string } }) => {
          if (where.organization_id !== undefined) {
            return safety === 'same' ? { id: 'sa-1' } : null;
          }
          return safety === 'none' ? null : { id: 'sa-2' };
        },
      ),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductProtectiveMeasureController],
    providers: [
      ConductProtectiveMeasureService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductProtectiveMeasureController);
}

describe('FR-002 emergency protective measure is not punishment (route level)', () => {
  it('records a measure and its audit row in one transaction, status active', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.record(
      INCIDENT_ID,
      validDto(),
      requestFor('tenant-1', ACTOR),
    );

    expect(result.status).toBe('active');
    expect(result.replayed).toBe(false);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.conduct_protective_measures.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          behavior_incident_id: INCIDENT_ID,
          safety_authority_id: ACTOR,
          created_by: ACTOR,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.protective_measure.recorded',
        }),
      }),
    );
  });

  it('refuses a punitive action at validation (suspension, expulsion)', async () => {
    for (const action of ['suspension', 'expulsion']) {
      const bad = plainToInstance(CreateProtectiveMeasureDto, {
        ...validDto(),
        action,
      });
      expect((await validate(bad)).length).toBeGreaterThan(0);
    }
  });

  it('refuses an action outside the least-restrictive list with a coded 422', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);
    const bypass = Object.assign(validDto(), { action: 'expulsion' });

    await expect(
      controller.record(INCIDENT_ID, bypass, requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
  });

  it('refuses a review-by after expiry before any write', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);
    const bad = Object.assign(validDto(), {
      review_by: hoursFromNow(72),
      expires_at: hoursFromNow(48),
    });

    await expect(
      controller.record(INCIDENT_ID, bad, requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
  });

  it('FR-002 refuses a client-supplied safety authority UUID at validation (400)', async () => {
    const forged = { ...validDto(), safety_authority_id: CLIENT_AUTHORITY_ID };
    const bad = plainToInstance(CreateProtectiveMeasureDto, forged);
    const errors = await validate(bad, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((e) => e.property)).toContain('safety_authority_id');
  });

  it('FR-002 derives the safety authority from the authenticated actor and checks the school capability', async () => {
    const prisma = prismaWith({ safety: 'same' });
    const controller = await build(prisma);

    const result = await controller.record(
      INCIDENT_ID,
      validDto(),
      requestFor('tenant-1', ACTOR),
    );

    expect(result.safety_authority_id).toBe(ACTOR);
    expect(prisma.conduct_safety_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: ACTOR,
          organization_id: 'org-1',
          capability: 'conduct_safety_authority',
          revoked_at: null,
        }),
      }),
    );
    expect(prisma.conduct_protective_measures.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ safety_authority_id: ACTOR }),
      }),
    );
  });

  it('FR-002 refuses an actor with no safety capability with 403 and no write', async () => {
    const prisma = prismaWith({ safety: 'none' });
    const controller = await build(prisma);

    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow('Safety capability required');
    expect(prisma.conduct_safety_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          capability: 'conduct_safety_authority',
        }),
      }),
    );
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-002 treats a learner in another school as not found (404) with no write', async () => {
    const prisma = prismaWith({ safety: 'elsewhere' });
    const controller = await build(prisma);

    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow('Incident not found');
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
  });

  it('denies an incident outside the caller tenant with no write', async () => {
    const prisma = prismaWith({ incident: null });
    const controller = await build(prisma);

    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-2', ACTOR)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
  });

  it('an intent replayed with the same request returns the stored measure', async () => {
    const dto = validDto();
    const digest = intakeRequestDigest({
      ...dto,
      incident_id: INCIDENT_ID,
      actor_id: ACTOR,
    });
    const stored = {
      id: 'pm-9',
      intent_id: INTENT_ID,
      request_digest: digest,
      action: 'supervised_contact',
      safety_authority_id: ACTOR,
      created_at: new Date(),
      review_by: new Date(dto.review_by),
      expires_at: new Date(dto.expires_at),
    };
    const prisma = prismaWith({ replay: stored });
    const controller = await build(prisma);

    const result = await controller.record(
      INCIDENT_ID,
      dto,
      requestFor('tenant-1', ACTOR),
    );

    expect(result.replayed).toBe(true);
    expect(result.id).toBe('pm-9');
    expect(prisma.conduct_protective_measures.create).not.toHaveBeenCalled();
  });

  it('an intent reused for a different request is refused with 409', async () => {
    const stored = {
      id: 'pm-9',
      intent_id: INTENT_ID,
      request_digest: 'f'.repeat(64),
      action: 'monitoring',
      safety_authority_id: ACTOR,
      created_at: new Date(),
      review_by: new Date(hoursFromNow(24)),
      expires_at: new Date(hoursFromNow(48)),
    };
    const controller = await build(prismaWith({ replay: stored }));

    await expect(
      controller.record(INCIDENT_ID, validDto(), requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(ConflictException);
  });

  it('lists one incident newest first with status, capped at 100', async () => {
    const prisma = prismaWith({
      rows: [
        {
          id: 'pm-1',
          action: 'monitoring',
          safety_authority_id: ACTOR,
          created_at: new Date(Date.now() - 3600_000),
          review_by: new Date(hoursFromNow(24)),
          expires_at: new Date(hoursFromNow(48)),
        },
      ],
    });
    const controller = await build(prisma);

    // The HTTP pipe refuses limit > 100 (FR-014); the service still clamps a
    // direct over-limit call to 100.
    const list = await controller.listForIncident(
      INCIDENT_ID,
      { limit: 500 },
      requestFor('tenant-1', ACTOR),
    );

    expect(list[0].status).toBe('active');
    expect(prisma.conduct_protective_measures.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });
});

describe('US-60.2 overdue or expired measures escalate for independent review', () => {
  it('lists only measures whose review is overdue or that have expired', async () => {
    const overdue = {
      id: 'pm-overdue',
      action: 'temporary_separation',
      safety_authority_id: ACTOR,
      created_at: new Date(Date.now() - 48 * 3600_000),
      review_by: new Date(Date.now() - 3600_000),
      expires_at: new Date(hoursFromNow(12)),
    };
    const expired = {
      id: 'pm-expired',
      action: 'monitoring',
      safety_authority_id: ACTOR,
      created_at: new Date(Date.now() - 72 * 3600_000),
      review_by: new Date(Date.now() - 48 * 3600_000),
      expires_at: new Date(Date.now() - 3600_000),
    };
    const prisma = prismaWith({ rows: [overdue, expired] });
    const controller = await build(prisma);

    const escalated = await controller.escalations(
      requestFor('tenant-1', ACTOR),
    );

    expect(escalated.map((m) => m.id).sort()).toEqual([
      'pm-expired',
      'pm-overdue',
    ]);
    expect(escalated.find((m) => m.id === 'pm-expired')?.status).toBe(
      'expired',
    );
    expect(escalated.find((m) => m.id === 'pm-overdue')?.status).toBe(
      'review_overdue',
    );
  });

  it('the approved action list holds no punitive action', () => {
    expect([...PROTECTIVE_ACTIONS].sort()).toEqual([
      'monitoring',
      'supervised_contact',
      'temporary_seat_change',
      'temporary_separation',
    ]);
  });
});

describe('CONDUCT-SCOPE-protective-measure list (FR-020): case school must be the caller school', () => {
  it('CONDUCT-SCOPE-protective-measure-list-B: a school-B reader cannot list a school-A case measures (404, no read)', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-2' },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.listForIncident(
        INCIDENT_ID,
        { limit: 10 },
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_protective_measures.findMany).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-protective-measure-list-A: a discipline reader at the case school lists them', async () => {
    const prisma = prismaWith({ rows: [] });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    const controller = await build(prisma);
    await controller.listForIncident(
      INCIDENT_ID,
      { limit: 10 },
      requestFor('tenant-1', ACTOR),
    );
    expect(prisma.conduct_protective_measures.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: 'org-1' }),
      }),
    );
  });
});
