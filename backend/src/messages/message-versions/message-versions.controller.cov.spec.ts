import { MessageVersionsController } from './message-versions.controller';
import { toMessageVersionDto } from './message-versions.service';

jest.mock('./message-versions.service', () => ({
  ...jest.requireActual('./message-versions.service'),
  toMessageVersionDto: jest.fn(),
}));

const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } };

describe('MessageVersionsController', () => {
  const svc = { edit: jest.fn(), retract: jest.fn(), history: jest.fn() };
  const ctrl = new MessageVersionsController(svc as never);
  beforeEach(() => {
    jest.resetAllMocks();
    (toMessageVersionDto as jest.Mock).mockImplementation((row, replayed) => ({
      row,
      replayed,
    }));
  });

  it('edit maps the dto to the service call and projects the version', async () => {
    svc.edit.mockResolvedValue({ version: { v: 1 }, replayed: true });
    const out = await ctrl.edit(
      'm1',
      { body: 'b', base_version: 2, intent_id: 'i' } as never,
      req,
    );
    expect(svc.edit).toHaveBeenCalledWith(
      'm1',
      { body: 'b', baseVersion: 2, intentId: 'i' },
      { id: 'user-1', tenantId: 'tenant-1' },
    );
    expect(out).toEqual({ row: { v: 1 }, replayed: true });
  });

  it('retract and history are tenant-scoped and accept the userId fallback', async () => {
    svc.retract.mockResolvedValue({ ok: 1 });
    svc.history.mockResolvedValue({ data: [] });
    const legacy = { user: { userId: 'user-9', tenant_id: 'tenant-9' } };
    await expect(
      ctrl.retract('m1', { intent_id: 'i' } as never, legacy),
    ).resolves.toEqual({ ok: 1 });
    expect(svc.retract).toHaveBeenCalledWith('m1', 'i', {
      id: 'user-9',
      tenantId: 'tenant-9',
    });
    const q = { limit: 5 } as never;
    await expect(ctrl.history('m1', q, req)).resolves.toEqual({ data: [] });
    expect(svc.history).toHaveBeenCalledWith('m1', q, {
      id: 'user-1',
      tenantId: 'tenant-1',
    });
  });

  it('rejects an unauthenticated request before touching the service', () => {
    expect(() => ctrl.retract('m1', {} as never, {})).toThrow();
    expect(svc.retract).not.toHaveBeenCalled();
  });
});
