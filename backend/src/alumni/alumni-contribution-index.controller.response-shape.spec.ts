import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { listContributionFamilies } from './alumni-contribution-projection.helper';
import {
  ALUMNUS,
  CTX,
  RELATIONSHIP,
  SCHOOL,
  TENANT,
  contributionWorld as world,
} from './alumni-contribution-shape.spec-helper';

/** INV-CONTRACT-023: the family index publishes the page listContributionFamilies returns. */
describe('INV-CONTRACT-023 alumni contribution index responses match their published DTOs', () => {
  it('list: a page with a cursor, the last page, instants present and absent', async () => {
    const db = world();
    const instant = {
      kind: 'receipt',
      local_value: '2026-04-10T09:15:00',
      timezone_calendar_version: 'tzdb-2025a/Africa/Nairobi',
      source: 'finance_settlement',
    };
    db.seed('alumni_contribution_families', {
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
      leaf_organization_id: SCHOOL,
      family: 'finance',
      state: 'RECEIVED_SETTLED',
      relationship_version_id: RELATIONSHIP,
      finance_settlement_id: '99999999-9999-4999-8999-999999999999',
      alumni_contribution_instants: [instant],
    });
    db.seed('alumni_contribution_families', {
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
      leaf_organization_id: SCHOOL,
      family: 'engagement',
      state: 'OFFERED',
      relationship_version_id: null,
      finance_settlement_id: null,
      alumni_contribution_instants: [],
    });
    const deps = { prisma: db.prisma };
    const first = await listContributionFamilies(deps, CTX, ALUMNUS, {
      limit: 1,
    });
    const all = await listContributionFamilies(deps, CTX, ALUMNUS, {
      limit: 25,
    });
    expect(first.next_cursor).not.toBeNull();
    expect(all.next_cursor).toBeNull();
    expect(all.items[0].instants.receipt_at).not.toBeNull();
    for (const page of [first, all]) {
      expect(
        routeResponseMismatches(
          AlumniContributionIndexController,
          'list',
          page,
        ),
      ).toEqual([]);
    }
  });
});
