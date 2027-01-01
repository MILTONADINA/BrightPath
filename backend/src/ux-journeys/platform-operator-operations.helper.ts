import {
  ROLE_CAPABILITIES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  holdsLivePlatformOperator,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';
import type { PublishedOperation } from '../common/graph-ux-journeys-policy-helper';
import {
  OperatorGrantPriceListAuthority,
  type PriceListCapability,
} from '../platform-pricing/price-list-authority';
import type { PrismaService } from '../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  NO_OPERATOR_SCREENS,
  OPERATOR_SCREEN_ALSO,
  OPERATOR_SCREEN_CAPABILITIES,
  operatorScreenWrites,
  type OperatorScreenAdmission,
} from './operator-screen-admission';

/**
 * INV-AUTHZ-044 / INV-AUTHZ-046: the operations a live platform-operator grant
 * admits, kept only for operations the surface actually publishes.
 *
 * A platform-operator grant is written PLATFORM scope with no tenant and no
 * organization (bootstrap-platform-operator CLI), and
 * schoolCapabilityGrants reads SCHOOL-scope rows only (and drops the
 * platform_operator role outright). So the operator's projection answered
 * nothing, and /platform-admin/platform-grants told the one principal that
 * holds BP-GRANT-ISSUE-001 in operator scope that management "is not available
 * for this account" (PlatformGrantsPage.tsx). The authority is the same live
 * grant the backend reads, never a role label; this only decides which of that
 * grant's operations the navigation may offer.
 */
export function platformOperatorOperations(
  client: RoleGrantClient,
  input: PlatformGrantQuestion,
): Promise<ReadonlySet<RoleCapability>> {
  return heldWithLiveGrant(client, input, ROLE_CAPABILITIES.platform_operator);
}

/**
 * INV-AUTHZ-344: the tenant-less PLATFORM scope answers the role operations and
 * the operator's own route operations. A tenant principal never asks this.
 */
export async function platformScopeOperations(
  client: RoleGrantClient,
  input: PlatformGrantQuestion,
  screens: OperatorScreenAdmission = NO_OPERATOR_SCREENS,
): Promise<ReadonlySet<string>> {
  const held = await heldWithLiveGrant<string>(client, input, [
    ...ROLE_CAPABILITIES.platform_operator,
    ...PLATFORM_ROUTE_OPERATION_IDS,
  ]);
  // J111: a screen whose route asks a stored duty is offered to its holder only.
  for (const [id, duty] of Object.entries(ROUTE_OPERATION_DUTIES)) {
    if (held.has(id) && !(await holdsStoredDuty(client, input, duty)))
      (held as Set<string>).delete(id);
  }
  // FR-094: an operator screen needs its roster entry besides the grant.
  const answered = new Set<string>();
  for (const id of held) {
    const capability = OPERATOR_SCREEN_CAPABILITIES[id];
    const also = OPERATOR_SCREEN_ALSO[id];
    if (
      !capability ||
      (await screens.wouldAdmit(input.principalId, capability)) ||
      (also && (await screens.wouldAdmit(input.principalId, also)))
    )
      answered.add(id);
  }
  return answered;
}

/** The stored operation a route's own check asks of the operator's grant. */
const ROUTE_OPERATION_DUTIES: Readonly<Record<string, PriceListCapability>> =
  Object.freeze({
    'platform.plan_entitlements.list': 'saas.catalog.manage',
  });

/** The route's own rule, asked as the route asks it; any failure hides the entry. */
async function holdsStoredDuty(
  client: RoleGrantClient,
  input: PlatformGrantQuestion,
  duty: PriceListCapability,
): Promise<boolean> {
  const authority = new OperatorGrantPriceListAuthority(
    client as unknown as PrismaService,
  );
  try {
    await authority.assert(input.principalId, duty);
    return true;
  } catch {
    return false;
  }
}

interface PlatformGrantQuestion {
  principalId: string;
  published: ReadonlySet<string>;
  now?: Date;
}

async function heldWithLiveGrant<Id extends string>(
  client: RoleGrantClient,
  input: PlatformGrantQuestion,
  candidates: readonly Id[],
): Promise<ReadonlySet<Id>> {
  const held = candidates.filter((id) => input.published.has(id));
  if (held.length === 0) return new Set();
  const operator = await holdsLivePlatformOperator(
    client,
    input.principalId,
    input.now ?? new Date(),
  );
  return operator ? new Set(held) : new Set();
}

/**
 * INV-AUTHZ-344: the operator's own route operations, which have no
 * role-catalogue row. Projection vocabulary only and never a requirement id:
 * each is published from the release's admission of its exact route.
 */
export const PLATFORM_ROUTE_OPERATION_IDS: readonly string[] = Object.freeze([
  'identity.platform_administrator.invitation_issue',
  // Feature 36 J091: the menu entry of /platform-admin/plan-features.
  'platform.plan_entitlements.list',
  'access.duty_rules.platform.draft_list',
  // operator claims and signals: J023–J027 menu vocabulary only; answered
  // per person by the roster and stored grant (operator-screen-admission.ts).
  'profile.claims.tenant_read',
  'profile.claims.check',
  'profile.budget.record',
  'profile.locale.evidence_submit',
  'profile.locale.admit',
  'ops.signal_inventory.draft',
  'ops.webhook_retention.manage',
  'ops.job_retention.manage',
  'ops.signal_inventory.approve',
  // feature 08 FR-011: the cohort membership screen.
  'release.cohort_membership.draft_list',
  // J056: answered by the roster and grant, as above.
  'platform.performance.read',
  // Feature 36 J111: the feature catalogue, answered per person by its duty.
  'platform.feature_catalogue.list',
  // P5-44: the country profile catalogue screen.
  'platform.country_profile.publish',
  // b0101 operator actions: menu vocabulary, answered by roster and grant.
  'release.manifest.read',
  'release.cohort.read',
  'release.manifest.draft',
  'release.manifest.admit',
  'release.manifest.transition',
  'saas.trial.start',
  'saas.suspend.apply',
  'saas.suspend.lift',
]);

/**
 * The route operations the release opens, asked one exact execution binding at
 * a time (the binding comes from the operation's release-catalogue entry).
 */
export async function openedRouteOperations(
  opens: (executionId: string) => Promise<boolean>,
): Promise<PublishedOperation[]> {
  const opened: PublishedOperation[] = [];
  for (const operationId of PLATFORM_ROUTE_OPERATION_IDS) {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (row) => row.catalogue_operation_id === operationId,
    );
    if (entry && (await opens(`backend:${entry.binding}`)))
      opened.push({ operationId, surfaces: ['portal'] });
  }
  return opened;
}

/**
 * The closed boundary of the PLATFORM-scope vocabulary: the operations a
 * platform-operator grant can ever back. It is a boundary, not a publication —
 * what the portal actually publishes for the scope is what the installed
 * release profiles publish of it (UxReleaseCataloguePort.currentPlatform), and
 * a row answers only while a live PLATFORM grant of the principal backs it
 * (feature-30 FR-001, FR-002).
 */
export const PLATFORM_SCOPE_PUBLISHED: ReadonlySet<string> = Object.freeze(
  new Set<string>(ROLE_CAPABILITIES.platform_operator),
);

/**
 * The PLATFORM-scope published set of a caller-supplied vocabulary: the
 * platform-operator operations among `operationIds`, as portal release-catalogue
 * entries. The platform scope is closed, so nothing else can be published for it
 * whatever a profile or projection names.
 */
export function platformPublished(
  operationIds: Iterable<string>,
): PublishedOperation[] {
  return [...new Set(operationIds)]
    .filter((id) => PLATFORM_SCOPE_PUBLISHED.has(id))
    .sort()
    .map((operationId): PublishedOperation => ({
      operationId,
      surfaces: ['portal'],
    }));
}
