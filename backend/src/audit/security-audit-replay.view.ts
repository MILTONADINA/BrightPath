/**
 * Feature 78 FR-001: a repeated export key gets its stored answer only after
 * the same live read the first request passed (grant, second factor, acting
 * school, and that the snapshot is still this person's).
 */
import { ForbiddenException } from '@nestjs/common';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { storedAnswer } from '../common/interceptors/stored-answer.helper';
import {
  deniedByDefaultSecurityAuditCapabilities,
  SECURITY_AUDIT_CAPABILITIES,
} from '../common/capabilities/security-audit.capabilities';
import { loadScopedSnapshot } from './audit-export.helper';
import {
  resolveSecurityAuditActor,
  type SecurityAuditRequest,
} from './security-audit-actor.helper';
import { storedExportSchools } from './security-audit-grant.helper';

export const replayedAuditExport: ReplayView = async (
  prisma,
  tenantId,
  cached,
  context,
) => {
  if (!context) throw new ForbiddenException();
  const req = context.switchToHttp().getRequest<SecurityAuditRequest>();
  const actor = await resolveSecurityAuditActor(
    prisma,
    {
      ...deniedByDefaultSecurityAuditCapabilities,
      exportSchools: storedExportSchools(prisma),
    },
    req,
    {
      operation: 'EXPORT',
      capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
      route: 'POST /audit-logs/exports',
    },
  );
  const stored = storedAnswer(cached);
  const id =
    stored && typeof stored === 'object' && 'id' in stored ? stored.id : null;
  if (actor.tenantId !== tenantId || typeof id !== 'string')
    throw new ForbiddenException();
  const snapshot = await loadScopedSnapshot(prisma, actor, id);
  if (snapshot.requested_by !== actor.userId) throw new ForbiddenException();
  return cached;
};
