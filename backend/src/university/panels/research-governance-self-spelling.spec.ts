/** Nobody decides about themselves (feature-30 FR-028), however the request
 * spells their id: a uuid has one value and the database ignores its case.
 */
import { Logger } from '@nestjs/common';
import {
  ids,
  lifecycleDatabase,
} from '../university-lifecycles-http.spec-helper';
import { universityTestContext } from '../university-test-context.spec-helper';
import { ResearchGovernanceService } from './research-governance.service';

// Hex letters: an all-digit id has only one spelling.
const self = 'abcdef12-3456-4789-abcd-ef1234567890';
const spellings = [self.toUpperCase(), 'AbCdEf12-3456-4789-aBcD-eF1234567890'];

describe('research governance self decision', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it.each(spellings)('refuses a decision about %s', async (spelling) => {
    const db = lifecycleDatabase();
    db.nominate('university.research_capabilities', self);
    db.tables.profiles.push({
      id: self,
      tenant_id: ids.tenant,
      status: 'active',
      archived_at: null,
    });
    // As the database answers: the membership matches either spelling.
    for (const user_id of [self, spelling])
      db.tables.user_roles.push({
        id: `role-${user_id}`,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        user_id,
      });
    const actor = universityTestContext(ids.tenant, self, 'admin', ids.school);
    await expect(
      new ResearchGovernanceService(db.prisma).decide(actor, {
        action: 'issue',
        organizationId: ids.school,
        subjectUserId: spelling,
        capability: 'research.ethics.approve',
        intentId: '80000000-0000-4000-8000-000000000009',
        reason: 'Institution recorded its decision',
        evidence: 'Independent review record',
        provenance: 'Institution register, item 1',
        validFrom: new Date('2099-01-02Z'),
        validTo: new Date('2099-02-01Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SELF_DECISION' },
    });
    expect(db.tables.research_governance_decisions ?? []).toEqual([]);
  });
});
