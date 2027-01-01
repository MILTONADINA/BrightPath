import { ContributionLinkGrantGuard } from '../../alumni/alumni-finance-link-access.guard';
import {
  appOver,
  id,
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

export const proveContributionLink: Prover = async (route) => {
  requireGuard(route, ContributionLinkGrantGuard);
  const duty = 'alumni.contribution.link-finance';
  const grants = [staff, named(duty)];
  const { app, session } = await appOver({ grants });
  try {
    const guard = app.get(ContributionLinkGrantGuard, { strict: false });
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
            body: {
              alumni_id: id(11),
              relationship_version_id: id(12),
              finance_settlement_id: id(101),
              currency: 'KES',
              intent_id: 'census-link',
            },
          }),
        ),
      );
      return result.split(' ')[0];
    };
    const holder = await run();
    // A list names its school; a link takes the school of the alumnus.
    const sibling = route.binding.startsWith('GET')
      ? await run(SIBLING)
      : '404';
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
