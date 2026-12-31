/**
 * PS-AC6: one pending row per route, bound to the compiled handler, refused
 * while no manifest admits it.
 */
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { TenantPlatformLifecycleController } from '../../domain-persistence/tenant-platform-lifecycle.controller';
import { PlatformController } from '../../platform/platform.controller';
import { PlatformRevenueController } from '../../platform/platform-revenue.controller';
import { PlatformSystemController } from '../../platform/platform-system.controller';
import { PlatformTenantsController } from '../../platform/platform-tenants.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { PLATFORM_OPERATOR_SCREEN_CATALOGUE_ENTRIES as ROWS } from './platform-operator-screens.entries';

const HANDLERS: [Type<unknown>, string][] = [
  [PlatformTenantsController, 'getTenantById'],
  [PlatformTenantsController, 'createTenant'],
  [PlatformTenantsController, 'updateTenant'],
  [PlatformTenantsController, 'getSubscriptionSummary'],
  [PlatformRevenueController, 'getDashboardTenants'],
  [PlatformRevenueController, 'getPaymentIssues'],
  [PlatformController, 'getQuotaBreaches'],
  [PlatformSystemController, 'getSystemHealth'],
  [TenantPlatformLifecycleController, 'status'],
];

function bindingOf([controller, name]: [Type<unknown>, string]): string {
  const found = Reflect.get(controller.prototype as object, name) as object;
  const prefix = Reflect.getMetadata(PATH_METADATA, controller) as string;
  const path = Reflect.getMetadata(PATH_METADATA, found) as string;
  const method = Reflect.getMetadata(METHOD_METADATA, found) as number;
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the platform operator screen catalogue rows (PS-AC6)', () => {
  it('binds each row to its compiled handler', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(HANDLERS.map(bindingOf));
  });

  it('is carried unchanged by the catalogue', () => {
    for (const row of ROWS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (each) => each.binding === row.binding,
        ),
      ).toEqual([row]);
  });

  it('refuses every row while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of ROWS)
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('passes the entry validator row by row', () => {
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
  });
});
