/**
 * INV-TENANCY-099: the price-list and school-offer rows (FR-031, FR-034). The
 * route guard reads the live platform grant; the handler names the principal
 * and refuses an impersonated session. Services are doubles: the decision is
 * what is proven here, the documents are proven against the database.
 */
import {
  OPERATOR,
  grantStoreFake,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { PriceListController } from '../../platform-pricing/price-list.controller';
import { PriceListService } from '../../platform-pricing/price-list.service';
import { SchoolOfferController } from '../../platform-pricing/school-offer.controller';
import { SchoolOfferService } from '../../platform-pricing/school-offer.service';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  Extra,
  NAMES_SIBLING,
  Prover,
  SESSION_ID,
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
} from './G3.3.row-kit.spec-helper';
import { routeContext } from '../testing/app-module-routes.spec-helper';

const TARGET = '00000000-0000-4000-8000-0000000000f1';
const operator: Extra = { user: { sub: OPERATOR, sessionId: SESSION_ID } };

export const provePlatformPricing: Prover = async (route) => {
  requireGuard(route, PlatformOperatorGrantGuard);
  const db = grantStoreFake();
  const grant = seedOperator(db);
  const guard = await fromModule(PlatformOperatorGrantGuard, db);
  let principal = '';
  const reached = (actorId: string) => {
    principal = actorId;
    return Promise.resolve({});
  };
  const lists = await fromModule(PriceListController, {}, [
    {
      provide: PriceListService,
      useValue: {
        list: reached,
        inForce: reached,
        draft: reached,
        approve: reached,
      },
    },
  ]);
  const offers = await fromModule(SchoolOfferController, {}, [
    {
      provide: SchoolOfferService,
      useValue: { draft: reached, approve: reached },
    },
  ]);
  const isOffer = route.controller === SchoolOfferController;
  if (isOffer) requireHandler(route, SchoolOfferController, 'draft', 'approve');
  else
    requireHandler(
      route,
      PriceListController,
      'list',
      'inForce',
      'draft',
      'approve',
    );
  const decide = (extra: Extra) => {
    principal = '';
    const req = sessionRequest(route, extra) as never;
    return outcome(
      async () => {
        await guard.canActivate(routeContext(route, req));
        const dto = {} as never;
        switch (route.handler.name) {
          case 'list':
            return lists.list(dto, req);
          case 'inForce':
            return lists.inForce(req);
          case 'draft':
            return isOffer
              ? offers.draft(TARGET, dto, req)
              : lists.draft(dto, req);
          default:
            return isOffer
              ? offers.approve(TARGET, dto, req)
              : lists.approve(TARGET, dto, req);
        }
      },
      () => `ADMIT:${principal}`,
    );
  };
  const admit = `ADMIT:${OPERATOR}`;
  const actual: Record<string, string> = { positive: await decide(operator) };
  for (const [name, named] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide({ ...operator, ...named });
  // A school account of a tenant holds no platform grant.
  actual.tenantPrincipal = await decide({
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A, sessionId: SESSION_ID },
  });
  actual.impersonated = await decide({
    user: {
      sub: OPERATOR,
      sessionId: SESSION_ID,
      actorSub: ADMIN_A,
      impersonationSessionId: 'imp-1',
    },
  });
  actual.beforeRevocation = await decide(operator);
  db.platform_grant_revocations.rows.push({ grant_id: grant.id });
  actual.afterRevocation = await decide(operator);
  return {
    actual,
    expected: {
      positive: admit,
      ...same(Object.keys(NAMES_SIBLING), admit),
      tenantPrincipal: '403',
      impersonated: '403',
      beforeRevocation: admit,
      afterRevocation: '403',
    },
  };
};
