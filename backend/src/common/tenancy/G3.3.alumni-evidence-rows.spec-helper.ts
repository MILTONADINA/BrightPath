/**
 * INV-TENANCY-099: the feature 49 governed evidence routes (J177 to J179),
 * admitted by a stored school capability (ledger BM-242). The school guard is
 * driven over a grant store that applies the where the backend sends. It
 * narrows the request scope to the schools of the grants; the service proves a
 * named school against that scope
 * (alumni-outcomes-stored-holder.repo-contract.test.ts).
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { AlumniEvidenceReceiptsController } from '../../alumni-outcomes/receipts/alumni-evidence-receipts.controller';
import { AlumniChaptersController } from '../../alumni-outcomes/alumni-chapters.controller';
import { AlumniInternationalController } from '../../alumni-outcomes/alumni-international.controller';
import { AlumniMetricsController } from '../../alumni-outcomes/alumni-metrics.controller';
import { AlumniOutcomeReportsController } from '../../alumni-outcomes/alumni-outcome-reports.controller';
import { AlumniGeographyEvidenceController } from '../../alumni-outcomes/alumni-geography-evidence.controller';
import { AlumniJourneyEvidenceController } from '../../alumni-outcomes/alumni-journey-evidence.controller';
import { AlumniMetricValuesEvidenceController } from '../../alumni-outcomes/alumni-metric-values-evidence.controller';
import { AlumniOutcomesActivationGuard } from '../../alumni-outcomes/alumni-outcomes-activation.guard';
import {
  adoptCarriedSnapshot,
  carrySnapshot,
  type RequestAuthorizationSnapshot,
} from '../../auth/request-authorization-snapshot.helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  TENANT_B,
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** Who the catalogue line of each handler is held by; null is nobody. */
interface Holding {
  readonly capability: string;
  readonly secondFactor: boolean;
}
const WRITE: Holding = {
  capability: 'alumni.outcomes.metric.activate',
  secondFactor: true,
};
const METRIC_READ: Holding = {
  capability: 'alumni.outcomes.metric.read',
  secondFactor: false,
};
const JOURNEY_READ: Holding = {
  capability: 'alumni.journeys.read',
  secondFactor: false,
};
const RETIRED_GEOGRAPHY_READ: Holding = {
  capability: 'alumni.outcomes.geography.read',
  secondFactor: false,
};

/** The other live feature 49 handlers; a handler not named here gets no row. */
const held = (capability: string, secondFactor = false): Holding => ({
  capability: `alumni.${capability}`,
  secondFactor,
});
const ROUTES = new Map<unknown, Record<string, Holding>>([
  [
    AlumniChaptersController,
    {
      create: held('chapters.create'),
      list: held('chapters.read'),
    },
  ],
  [
    AlumniMetricsController,
    {
      activate: WRITE,
      read: METRIC_READ,
    },
  ],
  [
    AlumniOutcomeReportsController,
    { freezeCohort: held('outcomes.cohort.freeze') },
  ],
  [AlumniInternationalController, { listJourneys: JOURNEY_READ }],
]);

const ACTS = ['submit', 'publish', 'list', 'read'] as const;

interface Attempt {
  extra?: Extra;
  proven?: boolean;
  tenant?: string;
  grant?: boolean;
  revoked?: boolean;
}

export const proveAlumniEvidence: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, AlumniOutcomesActivationGuard);
  requireGuard(route, StoredSchoolCapabilityGuard);
  const receipts = route.controller === AlumniEvidenceReceiptsController;
  const read = !receipts && ['list', 'read'].includes(route.handler.name);
  const live = ROUTES.get(route.controller)?.[route.handler.name];
  let holding = WRITE;
  if (read && route.controller === AlumniMetricValuesEvidenceController)
    holding = METRIC_READ;
  if (read && route.controller === AlumniJourneyEvidenceController)
    holding = JOURNEY_READ;
  if (read && route.controller === AlumniGeographyEvidenceController)
    holding = RETIRED_GEOGRAPHY_READ;
  if (live) holding = live;
  else if (ROUTES.has(route.controller))
    throw new Error(`${route.binding}: no row for this handler`);
  else if (receipts)
    requireHandler(
      route,
      AlumniEvidenceReceiptsController,
      'measures',
      'list',
      'enter',
      'verify',
    );
  else if (route.controller === AlumniGeographyEvidenceController)
    requireHandler(route, AlumniGeographyEvidenceController, ...ACTS);
  else if (route.controller === AlumniJourneyEvidenceController)
    requireHandler(route, AlumniJourneyEvidenceController, ...ACTS);
  else requireHandler(route, AlumniMetricValuesEvidenceController, ...ACTS);
  const declared = reflector.get<string[]>(
    'storedSchoolCapability',
    route.handler,
  );
  if (declared.join() !== holding.capability)
    throw new Error(`${route.binding}: declares ${declared.join()}`);

  const decide = async (attempt: Attempt = {}) => {
    const w = grantWorld();
    Object.assign(w.prisma, {
      profiles: {
        findFirst: () => Promise.resolve({ status: 'active' }),
      },
    });
    w.grant(TENANT_A, LEAF_A1, 'teacher');
    if (attempt.grant !== false) {
      w.prisma.access_grants.rows.push({
        id: 'named',
        tenant_id: attempt.tenant ?? TENANT_A,
        scope_kind: 'SCHOOL',
        organization_id: LEAF_A1,
        principal_id: PRINCIPAL_A1,
        role: null,
        delegable: false,
        operations: [holding.capability],
        mfa_condition: 'NONE',
        status: 'ACTIVE',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
      });
      if (attempt.revoked) w.revoke(TENANT_A, 'named');
    }
    const guard = await fromModule(StoredSchoolCapabilityGuard, w.prisma);
    const req: ReturnType<typeof sessionRequest> & {
      organizationScope?: { organizationIds: string[] };
    } = sessionRequest(route, attempt.extra);
    if (attempt.proven !== false) {
      // A copy: a snapshot is carried once, and IMPERSONATED is shared.
      const user = { ...(req.user as object) };
      Object.assign(req, { user });
      carrySnapshot(user, {
        kind: 'request',
        subjectId: PRINCIPAL_A1,
        mfa: { sessionProven: true },
      } as RequestAuthorizationSnapshot);
      adoptCarriedSnapshot(req);
    }
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join()}`,
    );
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    withoutSecondFactor: { proven: false },
    noNamedGrant: { grant: false },
    siblingNamed: { extra: { query: { organization_id: LEAF_A2 } } },
    foreignTenantGrant: { tenant: TENANT_B },
    impersonated: { extra: IMPERSONATED },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);

  const retired = holding === RETIRED_GEOGRAPHY_READ;
  const admit = retired ? '403' : `ADMIT:${LEAF_A1}`;
  const withoutFactor = holding.secondFactor
    ? '403 SECURITY.STEP_UP.REQUIRED'
    : admit;
  return {
    actual,
    expected: {
      positive: admit,
      withoutSecondFactor: withoutFactor,
      noNamedGrant: '403',
      siblingNamed: admit,
      foreignTenantGrant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
