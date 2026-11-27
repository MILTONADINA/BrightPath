import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

export function create(
  assignmentsService: AssignmentsService,
  createAssignmentDto: CreateAssignmentDto,
  req: AuthenticatedRequest,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const userId = requireActorId(req.user?.sub); // Or resolve user_id via service if needed
  return assignmentsService.create(
    createAssignmentDto,
    tenantId,
    userId,
    req.authorizedRoles ?? req.userRoles ?? [],
  );
}

export function update(
  assignmentsService: AssignmentsService,
  id: string,
  updateAssignmentDto: UpdateAssignmentDto,
  req: AuthenticatedRequest,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  return assignmentsService.update(
    id,
    tenantId,
    updateAssignmentDto,
    requireActorId(req.user?.sub),
    req.authorizedRoles ?? req.userRoles ?? [],
  );
}

export function publish(
  assignmentsService: AssignmentsService,
  id: string,
  req: AuthenticatedRequest,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  return assignmentsService.publish(
    id,
    tenantId,
    requireActorId(req.user?.sub),
  );
}

export function close(
  assignmentsService: AssignmentsService,
  id: string,
  req: AuthenticatedRequest,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  return assignmentsService.close(
    id,
    tenantId,
    requireActorId(req.user?.sub),
    req.authorizedRoles ?? req.userRoles ?? [],
  );
}

export function remove(
  assignmentsService: AssignmentsService,
  id: string,
  req: AuthenticatedRequest,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  return assignmentsService.remove(
    id,
    tenantId,
    requireActorId(req.user?.sub),
    req.authorizedRoles ?? req.userRoles ?? [],
  );
}
