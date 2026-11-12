import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  ActorOrganizationScope,
  resolveActorRoleRows,
} from '../../common/organization-scope.helper';
import { operationalSchoolExists } from '../../common/operational-school-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import {
  DurableProcessFilesIntakeOperation,
  isDurableProcessFilesIntakeGranted,
} from '../../common/capabilities/durable-process-files-intake.capabilities';

const logger = new Logger('FileLifecycleAuthority');

export interface FileCaller {
  tenantId: string;
  userId: string;
  roleScope: ActorOrganizationScope;
}

type FileCallerRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
  organizationScope?: ActorOrganizationScope;
};

/** Verified principal of the request (JWT tenant/subject + RolesGuard scope). */
export function fileCallerFrom(req: unknown): FileCaller {
  const request = req as FileCallerRequest;
  return {
    tenantId: requestTenantId(request),
    userId: requestActorId(request),
    roleScope: requestRoleScope(request),
  };
}

function deny(operation: string): never {
  // INV: log the denial class only; never the tenant, school, user or ref.
  logger.warn(`File lifecycle authority denied for ${operation}`);
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'You are not authorized for this file operation.',
  );
}

/**
 * Revalidate CURRENT authority for one operation in one school. Runs on
 * reserve, every reacquisition and confirm, so a revoked role, a principal
 * switch or a school leaving the operational tree denies at the next request
 * (BP-FILE-CAPABILITY-CUSTODY-AC-001). Prisma bypasses RLS: every read here
 * carries the tenant and the school explicitly.
 */
export async function assertFileAuthority(
  prisma: PrismaService,
  caller: FileCaller,
  organizationId: string,
  operation: DurableProcessFilesIntakeOperation,
): Promise<void> {
  const scope = caller.roleScope;
  if (!scope.tenantWide && !scope.organizationIds.includes(organizationId)) {
    deny(operation);
  }
  const school = await operationalSchoolExists(
    prisma,
    caller.tenantId,
    organizationId,
  );
  if (!school) deny(operation);

  const rows = await resolveActorRoleRows(
    prisma,
    caller.tenantId,
    caller.userId,
  );
  const roles = rows
    .filter(
      (row) =>
        row.organization_id === null ||
        row.organization_id === undefined ||
        row.organization_id === organizationId,
    )
    .map((row) => row.role);
  if (!isDurableProcessFilesIntakeGranted(operation, roles)) deny(operation);
}
