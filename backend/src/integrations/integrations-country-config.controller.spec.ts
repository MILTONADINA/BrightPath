import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsCountryConfigController } from './integrations-country-config.controller';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('IntegrationsCountryConfigController', () => {
  let controller: IntegrationsCountryConfigController;
  let service: { countryConfig: jest.Mock };

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  beforeEach(async () => {
    service = { countryConfig: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsCountryConfigController],
      providers: [
        { provide: IntegrationsCountryConfigService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsCountryConfigController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with req.user.sub (never the path param)', async () => {
    const config = { id: 'KE', name: 'Kenya', payment_gateways: [] };
    service.countryConfig.mockResolvedValue(config);

    const result = await controller.countryConfig(
      '11111111-1111-1111-1111-111111111111',
      req,
    );

    expect(service.countryConfig).toHaveBeenCalledWith('u1');
    expect(service.countryConfig).not.toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
    );
    expect(result).toEqual(config);
  });

  it('returns null when the service has no config', async () => {
    service.countryConfig.mockResolvedValue(null);
    const result = await controller.countryConfig(
      '22222222-2222-2222-2222-222222222222',
      req,
    );
    expect(result).toBeNull();
  });
});
