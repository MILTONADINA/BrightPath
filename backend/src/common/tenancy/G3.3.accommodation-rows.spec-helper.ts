/** INV-TENANCY-099: tertiary accommodation rows (feature 06 FR-017; J088, J104). */
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  EXAM_READ,
  HOUSING_READ,
} from '../capabilities/tertiary-accommodation.capabilities';
import {
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { TertiaryAccommodationGuard } from '../../tertiary-accommodation/tertiary-accommodation.guard';
import {
  DenyAllTertiaryAccommodationGrants,
  TertiaryAccommodationGrants,
} from '../../tertiary-accommodation/tertiary-accommodation.grants';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** The metadata key RequiresAccommodationCapability writes. */
const CAPABILITY_KEY = 'tertiaryAccommodationCapability';
const ADMIT_A1 = `ADMIT:${LEAF_A1}`;

interface Held {
  readonly tenant: string;
  readonly capability: string;
}

/**
 * The real TertiaryAccommodationGuard. The shipped grant source grants nothing
 * (OWNER-GRANT-001); the positive path binds a source holding exactly the
 * declared capability at A1 to that one port.
 */
export const proveAccommodation: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, TertiaryAccommodationGuard);
  const capability = reflector.getAllAndOverride<string>(CAPABILITY_KEY, [
    route.handler,
    route.controller,
  ]);
  if (!capability) throw new Error(`${route.binding}: undeclared`);
  // The two "either grant" declarations are asked of the source by name.
  const granted =
    capability === 'housing-view'
      ? HOUSING_READ
      : capability === 'exam-detail'
        ? EXAM_READ
        : capability;
  const held: Held[] = [];
  const granting: TertiaryAccommodationGrants = {
    schoolsWith: (tenant, principal, wanted) =>
      Promise.resolve(
        held
          .filter(
            (h) =>
              principal === PRINCIPAL_A1 &&
              h.tenant === tenant &&
              h.capability === wanted,
          )
          .map(() => LEAF_A1),
      ),
  };
  const decide = async (
    extra: Extra = {},
    source: TertiaryAccommodationGrants = granting,
  ) => {
    const guard = await fromModule(TertiaryAccommodationGuard, {}, [
      { provide: TertiaryAccommodationGrants, useValue: source },
    ]);
    const req = sessionRequest(route, extra) as ReturnType<
      typeof sessionRequest
    > & { organizationScope?: { organizationIds: string[] } };
    // A second factor proved in this session: the exam routes ask for one.
    attachSnapshot(req, {
      subjectId: req.user.sub,
      tenantId: req.user.tenant_id,
      assurance: 'aal2',
      revoked: false,
      userActive: true,
      tenantActive: true,
    } as never);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  held.push({ tenant: TENANT_B, capability: granted });
  const foreignTenant = await decide();
  held.splice(0, held.length, { tenant: TENANT_A, capability: granted });
  const actual: Record<string, string> = {
    productionGrants: await decide(
      {},
      new DenyAllTertiaryAccommodationGrants(),
    ),
    positive: await decide(),
    foreignTenant,
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = await decide(IMPERSONATED);
  actual.beforeRevocation = await decide();
  held.splice(0, held.length);
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      productionGrants: '403',
      positive: ADMIT_A1,
      foreignTenant: '403',
      ...same(Object.keys(NAMES_SIBLING), ADMIT_A1),
      impersonated: '403',
      beforeRevocation: ADMIT_A1,
      afterRevocation: '403',
    },
  };
};
