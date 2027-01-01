import { RestrictedFundStepUpGuard } from '../../finance/restricted-fund-access.helper';
import {
  appOver,
  named,
  staff,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  OTHER_TENANT,
} from '../../finance/restricted-fund-world.spec-helper';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  type Prover,
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
} from './G3.3.row-kit.spec-helper';

export const proveRestrictedFund: Prover = async (route) => {
  requireGuard(route, RestrictedFundStepUpGuard);
  const correct = /\/(approve|close|corrections)$/.test(route.binding);
  const duty = correct ? 'finance.fund.correct' : 'finance.fund.allocate';
  const grants = [staff, named(duty)];
  const { app, session } = await appOver({ grants });
  try {
    const guard = app.get(RestrictedFundStepUpGuard);
    const run = async (school = SCHOOL, support = false) => {
      const result = await outcome(() =>
        guard.canActivate(
          routeContext(route, {
            ...sessionRequest(route),
            user: {
              sub: PERSON,
              tenant_id: TENANT,
              sessionId: SESSION_ID,
              ...(support && { impersonationSessionId: 'support' }),
            },
            query: { organization_id: school },
            body: { organization_id: school },
          }),
        ),
      );
      return result.split(' ')[0];
    };
    const holder = await run();
    const sibling = await run(SIBLING);
    const support = await run(SCHOOL, true);
    session.factor = false;
    const missing = await run();
    session.factor = true;
    grants.splice(1);
    const revoked = await run();
    grants.push(named(duty, { tenant_id: OTHER_TENANT }));
    const foreign = await run();
    return {
      actual: { holder, sibling, support, missing, revoked, foreign },
      expected: {
        holder: 'ADMIT',
        sibling: '404',
        support: '403',
        missing: '403',
        revoked: '403',
        foreign: '403',
      },
    };
  } finally {
    await app.close();
  }
};
