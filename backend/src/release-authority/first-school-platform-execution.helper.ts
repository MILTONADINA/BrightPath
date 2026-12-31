/** First-school rows 2 and 46: exact manifest-gated platform bindings, not TCB additions. */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import type { ExecutionBoundaryDefinition } from './release-authority-execution-boundary.helper';

const BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  'platform.tenant.restrict':
    'POST /api/v1/platform/tenants/:tenantId/restrictions',
  'platform.tenant.restriction_lift':
    'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  'operations.signal.journey.read': 'GET /api/v1/ops/signals/:journey',
  // Feature 52 FR-023, pending registration (ledger BM-242): an identity to
  // judge the request by. No profile names these, so none is admitted.
  'platform.custom_report.list': 'GET /api/v1/platform/custom-reports',
  'platform.custom_report.create': 'POST /api/v1/platform/custom-reports',
  'platform.custom_report.run': 'POST /api/v1/platform/custom-reports/:id/run',
});

export function firstSchoolPlatformEntry(entry: CatalogueEntry): boolean {
  return (
    BINDINGS[entry.catalogue_operation_id] === entry.binding &&
    entry.operation_class === 'BUSINESS_HTTP' &&
    entry.scope_kind === 'PUBLICATION' &&
    entry.authentication_class === 'CONTROL_PLANE' &&
    entry.deny_only !== true
  );
}

/**
 * Publication selects the installed deployment, never the target tenant in a
 * path. The handlers independently read live capability grants (and, for
 * restrict/lift, purpose-bound step-up) before touching any domain record.
 */
export function firstSchoolPlatformDefinition(
  entry: CatalogueEntry,
  dependencies: readonly string[],
  publicationKey: string,
): ExecutionBoundaryDefinition {
  return {
    operation_id: `backend:${entry.binding}`,
    kind: 'HTTP',
    scope_kind: 'PUBLICATION',
    authentication: 'USER',
    dependencies,
    resolve: (input: object) => {
      const principal = readSnapshot(input);
      if (
        !principal?.userActive ||
        principal.revoked ||
        principal.tenantId !== null ||
        principal.leafSchoolId !== null ||
        deriveCredentialChannel(input) !== 'BFF_SESSION'
      )
        return Promise.resolve(null);
      const request = input as Parameters<typeof requestGrantPrincipalId>[0];
      if (requestGrantPrincipalId(request) !== principal.subjectId)
        return Promise.resolve(null);
      return Promise.resolve({
        scope: { kind: 'PUBLICATION', publication_id: publicationKey },
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        authentication: 'USER',
        checks: 'PERMITTED',
      });
    },
  };
}
