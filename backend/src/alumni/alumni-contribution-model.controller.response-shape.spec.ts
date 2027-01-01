import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniContributionFinanceLinkController } from './alumni-contribution-finance-link.controller';
import {
  ALUMNUS,
  CTX,
  CURRENT,
  RELATIONSHIP,
  contributionWorld as world,
} from './alumni-contribution-shape.spec-helper';
import { linkFinanceContribution } from './alumni-finance-link.helper';
import { shapeAudit } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: a finance link publishes what linkFinanceContribution returns. */
describe('INV-CONTRACT-023 alumni contribution model responses match their published DTOs', () => {
  it('linkFinance: first write and the same intent replaying the link', async () => {
    const db = world();
    const deps = {
      prisma: db.prisma,
      audit: shapeAudit(),
      ports: {
        relationshipFacts: CURRENT,
        schoolCalendar: async () => ({
          timezone: 'Africa/Nairobi',
          timezone_calendar_version: 'tzdb-2025a/Africa/Nairobi',
        }),
        financeSettlement: async () => ({
          currency: 'KES',
          status: 'settled' as const,
          amount: '5000.00',
          settled_at: new Date('2026-04-10T06:15:00Z'),
        }),
        financeReference: async () => ({
          currency: 'KES',
          allocated_at: new Date('2026-04-11T06:15:00Z'),
        }),
      },
    };
    const body = {
      alumni_id: ALUMNUS,
      relationship_version_id: RELATIONSHIP,
      finance_settlement_id: '99999999-9999-4999-8999-999999999999',
      restricted_allocation_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      currency: 'KES',
      intent_id: 'link-intent',
    };
    const linked = await linkFinanceContribution(deps, CTX, body);
    const replayed = await linkFinanceContribution(deps, CTX, body);
    expect(replayed).toEqual(linked);
    for (const value of [linked, replayed]) {
      expect(
        routeResponseMismatches(
          AlumniContributionFinanceLinkController,
          'linkFinance',
          value,
        ),
      ).toEqual([]);
    }
  });
});
