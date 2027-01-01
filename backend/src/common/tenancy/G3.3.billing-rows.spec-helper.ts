/**
 * INV-TENANCY-099: the platform billing reads (feature 93 BPR-1/BPR-6). The
 * real route guard runs over the grant-store double, then the real handler asks
 * the roster duty before it reads. Ledger BM-402; no accepted review on file.
 */
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import type { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import type { BillingPeriodChoicesService } from '../../platform-billing/billing-period-choices.service';
import type { BillingPeriodReadService } from '../../platform-billing/billing-period-read.service';
import { PlatformBillingChoicesController } from '../../platform-billing/platform-billing-choices.controller';
import { PlatformBillingPeriodsController } from '../../platform-billing/platform-billing-periods.controller';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const OTHER = '3b000000-0000-4000-8000-00000000003b';

export const provePlatformBilling: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const rostered = new Set<string>([OPERATOR]);
  const sources = {
    holdsAsOperator: (who: string) => Promise.resolve(rostered.has(who)),
  } as unknown as AuthoritySourceResolver;
  let reads = 0;
  const read = () => {
    reads += 1;
    return Promise.resolve({ items: [], next_cursor: null });
  };
  const periods = new PlatformBillingPeriodsController(
    { list: read } as unknown as BillingPeriodReadService,
    sources,
  );
  const choices = new PlatformBillingChoicesController(
    { tenants: read, schools: read } as unknown as BillingPeriodChoicesService,
    sources,
  );
  const plain = route.controller === PlatformBillingPeriodsController;
  if (plain) requireHandler(route, PlatformBillingPeriodsController, 'list');
  else
    requireHandler(
      route,
      PlatformBillingChoicesController,
      'tenants',
      'schools',
    );

  const db = grantStoreFake();
  const grant = seedOperator(db, { operations: [] });
  const guard = await fromModule(PlatformOperatorGrantGuard, asPrisma(db));
  const decide = (
    user: { sub: string; actorSub?: string } = { sub: OPERATOR },
  ) => {
    reads = 0;
    return outcome(async () => {
      const req = { user };
      await guard.canActivate({
        switchToHttp: () => ({ getRequest: () => req }),
      } as never);
      const query = {} as never;
      if (plain) await periods.list(OTHER, OTHER, query, req as never);
      else if (route.handler.name === 'tenants')
        await choices.tenants(query, req as never);
      else await choices.schools(OTHER, query, req as never);
    }).then((answer) => `${answer} reads=${reads}`);
  };

  const actual: Record<string, string> = {
    positive: await decide(),
    noGrant: await decide({ sub: OTHER }),
    impersonated: await decide({ sub: OPERATOR, actorSub: OTHER }),
  };
  rostered.clear();
  actual.grantWithoutRoster = await decide();
  rostered.add(OPERATOR);
  grant.status = 'REVOKED';
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT reads=1',
      noGrant: '403 reads=0',
      impersonated: '403 reads=0',
      grantWithoutRoster: '403 reads=0',
      afterRevocation: '403 reads=0',
    },
  };
};
