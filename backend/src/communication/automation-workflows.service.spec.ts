import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AutomationWorkflowsService } from './automation-workflows.service';

type PrismaMock = {
  profiles: { findUnique: jest.Mock };
  automation_workflows: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    deleteMany: jest.Mock;
  };
  workflow_executions: { updateMany: jest.Mock };
  $transaction: jest.Mock;
};

const TENANT = '11111111-1111-1111-1111-111111111111';
const USER = '22222222-2222-2222-2222-222222222222';
const WF = '33333333-3333-3333-3333-333333333333';

function makeRow(over: Record<string, unknown> = {}) {
  return {
    id: WF,
    tenant_id: TENANT,
    name: 'Welcome',
    description: null,
    trigger_type: 'event',
    trigger_config: { event: 'enrollment' },
    actions: [{ type: 'email', config: {} }],
    is_active: false,
    created_at: new Date('2026-01-01T00:00:00Z'),
    updated_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  };
}

describe('AutomationWorkflowsService', () => {
  let prisma: PrismaMock;
  let service: AutomationWorkflowsService;

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      automation_workflows: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
      workflow_executions: { updateMany: jest.fn() },
      $transaction: jest.fn((ops: unknown[]) => Promise.resolve(ops)),
    };
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    service = new AutomationWorkflowsService(prisma as never);
  });

  it('lists tenant-scoped, non-deleted workflows mapping is_active -> is_enabled', async () => {
    prisma.automation_workflows.findMany.mockResolvedValue([
      makeRow({
        is_active: true,
        run_count: 7,
        last_run_at: new Date('2026-02-03T04:05:06Z'),
      }),
    ]);
    const result = await service.list(USER);
    expect(prisma.automation_workflows.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
      }),
    );
    expect(result[0].is_enabled).toBe(true);
    expect(result[0].id).toBe(WF);
    expect(result[0].execution_count).toBe(7);
    expect(result[0].last_executed_at).toBe('2026-02-03T04:05:06.000Z');
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.list(USER)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates with tenant from JWT, never from input', async () => {
    prisma.automation_workflows.create.mockResolvedValue(makeRow());
    await service.create(USER, {
      name: 'Welcome',
      trigger_type: 'event' as never,
      is_enabled: true,
    });
    const arg = prisma.automation_workflows.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe(TENANT);
    expect(arg.data.is_active).toBe(true);
    expect(arg.data.created_by).toBe(USER);
  });

  it('update maps every supplied field after verifying the workflow', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue({ id: WF });
    prisma.automation_workflows.update.mockResolvedValue(
      makeRow({ name: 'Renamed', is_active: true }),
    );

    const result = await service.update(USER, WF, {
      name: 'Renamed',
      description: 'desc',
      trigger_type: 'schedule' as never,
      trigger_config: { cron: '0 0 * * *' },
      actions: [{ type: 'sms', config: {} }] as never,
      is_enabled: true,
    });

    const data = prisma.automation_workflows.update.mock.calls[0][0].data;
    expect(data.name).toBe('Renamed');
    expect(data.description).toBe('desc');
    expect(data.trigger_type).toBe('schedule');
    expect(data.trigger_config).toEqual({ cron: '0 0 * * *' });
    expect(data.actions).toEqual([{ type: 'sms', config: {} }]);
    expect(data.is_active).toBe(true);
    expect(result.name).toBe('Renamed');
  });

  it('update with an empty dto only stamps updated_at', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue({ id: WF });
    prisma.automation_workflows.update.mockResolvedValue(makeRow());

    await service.update(USER, WF, {});

    const data = prisma.automation_workflows.update.mock.calls[0][0].data;
    expect(data.name).toBeUndefined();
    expect(data.trigger_type).toBeUndefined();
    expect(data.is_active).toBeUndefined();
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('update throws NotFound for another tenant workflow', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue(null);
    await expect(
      service.update(USER, WF, { name: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.automation_workflows.update).not.toHaveBeenCalled();
  });

  it('resolveTenantFor exposes the resolved tenant for the caller', async () => {
    await expect(service.resolveTenantFor(USER)).resolves.toBe(TENANT);
  });

  it('toResponse defaults missing actions/config/timestamps safely', async () => {
    prisma.automation_workflows.findMany.mockResolvedValue([
      {
        id: WF,
        tenant_id: TENANT,
        name: 'Bare',
        description: undefined,
        trigger_type: 'event',
        trigger_config: null,
        actions: 'not-an-array',
        is_active: null,
        created_at: 'not-a-date',
        updated_at: undefined,
      },
    ]);

    const [row] = await service.list(USER);

    expect(row.description).toBeNull();
    expect(row.trigger_config).toEqual({});
    expect(row.actions).toEqual([]);
    expect(row.is_enabled).toBe(false);
    expect(row.execution_count).toBe(0);
    expect(row.last_executed_at).toBeNull();
    // non-Date created_at falls back to the supplied string;
    // undefined updated_at falls back to the epoch ISO string.
    expect(row.created_at).toBe('not-a-date');
    expect(row.updated_at).toBe(new Date(0).toISOString());
  });

  it('toggle flips is_active after verifying the workflow exists', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue({ id: WF });
    prisma.automation_workflows.update.mockResolvedValue(makeRow());
    await service.toggle(USER, WF, true);
    expect(prisma.automation_workflows.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: WF, tenant_id: TENANT },
      }),
    );
    expect(prisma.automation_workflows.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ is_active: true }),
    );
  });

  it('toggle throws NotFound for another tenant workflow', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue(null);
    await expect(service.toggle(USER, WF, true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('remove hard-deletes the workflow and cancels pending executions in a transaction', async () => {
    prisma.automation_workflows.findFirst.mockResolvedValue({ id: WF });
    await service.remove(USER, WF);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.workflow_executions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workflow_id: WF,
          tenant_id: TENANT,
          status: { in: ['pending', 'running'] },
        }),
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
    expect(prisma.automation_workflows.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: WF, tenant_id: TENANT } }),
    );
  });
});
