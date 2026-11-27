import { Test, TestingModule } from '@nestjs/testing';
import { MiscAdminController } from './misc-admin.controller';
import { MiscEmailWhitelistService } from './misc-email-whitelist.service';
import { MiscContractOverridesService } from './misc-contract-overrides.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscAdminController', () => {
  let controller: MiscAdminController;
  const whitelist = { list: jest.fn(), create: jest.fn(), remove: jest.fn() };
  const overrides = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscAdminController],
      providers: [
        { provide: MiscEmailWhitelistService, useValue: whitelist },
        { provide: MiscContractOverridesService, useValue: overrides },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscAdminController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listWhitelist delegates with the caller sub', () => {
    whitelist.list.mockReturnValue([]);
    expect(controller.listWhitelist({ limit: 25 }, user)).toEqual([]);
    expect(whitelist.list).toHaveBeenCalledWith('u1', { limit: 25 });
  });

  it('createWhitelist delegates with the dto', () => {
    whitelist.create.mockReturnValue({ id: 'w1' });
    const dto: any = { email: 'a@x.com' };
    expect(controller.createWhitelist(dto, user)).toEqual({ id: 'w1' });
    expect(whitelist.create).toHaveBeenCalledWith('u1', dto);
  });

  it('removeWhitelist delegates with the id', () => {
    whitelist.remove.mockReturnValue({ success: true });
    expect(controller.removeWhitelist('w1', user)).toEqual({ success: true });
    expect(whitelist.remove).toHaveBeenCalledWith('u1', 'w1');
  });

  it('listOverrides delegates the tenant filter', () => {
    overrides.list.mockReturnValue([]);
    expect(controller.listOverrides({ tenantId: 't9' } as any)).toEqual([]);
    expect(overrides.list).toHaveBeenCalledWith('t9');
  });

  it('createOverride delegates with the dto', () => {
    overrides.create.mockReturnValue({ id: 'o1' });
    const dto: any = { tenant_id: 't9' };
    expect(controller.createOverride(dto, user)).toEqual({ id: 'o1' });
    expect(overrides.create).toHaveBeenCalledWith('u1', dto);
  });

  it('updateOverride delegates the caller sub, id, target tenant and dto', () => {
    overrides.update.mockReturnValue({ id: 'o1' });
    const dto: any = { value: 5 };
    const target = { tenantId: 't9' };
    expect(controller.updateOverride('o1', target, dto, user)).toEqual({
      id: 'o1',
    });
    expect(overrides.update).toHaveBeenCalledWith('u1', 'o1', 't9', dto);
  });

  it('removeOverride delegates the caller sub, id and target tenant', () => {
    overrides.remove.mockReturnValue({ success: true });
    const target = { tenantId: 't9' };
    expect(controller.removeOverride('o1', target, user)).toEqual({
      success: true,
    });
    expect(overrides.remove).toHaveBeenCalledWith('u1', 'o1', 't9');
  });
});
