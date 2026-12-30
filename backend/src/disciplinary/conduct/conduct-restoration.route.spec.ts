import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConductRestorationController } from './conduct-restoration.controller';
import { ConductRestorationService } from './conduct-restoration.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { RecordRestorationDto } from '../dto/conduct-restoration.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-013 / US-60.6 — an overturned appeal decision is restored by a separate,
 * audited forward action. The restoration is one append-only record per
 * decision, replay-safe on intent, and never rewrites the finding, hearing,
 * sanction or academic or financial history. Route-level tests drive the real
 * controller and service against a Prisma stub.
 */
const APPEAL_ID = '77777777-7777-4777-8777-777777777777';
const DECISION_ID = 'dec-1';
const ORG_ID = 'org-1';
const INCIDENT_ID = '33333333-3333-4333-8333-333333333333';
const RESTORE_INTENT = '99999999-9999-4999-8999-999999999999';
const ACTOR = 'manager-1';
const REASONS = 'Finding overturned on appeal; learner record restored';

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

const dto = (overrides: Record<string, unknown> = {}) =>
  ({ intent_id: RESTORE_INTENT, reasons: REASONS, ...overrides }) as never;

function prismaWith(opts: {
  appeal?: object | null;
  decision?: object | null;
  replay?: object | null;
  existing?: object | null;
  createError?: unknown;
}) {
  const prisma = {
    // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: ORG_ID }]),
    },
    conduct_appeals: {
      findFirst: jest.fn().mockResolvedValue(
        opts.appeal === undefined
          ? {
              id: APPEAL_ID,
              organization_id: ORG_ID,
              behavior_incident_id: INCIDENT_ID,
            }
          : opts.appeal,
      ),
    },
    conduct_appeal_decisions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.decision === undefined
            ? { id: DECISION_ID, outcome: 'overturned', decided_at: new Date() }
            : opts.decision,
        ),
    },
    conduct_restorations: {
      findFirst: jest
        .fn()
        .mockImplementation(
          async ({ where }: { where: { intent_id?: string } }) => {
            if (where.intent_id !== undefined) return opts.replay ?? null;
            return opts.existing ?? null;
          },
        ),
      create: jest.fn(async ({ data }: { data: object }) => {
        if (opts.createError) throw opts.createError;
        return { id: 'restoration-1', recorded_at: new Date(), ...data };
      }),
    },
    // Protected history: the restoration path must never write these.
    disciplinary_sanctions: { update: jest.fn(), create: jest.fn() },
    disciplinary_hearings: { update: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductRestorationController],
    providers: [
      ConductRestorationService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductRestorationController);
}

describe('FR-013 restoration of an overturned appeal decision (route level)', () => {
  it('FR-013 records the restoration and its audit row in one transaction, touching no sanction or hearing', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.recordRestoration(
      APPEAL_ID,
      dto(),
      requestFor('tenant-1', ACTOR),
    );

    expect(result).toEqual({
      id: 'restoration-1',
      appeal_id: APPEAL_ID,
      replayed: false,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.conduct_restorations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: ORG_ID,
          appeal_id: APPEAL_ID,
          appeal_decision_id: DECISION_ID,
          intent_id: RESTORE_INTENT,
          recorded_by: ACTOR,
          reasons: REASONS,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.restoration.recorded',
          tenant_id: 'tenant-1',
          school_id: ORG_ID,
        }),
      }),
    );
    expect(prisma.disciplinary_sanctions.update).not.toHaveBeenCalled();
    expect(prisma.disciplinary_hearings.update).not.toHaveBeenCalled();
  });

  it('FR-013 refuses to restore an upheld decision with 422 and writes nothing', async () => {
    const prisma = prismaWith({
      decision: { id: DECISION_ID, outcome: 'upheld', decided_at: new Date() },
    });
    const controller = await build(prisma);

    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_restorations.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-013 refuses a restoration when no appeal decision exists yet', async () => {
    const prisma = prismaWith({ decision: null });
    const controller = await build(prisma);

    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow('Only an overturned appeal decision can be restored');
    expect(prisma.conduct_restorations.create).not.toHaveBeenCalled();
  });

  it('FR-013 replays the same intent to the same restoration and refuses the intent reused for another body', async () => {
    const digest = intakeRequestDigest({
      intent_id: RESTORE_INTENT,
      reasons: REASONS,
      appeal_id: APPEAL_ID,
      actor_id: ACTOR,
    });
    const replayed = prismaWith({
      replay: { id: 'restoration-1', request_digest: digest },
    });
    const replayController = await build(replayed);

    await expect(
      replayController.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).resolves.toEqual({
      id: 'restoration-1',
      appeal_id: APPEAL_ID,
      replayed: true,
    });
    expect(replayed.conduct_restorations.create).not.toHaveBeenCalled();
    expect(replayed.audit_logs.create).not.toHaveBeenCalled();

    const reused = prismaWith({
      replay: { id: 'restoration-1', request_digest: digest },
    });
    const reusedController = await build(reused);
    await expect(
      reusedController.recordRestoration(
        APPEAL_ID,
        dto({ reasons: 'a different body' }),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(ConflictException);
    expect(reused.conduct_restorations.create).not.toHaveBeenCalled();
  });

  it('FR-013 refuses a second restoration of the same decision with 409 and no second audit row', async () => {
    const prisma = prismaWith({
      createError: new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    });
    const controller = await build(prisma);

    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(ConflictException);
    expect(prisma.conduct_restorations.create).toHaveBeenCalledTimes(1);
  });

  it('FR-013 treats an appeal in another tenant as not found, with no write', async () => {
    const prisma = prismaWith({ appeal: null });
    const controller = await build(prisma);

    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-2', ACTOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_restorations.create).not.toHaveBeenCalled();
    expect(prisma.conduct_appeal_decisions.findFirst).not.toHaveBeenCalled();
  });

  it('FR-013 reports an overturn as pending until restored, then as restored with the decision kept', async () => {
    const pending = prismaWith({ existing: null });
    const pendingController = await build(pending);
    const before = await pendingController.restorationStatus(
      APPEAL_ID,
      requestFor('tenant-1', ACTOR),
    );
    expect(before.restoration).toBeNull();
    expect(before.restoration_pending).toBe(true);
    expect(before.decision?.outcome).toBe('overturned');

    const restored = prismaWith({
      existing: { id: 'restoration-1', recorded_at: new Date() },
    });
    const restoredController = await build(restored);
    const after = await restoredController.restorationStatus(
      APPEAL_ID,
      requestFor('tenant-1', ACTOR),
    );
    expect(after.restoration?.id).toBe('restoration-1');
    expect(after.restoration_pending).toBe(false);
    expect(after.decision?.id).toBe(DECISION_ID);
  });

  it('FR-013 validates the DTO: a non-UUID intent and an empty reason are refused', async () => {
    const errors = await validate(
      plainToInstance(RecordRestorationDto, {
        intent_id: 'not-a-uuid',
        reasons: '',
      }),
    );
    const fields = errors.map((e) => e.property).sort();
    expect(fields).toEqual(['intent_id', 'reasons']);
  });
});

describe('CONDUCT-SCOPE-restoration (FR-020): appeal school must be the caller school', () => {
  it('CONDUCT-SCOPE-restoration-B: a school-B discipline manager cannot record a restoration (404, no write)', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_restorations.create).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-restoration-ROLE: a teacher at the case school cannot record a restoration', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: ORG_ID },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.recordRestoration(
        APPEAL_ID,
        dto(),
        requestFor('tenant-1', ACTOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_restorations.create).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-restoration-A: a school-A discipline manager records it', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);
    const result = await controller.recordRestoration(
      APPEAL_ID,
      dto(),
      requestFor('tenant-1', ACTOR),
    );
    expect(result).toEqual(expect.objectContaining({ id: 'restoration-1' }));
  });
  it('CONDUCT-SCOPE-restoration-status-B: a school-B reader cannot read restoration status (404)', async () => {
    const prisma = prismaWith({ existing: null });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-2' },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.restorationStatus(APPEAL_ID, requestFor('tenant-1', ACTOR)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_appeal_decisions.findFirst).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-restoration-status-A: a discipline reader (teacher) at the case school reads status', async () => {
    const prisma = prismaWith({ existing: null });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: ORG_ID },
    ]);
    const controller = await build(prisma);
    const status = await controller.restorationStatus(
      APPEAL_ID,
      requestFor('tenant-1', ACTOR),
    );
    expect(status.appeal_id).toBe(APPEAL_ID);
  });
});
