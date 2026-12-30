import { AdmissionsApplicationReadController } from './admissions-application-read.controller';

const req = { user: { tenant_id: 't1', sub: 'a1' } } as never;

describe('AdmissionsApplicationReadController', () => {
  const q = { list: jest.fn(), get: jest.fn(), reviewPacket: jest.fn() };
  const c = new AdmissionsApplicationReadController(q as never);
  beforeEach(() => jest.resetAllMocks());

  it('lists with tenant and actor identity', async () => {
    q.list.mockResolvedValue('page');
    const query = { organization_id: 'o1' } as never;
    await expect(c.list(req, query)).resolves.toBe('page');
    expect(q.list).toHaveBeenCalledWith('t1', 'a1', query);
  });

  it('gets one application scoped to the requested school', async () => {
    q.get.mockResolvedValue('app');
    await expect(
      c.get(req, 'app-1', { organization_id: 'o1' } as never),
    ).resolves.toBe('app');
    expect(q.get).toHaveBeenCalledWith('t1', 'a1', 'app-1', 'o1');
  });

  it('gets the reviewer packet scoped to the school', async () => {
    q.reviewPacket.mockResolvedValue('packet');
    await expect(
      c.reviewPacket(req, 'app-1', { organization_id: 'o1' } as never),
    ).resolves.toBe('packet');
    expect(q.reviewPacket).toHaveBeenCalledWith('t1', 'a1', 'app-1', 'o1');
  });

  it('rejects requests without identity', async () => {
    await expect(
      Promise.resolve().then(() =>
        c.list({ user: undefined } as never, {} as never),
      ),
    ).rejects.toThrow();
    expect(q.list).not.toHaveBeenCalled();
  });
});
