/**
 * Feature 77 FR-029 through the real routes: the drafter never publishes their
 * own policy, the publisher never withdraws their own publication.
 */
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  IDS,
  researchGovernanceWorld,
} from '../research-governance-world.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const DRAFT = 'university.research_policy.draft';
const PUBLISH = 'university.research_policy.publish';
const NAMED = approverOperation('decision_vocabularies');
const BASE = 'research-policies/decision_vocabularies';
const validFrom = new Date(Date.now() + 86_400_000).toISOString();

const scope = () => ({
  organization_id: IDS.school,
  programme_id: IDS.programme,
  intent_id: randomUUID(),
  reason: 'school review',
  evidence: [{ reference: 'minute 4', provenance: 'committee' }],
  valid_from: validFrom,
});

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

it('refuses the drafter publishing and the publisher withdrawing their own', async () => {
  const world = await researchGovernanceWorld();
  world.person('both', [DRAFT, PUBLISH, NAMED]);
  world.person('second', [PUBLISH, NAMED]);
  const draft = await world.post('both', `${BASE}/drafts`, {
    ...scope(),
    values: { labels: ['pass'] },
  });
  expect({ status: draft.status, body: draft.body }).toMatchObject({
    status: 200,
  });
  const publication = () => ({ ...scope(), draft_id: draft.body.id });
  const own = await world.post('both', `${BASE}/publications`, publication());
  expect(JSON.stringify(own.body)).toContain('RESEARCH.POLICY.SELF_APPROVAL');
  const published = await world.post(
    'second',
    `${BASE}/publications`,
    publication(),
  );
  expect(published.status).toBe(200);
  const withdraw = await world.post('second', `${BASE}/withdrawals`, {
    ...scope(),
    expected_head_id: published.body.id,
  });
  expect(JSON.stringify(withdraw.body)).toContain(
    'RESEARCH.POLICY.SELF_APPROVAL',
  );
  expect(world.rows('research_policy_events')).toHaveLength(2);
  await world.app.close();
});
it.each(['publications', 'withdrawals'])(
  'refuses %s when only the exact grant is lost at the lock, including replay',
  async (route) => {
    const world = await researchGovernanceWorld();
    try {
      world.person('author', [DRAFT]);
      world.person('publisher', [PUBLISH, NAMED]);
      world.person('closer', [PUBLISH, NAMED]);
      const draft = await world
        .post('author', `${BASE}/drafts`, {
          ...scope(),
          values: { labels: ['pass'] },
        })
        .expect(200);
      const publish = { ...scope(), draft_id: draft.body.id };
      const withdrawing = route === 'withdrawals';
      const body = withdrawing
        ? {
            ...scope(),
            expected_head_id: (
              await world
                .post('publisher', `${BASE}/publications`, publish)
                .expect(200)
            ).body.id,
          }
        : publish;
      const run = () =>
        world.post(
          withdrawing ? 'closer' : 'publisher',
          `${BASE}/${route}`,
          body,
        );
      const grants = world.rows('access_grants');
      const live = [...grants];
      const revoke = () => {
        grants.splice(
          0,
          grants.length,
          ...live.filter(
            (row) => !JSON.stringify(row.operations).includes(PUBLISH),
          ),
        );
      };
      world.atLock(revoke);
      const events = world.rows('research_policy_events');
      const count = events.length;
      await run().expect(403);
      expect(events).toHaveLength(count);
      world.atLock(() => {});
      grants.splice(0, grants.length, ...live);
      await run().expect(200);
      world.atLock(revoke);
      await run().expect(403);
      expect(events).toHaveLength(count + 1);
    } finally {
      await world.app.close();
    }
  },
);
