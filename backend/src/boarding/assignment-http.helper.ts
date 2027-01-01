import { NotFoundException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import type { AssignmentDecisionDto } from './dto/assignment-decision.dto';

/**
 * The role gate of the assignment routes: every school role resolves a scope and
 * the school-named approver decides. No platform role: these are school acts.
 */
export const ASSIGNMENT_ROUTE_ROLES = Object.values(APP_ROLES).filter(
  (role) => role !== APP_ROLES.PLATFORM_ADMIN && role !== APP_ROLES.VENDOR,
);

export function assignmentHttpContext(req: BoardingRequest, schoolId: string) {
  const context = {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    schoolId,
    scope: boardingRequestScope(req),
    sessionId: req.user?.sessionId ?? null,
  };
  if (!scopeCoversOrganization(context.scope, schoolId)) {
    throw new NotFoundException('Assignment target not found');
  }
  return context;
}

export function assignmentHttpDecision(dto: AssignmentDecisionDto) {
  return {
    ...dto,
    effective_from: new Date(dto.effective_from),
    effective_to: dto.effective_to ? new Date(dto.effective_to) : null,
    prior_id: dto.prior_id ?? null,
  };
}
