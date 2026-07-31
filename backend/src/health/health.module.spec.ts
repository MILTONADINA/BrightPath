import { HealthModule } from './health.module';

describe('HealthModule', () => {
  it('registers the student health controller and its providers', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      HealthModule,
    ) as Array<{
      name: string;
    }>;
    const providers = Reflect.getMetadata('providers', HealthModule) as Array<{
      name: string;
    }>;
    const imports = Reflect.getMetadata('imports', HealthModule) as Array<{
      name: string;
    }>;

    expect(controllers.map(({ name }) => name)).toContain(
      'HealthProfileController',
    );
    expect(providers.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['HealthProfileService', 'EncryptionService']),
    );
    expect(imports.map(({ name }) => name)).toContain('PrismaModule');
  });
});
