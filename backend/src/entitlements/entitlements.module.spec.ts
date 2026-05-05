import { EntitlementsModule } from './entitlements.module';

describe('EntitlementsModule', () => {
  it('should be defined', () => {
    expect(EntitlementsModule).toBeDefined();
  });

  it('should be instantiable', () => {
    const instance = new EntitlementsModule();
    expect(instance).toBeInstanceOf(EntitlementsModule);
  });

  it('should have imports metadata', () => {
    const imports = Reflect.getMetadata('imports', EntitlementsModule);
    expect(imports).toBeDefined();
    expect(Array.isArray(imports)).toBe(true);
    const importNames = imports.map((i: any) =>
      typeof i === 'function' ? i.name : i?.module?.name,
    );
    expect(importNames).toContain('SupabaseModule');
    expect(importNames).toContain('PrismaModule');
  });

  it('should have controllers metadata', () => {
    const controllers = Reflect.getMetadata('controllers', EntitlementsModule);
    expect(controllers).toBeDefined();
    expect(controllers.length).toBeGreaterThanOrEqual(2);
    const names = controllers.map((c: any) => c.name);
    expect(names).toContain('EntitlementsController');
    expect(names).toContain('PlanTemplatesController');
  });

  it('should have providers metadata', () => {
    const providers = Reflect.getMetadata('providers', EntitlementsModule);
    expect(providers).toBeDefined();
    const names = providers.map((p: any) =>
      typeof p === 'function' ? p.name : p,
    );
    expect(names).toContain('EntitlementsService');
  });

  it('should export EntitlementsService', () => {
    const exports = Reflect.getMetadata('exports', EntitlementsModule);
    expect(exports).toBeDefined();
    const names = exports.map((e: any) =>
      typeof e === 'function' ? e.name : e,
    );
    expect(names).toContain('EntitlementsService');
  });
});
