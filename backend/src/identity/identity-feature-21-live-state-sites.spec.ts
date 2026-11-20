import { Prisma } from '@prisma/client';
import {
  isRelationshipLive,
  RELATIONSHIP_STATES,
} from './learner-relationship.rules';
import { resolveLiveLearnerSet } from './learner-relationship-live-set.helper';
import { resolvePayerObligationItems } from './learner-relationship-payer-items.helper';
import {
  liveRelationshipExistsSql,
  narrowLearnersForPath,
  GUARDIAN_PATH_PROJECTION,
} from './learner-relationship-path-narrowing.helper';
import {
  GUARDIAN,
  L_A,
  ON,
  ORG1,
  T,
  USER,
} from './identity-relationship-store.spec-helper';

/**
 * BP-CAND-0111 FR-012 / BP-GUARDIAN-LINK-001 FR-018: the live-state filter is
 * duplicated in several read sites, so each site is proven on its own. Only
 * 'active' and 'narrowed' are live; 'disputed', 'superseded' and 'revoked'
 * grant nothing.
 */
const LIVE = ['active', 'narrowed'];
const AT = new Date('2026-06-01T00:00:00Z');
const FROM = new Date('2026-01-01T00:00:00Z');

describe('BP-CAND-0111 FR-012 live-state filter, one proof per site', () => {
  it('isRelationshipLive admits exactly active and narrowed', () => {
    const live = RELATIONSHIP_STATES.filter((state) =>
      isRelationshipLive(
        {
          learner_id: L_A,
          party_type: 'guardian',
          party_id: GUARDIAN,
          purpose: 'guardian',
          state,
          effective_from: FROM,
          effective_to: null,
        },
        AT,
      ),
    );
    expect([...live]).toEqual(LIVE);
  });

  it('live-set read queries exactly the live states', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    await resolveLiveLearnerSet(
      { learner_relationships: { findMany } } as never,
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        purpose: 'guardian',
        at: AT,
      },
    );
    expect(findMany.mock.calls[0][0].where.state).toEqual({ in: LIVE });
  });

  it('payer-items read queries exactly the live states', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    await resolvePayerObligationItems(
      { learner_relationships: { findMany } } as never,
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        at: AT,
      },
      ON,
    );
    expect(findMany.mock.calls[0][0].where.state).toEqual({ in: LIVE });
  });

  it('path-narrowing read queries exactly the live states', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const reader = {
      guardians: { findMany: jest.fn().mockResolvedValue([{ id: GUARDIAN }]) },
      organizations: { findMany: jest.fn().mockResolvedValue([]) },
      learner_relationships: { findMany },
    };
    await narrowLearnersForPath(
      reader as never,
      T,
      [ORG1],
      USER,
      [L_A],
      GUARDIAN_PATH_PROJECTION,
      { env: ON, at: AT },
    );
    expect(findMany.mock.calls[0][0].where.state).toEqual({ in: LIVE });
  });

  it('path-narrowing SQL form admits exactly the live states', () => {
    const sql = liveRelationshipExistsSql(
      T,
      Prisma.sql`s.id`,
      Prisma.sql`s.organization_id`,
      Prisma.sql`u.id`,
      GUARDIAN_PATH_PROJECTION,
      { env: ON, at: AT },
    );
    expect(sql.strings.join('?')).toContain(
      "rel.state IN ('active', 'narrowed')",
    );
  });
});
