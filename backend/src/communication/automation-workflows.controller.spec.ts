import { AutomationWorkflowsController } from './automation-workflows.controller';
import { ForbiddenException } from '@nestjs/common';

const USER = '22222222-2222-2222-2222-222222222222';
const TENANT = '11111111-1111-1111-1111-111111111111';
const WF = '33333333-3333-3333-3333-333333333333';
const AUTHORITY = { tenantId: TENANT, userId: USER };
const req = {
  user: { sub: USER, tenant_id: TENANT },
  organizationScope: { tenantWide: true, organizationIds: [] },
} as never;

describe('AutomationWorkflowsController', () => {
  let service: {
    list: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    toggle: jest.Mock;
    remove: jest.Mock;
  };
  let executions: { list: jest.Mock };
  let controller: AutomationWorkflowsController;

  beforeEach(() => {
    service = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: WF }),
      update: jest.fn().mockResolvedValue({ id: WF }),
      toggle: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    executions = { list: jest.fn().mockResolvedValue([]) };
    controller = new AutomationWorkflowsController(
      service as never,
      executions as never,
    );
  });

  it('list passes the caller sub', async () => {
    await controller.list(req);
    expect(service.list).toHaveBeenCalledWith(AUTHORITY);
  });

  it('toggle forwards the enabled flag', async () => {
    await controller.toggle(WF, { enabled: false }, req);
    expect(service.toggle).toHaveBeenCalledWith(AUTHORITY, WF, false);
  });

  it('remove forwards workflow id + caller', async () => {
    await controller.remove(WF, req);
    expect(service.remove).toHaveBeenCalledWith(AUTHORITY, WF);
  });

  it('create forwards the dto and caller sub', async () => {
    const dto = { name: 'WF', trigger_type: 'event' } as never;
    await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith(AUTHORITY, dto);
  });

  it('update forwards the workflow id, dto and caller sub', async () => {
    const dto = { name: 'Renamed' } as never;
    await controller.update(WF, dto, req);
    expect(service.update).toHaveBeenCalledWith(AUTHORITY, WF, dto);
  });

  it('listExecutions defaults the limit when none provided', async () => {
    await controller.listExecutions(WF, undefined, req);
    expect(executions.list).toHaveBeenCalledWith(AUTHORITY, WF, 50);
  });

  it('listExecutions parses a numeric limit', async () => {
    await controller.listExecutions(WF, '25', req);
    expect(executions.list).toHaveBeenCalledWith(AUTHORITY, WF, 25);
  });

  it('listExecutions falls back to 50 for a non-numeric limit', async () => {
    await controller.listExecutions(WF, 'abc', req);
    expect(executions.list).toHaveBeenCalledWith(AUTHORITY, WF, 50);
  });

  it('fails closed without an authenticated tenant-wide actor', () => {
    expect(() => controller.list({} as never)).toThrow(ForbiddenException);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('fails closed when a tenant-wide request lacks an actor or tenant identity', () => {
    expect(() =>
      controller.list({
        user: {},
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never),
    ).toThrow('Workflow actor and tenant are required');
    expect(service.list).not.toHaveBeenCalled();
  });

  it('denies every tenant-global workflow route to a school-scoped principal', async () => {
    const schoolScoped = {
      user: { sub: USER, tenant_id: TENANT },
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    } as never;
    expect(() => controller.list(schoolScoped)).toThrow(ForbiddenException);
    expect(() =>
      controller.create(
        { name: 'x', trigger_type: 'event' } as never,
        schoolScoped,
      ),
    ).toThrow(ForbiddenException);
    expect(() => controller.update(WF, {} as never, schoolScoped)).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.listExecutions(WF, undefined, schoolScoped),
    ).toThrow(ForbiddenException);
    await expect(
      controller.toggle(WF, { enabled: true }, schoolScoped),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.remove(WF, schoolScoped)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(service.list).not.toHaveBeenCalled();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.toggle).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
    expect(executions.list).not.toHaveBeenCalled();
  });
});
