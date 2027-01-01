/** J136 requests come from the generated operation table; paths are relative to the /api/v1 BFF base. */
import { API_OPERATIONS } from '@brightpath/shared/api';

const relative = (operation: { path: string }, ids: Record<string, string> = {}) =>
  operation.path
    .replace(/^\/api\/v1/, '')
    .replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(ids[name]));

export const CANCELLATION_PATHS = {
  review: (tenantId: string) =>
    relative(API_OPERATIONS.TenantCancellationController_review, { tenantId }),
  cancel: (tenantId: string) =>
    relative(API_OPERATIONS.TenantCancellationController_cancel, { tenantId }),
  schools: () => relative(API_OPERATIONS.CancellationTermsController_organizations),
  versions: (tenantId: string) =>
    relative(API_OPERATIONS.CancellationTermsController_versions, { tenantId }),
  draft: (tenantId: string) =>
    relative(API_OPERATIONS.CancellationTermsController_draft, { tenantId }),
  publish: (tenantId: string, versionId: string) =>
    relative(API_OPERATIONS.CancellationTermsController_publish, { tenantId, versionId }),
} as const;
