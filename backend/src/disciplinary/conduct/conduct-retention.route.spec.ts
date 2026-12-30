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
import { ConductRetentionController } from './conduct-retention.controller';
import { ConductLegalHoldService } from './conduct-legal-hold.service';
import { ConductRetentionRunService } from './conduct-retention-run.service';
import { ConductAggregateService } from './conduct-aggregate.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import {
  AggregateQueryDto,
  ExecuteRetentionPlanDto,
  PlaceLegalHoldDto,
} from '../dto/conduct-retention.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ErrorCode } from '../../common/errors/error-codes';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';

/**
 * FR-014 / US-60.8 — a legal hold wins over a retention plan, a separately
 * authorized operator runs one reviewed plan with an explicit state per copy,
 * and aggregates are suppressed below a configured threshold. Route-level tests
 * drive the real controller and services against an in-memory Prisma stub with
 * no update/delete (runs and holds are append-only).
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const OTHER_ORG = 'org-2';
const OPERATOR = 'operator-1';
const REVIEWER = 'reviewer-1';
const ITEM_A = '11111111-1111-4111-8111-111111111111';
const ITEM_B = '22222222-2222-4222-8222-222222222222';
const FOREIGN_ITEM = '33333333-3333-4333-8333-333333333333';
const RUN_INTENT = '44444444-4444-4444-8444-444444444444';
const HOLD_INTENT = '55555555-5555-4555-8555-555555555555';
const ORG_UUID = '66666666-6666-4666-8666-666666666666';

type Row = Record<string, unknown>;

const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(([k, v]) =>
    v !== null && typeof v === 'object' && 'in' in v
      ? (v.in as unknown[]).includes(row[k])
      : row[k] === v,
  );

function table(rows: Row[], name: string) {
  return {
    findFirst: jest.fn(
      async ({ where }: { where?: Row } = {}) =>
        rows.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
      rows.filter((r) => matches(r, where)),
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row = { id: `${name}-${rows.length + 1}`, ...data };
      rows.push(row);
      return row;
    }),
  };
}

function prismaWith(
  opts: {
    assignments?: Row[];
    holds?: Row[];
    policy?: Row | null;
    allegations?: Array<{ learner_status: string; _count: { _all: number } }>;
  } = {},
) {
  const runs: Row[] = [];
  const prisma = {
    user_roles: {
      findMany: jest.fn(async () => [{ role: 'admin', organization_id: ORG }]),
    },
    organizations: table(
      [
        { id: ORG, tenant_id: TENANT },
        { id: OTHER_ORG, tenant_id: TENANT },
      ],
      'org',
    ),
    profiles: table(
      [
        {
          id: REVIEWER,
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'active',
        },
        {
          id: 'retired-1',
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'inactive',
        },
      ],
      'profile',
    ),
    conduct_safety_assignments: table(
      opts.assignments ?? [
        {
          tenant_id: TENANT,
          organization_id: ORG,
          user_id: OPERATOR,
          capability: 'conduct_retention_operator',
          revoked_at: null,
        },
      ],
      'assignment',
    ),
    conduct_evidence_items: table(
      [
        { id: ITEM_A, tenant_id: TENANT, organization_id: ORG },
        { id: ITEM_B, tenant_id: TENANT, organization_id: ORG },
        { id: FOREIGN_ITEM, tenant_id: TENANT, organization_id: OTHER_ORG },
      ],
      'item',
    ),
    conduct_legal_holds: table(opts.holds ?? [], 'hold'),
    conduct_retention_runs: table(runs, 'run'),
    conduct_policy_versions: {
      findFirst: jest.fn(async () =>
        opts.policy === undefined ? null : opts.policy,
      ),
    },
    conduct_allegations: {
      groupBy: jest.fn(async () => opts.allegations ?? []),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return { prisma, runs };
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductRetentionController],
    providers: [
      ConductLegalHoldService,
      ConductRetentionRunService,
      ConductAggregateService,
      ConductPolicyVersionService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(ConductRetentionController);
  const runs = moduleRef.get(ConductRetentionRunService);
  // FR-014 executor: feature 60's API contract admits 1 concurrent retention
  // run per tenant and no per-tenant single-run guard exists yet, so the route
  // is denied by default (asserted below). The executor behaviour is exercised
  // through the same server-derived identity the route would pass.
  return Object.assign(
    Object.create(controller) as ConductRetentionController,
    {
      runPlan: (dto: ExecuteRetentionPlanDto, req: Request) =>
        runs.execute(
          requireTenantId(req.user?.tenant_id),
          requireActorId(req.user?.sub),
          dto,
        ),
    },
  );
}

function requestFor(sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: TENANT, sub } };
  return req as Request;
}

const planDto = (overrides: Partial<ExecuteRetentionPlanDto> = {}) =>
  Object.assign(new ExecuteRetentionPlanDto(), {
    intent_id: RUN_INTENT,
    organization_id: ORG,
    reviewed_by: REVIEWER,
    legal_basis_ref: 'records-act-s12',
    steps: [
      { copy: 'evidence', action: 'purge', item_id: ITEM_A },
      { copy: 'backup', action: 'purge', item_id: ITEM_B },
      { copy: 'projection', action: 'seal', item_id: ITEM_B },
    ],
    ...overrides,
  });

const heldA = {
  tenant_id: TENANT,
  organization_id: ORG,
  item_id: ITEM_A,
};

describe('FR-014 retention route is denied until a per-tenant single-run guard exists', () => {
  it('refuses POST retention runs with CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE before any read or write', async () => {
    const { prisma, runs } = prismaWith();
    const controller = await build(prisma);
    let thrown: unknown;
    try {
      controller.executeRun(planDto(), requestFor(OPERATOR));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toMatchObject({
      code: ErrorCode.CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE,
    });
    expect(runs).toHaveLength(0);
  });
});

describe('FR-014 retention executor (route level)', () => {
  it('FR-014 runs one reviewed plan with an explicit state per copy, recorded with its audit row in one transaction', async () => {
    const { prisma, runs } = prismaWith();
    const controller = await build(prisma);

    const result = await controller.runPlan(planDto(), requestFor(OPERATOR));

    expect(result.outcomes).toEqual([
      {
        copy: 'evidence',
        item_id: ITEM_A,
        state: 'purged',
        ordinary_read_allowed: false,
      },
      {
        copy: 'backup',
        item_id: ITEM_B,
        state: 'exception_backup_pending',
        ordinary_read_allowed: false,
      },
      {
        copy: 'projection',
        item_id: ITEM_B,
        state: 'sealed',
        ordinary_read_allowed: false,
      },
    ]);
    // A backup copy cannot be purged in place: it is an explicit exception.
    expect(result.partial).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      executed_by: OPERATOR,
      reviewed_by: REVIEWER,
      legal_basis_ref: 'records-act-s12',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.retention.executed',
          school_id: ORG,
        }),
      }),
    );
  });

  it('FR-014 lets a legal hold win: the held copy is retained_held, the run is partial and nothing is destroyed', async () => {
    const { prisma } = prismaWith({ holds: [heldA] });
    const controller = await build(prisma);

    const result = await controller.runPlan(
      planDto({
        steps: [{ copy: 'evidence', action: 'purge', item_id: ITEM_A }],
      }),
      requestFor(OPERATOR),
    );

    expect(result.outcomes).toEqual([
      {
        copy: 'evidence',
        item_id: ITEM_A,
        state: 'retained_held',
        ordinary_read_allowed: true,
      },
    ]);
    expect(result.partial).toBe(true);
  });

  it('FR-014 refuses the whole run before any write when refuse_if_held names a held purge', async () => {
    const { prisma, runs } = prismaWith({ holds: [heldA] });
    const controller = await build(prisma);

    await expect(
      controller.runPlan(
        planDto({
          refuse_if_held: true,
          steps: [{ copy: 'evidence', action: 'purge', item_id: ITEM_A }],
        }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(runs).toHaveLength(0);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-014 refuses an operator with no retention assignment (403) and one assigned only to another school (404), writing nothing', async () => {
    const none = prismaWith({ assignments: [] });
    await expect(
      (await build(none.prisma)).runPlan(planDto(), requestFor(OPERATOR)),
    ).rejects.toThrow(ForbiddenException);
    expect(none.runs).toHaveLength(0);

    const elsewhere = prismaWith({
      assignments: [
        {
          tenant_id: TENANT,
          organization_id: OTHER_ORG,
          user_id: OPERATOR,
          capability: 'conduct_retention_operator',
          revoked_at: null,
        },
      ],
    });
    await expect(
      (await build(elsewhere.prisma)).runPlan(planDto(), requestFor(OPERATOR)),
    ).rejects.toThrow('School not found');
    expect(elsewhere.runs).toHaveLength(0);

    // A safety-authority assignment is another capability and does not authorize a run.
    const wrongCapability = prismaWith({
      assignments: [
        {
          tenant_id: TENANT,
          organization_id: ORG,
          user_id: OPERATOR,
          capability: 'conduct_safety_authority',
          revoked_at: null,
        },
      ],
    });
    await expect(
      (await build(wrongCapability.prisma)).runPlan(
        planDto(),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-014 separates the reviewer from the operator and requires an active reviewer of the school', async () => {
    const { prisma, runs } = prismaWith();
    const controller = await build(prisma);

    await expect(
      controller.runPlan(
        planDto({ reviewed_by: OPERATOR }),
        requestFor(OPERATOR),
      ),
    ).rejects.toMatchObject({ response: { code: 'SEPARATION_VIOLATION' } });
    await expect(
      controller.runPlan(
        planDto({ reviewed_by: 'retired-1' }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(runs).toHaveLength(0);
  });

  it('FR-014 answers 404 for an item of another school and for a school the caller holds no authority for', async () => {
    const { prisma, runs } = prismaWith();
    const controller = await build(prisma);

    await expect(
      controller.runPlan(
        planDto({
          steps: [{ copy: 'evidence', action: 'purge', item_id: FOREIGN_ITEM }],
        }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow('Evidence not found');
    await expect(
      controller.runPlan(
        planDto({ organization_id: OTHER_ORG }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(runs).toHaveLength(0);
  });

  it('FR-014 replays the same intent to one run and refuses the intent reused for another plan', async () => {
    const { prisma, runs } = prismaWith();
    const controller = await build(prisma);

    const first = await controller.runPlan(planDto(), requestFor(OPERATOR));
    const replay = await controller.runPlan(planDto(), requestFor(OPERATOR));
    expect(replay).toMatchObject({ id: first.id, replayed: true });
    expect(runs).toHaveLength(1);

    await expect(
      controller.runPlan(
        planDto({ legal_basis_ref: 'a-different-basis' }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-014 records a legal hold on an evidence item of the caller school, replay-safe, and hides a foreign item', async () => {
    const { prisma } = prismaWith();
    const controller = await build(prisma);
    const hold = Object.assign(new PlaceLegalHoldDto(), {
      intent_id: HOLD_INTENT,
      reason: 'Litigation hold',
    });

    const placed = await controller.placeHold(
      ITEM_A,
      hold,
      requestFor(OPERATOR),
    );
    expect(placed).toMatchObject({ evidence_id: ITEM_A, replayed: false });
    expect(prisma.conduct_legal_holds.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          item_id: ITEM_A,
          placed_by: OPERATOR,
        }),
      }),
    );
    expect(
      await controller.placeHold(ITEM_A, hold, requestFor(OPERATOR)),
    ).toMatchObject({ id: placed.id, replayed: true });
    expect(prisma.conduct_legal_holds.create).toHaveBeenCalledTimes(1);

    // The hold just placed makes a purge of that item retained_held.
    const run = await controller.runPlan(
      planDto({
        steps: [{ copy: 'evidence', action: 'purge', item_id: ITEM_A }],
      }),
      requestFor(OPERATOR),
    );
    expect(run.outcomes).toMatchObject([{ state: 'retained_held' }]);

    await expect(
      controller.placeHold(
        FOREIGN_ITEM,
        Object.assign(new PlaceLegalHoldDto(), {
          intent_id: RUN_INTENT,
          reason: 'x',
        }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow('Evidence not found');
  });

  it('FR-014 refuses an aggregate read until the school policy configures a threshold, then suppresses small cells and their complement', async () => {
    const cells = [
      { learner_status: 'alleged', _count: { _all: 3 } },
      { learner_status: 'under_review', _count: { _all: 10 } },
      { learner_status: 'dismissed', _count: { _all: 20 } },
    ];
    const unconfigured = prismaWith({ policy: null, allegations: cells });
    await expect(
      (await build(unconfigured.prisma)).learnerStatus(
        Object.assign(new AggregateQueryDto(), { organization_id: ORG }),
        requestFor(OPERATOR),
      ),
    ).rejects.toMatchObject({ response: { code: 'POLICY_MISSING' } });

    const configured = prismaWith({
      policy: {
        id: 'p1',
        organization_id: ORG,
        jurisdiction: 'ZA',
        effective_from: new Date(0),
        effective_until: null,
        appeal_window_days: 14,
        proof_standard: 'balance',
        aggregate_min_cell_size: 5,
      },
      allegations: cells,
    });
    const result = await (
      await build(configured.prisma)
    ).learnerStatus(
      Object.assign(new AggregateQueryDto(), { organization_id: ORG }),
      requestFor(OPERATOR),
    );
    // Differencing the total would reveal the one small cell, so the smallest
    // surviving cell is withheld with it.
    expect(result.cells).toEqual([
      { label: 'alleged', count: null },
      { label: 'under_review', count: null },
      { label: 'dismissed', count: 20 },
    ]);
    expect(configured.prisma.conduct_allegations.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: ORG },
      }),
    );

    await expect(
      (await build(configured.prisma)).learnerStatus(
        Object.assign(new AggregateQueryDto(), { organization_id: OTHER_ORG }),
        requestFor(OPERATOR),
      ),
    ).rejects.toThrow('School not found');
  });

  it('FR-014 validates the plan DTO: no steps, an unknown copy and a non-uuid school are refused', async () => {
    const valid = plainToInstance(ExecuteRetentionPlanDto, {
      intent_id: RUN_INTENT,
      organization_id: ORG_UUID,
      reviewed_by: ORG_UUID,
      legal_basis_ref: 'basis',
      steps: [{ copy: 'evidence', action: 'purge', item_id: ITEM_A }],
    });
    expect(await validate(valid)).toHaveLength(0);

    const bad = [
      { ...valid, steps: [] },
      { ...valid, steps: [{ copy: 'tape', action: 'purge', item_id: ITEM_A }] },
      { ...valid, organization_id: 'org-1' },
    ].map((x) => plainToInstance(ExecuteRetentionPlanDto, x));
    for (const dto of bad) {
      expect((await validate(dto)).length).toBeGreaterThan(0);
    }
  });
});
