import { Test, TestingModule } from '@nestjs/testing';
import { MiscSecurityController } from './misc-security.controller';
import { MiscErrorLogsService } from './misc-error-logs.service';
import { MiscIpWhitelistService } from './misc-ip-whitelist.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('MiscSecurityController', () => {
  let controller: MiscSecurityController;
  const errorLogs = { list: jest.fn(), create: jest.fn(), resolve: jest.fn() };
  const ipWhitelist = {
    list: jest.fn(),
    create: jest.fn(),
    check: jest.fn(),
    remove: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscSecurityController],
      providers: [
        { provide: MiscErrorLogsService, useValue: errorLogs },
        { provide: MiscIpWhitelistService, useValue: ipWhitelist },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscSecurityController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listErrorLogs parses a numeric limit', () => {
    errorLogs.list.mockReturnValue([]);
    expect(controller.listErrorLogs({ limit: '25' } as any, user)).toEqual([]);
    expect(errorLogs.list).toHaveBeenCalledWith('u1', 25);
  });

  it('listErrorLogs defaults the limit when missing', () => {
    errorLogs.list.mockReturnValue([]);
    controller.listErrorLogs({} as any, user);
    expect(errorLogs.list).toHaveBeenCalledWith('u1', 100);
  });

  it('listErrorLogs falls back to 100 for a non-numeric limit', () => {
    errorLogs.list.mockReturnValue([]);
    controller.listErrorLogs({ limit: 'abc' } as any, user);
    expect(errorLogs.list).toHaveBeenCalledWith('u1', 100);
  });

  it('createErrorLog delegates with the dto', () => {
    errorLogs.create.mockReturnValue({ id: 'el1' });
    const dto: any = { message: 'boom' };
    expect(controller.createErrorLog(dto, user)).toEqual({ id: 'el1' });
    expect(errorLogs.create).toHaveBeenCalledWith('u1', dto);
  });

  it('resolveErrorLog delegates with the error id', () => {
    errorLogs.resolve.mockReturnValue({ resolved: true });
    expect(controller.resolveErrorLog('el1', user)).toEqual({ resolved: true });
    expect(errorLogs.resolve).toHaveBeenCalledWith('u1', 'el1');
  });

  it('listIps delegates to the ip whitelist service', () => {
    ipWhitelist.list.mockReturnValue([]);
    expect(controller.listIps(user)).toEqual([]);
    expect(ipWhitelist.list).toHaveBeenCalledWith('u1');
  });

  it('createIp delegates with the dto', () => {
    ipWhitelist.create.mockReturnValue({ id: 'ip1' });
    const dto: any = { ip: '1.2.3.4' };
    expect(controller.createIp(dto, user)).toEqual({ id: 'ip1' });
    expect(ipWhitelist.create).toHaveBeenCalledWith('u1', dto);
  });

  it('checkIp delegates the ip value', () => {
    ipWhitelist.check.mockReturnValue({ allowed: true });
    const dto: any = { ip: '1.2.3.4' };
    expect(controller.checkIp(dto, user)).toEqual({ allowed: true });
    expect(ipWhitelist.check).toHaveBeenCalledWith('u1', '1.2.3.4');
  });

  it('removeIp delegates with the id', () => {
    ipWhitelist.remove.mockReturnValue({ success: true });
    expect(controller.removeIp('ip1', user)).toEqual({ success: true });
    expect(ipWhitelist.remove).toHaveBeenCalledWith('u1', 'ip1');
  });

  it.each([
    'listErrorLogs',
    'createErrorLog',
    'resolveErrorLog',
    'listIps',
    'createIp',
    'checkIp',
    'removeIp',
  ] as const)(
    'does not advertise tenant-only %s to PLATFORM_ADMIN',
    (handler) => {
      const roles = new Reflector().get<string[]>(
        ROLES_KEY,
        MiscSecurityController.prototype[handler],
      );
      expect(roles).not.toContain(UserRole.PLATFORM_ADMIN);
    },
  );
});
