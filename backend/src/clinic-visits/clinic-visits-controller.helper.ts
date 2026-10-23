import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

export function clinicTenantOrThrow(req: Request): string {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw new ForbiddenException('Missing tenant context');
  return tenantId;
}

export function auditClinicRead(
  auditService: AuditService,
  req: Request,
  scope: string,
  studentId?: string,
) {
  return auditService.logAwait({
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    action: 'READ',
    resourceType: 'ClinicVisit',
    resourceId: studentId,
    changes: { scope },
  });
}
