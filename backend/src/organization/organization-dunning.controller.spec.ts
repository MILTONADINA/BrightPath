import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OrganizationDunningController } from './organization-dunning.controller';
import { OrganizationDunningService } from './organization-dunning.service';
import { DunningSettingsDto } from './dto/dunning-settings.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationDunningController', () => {
  let controller: OrganizationDunningController;
  const dunning = { getSettings: jest.fn(), upsertSettings: jest.fn() };
  const user = (tenant_id?: string) => ({ sub: 'u-1', tenant_id }) as any;
  const dto: DunningSettingsDto = {
    enabled: true,
    firstReminderDays: 7,
    secondReminderDays: 14,
    finalNoticeDays: 21,
    autoSuspendDays: 30,
    emailEnabled: true,
    smsEnabled: true,
    inAppEnabled: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationDunningController],
      providers: [{ provide: OrganizationDunningService, useValue: dunning }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(OrganizationDunningController);
  });

  it('reads settings scoped to the JWT tenant', async () => {
    dunning.getSettings.mockResolvedValue(dto);
    const res = await controller.getSettings(user('t1'));
    expect(dunning.getSettings).toHaveBeenCalledWith('t1');
    expect(res).toEqual(dto);
  });

  it('upserts settings scoped to the JWT tenant', async () => {
    dunning.upsertSettings.mockResolvedValue(dto);
    const res = await controller.updateSettings(user('t1'), dto);
    expect(dunning.upsertSettings).toHaveBeenCalledWith('t1', dto);
    expect(res).toEqual(dto);
  });

  it('rejects when the JWT carries no tenant on read', () => {
    expect(() => controller.getSettings(user(undefined))).toThrow(
      BadRequestException,
    );
  });

  it('rejects when the JWT carries no tenant on write', () => {
    expect(() => controller.updateSettings(user(undefined), dto)).toThrow(
      BadRequestException,
    );
  });
});
