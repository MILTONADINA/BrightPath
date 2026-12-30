import { RELEASE_OPERATION_CATALOGUE } from './release-operation-catalogue';
import {
  GATED_ROUTE_INVENTORY,
  gatedRouteInventoryDrift,
  uninventoriedPrototypes,
} from './release-route-inventory';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
const catalogue = RELEASE_OPERATION_CATALOGUE as unknown as Mutable<
  typeof RELEASE_OPERATION_CATALOGUE
>[number][];
const gated = GATED_ROUTE_INVENTORY as unknown as Mutable<
  typeof GATED_ROUTE_INVENTORY
>[number][];

describe('release route inventory drift detection', () => {
  it('is clean for the checked-in catalogue', () => {
    expect(uninventoriedPrototypes()).toEqual([]);
    expect(gatedRouteInventoryDrift()).toEqual([]);
  });

  it('reports a catalogued prototype that the inventory does not list', () => {
    const extra = {
      catalogue_operation_id: 'zz.proto.unlisted',
      prototype: true,
      path: '/zz',
      method: 'POST',
    };
    catalogue.push(extra as never);
    try {
      expect(uninventoriedPrototypes()).toEqual(['zz.proto.unlisted']);
    } finally {
      catalogue.splice(catalogue.indexOf(extra as never), 1);
    }
  });

  it('reports not-inventoried, route-mismatch, not-catalogued and ungated entries', () => {
    const extra = {
      catalogue_operation_id: 'zz.gated.missing',
      prototype: false,
      path: '/zz',
      method: 'POST',
    };
    catalogue.push(extra as never);
    const first = gated[0];
    const originalPath = first.path;
    const originalGuards = gated[1].guards;
    const orphan = {
      catalogue_operation_id: 'zz.orphan',
      method: 'POST',
      path: '/o',
      guards: ['ReleaseOperationGuard'],
    };
    gated.push(orphan as never);
    first.path = originalPath + '/drifted';
    (gated[1] as { guards: string[] }).guards = ['SomeOtherGuard'];
    try {
      const drift = gatedRouteInventoryDrift();
      expect(drift).toContain('zz.gated.missing: not inventoried');
      expect(drift).toContain(
        `${first.catalogue_operation_id}: route mismatch`,
      );
      expect(drift).toContain('zz.orphan: not catalogued');
      expect(drift).toContain(`${gated[1].catalogue_operation_id}: ungated`);
    } finally {
      catalogue.splice(catalogue.indexOf(extra as never), 1);
      gated.splice(gated.indexOf(orphan as never), 1);
      first.path = originalPath;
      (gated[1] as { guards: readonly string[] }).guards = originalGuards;
    }
    expect(gatedRouteInventoryDrift()).toEqual([]);
  });
});
