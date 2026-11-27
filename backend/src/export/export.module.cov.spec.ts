import 'reflect-metadata';
import { ExportModule } from './export.module';
import { DataExportService } from './export.service';
import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { ProviderDataExchangeListController } from './provider-data-exchange-list.controller';
import { ProviderDataExchangeImportController } from './provider-data-exchange-import.controller';
import { ProviderDataExchangeExportService } from './provider-data-exchange-export.service';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_ISSUER,
  COHORT_EXPORT_POLICY,
  COHORT_EXPORT_SOURCES,
  UNDECIDED_COHORT_EXPORT_POLICY,
  UnavailableCohortExportArtifactStore,
  UnavailableCohortExportIssuer,
} from './cohort-export-ports';
import { COHORT_EXPORT_GRANTS } from '../common/capabilities/api-cohort-export.capabilities';

const providers: any[] = Reflect.getMetadata('providers', ExportModule);
const find = (token: unknown) =>
  providers.find((p) => p && typeof p === 'object' && p.provide === token);

describe('ExportModule wiring', () => {
  it('exposes only the legacy data export service', () => {
    expect(Reflect.getMetadata('exports', ExportModule)).toEqual([
      DataExportService,
    ]);
  });

  it('registers every exchange controller and service', () => {
    const controllers = Reflect.getMetadata('controllers', ExportModule);
    expect(controllers).toEqual(
      expect.arrayContaining([
        ProviderDataExchangeController,
        ProviderDataExchangeListController,
        ProviderDataExchangeImportController,
      ]),
    );
    expect(providers).toContain(ProviderDataExchangeExportService);
  });

  it('binds cohort export ports to refuse-by-default implementations', () => {
    expect(find(COHORT_EXPORT_POLICY).useValue).toBe(
      UNDECIDED_COHORT_EXPORT_POLICY,
    );
    expect(find(COHORT_EXPORT_GRANT_TABLE).useValue).toBe(COHORT_EXPORT_GRANTS);
    expect(find(COHORT_EXPORT_ARTIFACT_STORE).useClass).toBe(
      UnavailableCohortExportArtifactStore,
    );
    expect(find(COHORT_EXPORT_ISSUER).useClass).toBe(
      UnavailableCohortExportIssuer,
    );
  });

  it('collects the four sources, in injection order, through the factory', () => {
    const p = find(COHORT_EXPORT_SOURCES);
    expect(p.inject).toHaveLength(4);
    const a = {},
      b = {},
      c = {},
      d = {};
    expect(p.useFactory(a, b, c, d)).toEqual([a, b, c, d]);
    expect(p.useFactory(a, b, c, d)[2]).toBe(c);
  });
});
