/** INV-AUTHZ-160: exactly Amendment 4's six operations, never a class-wide exemption. */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { bffSessionIdOf } from '../auth/bff-session-authenticator';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import { CONTROL_PLANE_V2_ROUTES } from './boot-policy-v2.helper';
import {
  COHORT_CHANGE_ROUTE_ID,
  COHORT_CHANGE_OPERATION,
} from './boot-policy-v4.helper';
import type { ExecutionBoundaryDefinition } from './release-authority-execution-boundary.helper';

export function controlPlaneOperation(operationId: string): string | null {
  if (operationId === COHORT_CHANGE_ROUTE_ID) return COHORT_CHANGE_OPERATION;
  const route = CONTROL_PLANE_V2_ROUTES.find(
    ([method, path]) => operationId === `backend:${method} ${path}`,
  );
  return route ? `control-plane:${route[2]}` : null;
}

export function isControlPlaneExecution(entry: CatalogueEntry): boolean {
  const operation = controlPlaneOperation(`backend:${entry.binding}`);
  return (
    operation !== null &&
    entry.operation_class === 'RELEASE_CONTROL' &&
    entry.scope_kind === 'CONTROL_PLANE' &&
    entry.authentication_class === 'CONTROL_PLANE' &&
    entry.boot_rule === 'TCB_ONLY' &&
    entry.deny_only !== true &&
    entry.control_plane?.bindings.some((b) => b.operation === operation) ===
      true
  );
}

/** Scope is this installed target, not a tenant the operator is about to mint. */
export function controlPlaneDefinition(
  entry: CatalogueEntry,
  dependencies: readonly string[],
  targetKey: string,
): ExecutionBoundaryDefinition {
  return {
    operation_id: `backend:${entry.binding}`,
    kind: 'HTTP',
    scope_kind: 'CONTROL_PLANE',
    authentication: 'USER',
    dependencies,
    resolve: (input: object & { user?: unknown }) => {
      const principal = readSnapshot(input);
      if (
        !principal ||
        !principal.userActive ||
        principal.revoked ||
        principal.tenantId !== null ||
        principal.leafSchoolId !== null ||
        deriveCredentialChannel(input) !== 'BFF_SESSION' ||
        bffSessionIdOf(input.user) === null
      )
        return Promise.resolve(null);
      return Promise.resolve({
        scope: { kind: 'CONTROL_PLANE', target_key: targetKey },
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        authentication: 'USER',
        checks: 'PERMITTED',
      });
    },
  };
}
