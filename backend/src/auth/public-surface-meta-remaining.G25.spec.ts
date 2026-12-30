import { ConfigService } from '@nestjs/config';
import { AppVersionController } from '../app-version/app-version.controller';
import { OrganizationReferenceController } from '../organization/organization-reference.controller';
import { HealthController } from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { CacheService } from '../cache/cache.service';
import { recordingBoundary } from './public-surface-recording.G25.spec-helper';

describe('G2.5 meta boundaries with no tenant data by construction', () => {
  it('version check accepts only configuration as its dependency and touches no tenant data', () => {
    expect(
      Reflect.getMetadata('design:paramtypes', AppVersionController),
    ).toEqual([ConfigService]);
    const controller = new AppVersionController(
      new ConfigService({
        APP_VERSION_ANDROID_CURRENT: '1.0.0',
        APP_VERSION_ANDROID_MINIMUM: '1.0.0',
        APP_STORE_URL_ANDROID:
          'https://play.google.com/store/apps/details?id=test',
      }),
    );
    expect(
      controller.versionCheck({ currentVersion: '1.0.0', platform: 'android' }),
    ).toEqual({
      currentVersion: '1.0.0',
      minimumVersion: '1.0.0',
      updateUrl: 'https://play.google.com/store/apps/details?id=test',
      isForceUpdate: false,
    });
  });

  it('organization locales and country presets have no dependency or tenant scope', () => {
    expect(
      Reflect.getMetadata(
        'design:paramtypes',
        OrganizationReferenceController,
      ) ?? [],
    ).toEqual([]);
    const controller = new OrganizationReferenceController();
    const locales = controller.getLocales();
    const countries = controller.getCountryPresets();
    expect(locales.length).toBeGreaterThan(0);
    expect(countries.length).toBeGreaterThan(0);
    for (const locale of locales) expect(locale.tenant_id).toBeNull();
    for (const country of countries)
      expect(country).not.toHaveProperty('tenant_id');
  });

  it('basic health invokes no database or cache operation', async () => {
    const db = await recordingBoundary();
    try {
      const cache: CacheService = Object.create(CacheService.prototype);
      const check = jest.spyOn(cache, 'isAvailable');
      const controller = new HealthController(
        db.prisma,
        cache,
        cronAuthenticationHealth,
      );
      expect(controller.getHealth()).toEqual({
        status: 'ok',
        timestamp: expect.any(String),
      });
      expect(check).not.toHaveBeenCalled();
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
    } finally {
      await db.close();
    }
  });
});
