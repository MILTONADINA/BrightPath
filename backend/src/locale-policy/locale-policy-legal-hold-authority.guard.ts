import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiTags } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import type { LocalePolicyRequest } from './locale-policy-request';
import { LocalePolicyNotFoundDoc } from './locale-policy-route.decorators';

export const LEGAL_HOLD_FAMILY = 'privacy.legal_hold';

type HoldRequest = LocalePolicyRequest & {
  method: string;
  query?: { organization_id?: unknown };
  body?: { organization_id?: unknown };
};

/**
 * Feature 24 LH-2 (PROVISIONAL): "the school's privacy grant" is the stored
 * nomination of the family `privacy.legal_hold` at the school the request
 * names. No role label and no capability opens a hold route; the retired
 * privacy capabilities are held by nobody (feature 30 FR-089). A write also
 * needs the live second factor of this session, so a stored answer is not
 * replayed to a session whose proof ran out.
 */
@Injectable()
export class LocalePolicyHoldAuthorityGuard implements CanActivate {
  private readonly logger = new Logger('LocalePolicyHoldAuthority');

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<HoldRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requestGrantPrincipalId(req);
    const drafting = context.getHandler().name === 'draft';
    const school = (drafting ? req.body : req.query)?.organization_id;
    const named =
      typeof school === 'string' &&
      isUUID(school) &&
      (await new NamedApproverService(this.prisma, {
        user: { ...req.user, tenant_id: tenantId },
      }).isNamedApprover(school, LEGAL_HOLD_FAMILY, actorId));
    if (!named) {
      this.logger.warn('named_approver_denied');
      throw new ForbiddenException(
        'The school must name you for legal holds to do this.',
      );
    }
    if (
      req.method !== 'GET' &&
      !(await loadSessionElevation(
        this.prisma,
        actorId,
        req.user?.sessionId ?? null,
      ))
    )
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your identity again to do this.',
      );
    req.organizationScope = {
      tenantWide: false,
      organizationIds: [school],
    };
    return true;
  }
}

/** Class stack of the hold routes: admission, authentication, the nomination. */
export const LocalePolicyHoldRoutes = () =>
  applyDecorators(
    ApiTags('Locale Policy'),
    ApiBearerAuth('supabase-jwt'),
    ApiForbiddenResponse({
      description: 'Not named for legal holds at this school',
    }),
    LocalePolicyNotFoundDoc(),
    UseGuards(
      LocalePolicyAdmissionGuard,
      SupabaseGuard,
      LocalePolicyHoldAuthorityGuard,
    ),
  );
