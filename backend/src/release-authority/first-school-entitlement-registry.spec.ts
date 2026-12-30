import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { TenantSubscriptionTermsController } from '../tenancy-lifecycle/tenant-subscription-terms.controller';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';

const controllers = discoverReleaseControllers([
  TenantSubscriptionTermsController,
]);
const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  [
    'platform.tenant.subscription_activate',
    'platform.tenant.activation_offers_read',
  ].includes(entry.catalogue_operation_id),
);

it.each(entries)(
  'INV-AUTHZ-175 $catalogue_operation_id requires the exact installed tuple and deployment target',
  (entry) => {
    expect(entries).toHaveLength(2);
    const registry = buildExecutionRegistry(
      [entry],
      controllers,
      'test-target',
    );
    expect([...registry.definitions.values()]).toEqual([
      expect.objectContaining({
        operation_id: `backend:${entry.binding}`,
        kind: 'HTTP',
        scope_kind: 'PUBLICATION',
        authentication: 'USER',
        dependencies: [],
      }),
    ]);
    expect(buildExecutionRegistry([entry], controllers).definitions.size).toBe(
      0,
    );
    const changes: Partial<CatalogueEntry>[] = [
      { catalogue_operation_id: 'test.unlisted' },
      { binding: entry.binding.replace('/api/v1/', '/api/v2/') },
      { operation_class: 'RELEASE_CONTROL' },
      { scope_kind: 'CONTROL_PLANE' },
      { authentication_class: 'USER' },
    ];
    for (const change of changes) {
      expect(
        buildExecutionRegistry(
          [{ ...entry, ...change }],
          controllers,
          'test-target',
        ).definitions.size,
      ).toBe(0);
    }
  },
);
