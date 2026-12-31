/**
 * Feature 77 FR-029 through the real routes: the drafter never publishes their
 * own policy, the publisher never withdraws their own publication.
 */
import { randomUUID } from 'node:crypto';
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  IDS,
  researchGovernanceWorld,
} from '../testing/research-governance-world.spec-helper';

const validate = (app: INestApplication) =>
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));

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
  const world = await researchGovernanceWorld(validate);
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
