/**
 * The school the session acts in, and whether the person holds a named school
 * capability there (feature 30 FR-072; feature 03 FR-018, feature 62 SR-009).
 * A support session, a principal other than the request's, and a session with
 * no single acting school are answered none.
 */
import { sessionFactorProven } from './session-second-factor';
import { Inject, Injectable, Logger, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import { requestAuthorizationSnapshot } from '../request-authorization-snapshot.helper';
import { holdsCapability } from './school-capability-holding.helper';

export interface ActingSchoolRequest {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
}

@Injectable({ scope: Scope.REQUEST })
export class ActingSchoolCapabilities {
  private readonly logger = new Logger('ActingSchool');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: ActingSchoolRequest,
  ) {}

  /** The acting school of this request's own principal, or null. */
  async actingSchoolId(
    tenantId: string,
    actorUserId: string,
  ): Promise<string | null> {
    const user = this.request.user;
    if (
      !tenantId ||
      !actorUserId ||
      user?.sub !== actorUserId ||
      user.tenant_id !== tenantId ||
      isImpersonatedRequest(this.request)
    )
      return null;
    try {
      const snapshot = await requestAuthorizationSnapshot(
        this.prisma,
        this.request,
      );
      return snapshot?.leafSchoolId ?? null;
    } catch {
      this.logger.warn('acting_school_unavailable_total');
      return null;
    }
  }

  /** The acting school of this request, or null. */
  requestSchoolId(): Promise<string | null> {
    const { sub, tenant_id } = this.request.user ?? {};
    return this.actingSchoolId(tenant_id ?? '', sub ?? '');
  }

  /** The acting school when the person holds `capability` there, else null. */
  async heldAt(
    tenantId: string,
    actorUserId: string,
    capability: string,
  ): Promise<string | null> {
    const school = await this.actingSchoolId(tenantId, actorUserId);
    if (!school) return null;
    const held = await holdsCapability(
      tenantId,
      school,
      capability,
      actorUserId,
      new Date(),
      this.prisma,
      sessionFactorProven(actorUserId),
    );
    return held ? school : null;
  }
}
