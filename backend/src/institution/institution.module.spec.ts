import { InstitutionModule } from './institution.module';

describe('InstitutionModule', () => {
  it('should be defined', () => {
    expect(InstitutionModule).toBeDefined();
  });

  it('should be instantiable', () => {
    const instance = new InstitutionModule();
    expect(instance).toBeInstanceOf(InstitutionModule);
  });

  it('should have imports metadata including PrismaModule', () => {
    const imports = Reflect.getMetadata('imports', InstitutionModule);
    expect(imports).toBeDefined();
    expect(Array.isArray(imports)).toBe(true);
    const importNames = imports.map((i: any) =>
      typeof i === 'function' ? i.name : i?.module?.name,
    );
    expect(importNames).toContain('PrismaModule');
  });

  it('should have controllers metadata', () => {
    const controllers = Reflect.getMetadata('controllers', InstitutionModule);
    expect(controllers).toBeDefined();
    expect(controllers.length).toBeGreaterThanOrEqual(1);
  });

  it('should have providers metadata with institution services', () => {
    const providers = Reflect.getMetadata('providers', InstitutionModule);
    expect(providers).toBeDefined();
    const names = providers.map((p: any) =>
      typeof p === 'function' ? p.name : p,
    );
    expect(names).toContain('PrePrimaryService');
    expect(names).toContain('PrimaryService');
    expect(names).toContain('JssService');
    expect(names).toContain('SecondaryService');
  });

  it('should export all institution services', () => {
    const exports = Reflect.getMetadata('exports', InstitutionModule);
    expect(exports).toBeDefined();
    const names = exports.map((e: any) =>
      typeof e === 'function' ? e.name : e,
    );
    expect(names).toContain('PrePrimaryService');
    expect(names).toContain('PrimaryService');
    expect(names).toContain('JssService');
    expect(names).toContain('SecondaryService');
  });
});
