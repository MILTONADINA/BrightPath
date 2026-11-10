import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsAppealController } from './admissions-appeal.controller';
import { AdmissionsAppealService } from './admissions-appeal.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { FileAppealDto, ResolveAppealDto } from './dto/appeal.dto';

// BP-APPLICATION-APPEAL-001 (FR-011, features/feature-04-admissions.md). Drives the
// real appeal controller and service against a Prisma double that enforces one
// PENDING appeal per decision and rolls back a failed transaction. An appeal never
// changes the decision, the application or any offer.

const TENANT = '10000000-0000-0000-0000-00000000f011';
const SCHOOL = '20000000-0000-0000-0000-00000000f011';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f012';
const APPLICATION = '30000000-0000-0000-0000-00000000f011';
const DECISION = '60000000-0000-0000-0000-00000000f011';
const FILER = '50000000-0000-0000-0000-00000000f011';
const DECIDER = '50000000-0000-0000-0000-00000000f012';
const REVIEWER = '50000000-0000-0000-0000-00000000f013';

type Row = Record<string, unknown>;

interface Seed {
  auditFails?: boolean;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_decisions: [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        decided_by: DECIDER,
        outcome: 'ADMIT',
        decision_version: 1,
        notice_state: 'PENDING',
        intent_id: 'intent-fr011-decision-01',
      },
    ],
    admission_appeals: [],
    admission_offers: [],
  };
  let nextId = 1;
  const delegate = (name: string) => ({
    findFirst: async (args: { where?: Row }) =>
      tables[name].find((row) => matches(row, args.where)) ?? null,
    create: async (args: { data: Row }) => {
      const pendingClash =
        name === 'admission_appeals' &&
        args.data.decision_id !== undefined &&
        tables[name].some(
          (row) =>
            row.decision_id === args.data.decision_id &&
            row.appeal_state === 'PENDING',
        );
      if (pendingClash) {
        throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      const row: Row = {
        id: `appeal-${nextId++}`,
        appeal_state: 'PENDING',
        resolution: null,
        resolved_at: null,
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...args.data,
      };
      tables[name].push(row);
      return row;
    },
    updateMany: async (args: { where?: Row; data: Row }) => {
      const targets = tables[name].filter((row) => matches(row, args.where));
      for (const row of targets) Object.assign(row, args.data);
      return { count: targets.length };
    },
  });
  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_decisions: delegate('admission_decisions'),
    admission_appeals: delegate('admission_appeals'),
    admission_offers: delegate('admission_offers'),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = JSON.stringify(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        Object.assign(tables, JSON.parse(snapshot) as Record<string, Row[]>);
        throw error;
      }
    },
  };
  const audit = {
    logAwait: jest
      .fn()
      .mockImplementation(() =>
        seed.auditFails
          ? Promise.reject(new Error('audit unavailable'))
          : Promise.resolve(undefined),
      ),
  };
  return { prisma, tables, audit };
}

function fileDto(
  intent: string,
  reason = 'Ground stated by the applicant',
): FileAppealDto {
  return Object.assign(new FileAppealDto(), {
    intent_id: intent,
    organization_id: SCHOOL,
    reason,
  });
}

function resolveDto(
  intent: string,
  resolution: 'CONFIRMED' | 'REFERRED' = 'CONFIRMED',
): ResolveAppealDto {
  return Object.assign(new ResolveAppealDto(), {
    intent_id: intent,
    organization_id: SCHOOL,
    resolution,
    reason: 'Independent review of the stated ground',
  });
}

function requestAs(actorId: string, tenantId = TENANT): Request {
  return { user: { sub: actorId, tenant_id: tenantId } } as Request;
}

async function buildController(seed: Seed = {}) {
  const double = createDouble(seed);
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsAppealController],
    providers: [
      AdmissionsAppealService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: double.audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsAppealController),
    double,
  };
}

async function denial(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a denial');
}

describe('BP-APPLICATION-APPEAL-001 (FR-011)', () => {
  it('files one PENDING appeal, writes audit, and leaves the decision row unchanged', async () => {
    const { controller, double } = await buildController();
    const decisionBefore = JSON.stringify(double.tables.admission_decisions);

    const view = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-file-01'),
    );

    expect(view).toMatchObject({
      decision_id: DECISION,
      application_id: APPLICATION,
      appeal_state: 'PENDING',
      resolution: null,
    });
    expect(double.tables.admission_appeals).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_APPEAL_FILED',
        aggregate_type: 'AdmissionAppeal',
        delivery_state: 'PENDING',
      }),
    ]);
    expect(JSON.stringify(double.tables.admission_decisions)).toBe(
      decisionBefore,
    );
    expect(double.tables.admission_offers).toHaveLength(0);
    expect(double.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        resourceType: 'AdmissionAppeal',
      }),
      expect.anything(),
    );
  });

  it('answers a foreign school with the same body as an unknown decision', async () => {
    const { controller, double } = await buildController();

    const foreign = await denial(
      controller.fileAppeal(requestAs(FILER), DECISION, {
        ...fileDto('intent-fr011-foreign-01'),
        organization_id: OTHER_SCHOOL,
      }),
    );
    const unknown = await denial(
      controller.fileAppeal(
        requestAs(FILER),
        '60000000-0000-0000-0000-00000000ffff',
        fileDto('intent-fr011-unknown-01'),
      ),
    );

    expect(foreign.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(foreign.message).toBe(unknown.message);
    expect(double.tables.admission_appeals).toHaveLength(0);
  });

  it('refuses a second pending appeal for the same decision and replays the first intent', async () => {
    const { controller, double } = await buildController();
    const first = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-dup-01'),
    );

    const replay = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-dup-01'),
    );
    const duplicate = await denial(
      controller.fileAppeal(
        requestAs(FILER),
        DECISION,
        fileDto('intent-fr011-dup-02'),
      ),
    );
    const changedReplay = await denial(
      controller.fileAppeal(
        requestAs(FILER),
        DECISION,
        fileDto('intent-fr011-dup-01', 'A different ground'),
      ),
    );

    expect(replay.id).toBe(first.id);
    expect(duplicate.code).toBe(ErrorCode.ADMISSIONS_APPEAL_DUPLICATE);
    expect(changedReplay.code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(double.tables.admission_appeals).toHaveLength(1);
  });

  it('denies the decision-maker as the resolver', async () => {
    const { controller } = await buildController();
    const appeal = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-decider-01'),
    );

    const attempt = await denial(
      controller.resolveAppeal(
        requestAs(DECIDER),
        appeal.id,
        resolveDto('intent-fr011-decider-resolve-01'),
      ),
    );

    expect(attempt.code).toBe(ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED);
  });

  it('denies the person who filed the appeal as the resolver', async () => {
    const { controller } = await buildController();
    const appeal = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-filer-01'),
    );

    const attempt = await denial(
      controller.resolveAppeal(
        requestAs(FILER),
        appeal.id,
        resolveDto('intent-fr011-filer-resolve-01'),
      ),
    );

    expect(attempt.code).toBe(ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED);
  });

  it('lets an independent reviewer resolve once, without rewriting the decision', async () => {
    const { controller, double } = await buildController();
    const appeal = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-resolve-01'),
    );
    const decisionBefore = JSON.stringify(double.tables.admission_decisions);

    const resolved = await controller.resolveAppeal(
      requestAs(REVIEWER),
      appeal.id,
      resolveDto('intent-fr011-resolve-02', 'REFERRED'),
    );

    expect(resolved).toMatchObject({
      id: appeal.id,
      appeal_state: 'RESOLVED',
      resolution: 'REFERRED',
    });
    expect(JSON.stringify(double.tables.admission_decisions)).toBe(
      decisionBefore,
    );
    expect(double.tables.admission_offers).toHaveLength(0);
    expect(double.audit.logAwait).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        resourceType: 'AdmissionAppeal',
      }),
      expect.anything(),
    );
  });

  it('refuses a second resolution of the same appeal', async () => {
    const { controller } = await buildController();
    const appeal = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-twice-01'),
    );
    await controller.resolveAppeal(
      requestAs(REVIEWER),
      appeal.id,
      resolveDto('intent-fr011-twice-02'),
    );

    const again = await denial(
      controller.resolveAppeal(
        requestAs(REVIEWER),
        appeal.id,
        resolveDto('intent-fr011-twice-03'),
      ),
    );

    expect(again.code).toBe(ErrorCode.ADMISSIONS_APPEAL_STATE_CONFLICT);
  });

  it('rolls the resolution back when the audit write fails', async () => {
    const { controller, double } = await buildController();
    const appeal = await controller.fileAppeal(
      requestAs(FILER),
      DECISION,
      fileDto('intent-fr011-audit-01'),
    );
    double.audit.logAwait.mockImplementation(() =>
      Promise.reject(new Error('audit unavailable')),
    );

    await expect(
      controller.resolveAppeal(
        requestAs(REVIEWER),
        appeal.id,
        resolveDto('intent-fr011-audit-02'),
      ),
    ).rejects.toThrow('audit unavailable');

    expect(double.tables.admission_appeals[0]).toMatchObject({
      appeal_state: 'PENDING',
      resolution: null,
    });
  });
});
