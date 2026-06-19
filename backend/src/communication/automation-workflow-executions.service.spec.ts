import { NotFoundException } from '@nestjs/common';
import { AutomationWorkflowExecutionsService } from './automation-workflow-executions.service';

const TENANT = '11111111-1111-1111-1111-111111111111';
const USER = '22222222-2222-2222-2222-222222222222';
const WF = '33333333-3333-3333-3333-333333333333';

describe('AutomationWorkflowExecutionsService', () => {
  let prisma: { workflow_executions: { findMany: jest.Mock } };
  let workflows: {
    resolveTenantFor: jest.Mock;
    requireWorkflow: jest.Mock;
  };
  let service: AutomationWorkflowExecutionsService;

  beforeEach(() => {
    prisma = { workflow_executions: { findMany: jest.fn() } };
    workflows = {
      resolveTenantFor: jest.fn().mockResolvedValue(TENANT),
      requireWorkflow: jest.fn().mockResolvedValue(undefined),
    };
    service = new AutomationWorkflowExecutionsService(
      prisma as never,
      workflows as never,
    );
  });

  it('lists executions scoped to the tenant + workflow and maps fields', async () => {
    prisma.workflow_executions.findMany.mockResolvedValue([
      {
        id: 'e1',
        workflow_id: WF,
        status: 'completed',
        started_at: new Date('2026-01-02T00:00:00Z'),
        completed_at: new Date('2026-01-02T00:01:00Z'),
        trigger_data: { ok: true },
        error_message: null,
      },
    ]);
    const result = await service.list(USER, WF, 10);
    expect(workflows.requireWorkflow).toHaveBeenCalledWith(TENANT, WF);
    expect(prisma.workflow_executions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workflow_id: WF, tenant_id: TENANT },
        take: 10,
      }),
    );
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: 'e1',
        status: 'completed',
        result: { ok: true },
        error: null,
      }),
    );
  });

  it('maps null timestamps/status/result/error to safe defaults', async () => {
    prisma.workflow_executions.findMany.mockResolvedValue([
      {
        id: 'e2',
        workflow_id: WF,
        status: null,
        started_at: null,
        completed_at: null,
        trigger_data: null,
        error_message: undefined,
      },
    ]);

    const result = await service.list(USER, WF);

    expect(result[0]).toEqual({
      id: 'e2',
      workflow_id: WF,
      status: 'pending',
      triggered_at: null,
      completed_at: null,
      result: null,
      error: null,
    });
  });

  it('clamps the limit between 1 and 100', async () => {
    prisma.workflow_executions.findMany.mockResolvedValue([]);

    await service.list(USER, WF, 0); // below floor -> 1
    expect(prisma.workflow_executions.findMany.mock.calls[0][0].take).toBe(1);

    await service.list(USER, WF, 500); // above ceiling -> 100
    expect(prisma.workflow_executions.findMany.mock.calls[1][0].take).toBe(100);

    await service.list(USER, WF); // default -> 50
    expect(prisma.workflow_executions.findMany.mock.calls[2][0].take).toBe(50);
  });

  it('propagates NotFound from the workflow guard', async () => {
    workflows.requireWorkflow.mockRejectedValue(new NotFoundException());
    await expect(service.list(USER, WF)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
