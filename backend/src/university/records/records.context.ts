/** Tenant and actor from the verified session; the school the guard admitted. */
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import type { ActingContext } from '../../institution-rules/institution-rules-draft-act.helper';
import type { RecordRequest } from './records.authority';

export const recordContext = (req: RecordRequest, organizationId: string) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  userId: requireActorId(req.user?.sub),
  organizationId,
});

export const actingRecordContext = (
  req: RecordRequest,
  organizationId: string,
): ActingContext => ({
  ...recordContext(req, organizationId),
  sessionId: req.user?.sessionId ?? null,
});
