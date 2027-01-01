import { type ExecutionContext } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import {
  APPROVER,
  DRAFTER,
  dutySnapshot,
  SCHOOL,
  serviceHarness,
  STRANGER,
  TENANT,
} from './duty-rules.spec-helper';

type Step = 'draft' | 'approve' | 'publish';

const DENIED = {
  code: ErrorCode.ACCESS_AUTHORITY_DENIED,
  details: { reason: 'NOT_NAMED' },
};

function requestFor(
  step: Step,
  person: string,
  body: object = { organization_id: SCHOOL },
): ExecutionContext {
  const sessionId = 'session-1';
  const req = { user: { sub: person, tenant_id: TENANT, sessionId }, body };
  attachSnapshot(req, dutySnapshot(person, sessionId));
  return new ExecutionContextHost(
    [req],
    SchoolDutyRulesController,
    SchoolDutyRulesController.prototype[step],
  );
}

/** INV-SEC-276: standing is decided before the step-up guard is reached. */
describe('SchoolDutyRuleStandingGuard', () => {
  async function standingGuard() {
    const { service } = await serviceHarness();
    return new SchoolDutyRuleStandingGuard(service);
  }

  it.each([
    ['the named drafter', 'draft', DRAFTER],
    ['a named approver', 'approve', APPROVER],
    ['a named approver', 'publish', APPROVER],
  ] as const)('admits %s to %s', async (_who, step, person) => {
    const guard = await standingGuard();
    await expect(guard.canActivate(requestFor(step, person))).resolves.toBe(
      true,
    );
  });

  it.each([
    ['a person with no standing', 'draft', STRANGER],
    ['an approver who is not a drafter', 'draft', APPROVER],
    ['a person with no standing', 'approve', STRANGER],
  ] as const)('refuses %s at %s', async (_who, step, person) => {
    const guard = await standingGuard();
    await expect(
      guard.canActivate(requestFor(step, person)),
    ).rejects.toMatchObject(DENIED);
  });

  it.each([{}, { organization_id: 'not-a-school-id' }])(
    'refuses a body without a school id (%j)',
    async (body) => {
      const guard = await standingGuard();
      await expect(
        guard.canActivate(requestFor('draft', DRAFTER, body)),
      ).rejects.toMatchObject(DENIED);
    },
  );
});
