import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { findRecentSessionReauthProof } from '../../auth/session-reauth-proof.helper';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { assertFreshStepUp, PAYROLL_STEP_UP_REQUIRED } from './payroll-access';

/** Injection token for the step-up reader (FR-032). */
export const PAYROLL_STEP_UP_READER = Symbol('PAYROLL_STEP_UP_READER');

export interface PayrollStepUpScope {
  tenantId: string;
  userId: string;
  sessionId: string;
}

/** Reads the caller's latest re-authentication in this exact session, or null. */
export interface PayrollStepUpReader {
  latestReauthAt(scope: PayrollStepUpScope): Promise<string | null>;
}

/** Production reader: the shared, bounded re-auth proof (15-minute window). */
@Injectable()
export class PrismaPayrollStepUpReader implements PayrollStepUpReader {
  constructor(private readonly prisma: PrismaService) {}

  async latestReauthAt(scope: PayrollStepUpScope): Promise<string | null> {
    const proof = await findRecentSessionReauthProof(this.prisma, scope);
    return proof ? proof.authenticated_at.toISOString() : null;
  }
}

/**
 * Route guard for approval and initiation (FR-032). It attaches the fresh
 * re-auth time to the request; the payroll service then re-checks freshness
 * against that time, so direct service callers are gated the same way.
 */
@Injectable()
export class PayrollStepUpGuard implements CanActivate {
  constructor(
    @Inject(PAYROLL_STEP_UP_READER)
    private readonly reader: PayrollStepUpReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RoleScopedRequest & { payrollStepUpAt?: string | null }>();
    const tenantId = request.user?.tenant_id;
    const userId = request.user?.sub;
    const sessionId = request.user?.sessionId;
    if (!tenantId || !userId || !sessionId) {
      throw new UnauthorizedException({ code: PAYROLL_STEP_UP_REQUIRED });
    }
    const authenticatedAt = await this.reader.latestReauthAt({
      tenantId,
      userId,
      sessionId,
    });
    const gate = assertFreshStepUp({
      authenticatedAt,
      now: new Date().toISOString(),
    });
    if (!gate.ok) {
      throw new UnauthorizedException({ code: PAYROLL_STEP_UP_REQUIRED });
    }
    request.payrollStepUpAt = authenticatedAt;
    return true;
  }
}
