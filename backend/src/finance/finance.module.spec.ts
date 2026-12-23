import { FinanceGovernanceController } from './finance-governance.controller';
import { FinanceGovernanceService } from './finance-governance.service';
import { FinanceModule } from './finance.module';
import { ProcurementGovernanceController } from './procurement-governance.controller';
import { ProcurementGovernanceService } from './procurement-governance.service';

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

  it('FR-031/FR-032/FR-035 registers both governance controllers and their services', () => {
    const controllers = Reflect.getMetadata('controllers', FinanceModule);
    const providers = Reflect.getMetadata('providers', FinanceModule);
    expect(controllers).toEqual(
      expect.arrayContaining([
        FinanceGovernanceController,
        ProcurementGovernanceController,
      ]),
    );
    expect(providers).toEqual(
      expect.arrayContaining([
        FinanceGovernanceService,
        ProcurementGovernanceService,
      ]),
    );
  });

  it('should include FeeStructuresService in providers', () => {
    const providers = Reflect.getMetadata('providers', FinanceModule);
    const providerNames = providers.map((p: any) =>
      typeof p === 'function' ? p.name : p,
    );
    expect(providerNames).toContain('FeeStructuresService');
  });
});
