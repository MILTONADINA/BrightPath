import { FinanceModule } from './finance.module';

// This is a module-metadata smoke test; loading the real reports controller
// pulls ExcelJS -> ESM-only uuid into Jest's CommonJS runtime and crashes before
// any assertion executes. Substitute only that controller so the finance module
// metadata can be verified without changing production wiring.
jest.mock('./finance-reports.controller', () => ({
  FinanceReportsController: class FinanceReportsController {},
}));

describe('FinanceModule', () => {
  it('should be defined', () => {
    expect(FinanceModule).toBeDefined();
  });

  it('should be instantiable', () => {
    const instance = new FinanceModule();
    expect(instance).toBeInstanceOf(FinanceModule);
  });

  it('should have controllers metadata', () => {
    const controllers = Reflect.getMetadata('controllers', FinanceModule);
    expect(controllers).toBeDefined();
    expect(Array.isArray(controllers)).toBe(true);
    expect(controllers.length).toBeGreaterThanOrEqual(1);
  });

  it('should have providers metadata', () => {
    const providers = Reflect.getMetadata('providers', FinanceModule);
    expect(providers).toBeDefined();
    expect(Array.isArray(providers)).toBe(true);
    expect(providers.length).toBeGreaterThanOrEqual(1);
  });

  it('should have exports metadata', () => {
    const exports = Reflect.getMetadata('exports', FinanceModule);
    expect(exports).toBeDefined();
    expect(Array.isArray(exports)).toBe(true);
    expect(exports.length).toBeGreaterThanOrEqual(1);
  });

  it('should export ReconciliationService', () => {
    const exports = Reflect.getMetadata('exports', FinanceModule);
    const exportNames = exports.map((e: any) =>
      typeof e === 'function' ? e.name : e,
    );
    expect(exportNames).toContain('ReconciliationService');
  });

  it('should include PaymentsService in providers', () => {
    const providers = Reflect.getMetadata('providers', FinanceModule);
    const providerNames = providers.map((p: any) =>
      typeof p === 'function' ? p.name : p,
    );
    expect(providerNames).toContain('PaymentsService');
  });

  it('should include FeeStructuresService in providers', () => {
    const providers = Reflect.getMetadata('providers', FinanceModule);
    const providerNames = providers.map((p: any) =>
      typeof p === 'function' ? p.name : p,
    );
    expect(providerNames).toContain('FeeStructuresService');
  });
});
