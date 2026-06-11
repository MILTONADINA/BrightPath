import { AutomationWorkflowsController } from './automation-workflows.controller';

const USER = '22222222-2222-2222-2222-222222222222';
const WF = '33333333-3333-3333-3333-333333333333';
const req = { user: { sub: USER } } as never;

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
    expect(service.list).toHaveBeenCalledWith(USER);
  });

  it('toggle forwards the enabled flag', async () => {
    await controller.toggle(WF, { enabled: false }, req);
    expect(service.toggle).toHaveBeenCalledWith(USER, WF, false);
  });

  it('remove forwards workflow id + caller', async () => {
    await controller.remove(WF, req);
    expect(service.remove).toHaveBeenCalledWith(USER, WF);
  });

  it('create forwards the dto and caller sub', async () => {
    const dto = { name: 'WF', trigger_type: 'event' } as never;
    await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith(USER, dto);
  });

  it('update forwards the workflow id, dto and caller sub', async () => {
    const dto = { name: 'Renamed' } as never;
    await controller.update(WF, dto, req);
    expect(service.update).toHaveBeenCalledWith(USER, WF, dto);
  });

  it('listExecutions defaults the limit when none provided', async () => {
    await controller.listExecutions(WF, undefined, req);
    expect(executions.list).toHaveBeenCalledWith(USER, WF, 50);
  });

  it('listExecutions parses a numeric limit', async () => {
    await controller.listExecutions(WF, '25', req);
    expect(executions.list).toHaveBeenCalledWith(USER, WF, 25);
  });

  it('listExecutions falls back to 50 for a non-numeric limit', async () => {
    await controller.listExecutions(WF, 'abc', req);
    expect(executions.list).toHaveBeenCalledWith(USER, WF, 50);
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    await controller.list({} as never);
    expect(service.list).toHaveBeenCalledWith('');
  });
});
