/**
 * Feature 77 FR-038: a stored research answer is released again only to a
 * person still named at its school, with this session's second factor.
 */
import {
  campus,
  name,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import {
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import * as factor from '../auth/role-grants/session-second-factor';
import { UniversityResearchEthicsController } from './university-research-ethics.controller';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import {
  lockAndProveFactor,
  researchReplayView,
} from './research-act-fence.helper';

const family = 'university.research_ethics_approval';

describe('the stored answer of a research write', () => {
  const answer = { organization_id: SCHOOL, acted_by: PERSON };
  const view = researchReplayView(family);

  async function replay(proven: boolean, cached: object, named = true) {
    const at = campus();
    if (named) await name(at, PERSON);
    jest.spyOn(factor, 'sessionFactorProven').mockReturnValue(proven);
    return view(at.prisma, TENANT, cached);
  }
  afterEach(() => jest.restoreAllMocks());

  it('goes to the named person with a verified factor', async () => {
    await expect(replay(true, answer)).resolves.toEqual(answer);
  });

  it.each<[string, object, boolean]>([
    ['nobody named', answer, false],
    ['another school', { ...answer, organization_id: SIBLING }, true],
    ['no person on the answer', { organization_id: SCHOOL }, true],
  ])('refuses %s', async (_label, cached, named) => {
    await expect(replay(true, cached, named)).rejects.toMatchObject({
      response: { code: 'RESEARCH.AUTHORITY.MISSING' },
    });
  });

  it('asks for the second factor again', async () => {
    await expect(replay(false, answer)).rejects.toMatchObject({
      code: 'SECURITY.STEP_UP.REQUIRED',
      provenNoEffect: true,
    });
  });
});

describe('the four research writes (FR-038)', () => {
  const ethics = UniversityResearchEthicsController.prototype;
  const grants = UniversityResearchGrantsController.prototype;

  it.each<[string, object]>([
    ['recording an approval', ethics.recordApproval],
    ['revoking an approval', ethics.revokeApproval],
    ['issuing a grant', grants.createGrant],
    ['revoking a grant', grants.revokeGrant],
  ])('releases a stored answer through the live read: %s', (_act, handler) => {
    expect(
      Reflect.getMetadata('idempotency:replay-view', handler),
    ).toBeInstanceOf(Function);
  });

  it('marks a factor lost inside the transaction as proven no effect', async () => {
    const at = campus();
    at.factor.live = false;
    await expect(
      at.prisma.$transaction((tx) =>
        lockAndProveFactor(
          tx,
          { tenantId: TENANT, userId: PERSON, sessionId: 'session-1' },
          SCHOOL,
        ),
      ),
    ).rejects.toMatchObject({
      code: 'SECURITY.STEP_UP.REQUIRED',
      provenNoEffect: true,
    });
  });
});
