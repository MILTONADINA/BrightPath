import { BadRequestException } from '@nestjs/common';
import { OfflineController } from './offline.controller';

describe('OfflineController', () => {
  let packs: {
    list: jest.Mock;
    create: jest.Mock;
    recordDownload: jest.Mock;
    logInstall: jest.Mock;
  };
  let controller: OfflineController;
  const req = (tenant?: string | null) =>
    ({ user: { sub: 'u1', tenant_id: tenant } }) as never;

  beforeEach(() => {
    packs = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'p1' }),
      recordDownload: jest.fn().mockResolvedValue(undefined),
      logInstall: jest.fn().mockResolvedValue(undefined),
    };
    controller = new OfflineController(packs as never);
  });

  it('rejects a request with no tenant context', () => {
    expect(() => controller.list(req(null))).toThrow(BadRequestException);
    expect(() => controller.list({ user: undefined } as never)).toThrow(
      BadRequestException,
    );
  });

  it('lists packs, forwarding the class filter', async () => {
    await controller.list(req('t1'), 'cls-1');
    expect(packs.list).toHaveBeenCalledWith('t1', 'cls-1');
  });

  it('creates a pack scoped to the JWT tenant', async () => {
    await controller.create(req('t1'), { name: 'X' });
    expect(packs.create).toHaveBeenCalledWith('t1', { name: 'X' });
  });

  it('records a download using the JWT user + tenant', async () => {
    const out = await controller.download(req('t1'), 'pack-1', {
      device_info: { device_id: 'd1' },
    });
    expect(packs.recordDownload).toHaveBeenCalledWith('t1', 'u1', 'pack-1', {
      device_id: 'd1',
    });
    expect(out).toEqual({ success: true });
  });

  it('logs a PWA install using the JWT user + tenant', async () => {
    const out = await controller.install(req('t1'), {
      device_info: { platform: 'android' },
      install_source: 'browser',
    });
    expect(packs.logInstall).toHaveBeenCalledWith('t1', 'u1', {
      platform: 'android',
    });
    expect(out).toEqual({ success: true });
  });
});
