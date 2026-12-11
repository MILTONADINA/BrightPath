import type { ExecutionContext } from '@nestjs/common';
import type { ModuleRef } from '@nestjs/core';
import { CONTROL_PLANE_V2_ROUTES } from './boot-policy-v2.helper';
import { catalogueOperationIdForRoute } from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';

function provisionCatalogueId(): string {
  const route = CONTROL_PLANE_V2_ROUTES.find(
    ([, , operation]) => operation === 'platform.tenant.provision',
  );
  const id = route && catalogueOperationIdForRoute(route[0], route[1]);
  if (!id) throw new Error('tenant provisioning route is not on the list');
  return id;
}

/**
 * The build-catalogue id a signed profile lists to open tenant provisioning
 * (Amendment 4 point 10). Derived from the closed control-plane route list, so
 * it cannot drift from the route the boot policy and the gate key on.
 */
export const TENANT_PROVISION_OPERATION = provisionCatalogueId();

/** Answers the point 10 question; injected where the gate cannot be a constructor dependency. */
export type BeyondBaselineAdmission = (operationId: string) => Promise<boolean>;

/**
 * ADR-007 Amendment 4 point 10: is the operation admitted by more than the
 * boot baseline? True in an explicit development or test runtime (never
 * production: the release authority gates no route there) and, in a
 * release-restricted runtime, only when the ENABLED signed release profile
 * opens it (for `context`: when the gate's own admission of that very request
 * selects that profile). Fail closed: no module reference, no gate and any
 * error answer false, which leaves the first-school condition of point 7 in
 * force.
 */
export async function admittedBeyondBaseline(
  moduleRef: Pick<ModuleRef, 'get'> | null | undefined,
  operationId: string,
  context?: ExecutionContext,
): Promise<boolean> {
  try {
    const gate = moduleRef?.get(ReleaseAuthorityGate, { strict: false });
    if (!gate) return false;
    return (await gate.admitsBeyondBaseline(operationId, context)) === true;
  } catch {
    return false;
  }
}
