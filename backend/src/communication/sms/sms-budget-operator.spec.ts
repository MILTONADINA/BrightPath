import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../../auth/roles.decorator';
import { SmsBudgetService } from './sms-budget.service';
import { SmsBudgetController } from './sms-budget.controller';
import { SetSmsBudgetDto } from './dto/sms-budget.dto';
import {
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-BUDGET-001). The operator budget route
 * is driven through SmsBudgetService and SmsBudgetController with a Prisma stub.
 * Every query asserts the tenant predicate, and the budget row and its audit row
 * are written in one transaction.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OPERATOR = '44444444-4444-4444-8444-444444444444';
const BUDGET_INTENT = '5a1e2b3c-4d5e-4f60-8a71-920b3c4d5e6f';
const OTHER_INTENT = '6b2f3c4d-5e6f-4071-9b82-031c4d5e6f70';

function budgetDto(overrides: Partial<SetSmsBudgetDto> = {}): SetSmsBudgetDto {
  return {
    intent_id: BUDGET_INTENT,
    max_bytes_per_message: 320,
    max_segments_per_message: 2,
    period_segment_allowance: 500,
    ...overrides,
  };
}

interface HarnessOptions {
  latest?: Record<string, unknown> | null;
  replay?: Record<string, unknown> | null;
  readFails?: boolean;
}

function harness(options: HarnessOptions = {}) {
  const createdRows: Record<string, unknown>[] = [];
  const tx = {
    communication_sms_budget_policies: {
      findFirst: jest.fn(async (args: { where: Record<string, unknown> }) => {
        if ('intent_id' in args.where) return options.replay ?? null;
        return options.latest ?? null;
      }),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        createdRows.push(args.data);
        return { id: 'budget-row-1', effective_from: new Date(), ...args.data };
      }),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    communication_sms_budget_policies: {
      findFirst: jest.fn(async () => {
        if (options.readFails) throw new Error('db unavailable');
        return options.latest ?? null;
      }),
    },
  };
  const service = new SmsBudgetService(prisma as never);
  return { prisma, tx, service, createdRows };
}

describe('sms-budget.helper:findActiveSmsBudget', () => {
  it('reads the latest version scoped to the tenant', async () => {
    const { prisma, service } = harness({
      latest: {
        version: 4,
        max_bytes_per_message: 320,
        max_segments_per_message: 2,
        period_segment_allowance: 500,
      },
    });

    const result = await service.activeBudget(TENANT);

    expect(result.version).toBe(4);
    expect(
      prisma.communication_sms_budget_policies.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
        orderBy: { version: 'desc' },
      }),
    );
  });
});

describe('sms-budget.helper:SMS_BUDGET_NOT_CONFIGURED', () => {
  it('reports the registered code when no budget version exists', async () => {
    const { service } = harness({ latest: null });

    await expect(service.activeBudget(TENANT)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.activeBudget(TENANT)).rejects.toThrow(
      SMS_BUDGET_NOT_CONFIGURED,
    );
  });
});

describe('sms-budget.helper:SMS_BUDGET_UNAVAILABLE', () => {
  it('refuses rather than defaulting when the budget cannot be read', async () => {
    const { service } = harness({ readFails: true });

    await expect(service.activeBudget(TENANT)).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(service.activeBudget(TENANT)).rejects.toThrow(
      SMS_BUDGET_UNAVAILABLE,
    );
  });
});

describe('sms-budget.service:setBudget (BP-COMMS-SMS-BUDGET-001)', () => {
  it('appends version 1 and writes its audit row in the same transaction', async () => {
    const { prisma, tx, service, createdRows } = harness({ latest: null });

    const result = await service.setBudget(TENANT, OPERATOR, budgetDto());

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(createdRows[0]).toMatchObject({
      tenant_id: TENANT,
      version: 1,
      max_bytes_per_message: 320,
      max_segments_per_message: 2,
      period_segment_allowance: 500,
      intent_id: BUDGET_INTENT,
      actor_id: OPERATOR,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: OPERATOR,
        action: 'CREATE',
        resource_type: 'communication_sms_budget_policy',
        status: 'success',
      }),
    });
    expect(result.version).toBe(1);
  });

  it('appends the next version after the latest approved one', async () => {
    const { service, createdRows } = harness({
      latest: { version: 3 },
    });

    const result = await service.setBudget(TENANT, OPERATOR, budgetDto());

    expect(createdRows[0]).toMatchObject({ version: 4 });
    expect(result.version).toBe(4);
  });

  it('replays the same intent_id without writing a second version', async () => {
    const first = harness({ latest: null });
    await first.service.setBudget(TENANT, OPERATOR, budgetDto());
    const stored = first.createdRows[0];

    const replay = harness({ latest: { version: 1 }, replay: stored });
    const result = await replay.service.setBudget(
      TENANT,
      OPERATOR,
      budgetDto(),
    );

    expect(
      replay.tx.communication_sms_budget_policies.create,
    ).not.toHaveBeenCalled();
    expect(replay.tx.audit_logs.create).not.toHaveBeenCalled();
    expect(result.version).toBe(1);
  });

  it('refuses an intent_id reused for different limits', async () => {
    const { service, tx } = harness({
      replay: { version: 1, request_digest: 'a'.repeat(64) },
    });

    await expect(
      service.setBudget(
        TENANT,
        OPERATOR,
        budgetDto({ intent_id: OTHER_INTENT }),
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.communication_sms_budget_policies.create).not.toHaveBeenCalled();
  });
});

describe('sms-budget.controller: operator-only route (BP-COMMS-SMS-BUDGET-001)', () => {
  function controllerWith() {
    const budget = {
      activeBudget: jest.fn(async () => ({ version: 1 })),
      setBudget: jest.fn(async () => ({ version: 1 })),
    };
    return { budget, controller: new SmsBudgetController(budget as never) };
  }

  it('limits both routes to PLATFORM_ADMIN; school roles are refused', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, SmsBudgetController.prototype.set),
    ).toEqual([UserRole.PLATFORM_ADMIN]);
    expect(
      Reflect.getMetadata(ROLES_KEY, SmsBudgetController.prototype.active),
    ).toEqual([UserRole.PLATFORM_ADMIN]);
  });

  it('takes the tenant from the operator JWT, never from the body', async () => {
    const { budget, controller } = controllerWith();
    const body = {
      ...budgetDto(),
      tenant_id: '99999999-9999-4999-8999-999999999999',
    };

    await controller.set(
      body as SetSmsBudgetDto,
      {
        user: { sub: OPERATOR, tenant_id: TENANT },
      } as never,
    );

    expect(budget.setBudget).toHaveBeenCalledWith(TENANT, OPERATOR, body);
    expect(budget.setBudget.mock.calls[0][0]).toBe(TENANT);
  });

  it('refuses a request with no tenant in the JWT', () => {
    const { budget, controller } = controllerWith();

    expect(() =>
      controller.active({ user: { sub: OPERATOR } } as never),
    ).toThrow(ForbiddenException);
    expect(budget.activeBudget).not.toHaveBeenCalled();
  });
});
