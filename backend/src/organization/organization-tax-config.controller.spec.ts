import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationTaxConfigController } from './organization-tax-config.controller';
import { OrganizationTaxConfigService } from './organization-tax-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SaveTaxConfigDto } from './dto/save-tax-config.dto';

describe('OrganizationTaxConfigController', () => {
  let controller: OrganizationTaxConfigController;
  const taxConfig = { getTaxConfig: jest.fn(), saveTaxConfig: jest.fn() };
  const user = (tenant_id?: string) => ({ sub: 'u1', tenant_id }) as any;

  const dto: SaveTaxConfigDto = {
    enabled: true,
    type: 'vat',
    rate: 16,
    includedInPrice: false,
    taxNumber: 'KRA1',
    displayOnInvoice: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationTaxConfigController],
      providers: [
        { provide: OrganizationTaxConfigService, useValue: taxConfig },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(OrganizationTaxConfigController);
  });

  it('reads the tax config with JWT tenant', () => {
    controller.getTaxConfig(user('t1'));
    expect(taxConfig.getTaxConfig).toHaveBeenCalledWith('u1', 't1');
  });

  it('saves the tax config with JWT tenant (never the body)', async () => {
    taxConfig.saveTaxConfig.mockResolvedValue({ ...dto });
    const res = await controller.saveTaxConfig(user('t1'), dto);
    expect(taxConfig.saveTaxConfig).toHaveBeenCalledWith(
      'u1',
      {
        enabled: true,
        type: 'vat',
        rate: 16,
        includedInPrice: false,
        taxNumber: 'KRA1',
        displayOnInvoice: true,
      },
      't1',
    );
    expect(res).toEqual(dto);
  });

  it('defaults a missing taxNumber to empty string', async () => {
    taxConfig.saveTaxConfig.mockResolvedValue({ ...dto, taxNumber: '' });
    await controller.saveTaxConfig(user('t1'), {
      ...dto,
      taxNumber: undefined,
    });
    expect(taxConfig.saveTaxConfig.mock.calls[0][1].taxNumber).toBe('');
  });

  it('throws NotFound when the service returns null', async () => {
    taxConfig.saveTaxConfig.mockResolvedValue(null);
    await expect(controller.saveTaxConfig(user('t1'), dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects both routes when tenant context is missing', async () => {
    expect(() => controller.getTaxConfig(user(undefined))).toThrow(
      BadRequestException,
    );
    await expect(
      controller.saveTaxConfig(user(undefined), dto),
    ).rejects.toThrow(BadRequestException);
    expect(taxConfig.getTaxConfig).not.toHaveBeenCalled();
    expect(taxConfig.saveTaxConfig).not.toHaveBeenCalled();
  });
});
