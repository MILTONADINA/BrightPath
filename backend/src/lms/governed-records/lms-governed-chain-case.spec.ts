/**
 * P5-42 verifier follow-up: a record id typed in another letter case names the
 * same chain, so a second plan cannot stand beside the first (FR-013.b).
 */
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import { LmsGovernedRecordsService } from './lms-governed-records.service';
import {
  CONTRIBUTION,
  DRAFTER,
  PLAN_KEY,
  PUBLISHER,
  SCHOOL,
  TENANT,
  governedWorld,
  planDraft,
} from './lms-governed-records.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const drafter = { tenantId: TENANT, schoolId: SCHOOL, personId: DRAFTER };
const publisher = { tenantId: TENANT, schoolId: SCHOOL, personId: PUBLISHER };
const plan = (planKey: string, intentId: string) =>
  planDraft({
    intentId,
    payload: {
      planKey,
      policyRef: 'policy-v1',
      items: [
        { kind: 'contribution', contributionId: CONTRIBUTION.toUpperCase() },
      ],
    },
  });

beforeEach(() => jest.mocked(writeAuditWithFact).mockReset());

it('keys one chain however the plan id is typed, and reads it in any case', async () => {
  const w = governedWorld();
  const service = new LmsGovernedRecordsService(
    w.prisma,
    w.authority,
    w.contributions,
  );
  const reads = new LmsGovernedRecordsReads(w.prisma, w.authority);
  const first = await service.draft(
    drafter,
    'discussion-retention',
    plan(PLAN_KEY, 'draft-1'),
  );
  expect(first).toMatchObject({ chainId: PLAN_KEY });
  await service.publish(publisher, 'discussion-retention', first.id, {
    intentId: 'publish-1',
  });
  await expect(
    service.draft(
      drafter,
      'discussion-retention',
      plan(PLAN_KEY.toUpperCase(), 'draft-2'),
    ),
  ).rejects.toMatchObject({
    response: { code: 'LMS.GOVERNED.BASE_VERSION_STALE' },
  });
  await expect(
    reads.current(publisher, 'discussion-retention', PLAN_KEY.toUpperCase()),
  ).resolves.toMatchObject({ chainId: PLAN_KEY, version: 1 });
});
