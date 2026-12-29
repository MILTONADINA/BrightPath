import { ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SCHOOL_ROLE_CAPABILITIES } from '../auth/role-grants/current-school-role-grants.helper';
import { requestSchoolCapabilityGrants } from '../auth/role-grants/request-school-capability-grants.helper';
import { grantSchools } from '../auth/role-grants/school-capability-grants.helper';
import {
  assertNamedSchoolsGranted,
  assertNoSuppliedTenantMismatch,
} from '../auth/role-grants/school-capability-scope.helper';
import {
  principalLivenessFailure,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from '../auth/request-authorization-snapshot.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

/**
 * SL-GRANT and SL-RULE routes (PROVISIONAL, b1229). A principal with a role row
 * is judged by RolesGuard exactly as before. One with NO role row is admitted
 * to the schools of its current SCHOOL role grants; the service then requires
 * the school-named approver, so admission here grants nothing. Everything else
 * falls through to RolesGuard and its refusals.
 */
@Injectable()
export class TertiaryNamedRouteGuard extends RolesGuard {
  private readonly refusals = new Logger(TertiaryNamedRouteGuard.name);

  constructor(
    reflector: Reflector,
    private readonly store: PrismaService,
  ) {
    super(reflector, store);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    return (await this.admitByGrant(request)) || super.canActivate(context);
  }

  private async admitByGrant(request: RoleScopedRequest): Promise<boolean> {
    const userId = request.user?.sub ?? request.user?.userId;
    if (!userId || request.user?.impersonationSessionId) return false;
    let snapshot: Awaited<ReturnType<typeof requestAuthorizationSnapshot>>;
    try {
      snapshot = await requestAuthorizationSnapshot(this.store, request);
    } catch (error) {
      if (error instanceof SnapshotUnavailableError) return false;
      throw error;
    }
    const tenantId = snapshot?.principalTenantId;
    if (
      !snapshot ||
      !tenantId ||
      snapshot.subjectId !== userId ||
      snapshot.roleRows.length > 0 ||
      principalLivenessFailure(snapshot)
    )
      return false;
    assertNoSuppliedTenantMismatch(
      request,
      tenantId,
      userId,
      this.refusals,
    );
    const schools = grantSchools(
      await requestSchoolCapabilityGrants(this.store, request, {
        tenantId,
        principalId: userId,
        capabilities: SCHOOL_ROLE_CAPABILITIES,
      }),
    );
    if (schools.length === 0) return false;
    await assertNamedSchoolsGranted(
      this.store,
      request,
      {
        tenantId,
        principalId: userId,
        grantedSchools: schools,
        relationshipAuthorizedParams: [],
      },
      this.refusals,
    );
    request.tenantId = tenantId;
    request.organizationScope = {
      tenantWide: false,
      organizationIds: schools,
    };
    return true;
  }
}
