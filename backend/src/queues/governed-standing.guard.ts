import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { secondFactorProven } from '../auth/role-grants/session-second-factor';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import {
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { ErrorCode } from '../common/errors/error-codes';

export type Family = 'evidence-holds' | 'webhook-retention' | 'job-retention';
export const GovernedFamily = (family: Family) =>
  SetMetadata('governedFamily', family);
export interface Standing {
  actor: string;
  family: Family;
  school?: { tenant_id: string; organization_id: string };
}
export interface GovernedRequest extends Request {
  standing: Standing;
  organizationScope?: { tenantWide: boolean; organizationIds: string[] };
}
export function deny(): never {
  Logger.warn('governed_record_refused_total', 'GovernedRecords');
  throw new ForbiddenException('Record or authority unavailable');
}
export function noEffect(error: unknown): never {
  if (error instanceof Error)
    throw Object.assign(error, { provenNoEffect: true });
  throw error;
}

@Injectable()
export class GovernedStandingGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    private readonly marks: PrismaOperatorRosterMark,
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<GovernedRequest>();
    try {
      const family = this.reflector.get<Family>(
        'governedFamily',
        ctx.getClass(),
      );
      const actor = requestGrantPrincipalId(req);
      const snapshot = requireRequestSnapshot(req);
      if (
        !family ||
        snapshot.subjectId !== actor ||
        snapshot.revoked ||
        !snapshot.userActive
      )
        deny();
      const tenant_id = req.user?.tenant_id;
      if (family === 'evidence-holds') {
        const organization_id = snapshot.leafSchoolId;
        if (
          !tenant_id ||
          !organization_id ||
          tenant_id !== snapshot.tenantId ||
          !snapshot.tenantActive
        )
          deny();
        req.standing = {
          family,
          actor,
          school: { tenant_id, organization_id },
        };
      } else {
        if (tenant_id || snapshot.tenantId) deny();
        req.standing = { family, actor };
      }
      await this.check(req, this.prisma);
      // Bind the global idempotency fingerprint to this exact acting leaf.
      if (req.standing.school) {
        req.organizationScope = {
          tenantWide: false,
          organizationIds: [req.standing.school.organization_id],
        };
      }
      return true;
    } catch (error) {
      return noEffect(error);
    }
  }

  async check(req: GovernedRequest, tx: Prisma.TransactionClient) {
    const { actor, family, school } = req.standing;
    if (school) {
      if (
        !(await holdsCapability(
          school.tenant_id,
          school.organization_id,
          'file.evidence_hold.manage',
          actor,
          new Date(),
          tx,
          secondFactorProven(req),
        ))
      )
        deny();
    } else if (
      await operatorRefusal(
        { roster: this.roster, marks: this.marks },
        {
          personId: actor,
          capability:
            family === 'job-retention'
              ? 'ops.job_retention.manage'
              : 'ops.webhook_retention.manage',
          now: new Date(),
          tx,
          records: false,
        },
      )
    )
      deny();
    const purpose = school ? 'SCHOOL_DUTY' : 'PLATFORM_TENANT_LIFECYCLE';
    if (this.runtime) {
      const ctx = await resolveCeremonyContext(this.runtime.context, req);
      if (
        ctx.userId === actor &&
        ctx.tenantId === (school?.tenant_id ?? null) &&
        (await this.runtime.purposeElevation.isElevated(ctx, purpose, tx))
      )
        return;
    }
    if (school)
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'A second factor is required',
      );
    throw elevationRequired();
  }
}
