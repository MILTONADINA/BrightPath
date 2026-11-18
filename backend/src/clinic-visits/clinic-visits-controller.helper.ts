import { createHash } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';

export const CLINIC_ROLES = [
  UserRole.ADMIN,
  UserRole.NURSE,
  UserRole.PRINCIPAL,
];
export type ClinicRequest = Request & RoleScopedRequest;

export function clinicScope(req: ClinicRequest) {
  return req.organizationScope ?? { tenantWide: false, organizationIds: [] };
}

export function clinicTenantOrThrow(req: Request): string {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw new ForbiddenException('Missing tenant context');
  return tenantId;
}

/**
 * FR-012: audit facts never carry a learner identifier in clear. The read is
 * still attributable to a stable, one-way reference (SHA-256 of the student id)
 * that authorized audit search can recompute; it is pseudonymous, not
 * anonymous (keyed-pseudonym policy is an open question).
 */
export function learnerAuditRef(studentId: string): string {
  return createHash('sha256').update(studentId).digest('hex');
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
    resourceId: studentId ? learnerAuditRef(studentId) : undefined,
    changes: { scope },
  });
}
