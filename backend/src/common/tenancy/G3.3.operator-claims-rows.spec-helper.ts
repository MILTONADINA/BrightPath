/**
 * INV-TENANCY-099: row of the operator's named-tenant claims read (feature 30
 * FR-052). The handler's tenant capability check decides it. The shipped
 * module's grant source is refused here as deny-all, and the positive path
 * binds a test source to that port only.
 */
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  DenyAllCohortProfilesCapabilityGrants,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileClaimsService } from '../../cohort-profiles/profile-claims.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const PLATFORM_OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};

export const proveOperatorClaimsRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, ProfileClaimsController, 'readTenant');
  const held = new Set([`${PRINCIPAL_A1}:${TENANT_A}`]);
  const source = {
    platformGranted: () => Promise.resolve(false),
    tenantGranted: (tenant: string, who: string) =>
      Promise.resolve(held.has(`${who}:${tenant}`)),
  };
  const decide = async (
    extra: Extra = PLATFORM_OPERATOR,
    tenantId: string = TENANT_A,
    production = false,
  ) => {
    let reads = 0;
    const access = await fromModule(CohortProfilesAccessService, {}, [
      production
        ? {
            provide: COHORT_PROFILE_CAPABILITY_GRANTS,
            useClass: DenyAllCohortProfilesCapabilityGrants,
          }
        : { provide: COHORT_PROFILE_CAPABILITY_GRANTS, useValue: source },
    ]);
    const controller = await fromModule(ProfileClaimsController, {}, [
      { provide: CohortProfilesAccessService, useValue: access },
      {
        provide: ProfileClaimsService,
        useValue: {
          claimsForTenant: () => {
            reads += 1;
            return Promise.resolve({});
          },
        },
      },
    ]);
    const req = sessionRequest(route, extra) as never;
    const answer = await outcome(() => controller.readTenant(req, tenantId));
    return `${answer} reads=${reads}`;
  };
  const actual: Record<string, string> = {
    productionSource: await decide(PLATFORM_OPERATOR, TENANT_A, true),
    positive: await decide(),
    anotherTenant: await decide(PLATFORM_OPERATOR, TENANT_B),
    tenantPrincipalNamingAnother: await decide(
      { user: { sub: ADMIN_A, tenant_id: TENANT_A } },
      TENANT_B,
    ),
    impersonated: await decide(IMPERSONATED),
    beforeRevocation: await decide(),
  };
  held.clear();
  actual.afterRevocation = await decide();
  const refused = `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED} reads=0`;
  return {
    actual,
    expected: {
      productionSource: refused,
      positive: 'ADMIT reads=1',
      anotherTenant: refused,
      tenantPrincipalNamingAnother: refused,
      impersonated: '403 reads=0',
      beforeRevocation: 'ADMIT reads=1',
      afterRevocation: refused,
    },
  };
};
