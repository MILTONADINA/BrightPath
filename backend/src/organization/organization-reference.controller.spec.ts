import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationReferenceController } from './organization-reference.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationReferenceController', () => {
  let controller: OrganizationReferenceController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationReferenceController],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationReferenceController>(
      OrganizationReferenceController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getLocales', () => {
    it('should return the supported locales', () => {
      const result = controller.getLocales();
      expect(result).toBeInstanceOf(Array);
      expect(result).toHaveLength(3);
      expect(result[0].locale_code).toBe('en');
      expect(result[0].is_default).toBe(true);
      // Global catalogue: no owning tenant, never an '' placeholder.
      expect(result.map((l) => l.tenant_id)).toEqual([null, null, null]);
      expect(result.map((l) => l.locale_code)).toEqual(['en', 'sw', 'fr']);
    });
  });

  describe('getCountryPresets', () => {
    it('should return the country presets', () => {
      const result = controller.getCountryPresets();
      expect(result).toBeInstanceOf(Array);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].country_code).toBe('KE');
      expect(result[0].currency).toBe('KES');
      expect(result.some((p) => p.country_code === 'NG')).toBe(true);
    });
  });
});
