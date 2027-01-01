import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { normalizeRole } from '../auth/app-roles';
import { authorizeRoleRows } from '../auth/authorization-snapshot.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PublishedOperation } from '../common/graph-ux-journeys-policy-helper';
import { IDENTITY_REQUIREMENT_IDS } from '../identity/identity-requirement-gate';
import { PlatformPaymentReviewController } from '../platform-payment-api/platform-payment-review.controller';
import { assertRouteRequirementAdmitted } from '../identity/identity-route-admission.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import { TenantRestrictionController } from '../tenancy-lifecycle/tenant-restriction.controller';
import {
  openedRouteOperations,
  platformPublished,
} from './platform-operator-operations.helper';
import { OPERATOR_SCREEN_CAPABILITIES } from './operator-screen-admission';

/**
 * Feature 41 FR-009b / INV-AUTHZ-045 (PROVISIONAL, ledger BM-072): what a
 * staging stack may show a live platform operator. It is a subset of what the
 * route guards admit: presentation only, the guards decide every request.
 */

/** The terms of the resolved staging manifest the route gates read. */
export type StagingOperatorRelease = Partial<
  Pick<ReleaseAdmissionSet, 'admitted' | 'cellOverrides'>
>;

/** Role rows of the request's authorization snapshot, as RolesGuard reads them. */
export type SnapshotRoleRows = readonly {
  role: string;
  organization_id: string | null;
}[];

/** Operator ids whose only route takes a SCHOOL grant: no guard admits them. */
const NO_PLATFORM_ROUTE: ReadonlySet<string> = new Set([
  'BP-SESSION-REVOKE-001',
]);

/**
 * Operator ids whose routes may ALSO declare a role rule. The rule is read from
 * the route itself, so removing it there (or giving the snapshot a role row for
 * a live grant) publishes the id with no change here.
 */
const ROLE_RULED_ROUTES: Readonly<
  Record<string, { controller: { prototype: object }; handlers: string[] }>
> = Object.freeze({
  'BP-TENANT-RESTRICT-001': {
    controller: TenantRestrictionController,
    handlers: ['restrict', 'lift'],
  },
  // Feature 93 R-7: the review route needs the platform_admin role row too.
  'platform.payment.review_list': {
    controller: PlatformPaymentReviewController,
    handlers: ['list'],
  },
});

/** The route gate's own term for an operator route operation. */
function routeGateAdmits(
  executionId: string,
  release: StagingOperatorRelease,
): boolean {
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (row) => `backend:${row.binding}` === executionId,
  );
  // operator claims and signals: J023–J027 have no identity requirement
  // gate, so their screens are vocabulary here; who is answered is decided per
  // person by the roster and the stored grant (operator-screen-admission.ts).
  if (entry && entry.catalogue_operation_id in OPERATOR_SCREEN_CAPABILITIES)
    return true;
  // Feature 93: a pending requirement with no release gate. Its routes answer
  // outside a release-restricted runtime, where this publication is empty.
  if (entry?.catalogue_operation_id === 'platform.payment.review_list')
    return true;
  const requirement = IDENTITY_REQUIREMENT_IDS.find(
    (id) => id === entry?.requirement_id,
  );
  if (!requirement) return false;
  try {
    assertRouteRequirementAdmitted(
      requirement,
      {
        admitted: release.admitted ?? new Set(),
        cellOverrides: release.cellOverrides ?? {},
      },
      undefined,
    );
    return true;
  } catch {
    return false;
  }
}

/** The PLATFORM-scope vocabulary; nothing in a release-restricted runtime. */
export async function stagingOperatorPublication(
  release: StagingOperatorRelease,
): Promise<PublishedOperation[]> {
  if (isReleaseRestrictedRuntime(process.env)) return [];
  const held = platformPublished(
    ROLE_CAPABILITIES.platform_operator.filter(
      (id) => !NO_PLATFORM_ROUTE.has(id),
    ),
  );
  const routes = await openedRouteOperations((executionId) =>
    Promise.resolve(routeGateAdmits(executionId, release)),
  );
  return [...held, ...routes];
}

/** RolesGuard's decision for one route of a tenant-less principal. */
function roleRuleAdmits(
  controller: { prototype: object },
  handlerName: string,
  rows: SnapshotRoleRows,
): boolean {
  const handler = Reflect.get(controller.prototype, handlerName) as () => void;
  const guards: unknown[] = [controller, handler].flatMap(
    (target) =>
      (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[]) ?? [],
  );
  if (!guards.includes(RolesGuard)) return true;
  const reflector = new Reflector();
  const targets = [handler, controller as unknown as () => void];
  if (reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, targets))
    return true;
  const required = reflector.getAllAndOverride<
    Parameters<typeof authorizeRoleRows>[1] | undefined
  >(ROLES_KEY, targets);
  if (!required || required.length === 0) return false;
  const normalized = rows.map((row) => ({
    role: normalizeRole(row.role) ?? row.role,
    organization_id: row.organization_id,
  }));
  return authorizeRoleRows(normalized, required).authorizedRoleRows.length > 0;
}

/** Drops each held id whose route's role rule these rows do not satisfy. */
export function withoutRoleRefused(
  held: ReadonlySet<string>,
  rows: SnapshotRoleRows,
): Set<string> {
  return new Set(
    [...held].filter((id) => {
      const ruled = ROLE_RULED_ROUTES[id];
      return (
        !ruled ||
        ruled.handlers.every((handler) =>
          roleRuleAdmits(ruled.controller, handler, rows),
        )
      );
    }),
  );
}
